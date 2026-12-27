# ARFF CORE — `CR-002D` Security Test Matrix (`MAL-001` – `MAL-030`)

**Berkas Uji:** `tests/cr002d.malwareFoundation.test.ts` (30 blok `test(...)` nyata, seluruhnya memakai data sintetis terisolasi tanpa malware nyata & tanpa menyentuh DB/Storage aktif).

| ID | Skenario | Status | Catatan Jujur |
| --- | --- | --- | --- |
| `MAL-001` | Valid scanner contract & default `UnconfiguredMalwareScanner` | **`PASS`** | Memvalidasi metadata, `healthCheck`, default `ScannerProviderRegistry`, TTL `12h`/`24h` |
| `MAL-002` | Synthetic clean fixture | **`PASS`** | Verdict `CLEAN`, `provenance: SYNTHETIC_TEST`, terikat `docId`/`versionId`/`sha256` |
| `MAL-003` | Synthetic infected fixture | **`PASS`** | Verdict `INFECTED` → canonical `BLOCKED`, `sanitizedThreatId` tercatat |
| `MAL-004` | Scanner unavailable | **`PASS`** | Tetap `QUARANTINED`, `SCANNER_UNAVAILABLE` |
| `MAL-005` | Scanner timeout | **`PASS`** | `TIMEOUT` → `QUARANTINED`, `SCANNER_TIMEOUT` |
| `MAL-006` | Scanner failure exception | **`PASS`** | `SCAN_FAILED` → `QUARANTINED`, error tersanitasi tanpa token/path |
| `MAL-007` | Invalid scanner response | **`PASS`** | Respons kosong ditolak → `SCAN_FAILED` (`QUARANTINED`) |
| `MAL-008` | Signature warning threshold (`>=12h, <24h`) | **`PASS`** | Usia `14h` → `WARNING`, `signatureWarning: true` |
| `MAL-009` | Signature stale threshold (`>=24h`) | **`PASS`** | Usia `25h` → `STALE_SIGNATURE` → `QUARANTINED` |
| `MAL-010` | Unknown / missing / invalid / future signature timestamp | **`PASS`** | Seluruhnya ditolak *fail-closed* → `STALE_SIGNATURE` (`QUARANTINED`) |
| `MAL-011` | `UNSCANNABLE` remains quarantined | **`PASS`** | `UNSCANNABLE` → `QUARANTINED`, `eligibleForClearance: false` |
| `MAL-012` | `INFECTED` remains blocked | **`PASS`** | `mapVerdictToCanonicalSecurityStatus('INFECTED') === 'BLOCKED'`, ditolak eligibility gate |
| `MAL-013` | SHA-256 mismatch rejection | **`PASS`** | `CHECKSUM_MISMATCH` → `QUARANTINED` |
| `MAL-014` | Document version mismatch rejection | **`PASS`** | `SCAN_BINDING_MISMATCH` → `QUARANTINED` |
| `MAL-015` | File replacement invalidates clearance | **`PASS`** | Diuji pada hook orkestrator **dan** `DocumentService.scanVersion` (blob diubah saat scan) |
| `MAL-016` | Duplicate scan request handling | **`PASS`** | Deterministik, tetap `QUARANTINED` |
| `MAL-017` | Concurrent scan request handling | **`PASS`** | Panggilan paralel kedua ditolak `409 CONCURRENT_MODIFICATION` |
| `MAL-018` | Unauthorized scan request rejection | **`PASS`** | HTTP `401` tanpa sesi & `403` untuk bandara luar cakupan *(uji token non-`documents.update` penuh tercakup di suite RBAC)* |
| `MAL-019` | Unauthorized quarantine release rejection | **`PASS`** | `updateMetadata` tidak dapat mengubah status `QUARANTINED` |
| `MAL-020` | Download before valid `CLEAN` rejection | **`PASS`** | `403 DOCUMENT_QUARANTINED` pada `getFileForDownload` |
| `MAL-021` | Preview before valid `CLEAN` rejection | **`PASS`** *(Partial)* | Endpoint `/preview` terpisah belum ada; menguji gerbang baca versi `getVersionForDownload` (`403 DOCUMENT_QUARANTINED`) |
| `MAL-022` | Extraction before valid `CLEAN` rejection | **`PASS`** | Ditolak `evaluateKnowledgeSourceEligibility` (`FILE_SECURITY_QUARANTINED`) |
| `MAL-023` | Knowledge indexing before valid `CLEAN` rejection | **`PASS`** | Ditolak untuk `SCAN_FAILED` |
| `MAL-024` | AI ingestion before valid `CLEAN` rejection | **`PASS`** | Ditolak `SCAN_RECORD_MISSING` ketika `scanRecord: null` |
| `MAL-025` | Synthetic scanner production rejection | **`PASS`** | Ditolak di `ScannerProviderRegistry` & `NODE_ENV=production` (`TEST_SCANNER_FORBIDDEN_IN_PRODUCTION`) |
| `MAL-026` | Synthetic result cannot clear actual document | **`PASS`** | `isActualDocument: true` ditolak `403 SYNTHETIC_CLEARANCE_FORBIDDEN` |
| `MAL-027` | Audit persistence failure handling | **`PASS`** | Gagal `persistAudit` membatalkan `CLEAN` → `QUARANTINED` (`AUDIT_PERSISTENCE_FAILED`) |
| `MAL-028` | Sanitized scanner error handling | **`PASS`** | Secret, path, dan whitespace disanitasi `ScannerError` / `sanitizeErrorCode` |
| `MAL-029` | Retention policy configuration validation | **`PASS`** | Baseline `30`/`365` valid; `45` hari infected & `180` hari audit ditolak |
| `MAL-030` | Legal hold prevents unauthorized deletion | **`PASS`** | `legalHold`, `securityInvestigationHold`, tanpa persetujuan, dan sebelum deadline seluruhnya ditolak |

**Catatan Keterbatasan Jujur (`DEFERRED` / `NOT TESTED` pada Increment 1–2):**
- Pemindaian malware nyata (termasuk *harmless antivirus test artifact*) → **`DEFERRED`** (Increment 3).
- Pemisahan fisik prefix `/airports/CGK/quarantine/` & *distributed lock* multi-instance → **`DEFERRED`** (Increment 4).
- Pengujian akses Storage Cloud dengan `storage.rules` terpublikasi → **`BLOCKED`** (publikasi manual belum dilakukan).
