# CR-002E Increment 4A — Regression Report

**Execution Mode:** Sequential (`--test-concurrency=1`), isolated from `tsc` and `vite build` to prevent 2 vCPU contention.

## Full Suite Summary

| Metric | Actual Result |
|---|---|
| Test Command | `NODE_ENV=test npm test -- --test-concurrency=1 --test-reporter=tap` |
| Total Test Files | `17` |
| Total Unique Tests | **`342`** (`302` baseline + `40` new `ISO-001..040`) |
| PASS | **`342`** |
| FAIL | **`0`** |
| CANCELLED | `0` |
| SKIPPED | `0` |
| TODO | `0` |
| Duration | `80126.72 ms` (`80.13 s`) |

## Cumulative Baseline Breakdown (Zero Double-Counting)

| Milestone | Added Tests | Cumulative Total |
|---|---|---|
| AUTH-FREEZE V1.0 & prior baselines | 176 | 176 |
| CR-002D (Malware Foundation, `MAL-001..030`) | +30 | 206 |
| CR-002E Inc. 1 (Extraction Contract, `EXTC-001..030`) | +30 | 236 |
| CR-002E Inc. 2 (PDF Parser, `PDF-001..030`) | +30 | 266 |
| CR-002E Inc. 3 (DOCX Parser, `DOCX-001..036`) | +36 | 302 |
| **CR-002E Inc. 4A (Parser Isolation, `ISO-001..040`)** | **+40** | **`342`** |

## TypeScript, Build & Dependency Security Checks

| Gate | Command | Actual Result |
|---|---|---|
| TypeScript Check | `tsc --noEmit` (`lint_applet`) | **PASS** (0 errors) |
| Production Build | `vite build` (`compile_applet`) | **PASS** (`Build succeeded`) |
| Dependency Audit | `bun audit --json` | **PASS** (`{}` — 0 known vulnerabilities) |
| Lockfile Integrity | `sha256sum bun.lock` | **UNCHANGED** (`569707cb46ef15676a24ed38990ab8993e2e0fa9fa53830a07da726d923e0290`) |
| Pinned Parser Deps | `package.json` | `pdfjs-dist: "6.5.438"`, `yauzl: "3.4.0"`, `fast-xml-parser: "5.12.2"` (zero additions) |

## Pre-Existing Open Issues (Untouched)

- **`ISS-EXT-001`:** `PERSIST-019` occasional timing flake under parallel CPU contention (passed sequentially in `80.13 s` run).
- **`ISS-EXT-002`:** `server/services/knowledgeService.ts:559` hardcoded `extractionQualityScore: 0.92`.
- **`ISS-EXT-003`:** Ongoing dependency security monitoring for pinned parser libraries.
