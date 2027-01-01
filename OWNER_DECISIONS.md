# ARFF CORE — OWNER DECISIONS

**Last Updated:** `2026-12-30`  
**Organization / Airport:** PT Angkasa Pura Indonesia — Soekarno-Hatta International Airport (`CGK / WIII`)

---

## Keputusan Final Project Owner — `CR-STAB-001` (`2026-12-30`)

- **Program Status:** **`CR-STAB-001: COMPLETED & FROZEN WITH CONDITIONS`**
- **Increment 07 (Final Audit & Stabilization Freeze):** **`ACCEPTED WITH CONDITIONS`**
- **Development Roadmap (`CR-STAB-001`):** **`8/8 COMPLETED`**
- **Increment 06A (`CGK-AEP-2025-REV00`):** **`DOCUMENTATION COMPLETED — SOURCE ACCESS BLOCKED`** *(status `SOURCE_RECEIVED — PENDING_VALIDATION`, akses isi `BLOCKED_SOURCE_ACCESS`)*
- **Baseline Freeze V1.0 (`CR-STAB-001`):** **`APPROVED WITH CONDITIONS — NON-PRODUCTION ONLY`** (`CR_STAB_001_BASELINE_FREEZE_V1_MANIFEST.json`)
- **Additional Budget:** **`USD 0`**
- **Re-Verifikasi Final:** **`819/819 PASS`** (`26 suites`, `138.70s`), `NODE_ENV=production` eager JS+CSS `441.69 kB` (`< 500 kB`), `CR_002F` `16/20` (+4 terotorisasi = `20/20`), `CR_AEP_001` `30/31` (+1 terotorisasi = `31/31`), `0` deviasi tak terotorisasi.
- **Visual UAT & Live Browser CSP:** **`NOT TESTED`** (`NO_BROWSER_BINARIES` / `NO_HEADLESS_PACKAGES`)
- **Production Readiness:** **`PRODUCTION READINESS — BLOCKED.`**

---

## Riwayat Keputusan `CR-STAB-001`

| Milestone | Keputusan | Catatan / Batasan |
|---|---|---|
| `CR-STAB-001 Inc. 00 (Stabilization Planning)` | `ACCEPTED WITH CONDITIONS` | 8 rencana stabilisasi dari `CSA-001`; USD 0. |
| `CR-STAB-001 Inc. 01 (Security Bypass Remediation)` | `ACCEPTED WITH CONDITIONS` | `SEC-BYPASS-01..05` fail-closed; `797/797 PASS`; manifest `INC01` utuh. |
| `CR-STAB-001 Inc. 02 (AuthN & AuthZ Hardening)` | `ACCEPTED WITH CONDITIONS` | `requireGovernanceAction()`, `SEC-CSP-01` (`Report-Only` HTML); `807/807 PASS`; manifest `INC02` utuh. |
| `CR-STAB-001 Inc. 03 (Storage & Document Security)` | `ACCEPTED WITH CONDITIONS` | Draf lokal `storage.rules` (belum dipublikasikan); `819/819 PASS`; manifest `INC03` utuh. |
| `CR-STAB-001 Inc. 04 (Performance & Bundle Optimization)` | `ACCEPTED WITH CONDITIONS` | Eager JS+CSS `441.69 kB` (`NODE_ENV=production`), hero WebP, Firestore/Storage 100% lazy; manifest `INC04` utuh. |
| `CR-STAB-001 Inc. 05 (UI/UX & Visual UAT)` | `ACCEPTED WITH CONDITIONS` | Audit statis & checklist 26 butir; Visual UAT & live CSP `NOT TESTED`; `minimatch@11.0.21` dicatat; manifest `INC05` utuh. |
| `CR-STAB-001 Inc. 06 (Regulatory Gap Resolution)` | `ACCEPTED WITH CONDITIONS` | Verifikasi primer `PR-DJPU 06/2026`, `PR 21/2023`, `UU 21/2025`, `Annex 14 Amdt 18`, `Doc 9137`; klausul penuh `NOT VERIFIED`. |
| `CR-STAB-001 Inc. 06A (Internal AEP Source Validation)` | `ACCEPTED WITH CONDITIONS` | **`DOCUMENTATION COMPLETED — SOURCE ACCESS BLOCKED`**; `CGK-AEP-2025-REV00` `SOURCE_RECEIVED — PENDING_VALIDATION`. |
| `CR-STAB-001 Inc. 07 (Final Audit & Stabilization Freeze)` | `ACCEPTED WITH CONDITIONS` | `819/819 PASS`, manifest `INC07` & `CANDIDATE` utuh. |
| **`CR-STAB-001 Baseline Freeze V1.0`** | **`APPROVED WITH CONDITIONS — NON-PRODUCTION ONLY`** | **`CR-STAB-001: COMPLETED & FROZEN WITH CONDITIONS`**; manifest baru `CR_STAB_001_BASELINE_FREEZE_V1_MANIFEST.json`. |

