# CR_002C_CHANGE_LOG.md
## Catatan Perubahan CR-002C

### Berkas Baru
- `shared/documentLifecycle.ts` — model 5 dimensi, tabel transisi, validasi `MalwareScanRecord`, resolver legacy, label Bahasa Indonesia.
- `server/services/malwareScanner.ts` — kontrak `MalwareScannerProvider`, `UnconfiguredMalwareScanner`, guard produksi, `executeFailClosedScan()`.
- `server/services/knowledgeEligibility.ts` — `sha256Hex()` dan `evaluateKnowledgeSourceEligibility()`.
- `tests/helpers/testMalwareScanner.ts` — scanner khusus pengujian (`isTestOnly: true`).
- `tests/cr002c.lifecycle.test.ts` — 28 pengujian `LFC-001` – `LFC-028`.

### Berkas Dimodifikasi
- `shared/types.ts` — tambah `'quarantined'`, 10+ aksi audit CR-002C, field `previousStatus`, `sha256Checksum`, 5 dimensi, `scanRecord`.
- `shared/knowledgeTypes.ts` — field 5 dimensi & `scanRecord` opsional pada Regulasi, SOP, dan versi.
- `server/services/documentService.ts`, `server/services/regulatoryService.ts`, `server/services/sopService.ts` — fail-closed quarantine, checksum, `scanVersion()`, concurrency lock, guard `PUBLISHED`.
- `server/services/knowledgeService.ts`, `server/services/comparisonService.ts` — gerbang kelayakan terpusat, `isConfidentialRestricted`, persistensi `processingStatus` versi, perbaikan literal `malwareScanStatus: 'FAILED'`.
- `server/app.ts`, `server/routes/documentRoutes.ts`, `server/routes/regulatoryRoutes.ts`, `server/routes/sopRoutes.ts` — injeksi scanner + route `POST /:id/scan` (`documents.update`).
- `storage.rules` — draf lokal diperketat (`isCleanVerifiedDocument`, prefix `/quarantine/` — **NOT PUBLISHED**).
- `src/components/StatusText.tsx`, `src/pages/DocumentManagementPage.tsx`, `src/pages/KnowledgePlatformPage.tsx` — tampilan 5 dimensi, banner karantina resmi, blokir aksi unduh/pratinjau non-`CLEAN`, hitungan nyata Processing Monitor, riwayat audit terfilter `audit.read` (`pageSize: 30`).
- `tests/stage1.acceptance.test.ts`, `tests/stage2.acceptance.test.ts`, `tests/cr002a.alignment.test.ts`, `tests/remediation.security.test.ts`, `package.json` — penyesuaian fixture dengan `TestOnlyMalwareScanner` & registrasi suite CR-002C.
