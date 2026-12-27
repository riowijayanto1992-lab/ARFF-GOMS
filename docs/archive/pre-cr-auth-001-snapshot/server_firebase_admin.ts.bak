import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getApp, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId?: string;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CONFIG_PATH = path.resolve(__dirname, '../../firebase-applet-config.json');

export const BOOTSTRAPPED_ADMIN_EMAIL = 'riowijayanto1992@gmail.com';

let cachedConfig: FirebaseAppletConfig | null = null;
let cachedApp: App | null = null;
let cachedDb: Firestore | null = null;
let configLoaded = false;

export function loadFirebaseAppletConfig(): FirebaseAppletConfig | null {
  if (configLoaded) return cachedConfig;
  configLoaded = true;
  try {
    if (!fs.existsSync(CONFIG_PATH)) return null;
    const raw = fs.readFileSync(CONFIG_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<FirebaseAppletConfig>;
    if (!parsed.projectId || parsed.projectId === 'remixed-project-id') {
      return null;
    }
    cachedConfig = {
      projectId: parsed.projectId,
      firestoreDatabaseId:
        parsed.firestoreDatabaseId && parsed.firestoreDatabaseId !== 'remixed-firestore-database-id'
          ? parsed.firestoreDatabaseId
          : undefined,
    };
    return cachedConfig;
  } catch {
    return null;
  }
}

export function getFirebaseAdminApp(): App | null {
  if (cachedApp) return cachedApp;
  const config = loadFirebaseAppletConfig();
  if (!config) return null;

  cachedApp = getApps().length
    ? getApp()
    : initializeApp({
        projectId: config.projectId,
      });
  return cachedApp;
}

export function getAdminFirestore(): Firestore | null {
  if (cachedDb) return cachedDb;
  const config = loadFirebaseAppletConfig();
  const app = getFirebaseAdminApp();
  if (!app || !config) return null;

  cachedDb =
    config.firestoreDatabaseId && config.firestoreDatabaseId !== '(default)'
      ? getFirestore(app, config.firestoreDatabaseId)
      : getFirestore(app);
  return cachedDb;
}

/**
 * Verifies a Firebase ID token signature & claims without requiring IAM permissions.
 * Does NOT call checkRevoked=true (which requires roles/firebaseauth.viewer).
 */
export async function verifyFirebaseIdToken(idToken: string): Promise<DecodedIdToken> {
  const app = getFirebaseAdminApp();
  if (!app) {
    throw new Error('FIREBASE_CONFIG_MISSING');
  }
  return getAuth(app).verifyIdToken(idToken);
}

export interface FirestoreAccessProbe {
  connected: boolean;
  projectId: string | null;
  databaseId: string | null;
  reason: 'ok' | 'config_missing' | 'iam_permission_denied' | 'error';
  message: string;
}

export function isPermissionDeniedError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = (err as { code?: unknown }).code;
  const msg = String((err as { message?: unknown }).message ?? '');
  return (
    code === 7 ||
    code === 'permission-denied' ||
    code === 'PERMISSION_DENIED' ||
    msg.includes('PERMISSION_DENIED') ||
    msg.includes('Missing or insufficient permissions')
  );
}

export async function probeAdminFirestoreAccess(): Promise<FirestoreAccessProbe> {
  const config = loadFirebaseAppletConfig();
  const db = getAdminFirestore();
  if (!config || !db) {
    return {
      connected: false,
      projectId: config?.projectId ?? null,
      databaseId: config?.firestoreDatabaseId ?? null,
      reason: 'config_missing',
      message: 'Konfigurasi Firebase belum tersedia.',
    };
  }

  try {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeoutPromise = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => reject(new Error('FIRESTORE_PROBE_TIMEOUT')), 5_000);
      timer.unref?.();
    });
    try {
      await Promise.race([db.collection('system_config').doc('CGK').get(), timeoutPromise]);
    } finally {
      if (timer) clearTimeout(timer);
    }
    return {
      connected: true,
      projectId: config.projectId,
      databaseId: config.firestoreDatabaseId ?? '(default)',
      reason: 'ok',
      message: 'Koneksi server-side Cloud Firestore aktif.',
    };
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      return {
        connected: false,
        projectId: config.projectId,
        databaseId: config.firestoreDatabaseId ?? '(default)',
        reason: 'iam_permission_denied',
        message:
          'Izin IAM Firestore (roles/datastore.user) belum diberikan pada akun layanan pratinjau.',
      };
    }
    return {
      connected: false,
      projectId: config.projectId,
      databaseId: config.firestoreDatabaseId ?? '(default)',
      reason: 'error',
      message: 'Gagal menghubungi Cloud Firestore dari server.',
    };
  }
}
