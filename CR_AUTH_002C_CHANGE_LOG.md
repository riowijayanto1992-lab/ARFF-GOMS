# CR-AUTH-002C — Change Log

**Lingkungan:** Non-Produksi  
**Basis Snapshot Rollback:** `docs/archive/pre-cr-auth-002c-snapshot/`

## File Dimodifikasi
1. **`server/store/stage2FirestoreSync.ts`**
   - Menambahkan metode *dormant* `reconcileBootstrapSentinel(...)` (transaksional, idempoten, validasi `airportCode`, verifikasi admin aktif, tanpa memalsukan `auth.bootstrap`; **tidak dipanggil otomatis** di startup maupun route).
2. **`src/context/AuthContext.tsx`**
   - Menggunakan dan mengekspor ulang `mapAuthErrorToUserMessage` dari `shared/authErrors.ts` (mempertahankan seluruh perilaku autentikasi, `setBackendSessionError(mapAuthErrorToUserMessage(err))`, dan tampilan `LoginPage.tsx`).
3. **`package.json`**
   - Menambahkan `tests/crAuth002c.hardening.test.ts` ke skrip `"test"` (mempertahankan seluruh 10 file tes sebelumnya).

## File Baru Ditambahkan
1. **`shared/authErrors.ts`** — Pemetaan pesan kesalahan autentikasi Bahasa Indonesia formal, *anti-enumeration*, tanpa ketergantungan React/Firebase, dan bebas kebocoran informasi internal.
2. **`tests/crAuth002c.hardening.test.ts`** — Suite pengujian *hardening* (`HARDEN-001` s.d. `HARDEN-014`).
3. **`docs/archive/pre-cr-auth-002c-snapshot/`** — Snapshot cadangan `.bak` beserta `MANIFEST.json` (SHA-256 terverifikasi).
4. **10 dokumen deliverable `CR-AUTH-002C`**, termasuk `ARFF_CORE_AUTHENTICATION_BASELINE_FREEZE.md`.

## Yang Tidak Diubah
- `src/pages/LoginPage.tsx`, `shared/rbac.ts` (`10 × 18`), `server/services/authService.ts`, `server/middleware/authenticate.ts`, `server/security/cookies.ts`, `server/security/tokens.ts`, `firestore.rules`, `storage.rules`, konfigurasi Firebase/IAM, dan seluruh data aktif di Cloud Firestore.
