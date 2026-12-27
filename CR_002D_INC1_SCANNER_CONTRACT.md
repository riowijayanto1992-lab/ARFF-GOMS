# ARFF CORE — `CR-002D` Increment 1: Scanner Contract

**Berkas Implementasi:** `shared/scannerContract.ts`, `shared/documentLifecycle.ts`, `server/services/malwareScanner.ts`  
**Status:** **`PASS`** (non-production, biaya tambahan `USD 0`, tanpa dependency baru)

---

## 1. Komponen Kontrak Netral-Vendor

| Komponen | Lokasi | Deskripsi |
| --- | --- | --- |
| `MalwareScannerAdapter` | `server/services/malwareScanner.ts` | Memperluas `MalwareScannerProvider` (kompatibel mundur `CR-002C`) dengan `provenance`, `capabilities`, `healthCheck()`, `scanFile()`, `getScannerStatus()`, `getScannerVersion()`, `getSignatureVersion()` |
| `ScannerCapabilities` | `shared/scannerContract.ts` | Deklarasi kemampuan (`supportsHealthCheck`, `supportsSignatureFreshness`, `supportsSecurityAttestation`, `supportsStreamScanning`, `supportsArchiveInspection`, `maxFileSizeBytes`, `supportedMimeTypes`) |
| `ScannerHealthStatus` | `shared/scannerContract.ts` | Status `READY` / `DEGRADED` / `UNAVAILABLE` / `STALE_SIGNATURE` / `TEST_ONLY` + `signatureFreshness`, `attestationVerified`, `sanitizedDetail` |
| `ScanRequest` | `shared/scannerContract.ts` | Terikat `documentId`, `versionId`, `sha256Checksum`, `mimeType`, `fileSize`, `buffer`, `auditCorrelationId`, `isActualDocument` |
| `ScanResult` | `shared/scannerContract.ts` | 17 bidang metadata keamanan terstruktur termasuk `provenance`, `signatureFreshness`, `sanitizedErrorCode`, `sanitizedThreatId`, tanpa isi file/kredensial |
| `ScannerVerdict` | `shared/scannerContract.ts` | `NOT_SCANNED`, `SCANNING`, `CLEAN`, `INFECTED`, `UNSCANNABLE`, `SCAN_FAILED`, `SCANNER_UNAVAILABLE`, `TIMEOUT`, `STALE_SIGNATURE`, `CHECKSUM_MISMATCH` |
| `ScannerConfiguration` | `shared/scannerContract.ts` | Konfigurasi kebijakan signature (`12h`/`24h`), retensi (`30d`/`365d`), `defaultTimeoutMs`, `requireSignatureFreshness`, `allowSyntheticInIsolatedTest` |
| `ScannerError` | `shared/scannerContract.ts` | Error tersanitasi (`code`, `sanitizedMessage`, `retryable`) tanpa kebocoran token/path/stack trace |
| `ScannerProviderRegistry` | `server/services/malwareScanner.ts` | Registrasi berbasis prioritas (`Option A > Option C > Option D`); menolak keras pendaftaran `isTestOnly` / `SYNTHETIC_TEST`; default runtime selalu `UnconfiguredMalwareScanner` |

## 2. Perluasan `MalwareScanOutcome` (`shared/documentLifecycle.ts`)
Menambahkan secara aditif (tanpa menghapus nilai `CR-002C`): `'UNSCANNABLE'`, `'STALE_SIGNATURE'`, `'CHECKSUM_MISMATCH'`.

## 3. Mapping Verdict → Status Kanonik `CR-002C` (`mapVerdictToCanonicalSecurityStatus`)
- `NOT_SCANNED`, `SCANNING`, `UNSCANNABLE`, `SCAN_FAILED`, `SCANNER_UNAVAILABLE`, `TIMEOUT`, `STALE_SIGNATURE`, `CHECKSUM_MISMATCH` → **`QUARANTINED`**
- `INFECTED` → **`BLOCKED`** *(security hold)*
- `CLEAN` → **`CLEAN`** *(hanya eligible untuk clearance setelah seluruh pengaman lulus; tidak otomatis `APPROVED` atau `PUBLISHED`)*

*(Catatan kompatibilitas: `executeFailClosedScan()` lama dipertahankan persis agar seluruh assertion baseline `CR-002C` `LFC-001..026` tetap lulus.)*
