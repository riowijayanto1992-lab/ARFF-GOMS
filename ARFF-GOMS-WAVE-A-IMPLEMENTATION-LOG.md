# LOG IMPLEMENTASI GELOMBANG A — ARFF-GOMS CGK
## Lingkungan Pengembangan Terisolasi (Branch: `feat/wave-a-security-persistence`)

- **Organisasi:** PT Angkasa Pura Indonesia — Divisi ARFF / PKP-PK
- **Bandar Udara:** Bandar Udara Internasional Soekarno-Hatta (`CGK/WIII`)
- **Sistem:** ARFF Governance & Operational Management System (`ARFF-GOMS CGK`)
- **Tanggal Pelaksanaan:** 23 Desember 2026
- **Otorisasi:** Keputusan Project Owner — **`APPROVED WITH CONDITIONS` (Gelombang A Saja)**
- **Lingkungan Pengujian:** Pengembangan terisolasi (`TransactionalFakeFirestoreDb` + `MemoryStore`), **0 mutasi** terhadap database produksi, IAM, Secret Manager produksi, `firestore.rules`, `storage.rules`, billing, maupun deployment.
- **Status Komponen Eksternal (4 Layanan):** Tetap **`BLOCKED`**
- **Status Gelombang B, Gelombang C, Gate 5, & Tahap 3:** **BELUM DIMULAI**

---

## 1. Baseline Git & Rencana Rollback

| Atribut | Nilai Aktual |
|---|---|
| **Branch Baseline** | `main` *(tetap tidak disentuh di `f395e7e`)* |
| **Root Commit Hash Baseline** | `f395e7ead56f3e62195656b1cd17733543674f0f` (`parent: none / root`) |
| **Annotated Tag** | `baseline-pre-wave-a` (`bc1066ae4bb6e73b3407b6e2c560f3321be1131a`) *(124 file, 32.348 baris)* |
| **Branch Implementasi Gelombang A** | `feat/wave-a-security-persistence` |
| **Commit Implementasi Dilaporkan** | `484e8cbd64c10f6accd2daaf9eb27dff2482a9fa` (`parent: f395e7ead56f3e62195656b1cd17733543674f0f`) |
| **Commit Lanjutan `HEAD` (Deploy Fix)** | `2fb9b276397bc3b44dd9d83298ff31eccb0c8b5a` (`parent: 484e8cbd64c10f6accd2daaf9eb27dff2482a9fa`) |
| **Git Status & `git diff --check`** | `nothing to commit, working tree clean` \| `baseline..484e8cb`: `PASS` \| `baseline..HEAD`: `PASS` |
| **Prosedur Rollback Aman (Non-Destruktif)** | 1) Buat arsip: `git tag backup-wave-a feat/wave-a-security-persistence` · 2) Simpan perubahan lokal bila ada: `git stash push -u -m "pre-rollback"` · 3) Kembali ke baseline tanpa menyentuh riwayat `main`: `git switch main` · 4) Bila sudah pernah di-merge ke `main`, gunakan `git revert`, **bukan** `git reset --hard` *(lihat `WA-REV-04`)*. |
| **Perintah Inspeksi Diff Penuh** | `git diff baseline-pre-wave-a..484e8cb` dan `git diff baseline-pre-wave-a..HEAD` |
| **Verifikasi File Terproteksi** | `git diff --name-only baseline-pre-wave-a..HEAD -- shared/rbac.ts firestore.rules storage.rules firebase-applet-config.json firebase-blueprint.json .env .env.example` → **0 baris (`PROTECTED_CLEAN`)** |

---

## 2. Log Implementasi per Finding ID

