# CR_002C_STATE_TRANSITION_MATRIX.md
## Matriks Transisi Status Terkontrol

Didefinisikan secara tegas dalam `shared/documentLifecycle.ts` dan diverifikasi di server-side (`regulatoryService.ts`, `sopService.ts`, `documentService.ts`).

### 1. Dimensi A — `FileSecurityStatus`
| Dari | Tujuan yang Diizinkan |
| --- | --- |
| `UPLOADED` | `VALIDATING`, `QUARANTINED`, `BLOCKED` |
| `VALIDATING` | `QUARANTINED`, `PENDING_SCAN`, `BLOCKED` |
| `QUARANTINED` | `PENDING_SCAN`, `SCANNING`, `BLOCKED` |
| `PENDING_SCAN` | `SCANNING`, `QUARANTINED`, `SCAN_FAILED`, `BLOCKED` |
| `SCANNING` | `CLEAN`, `INFECTED`, `SCAN_FAILED`, `QUARANTINED`, `BLOCKED` |
| `CLEAN` | `QUARANTINED`, `BLOCKED` *(hanya turun/isolasi jika integritas dilanggar)* |
| `INFECTED` | `BLOCKED`, `QUARANTINED` |
| `SCAN_FAILED` | `PENDING_SCAN`, `QUARANTINED`, `BLOCKED` |
| `BLOCKED` | *(terminal — tidak ada transisi keluar)* |

### 2. Dimensi B — `DocumentProcessingStatus`
`NOT_STARTED → QUEUED/EXTRACTING/PROCESSING_FAILED` · `QUEUED → EXTRACTING/PROCESSING_FAILED` · `EXTRACTING → OCR_REQUIRED/PARSING/PROCESSING_FAILED` · `OCR_REQUIRED → EXTRACTING/PROCESSING_FAILED` · `PARSING → QUALITY_REVIEW/PROCESSED/PROCESSING_FAILED` · `QUALITY_REVIEW → PROCESSED/PROCESSING_FAILED` · `PROCESSED → QUEUED` · `PROCESSING_FAILED → QUEUED/EXTRACTING`.

### 3. Dimensi C — `DocumentApprovalStatus`
`DRAFT → SUBMITTED` · `SUBMITTED → UNDER_REVIEW/RETURNED_FOR_REVISION/REJECTED` · `UNDER_REVIEW → APPROVED/RETURNED_FOR_REVISION/REJECTED` · `RETURNED_FOR_REVISION → SUBMITTED/DRAFT` · `APPROVED → DRAFT` *(reset saat revisi baru)* · `REJECTED → DRAFT`.

### 4. Dimensi D — `RegulatoryValidityStatus`
`NOT_VERIFIED → NOT_YET_EFFECTIVE/ACTIVE/ARCHIVED` · `NOT_YET_EFFECTIVE → ACTIVE/REVOKED/ARCHIVED` · `ACTIVE → SUPERSEDED/REVOKED/EXPIRED/ARCHIVED` · `SUPERSEDED/REVOKED/EXPIRED → ARCHIVED` · `ARCHIVED` *(terminal)*.

### 5. Dimensi E — `KnowledgePublicationStatus`
`NOT_PUBLISHED → PENDING_VALIDATION/READY_FOR_PUBLICATION/WITHDRAWN` · `PENDING_VALIDATION → READY_FOR_PUBLICATION/NOT_PUBLISHED/WITHDRAWN` · `READY_FOR_PUBLICATION → PUBLISHED/PENDING_VALIDATION/WITHDRAWN` · `PUBLISHED → SUSPENDED/WITHDRAWN` · `SUSPENDED → PUBLISHED/WITHDRAWN` · `WITHDRAWN` *(terminal)*.

### 6. Proteksi Transisi & Konkurensi
- Transisi ilegal ditolak (`409 INVALID_STATE_TRANSITION`) dan mencatat event audit `document.invalid_transition`.
- Operasi pemindaian dan transisi dilindungi concurrency lock per `documentId` (`409 CONCURRENT_MODIFICATION`).
- Publikasi ke `PUBLISHED` (Regulasi maupun SOP) wajib lulus verifikasi `fileSecurityStatus === 'CLEAN'` serta `validateMalwareScanRecordForVersion()` valid (`403 DOCUMENT_QUARANTINED` jika gagal).
