# LAPORAN REVIEW INDEPENDEN GELOMBANG A — ARFF-GOMS CGK
## Audit Teknis Pasca-Implementasi Branch `feat/wave-a-security-persistence`

- **Organisasi:** PT Angkasa Pura Indonesia — Divisi ARFF / PKP-PK
- **Bandar Udara:** Bandar Udara Internasional Soekarno-Hatta (`CGK/WIII`)
- **Sistem:** ARFF Governance & Operational Management System (`ARFF-GOMS CGK`)
- **Tanggal Review:** 23 Desember 2026
- **Baseline Referensi:** Branch `main`, tag `baseline-pre-wave-a` (`bc1066ae4bb6e73b3407b6e2c560f3321be1131a`), root commit `f395e7ead56f3e62195656b1cd17733543674f0f`
- **Commit Implementasi Dilaporkan:** `484e8cbd64c10f6accd2daaf9eb27dff2482a9fa`
- **Commit Tambahan pada `HEAD`:** `2fb9b276397bc3b44dd9d83298ff31eccb0c8b5a` *(perbaikan startup Cloud Run — lihat `WA-REV-06`)*
- **Status Kepatuhan Audit:** **0 perubahan** pada kode sumber (`server/`, `src/`, `shared/`, `tests/`, `package.json`), `firestore.rules`, `storage.rules`, RBAC, IAM, Secret Manager produksi, database produksi, billing, maupun deployment.
- **Keputusan Review Independen:** **`APPROVED WITH REMEDIATION REQUIRED (NO MERGE TO MAIN / NO PROD DEPLOY)`**

> **Pemisahan Bukti:** Seluruh bagian **"Bukti Aktual (Dijalankan)"** berasal dari eksekusi nyata pada repositori saat ini menggunakan skrip uji sementara *in-memory* tanpa mengubah file kode/tes yang dilacak Git. Bagian **"Rekomendasi / Rencana Uji"** dipisahkan secara eksplisit dan belum dijalankan.

---

## 1. Ringkasan Eksekutif Temuan

| Finding ID | Judul | Severity | Status | Dampak Utama |
|---|---|---|---|---|
| **WA-REV-01** *(Finding A)* | Race condition `restoreStoreSnapshot()` menghapus commit konkuren Request B | **CRITICAL** | **`IMPLEMENTED (Dev/Isolated)`** *(pasca-remediasi)* | Diganti *scoped delta rollback* + local `PersistenceWriteError`; `CONC-01..05 PASS` (`#71–#75`). |
| **WA-REV-02** *(Finding B)* | `ALLOW_IN_MEMORY_ADAPTER=true` dapat melewati proteksi mode produksi | **HIGH** | **`IMPLEMENTED (Dev/Isolated)`** *(pasca-remediasi)* | `isStrictPersistenceMode()` selalu `true` pada `NODE_ENV=production` (`#70 PASS`, `503`). |
| **WA-REV-03** *(Finding C)* | Shannon entropy bukan bukti entropi kriptografis 256-bit | **MEDIUM** | **`IMPLEMENTED (Dev/Isolated)`** *(pasca-remediasi)* | Pola periodik/monoton ditolak & JSDoc dikoreksi jujur sebagai *sanity check* + SOP CSPRNG 32 byte (`#64 PASS`). |
| **WA-REV-04** *(Finding D)* | Prosedur rollback `git reset --hard` pada `main` berisiko destruktif | **MEDIUM** | **`PASS`** | Diganti SOP non-destruktif (`git tag` arsip + `git switch main` + `git revert`). |
| **WA-REV-05** *(Finding E)* | Kelengkapan bukti Git (`484e8cb`, parent, `diff --check`, status, protected files) | **LOW** | **`PASS`** | Seluruh bukti Git terdokumentasi lengkap (`PROTECTED_CLEAN`). |
| **WA-REV-06** *(Temuan Tambahan)* | Commit `2fb9b27` melunakkan *boot fail-fast* menjadi runtime `503` kecuali `STRICT_SECRET_FAIL_FAST=true` | **MEDIUM** | **`ACCEPTED (Opsi A)`** | Project Owner memilih Opsi A (`503 fail-closed` tanpa boot crash di preview; `STRICT_SECRET_FAIL_FAST=true` untuk produksi ketat). |
| **WA-REV-07** *(Section C)* | Verifikasi bootstrap lock multi-instance (Jalur 1 & 2) + fallback non-transaksional | **HIGH** | **`PARTIAL`** | 2 instance `runTransaction()` lulus & fallback non-transaksional diblokir di produksi (`#76 PASS`); menunggu uji live Firestore & Jalur 3 `firestore.rules:421` (`PENDING`). |

