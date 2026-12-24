import crypto from 'node:crypto';
import type { MemoryStore } from '../store/memoryStore.ts';

const WEAK_SECRET_PATTERNS = [
  'changeme',
  'placeholder',
  'replace_me',
  'replaceme',
  'example',
  'your_secret',
  'your-secret',
  'dev-secret',
  'test-secret',
  'default-secret',
  'secret-key',
  'password',
];

function shannonEntropyBitsPerChar(value: string): number {
  const counts = new Map<string, number>();
  for (const ch of value) {
    counts.set(ch, (counts.get(ch) ?? 0) + 1);
  }
  let entropy = 0;
  const len = value.length;
  for (const count of counts.values()) {
    const p = count / len;
    entropy -= p * Math.log2(p);
  }
  return entropy;
}

function hasSequentialOrPeriodicPattern(value: string): boolean {
  // Reject full-string periodic repetition with period <= 16 (e.g. "0123456789abcdef" x4)
  for (let period = 1; period <= 16 && period <= Math.floor(value.length / 2); period += 1) {
    const unit = value.slice(0, period);
    const repeated = unit.repeat(Math.ceil(value.length / period)).slice(0, value.length);
    if (repeated === value) {
      return true;
    }
  }
  // Reject monotonic ASCII ascending/descending runs of length >= 10 (e.g. "ABCDEFGHIJ")
  let ascRun = 1;
  let descRun = 1;
  for (let i = 1; i < value.length; i += 1) {
    const diff = value.charCodeAt(i) - value.charCodeAt(i - 1);
    ascRun = diff === 1 ? ascRun + 1 : 1;
    descRun = diff === -1 ? descRun + 1 : 1;
    if (ascRun >= 10 || descRun >= 10) {
      return true;
    }
  }
  return false;
}

export interface SecretValidationResult {
  valid: boolean;
  reason?: string;
  format?: 'hex' | 'base64url';
  estimatedBits?: number;
}

/**
 * Performs format, length, and basic pattern sanity checks on SESSION_SECRET.
 * NOTE: Format and Shannon entropy heuristics DO NOT prove 256-bit cryptographic
 * unpredictability. Production secrets MUST be generated from 32 random CSPRNG bytes
 * (e.g. `crypto.randomBytes(32).toString('base64url')` or `openssl rand -base64 32`).
 * Never returns or logs the raw secret value.
 */
export function validateSessionSecret(rawSecret: string | undefined): SecretValidationResult {
  if (typeof rawSecret !== 'string' || rawSecret.length === 0) {
    return { valid: false, reason: 'SESSION_SECRET kosong atau belum disetel.' };
  }
  if (rawSecret.trim().length === 0 || rawSecret !== rawSecret.trim()) {
    return {
      valid: false,
      reason: 'SESSION_SECRET hanya berisi spasi atau memiliki spasi di awal/akhir.',
    };
  }

  const lower = rawSecret.toLowerCase();
  if (WEAK_SECRET_PATTERNS.some((pattern) => lower.includes(pattern))) {
    return {
      valid: false,
      reason: 'SESSION_SECRET mengandung pola placeholder atau kata kunci lemah.',
    };
  }

  if (hasSequentialOrPeriodicPattern(rawSecret)) {
    return {
      valid: false,
      reason: 'SESSION_SECRET mengandung pola berulang periodik atau urutan karakter monoton.',
    };
  }

  const distinctChars = new Set(rawSecret).size;
  const entropyPerChar = shannonEntropyBitsPerChar(rawSecret);

  // Hex format sanity check: >= 64 hex chars (nominal 256-bit representation when CSPRNG-generated)
  if (/^[0-9a-fA-F]+$/.test(rawSecret)) {
    if (rawSecret.length < 64) {
      return {
        valid: false,
        reason: 'SESSION_SECRET format heksadesimal minimal 64 karakter (representasi 32 byte CSPRNG).',
        estimatedBits: rawSecret.length * 4,
      };
    }
    if (distinctChars < 8 || entropyPerChar < 3.0) {
      return {
        valid: false,
        reason: 'SESSION_SECRET format heksadesimal tidak lolos pemeriksaan pola/distribusi dasar.',
      };
    }
    return {
      valid: true,
      format: 'hex',
      estimatedBits: rawSecret.length * 4,
    };
  }

  // Base64 / Base64url sanity check: >= 43 unpadded chars (nominal 32 byte CSPRNG encoding)
  if (/^[A-Za-z0-9+/_-]+={0,2}$/.test(rawSecret)) {
    const unpadded = rawSecret.replace(/=+$/, '');
    const estimatedBits = Math.floor((unpadded.length * 6) / 8) * 8;
    if (unpadded.length < 43 || estimatedBits < 256) {
      return {
        valid: false,
        reason: 'SESSION_SECRET format base64/base64url minimal 43 karakter tanpa padding (representasi 32 byte CSPRNG).',
        estimatedBits,
      };
    }
    if (distinctChars < 16 || entropyPerChar < 3.5) {
      return {
        valid: false,
        reason: 'SESSION_SECRET format base64/base64url tidak lolos pemeriksaan pola/distribusi dasar.',
      };
    }
    return {
      valid: true,
      format: 'base64url',
      estimatedBits,
    };
  }

  return {
    valid: false,
    reason: 'SESSION_SECRET harus berupa encoding 32 byte CSPRNG dalam base64/base64url (>=43 karakter) atau hex (>=64 karakter).',
  };
}

