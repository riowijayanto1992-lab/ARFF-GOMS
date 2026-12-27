# ARFF CORE — CR-002B BACKWARD COMPATIBILITY
**Organisasi:** PT Angkasa Pura Indonesia — Bandara Internasional Soekarno-Hatta (`CGK / WIII`)  
**Status:** Verified via Automated Tests (`CR002A-04`, `CR002B-01`, `CR002B-04`, `CR002B-05`, `CR002B-06`)

---

## 1. Kompatibilitas Dokumen & Path Lama (CR-002A)
- **Path 5 segmen historis** (`airports/{AIRPORT}/documents/{module}/{file}`) tetap dapat diunduh (`CR002A-04`, HTTP `200`).
- Unggahan baru dan revisi versi menggunakan pola kanonik 6 segmen dengan `moduleCode` UPPERCASE.
- Tidak ada migrasi paksa maupun penghapusan data lama.

## 2. Kompatibilitas Kategori & Metadata Lama (CR-002B)
- Seluruh 12 nilai enum `RegulatoryCategory` eksisting tetap dipertahankan di tipe, filter, dan validasi.
- Fungsi `getEffectiveDocumentGroup(documentGroup, regulatoryCategory)` secara otomatis menurunkan kelompok efektif bagi dokumen lama yang belum memiliki `documentGroup`.
- Dokumen lama tanpa 11 bidang metadata baru tetap dapat dibaca, difilter, dibuatkan versi baru, dan dipertahankan riwayat versinya (`CR002B-04`, `CR002B-06`).

## 3. Kebijakan Aman Kerahasiaan (No Auto-Public & No Access Widening)
- Dokumen lama tanpa `confidentialityLevel` **TIDAK PERNAH** otomatis diberi label `L1_PUBLIC`; label tampilan tetap **`Belum Diklasifikasikan`** dan dapat dicari melalui filter `confidentiality=UNCLASSIFIED`.
- Pengaman defensif `isDocRestricted(doc)` di `regulatoryService.ts` menerapkan `Boolean(doc.isRestricted) || isConfidentialRestricted(doc.confidentialityLevel)` pada `list`, `getById` (serta penyaringan relasi counterpart), `createVersion`, `transition`, dan `addRelationship`.
- Peran tanpa izin `documents.update` (contoh: `operational_officer`) ditolak `HTTP 403` saat mencoba mendaftarkan atau membaca dokumen `L3_RESTRICTED` / `L4_CONFIDENTIAL` (`CR002B-05`).
- Tidak ada pelebaran hak akses atau perubahan matriks RBAC 10×18.