### 2.1 `G1-REV-02` (HIGH) — *Write-Before-Commit*, Anti-Fallback Produksi, & Pengamanan `/api/auth`
- **Status:** **`IMPLEMENTED (Dev/Isolated)`** *(Menunggu verifikasi IAM & `FS-LIVE-01..08` pada lingkungan live)*
- **File Terdampak:** `server/store/stage2FirestoreSync.ts`, `server/app.ts`, `server/routes/authRoutes.ts`, `server/routes/systemRoutes.ts`
- **Perubahan Utama:**
  1. Menambahkan `captureStoreSnapshot()` dan `restoreStoreSnapshot()` yang mencadangkan serta memulihkan seluruh state `MemoryStore` (termasuk `users`, `emailIndex`, `sessions`, `auditEvents`, `auditIdempotencyKeys`, `bootstrapLock`, serta seluruh koleksi Tahap 2).
  2. Menambahkan *per-request atomic `WriteBatch` staging* berbasis `AsyncLocalStorage` (`runInWriteBatch()` / `stageSet()` / `stageDelete()`) di `Stage2FirestoreSync`, sehingga mutasi multi-dokumen (dokumen + versi + `audit_logs`, atau rotasi `server_sessions` + `audit_logs`) di-commit dalam **satu `batch.commit()` atomik** sebelum respons dikirim.
  3. Bila `batch.commit()` / tulis Firestore gagal (`PersistenceWriteError`), server mengembalikan **HTTP `503 PERSISTENCE_WRITE_FAILED`**, memulihkan `MemoryStore` ke snapshot sebelum mutasi (**zero split-brain**), dan **tidak mengirimkan `Set-Cookie`**.
  4. Menambahkan `isStrictPersistenceMode()` (`NODE_ENV === 'production' && ALLOW_IN_MEMORY_ADAPTER !== 'true'`): pada mode produksi tanpa koneksi Firestore aktif, rute operasional (`/api/users`, `/api/audit`, `/api/documents`, `/api/exercises`, `/api/regulatory`, `/api/sop`, `/api/knowledge`) dan mutasi `/api/auth` (`/bootstrap`, `/firebase-session`, `/session`, `/login`) langsung ditolak dengan **HTTP `503 PERSISTENCE_UNAVAILABLE`** (tanpa fallback diam-diam ke RAM).
  5. Endpoint `/api/system/health` kini melaporkan `serviceAvailable` dan `persistenceStatus` secara jujur (`firebase` / `unavailable` / `in-memory-local-adapter`).
  6. Pada `handleFirebaseSessionExchange` (`POST /api/auth/firebase-session` & `/api/auth/session`), verifikasi token Firebase baru kini dijalankan **terlebih dahulu** sebelum mencabut cookie sesi lama (`priorToken`), sehingga token baru yang tidak valid atau kegagalan tulis `server_sessions` (`503`) tidak merusak sesi pengguna sebelumnya.
  7. Mendokumentasikan *explicit public exception allowlist* di kepala `createAuthRoutes()`.

### 2.2 `G2-REV-02` (HIGH) & `IND-03` (MEDIUM) — *Fail-Fast* `SESSION_SECRET` dengan Entropi 256-Bit
- **Status:** **`IMPLEMENTED (Dev/Isolated)`** *(Peringatan: deployment produksi Cloud Run **wajib** menyetel `SESSION_SECRET` valid di Secret Manager sebelum start)*
- **File Terdampak:** `server/security/tokens.ts`
- **Perubahan Utama:**
  1. Menambahkan fungsi murni terekspos `validateSessionSecret(rawSecret)` yang menolak string kosong, spasi awal/akhir, pola placeholder/lemah (`changeme`, `placeholder`, `default-secret`, dll.), karakter berulang/entropi rendah, serta kunci **128-bit** (32 hex).
  2. Menerima hanya kunci **256-bit** sejati: **heksadesimal `>= 64` karakter** (entropi Shannon `>= 3,0`, minimal 8 karakter unik) **atau** **base64/base64url `>= 43` karakter tanpa padding** (entropi Shannon `>= 3,5`, minimal 16 karakter unik).
  3. Mengubah `resolveSigningSecret()` pada `NODE_ENV === 'production'` menjadi **FATAL fail-fast (`throw Error`)** tanpa pernah mencetak nilai secret ke log. Mode non-produksi tetap nyaman untuk pengujian/preview lokal.

### 2.3 `G2-REV-03` (HIGH) & `IND-02` (HIGH) — Kunci Sentinel `system_bootstrap/CGK` & Anti-Race
- **Status:**
  - **Jalur 1 (`POST /api/auth/bootstrap`)**: **`IMPLEMENTED (Dev/Isolated)`**
  - **Jalur 2 (`loginWithFirebaseIdToken()` auto-provisioning)**: **`IMPLEMENTED (Dev/Isolated)`**
  - **Jalur 3 (`firestore.rules:421`)**: **`PENDING (Menunggu Persetujuan Perubahan Rules)`** *(tidak diubah sesuai ketentuan Gelombang A)*
