# UPDATED REMEDIATION TRACEABILITY MATRIX (RTM) — PASCA REVIEW INDEPENDEN GELOMBANG A
## ARFF-GOMS CGK (21 Finding ID Gate 1–4 + 7 Finding Review Independen Gelombang A)

- **Organisasi:** PT Angkasa Pura Indonesia — Divisi ARFF / PKP-PK (`CGK/WIII`)
- **Baseline Pra-Gelombang A:** Tag `baseline-pre-wave-a` (`bc1066ae4bb6e73b3407b6e2c560f3321be1131a`) / commit `f395e7ead56f3e62195656b1cd17733543674f0f`
- **Branch Gelombang A:** `feat/wave-a-security-persistence` (`484e8cb` + `2fb9b27` + *commit remediasi Gelombang A*)
- **Tanggal Pembaruan:** 23 Desember 2026 *(Sinkronisasi pasca-remediasi terbatas Gelombang A + pilihan **`WA-REV-06` Opsi A**)*
- **Keterangan Status Jujur:**
  - **`IMPLEMENTED (Dev/Isolated)`**: Lulus uji terisolasi (termasuk uji konkuren/multi-instance) & belum ditemukan cacat desain dalam cakupan Gelombang A; **belum** diuji live produksi.
  - **`PARTIAL`**: Implementasi sebagian selesai, namun masih ada item eksternal/live (live Firestore `FS-LIVE-01..08`, Secret Manager produksi, atau Jalur 3 `firestore.rules:421`).
  - **`OPEN`**: Belum diperbaiki atau di luar ruang lingkup Gelombang A.
  - **`BLOCKED`**: Komponen eksternal tetap diblokir sesuai keputusan Project Owner.
  - **`CLOSED`**: **0** (tidak ada temuan yang ditutup sebelum verifikasi live & Gate 5 selesai).

---

## 1. Gate 1 — Firestore Live Activation (5 Baris)

| Finding ID | Severity | Status Sebelum Review | Status Pasca Review Independen | Bukti / Catatan |
|---|---|---|---|---|
| **G1-REV-01** | **HIGH** | `OPEN` | **`OPEN`** | IAM & proyek GCP terpisah belum diubah. |
| **G1-REV-02** | **HIGH** | `PARTIAL` | **`IMPLEMENTED (Dev/Isolated)`** *(menunggu live IAM & `FS-LIVE-01..08`)* | Global snapshot diganti *scoped delta rollback* (`WA-REV-01`: `CONC-01..05 PASS`); `ALLOW_IN_MEMORY_ADAPTER=true` diabaikan total di produksi (`WA-REV-02 PASS`). |
| **G1-REV-03** | **MEDIUM** | `PARTIAL` | **`PARTIAL`** | Uji sekuensial & konkuren `CONC-01..05` lulus pada adaptor terisolasi; `FS-LIVE-01..08` tetap **`OPEN`** menunggu IAM live. |
| **IND-05** | **MEDIUM** | `OPEN` | **`OPEN`** | Evaluasi Custom Role & IAM Condition menunggu persetujuan IAM. |
| **IND-06a** | **LOW** | `OPEN` | **`OPEN`** | Pemisahan Client SDK vs Admin SDK tetap berlaku; IAM Storage proxy menunggu Gelombang B. |

---

## 2. Gate 2 — Runtime Secret Configuration (6 Baris)

