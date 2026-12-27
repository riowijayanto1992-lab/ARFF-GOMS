# CR_002C_KNOWLEDGE_ELIGIBILITY_POLICY.md
## Kebijakan Kelayakan Sumber Pengetahuan Terpusat

Diimplementasikan terpusat pada `server/services/knowledgeEligibility.ts` (`evaluateKnowledgeSourceEligibility()`) dan ditegakkan lintas `KnowledgeService` serta `ComparisonService`.

### 1. Syarat Wajib (`AND` — Seluruhnya Harus Terpenuhi)
1. **Airport Scope**: `principal.airportScope` mencakup `airportCode` dokumen (`CGK`).
2. **Confidentiality / Restricted**: `isRestricted` atau `isConfidentialRestricted(confidentialityLevel)` (`L3_RESTRICTED` / `L4_CONFIDENTIAL`) hanya dapat diakses pengguna dengan izin `documents.update`.
3. **File Security**: `fileSecurityStatus === 'CLEAN'` **dan** `validateMalwareScanRecordForVersion()` valid untuk `documentId`, `versionId`, dan `sha256Checksum` saat ini.
4. **Checksum Integrity**: Hash `SHA-256` konten versi cocok dengan `storedChecksum`.
5. **Document Processing**: `processingStatus === 'PROCESSED'` dan skor kualitas ekstraksi >= `0.5` (bila tersedia).
6. **Approval**: `approvalStatus === 'APPROVED'`.
7. **Publication**: `publicationStatus === 'PUBLISHED'` (kecuali akses historis eksplisit `includeHistorical: true`).
8. **Validity / Historical Context**: Dokumen `SUPERSEDED`, `REVOKED`, `EXPIRED`, atau `ARCHIVED` dikecualikan secara default dari pencarian dan asisten; dapat diakses hanya bila `includeHistorical: true` dengan pengungkapan status historis eksplisit.

### 2. Cakupan Penegakan
- **Pustaka Regulasi & SOP**: Status 5 dimensi ditampilkan terpisah; publikasi menolak non-`CLEAN`.
- **Pemrosesan (`processDocument`)**: Diblokir untuk `QUARANTINED`, `INFECTED`, `SCAN_FAILED`, `BLOCKED`, dan `CHECKSUM_MISMATCH`.
- **Pencarian Cerdas (`search`)**: Memanggil `isChunkEligible()` secara dinamis terhadap status dokumen & versi terkini.
- **Sitasi (`getCitation`)**: Memverifikasi ulang kelayakan; menolak `403 KNOWLEDGE_SOURCE_INELIGIBLE` + audit `knowledge.eligibility_rejected` bila sumber telah dikarantina/ditarik.
- **Asisten Pengetahuan (`query`)**: Hanya mengutip hasil dari pencarian yang telah melewati gerbang kelayakan.
- **Perbandingan Regulasi (`ComparisonService.compare`)**: Memblokir dokumen non-`CLEAN` (`403`) dan ketidakcocokan checksum (`409`).
- **Statistik Dasbor (`getDashboardStats`)**: `publishedChunksCount` hanya menghitung chunk yang benar-benar layak diakses pengguna.