export function resolveSigningSecret(
  rawSecret: string | undefined = process.env.SESSION_SECRET,
  nodeEnv: string | undefined = process.env.NODE_ENV
): string {
  const isProd = nodeEnv === 'production';
  const validation = validateSessionSecret(rawSecret);

  if (validation.valid && rawSecret) {
    return rawSecret;
  }

  if (isProd) {
    throw new Error(
      `FATAL [G2-REV-02/IND-03]: ${validation.reason ?? 'SESSION_SECRET tidak memenuhi syarat 256-bit.'} Startup dihentikan (fail-fast) pada mode produksi.`
    );
  }

  // Non-production convenience: accept explicit local secret >= 16 chars or generate ephemeral CSPRNG key
  const trimmed = rawSecret?.trim() ?? '';
  if (trimmed.length >= 16) {
    return trimmed;
  }
  return crypto.randomBytes(32).toString('hex');
}

export interface SessionSecretStatus {
  configured: boolean;
  valid: boolean;
  reason?: string;
  format?: 'hex' | 'base64url';
  estimatedBits?: number;
  strictFailFast: boolean;
}

function initSigningKey(): { secret: string; status: SessionSecretStatus } {
  const raw = process.env.SESSION_SECRET;
  const nodeEnv = process.env.NODE_ENV;
  const isProd = nodeEnv === 'production';
  const strictFailFast = process.env.STRICT_SECRET_FAIL_FAST === 'true';
  const validation = validateSessionSecret(raw);

  if (validation.valid && raw) {
    return {
      secret: raw,
      status: {
        configured: true,
        valid: true,
        format: validation.format,
        estimatedBits: validation.estimatedBits,
        strictFailFast,
      },
    };
  }

  if (isProd && strictFailFast) {
    // Explicit strict startup fail-fast for target production Cloud Run project
    resolveSigningSecret(raw, nodeEnv);
  }

  if (isProd) {
    console.error(
      `PERINGATAN [G2-REV-02/IND-03]: ${validation.reason ?? 'SESSION_SECRET tidak memenuhi syarat 256-bit.'} Server tetap mengikat PORT agar health check Cloud Run tidak crash, tetapi penerbitan sesi backend dinonaktifkan (HTTP 503 fail-closed) sampai SESSION_SECRET 256-bit disetel.`
    );
    return {
      secret: crypto.randomBytes(32).toString('hex'),
      status: {
        configured: false,
        valid: false,
        reason: validation.reason,
        strictFailFast,
      },
    };
  }

  return {
    secret: resolveSigningSecret(raw, nodeEnv),
    status: {
      configured: Boolean(raw && raw.trim().length >= 16),
      valid: false,
      reason: validation.reason,
      strictFailFast: false,
    },
  };
}

const initialSigning = initSigningKey();
const signingSecret = initialSigning.secret;

export function getSessionSecretStatus(): SessionSecretStatus {
  const liveValidation = validateSessionSecret(process.env.SESSION_SECRET);
  if (liveValidation.valid) {
    return {
      configured: true,
      valid: true,
      format: liveValidation.format,
      estimatedBits: liveValidation.estimatedBits,
      strictFailFast: process.env.STRICT_SECRET_FAIL_FAST === 'true',
    };
  }
  return {
    configured: false,
    valid: false,
    reason: liveValidation.reason,
    strictFailFast: process.env.STRICT_SECRET_FAIL_FAST === 'true',
  };
}

export function hashToken(rawToken: string): string {
  return crypto.createHmac('sha256', signingSecret).update(rawToken).digest('hex');
}

export function issueSessionToken(store: MemoryStore, uid: string): { token: string; expiresAt: number } {
  const rawBytes = crypto.randomBytes(32).toString('base64url');
  const signature = crypto
    .createHmac('sha256', signingSecret)
    .update(`${uid}.${rawBytes}`)
    .digest('base64url');
  const token = `arff.${rawBytes}.${signature}`;
  const tokenHash = hashToken(token);
  const ttlMs = store.config.sessionTtlMinutes * 60 * 1000;
  const expiresAt = Date.now() + ttlMs;

  const sessionRecord = {
    tokenHash,
    uid,
    createdAt: new Date().toISOString(),
    expiresAt,
    revoked: false,
  };
  store.sessions.set(tokenHash, sessionRecord);
  store.persistence?.saveServerSession(sessionRecord);

  return { token, expiresAt };
}

export function verifySessionToken(
  store: MemoryStore,
  token: string
): { uid: string; tokenHash: string } | null {
  if (!token || !token.startsWith('arff.')) {
    return null;
  }
  const tokenHash = hashToken(token);
  const session = store.sessions.get(tokenHash);
  if (!session || session.revoked) {
    return null;
  }
  if (Date.now() > session.expiresAt) {
    store.sessions.delete(tokenHash);
    store.persistence?.deleteServerSession(tokenHash);
    return null;
  }

  // Re-verify HMAC signature on the raw token portion
  const parts = token.split('.');
  if (parts.length !== 3) {
    return null;
  }
  const [, rawBytes, providedSig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', signingSecret)
    .update(`${session.uid}.${rawBytes}`)
    .digest('base64url');

  const a = Buffer.from(providedSig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  return { uid: session.uid, tokenHash };
}

export function revokeSessionByToken(store: MemoryStore, token: string): boolean {
  const tokenHash = hashToken(token);
  const session = store.sessions.get(tokenHash);
  if (!session) return false;
  session.revoked = true;
  store.sessions.delete(tokenHash);
  store.persistence?.deleteServerSession(tokenHash);
  return true;
}

export function revokeAllUserSessions(store: MemoryStore, uid: string): number {
  let count = 0;
  for (const [tokenHash, session] of store.sessions.entries()) {
    if (session.uid === uid) {
      session.revoked = true;
      store.sessions.delete(tokenHash);
      store.persistence?.deleteServerSession(tokenHash);
      count += 1;
    }
  }
  return count;
}
