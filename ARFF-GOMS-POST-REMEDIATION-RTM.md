# MATRIKS KETELUSURAN PERSYARATAN PASCA-REMEDIASI (RTM) — ARFF-GOMS CGK

**Baseline:** Tahap 1 + Manajemen Latihan Darurat + Tahap 2  
**Tanggal Pembaruan:** 2026-12-23  
**Status Gate Tahap 3:** **NOT READY FOR UNCONDITIONAL GO — READY WITH CONDITIONS** (seluruh perbaikan kode P0/P1 telah selesai & lulus 63/63 uji otomatis; masuk ke Tahap 3 menunggu aktivasi IAM Firestore live dan keputusan Project Owner atas komponen `BLOCKED`)

---

## 1. Status Remediasi P0/P1

| ID Remediasi | Deskripsi Temuan Audit | Perubahan Kode Utama | Bukti Verifikasi | Status |
| :--- | :--- | :--- | :--- | :--- |
| **REM-P0-01** | Penyatuan sesi ke 1 cookie `HttpOnly` berbasis Firebase UID | `authenticate.ts`, `cookies.ts`, `authRoutes.ts`, `src/api/client.ts`, `AuthContext.tsx`, `KnowledgePlatformPage.tsx` | `AUTH-001..010`, `AUTH-T01..T10`, live `firebase-session` HTTP 401 invalid token | **VERIFIED (Kode)** |
| **REM-P0-02** | Pengamanan `POST /api/auth/bootstrap` | `authService.ts`, `authRoutes.ts`, `LoginPage.tsx` | `BOOT-001..008`, live curl HTTP 401 (no token) & HTTP 400 (manipulasi payload) | **VERIFIED** |
| **REM-P0-03** | Persistensi Firestore untuk seluruh data Tahap 2 & sesi backend | `stage2FirestoreSync.ts`, `tokens.ts`, `server/app.ts`, `firebase-blueprint.json`, `dataService.ts` | `DB-001..010` (adapter terisolasi LULUS termasuk restart & HTTP 503) | **VERIFIED (Kode) / BLOCKED (Live IAM)** |
| **REM-P1-01** | Penutupan celah `isRestricted` pada agregat dasbor, `processDocument`, relasi, `register`, dan `review` | `knowledgeService.ts`, `regulatoryService.ts`, `comparisonService.ts` | `ACL-001..010`, `SEC-201..204` | **VERIFIED** |
| **REM-P1-02** | Pelacakan versi terbit SOP saat memasuki revisi draf | `shared/knowledgeTypes.ts`, `sopService.ts` | `SOP-001..008` | **VERIFIED** |
| **REM-P1-03** | Audit atomik pada mutasi jadwal & kehadiran latihan (`INC2-005`) | `src/firebase/dataService.ts` | `writeBatch`/`runTransaction` lolos build & `tsc --noEmit` | **VERIFIED (Kode)** |
| **REM-P1-04** | Sinkronisasi peran draf `storage.rules` dengan `shared/rbac.ts` & `firestore.rules` | `storage.rules` | Daftar peran identik (`firestore.rules:69-79`) | **VERIFIED (Draf) / BLOCKED (Deploy Manual)** |

---

## 2. Daftar Komponen `BLOCKED` & Prasyarat Operasional

| Komponen | Status | Tindakan yang Diperlukan Project Owner |
| :--- | :--- | :--- |
| **Cloud Firestore Admin IAM Live** | **BLOCKED** | Berikan peran `roles/datastore.user` kepada `ais-sandbox@ais-asia-northeast1-cbcb7ed92a.iam.gserviceaccount.com` di proyek `gen-lang-client-0975147263`, lalu restart server. |
| **AI Provider (RAG Generatif)** | **BLOCKED** | Persetujuan penyedia AI & konfigurasi server-side bila hendak diaktifkan. |
| **Malware Scanner** | **BLOCKED** | Integrasi layanan pemindai malware sebelum unggahan otomatis keluar dari karantina. |
| **OCR Engine** | **BLOCKED** | Instalasi/integrasi layanan OCR untuk dokumen PDF hasil pindai. |
| **Firebase Storage Rules** | **BLOCKED** | Aktivasi & uji manual `storage.rules` melalui Firebase Console (Rules Playground). |
| **Secret Lingkungan Produksi** | **PENDING** | Konfigurasikan `ARFF_ADMIN_PASSWORD` dan `SESSION_SECRET` sebelum berbagi/deploy di luar lingkungan dev. |
| **`INC2-003` (After-Action Review)** | **QUEUED** | Dikerjakan terpisah sesuai ruang lingkup yang disetujui. |

---

## 3. Verifikasi Integritas Baseline

- **Matriks RBAC (`shared/rbac.ts`):** Tidak berubah (18 kode izin: 15 dasar + 3 `exercises.*`).
- **Fitur Tahap 1 & Latihan Darurat:** Utuh dan lulus seluruh pengujian regresi.
- **Tahap 3 (Safety & Risk Management):** **BELUM DIMULAI** — menunggu konfirmasi Project Owner setelah membaca kelima laporan pasca-remediasi ini.