- **File Terdampak:** `server/store/memoryStore.ts`, `server/store/stage2FirestoreSync.ts`, `server/services/authService.ts`, `server/routes/authRoutes.ts`
- **Perubahan Utama:**
  1. Menambahkan model `BootstrapLockRecord` dan field `bootstrapLock` pada `MemoryStore` (direset di `reset()`), serta hidrasi dokumen `system_bootstrap/CGK` di `Stage2FirestoreSync.attachAndHydrate()`.
  2. Menambahkan *intra-instance async mutex* (`withBootstrapLock()`) dan transaksi atomik `claimBootstrapLockAtomic()` (`db.runTransaction` bila tersedia) yang membaca `system_bootstrap/CGK`, menolak jika sudah terkunci (`409 BOOTSTRAP_LOCKED`), serta menyimpan `system_bootstrap/CGK`, `users/{uid}`, dan `audit_logs/{eventId}` secara atomik.
  3. Memperbarui `isBootstrapRequired()` agar mengembalikan `false` jika `store.bootstrapLock?.locked` bernilai `true`.
  4. Menutup **Jalur 2 (`IND-02`)** pada `loginWithFirebaseIdToken()`: jika `store.bootstrapLock?.locked` atau `store.hasAnyAdmin()`, email pemilik tidak pernah di-*reprovision* otomatis dan langsung ditolak dengan **HTTP `403 ACCOUNT_NOT_PROVISIONED`** disertai pencatatan audit `auth.access_denied`.

### 2.4 `G2-REV-04` (MEDIUM) — *Break-Glass* Nonaktif Default & CSRF Wajib di `/api/auth/login`
- **Status:** **`IMPLEMENTED (Dev/Isolated)`**
- **File Terdampak:** `server/services/authService.ts`, `server/routes/authRoutes.ts`, `tests/stage1.acceptance.test.ts`, `tests/stage2.acceptance.test.ts`
- **Perubahan Utama:**
  1. Menambahkan `isBreakGlassEnabled()` (`process.env.NODE_ENV !== 'production' || process.env.BREAK_GLASS_ENABLED === 'true'`). Pada mode produksi, `POST /api/auth/login` default mengembalikan **HTTP `403 BREAK_GLASS_DISABLED`** (baik di lapisan route maupun service) dan mencatat audit `auth.login_failed` (`reason: 'break_glass_disabled'`).
  2. Memasang `isSafeCookieMutation(req)` pada `POST /api/auth/login` tanpa pengecualian (menolak permintaan lintas-origin atau tanpa `Origin`/`X-Requested-With: ARFF-GOMS-Web` dengan **HTTP `403 CSRF_REJECTED`**).
  3. Google SSO tetap menjadi metode autentikasi utama; reset kata sandi tetap `manual_admin_only` tanpa SMTP.
  4. Memperbarui helper login pada `tests/stage1.acceptance.test.ts` dan `tests/stage2.acceptance.test.ts` agar mengirim header `X-Requested-With: ARFF-GOMS-Web` (selaras dengan `src/api/client.ts` dan `src/api/knowledgeClient.ts`), tanpa melemahkan guard CSRF server.

### 2.5 `IND-04` (HIGH) — Penonaktifan Total `allowQuarantineBypassForVerifiedText` di Produksi
- **Status:** **`IMPLEMENTED (Dev/Isolated)`** *(Komponen Malware Scanner tetap `BLOCKED`)*
- **File Terdampak:** `server/routes/knowledgeRoutes.ts`, `server/services/knowledgeService.ts`
- **Perubahan Utama:**
  1. Di `knowledgeRoutes.ts` (`POST /api/knowledge/process/:sourceType/:id`), flag bypass otomatis dipaksa `false` ketika `process.env.NODE_ENV === 'production'`.
  2. Di `knowledgeService.ts` (*defense-in-depth*), bypass tetap ditolak saat `NODE_ENV === 'production'`, dokumen tetap berstatus **`QUARANTINED`** (`malwareScanStatus: 'PENDING_INTEGRATION'`), tidak ada `knowledgeChunks` yang diterbitkan, dan upaya bypass dicatat pada metadata audit `securityNote: 'QUARANTINE_BYPASS_IGNORED'`.

---

## 3. Daftar File Berubah & Ringkasan `git diff`

### File yang Dimodifikasi (`12` file terlacak + `1` file pengujian baru)

