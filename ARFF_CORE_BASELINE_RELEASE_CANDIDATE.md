# ARFF_CORE_BASELINE_RELEASE_CANDIDATE.md
## Kandidat Baseline — ARFF CORE Post Visual Enhancement

| Atribut | Nilai Aktual |
| --- | --- |
| **Nama Baseline** | **ARFF CORE — Stage 1 & Stage 2 — Post Visual Enhancement Baseline** |
| **Status Baseline** | **`RELEASE CANDIDATE — PENDING PROJECT OWNER APPROVAL`** |
| **Status Deployment Produksi** | **`NOT AUTHORIZED`** |
| **Versi Aktual Aplikasi (`package.json`)** | `0.0.0` (tidak diubah) |
| **Nama Paket (`package.json`)** | `react-example` (tidak diubah) |
| **Nama Applet (`metadata.json`)** | `ARFF-GOMS CGK` (dilaporkan terpisah; tidak diubah) |
| **Tanggal Baseline** | 24 Desember 2026 |
| **Commit Identifier** | `N/A — NO_GIT_REPO` (direktori `.git` tidak tersedia di container; tidak ada commit/tag dibuat) |
| **Development Preview URL** | `https://ais-dev-nnqozf5bnsnpg3yb73ruyg-1035726574869.asia-northeast1.run.app` |
| **Shared Preview URL** | `https://ais-pre-nnqozf5bnsnpg3yb73ruyg-1035726574869.asia-northeast1.run.app` |

---

## 1. Arsitektur Aktual
- **Model**: Existing Modular Monolith
- **Frontend**: React `19.0.1`, TypeScript `7.0.2`, Vite `8.3.0`, Tailwind CSS `4.3.3`, `lucide-react` `0.546.0`
- **Backend**: Express `4.21.2` (`server.ts`, `server/app.ts`, `79` route di `server/routes/`)
- **Validasi & Keamanan**: `zod` `4.6.7`, HttpOnly session cookie, CSRF header `X-Requested-With: ARFF-GOMS-Web`, `SESSION_SECRET` 256-bit fail-fast, `IND-04` quarantine bypass disabled di produksi
- **Identitas & Data**: Firebase Auth (`firebase` `13.5.1`, `firebase-admin` `14.7.0`), Cloud Firestore DB ID `ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3`, sinkronisasi transaksional dengan scoped delta rollback (`WA-REV-01`), `MemoryStore` non-prod
- **RBAC**: `10` peran × `18` izin (`shared/rbac.ts`), cakupan bandara aktif `CGK / WIII`

## 2. Daftar Modul Aplikasi
| Modul | Route | Status Ketersediaan |
| --- | --- | --- |
| Dasbor Utama | `/dashboard` | Tersedia (Visual Increment 1–5) |
| Regulasi & Pustaka Pengetahuan | `/modules/regulatory-knowledge` | Tersedia (AI/OCR/Malware **BLOCKED**) |
| Manajemen Latihan Darurat | `/modules/exercise-management` | Tersedia |
| Manajemen Dokumen | `/documents` | Tersedia (`storage.rules` perlu aktivasi manual) |
| Manajemen Pengguna | `/users` | Tersedia |
| Jejak Audit | `/audit-trail` | Tersedia |
| Pengaturan Sistem & RBAC | `/settings` | Tersedia |
| Keselamatan & Manajemen Risiko | `/modules/safety-risk-management` | Direncanakan |
| Anggaran & Perencanaan Operasional | `/modules/budget-planning` | Dalam Pengembangan |
| Audit Kesiapsiagaan & Kepatuhan | `/modules/readiness-compliance` | Direncanakan |

## 3. Ringkasan Pengujian & Build
- **TypeScript (`tsc --noEmit`)**: **PASS** (`0` error)
- **Production Build (`vite build`)**: **PASS** — CSS `69,698 B`, JS `2,634,885 B`, total `dist/` `5.6 MB`
- **Regression Test (`npm test`)**: **76/76 PASS**, `0 fail`, `0 skipped` (`17794.81 ms`)
- **Live Browser Responsive Test (`320px–1920px`)**: **NOT TESTED**

## 4. Daftar Dependensi (`package.json`)
- **Runtime Dependencies (`16`)**: `@firebase/eslint-plugin-security-rules`, `@google/genai`, `@tailwindcss/vite`, `@types/multer`, `@vitejs/plugin-react`, `dotenv`, `eslint`, `express`, `firebase`, `firebase-admin`, `lucide-react`, `multer`, `react`, `react-dom`, `vite`, `zod`.
- **Dev Dependencies (`9`)**: `@types/express`, `@types/node`, `@types/react`, `@types/react-dom`, `autoprefixer`, `esbuild`, `tailwindcss`, `tsx`, `typescript`.
- **Tambahan dependensi pada Increment 1–6**: **0**.

## 5. Status Integrasi, Known Issues & Outstanding Requirements
- **Integrasi BLOCKED**: Generative AI Provider (`ISS-INT-01`), Automated Malware Scanner (`ISS-INT-02`), OCR Service (`ISS-INT-03`), Aktivasi Manual Firebase Storage Rules (`ISS-INT-04`).
- **Known Issues Utama**: Lihat `ARFF_CORE_KNOWN_ISSUES_REGISTER.md` (`ISS-VIS-01..03`, `ISS-FUNC-01..04`, `ISS-INT-01..06`, `ISS-PERF-01..03`, `ISS-DOC-01..02`, `ISS-VER-01..03`).
- **Prasyarat Sebelum Rilis / Produksi**: Sinkronisasi Git repository resmi, sign-off visual manual Project Owner, pengesahan formal matriks RBAC, perbaikan `/roles` & `settings.read` quick access, aktivasi manual `storage.rules`, serta keputusan integrasi malware scanner, OCR, dan AI Provider.

## 6. Rekomendasi Rollback
1. Karena `.git` tidak tersedia di container, **segera lakukan snapshot/commit pertama ke repositori Git resmi** setelah Project Owner menerima baseline kandidat ini.
2. Untuk rollback visual parsial Increment 1–5, ikuti rincian per berkas pada `ARFF_CORE_UI_CHANGE_LOG.md`.
3. Tidak ada perubahan skema Firestore, backend, maupun dependensi pada Increment 1–6 yang perlu di-rollback.
