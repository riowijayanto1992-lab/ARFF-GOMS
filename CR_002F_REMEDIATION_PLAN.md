# ARFF CORE — CR-002F Phase 0: Open Issues Remediation Plan (`ISS-EXT-001..003`)

**Organization:** PT Angkasa Pura Indonesia  
**Airport:** Soekarno-Hatta International Airport (`CGK / WIII`)  
**Status:** **PLAN ONLY — ZERO CODE CHANGES PERFORMED IN PHASE 0**  
**All Issues Status:** **`OPEN`**

---

## 1. `ISS-EXT-001` — `PERSIST-019` Intermittent Timing Flake

- **Exact Verified Location:** `tests/crAuth002b.persistence.test.ts:862–920` (uses `db.batchCommitHook` with shared counter `commitCalls === 1` inside `Promise.all` of two concurrent POSTs: `uid_fail_<uuid>` and `uid_ok_p19`).
- **Root Cause:** Non-deterministic scheduling decides which HTTP POST reaches `batchCommitHook` first; under higher CPU load (`2 vCPU` gVisor container), `uid_ok_p19` can occasionally hit `commitCalls === 1` and roll back instead of `uid_fail_<uuid>`.
- **Recorded Occurrences:** Inc. 4 (`381/382`), Inc. 5 Run 1 (`421/422`); passed in Inc. 5 standalone (`20/20`), Inc. 5 Run 2 (`422/422`), Inc. 6 (`462/462`), and Inc. 7 (`462/462`).
- **Planned Fix (Phase 1 — requires explicit authorization to edit frozen test file):**
  1. Target the failure condition deterministically to the specific `uid_fail_` write inside `MockFirestoreAdapter.batchCommitHook` (passing the target document IDs or checking which doc path is in the batch) instead of relying on global call order `commitCalls === 1`.
  2. Add a deterministic stress verification (run `PERSIST-019` 20× consecutively) **without** modifying production authentication, persistence, or rollback logic.
- **Closure Criterion:** 20/20 consecutive runs PASS + full sequential regression PASS with zero auth behavior change.

## 2. `ISS-EXT-002` — Hardcoded `extractionQualityScore: 0.92`

- **Exact Verified Location:** `server/services/knowledgeService.ts:559` (literal `extractionQualityScore: 0.92` written on every `ProcessingJob`). Also note lines `335, 385, 443` assign `0` for non-extracted/failed states.
- **Root Cause:** Legacy Stage 2 placeholder written before CR-002E existed. Misleadingly implies 92% extraction quality regardless of actual text coverage, warnings, OCR needs, or unsupported visuals.
- **Existing Ready Asset:** `server/services/factualQualityEvaluator.ts` (`b9f718d6...`) already implements `evaluateFactualExtractionQuality()` with `hardcodedQualityScore: null`, `accuracyPercentage: null`, and strictly measurable indicators.
- **Planned Fix (Phase 1 — requires explicit authorization to edit `knowledgeService.ts`):**
  1. Update `ProcessingJob` schema to allow `extractionQualityScore: number | null` alongside optional `qualityBasis: 'UNMEASURED' | 'FACTUAL_INDICATORS_ONLY' | 'GROUND_TRUTH_VERIFIED'` and `factualQualitySummary`.
  2. Replace literal `0.92` at `knowledgeService.ts:559` with `null` (when unmeasured legacy text) or structured factual indicators from `evaluateFactualExtractionQuality()` (when backed by a CR-002E `ExtractionResult`).
  3. Update callers (including `knowledgeEligibility.ts` where `extractionQualityScore?: number` is checked) to handle `null` safely without false rejection or false confidence.
  4. Display `"Belum Diukur"` in UI whenever `extractionQualityScore === null` (UI update scoped separately).
  5. Add regression assertions verifying `0.92` literal is eliminated and unmeasured jobs never claim a numeric quality score.
- **Closure Criterion:** `grep` confirms no hardcoded `0.92` quality score in `knowledgeService.ts`, full regression PASS, backward compatibility verified for existing persisted jobs.

## 3. `ISS-EXT-003` — Parser Dependency Supply-Chain Monitoring

- **Pinned Dependencies:** `pdfjs-dist@6.5.438`, `yauzl@3.4.0`, `fast-xml-parser@5.12.2`.
- **Current Audit Status:** `bun audit --json` = `{}` (`0` reported advisories); `bun.lock` unchanged (`569707cb46ef15676a24ed38990ab8993e2e0fa9fa53830a07da726d923e0290`).
- **Planned Controls (Ongoing & Phase 2 Pre-Production Gate):**
  1. Mandatory `bun audit --json` check at the start and end of every CR-002F phase.
  2. Pin exact versions (no `^`/`~` floating ranges) for all parser dependencies.
  3. Maintain documented advisory triage SLA: `CRITICAL`/`HIGH` advisories block live pilot until patched and re-tested through `PDF-001..030`, `DOCX-001..036`, `PPTX-001..040`, and `ISO-001..040`.
  4. Upgrade path requires separate Project Owner authorization and fresh regression + SHA-256 manifest update.
