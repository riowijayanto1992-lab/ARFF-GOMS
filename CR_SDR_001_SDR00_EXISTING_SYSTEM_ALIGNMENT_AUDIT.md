# ARFF CORE — CR-SDR-001
## DELIVERABLE 2: EXISTING SYSTEM ALIGNMENT AUDIT (`SDR-00`)

- **Mode:** **READ-ONLY AUDIT** — Zero deletions, zero code/DB/dependency/UI/baseline modifications.
- **Baseline Terpelihara:** **`892/892 PASS`** (`819/819` baseline + `73/73` `CR-OPS-001 Inc. 01–08`), eager bundle **`445.52 kB`** (`< 500 kB`), seluruh manifest frozen utuh (`drift: 0`).

---

## 1. Pelestarian Lima Domain Utama Dashboard & Identitas Visual

Sesuai `src/components/AppShell.tsx` dan `src/pages/DashboardPage.tsx`, **5 domain navigasi/dashboard utama** dipertahankan utuh (hanya *re-framing* label/kedalaman fitur pada tahap implementasi mendatang):

| # | Domain Utama Existing | Rute Existing (`AppShell.tsx`) | Arah Penyelarasan `CR-SDR-001` |
| --- | --- | --- | --- |
| 1 | **Dasbor Utama** (`NAV_CORE`) | `/dashboard` | Tetap menjadi beranda pusat; ke depan menampilkan *Quick Knowledge Feed Strip* (mobile-first), ringkasan regulasi terbaru, & pintasan *Ask AI / Studio*. |
| 2 | **Regulasi & Pustaka** (`NAV_KNOWLEDGE`) | `/modules/regulatory-knowledge` | **Jantung platform baru:** mengkonsolidasikan Regulatory Knowledge Center berjenjang, Update Center, Daily Knowledge Feed, & AI Knowledge Assistant. |
| 3 | **Latihan Darurat** (`NAV_OPERATIONAL`) | `/modules/exercise-management` | Ditingkatkan menjadi **Emergency Exercise Intelligence** (memanfaatkan seluruh mesin `CR-AEP-001 Inc. 01–12`). |
| 4 | **Operasional, Risiko & Perencanaan** (`NAV_OPERATIONAL`) | `/modules/safety-risk-management`, `/modules/budget-planning`, `/modules/readiness-compliance` | Ditingkatkan menjadi **Safety & Risk Intelligence** dan **Planning & Compliance Intelligence** (membaca `CR-OPS-001 Inc. 01–08` secara read-only). |
| 5 | **Tata Kelola Sistem** (`NAV_GOVERNANCE`) | `/documents`, `/users`, `/audit-trail`, `/settings` | **Dipertahankan penuh** sebagai benteng keamanan, RBAC, audit trail, klasifikasi `L1–L4`, dan konfigurasi AI/parser. |

### Identitas Visual Corporate (Wajib Dipertahankan — `src/index.css`)
- **Palet Warna:** `--color-navy-midnight: #0B1F3A`, `--color-navy-deep: #102A43`, `--color-corporate-blue: #164E78`, `--color-turquoise: #00C8C8`, `--color-teal-deep: #008B8B`, `--color-teal-text: #006B6B`, `--color-turquoise-soft: #E6F8F7`, Surface `#F5F7FA` / `#FFFFFF`, Border `#E2E8F0`.
- **Tipografi:** `Plus Jakarta Sans` (display/heading), `Public Sans` (body), `IBM Plex Mono` (kode/regulasi/angka tabular).
- **Kualitas Aksesibilitas:** Focus outline `#008B8B` & `prefers-reduced-motion` tetap utuh.

---

## 2. Inventaris Codebase Aktual (Verified Read-Only)

- **Router Aktif (`server/app.ts`):** `/api/auth`, `/api/users`, `/api/rbac`, `/api/audit`, `/api/documents`, `/api/exercises`, `/api/regulatory`, `/api/sop`, `/api/knowledge`, `/api/system`.
- **Modul Terisolasi (Belum Dipasang pada `server/app.ts` / `src/App.tsx`):**
  - `CR-AEP-001` (Exercise Intelligence): **13** service, **12** router, **11** preview HTML/React, **13** test suite.
  - `CR-OPS-001 Inc. 01–08` (Operational Foundation): **24** service (`8×3`), **8** router, **8** preview HTML/React, **8** test suite.
  - Total preview terisolasi di root: **19** file `*-preview.html`.
- **Pipeline Dokumen & Keamanan (`server/services/`):**
  - Ekstraksi biner terisolasi: `pdfExtractionAdapter.ts`, `docxExtractionAdapter.ts`, `pptxExtractionAdapter.ts`, `parserIsolationService.ts`, `parserIsolationWorker.ts`, `parserOutputValidator.ts`.
  - Tata kelola & kualitas: `factualQualityEvaluator.ts`, `knowledgeEligibility.ts`, `sourceCitationEngine.ts`, `syntheticMalwareScanner.ts`, `unifiedSecurityGate.ts`, `ocrAndIndexingHandover.ts`.
