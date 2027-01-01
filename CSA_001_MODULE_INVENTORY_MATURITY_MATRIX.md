# ARFF CORE — CSA-001 Module Inventory & Maturity Matrix

**Audit Date:** `2026-12-29` | **Mode:** `READ-ONLY AUDIT` | **Maturity Scale:** `L0` Placeholder → `L1` Synthetic Prototype → `L2` Verified Non-Prod Isolated → `L3` Core Functional (Pre-Prod Conditions) → `L4` Production-Ready

| Kode | Modul / Komponen | Lokasi Utama | Status Integrasi | Persistensi | Status Uji | Kematangan | Catatan Audit |
|---|---|---|---|---|---|---|---|
| `CORE-AUTH` | Authentication & Session | `authRoutes.ts`, `authService.ts`, `LoginPage.tsx` | Active (`server/app.ts`) | Firestore + strict guard | `PASS` (auto) / Visual `NOT TESTED` | **`L3`** | Fail-closed prod secret guard aktif; menunggu uji operasional prod. |
| `CORE-RBAC` | Users & RBAC Matrix | `userRoutes.ts`, `rbacRoutes.ts`, `shared/rbac.ts` | Active (`server/app.ts`) | Firestore (`hasOnly`) | `PASS` (auto) | **`L3`** | `SEC-BYPASS-05` terbuka (izin proxy `documents.delete`). |
| `CORE-AUDIT` | Audit Trail | `auditRoutes.ts`, `auditService.ts`, `AuditTrailPage.tsx` | Active (`server/app.ts`) | Firestore append-only | `PASS` (auto) | **`L3`** | `SEC-BYPASS-02` terbuka (metadata bypass non-prod kosong). |
| `CORE-DOCS` | Document Management & Quarantine | `documentRoutes.ts`, `DocumentManagementPage.tsx` | Active (`server/app.ts`) | Firestore + Storage (`BLOCKED`) | `PASS` (auto) / Visual `NOT TESTED` | **`L2–L3`** | `storage.rules` belum dipublikasikan; `PPTX` disabled; scanner nyata belum ada. |
| `CORE-EX` | Existing Exercise Mgmt (Jadwal, Skenario AEP, Kehadiran) | `exerciseRoutes.ts`, `ExerciseManagementPage.tsx` | Active (`server/app.ts`) | Firestore | `PASS` (auto) / Visual `NOT TESTED` | **`L3`** | `1,750` baris (perlu modularisasi); 3 fitur eksisting utuh. |
| `CORE-KNOW` | Regulatory & Knowledge Platform | `regulatoryRoutes.ts`, `sopRoutes.ts`, `knowledgeRoutes.ts`, `KnowledgePlatformPage.tsx` | Active (`server/app.ts`) | Firestore | `PASS` (auto) / Visual `NOT TESTED` | **`L2–L3`** | `SEC-BYPASS-01/03/04` terbuka; `2,143` baris; AI provider unconfigured. |
| `CORE-DASH` | Main Dashboard + WIB Greeting & Clock | `DashboardPage.tsx`, `DashboardCharts.tsx` | Active (`src/App.tsx`) | Read-only aggregates | Unit/Static `PASS` / Visual `NOT TESTED` | **`L3`** | `1,229` baris; sapaan WIB & jam teal `#00C8C8` teruji logika & cleanup. |
| `CORE-SYS` | System Settings & Profile | `systemRoutes.ts`, `SystemSettingsPage.tsx`, `ProfilePage.tsx` | Active (`server/app.ts`) | Firestore (`CGK` only) | `PASS` (auto) | **`L3`** | Single-airport `CGK` enforced pada rules. |
| `OPS-HIRA` | Keselamatan & Manajemen Risiko | `OperationalModulePage.tsx` | Placeholder Route | None | `NOT TESTED` | **`L0`** | Status `Planned`. |
| `OPS-BUDGET` | Anggaran & Perencanaan Operasional | `OperationalModulePage.tsx` | Placeholder Route | None | `NOT TESTED` | **`L0`** | Status `In Development`. |
| `OPS-AUDIT` | Audit Kesiapsiagaan & Kepatuhan | `OperationalModulePage.tsx` | Placeholder Route | None | `NOT TESTED` | **`L0`** | Status `Planned`. |
| `PARSER-ISO` | PDF/DOCX Extraction & Isolation | `parserIsolationService.ts`, `pdf/docx/pptxExtractionAdapter.ts` | Isolated (Non-Prod) | None | `PASS` (auto) | **`L2`** | OS sandbox belum tersedia (`productionSandboxReady = false`); `PPTX` disabled. |
| `AEP-INC01..12` | CR-AEP-001 Suite (Master Data → Unified Workspace) | `server/routes/aep*`, `server/services/aep/*`, `src/pages/aep/*` | **Unmounted on prod `server/app.ts`** | **In-memory synthetic** | `PASS` (auto) / Visual `NOT TESTED` | **`L2`** | Frozen V1.0 non-production; fail-closed `403` in prod; `11` HTML preview belum di-bundle `vite.config.ts`. |

> **Catatan:** Tidak ada modul yang berstatus **`L4` (Production-Ready)** saat ini karena seluruh blocker keamanan, infrastruktur scanner/sandbox, `storage.rules`, dan verifikasi visual browser belum ditutup.