---

## 2. Detail Audit per Finding ID

### WA-REV-01 (Finding A) — Snapshot Rollback Concurrency
- **Severity:** **CRITICAL**
- **Status:** **`OPEN`** *(Reproduksi Gagal — klaim "zero split-brain" hanya valid untuk eksekusi sekuensial tunggal, **TIDAK** untuk eksekusi konkuren)*
- **Lokasi Kode Aktual:**
  - `server/app.ts:154,165` (`flushStage2Writes` menangkap dan memulihkan snapshot seluruh `MemoryStore`)
  - `server/routes/authRoutes.ts:180,203,227,268,303,319` (`login`, `firebase-session`/`session`, `logout`)
  - `server/store/stage2FirestoreSync.ts:143-191` (`captureStoreSnapshot`, `restoreStoreSnapshot`)
  - `server/services/authService.ts:331,808` *(khusus bootstrap diserialisasi oleh `withBootstrapLock`, namun tetap memulihkan snapshot global sehingga masih bisa menimpa mutasi Stage 2/auth lain yang konkuren!)*
- **Bukti Aktual (Dijalankan):**
  Skenario: Dua permintaan `POST /api/regulatory` berjalan bersamaan pada satu instance (`Request A` lambat & gagal commit `503`, `Request B` mulai +30ms setelah A dan berhasil commit `201`).
  ```text
  [Stage2FirestoreSync] audit_logs.create,regulatory_documents.set,regulatory_versions.set failed
  FINDING_A_STATUS: { reqA: 503, reqB: 201 }
  FINDING_A_STATE: {
    memoryRegDocs: 0,
    firestoreRegDocs: 1,
    memoryAuditCount: 0,
    firestoreAuditCount: 1,
    memoryHasB: false,
    firestoreHasB: true
  }
  ```
- **Risiko:** Kehilangan visibilitas data (*lost update* di RAM), hilangnya entri audit sementara dari tampilan admin, dan *split-brain* antara `MemoryStore` dan Cloud Firestore hingga instance restart/hidrasi ulang. Selain itu, `captureStoreSnapshot()` juga tidak mencakup koleksi Tahap 1 (`documents`, `exercises`, dll.) dan melakukan `JSON.parse(JSON.stringify(...))` seluruh koleksi per request mutasi.
- **Acceptance Criteria:**
  1. Ketika `Request A` dan `Request B` berjalan bersamaan (`A` gagal commit `503`, `B` sukses `201`), data `B` dan entri audit `B` **tetap ada** di `MemoryStore` **maupun** Firestore; data `A` dan entri audit `A` **tidak ada** di keduanya.
  2. Teruji pada koleksi `regulatory_documents`/`versions`, `sop_documents`, `processing_jobs`, `knowledge_chunks`, `server_sessions`, dan `audit_logs`.
  3. Tidak ada pemulihan snapshot global penuh untuk rollback per-request.

---

### WA-REV-02 (Finding B) — Production In-Memory Override (`ALLOW_IN_MEMORY_ADAPTER`)
- **Severity:** **HIGH**
- **Status:** **`OPEN`**
- **Lokasi Kode Aktual:**
  - `server/store/stage2FirestoreSync.ts:283-284`:
    ```ts
    public isStrictPersistenceMode(): boolean {
      return process.env.NODE_ENV === 'production' && process.env.ALLOW_IN_MEMORY_ADAPTER !== 'true';
    }
    ```
  - `server/app.ts:88`: mengandalkan `firestoreSync.isStrictPersistenceMode()` untuk menolak request dengan `503 PERSISTENCE_UNAVAILABLE`.
  - `server/routes/systemRoutes.ts:32`: mengandalkan fungsi yang sama untuk `serviceAvailable` & `persistenceStatus`.
- **Bukti Aktual (Dijalankan):**
  Saat `NODE_ENV=production`, `ALLOW_IN_MEMORY_ADAPTER=true`, `SESSION_SECRET` valid 256-bit, dan **tanpa Firestore terhubung**:
  ```text
  FINDING_B_STRICT_MODE_WHEN_OVERRIDE_TRUE: {
    isStrictPersistenceMode: false,
    firestoreActive: false,
    regulatoryStatusWithoutFirestore: 401
  }
  ```
  Request `GET /api/regulatory` **tidak** ditolak dengan `503 PERSISTENCE_UNAVAILABLE`, melainkan lolos ke middleware autentikasi (`401`).
