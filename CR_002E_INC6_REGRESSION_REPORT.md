# ARFF CORE — CR-002E Increment 6: Regression, TypeScript, Build & Audit Report

**Organization:** PT Angkasa Pura Indonesia  
**Airport:** Soekarno-Hatta International Airport (`CGK / WIII`)  
**Environment:** Non-Production Synthetic Only (`linux 4.19.0-gvisor x64`, `Node.js v22.24.0`, `2 vCPU`, `4096 MB` RAM)  
**Test Files in `package.json`:** `20` (`422` prior baseline + `40` new `PERS-OCR-001..040` = **`462` unique tests**)

---

## 1. Test Execution Summary (All Runs Recorded)

| Run | Scope / Command | Tests | Pass | Fail | Cancelled/Skipped | Duration | Notes |
|---|---|---|---|---|---|---|---|
| Inc. 6 Standalone | `tests/cr002e.persistenceOcr.test.ts` | 40 | 40 | 0 | 0 / 0 | 0.70 s | First run clean |
| **Full Sequential Run 1** | `NODE_ENV=test npm test -- --test-concurrency=1` | **462** | **462** | **0** | **0 / 0** | **91.54 s** | `6` suites, `0` todo |

Historical baseline transparency: Increment 5 Run 1 recorded `421/422 PASS` (`PERSIST-019` flake), standalone `20/20 PASS`, and Run 2 `422/422 PASS`. Even though Increment 6 Run 1 passed `462/462`, **`ISS-EXT-001` remains `OPEN`** because the underlying concurrent race condition in frozen `tests/crAuth002b.persistence.test.ts:862` was not altered.

## 2. Static Checks, Build & Dependency Security

| Check | Tool / Command | Actual Result | Status |
|---|---|---|---|
| TypeScript Type Check | `tsc --noEmit` (`lint_applet`) | Exit 0, zero errors | **PASS** |
| Production Build | `vite build` (`compile_applet`) | `Build succeeded - the applet is compiled` | **PASS** |
| Dependency Vulnerability Audit | `bun audit --json` | `{}` (0 reported advisories) | **PASS** |
| Lockfile Integrity | `sha256sum bun.lock` | `569707cb46ef15676a24ed38990ab8993e2e0fa9fa53830a07da726d923e0290` (unchanged) | **PASS** |
| Additional Packages / Budget | `package.json` audit | `0` new npm dependencies, **`USD 0`** additional budget | **PASS** |

## 3. Preserved Baseline Integrity Checksums

| File | SHA-256 (Verified Post-Inc. 6) | Unchanged vs Pre-Inc. 6 |
|---|---|---|
| `bun.lock` | `569707cb46ef15676a24ed38990ab8993e2e0fa9fa53830a07da726d923e0290` | YES |
| `server/services/knowledgeService.ts` | `2899e3f7f44f5527b301e43ae43b3895b62cfbc2eec9b5f84a6638105fec8a75` | YES |
| `shared/storagePolicy.ts` | `93f1875036bd210777777f79b8d54426c3047467edaf52ecbdebb5343d5572a6` | YES |
| `shared/extractionContract.ts` | `6fbfc384087ea4516d0982f9c7bfe6e518df4c30bc3bd8965d2756d5b12f220f` | YES |
| `shared/rbac.ts` | `217bec49974f713b42149b475c503dbfe36d9a4b5033013ca229c40efed9827d` | YES |
| `shared/documentLifecycle.ts` | `1e05fb54d69f40d3c5c0736bf0a120ad339e3fa7232760fbd55388f6d4c532e9` | YES |
