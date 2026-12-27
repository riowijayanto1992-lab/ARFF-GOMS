# ARFF CORE — `AUTH-FREEZE V1.0` Administrator Registry Integrity

**Status:** **`PASS`** (konsistensi data live terverifikasi + penguatan atomik kode selesai dan diuji)

---

## 1. Peran & Hubungan Tiga Koleksi Inti

| Koleksi / Dokumen | Peran Arsitektural | Field Wajib / Referensi Aturan |
| --- | --- | --- |
| `users/{uid}` | Rekaman profil, role RBAC (`system_administrator`), `accountStatus`, `allowlisted`, `emailVerified`, `airportScope: ['CGK']` | Authoritative source of truth akun pengguna di server |
| `admins/{uid}` | Marker penunjang Firestore Security Rules (`isAdmin()` pada `firestore.rules:48`, `129–136`, `394–403`) | Tepat **3 field** (`isValidAdminMarker`): `uid` (string), `email` (string), `createdAt` (timestamp) |
| `system_bootstrap/CGK` | Sentinel pengunci bootstrap satu kali per bandara | `locked: true`, `airportCode: 'CGK'`, `bootstrappedUid`, `bootstrappedAt`, `lockReason` |

## 2. Kondisi Data Aktual (Read-Only, Tanpa Identitas Mentah)
- `usersCount`: `1` (administrator aktif, terverifikasi, `allowlisted: true`, cakupan `CGK`)
- `adminsCount`: `1` (kunci field aktual tepat `['createdAt', 'email', 'uid']` dengan tipe `{ string, string, timestamp }`)
- `adminsMatchUsers`: **`true`**
- `activeAdminInAdminsRegistry`: **`true`**
- `duplicateEmails` / duplicate administrator: **`0`**
- `system_bootstrap/CGK`: **`locked: true`** (`reconciled_existing_admin`, merujuk administrator aktif yang sama)

## 3. Temuan & Perbaikan Atomik (`server/store/stage2FirestoreSync.ts`)
1. **Temuan Sebelumnya:** `claimBootstrapLockAtomic` sebelumnya menulis `system_bootstrap/{airportCode}`, `users/{uid}`, dan `audit_logs/{eventId}` dalam transaksi, tetapi belum menyertakan marker `admins/{uid}`. Hal ini berisiko menimbulkan ketidaksinkronan jika suatu saat lingkungan baru di-bootstrap ulang.
2. **Perbaikan yang Diterapkan:**
   - `claimBootstrapLockAtomic` kini menulis **`admins/{uid}` dengan tepat 3 field** (`uid`, `email`, `createdAt: new Date(input.user.createdAt)`) secara atomik dalam `runTransaction` yang sama bersama `system_bootstrap/{airportCode}`, `users/{uid}`, dan `audit_logs/{eventId}`.
   - `reconcileBootstrapSentinel` kini **membaca & memvalidasi `admins/{adminUid}` di dalam transaksi** yang sama dan gagal tertutup (`rejected_invalid_admin`, `reason: 'admin_registry_missing_or_mismatch'`) apabila marker hilang atau tidak cocok. Helper ini **tidak pernah menulis atau mengubah** koleksi `admins` maupun `users`.
3. **Catatan Non-Production:** Data live `users` dan `admins` **tidak diubah**; seluruh perbaikan diverifikasi melalui uji sintetis terisolasi (`FREEZE-001` s.d. `FREEZE-007` dan `HARDEN-002`).

## 4. Cakupan Pengujian Terkait
- `FREEZE-001`: atomic write 4 dokumen termasuk marker `admins` tepat 3 field (`PASS`)
- `FREEZE-002`: kegagalan tulis audit membatalkan seluruh transaksi tanpa dokumen yatim (`PASS`)
- `FREEZE-003 & FREEZE-004`: penolakan marker `admins` hilang, `airportScope` salah (`SUB`), status `suspended`, dan `airportCode` tidak valid (`PASS`)
- `FREEZE-005 & FREEZE-006`: konkurensi `reconcileBootstrapSentinel` hanya 1 `reconciled`, sisanya `already_locked` (`NO-OP`), 1 event audit (`PASS`)