- **Risiko:** Salah konfigurasi satu env var di produksi memungkinkan seluruh sistem berjalan di atas memori lokal volatil, berisiko kehilangan data operasional & audit secara permanen — bertentangan langsung dengan Keputusan Project Owner Gate 0.
- **Acceptance Criteria:**
  1. Pada `NODE_ENV === 'production'`, `ALLOW_IN_MEMORY_ADAPTER=true` **diabaikan sepenuhnya** (atau menghentikan/menolak startup); `isStrictPersistenceMode()` selalu bernilai `true` di produksi.
  2. Uji negatif dengan `NODE_ENV=production` + `ALLOW_IN_MEMORY_ADAPTER=true` tanpa Firestore wajib tetap mengembalikan HTTP `503 PERSISTENCE_UNAVAILABLE`.

---

### WA-REV-03 (Finding C) — Evaluasi Klaim Entropi `SESSION_SECRET`
- **Severity:** **MEDIUM**
- **Status:** **`OPEN`** *(Validasi saat ini berguna sebagai filter sanitasi, tetapi klaim bahwa Shannon entropy membuktikan 256-bit cryptographic entropy **tidak akurat**)*
- **Lokasi Kode Aktual:** `server/security/tokens.ts:19-116` (`shannonEntropyBitsPerChar()`, `validateSessionSecret()`).
- **Bukti Aktual (Dijalankan):**
  Tiga string **100% deterministik / mudah ditebak** diuji tanpa mencetak nilainya:
  ```text
  FINDING_C_PREDICTABLE_CHECKS: {
    predictableHexAccepted: true,   // pola "0123456789abcdef" diulang 4× (64 char)
    predictableB64Accepted: true,   // urutan alfabet 43 char "A-Z...a-q"
    sha256WeakWordAccepted: true    // SHA-256("123456") (64 hex char)
  }
  ```
- **Risiko:** Pemeriksaan Shannon entropy hanya mengukur keseragaman frekuensi karakter, bukan ketidakpastian kriptografis. Seseorang dapat secara tidak sengaja memasukkan string panjang deterministik atau hash kata lemah dan menganggapnya aman 256-bit.
- **Acceptance Criteria:**
  1. Dokumen operasional & komentar kode menyatakan secara akurat bahwa validator runtime adalah **pemeriksaan format/sanitasi dasar (*sanity check*)**, bukan pembuktian entropi kriptografis.
  2. Prosedur wajib penyediaan `SESSION_SECRET` menggunakan **32 byte acak dari CSPRNG** (`crypto.randomBytes(32).toString('base64url')` atau `openssl rand -base64 32` / `openssl rand -hex 32`), disimpan langsung di Secret Manager tanpa pernah dicetak di log, laporan, atau hasil tes.
  3. Penolakan tambahan untuk pola urutan sederhana (opsional dalam remediasi) didokumentasikan sebagai *defense-in-depth*.

---

### WA-REV-04 (Finding D) — Keamanan Prosedur Rollback Git
- **Severity:** **MEDIUM**
- **Status:** **`OPEN`**
- **Lokasi Dokumentasi Aktual:** `ARFF-GOMS-WAVE-A-IMPLEMENTATION-LOG.md:23`:
  `git checkout main && git reset --hard baseline-pre-wave-a`
- **Analisis Risiko & Dampak Perintah Lama:**
  1. **`main` saat ini:** masih menunjuk `f395e7e` (sama dengan `baseline-pre-wave-a`), namun perintah `git reset --hard` pada `main` berbahaya sebagai SOP karena bila ada commit pasca-baseline di `main`, riwayat tersebut akan dipindahkan mundur dan terputus (hilang dari branch, hanya tersisa sementara di reflog).
  2. **Perubahan lokal:** `reset --hard` membuang seluruh perubahan *tracked* yang belum di-commit secara permanen tanpa peringatan.
  3. **Commit cabang:** tidak membuat tag arsip/cadangan untuk menyelamatkan riwayat investigasi sebelum penghapusan.
- **Acceptance Criteria:**
  1. Prosedur rollback di `ARFF-GOMS-WAVE-A-IMPLEMENTATION-LOG.md` diganti dengan prosedur non-destruktif (`git switch main`, tag arsip, dan `git revert` jika sudah di-merge), tanpa `git reset --hard` pada `main` tanpa persetujuan eksplisit Project Owner.

