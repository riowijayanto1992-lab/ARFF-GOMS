# CR_002C_DOCUMENT_LIFECYCLE_DESIGN.md
## Desain Model Status Lima Dimensi — ARFF CORE

Implementasi terpusat pada `shared/documentLifecycle.ts` (kompatibel mundur dengan `DocumentStatus` Stage 1 serta enum Regulasi & SOP Stage 2).

### 1. Lima Dimensi Status Independen
| Dimensi | Tipe | Nilai Status |
| --- | --- | --- |
| **A. File Security** | `FileSecurityStatus` | `UPLOADED`, `VALIDATING`, `QUARANTINED`, `PENDING_SCAN`, `SCANNING`, `CLEAN`, `INFECTED`, `SCAN_FAILED`, `BLOCKED` |
| **B. Document Processing** | `DocumentProcessingStatus` | `NOT_STARTED`, `QUEUED`, `EXTRACTING`, `OCR_REQUIRED`, `PARSING`, `QUALITY_REVIEW`, `PROCESSED`, `PROCESSING_FAILED` |
| **C. Document Approval** | `DocumentApprovalStatus` | `DRAFT`, `SUBMITTED`, `UNDER_REVIEW`, `RETURNED_FOR_REVISION`, `APPROVED`, `REJECTED` |
| **D. Regulatory Validity** | `RegulatoryValidityStatus` | `NOT_VERIFIED`, `NOT_YET_EFFECTIVE`, `ACTIVE`, `SUPERSEDED`, `REVOKED`, `EXPIRED`, `ARCHIVED` |
| **E. Knowledge Publication** | `KnowledgePublicationStatus` | `NOT_PUBLISHED`, `PENDING_VALIDATION`, `READY_FOR_PUBLICATION`, `PUBLISHED`, `SUSPENDED`, `WITHDRAWN` |

### 2. Prinsip Desain
- **Fail-Closed Default**: Setiap unggahan baru, registrasi regulasi, pembuatan SOP, maupun unggahan versi/revisi baru **wajib** mulai pada `fileSecurityStatus: 'QUARANTINED'`, `processingStatus: 'NOT_STARTED'`, `approvalStatus: 'DRAFT'`, `validityStatus: 'NOT_VERIFIED'`, `publicationStatus: 'NOT_PUBLISHED'`, dan `scanRecord: null`.
- **Anti-Pewarisan**: Versi baru tidak pernah mewarisi status `CLEAN`, `PROCESSED`, `APPROVED`, ataupun `PUBLISHED` dari versi sebelumnya.
- **Pemisahan Tanggung Jawab**: Status persetujuan (`APPROVED`) tidak pernah menggantikan status keamanan (`CLEAN`), begitu pula sebaliknya.
- **Keterlacakan Versi**: Setiap `MalwareScanRecord` terikat ketat pada `documentId`, `versionId`, dan `sha256Checksum`.
