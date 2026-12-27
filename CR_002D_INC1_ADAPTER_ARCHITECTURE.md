# ARFF CORE — `CR-002D` Increment 1: Adapter Architecture

**Status:** **`PASS`** (fondasi & orkestrator terimplementasi, tanpa integrasi scanner eksternal)

---

## 1. Arsitektur Berlapis
1. **Service Layer (`DocumentService`, `RegulatoryService`, `SopService`):** Mengelola dokumen, lock per dokumen, dan re-verifikasi `SHA-256` *post-scan* (`documentService.ts:536–564`).
2. **Fail-Closed Orchestrator (`executeOrchestratedScan` pada `server/services/malwareScanner.ts`):**
   - `assertScannerSafeForEnvironment()` — blokir mutlak `isTestOnly` / `SYNTHETIC_TEST` di luar tes & seluruh `NODE_ENV=production`.
   - Guard `isActualDocument === true` — menolak keras pemindai sintetis membersihkan dokumen aktual (`403 SYNTHETIC_CLEARANCE_FORBIDDEN`).
   - `healthCheck()` + validasi kesegaran signature (`12h` warning, `24h` stale, unknown ditolak).
   - Guard timeout (`Promise.race`) + sanitasi kode error (`sanitizeScannerErrorCode`).
   - Validasi integritas respons (`scanId`, `scannerIdentity`, `isValidScannerVerdict`).
   - Validasi pengikatan `documentId`, `versionId`, `sha256Checksum` + callback `verifyCurrentChecksum()` *post-scan*.
   - Mandatory audit hook `persistAudit()` sebelum mengembalikan `eligibleForClearance: true` (kegagalan audit membatalkan `CLEAN` → `QUARANTINED`).
3. **Provider Registry (`ScannerProviderRegistry`):** Mengatur urutan prioritas:
   - **Priority 1:** Option A — Corporate Security Integration *(ketersediaan belum terverifikasi)*.
   - **Priority 2:** Option C — Dedicated Scanner Service.
   - **Priority 3:** Option D — Managed Malware Scanner *(ditunda)*.
   - **Default Runtime:** `UnconfiguredMalwareScanner` (`SCANNER_UNAVAILABLE` → `QUARANTINED`).
   - **Terlarang di Registry:** `SyntheticMalwareScannerAdapter` (`500 SYNTHETIC_SCANNER_REGISTRY_FORBIDDEN`).

## 2. Kepatuhan Tanpa Dependency Baru
Seluruh kontrak, enkoding hash (`node:crypto`), timeout, dan validasi dijalankan menggunakan runtime Node.js/TypeScript bawaan — **0 paket npm baru** dan **USD 0** biaya tambahan.