- **Kesiapan AI:**
  - `package.json` mencantumkan `"@google/genai": "^2.4.0"`, namun **0 import** di `server/`, `src/`, maupun `shared/`.
  - `server/services/aiProvider.ts` memakai `UnconfiguredAiProvider` (`BLOCKED_PROVIDER_APPROVAL_REQUIRED`).
  - `server/services/aep/aepScenarioProviders.ts` memakai `UnconfiguredAiProvider` (default) + `DeterministicSyntheticProvider` (non-LLM, USD 0).
- **Kesiapan Generator Dokumen Keluar (`PPTX`/`DOCX`/`XLSX`/`PDF`):** **BELUM ADA** (0 library generator seperti `pptxgenjs`, `docx`, `exceljs`, `pdf-lib`/`jspdf` terpasang).

---

## 3. Matriks Klasifikasi Modul Existing (Tanpa Penghapusan!)

| Modul / Kelompok File | Klasifikasi | Alasan Strategis & Posisi pada `CR-SDR-001` |
| --- | --- | --- |
| Auth, SSO, RBAC, Users, Audit Trail, System Settings (`server/routes/{auth,user,rbac,audit,system}*`) | **KEEP** | Fondasi keamanan & kepatuhan tidak boleh berubah. |
| Security Gate, Quarantine, Malware Contract, Parser Isolation (`CR-002C/D/E`, `CR-STAB-001`) | **KEEP** | Prasyarat mutlak agar dokumen RAG aman dari prompt injection & file berbahaya. |
| `DocumentService` & 5-Dimension Lifecycle (`shared/documentLifecycle.ts`, `documentTaxonomy.ts`) | **ENHANCE** | Diperluas untuk metadata *update monitoring*, *summary card*, & tagging *Knowledge Feed*. |
| `RegulatoryService`, `ComparisonService`, `RegulatoryComparisonTab.tsx` | **ENHANCE** | Menjadi tulang punggung **Regulatory Knowledge Center** & **Regulatory Update Center**. |
| `KnowledgeService`, `sourceCitationEngine.ts`, `KnowledgeAssistantTab.tsx`, `aiProvider.ts` | **ENHANCE** | Ditingkatkan ke retrieval semantik opsional (setelah otorisasi) & percakapan mobile-first terhubung ke *Document Studio*. |
| `DashboardPage.tsx` & `AppShell.tsx` | **ENHANCE** | Mempertahankan 5 domain & identitas visual, menambah *mobile-first Daily Knowledge Feed* tanpa mengganggu admin existing. |
| `CR-AEP-001 Inc. 01–12` (Master Data, Scenario, MSEL, TTX, Coord, Eval, AAR, CAPA, Compliance, Intelligence) | **REPURPOSE** | Disatukan sebagai mesin **Emergency Exercise Intelligence** + feeder **Safety & Risk Intelligence** & **Planning & Compliance Intelligence** yang tersambung ke *AI Document Studio*. |
| `CR-OPS-001 Inc. 06–08` (Readiness Engine, Reporting, Budget Planning) | **REPURPOSE** | Dijadikan sumber konteks read-only untuk **Planning & Compliance Intelligence** & ekspor dokumen analitis (tanpa mengganti ERP/AVIS). |
| `CR-OPS-001 Inc. 01–05` (Master, Personnel, Fleet, Equipment/Agent, Maintenance) | **DEFER** | Dipertahankan utuh (read-only); tidak diperluas menjadi CMMS/HRIS operasional agar fokus tidak melebar & tidak menduplikasi AVIS/WHMS/ACADEMY. |
| `CR-OPS-001 Inc. 09–11` (Belum dimulai) | **DEFER** | Status **`ON HOLD`** sesuai Keputusan Owner. |
| `pdfExtractionAdapter.ts`, `docxExtractionAdapter.ts`, `pptxExtractionAdapter.ts` | **KEEP** | Dipakai penuh untuk *ingestion* bahan pengetahuan terverifikasi; bukan duplikat *output studio*. |
| 19 standalone preview HTML (`*-preview.html`) | **ARCHIVE CANDIDATE** *(hanya setelah konsolidasi terintegrasi disetujui)* | Sementara tetap **utuh** sebagai bukti audit & uji regresi; kelak dapat dipensiunkan secara bertahap setelah fitur menyatu ke shell utama. |
| `syntheticMalwareScanner.ts` & mock test stubs | **KEEP** *(non-produksi)* | Wajib tetap ada untuk pengujian offline USD 0 hingga `INFRA-MALWARE-01` selesai. |
