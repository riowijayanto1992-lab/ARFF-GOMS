# ARFF_CORE_BASELINE_RELEASE_CANDIDATE.md
## Kandidat Baseline — ARFF CORE Post CR-001

| Atribut | Nilai Aktual |
| --- | --- |
| **Nama Baseline** | **ARFF CORE — Stage 1 Foundation & Visual Baseline (Post CR-001)** |
| **Status Baseline** | **`RELEASE CANDIDATE — PENDING PROJECT OWNER APPROVAL`** |
| **Status Deployment Produksi** | **`NOT AUTHORIZED`** |
| **Versi Aktual Aplikasi (`package.json`)** | `0.0.0` (tidak diubah) |
| **Nama Paket (`package.json`)** | `react-example` (tidak diubah) |
| **Nama Applet (`metadata.json`)** | **`ARFF CORE`** *(diperbarui pada CR-001; cek manual bila UI platform eksternal men-cache nama lama)* |
| **Deskripsi Applet (`metadata.json`)** | `Integrated Governance & Operational Management Platform for Aircraft Rescue and Fire Fighting at Soekarno-Hatta International Airport.` |
| **Tanggal Baseline** | 24 Desember 2026 |
| **Commit Identifier** | `N/A — NO_GIT_REPO` (direktori `.git` tidak tersedia di container; tidak ada commit/tag dibuat) |
| **Development Preview URL** | `https://ais-dev-nnqozf5bnsnpg3yb73ruyg-1035726574869.asia-northeast1.run.app` |
| **Shared Preview URL** | `https://ais-pre-nnqozf5bnsnpg3yb73ruyg-1035726574869.asia-northeast1.run.app` |

---

## 1. Arsitektur Aktual
- **Model**: Existing Modular Monolith
- **Frontend**: React `19.0.1`, TypeScript `7.0.2`, Vite `8.3.0`, Tailwind CSS `4.3.3`, `lucide-react` `0.546.0`
- **Backend**: Express `4.21.2` (`server.ts`, `server/app.ts`)
- **Validasi & Keamanan**: `zod` `4.6.7`, HttpOnly session cookie, CSRF header `X-Requested-With: ARFF-GOMS-Web`, `SESSION_SECRET` 256-bit fail-fast, `IND-04` quarantine bypass disabled di produksi
- **Identitas & Data**: Firebase Auth (`firebase` `13.5.1`, `firebase-admin` `14.7.0`), Cloud Firestore DB ID `ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3`, sinkronisasi transaksional dengan scoped delta rollback (`WA-REV-01`), `MemoryStore` non-prod
- **RBAC**: **`10` peran × `18` izin** (`shared/rbac.ts`), cakupan bandara aktif `CGK / WIII`, draf dokumentasi di `ARFF_CORE_ROLE_PERMISSION_MATRIX.md`

## 2. Daftar Modul & Rute Aplikasi
| Modul | Route | Status Ketersediaan |
| --- | --- | --- |
| Dasbor Utama | `/dashboard` | Tersedia (Visual Increment 1–5 + Hero WebP + `settings.read` gate) |
| Regulasi & Pustaka Pengetahuan | `/modules/regulatory-knowledge` | Tersedia (AI/OCR/Malware **BLOCKED**) |
| Manajemen Latihan Darurat | `/modules/exercise-management` | Tersedia |
| Manajemen Dokumen | `/documents` | Tersedia (`storage.rules` & Malware Scanner perlu aktivasi produksi) |
| Manajemen Pengguna | `/users` | Tersedia |
| Peran & Hak Akses (Read-Only) | `/roles` | **Baru di CR-001** (matriks 10×18; CRUD peran tidak tersedia) |
| Profil Saya (Read-Only) | `/profile` | **Baru di CR-001** (tautan dropdown akun header) |
| Jejak Audit | `/audit-trail` | Tersedia (ekspor CSV `arff-core-cgk-audit-*.csv`) |
| Pengaturan Sistem & RBAC | `/settings` | Tersedia (memakai komponen bersama `RbacMatrixSection.tsx`) |
| Keselamatan & Manajemen Risiko | `/modules/safety-risk-management` | Direncanakan |
| Anggaran & Perencanaan Operasional | `/modules/budget-planning` | Dalam Pengembangan |
| Audit Kesiapsiagaan & Kepatuhan | `/modules/readiness-compliance` | Direncanakan |

## 3. Ringkasan Pengujian & Build (Post CR-001)
- **TypeScript (`tsc --noEmit`)**: **PASS** (`0` error)
- **Production Build (`vite build`)**: **PASS** — CSS `71,776 B`, JS `2,649,172 B`, hero WebP `70,194 B` (hemat 89,6% vs `.jpg` `674,024 B`), `dist/assets/aistudio/` `311 KB`, total `dist/` `6.3 MB` *(mencakup aset logo resmi transparan ~1.7 MB)*
- **Regression & CR-001 Test (`npm test`)**: **84/84 PASS**, `0 fail`, `0 skipped` (`19,983.56 ms`) — `76` baseline + `8` CR-001
- **Live Browser Responsive Test (`320px–1920px`)**: **`NOT TESTED`**

## 4. Daftar Dependensi (`package.json`)
- **Runtime Dependencies (`16`)**: tidak berubah dari baseline Increment 6.
- **Dev Dependencies (`9`)**: tidak berubah dari baseline Increment 6.
- **Tambahan dependensi pada CR-001**: **0**.

## 5. Status Integrasi, Known Issues & Prasyarat Produksi
- **Integrasi BLOCKED**: Generative AI Provider (`ISS-INT-01`), Automated Malware Scanner (`ISS-INT-02`), OCR Service (`ISS-INT-03`), Aktivasi Manual Firebase Storage Rules (`ISS-INT-04`).
- **Known Issues**: Lihat `ARFF_CORE_KNOWN_ISSUES_REGISTER.md` (seluruh `ISS-VIS-01..03`, `ISS-FUNC-01..03`, `ISS-PERF-02` telah diselesaikan pada CR-001; `ISS-PERF-03` selesai sebagian; `ISS-DOC-02` berstatus `IN REVIEW`).
- **Prasyarat Sebelum Rilis / Produksi**: Sinkronisasi Git repository resmi (`ISS-DOC-01`), sign-off visual manual Project Owner (`ISS-VER-01`), pengesahan tanda tangan `ARFF_CORE_ROLE_PERMISSION_MATRIX.md` (`ISS-DOC-02`), aktivasi manual `storage.rules` (`ISS-INT-04`), serta keputusan integrasi malware scanner (`ISS-INT-02`), OCR (`ISS-INT-03`), dan AI Provider (`ISS-INT-01`).

## 6. Rekomendasi Rollback
1. Karena `.git` tidak tersedia di container, segera lakukan snapshot/commit ke repositori Git resmi.
2. Untuk rollback parsial CR-001, ikuti panduan per berkas pada `CR_001_CHANGE_LOG.md`.
3. Tidak ada perubahan skema Firestore, Security Rules, maupun dependensi pada CR-001.