```text
 package.json                        |   2 +-
 server/app.ts                       | 125 +++++++++---
 server/routes/authRoutes.ts         | 204 +++++++++++++-----
 server/routes/knowledgeRoutes.ts    |   4 +
 server/routes/systemRoutes.ts       |  15 +-
 server/security/tokens.ts           | 142 ++++++++++++-
 server/services/authService.ts      | 366 ++++++++++++++++++++++++++-------
 server/services/knowledgeService.ts |  20 +-
 server/store/memoryStore.ts         |   4 +-
 server/store/stage2FirestoreSync.ts | 397 ++++++++++++++++++++++++++++++------
 tests/stage1.acceptance.test.ts     |   5 +-
 tests/stage2.acceptance.test.ts     |  10 +-
 12 files changed, 1053 insertions(+), 241 deletions(-)
```

**File Baru:**
- `tests/waveA.security.test.ts` (622 baris — pengujian keamanan, atomisitas, race condition, kegagalan Firestore `503` & pemulihan)
- `ARFF-GOMS-WAVE-A-IMPLEMENTATION-LOG.md` (dokumen ini)
- `ARFF-GOMS-WAVE-A-RTM.md` (matriks keterlacakan remediasi terbaru)

---

## 4. Hasil Pengujian Unit, Integrasi, Keamanan, Regresi, Build & Lint

| Suite / Pemeriksaan | Perintah | Hasil Aktual |
|---|---|---|
| **Stage 1 + Stage 2 + Remediation Security (Regresi)** | `npm test -- --test-reporter=spec` | **63 / 63 `PASS`** |
| **Gelombang A Security & Atomicity (`tests/waveA.security.test.ts`)** | Termasuk dalam `npm test` | **6 / 6 `PASS`** |
| **Total Uji Otomatis** | `npm test -- --test-reporter=spec` | **`69 / 69 PASS` (`0 FAIL`, 19,7 dtk)** |
| **TypeScript Check (`tsc --noEmit`)** | `lint_applet` | **`PASS` (exit code 0, 0 error)** |
| **Production Build (`vite build`)** | `compile_applet` | **`PASS` (Build succeeded)** |

### Rincian Bukti Pengujian Gelombang A (`tests/waveA.security.test.ts`)

1. **`G2-REV-02 & IND-03` (`PASS`)** — Menolak `undefined`, kosong, spasi, 16-char, 32-char hex (128-bit), placeholder (`changeme-...`), dan pola berulang (`a*64`, `abcd*16`); menerima hex 64-char dan base64url 43-char (256-bit); memicu `FATAL [G2-REV-02/IND-03]` pada mode produksi tanpa membocorkan nilai secret.
2. **`G2-REV-03 & IND-02` (`PASS`)** — 3 permintaan `POST /api/auth/bootstrap` paralel menghasilkan tepat **`[201, 409, 409]`**, hanya `1` transaksi atomik (`txCount === 1`), `system_bootstrap/CGK` tersimpan `locked: true`, tetap terkunci pasca simulasi restart + hidrasi; permintaan `POST /api/auth/firebase-session` berikutnya untuk `BOOTSTRAPPED_ADMIN_EMAIL` (setelah akun dihapus dari store) ditolak **`403 ACCOUNT_NOT_PROVISIONED`** tanpa *auto-reprovisioning* dan tanpa cookie.
3. **`G2-REV-04` (`PASS`)** — `POST /api/auth/login` di `NODE_ENV=production` default ditolak **`403 BREAK_GLASS_DISABLED`**; saat `BREAK_GLASS_ENABLED=true`, permintaan lintas-origin (`https://evil.example.com`) tetap ditolak **`403 CSRF_REJECTED`**, sedangkan permintaan same-origin berhasil **`200`**.
4. **`G1-REV-02` Anti-Fallback (`PASS`)** — Pada `NODE_ENV=production` tanpa koneksi Firestore, `/api/system/health` mengembalikan `{ serviceAvailable: false, persistenceStatus: "unavailable" }`, sementara `/api/regulatory` dan `POST /api/auth/firebase-session` ditolak **`503 PERSISTENCE_UNAVAILABLE`**.
5. **`G1-REV-02 & ATOM` Kegagalan Firestore `503` & Pemulihan (`PASS`)** —
   - Log server: `[Stage2FirestoreSync] audit_logs.create,regulatory_documents.set,regulatory_versions.set failed` → HTTP **`503 PERSISTENCE_WRITE_FAILED`**.
   - **Zero split-brain terverifikasi di kedua sisi:** `MemoryStore.regulatoryDocuments.size === 0`, `auditEvents.length` kembali ke nilai awal, `FakeFirestoreDb.countCollection('regulatory_documents') === 0`, dan `GET /api/regulatory` berikutnya mengembalikan `total: 0`.
   - **Pemulihan terverifikasi:** permintaan `POST /api/regulatory` berikutnya setelah fault dibersihkan berhasil **`201`** dengan `1` dokumen di `MemoryStore` dan `1` dokumen di `FakeFirestoreDb`.
   - **Pergantian akun aman:** token baru tidak valid (`401`) tidak mencabut cookie lama (`200` di `/api/auth/me`).
   - **Kegagalan tulis `server_sessions`:** log server `[Stage2FirestoreSync] audit_logs.create,server_sessions.set,server_sessions.delete failed` → HTTP **`503 PERSISTENCE_WRITE_FAILED`**, tanpa header `Set-Cookie`, dan cookie sesi lama tetap valid (`200` di `/api/auth/me`).
