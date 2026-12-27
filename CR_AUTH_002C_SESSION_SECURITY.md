# CR-AUTH-002C — Session Security Verification (Increment 2)

**Status Keseluruhan:** `PASS` (diverifikasi melalui tinjauan kode dan tes otomatis; tidak ada secret atau token ditampilkan).

| Kontrol Keamanan | Implementasi Aktual | Status |
|---|---|---|
| Google ID Token Verification | `verifyFirebaseIdToken()` (`firebase-admin/auth`, verifikasi tanda tangan & klaim; tanpa `checkRevoked` karena tidak memerlukan IAM Auth) | `PASS` |
| Firebase Admin Authentication | Terinisialisasi via `projectId` eksplisit; login kata sandi lokal telah dihapus permanen (`/api/auth/login` → `404`) | `PASS` |
| `HttpOnly` Cookie | `arff_session` disetel dengan atribut `HttpOnly` (`server/security/cookies.ts`) | `PASS` |
| `Secure` Cookie pada HTTPS | Atribut `Secure` selalu aktif pada `setSessionCookie()` dan `clearSessionCookie()` | `PASS` |
| `SameSite` Policy | `SameSite=None; Secure; Partitioned` (aman untuk iframe pratinjau HTTPS modern) | `PASS` |
| CSRF Protection | `isSafeCookieMutation()` menolak `Sec-Fetch-Site: cross-site`, mewajibkan header kustom `X-Requested-With: ARFF-GOMS-Web` atau `Origin` cocok dengan `Host`/`X-Forwarded-Host`/`APP_URL` | `PASS` |
| Session Expiration | TTL `480` menit (8 jam) dari `system_config/CGK`; dicek di `verifySessionToken()` dan sesi kedaluwarsa dihapus | `PASS` (`HARDEN-007`) |
| Session Revocation | `revokeAllUserSessions()` dan `revokeSessionByToken()` langsung menghapus & menandai `revoked` di memori serta Firestore | `PASS` (`HARDEN-008`) |
| Logout | `POST /api/auth/logout` mencabut sesi server-side, membersihkan cookie `Max-Age=0`, dan mencatat `auth.logout` | `PASS` (`HARDEN-008`) |
| Invalid / Missing Token Rejection | Token kosong/salah/palsu ditolak `401 FIREBASE_TOKEN_REQUIRED` / `401 INVALID_FIREBASE_TOKEN` / `401 INVALID_TOKEN` | `PASS` (`HARDEN-009`) |
| Disabled / Suspended / Pending Account | Ditolak `403 ACCOUNT_SUSPENDED` / `403 ACCOUNT_INACTIVE` dan sesi aktif dicabut | `PASS` (`HARDEN-010`) |
| Allowlist Enforcement | `requireAllowlist: true` aktif di `system_config/CGK`; ditegakkan di Gate 4 login & setiap request terproteksi | `PASS` |
| Centralized RBAC (`10 × 18`) | Ditegakkan di backend (`requirePermission`), tidak dapat dilewati dari client | `PASS` (`HARDEN-006`) |
| Airport-scope Isolation (`CGK`) | Header `x-airport-code` / query `airportCode` selain `CGK` dan pengguna tanpa scope `CGK` ditolak `403 AIRPORT_SCOPE_DENIED` | `PASS` (`HARDEN-011`) |
| HMAC Signing Key (`SESSION_SECRET`) | `sessionSecretConfigured: true` di runtime aktif; `timingSafeEqual` untuk verifikasi tanda tangan | `PASS` |

## Catatan Terbuka
- Pencabutan token langsung di sisi Firebase Auth (`verifyIdToken(token, true)`) berstatus **`NOT TESTED` / tidak aktif** karena memerlukan `roles/firebaseauth.viewer` dan aktivasi Identity Toolkit API pada proyek runtime.
- Nilai `STRICT_SECRET_FAIL_FAST` tidak diekspos ke API publik (`NOT TESTED` dari luar server runtime).
