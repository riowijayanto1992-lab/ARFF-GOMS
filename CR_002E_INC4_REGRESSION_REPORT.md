# CR-002E Increment 4 — Regression Report

**Execution Mode:** Sequential (`--test-concurrency=1`), isolated from `tsc` and `vite build`.

## Full Suite Summary

| Metric | Actual Result |
|---|---|
| Test Command | `NODE_ENV=test npm test -- --test-concurrency=1 --test-reporter=tap` |
| Existing Baseline Tests | `342` (`17` files) |
| New PPTX Tests (`PPTX-001..040`) | `40` (`1` file) |
| Total Unique Tests | **`382`** (`18` files, zero double-counting) |
| PASS | **`382`** |
| FAIL | **`0`** |
| CANCELLED | `0` |
| SKIPPED | `0` |
| TODO | `0` |
| Duration | `83631.13 ms` (`83.63 s`) |

## Cumulative Baseline Breakdown

| Milestone | Added Tests | Cumulative Total |
|---|---|---|
| AUTH-FREEZE V1.0 & prior baselines | 176 | 176 |
| CR-002D (Malware Foundation) | +30 | 206 |
| CR-002E Inc. 1 (Extraction Contract) | +30 | 236 |
| CR-002E Inc. 2 (PDF Parser) | +30 | 266 |
| CR-002E Inc. 3 (DOCX Parser) | +36 | 302 |
| CR-002E Inc. 4A (Parser Isolation) | +40 | 342 |
| **CR-002E Inc. 4 (PPTX Parser)** | **+40** | **`382`** |

## TypeScript, Build & Audit Gates

| Gate | Command | Actual Result |
|---|---|---|
| TypeScript Check | `tsc --noEmit` (`lint_applet`) | **PASS** (0 errors; fixed 4 test enum literals `L3_RESTRICTED`/`L4_CONFIDENTIAL`) |
| Production Build | `vite build` (`compile_applet`) | **PASS** (`Build succeeded`) |
| Dependency Audit | `bun audit --json` | **PASS** (`{}` — 0 known vulnerabilities) |
| Lockfile Integrity | `sha256sum bun.lock` | **UNCHANGED** (`569707cb46ef15676a24ed38990ab8993e2e0fa9fa53830a07da726d923e0290`) |

## Transparency Note on `ISS-EXT-001` (`PERSIST-019`)

On the first sequential run (before fixing the 4 TypeScript enum literals), `PERSIST-019` exhibited the pre-existing `ISS-EXT-001` timing flake (`381/382 PASS`). Running `tests/crAuth002b.persistence.test.ts` standalone immediately passed **`20 / 20 PASS`** (`2.09 s`), and the final clean sequential full run passed **`382 / 382 PASS`** (`83.63 s`). **`ISS-EXT-001` remains OPEN.**

## Open Issues Register (Unchanged)

- `ISS-EXT-001`: `PERSIST-019` occasional timing flake.
- `ISS-EXT-002`: `server/services/knowledgeService.ts:559` hardcoded `extractionQualityScore: 0.92` (`knowledgeService.ts` untouched).
- `ISS-EXT-003`: Continuous parser dependency security monitoring.
- OS CPU/memory/network/filesystem hard isolation unavailable.
- PDF table extraction deferred; DOCX merged/nested table limitations open.
- Real malware scanner unavailable (`CR-002D`); Storage Rules publication pending.