---

### WA-REV-05 (Finding E) — Kelengkapan Bukti Git
- **Severity:** **LOW**
- **Status:** **`PASS`** *(Seluruh bukti telah diverifikasi dan diperbarui)*
- **Bukti Aktual (Dijalankan):**
  - **Baseline Tag:** `bc1066ae4bb6e73b3407b6e2c560f3321be1131a refs/tags/baseline-pre-wave-a` → menunjuk commit `f395e7ead56f3e62195656b1cd17733543674f0f` (parent: *none / root commit*)
  - **Commit Gelombang A (`484e8cb`):**
    - Full hash: `484e8cbd64c10f6accd2daaf9eb27dff2482a9fa`
    - Parent hash: `f395e7ead56f3e62195656b1cd17733543674f0f`
    - Tanggal: `2026-12-23T10:27:16+00:00`
    - Ringkasan diff `baseline..484e8cb`: `15 files changed, 1905 insertions(+), 241 deletions(-)`
    - `git diff --check baseline-pre-wave-a..484e8cb`: **`CHECK_484e8cb_OK`** (exit code 0, nol whitespace error)
  - **Commit Lanjutan `HEAD` (`2fb9b27`):**
    - Full hash: `2fb9b276397bc3b44dd9d83298ff31eccb0c8b5a`
    - Parent hash: `484e8cbd64c10f6accd2daaf9eb27dff2482a9fa`
    - Tanggal: `2026-12-23T10:34:24+00:00`
    - Ringkasan diff `baseline..HEAD`: `15 files changed, 2021 insertions(+), 242 deletions(-)`
    - `git diff --check baseline-pre-wave-a..HEAD`: **`CHECK_HEAD_OK`**
  - **Git Status:** `On branch feat/wave-a-security-persistence — nothing to commit, working tree clean`
  - **Protected Files Check** (`shared/rbac.ts`, `firestore.rules`, `storage.rules`, `firebase-applet-config.json`, `firebase-blueprint.json`, `.env`, `.env.example`): **`PROTECTED_CLEAN`** (0 file berubah)
  - **Daftar File Berubah (`baseline..HEAD`):**
    - `A`: `ARFF-GOMS-WAVE-A-IMPLEMENTATION-LOG.md`, `ARFF-GOMS-WAVE-A-RTM.md`, `tests/waveA.security.test.ts`
    - `M`: `package.json`, `server/app.ts`, `server/routes/authRoutes.ts`, `server/routes/knowledgeRoutes.ts`, `server/routes/systemRoutes.ts`, `server/security/tokens.ts`, `server/services/authService.ts`, `server/services/knowledgeService.ts`, `server/store/memoryStore.ts`, `server/store/stage2FirestoreSync.ts`, `tests/stage1.acceptance.test.ts`, `tests/stage2.acceptance.test.ts`
  - **Uji Otomatis Terakhir (commit `2fb9b27`):** `69 / 69 PASS` (`tests/stage1.acceptance.test.ts`, `tests/stage2.acceptance.test.ts`, `tests/remediation.security.test.ts`, `tests/waveA.security.test.ts`), `vite build` sukses, `tsc --noEmit` nol error.

---

### WA-REV-06 (Temuan Tambahan) — Perbedaan Perilaku Boot `2fb9b27` vs. `484e8cb`
- **Severity:** **MEDIUM**
- **Status:** **`OPEN`** *(Memerlukan keputusan eksplisit Project Owner)*
- **Bukti Aktual:** Commit `2fb9b27` (`fix(deploy): prevent Cloud Run boot crash when SESSION_SECRET is unset while failing closed (503)`) mengubah `server/security/tokens.ts` sehingga pada `NODE_ENV=production` tanpa `SESSION_SECRET`:
  - Jika `STRICT_SECRET_FAIL_FAST=true` → **stop paksa (`exit 1`)**.
  - Jika `STRICT_SECRET_FAIL_FAST` tidak disetel → server tetap mengikat `PORT` (health check `200`, `status: "degraded"`, `sessionSecretConfigured: false`), namun **menolak seluruh penerbitan sesi backend dengan HTTP `503 SESSION_SECRET_NOT_CONFIGURED`**.
