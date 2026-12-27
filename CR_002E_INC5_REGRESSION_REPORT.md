# ARFF CORE — CR-002E Increment 5: Regression, TypeScript, Build & Audit Report

**Organization:** PT Angkasa Pura Indonesia  
**Airport:** Soekarno-Hatta International Airport (`CGK / WIII`)  
**Environment:** Non-Production Synthetic Only (`linux 4.19.0-gvisor x64`, `Node.js v22.24.0`, `2 vCPU`, `4096 MB` RAM)  
**Test Files in `package.json`:** `19` (`382` prior baseline + `40` new `SEC-CIT-001..040` = **`422` unique tests**)

---

## 1. Test Execution History (Transparent Actual Results)

| Run | Command / Scope | Actual Tests | Pass | Fail | Skipped | Duration | Notes |
|---|---|---|---|---|---|---|---|
| Inc. 5 Initial Defect | `tests/cr002e.securityCitation.test.ts` | 1 (module load) | 0 | 1 | 0 | 0.64 s | Import typo `buildBasicPdf` -> fixed to `buildSyntheticPdf` |
| Inc. 5 Standalone | `tests/cr002e.securityCitation.test.ts` | 40 | 40 | 0 | 0 | 5.52 s | All `SEC-CIT-001..040` PASS |
| Full Sequential Run 1 | `NODE_ENV=test npm test -- --test-concurrency=1` | 422 | 421 | 1 | 0 | 87.37 s | `PERSIST-019` flaked (`ISS-EXT-001` — known open race condition) |
| Standalone Persistence | `tests/crAuth002b.persistence.test.ts` | 20 | 20 | 0 | 0 | 2.13 s | `PERSIST-019` PASS (26.44 ms) |
| **Full Sequential Run 2 (Final)** | `NODE_ENV=test npm test -- --test-concurrency=1` | **422** | **422** | **0** | **0** | **86.74 s** | **5 suites, 0 cancelled, 0 skipped, 0 todo** |

`ISS-EXT-001` remains **OPEN** because `PERSIST-019` exhibited an intermittent failure during Run 1 inside `tests/crAuth002b.persistence.test.ts:862` (`Promise.all` concurrent POSTs racing on `db.batchCommitHook`). No frozen auth test or auth backend file was modified.

## 2. Static Checks, Build & Dependency Security

| Check | Command | Actual Result | Status |
|---|---|---|---|
| TypeScript Type Check | `tsc --noEmit` (`lint_applet`) | Exit 0, zero errors | **PASS** |
| Production Frontend/Applet Build | `vite build` (`compile_applet`) | `Build succeeded - the applet is compiled` | **PASS** |
| Dependency Vulnerability Audit | `bun audit --json` | `{}` (0 reported advisories) | **PASS** |
| Lockfile Integrity | `sha256sum bun.lock` | `569707cb46ef15676a24ed38990ab8993e2e0fa9fa53830a07da726d923e0290` (unchanged vs pre-Inc. 5 snapshot) | **PASS** |
| Additional Dependencies / Budget | `package.json` inspection | Zero new npm packages; **USD 0** additional budget | **PASS** |

## 3. Preserved Baseline Checksums

| File | SHA-256 (Verified Post-Inc. 5) | Matches Pre-Inc. 5 |
|---|---|---|
| `bun.lock` | `569707cb46ef15676a24ed38990ab8993e2e0fa9fa53830a07da726d923e0290` | YES |
| `shared/storagePolicy.ts` | `93f1875036bd210777777f79b8d54426c3047467edaf52ecbdebb5343d5572a6` | YES |
| `shared/extractionContract.ts` | `6fbfc384087ea4516d0982f9c7bfe6e518df4c30bc3bd8965d2756d5b12f220f` | YES |
| `server/services/pdfExtractionAdapter.ts` | `027f1103e896ef2b434b7f85bcad9eaf60d80a2b04b5fc846fe188734f2f88be` | YES |
| `server/services/docxExtractionAdapter.ts` | `71c9b7c5192d2e1c17fcb98775d1e3a6267c8d17a87e88a1c5226e93ddd17de6` | YES |
| `server/services/pptxExtractionAdapter.ts` | `cbe3f3dcde1380351c74a0cbf8ba274844fd2ea212164e78785aa933b98aa5dc` | YES |
