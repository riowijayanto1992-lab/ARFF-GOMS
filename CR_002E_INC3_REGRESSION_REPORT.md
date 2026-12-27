# CR-002E Increment 3 — Regression Test Report

| Metric | Baseline (Inc. 2) | Increment 3 Final |
| :--- | :---: | :---: |
| Test Files | `15` | `16` (`+tests/cr002e.docxAdapter.test.ts`) |
| Existing Baseline Tests | `266` | `266 / 266 PASS` |
| New DOCX Tests (`DOCX-001`..`DOCX-036`) | `0` | `36 / 36 PASS` |
| **Total Unique Tests (Sequential `--test-concurrency=1`)** | **`266 / 266 PASS`** | **`302 / 302 PASS`** |
| Failed Tests | `0` | `0` |
| Blocked / Deferred / Not Tested | PPTX, OCR, Live, PDF Tables, OS Isolation | Same (unchanged) |
| Duration (Sequential) | `29.60 s` | `30.59 s` (`30589.45 ms`) |
| TypeScript Check (`tsc --noEmit`) | `PASS (0 error)` | **`PASS (0 error)`** |
| Production Build (`vite build`) | `PASS` | **`PASS`** (not deployed / not prod-ready) |

*No double-counting: `176` (`AUTH-FREEZE V1.0`) + `30` (`CR-002D`) + `30` (`CR-002E Inc. 1`) + `30` (`CR-002E Inc. 2`) + `36` (`CR-002E Inc. 3`) = **`302` unique tests**.*

## Open Issues Retained

- `ISS-EXT-001`: `PERSIST-019` parallel timing flake (**OPEN — technical debt**, untouched).
- `ISS-EXT-002`: `server/services/knowledgeService.ts:559` hardcoded `extractionQualityScore: 0.92` (**OPEN — deferred to Inc. 5/6**, untouched).
- `ISS-EXT-003`: Resolved for `pdfjs-dist@6.5.438`, `yauzl@3.4.0`, and `fast-xml-parser@5.12.2`; **still OPEN for any future PPTX/OCR dependencies**.
- OS-level CPU/memory parser isolation (**OPEN — proposed in Increment 4A**).
- PDF table extraction (**DEFERRED**).
- Real malware scanner (`CR-002D` Inc. 3) unavailable (**Option A `UNVERIFIED`, C/D `DEFERRED`**).
- Firebase `storage.rules` publication pending (**NOT AUTHORIZED**).