---

## Riwayat Keputusan Sebelumnya — `CR-AEP-001` (`2026-12-29`)

- **Increment 12 (Integration, UAT & Baseline Freeze):** **`ACCEPTED WITH CONDITIONS`**
- **Development Roadmap (`CR-AEP-001`):** **`13/13 COMPLETED`**
- **CR-AEP-001 Baseline Freeze V1.0:** **`APPROVED WITH CONDITIONS — NON-PRODUCTION ONLY`** (`CR_AEP_001_BASELINE_FREEZE_V1_MANIFEST.json` tetap utuh)
- **Status Program Saat Itu:** `CR-AEP-001: DEVELOPMENT COMPLETED — NON-PRODUCTION ONLY`

| Milestone | Keputusan | Catatan / Batasan |
|---|---|---|
| `CR-002F Baseline Freeze V1.0` | `FROZEN WITH CONDITIONS` | Manifest `CR_002F_BASELINE_FREEZE_V1_MANIFEST.json` tetap utuh (`16/20 MATCH` + 4 deviasi terotorisasi `INC01`–`INC03` = `20/20`). |
| `CR-AEP-001 Inc. 01–05` | `ACCEPTED WITH CONDITIONS` | Non-production synthetic only; USD 0. |
| `CR-AEP-001 Inc. 06 (Resource & Agency Coordination)` | `ACCEPTED WITH CONDITIONS` | Non-production synthetic only; USD 0. |
| `CR-AEP-001 Inc. 07 (Exercise Evaluation)` | `ACCEPTED WITH CONDITIONS` | Non-production synthetic only; evaluasi manusia berbasis bukti. |
| `CR-AEP-001 Inc. 08 (After Action Report / AAR)` | `ACCEPTED WITH CONDITIONS` | Non-production synthetic only; print-ready A4. |
| `CR-AEP-001 Inc. 09 (CAPA Monitoring)` | `ACCEPTED WITH CONDITIONS` | Non-production synthetic only; verifikasi independen. |
| `CR-AEP-001 Inc. 10 (Regulatory Compliance Mapping)` | `ACCEPTED WITH CONDITIONS` | `PM 83/2017` ditandai dicabut; AEP/SOP CGK `PENDING_INTERNAL_CGK_SOURCE`. |
| `CR-AEP-001 Inc. 11 (Exercise Intelligence Dashboard)` | `ACCEPTED WITH CONDITIONS` | Prinsip ketat `NO DATA`; pure SVG charts; USD 0. |
| `Dashboard UI Enhancement` | `ACCEPTED WITH CONDITIONS` | Sapaan dinamis `Asia/Jakarta` (WIB) & jam digital `HH:mm:ss WIB` teal `#00C8C8`. |
| `CR-AEP-001 Inc. 12 (Integration, UAT & Baseline Freeze)` | `ACCEPTED WITH CONDITIONS` | `790/790 PASS`; Visual UAT `NOT TESTED`. |
| `CR-AEP-001 Baseline Freeze V1.0` | `APPROVED WITH CONDITIONS — NON-PRODUCTION ONLY` | Manifest beku `CR_AEP_001_BASELINE_FREEZE_V1_MANIFEST.json`. |

---

## Tetap `NOT AUTHORIZED`

- **Stage 04:** **`NOT AUTHORIZED`**
- **AI API:** **`NOT AUTHORIZED`**
- **Actual CGK Data:** **`NOT AUTHORIZED`**
- **Billing / Budget > USD 0:** **`NOT AUTHORIZED`**
- **Production Deployment:** **`NOT AUTHORIZED`**

**`PRODUCTION READINESS — BLOCKED.`**  
**`STOP — WAIT FOR PROJECT OWNER APPROVAL.`**
