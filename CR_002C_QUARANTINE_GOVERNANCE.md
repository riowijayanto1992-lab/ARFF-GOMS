# CR_002C_QUARANTINE_GOVERNANCE.md
## Tata Kelola Karantina Dokumen (Fail-Closed)

### 1. Pesan Resmi Karantina (UI)
> *"Dokumen berada dalam karantina dan belum dapat digunakan sebagai sumber pengetahuan sampai pemeriksaan keamanan serta proses validasi selesai."*

### 2. Kebijakan Karantina Otomatis
- **Stage 1 Upload (`POST /api/documents`)**: Disimpan sebagai `status: 'quarantined'`, `fileSecurityStatus: 'QUARANTINED'`, `scanRecord: null`, dengan `sha256Checksum` dihitung saat unggah. Audit mencatat `document.upload` + `document.quarantine_assign`.
- **Stage 1 Revisi (`POST /api/documents/:id/versions`)**: Versi baru & induk direset ke `quarantined` / `QUARANTINED` (`scanRecord: null`).
- **Stage 2 Regulasi & SOP**: Registrasi, tambah versi, dan revisi baru selalu mengatur `fileSecurityStatus: 'QUARANTINED'`, `scanRecord: null`, dan mencabut kelayakan `publishedToKb` sampai dipindai ulang.
- **Unduh & Pratinjau Diblokir**: `getFileForDownload()` & `getVersionForDownload()` menolak dengan `403 DOCUMENT_QUARANTINED` (dan audit `document.quarantine_blocked`) jika bukan `CLEAN` atau `scanRecord` tidak cocok. Tombol unduh/pratinjau disembunyikan di antarmuka untuk dokumen non-`CLEAN`.
- **Verifikasi Integritas SHA-256**: Sebelum unduh, pemindaian, pemrosesan, maupun perbandingan, checksum dihitung ulang. Ketidakcocokan memicu `409 CHECKSUM_MISMATCH`, isolasi kembali ke `QUARANTINED`, dan audit `document.checksum_mismatch`.
- **Permintaan Hapus & Penolakan**: `requestDeletion()` merekam `previousStatus`; bila ditolak, dokumen `quarantined` dikembalikan ke `quarantined` (tidak pernah dinaikkan menjadi `active`).
- **Bypass Produksi Diblokir (`IND-04`)**: `allowQuarantineBypassForVerifiedText` diabaikan tanpa syarat pada `NODE_ENV === 'production'`, dan selalu ditolak pada status `INFECTED` atau `BLOCKED`.
- **Draf Lokal `storage.rules` (Belum Dipublikasikan)**: Menambahkan guard `isCleanVerifiedDocument(documentId)` dan prefix `/airports/CGK/quarantine/**` yang tidak dapat dibaca klien. **Status cloud: `BLOCKED — MANUAL CONSOLE ACTIVATION REQUIRED`.**
