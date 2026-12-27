# ARFF CORE — CR-002E Increment 5: Security Limitations & Open Issues

**Organization:** PT Angkasa Pura Indonesia  
**Airport:** Soekarno-Hatta International Airport (`CGK / WIII`)  
**Environment:** Non-Production Synthetic Only  
**Production Readiness:** **`BLOCKED`**

---

## 1. Open Issues Register

| ID | Status | Location / Evidence | Risk | Notes |
|---|---|---|---|---|
| `ISS-EXT-001` | **OPEN** | `tests/crAuth002b.persistence.test.ts:862` (`PERSIST-019`) | Low–Medium (CI determinism) | Flaked once in Inc. 5 Run 1 (`421/422`), passed standalone `20/20` (`2.13 s`) and Run 2 (`422/422`, `86.74 s`). Concurrent `Promise.all` POSTs race on `db.batchCommitHook`. Frozen test NOT modified. |
| `ISS-EXT-002` | **OPEN** | `server/services/knowledgeService.ts:559` (`extractionQualityScore: 0.92`) | Medium (data fidelity / governance) | Hardcoded literal score `0.92` written to every `ProcessingJob` regardless of actual extraction output, warnings, OCR status, or parser coverage. **Not modified in Inc. 5 — proposal below.** |
| `ISS-EXT-003` | **OPEN** | `pdfjs-dist@6.5.438`, `yauzl@3.4.0`, `fast-xml-parser@5.12.2` | Medium (supply-chain) | `bun audit --json` is currently `{}` (0 reported advisories), requiring ongoing monitoring before any live deployment. |

## 2. Factual Remediation Proposal — `ISS-EXT-002` (PROPOSAL ONLY, NOT APPLIED)

Verified fact at `server/services/knowledgeService.ts:547-566`:
- Line `559` assigns literal `extractionQualityScore: 0.92` unconditionally when constructing `ProcessingJob`.
- Line `557` sets `malwareScanStatus: versionCleanVerified || this.store.config.malwareScanningEnabled ? 'CLEAN' : 'SKIPPED_TEST_TEXT'`.
- Line `558` sets `ocrStatus: 'NOT_REQUIRED'`.
- `knowledgeService.ts` was **intentionally NOT modified** in Increment 5 to preserve existing Stage 2 behavior and respect scope boundaries.

**Proposed Remediation (Pending Project Owner Authorization — Separate Change):**
1. Change `extractionQualityScore` from a hardcoded `0.92` constant to nullable (`number | null`) or replace with an explicit enum/basis (`qualityBasis: 'UNMEASURED' | 'MEASURED_CR002E' | 'SYNTHETIC_FIXTURE'`) so unmeasured Stage 2 jobs report `null` instead of a misleading synthetic `0.92` score.
2. When CR-002E extraction results are wired in a future authorized increment, compute measurable indicators directly from `ExtractionResult` (e.g., extracted block ratio, warning count, unsupported visual/chart count, OCR-required page ratio, `extractionStatus === 'PARTIAL'`).
3. Update `ProcessingJob` readers/UI badges (if any) to display `"Belum Diukur"` when `extractionQualityScore === null`, never implying 92% fidelity.
4. Keep `malwareScanStatus` strictly bound to CR-002D `ScanResult` (no fallback to config boolean alone) when moving past synthetic testing.

## 3. Structural & Environmental Blockers (Production Remains `BLOCKED`)

| Blocker | Status | Required Before Live Processing |
|---|---|---|
| OS-Level Hard Sandbox (seccomp / cgroups / netns / read-only rootfs) | `DEFERRED` | Mandatory before processing real corporate files |
| Real Malware Scanner Integration (Option A Corporate SOC) | `UNVERIFIED` / `DEFERRED` | Official confirmation & API integration + signature SLA |
| Managed / Dedicated Scanner (Options C/D) | `DEFERRED` | Budget/governance decision |
| Firebase Storage Security Rules Publication | `NOT AUTHORIZED` | Separate Project Owner sign-off |
| Actual Corporate Document Processing | `BLOCKED` | All gates above + Inc. 6/7 authorization |
| PPTX Upload (`shared/storagePolicy.ts`) | `DISABLED` (`uploadEnabled: false`) | Explicit policy approval after sandbox & scanner |
| OCR Implementation (scanned PDFs / image-only slides) | `DEFERRED` | Separate authorization |
| PDF Table Extraction & Complex DOCX/PPTX Visuals (charts, SmartArt, merged/nested tables) | `DEFERRED` / Known Limitation | Documented warnings preserved; no silent fabrication |
| AI Provider Activation & `CR-AEP-001` | `NOT AUTHORIZED` / `PROPOSED` | Separate review and authorization |
