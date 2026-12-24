# LAPORAN KONSOLIDASI GATE 1–4 — ARFF-GOMS CGK
## Sinkronisasi Temuan Review, Bukti Silang Lintas Dokumen & Kesiapan Persetujuan Implementasi

- **Organisasi:** PT Angkasa Pura Indonesia — Divisi ARFF / PKP-PK
- **Bandar Udara:** Bandar Udara Internasional Soekarno-Hatta (`CGK/WIII`)
- **Sistem:** ARFF Governance & Operational Management System (`ARFF-GOMS CGK`)
- **Proyek Firebase / GCP (Preview):** `gen-lang-client-0975147263`
- **Database Firestore (Named DB):** `ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3`
- **Tanggal Konsolidasi:** 23 Desember 2026
- **Status Kepatuhan Perubahan:** **100% *DOCUMENTATION ONLY*** — **0 perubahan** pada kode sumber, konfigurasi, IAM, secret, RBAC, database, `firestore.rules`, `storage.rules`, billing, layanan eksternal, maupun deployment.
- **Status Gate 5 & Tahap 3 (*Safety & Risk Management*):** **BELUM DIMULAI**

---

## 1. Ringkasan Eksekutif

Seluruh **6 temuan baru (`IND-01` s.d. `IND-06`)** dari `ARFF-GOMS-INDEPENDENT-REVIEW-GATE-1-4.md` telah dimasukkan ke dalam dokumen rancangan **Gate 1**, **Gate 2**, dan **Gate 4** (sementara **Gate 3** sudah bersih dan tidak memerlukan perubahan). Log remediasi `ARFF-GOMS-GATE-1-4-REVIEW-REMEDIATION-LOG.md` telah diselaraskan dan **diuji silang secara otomatis** terhadap keempat dokumen Gate:

- **Total Item Terlacak:** **21 Finding ID induk / 23 baris pelacakan** (`15` temuan review awal + `8` baris temuan independen: `IND-01`, `IND-02`, `IND-03`, `IND-04`, `IND-05`, `IND-06a`, `IND-06b`, `IND-06c`).
- **Hasil Pemeriksaan Silang Otomatis (`DOCUMENTED` vs. Isi Aktual):** **`53 / 53` penanda isi `PASS` (`0 FAIL`)**.
- **Jumlah Temuan Ditutup (`CLOSED`):** **`0 / 23`** — seluruhnya jujur tetap **`OPEN` / `BLOCKED`** karena belum ada implementasi kode, pemberian IAM, penyetelan secret, publikasi rules, ataupun pengujian live yang dijalankan.

### Status Konsolidasi Desain per Gate

| Gate | Dokumen Utama | Jumlah Item Log | Status Rancangan Setelah Perbaikan | Status Implementasi / Live |
|---|---|---:|---|---|
| **Gate 1 — Firestore** | `ARFF-GOMS-FIRESTORE-LIVE-ACTIVATION-REPORT.md` | 5 | **LENGKAP & KONSISTEN** | **`OPEN` / `BLOCKED` (IAM ditunda)** |
| **Gate 2 — Runtime Secret** | `ARFF-GOMS-RUNTIME-SECRET-CONFIGURATION-REPORT.md` | 6 | **LENGKAP & KONSISTEN** | **`OPEN` (`SESSION_SECRET` missing, fail-fast & lock belum diterapkan)** |
| **Gate 3 — RBAC** | `ARFF-GOMS-RBAC-FORMAL-APPROVAL-PACKAGE.md` | 3 | **LENGKAP & KONSISTEN** | **`OPEN` (`isDraftGovernance: true`, tanda tangan kosong)** |
| **Gate 4 — External Components** | `ARFF-GOMS-EXTERNAL-COMPONENT-ACTIVATION-PLAN.md` | 9 | **LENGKAP & KONSISTEN** *(Opsi A: Proxy + Default-Deny Storage)* | **`BLOCKED` (seluruh 4 komponen)** |

---

## 2. Daftar Perbaikan Ketidaksesuaian yang Telah Diselesaikan di Dokumen

