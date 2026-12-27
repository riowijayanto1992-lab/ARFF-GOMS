# ARFF CORE — `CR-002E` Security Gate Contract

**Sumber Implementasi:** `validateExtractionSecurityContext()` (`shared/extractionContract.ts`).  
**Perilaku Default:** **`DENY`** (*fail-closed*).

## Daftar Validasi Murni (Wajib `AND`)
1. `securityContext` hadir (jika `null`/`undefined` → `SECURITY_CONTEXT_MISSING`).
2. `airportCode` berada dalam `allowedAirportScope` (`CGK`).
3. `hasRequiredPermission === true`.
4. `auditPersistenceReady === true`.
5. `clearanceValid === true` & `documentSecurityStatus === 'CLEAN'`.
6. `scannerVerdict === 'CLEAN'` & `scannerProviderId` termasuk `authorizedScannerIds`.
7. `scannerProvenance === 'REAL_SCANNER'` (jika `SYNTHETIC_TEST` + `isActualDocument === true` atau tanpa opt-in isolasi → **`SYNTHETIC_CLEARANCE_FORBIDDEN_FOR_ACTUAL_DOCUMENT`**).
8. `sourceFileSha256 === expectedFileSha256` (format 64-hex valid).
9. `sourceObjectGeneration === expectedObjectGeneration` (bila tersedia).
10. `documentId` & `versionId` hadir.
11. `evaluateSignatureFreshness()` lulus kebijakan `12h` warning / `24h` stale / unknown ditolak.

**Belum dihubungkan ke pemrosesan dokumen live** pada Increment 1.