6. **`IND-04` (`PASS`)** — Dalam `NODE_ENV=production`, `system_administrator` mengirim `{ allowQuarantineBypassForVerifiedText: true }` ke `POST /api/knowledge/process/regulatory/:id`: hasil tetap **`QUARANTINED`**, `malwareScanStatus: 'PENDING_INTEGRATION'`, `0` chunk diterbitkan, dan audit mencatat `securityNote: 'QUARANTINE_BYPASS_IGNORED'`.

---

## 5. Bukti Kepatuhan Batas Ruang Lingkup

| Pemeriksaan | Hasil |
|---|---|
| `shared/rbac.ts` (10 role × 18 permission, `isDraftGovernance: true`) | **Tidak berubah (`0` diff)** |
| `firestore.rules` (termasuk `firestore.rules:421` — Jalur 3 `IND-02`) | **Tidak berubah (`0` diff)** — dicatat **`PENDING`** |
| `storage.rules` | **Tidak berubah (`0` diff)** |
| `firebase-applet-config.json` & `firebase-blueprint.json` | **Tidak berubah (`0` diff)** |
| `.env` / `.env.example` / Secret Manager produksi | **Tidak berubah (`0` diff)** |
| IAM, database produksi, billing, deployment Cloud Run | **Tidak disentuh** |
| 4 komponen eksternal (AI Provider, Malware Scanner, OCR Engine, Storage Rules) | **Tetap `BLOCKED`** |
| Gelombang B, Gelombang C, Gate 5, & Tahap 3 | **BELUM DIMULAI** |

---

## 6. Catatan Kritis Sebelum Deployment Produksi Berikutnya

1. **Perbaikan Deployment Cloud Run (`G2-REV-02` / `IND-03`):** Saat `NODE_ENV=production` dan `SESSION_SECRET` belum disetel, container Cloud Run tetap mengikat `PORT` sehingga health check (`GET /` dan `GET /api/system/health` → HTTP `200`, `status: "degraded"`, `sessionSecretConfigured: false`) **tidak crash-loop**, sementara seluruh endpoint penerbitan sesi backend (`/api/auth/bootstrap`, `/firebase-session`, `/session`, `/login`) tetap **fail-closed** dengan **HTTP `503 SESSION_SECRET_NOT_CONFIGURED`**. Untuk proyek Cloud Run produksi akhir yang sudah memiliki Secret Manager, aktifkan **`STRICT_SECRET_FAIL_FAST=true`** agar container berhenti paksa (`exit 1`) saat secret tidak tersedia.
2. Sebelum produksi mengaktifkan Google SSO penuh, `G1-REV-02` akan menolak seluruh operasi tulis/baca terlindungi dengan `503 PERSISTENCE_UNAVAILABLE` hingga IAM Firestore untuk proyek produksi aktif.
3. **Jalur 3 `IND-02` (`firestore.rules:421`)** tetap memerlukan persetujuan tertulis terpisah karena Gelombang A melarang modifikasi `firestore.rules`.

---

## 8. Hasil Pelaksanaan Remediasi Terbatas Gelombang A (23 Desember 2026)