| Temuan | Severity | Dokumen yang Diperbarui | Inti Perbaikan Rancangan |
|---|---|---|---|
| **`IND-01`** | **CRITICAL** | Gate 4 + Gate 1 | Mengganti desain *cross-service* `firestore.get()` ke named DB (yang **tidak didukung** Firebase Storage Rules) menjadi **Opsi A: `allow read, write: if false;` di Storage + Proxy Backend Express (Admin SDK)** serta menyesuaikan `STR-01..13` (proxy) dan `STR-14..15` (Rules Playground), plus dependensi IAM Storage minimum (`roles/storage.objectCreator` + `roles/storage.objectViewer` per bucket). |
| **`IND-02`** | **HIGH** | Gate 2 | Memperluas desain kunci sentinel `system_bootstrap/CGK` agar menutup **seluruh 3 jalur pembuatan admin awal**: `POST /api/auth/bootstrap` (`authService.ts:219-339`), auto-provisioning `loginWithFirebaseIdToken()` (`authService.ts:658-682`), dan `firestore.rules:421`. |
| **`IND-04`** | **HIGH** | Gate 4 | Mengungkap dan mengoreksi klaim karantina terkait flag HTTP **`allowQuarantineBypassForVerifiedText`** (`knowledgeRoutes.ts:63-66`, `knowledgeService.ts:248,300`, `src/api/knowledgeClient.ts:232,238`), serta menambahkan kewajiban penonaktifan total di `NODE_ENV=production` dan skenario uji **`MAL-05`**. |
| **`IND-03`** | **MEDIUM** | Gate 2 | Mengoreksi presisi kriptografi **256-bit entropi** `SESSION_SECRET`: minimum **`>= 43` karakter base64/base64url** **atau** **`>= 64` karakter hex** (32 byte acak; bukan 32 karakter hex yang hanya 128-bit). |
| **`IND-05`** | **MEDIUM** | Gate 1 | Memasukkan daftar izin resmi `roles/datastore.user` Google Cloud, ekspresi resmi IAM Condition (`resource.name == "projects/<PROJECT_ID>/databases/<DATABASE_ID>"`), kandidat Custom Role (termasuk `datastore.databases.getMetadata` & `datastore.entities.allocateIds`), dan syarat verifikasi panggilan SDK nyata. |
| **`IND-06a`** | **LOW** | Gate 1 | Menegaskan pemisahan arsitektur transisi: Tahap 1/Latihan memakai **Client Firebase SDK** (`firestore.rules`), sedangkan Tahap 2/`server_sessions` memakai **Firebase Admin SDK**. |
| **`IND-06b`** | **LOW** | Gate 4 | Menambahkan metodologi pengukuran OCR yang dapat direproduksi: normalisasi Unicode NFC/spasi, formula Levenshtein CER/WER, komposisi set benchmark minimal `>= 20 halaman`, dan *blinded double-check* 2 petugas ARFF untuk angka keselamatan kritis. |
| **`IND-06c`** | **LOW** | Gate 4 | Menegaskan bahwa Cloud Billing Budget Alerts **bukan *hard cap real-time*** (memiliki jeda), sehingga *hard cap* AI wajib ditegakkan melalui ***app-side atomic token & cost ledger*** di Firestore (*fail-closed*). |

---

## 3. Matriks Verifikasi Silang Log Remediasi ↔ Isi Dokumen Gate (`53/53 PASS`)

Setiap klaim `DOCUMENTED` pada `ARFF-GOMS-GATE-1-4-REVIEW-REMEDIATION-LOG.md` telah dicek keberadaannya di file Gate terkait:

| Dokumen Target | Penanda Isi yang Diperiksa (Sampel Kunci) | Hasil Cek |
|---|---|---|
| `ARFF-GOMS-FIRESTORE-LIVE-ACTIVATION-REPORT.md` | `roles/datastore.user`, `Custom IAM Role`, `TIDAK DIDUKUNG` (per-koleksi), `write-before-commit`, `PERSISTENCE_UNAVAILABLE`, `ATOM-01..06`, `FS-LIVE-01..08`, `datastore.databases.getMetadata`, `datastore.entities.allocateIds`, `projects/<PROJECT_ID>/databases/<DATABASE_ID>`, `Client Firebase SDK`, `roles/storage.objectCreator` | **14 / 14 `PASS`** |
| `ARFF-GOMS-RUNTIME-SECRET-CONFIGURATION-REPORT.md` | `BOOTSTRAPPED_ADMIN_EMAIL`, `src/firebase/config.ts:84`, `FAIL-FAST`, `system_bootstrap/CGK`, `db.runTransaction`, `BREAK_GLASS_ENABLED=false`, `isSafeCookieMutation`, `manual_admin_only`, `658-682`, `firestore.rules:421`, `43 karakter`, `64 karakter` | **12 / 12 `PASS`** |
| `ARFF-GOMS-RBAC-FORMAL-APPROVAL-PACKAGE.md` | `documentService.ts:562-591`, `firestore.rules:496-519`, `SELF_APPROVAL_FORBIDDEN`, `INC2-002`, `exerciseService.ts:444-455`, `dual control`, `isDraftGovernance: true`, `Kosong — diisi pejabat` | **8 / 8 `PASS`** |
| `ARFF-GOMS-EXTERNAL-COMPONENT-ACTIVATION-PLAN.md` | `isRestricted`, `STR-01..15`, `2,0%` CER, `5,0%` WER, `99,0%` angka kritis, `0,85` confidence, `Hard Cap`, `50%` alert, `EICAR`, `Fail-Closed`, `(default)`, `allow read, write: if false;`, `allowQuarantineBypassForVerifiedText`, `MAL-05`, `Unicode NFC`, `Levenshtein`, `Blinded Double-Check`, `app-side token & cost ledger` | **19 / 19 `PASS`** |
| **TOTAL** | **Seluruh 23 baris log remediasi** | **`53 / 53 PASS` (`0 FAIL`)** |

