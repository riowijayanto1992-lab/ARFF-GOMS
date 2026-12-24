# RENCANA REMEDIASI TERBATAS GELOMBANG A — ARFF-GOMS CGK
## Proposal Perbaikan Teknis Pasca Review Independen (Menunggu Persetujuan Project Owner)

- **Status Dokumen:** **PROPOSAL ONLY — BELUM DIIMPLEMENTASIKAN**
- **Prasyarat Wajib:** Persetujuan tertulis Project Owner sebelum mengubah kode atau tes apa pun.
- **Batas Ruang Lingkup:** Tetap berada di dalam **Gelombang A** saja. **TIDAK** mencakup Gelombang B, Gelombang C, Gate 5, Tahap 3, `shared/rbac.ts`, `firestore.rules` (Jalur 3 `421` tetap `PENDING`), `storage.rules`, IAM, Secret Manager produksi, billing, maupun deployment.

---

## 1. Paket Perbaikan yang Diusulkan

### 1.1 Remediasi `WA-REV-01` (Finding A — CRITICAL): Ganti Global Snapshot Rollback dengan *Staged Write-Before-Commit*
- **File Target:** `server/store/stage2FirestoreSync.ts`, `server/app.ts`, `server/routes/authRoutes.ts`, `server/services/authService.ts`
- **Desain Perbaikan yang Direkomendasikan (Pilihan Utama — Delta Per-Request):**
  1. **Hapus penggunaan `captureStoreSnapshot()` / `restoreStoreSnapshot()` penuh** pada `flushStage2Writes` dan rute `/api/auth`.
  2. Terapkan **staged mutation buffer terisolasi per request** berbasis `AsyncLocalStorage`:
     - Setiap service mutasi (atau lapisan hooks) merekam delta yang akan ditulis (*set/delete* per key dokumen + entri `audit_logs` baru) ke dalam buffer lokal request tanpa menimpa `MemoryStore` terlebih dahulu — **atau**, untuk perubahan minimal risiko rendah pada service sinkron eksisting, terapkan ***per-key undo journal* (`RecordUndoOp`)** yang hanya membatalkan **key/eventId milik request yang gagal** (dan memeriksa konflik *optimistic version/reference* agar tidak menimpa update `Request B` pada key yang berbeda maupun sama!).
     - **Evaluasi Pilihan Arsitektur:**
       - *Opsi 1 (Direkomendasikan — True Commit-Before-Apply):* Tulis `batch.commit()` ke Firestore terlebih dahulu dari delta buffer; hanya jalankan `applyDeltaToMemoryStore(store, delta)` **setelah** `batch.commit()` sukses. Jika gagal (`503`), cukup buang buffer lokal request — **Request B tidak pernah tersentuh sama sekali** di seluruh koleksi (`regulatory_documents`, `versions`, `sop_documents`, `processing_jobs`, `knowledge_chunks`, `server_sessions`, `users`, `audit_logs`).
       - *Opsi 2 (Interim Minimal):* *Key-scoped undo log* + per-key async lock. Lebih kecil diff-nya, tetapi rentan *edge-case* jika dua request memodifikasi key yang sama bersamaan.
  3. **Sertakan koleksi Stage 1 atau batasi eksplisit** cakupan `flushStage2Writes` agar tidak menimbulkan asumsi keliru.
- **Rencana Uji Verifikasi (Belum Dijalankan — `CONC-01..05`):**
  - `CONC-01`: `POST /api/regulatory` A (gagal `503` lambat) vs B (sukses `201`) → `B` + audit `B` tetap ada di RAM & Firestore; `A` + audit `A` absen di keduanya.
  - `CONC-02`: `POST /api/sop` A (gagal) vs `POST /api/regulatory` B (sukses) lintas koleksi.
  - `CONC-03`: `POST /api/auth/firebase-session` A (gagal `server_sessions` commit) vs B (sukses login user berbeda) → sesi B tetap valid (`200` `/api/auth/me`).
  - `CONC-04`: `POST /api/auth/bootstrap` A (gagal tx) vs `POST /api/regulatory` B (sukses) → data B tetap utuh.
  - `CONC-05`: Dua request paralel pada key dokumen yang **sama** (verifikasi konsistensi urutan commit & audit).

### 1.2 Remediasi `WA-REV-02` (Finding B — HIGH): Tutup Override `ALLOW_IN_MEMORY_ADAPTER` di Produksi
- **File Target:** `server/store/stage2FirestoreSync.ts:283-284`, `tests/waveA.security.test.ts`
- **Desain Perbaikan:**
  1. Ubah `isStrictPersistenceMode()` menjadi:
     ```ts
     public isStrictPersistenceMode(): boolean {
       return process.env.NODE_ENV === 'production';
     }
     ```
  2. Bila `NODE_ENV === 'production'` dan `process.env.ALLOW_IN_MEMORY_ADAPTER === 'true'`, log peringatan keras (`console.error`) bahwa override **diabaikan** (atau hentikan startup bila `STRICT_SECRET_FAIL_FAST=true`), dan **tetap** mengembalikan `503 PERSISTENCE_UNAVAILABLE` untuk semua rute operasional/auth mutasi tanpa Firestore.
  3. Tambahkan uji negatif di `tests/waveA.security.test.ts`: `NODE_ENV=production` + `ALLOW_IN_MEMORY_ADAPTER=true` tanpa Firestore → wajib **`503 PERSISTENCE_UNAVAILABLE`**.