- **Otorisasi:** Project Owner menyetujui `ARFF-GOMS-WAVE-A-REMEDIATION-PLAN.md` dengan pilihan **`WA-REV-06` Opsi A**.
- **File Kode & Tes yang Diubah:**
  - `server/security/tokens.ts` (`WA-REV-03`): menolak pola periodik (`period <= 16`) dan urutan karakter monoton (`>= 10`); JSDoc/pesan error dikoreksi jujur sebagai *sanity check* (secret produksi wajib dari 32 byte CSPRNG). Perilaku **`WA-REV-06` Opsi A** dipertahankan.
  - `server/store/stage2FirestoreSync.ts` (`WA-REV-01`, `WA-REV-02`, `WA-REV-07`):
    - Menambahkan `StagedWriteOp` (`collection`, `docId`, `subCollection?`, `subDocId?`), `ScopedDeltaTracker`, `createScopedDeltaTracker()`, `rollbackScopedDelta()`, `rollbackAuthBootstrapScope()`, `runInWriteBatchWithRollback()`, dan `rollbackCurrentScope()`.
    - `flushPendingWrites()` menangkap `writtenSnapshots` secara sinkron sebelum `await batch.commit()`, mengisolasi kegagalan sebagai `PersistenceWriteError` lokal per request (mencegah request konkuren saling mencuri error), dan langsung menjalankan rollback delta ter-scope tanpa menyentuh kunci yang diperbarui request lain.
    - `captureStoreSnapshot()` dan `restoreStoreSnapshot()` tetap diekspor dengan penanda `@deprecated` agar kompatibilitas ekspor terjaga.
    - `isStrictPersistenceMode()` selalu mengembalikan `true` pada `NODE_ENV=production` walau `ALLOW_IN_MEMORY_ADAPTER=true` (mencatat peringatan error sekali).
    - `claimBootstrapLockAtomic()` melempar `PersistenceWriteError` (`BOOTSTRAP_TRANSACTION_REQUIRED`) pada `NODE_ENV=production` bila `db.runTransaction` tidak tersedia.
  - `server/app.ts` (`WA-REV-01`): `flushStage2Writes` beralih ke `runInWriteBatchWithRollback()` + `rollbackCurrentScope()` (idempoten).
  - `server/routes/authRoutes.ts` (`WA-REV-01`): `/login`, `/firebase-session`, `/session`, dan `/logout` beralih ke `runInWriteBatchWithRollback()` + `rollbackCurrentScope()`.
  - `server/services/authService.ts` (`WA-REV-01`): `bootstrapWithFirebaseToken()` dan `loginWithFirebaseIdToken()` beralih ke `rollbackAuthBootstrapScope()`.
  - `tests/waveA.security.test.ts`: menambah pengujian **`WA-REV-02`**, **`WA-REV-03`**, **`CONC-01..05`**, serta **`WA-REV-07`** (2 instance berbagi 1 DB + blokir fallback non-transaksional di produksi).
- **Bukti Verifikasi Aktual:**
  - `npm test -- --test-reporter=spec`: **`76 / 76 PASS` (`0 FAIL`, 21,1 dtk)** — mencakup seluruh regresi Stage 1/2 + 6 uji awal Gelombang A + 7 uji remediasi baru (`#70`–`#76`).
  - `compile_applet` (`vite build`): **`PASS` (Build succeeded)**.
  - `lint_applet` (`tsc --noEmit`): **`PASS` (0 error)**.
  - Pemeriksaan file terproteksi (`shared/rbac.ts`, `firestore.rules`, `storage.rules`, `firebase-applet-config.json`, `firebase-blueprint.json`, `.env`, `.env.example`): **`0` diff (`PROTECTED_CLEAN`)**.
- **Catatan Kejujuran & Item Tersisa:**
  - SHA-256 dari kata lemah secara matematis tidak dapat dibedakan dari hex acak hanya dari stringnya; produksi **wajib** memakai 32 byte CSPRNG di Secret Manager.
  - Jika transaksi `system_bootstrap/CGK` berhasil namun tulis `server_sessions` setelahnya gagal, kunci bootstrap tetap terpasang aman di Firestore (mencegah re-bootstrap) sementara sesi parsial dibatalkan (`rollbackAuthBootstrapScope`); pemilik dapat masuk ulang via Google SSO.
  - **Jalur 3 `firestore.rules:421`**, **`FS-LIVE-01..08`**, Secret Manager produksi / `STRICT_SECRET_FAIL_FAST=true`, 4 komponen eksternal (**`BLOCKED`**), Gelombang B/C, Gate 5, dan Tahap 3 tetap **tidak disentuh**.