| Finding ID | Severity | Status Sebelum Review | Status Pasca Review Independen | Bukti / Catatan |
|---|---|---|---|---|
| **G2-REV-01** | **MEDIUM** | `OPEN` | **`OPEN`** | Sentralisasi `BOOTSTRAPPED_ADMIN_EMAIL` menunggu Gelombang C. |
| **G2-REV-02** | **HIGH** | `PARTIAL` | **`PARTIAL`** *(Opsi A diterima Project Owner)* | `WA-REV-06 Opsi A`: container bind `PORT` dan fail-closed `503 SESSION_SECRET_NOT_CONFIGURED` bila secret kosong; `STRICT_SECRET_FAIL_FAST=true` keluar `exit 1` untuk produksi ketat. Secret Manager produksi tetap **`PENDING`**. |
| **G2-REV-03** | **HIGH** | `PARTIAL` | **`PARTIAL`** | Simulasi 2 instance terpisah dengan `runTransaction()` lulus (`[201, 409]`); fallback non-transaksional **diblokir di produksi** (`BOOTSTRAP_TRANSACTION_REQUIRED`, `503`). Menunggu uji live Firestore. |
| **G2-REV-04** | **MEDIUM** | `IMPLEMENTED (Dev/Isolated)` | **`IMPLEMENTED (Dev/Isolated)`** | `BREAK_GLASS_ENABLED=false` default produksi (`403`) + CSRF wajib `isSafeCookieMutation(req)` di `/login` (`#66 PASS`). Google SSO utama & reset `manual_admin_only` utuh. |
| **IND-02** | **HIGH** | `PARTIAL — Path 3 PENDING (Rules)` | **`PARTIAL — Path 3 PENDING (Rules)`** | Jalur 1 & Jalur 2 lulus pada uji 2 instance (`[201, 409]` & `[200, 403]`). **Jalur 3 (`firestore.rules:421`)** tetap **`PENDING`**. |
| **IND-03** | **MEDIUM** | `PARTIAL` | **`IMPLEMENTED (Dev/Isolated)`** *(catatan batas matematis `WA-REV-03`)* | Validator menolak pola periodik/urutan monoton (`hasSequentialOrPeriodicPattern()`) dan JSDoc/pesan error dikoreksi jujur sebagai *sanity check* (bukan bukti entropi CSPRNG 256-bit; secret produksi wajib dari 32 byte CSPRNG). |

---

## 3. Gate 3 — RBAC Formal Approval (3 Baris)

| Finding ID | Severity | Status Sebelum Review | Status Pasca Review Independen | Bukti / Catatan |
|---|---|---|---|---|
| **G3-REV-01** | **HIGH** | `OPEN` | **`OPEN`** | Gelombang B belum dimulai; `shared/rbac.ts` tidak berubah. |
| **G3-REV-02** | **MEDIUM** | `OPEN` | **`OPEN`** | `INC2-002` Gelombang B belum dimulai. |
| **G3-REV-03** | **HIGH** | `OPEN` | **`OPEN`** | `isDraftGovernance: true`, 10×18 utuh, tanda tangan kosong. |

---

## 4. Gate 4 — External Components (9 Baris)

| Finding ID | Severity | Status Sebelum Review | Status Pasca Review Independen | Bukti / Catatan |
|---|---|---|---|---|
| **G4-REV-01** | **HIGH** | `BLOCKED` | **`BLOCKED`** | `storage.rules` tidak diubah. |
| **G4-REV-02** | **MEDIUM** | `BLOCKED` | **`BLOCKED`** | `STR-01..15` menunggu Gelombang B. |
| **G4-REV-03** | **MEDIUM** | `BLOCKED` | **`BLOCKED`** | OCR Engine tetap diblokir. |
| **G4-REV-04** | **MEDIUM** | `BLOCKED` | **`BLOCKED`** | AI Provider tetap diblokir. |
| **G4-REV-05** | **HIGH** | `BLOCKED` | **`BLOCKED`** | Malware Scanner tetap diblokir. |
| **IND-01** | **CRITICAL** | `BLOCKED` | **`BLOCKED`** | Proxy backend + `default deny` Storage menunggu Gelombang B. |
| **IND-04** | **HIGH** | `IMPLEMENTED (Dev/Isolated)` | **`IMPLEMENTED (Dev/Isolated)`** *(Scanner `BLOCKED`)* | `allowQuarantineBypassForVerifiedText` dinonaktifkan total pada `NODE_ENV=production` (`#69 PASS`). |
| **IND-06b** | **LOW** | `BLOCKED` | **`BLOCKED`** | Benchmark OCR menunggu OCR Engine. |
| **IND-06c** | **LOW** | `BLOCKED` | **`BLOCKED`** | *App-side cost ledger* menunggu AI Provider. |

