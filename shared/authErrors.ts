/**
 * Pure, zero-dependency authentication error message mapper for ARFF CORE.
 *
 * Security guarantees (CR-AUTH-002C Increment 6):
 * - Formal, consistent Bahasa Indonesia messages.
 * - Anti-enumeration: identical message for unregistered, pending, or non-matching bootstrap UID.
 * - Never exposes stack traces, internal database paths, service account identities,
 *   secret configuration names, or raw backend/SDK error strings.
 */

export const AUTH_ERROR_MESSAGES = {
  NO_ACCESS: 'Akun Anda belum memiliki akses ke ARFF CORE. Silakan hubungi administrator.',
  NO_PERMISSION:
    'Akun Anda tidak memiliki izin untuk mengakses layanan ARFF CORE. Silakan hubungi administrator.',
  ACCOUNT_DISABLED: 'Akses akun Anda sedang dinonaktifkan. Silakan hubungi administrator.',
  EMAIL_UNVERIFIED:
    'Alamat email akun Google Anda belum terverifikasi. Silakan verifikasi email lalu coba kembali.',
  NETWORK_ERROR: 'Koneksi layanan sedang terganggu. Silakan periksa jaringan Anda lalu coba kembali.',
  SERVICE_UNAVAILABLE:
    'Layanan ARFF CORE sementara tidak tersedia. Silakan coba beberapa saat lagi.',
  AUTH_FAILED: 'Autentikasi gagal diproses. Silakan coba kembali.',
  SESSION_EXPIRED: 'Sesi Anda telah berakhir. Silakan masuk kembali.',
  POPUP_BLOCKED:
    'Jendela masuk Google diblokir oleh peramban. Izinkan jendela sembul lalu coba kembali.',
  POPUP_CANCELLED: 'Proses masuk dibatalkan. Silakan coba kembali.',
} as const;

interface ApiLikeError {
  name?: unknown;
  code?: unknown;
  status?: unknown;
}

export function mapAuthErrorToUserMessage(err: unknown): string {
  const errObj = err && typeof err === 'object' ? (err as ApiLikeError) : null;
  const code = typeof errObj?.code === 'string' ? errObj.code : '';
  const status = typeof errObj?.status === 'number' ? errObj.status : 0;

  if (errObj?.name === 'ApiClientError' || (code && !code.startsWith('auth/'))) {
    switch (code) {
      case 'NOT_ALLOWLISTED':
      case 'BOOTSTRAP_FORBIDDEN':
      case 'ACCOUNT_INACTIVE':
        // Anti-enumeration: never distinguish unregistered, pending, or non-matching bootstrap UID
        return AUTH_ERROR_MESSAGES.NO_ACCESS;
      case 'AIRPORT_SCOPE_DENIED':
      case 'INVALID_ROLE':
      case 'FORBIDDEN':
        return AUTH_ERROR_MESSAGES.NO_PERMISSION;
      case 'EMAIL_NOT_VERIFIED':
        return AUTH_ERROR_MESSAGES.EMAIL_UNVERIFIED;
      case 'ACCOUNT_SUSPENDED':
        return AUTH_ERROR_MESSAGES.ACCOUNT_DISABLED;
      case 'INVALID_FIREBASE_TOKEN':
      case 'FIREBASE_TOKEN_REQUIRED':
      case 'INVALID_TOKEN':
      case 'UNAUTHENTICATED':
        return AUTH_ERROR_MESSAGES.SESSION_EXPIRED;
      case 'PERSISTENCE_UNAVAILABLE':
      case 'PERSISTENCE_WRITE_FAILED':
      case 'SESSION_SECRET_NOT_CONFIGURED':
      case 'INTERNAL_SERVER_ERROR':
        return AUTH_ERROR_MESSAGES.SERVICE_UNAVAILABLE;
      case 'CSRF_REJECTED':
      case 'BOOTSTRAP_LOCKED':
      case 'RATE_LIMITED':
        return AUTH_ERROR_MESSAGES.AUTH_FAILED;
      default:
        return status >= 500
          ? AUTH_ERROR_MESSAGES.SERVICE_UNAVAILABLE
          : AUTH_ERROR_MESSAGES.AUTH_FAILED;
    }
  }

  if (code === 'auth/network-request-failed') {
    return AUTH_ERROR_MESSAGES.NETWORK_ERROR;
  }
  if (code === 'auth/popup-blocked') {
    return AUTH_ERROR_MESSAGES.POPUP_BLOCKED;
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return AUTH_ERROR_MESSAGES.POPUP_CANCELLED;
  }
  if (code.startsWith('auth/')) {
    return AUTH_ERROR_MESSAGES.AUTH_FAILED;
  }
  if (err instanceof TypeError) {
    return AUTH_ERROR_MESSAGES.NETWORK_ERROR;
  }

  return AUTH_ERROR_MESSAGES.SERVICE_UNAVAILABLE;
}
