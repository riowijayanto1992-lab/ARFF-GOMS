# CR_002C_BACKWARD_COMPATIBILITY.md
## Strategi Kompatibilitas Mundur (Dokumen Legacy Stage 1 & Stage 2)

Seluruh perubahan CR-002C bersifat **aditif dan opsional** pada struktur data eksisting tanpa migrasi destruktif maupun penghapusan data lama.

### 1. Pemetaan Otomatis Dokumen Legacy (Tidak Pernah Mengasumsikan `CLEAN`)
| Jenis Dokumen Legacy | Resolver | Perilaku Aman |
| --- | --- | --- |
| Stage 1 tanpa `fileSecurityStatus` | `resolveStage1FiveDimensions()` | `fileSecurityStatus = 'QUARANTINED'`, `processingStatus = 'NOT_STARTED'`, `approvalStatus = 'DRAFT'`, `validityStatus = 'NOT_VERIFIED'` (atau `'ARCHIVED'` bila `status === 'archived'`), `publicationStatus = 'NOT_PUBLISHED'`. Unduh/pratinjau diblokir hingga dipindai. |
| Stage 2 Regulasi tanpa field 5D | `resolveRegulatoryFiveDimensions()` | `fileSecurityStatus` hanya `CLEAN` jika `malwareScanStatus === 'CLEAN'`, selain itu `QUARANTINED` (atau `INFECTED`). `publicationStatus` hanya `PUBLISHED` bila `status === 'PUBLISHED'` **dan** `fileSecurityStatus === 'CLEAN'`. |
| Stage 2 SOP tanpa field 5D | `resolveSopFiveDimensions()` | `fileSecurityStatus` default `QUARANTINED`; `approvalStatus` & `validityStatus` dipetakan akurat dari status eksisting. |

### 2. Kompatibilitas Path Penyimpanan Legacy
- Jalur legacy 5 segmen (`airports/CGK/documents/{module}/{file}`) tetap didukung pada lapisan server tanpa migrasi massal — diverifikasi oleh `CR002A-04` (diblokir `403 DOCUMENT_QUARANTINED` saat belum dipindai, lalu dapat diunduh `200` setelah dipindai `CLEAN` oleh test scanner terisolasi).
- Seluruh dokumen lama tetap utuh di memori/Firestore dan tidak diubah secara paksa di luar siklus pemindaian resmi.
