import type { Request, Response } from 'express';

export const SESSION_COOKIE_NAME = 'arff_session';

export function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const rawVal = part.slice(eqIdx + 1).trim();
    try {
      result[key] = decodeURIComponent(rawVal);
    } catch {
      result[key] = rawVal;
    }
  }
  return result;
}

export function getSessionCookie(req: Request): string | null {
  const cookies = parseCookieHeader(req.header('cookie'));
  return cookies[SESSION_COOKIE_NAME] || null;
}

/**
 * Sets an HttpOnly session cookie safe for embedded preview iframes (SameSite=None; Secure; Partitioned).
 */
export function setSessionCookie(res: Response, token: string, expiresAtMs: number): void {
  const maxAgeSec = Math.max(1, Math.floor((expiresAtMs - Date.now()) / 1000));
  const value = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${maxAgeSec}`,
    `Expires=${new Date(expiresAtMs).toUTCString()}`,
    'HttpOnly',
    'Secure',
    'SameSite=None',
    'Partitioned',
  ].join('; ');
  res.append('Set-Cookie', value);
}

export function clearSessionCookie(res: Response): void {
  const value = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'Max-Age=0',
    'Expires=Thu, 01 Jan 1970 00:00:00 GMT',
    'HttpOnly',
    'Secure',
    'SameSite=None',
    'Partitioned',
  ].join('; ');
  res.append('Set-Cookie', value);
}

/**
 * Validates same-origin or custom header on cookie-authenticated mutating requests to mitigate CSRF.
 */
export function isSafeCookieMutation(req: Request): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }

  // Explicitly block cross-site browser requests regardless of custom headers
  const secFetchSite = req.header('sec-fetch-site')?.trim().toLowerCase();
  if (secFetchSite === 'cross-site') {
    return false;
  }

  // Custom non-simple request header guarantees CORS preflight passed
  const requestedWith = req.header('x-requested-with');
  if (requestedWith && requestedWith.trim() === 'ARFF-GOMS-Web') {
    return true;
  }

  const origin = req.header('origin');
  const host = req.header('x-forwarded-host') || req.header('host');
  const allowedAppUrl = process.env.APP_URL?.trim();

  if (!origin) {
    // Fail-closed: require either exact X-Requested-With header or matching Origin
    return false;
  }

  if (host && (origin === `https://${host}` || origin === `http://${host}`)) {
    return true;
  }
  if (allowedAppUrl && origin === allowedAppUrl) {
    return true;
  }
  return false;
}
