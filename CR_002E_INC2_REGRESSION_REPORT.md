# CR-002E Increment 2 — Regression Test Report

**Environment:** Non-Production (`Linux 4.19.0-gvisor`, `2 vCPU`, `4096 MB` RAM, `Node.js v22.24.0`)

## 1. Execution Summary

| Metric | Baseline (Inc. 1) | Increment 2 Final |
| :--- | :---: | :---: |
| Test Files | `14` | `15` (`+tests/cr002e.pdfAdapter.test.ts`) |
| Existing Baseline Tests | `236` | `236 / 236 PASS` |
| New PDF Tests (`PDF-001`..`PDF-030`) | `0` | `30 / 30 PASS` |
| **Total Unique Tests (Sequential `--test-concurrency=1`)** | **`236 / 236 PASS`** | **`266 / 266 PASS`** |
| Failed Tests (Clean Sequential Run) | `0` | `0` |
| Deferred / Out-of-Scope Tests | DOCX/PPTX/OCR/Live | PDF table extraction, DOCX/PPTX/OCR/Live, OS sandbox |
| Duration (Sequential) | `26.91 s` | `29.60 s` |
| TypeScript Check (`tsc --noEmit`) | `PASS (0 error)` | **`PASS (0 error)`** |
| Production Build (`vite build`) | `PASS` | **`PASS`** (not deployed / not prod-ready) |

*Note: No overlapping suites were double-counted (`176` `AUTH-FREEZE V1.0` + `30` `CR-002D` + `30` `CR-002E Inc. 1` + `30` `CR-002E Inc. 2` = `266` unique tests).*

## 2. Outstanding Issue `ISS-EXT-001` — `PERSIST-019` Parallel Timing Flake

- **Status:** **OPEN — TECHNICAL DEBT** (unchanged; auth/persistence tests were **NOT** modified).
- During this turn, an initial full sequential run launched simultaneously with `tsc --noEmit` + `vite build` on the `2 vCPU` container produced `265 / 266` (`fail 1`), consistent with CPU contention timing sensitivity.
- Re-running the standalone PDF suite passed **`30 / 30` (`2.75 s`)**, and re-running the full sequential suite without concurrent build load passed **`266 / 266` (`29.60 s`)**.
- Historical Increment 1 parallel note (`235 / 236` on `PERSIST-019`) remains recorded transparently.

## 3. Initial Defect Caught & Fixed During Increment 2

1. `PDF-025` caught `TypeError: pdfDocument?.destroy is not a function` in `pdfjs-dist@6.5.438` (fixed via `safeDestroy()` checking `typeof destroy === 'function'` and suppressing unused `Promise.race` rejections).
2. `tsc --noEmit` caught enum literal names in `tests/cr002e.pdfAdapter.test.ts` (`'INTERNAL'` → `'L2_INTERNAL'`, `'NOT_APPLICABLE'` → `'NOT_VERIFIED'`).