- **Risiko:** Memperkenalkan perbedaan kebijakan antara default Cloud Run AI Studio (tanpa Secret Manager) dan target produksi ketat yang mensyaratkan proses gagal start saat secret hilang.
- **Acceptance Criteria:** Project Owner memutuskan secara tertulis apakah: (a) mempertahankan perilaku `fail-closed 503` + `STRICT_SECRET_FAIL_FAST=true` untuk target produksi, **atau** (b) mengembalikan *unconditional startup fail-fast* di `484e8cb`.

---

### WA-REV-07 (Section C) — Bootstrap Lock Multi-Instance
- **Severity:** **HIGH**
- **Status:** **`PARTIAL`** *(Teruji pada simulasi 2 instance terisolasi; **belum** teruji di Firestore live & Jalur 3 tetap **`PENDING`**)*
- **Bukti Aktual (Dijalankan):**
  Dua instance Express (`AppContainer` & `MemoryStore` terpisah, mutex terpisah) berbagi satu `SharedFakeDb` dengan `runTransaction()` ter-serialisasi:
  - **Jalur 1 (`POST /api/auth/bootstrap` paralel):**
    ```text
    MULTI_INST_PATH1_BOOTSTRAP: {
      statuses: [ 201, 409 ],
      codes: [ 'BOOTSTRAP_LOCKED', 'OK' ],
      lockExists: true, lockLocked: true,
      usersInDb: 1, auditInDb: 1
    }
    ```
  - **Jalur 2 (`POST /api/auth/firebase-session` paralel saat unlocked):**
    ```text
    MULTI_INST_PATH2_SSO_BOOTSTRAP: {
      statuses: [ 200, 403 ],
      codes: [ 'ACCOUNT_NOT_PROVISIONED', 'OK' ],
      lockExists: true,
      usersInDb: 1, auditInDb: 2
    }
    ```
    *(Catatan: `auditInDb: 2` pada Jalur 2 terdiri dari 1 `auth.bootstrap` + 1 `auth.login` untuk pemenang; hanya 1 dokumen `users` dibuat.)*
- **Temuan Risiko Tambahan:**
  1. Jalur fallback non-transaksional di `server/store/stage2FirestoreSync.ts:654-669` (`lockRef.get()` → `set()` bila `db.runTransaction` tidak tersedia) **tidak aman** terhadap race condition multi-instance.
  2. **Jalur 3 (`firestore.rules:421`)** tetap tidak diubah dan berstatus **`PENDING (Menunggu Persetujuan Perubahan Rules)`**.
  3. **Pengujian pada Firestore live** belum dijalankan (menunggu IAM).
- **Acceptance Criteria:**
  1. Hapus atau larang jalur fallback non-transaksional di produksi (`throw` bila `db.runTransaction` tidak tersedia).
  2. Uji ulang multi-instance terhadap **Cloud Firestore live terisolasi** pada Gate 5.
  3. Tutup Jalur 3 `firestore.rules:421` setelah persetujuan perubahan rules terpisah.

---

## 3. Pemisahan Pengujian: Sudah Dijalankan vs. Belum / Direncanakan

### Sudah Benar-Benar Dijalankan
- Suite otomatis `npm test`: **69/69 `PASS`** *(single-instance, `TransactionalFakeFirestoreDb`)*.
- Reproduksi konkurensi Finding A (`Request A` 503 vs `Request B` 201): **TERBUKTI GAGAL (split-brain terjadi)**.
- Reproduksi bypass Finding B (`ALLOW_IN_MEMORY_ADAPTER=true` di produksi): **TERBUKTI `isStrictPersistenceMode() === false` (`401`, bukan `503`)**.
- Uji string deterministik Finding C (hex berulang, alfabet base64, SHA-256 `"123456"`): **TERBUKTI LOLOS validator**.
- Uji bootstrap lock 2 instance terpisah (Jalur 1 & Jalur 2 dengan `SharedFakeDb.runTransaction()`): **LULUS (1 pemenang, 1 ditolak)**.
- Verifikasi Git (`log`, `show-ref`, `status`, `diff --check`, `diff --stat`, protected-file check): **LULUS**.

### Belum Dijalankan / Hanya Direncanakan
- Uji `FS-LIVE-01..08` dan bootstrap lock multi-instance pada **Cloud Firestore live**.
- Uji regresi konkurensi penuh (`CONC-01..05`) setelah remediasi Finding A diterapkan.
- Uji **Jalur 3 (`firestore.rules:421`)** pada Rules Playground / Emulator.
- Pengaktifan & pengujian 4 komponen eksternal (**tetap `BLOCKED`**).