---

## 5. Temuan Review Independen Gelombang A (7 Baris Baru)

| Finding ID | Severity | Kategori | Status | Rencana Remediasi |
|---|---|---|---|---|
| **WA-REV-01** *(Finding A)* | **CRITICAL** | Concurrency / Split-Brain | **`IMPLEMENTED (Dev/Isolated)`** | Diganti *scoped delta rollback* berbasis `AsyncLocalStorage` + *local `PersistenceWriteError`* (`CONC-01..05 PASS`, `#71–#75`). `captureStoreSnapshot`/`restoreStoreSnapshot` dipertahankan sebagai `@deprecated`. |
| **WA-REV-02** *(Finding B)* | **HIGH** | Prod Persistence Override | **`IMPLEMENTED (Dev/Isolated)`** | `isStrictPersistenceMode()` selalu `true` pada `NODE_ENV=production` walau `ALLOW_IN_MEMORY_ADAPTER=true` (`#70 PASS`, `503 PERSISTENCE_UNAVAILABLE`). |
| **WA-REV-03** *(Finding C)* | **MEDIUM** | Secret Entropy Claim | **`IMPLEMENTED (Dev/Isolated)`** | Ditambah penolakan pola periodik/monoton + koreksi jujur JSDoc & SOP CSPRNG 32 byte (`#64 PASS`, tanpa membocorkan nilai secret). |
| **WA-REV-04** *(Finding D)* | **MEDIUM** | Git Rollback Safety | **`PASS`** | SOP `git reset --hard` pada `main` sudah diganti prosedur non-destruktif (`git tag` arsip + `git switch main` + `git revert`). |
| **WA-REV-05** *(Finding E)* | **LOW** | Git Evidence | **`PASS`** | Full hash, parent hash, `diff --check`, `diff --stat`, status & protected check lengkap. |
| **WA-REV-06** *(Tambahan)* | **MEDIUM** | Boot Policy `2fb9b27` | **`ACCEPTED (Opsi A)`** | Project Owner menyetujui Opsi A: tetap `503 SESSION_SECRET_NOT_CONFIGURED` fail-closed tanpa boot crash di Cloud Run preview; aktifkan `STRICT_SECRET_FAIL_FAST=true` pada target produksi ketat. |
| **WA-REV-07** *(Section C)* | **HIGH** | Multi-Instance Bootstrap | **`PARTIAL`** | 2 instance `runTransaction()` lulus (`[201, 409]` & `[200, 403]`) & fallback non-transaksional **diblokir di produksi** (`503`, `#76 PASS`). Menunggu uji live Firestore & Jalur 3 `firestore.rules:421` (**`PENDING`**). |

---

## 6. Rekapitulasi Total

- **Baris Gate 1–4 (`23 baris`):** `IMPLEMENTED (Dev/Isolated)`: **4** (`G1-REV-02`, `G2-REV-04`, `IND-03`, `IND-04`), `PARTIAL`: **4** (`G1-REV-03`, `G2-REV-02`, `G2-REV-03`, `IND-02`), `OPEN`: **7**, `BLOCKED`: **8**, `CLOSED`: **0**.
- **Baris Review Independen Gelombang A (`7 baris`):** `IMPLEMENTED (Dev/Isolated)`: **3** (`WA-REV-01`, `WA-REV-02`, `WA-REV-03`), `PASS`: **2** (`WA-REV-04`, `WA-REV-05`), `ACCEPTED (Opsi A)`: **1** (`WA-REV-06`), `PARTIAL`: **1** (`WA-REV-07`), `CLOSED`: **0**.
- **Bukti Verifikasi Terakhir:** **`76 / 76 PASS`** (`npm test -- --test-reporter=spec`), `vite build` **`PASS`**, `tsc --noEmit` **`PASS` (0 error)**, file terproteksi **`0` diff (`PROTECTED_CLEAN`)**.
- **Catatan Akhir:** Belum ada merge ke `main`, belum ada deployment produksi, dan seluruh langkah lanjutan menunggu persetujuan Project Owner.