---

## 4. Peta Dependensi Implementasi (Ketika Disetujui Project Owner)

1. **Prasyarat Infrastruktur & Lingkungan (Manual oleh Owner/GCP Admin):**
   - Menetapkan proyek GCP/Firebase produksi terpisah + dedicated Cloud Run service account.
   - Menguji Custom Role / `roles/datastore.user` + IAM Condition per named DB (dan Storage bucket IAM minimal untuk proxy backend).
   - Menyiapkan `SESSION_SECRET` (entropi 256-bit: `>= 43` char base64url atau `>= 64` char hex) di Google Cloud Secret Manager.
2. **Paket Implementasi Kode Prioritas (Hanya Setelah Izin Tertulis Project Owner):**
   - **Gelombang A (Keamanan & Persistensi Inti):** `write-before-commit` + anti-fallback produksi + `/api/auth` terpusat (`G1-REV-02`); `SESSION_SECRET` fail-fast (`G2-REV-02`, `IND-03`); kunci bootstrap 3 jalur (`G2-REV-03`, `IND-02`); `BREAK_GLASS_ENABLED=false` + CSRF `/login` (`G2-REV-04`); matikan `allowQuarantineBypassForVerifiedText` di produksi (`IND-04`).
   - **Gelombang B (SoD & File Storage):** Larangan *self-approval* penghapusan dokumen (`G3-REV-01`); *four-eyes* penyelesaian latihan (`G3-REV-02` / `INC2-002`); Storage `default deny` + proxy backend Express (`IND-01`, `G4-REV-01`, `G4-REV-02`).
   - **Gelombang C (Tata Kelola & Layanan Opsional):** Pengesahan tertulis RBAC & pengawasan `system_administrator` (`G3-REV-03`); inisialisasi kontrol versi Git; keputusan terpisah untuk AI Provider (`G4-REV-04`, `IND-06c`), Malware Scanner (`G4-REV-05`), dan OCR Engine (`G4-REV-03`, `IND-06b`).
3. **Verifikasi Operasional (Gate 5):** Baru dapat dimulai setelah prasyarat wajib Gelombang A & B selesai (`ATOM-01..06`, `FS-LIVE-01..08`, `STR-01..15`, `MAL-05`, dan 63+ uji regresi lulus).

---

## 5. Pernyataan Kepatuhan & Risiko Residual

- **Risiko Residual Utama:** (1) Workspace belum memakai Git; (2) `INC2-003` (evaluasi pasca-latihan/AAR) tetap berada di antrean terpisah; (3) **4 komponen eksternal tetap `BLOCKED`**; (4) `isDraftGovernance: true` dan tanda tangan pengesahan RBAC tetap kosong; (5) **0 item telah diimplementasikan atau ditutup** — sistem masih berjalan dengan `in-memory-local-adapter` pada lingkungan preview.
- **Konfirmasi Zero-Mutation:** Selama seluruh rangkaian konsolidasi ini, **tidak ada** perubahan pada kode sumber (`src/`, `server/`, `shared/`, `server.ts`), konfigurasi (`package.json`, `vite.config.ts`, `.env.example`), `shared/rbac.ts`, `firestore.rules`, `storage.rules`, IAM, secret, database, billing, layanan eksternal, maupun deployment.
- **Posisi Saat Ini:** Berhenti menunggu keputusan dan persetujuan tertulis Project Owner. **Gate 5** dan **Tahap 3 (*Safety & Risk Management*)** **BELUM DIMULAI**.
