# ARFF CORE — CR-002E Final Regression Report

**Organization:** PT Angkasa Pura Indonesia  
**Airport:** Soekarno-Hatta International Airport (`CGK / WIII`)  
**Environment:** Non-Production Synthetic Only (`linux 4.19.0-gvisor x64`, `Node.js v22.24.0`, `2 vCPU`, `4096 MB` RAM)  
**Test Files:** `20` registered in `package.json` (`scripts.test`)

---

## 1. Final Increment 7 Execution Results

| Check | Command / Tool | Actual Result | Duration | Status |
|---|---|---|---|---|
| **Full Sequential Regression** | `NODE_ENV=test npm test -- --test-concurrency=1` | **`462 / 462 PASS`** (`6` suites, `0 fail`, `0 cancelled`, `0 skipped`, `0 todo`) | `89.40 s` | **PASS** |
| **TypeScript Type Check** | `tsc --noEmit` (`lint_applet`) | Exit `0`, `0` errors | — | **PASS** |
| **Production Build** | `vite build` (`compile_applet`) | `Build succeeded - the applet is compiled` | — | **PASS** |
| **Dependency Audit** | `bun audit --json` | `{}` (`0` reported advisories) | — | **PASS** |

## 2. Historical Test Growth & Transparent Flake Record

| Milestone | New Unique Tests | Cumulative Tests | Recorded Runs & Anomalies |
|---|---|---|---|
| `AUTH-FREEZE V1.0` | Baseline | `176` | `176 / 176 PASS` |
| `CR-002D` Inc. 0–2 | `+30` (`MAL-001..030`) | `206` | `206 / 206 PASS` |
| `CR-002E` Inc. 1 | `+30` (`EXTC-001..030`) | `236` | `236 / 236 PASS` |
| `CR-002E` Inc. 2 | `+30` (`PDF-001..030`) | `266` | `266 / 266 PASS` |
| `CR-002E` Inc. 3 | `+36` (`DOCX-001..036`) | `302` | `302 / 302 PASS` |
| `CR-002E` Inc. 4A | `+40` (`ISO-001..040`) | `342` | `342 / 342 PASS` (`80.13 s`) |
| `CR-002E` Inc. 4 | `+40` (`PPTX-001..040`) | `382` | Flake recorded once (`381/382`, `PERSIST-019`); final `382 / 382 PASS` (`83.63 s`) |
| `CR-002E` Inc. 5 | `+40` (`SEC-CIT-001..040`) | `422` | Run 1 `421/422` (`PERSIST-019` flake); standalone `20/20`; Run 2 `422 / 422 PASS` (`86.74 s`) |
| `CR-002E` Inc. 6 | `+40` (`PERS-OCR-001..040`) | `462` | Run 1 `462 / 462 PASS` (`91.54 s`) |
| **`CR-002E` Inc. 7 (Freeze V1.0)** | `0` (audit/freeze only) | **`462`** | **Final `462 / 462 PASS` (`89.40 s`)** |

Total CR-002E unique tests frozen in this baseline: **`256`** (`30 + 30 + 36 + 40 + 40 + 40 + 40`).  
`ISS-EXT-001` (`PERSIST-019` intermittent timing race in `tests/crAuth002b.persistence.test.ts:862`) remains **`OPEN`** despite passing both Inc. 6 and Inc. 7 runs.
