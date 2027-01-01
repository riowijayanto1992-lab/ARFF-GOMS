# ARFF CORE — MASTER ROADMAP (`CR-STAB-001` & `CR-AEP-001`)

**Last Updated:** `2026-12-30`  
**Current Change Request:** **`CR-STAB-001`** (`8/8 COMPLETED`)  
**Program Status:** **`CR-STAB-001: COMPLETED & FROZEN WITH CONDITIONS`**  
**Baseline Freeze V1.0:** **`APPROVED WITH CONDITIONS — NON-PRODUCTION ONLY`** (`CR_STAB_001_BASELINE_FREEZE_V1_MANIFEST.json`)  
**Prior Roadmap (`CR-AEP-001`):** `13/13 COMPLETED`  
**Additional Budget:** **`USD 0`**

---

## Daftar Increment `CR-STAB-001` (`8/8 COMPLETED`)

| # | Kode | Nama Deliverable | Status | Catatan Utama |
|---|---|---|---|---|
| 1 | `INC-00` | Stabilization Planning | `COMPLETED` | 8 rencana stabilisasi dari `CSA-001`; `790/790 PASS`; `ACCEPTED WITH CONDITIONS`. |
| 2 | `INC-01` | Security Bypass Remediation | `COMPLETED` | Remediasi `SEC-BYPASS-01..05` fail-closed; `797/797 PASS`; manifest `INC01`. |
| 3 | `INC-02` | AuthN & AuthZ Hardening | `COMPLETED` | `requireGovernanceAction()`, RBAC/SoD/`L1–L4`, `SEC-CSP-01`; `807/807 PASS`; manifest `INC02`. |
| 4 | `INC-03` | Storage & Document Security | `COMPLETED` | Draf lokal `storage.rules` (belum dipublikasikan), checklist IT/SOC; `819/819 PASS`; manifest `INC03`. |
| 5 | `INC-04` | Performance & Bundle Optimization | `COMPLETED` | Eager JS+CSS `441.69 kB` (`NODE_ENV=production`), hero WebP, lazy data; manifest `INC04`. |
| 6 | `INC-05` | UI/UX & Visual UAT | `COMPLETED` | Audit statis & checklist manual 26 butir; Visual UAT & live CSP **`NOT TESTED`**; `minimatch@11.0.21` dicatat; manifest `INC05`. |
| 7 | `INC-06` | Regulatory Gap Resolution | `COMPLETED` | Verifikasi primer `PR-DJPU 06/2026`, `PR 21/2023`, `UU 21/2025`, `Annex 14 Amdt 18`, `Doc 9137`. |
| 8 | `INC-07` | Final Audit & Stabilization Freeze | `COMPLETED` | `819/819 PASS`, rekonsiliasi deviasi `0` tak terotorisasi, Freeze V1.0 **`APPROVED WITH CONDITIONS`**. |

> **Sub-increment `INC-06A` (Internal AEP Source Validation):** **`DOCUMENTATION COMPLETED — SOURCE ACCESS BLOCKED`** — `CGK-AEP-2025-REV00` berstatus **`SOURCE_RECEIVED — PENDING_VALIDATION`** dengan akses isi **`BLOCKED_SOURCE_ACCESS`**.

---

## Riwayat Increment `CR-AEP-001` (`13/13 COMPLETED`)

| # | Kode | Nama Deliverable | Status | Catatan Utama |
|---|---|---|---|---|
| 1 | `INC-00` | Project Charter & Regulatory Baseline | `COMPLETED` | Kerangka tata kelola, isolasi sintetis, USD 0. |
| 2 | `INC-01` | Master Data Latihan | `COMPLETED` | Integrasi sintetis non-produksi. |
| 3 | `INC-02` | Scenario Builder | `COMPLETED` | Isolated preview `/aep-scenario-builder-preview.html`. |
| 4 | `INC-03` | Scenario Generator (Deterministic/Non-AI) | `COMPLETED` | Tanpa AI API; isolated preview `/aep-scenario-generator-preview.html`. |
| 5 | `INC-04` | MSEL Builder | `COMPLETED` | Isolated preview `/aep-msel-builder-preview.html`. |
| 6 | `INC-05` | Tabletop Simulation | `COMPLETED` | Isolated preview `/aep-tabletop-sim-preview.html`. |
| 7 | `INC-06` | Resource & Agency Coordination | `COMPLETED` | Isolated preview `/aep-coordination-preview.html`. |
| 8 | `INC-07` | Exercise Evaluation | `COMPLETED` | Human evidence-based assessment; `/aep-evaluation-preview.html`. |
| 9 | `INC-08` | After Action Report (AAR) | `COMPLETED` | Print-ready A4 layout; `/aep-aar-preview.html`. |
| 10 | `INC-09` | Corrective Action Monitoring (CAPA) | `COMPLETED` | SoD verifikasi independen; `/aep-capa-preview.html`. |
| 11 | `INC-10` | Regulatory Compliance Mapping | `COMPLETED` | `PM 83/2017` dicabut; CGK `PENDING_INTERNAL_CGK_SOURCE`; `/aep-compliance-preview.html`. |
| 12 | `INC-11` | Exercise Intelligence Dashboard | `COMPLETED` | Strict `NO DATA`; pure SVG charts; `/aep-intelligence-preview.html`. |
| 13 | `INC-12` | Integration, UAT & Baseline Freeze | `COMPLETED` | `790/790 PASS`; Visual UAT `NOT TESTED`; `/aep-workspace-preview.html`; Freeze V1.0 `APPROVED WITH CONDITIONS`. |

> *Catatan UI:* `Dashboard UI Enhancement` (sapaan dinamis `Asia/Jakarta` WIB & jam teal `#00C8C8` di `src/pages/DashboardPage.tsx`) selesai & diterima bersyarat (`ACCEPTED WITH CONDITIONS`).

---

## Tahap Berikutnya (Diblokir / Belum Diotorisasi)

| Tahap / Aktivitas | Status |
|---|---|
| Visual UAT (Desktop, Tablet, Mobile, SVG, AAR A4, Hero Banner, Lighthouse/CWV) | **`NOT TESTED`** (`NO_BROWSER_BINARIES` / `NO_HEADLESS_PACKAGES`) |
| `INFRA-MALWARE-01`, `INFRA-SANDBOX-01`, publikasi `STORAGE-RULES-01` | **`BLOCKED` — `PENDING IT/SOC`** (`productionSandboxReady = false`) |
| `CGK-AEP-2025-REV00` (`AEP-ACCESS-01`, `AEP-TEMP-01`, `AEP-CLASS-01`, `AEP-SIGN-01`) | **`SOURCE_RECEIVED — PENDING_VALIDATION` / `BLOCKED_SOURCE_ACCESS`** |
| `REG-GAP-01..09` & `REG-SYNC-01` (`PR-DJPU 06/2026` → `shared/aepCompliance.ts`) | **`OPEN / BLOCKED`** |
| `SEC-CSP-01` (HTML `Report-Only`), `SEC-CSP-02`, `DEP-AUDIT-01` (`minimatch@11.0.21`), `PERF-ENV-01`, `UX-AAR-01/02`, `UX-CLK-01`, `UX-DLG-01`, `UX-ERR-01` | **`OPEN`** |
| **Stage 04, AI API, Actual CGK Data, Billing, Deployment** | **`NOT AUTHORIZED`** |

**`PRODUCTION READINESS — BLOCKED.`**  
**`STOP — WAIT FOR PROJECT OWNER APPROVAL.`**
