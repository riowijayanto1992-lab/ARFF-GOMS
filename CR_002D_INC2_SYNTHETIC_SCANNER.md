# ARFF CORE — `CR-002D` Increment 2: Synthetic Scanner Adapter

**Berkas Implementasi:** `server/services/syntheticMalwareScanner.ts`  
**Status:** **`PASS`** (khusus automated test terisolasi, *zero network*, *zero live DB/Storage*)

---

## 1. Jaminan Isolasi `SyntheticMalwareScannerAdapter`
1. **Provenance Eksplisit:** Selalu menandai `provenance: 'SYNTHETIC_TEST'` dan `isTestOnly: true` (dibedakan mutlak dari `REAL_SCANNER` dan `UNCONFIGURED`).
2. **Blokir Produksi Mutlak:** Constructor, `healthCheck()`, dan `scanFile()` melempar **`500 TEST_SCANNER_FORBIDDEN_IN_PRODUCTION`** apabila `NODE_ENV === 'production'`, bahkan jika `enabledExplicitly: true`.
3. **Opt-In Eksplisit:** Di luar `NODE_ENV === 'production'`, tetap melempar `403 SYNTHETIC_SCANNER_NOT_ENABLED` kecuali `NODE_ENV === 'test'`, `ARFF_SYNTHETIC_SCANNER_ENABLED === 'true'`, atau `enabledExplicitly: true`.
4. **Dilarang di Registry & Fallback:** `ScannerProviderRegistry.register()` menolak keras adaptor sintetis (`500 SYNTHETIC_SCANNER_REGISTRY_FORBIDDEN`). Default runtime tetap `UnconfiguredMalwareScanner` (`SCANNER_UNAVAILABLE`).
5. **Dilarang Membersihkan Dokumen Aktual:** Baik `SyntheticMalwareScannerAdapter.scanFile()` maupun `executeOrchestratedScan()` menolak `isActualDocument: true` dengan **`403 SYNTHETIC_CLEARANCE_FORBIDDEN`**.
6. **Zero Side-Effect:** Tidak membuka koneksi jaringan, tidak membaca/menulis Firestore atau Storage aktif, dan tidak menggunakan malware nyata.

## 2. Skenario Deterministik yang Didukung
`CLEAN`, `INFECTED` (dengan `sanitizedThreatId`), `UNSCANNABLE`, `SCAN_FAILED` (throw exception), `TIMEOUT` (`simulateDelayMs`), *invalid response* (`customScanHandler`), *signature aging/stale/unknown* (`signatureUpdatedAt`), dan override `healthStatusOverride`.