### 1.3 Remediasi `WA-REV-03` (Finding C — MEDIUM): Koreksi Klaim Entropi `SESSION_SECRET` & Prosedur CSPRNG
- **File Target:** `server/security/tokens.ts`, `ARFF-GOMS-RUNTIME-SECRET-CONFIGURATION-REPORT.md` *(dokumen referensi)*
- **Desain Perbaikan:**
  1. Perbarui komentar dan pesan kesalahan di `server/security/tokens.ts` agar secara jujur menyebut validasi sebagai **pemeriksaan panjang/format/pola dasar**, bukan pembuktian entropi kriptografis 256-bit.
  2. Tambahkan pemeriksaan sederhana penolakan pola berulang/sekuensial umum (mis. `0123456789abcdef` berulang atau deret alfabet monoton) sebagai *sanity check* tambahan.
  3. Dokumentasikan prosedur baku pembuatan secret di Secret Manager (tanpa pernah menyetel nilai sekarang):
     - `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"` **atau**
     - `openssl rand -base64 32` **atau** `openssl rand -hex 32`.
     - **Larangan:** tidak mencetak, meng-commit, atau melampirkan nilai secret di log/laporan/tes.

### 1.4 Remediasi `WA-REV-04` (Finding D — MEDIUM): Prosedur Rollback Git Non-Destruktif
- **Status:** **SELESAI DI DOKUMENTASI** (diperbarui pada `ARFF-GOMS-WAVE-A-IMPLEMENTATION-LOG.md`).
- **Prosedur Aman Baku:**
  1. **Sebelum rollback apa pun**, buat tag cadangan dari branch kerja:
     `git tag backup-wave-a-before-rollback feat/wave-a-security-persistence`
  2. **Periksa perubahan lokal belum ter-commit:** `git status` (simpan via `git stash push -u -m "pre-rollback"` jika ada).
  3. **Bila Gelombang A BELUM di-merge ke `main`** *(kondisi saat ini — `main` tetap di `f395e7e`)*:
     `git switch main` *(aman, 0 commit `main` tersentuh, riwayat Gelombang A tetap utuh di branch `feat/wave-a-security-persistence`)*.
  4. **Bila Gelombang A SUDAH di-merge ke `main` di masa depan:** gunakan `git revert -m 1 <merge-commit>` (atau `git revert <commit>`), **bukan** `git reset --hard`.
  5. **Hapus branch hanya setelah persetujuan tertulis Project Owner:** `git branch -D feat/wave-a-security-persistence` (setelah tag cadangan diverifikasi).

### 1.5 Remediasi `WA-REV-06` (Keputusan Kebijakan Startup `2fb9b27`)
- **Pilihan Keputusan untuk Project Owner:**
  - **Opsi A (Direkomendasikan untuk Lingkungan AI Studio + Produksi Terpisah):** Pertahankan `2fb9b27` (container tetap hidup untuk health check AI Studio tanpa secret, namun penerbitan sesi backend `fail-closed` HTTP `503 SESSION_SECRET_NOT_CONFIGURED`), **dan** wajibkan **`STRICT_SECRET_FAIL_FAST=true`** pada template Cloud Run produksi akhir.
  - **Opsi B (Strict Unconditional):** Kembalikan perilaku `484e8cb` (proses langsung `exit 1` saat `NODE_ENV=production` tanpa `SESSION_SECRET`). *(Catatan: deploy preview/shared AI Studio akan gagal hingga secret disetel di runtime.)*

### 1.6 Remediasi `WA-REV-07` (Section C — Tutup Fallback Non-Transaksional Bootstrap)
- **File Target:** `server/store/stage2FirestoreSync.ts:654-669`
- **Desain Perbaikan:**
  1. Pada `claimBootstrapLockAtomic()`, **tolak** fallback non-transaksional `lockRef.get()` → `set()` bila `process.env.NODE_ENV === 'production'` (lempar error `BOOTSTRAP_TRANSACTION_REQUIRED`).
  2. Tambahkan uji multi-instance (2 `AppContainer` + 1 `SharedFakeDb`) ke `tests/waveA.security.test.ts` sebagai bagian dari regression suite.
  3. **Pertahankan Jalur 3 (`firestore.rules:421`) sebagai `PENDING`** sampai ada persetujuan tertulis perubahan rules.

---

## 2. Urutan Eksekusi Setelah Disetujui Project Owner

1. Remediasi `WA-REV-02` + `WA-REV-03` + `WA-REV-07` (perubahan kecil berisiko rendah, `~40` baris).
2. Remediasi `WA-REV-01` (*Commit-Before-Apply* delta buffer per request menggantikan global snapshot rollback).
3. Keputusan `WA-REV-06` dari Project Owner (`Opsi A` vs `Opsi B`).
4. Jalankan seluruh **69 uji eksisting + `CONC-01..05` + uji override `ALLOW_IN_MEMORY_ADAPTER` + uji bootstrap 2 instance**, `vite build`, `tsc --noEmit`, dan `git diff --check`.
5. Serahkan laporan verifikasi ulang sebelum melangkah ke Jalur 3 `firestore.rules:421`, Gelombang B, Gelombang C, Gate 5, maupun Tahap 3.

---

## 3. Kondisi Berhenti

Tidak ada satu pun perubahan kode di atas yang dieksekusi saat ini. Seluruh implementasi menunggu keputusan dan persetujuan tertulis Project Owner.
