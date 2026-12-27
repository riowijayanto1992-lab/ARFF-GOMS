# ARFF CORE — CR-002B IMPLEMENTATION REPORT
**Organisasi:** PT Angkasa Pura Indonesia — Bandara Internasional Soekarno-Hatta (`CGK / WIII`)  
**Change Request:** CR-002B (Document Taxonomy, Optional Metadata Extension, 8-Section Registration & Enhanced Library Filters)  
**Lingkungan Eksekusi:** Non-Production  
**Status:** COMPLETED — AUTOMATED VERIFICATION PASSED  
**Production Deployment:** NOT AUTHORIZED  

---

## 1. Ringkasan Eksekusi
CR-002B mengimplementasikan taksonomi dokumen resmi 7 kelompok beserta subkategori, 11 bidang metadata opsional yang kompatibel mundur (backward-compatible), draf 4 tingkat kerahasiaan (`L1`–`L4`), modal registrasi regulasi 8 bagian yang terstruktur, serta perluasan filter Pustaka Regulasi tanpa mengubah RBAC/Auth, tanpa menghapus atau memigrasikan dokumen lama, dan tanpa menambahkan dependency baru.

## 2. Perubahan Utama
1. **Taksonomi & Draf Kerahasiaan `/shared/documentTaxonomy.ts` (Baru):**
   - 7 kelompok resmi: `INT`, `NAT`, `COR`, `APT`, `OPS`, `TEC`, `TRN` dengan seluruh subkategori resmi sesuai Keputusan PO #6.
   - `LEGACY_CATEGORY_TO_GROUP` memetakan seluruh 12 nilai `RegulatoryCategory` lama ke kelompok dan subkategori bawaan.
   - Draf kerahasiaan `L1_PUBLIC`, `L2_INTERNAL`, `L3_RESTRICTED`, `L4_CONFIDENTIAL` dengan catatan wajib `DRAFT — PENDING CORPORATE POLICY VALIDATION`.
   - Dokumen lama tanpa `confidentialityLevel` tetap bernilai `null`/`undefined` dengan label **`Belum Diklasifikasikan`** (TIDAK PERNAH otomatis menjadi `PUBLIC`).
2. **Ekstensi Tipe `/shared/knowledgeTypes.ts`:**
   - Menambahkan 11 bidang opsional pada `RegulatoryDocument`: `documentGroup`, `subCategory`, `jurisdiction`, `enactmentDate`, `revisionNumber`, `amendmentNumber`, `confidentialityLevel`, `documentOwner`, `accountableUnit`, `parentRegulationRef`, `pageCount`.
3. **Backend & Pengamanan Akses (`/server/services/regulatoryService.ts`, `/server/routes/regulatoryRoutes.ts`):**
   - Validasi Zod untuk seluruh 11 bidang metadata opsional dan parameter query filter baru.
   - Penolakan `400 INVALID_SUBCATEGORY` bila `subCategory` tidak cocok dengan `documentGroup`.
   - Helper terpusat `isDocRestricted(doc)` yang menggabungkan `Boolean(doc.isRestricted) || isConfidentialRestricted(doc.confidentialityLevel)` diterapkan pada `list`, `getById` (termasuk penyaringan relasi counterpart), `createVersion`, `transition`, `addRelationship`, dan `register`.
   - `afterSnapshot` audit registrasi kini mencatat `documentGroup`, `subCategory`, dan `confidentialityLevel`.
4. **Klien API (`/src/api/knowledgeClient.ts`):**
   - Memperluas tipe filter `regulatory.list` (`group`, `subCategory`, `issuingAuthority`, `year`, `status`, `version`, `confidentiality`, `language`) dan payload `regulatory.register`.
5. **Antarmuka Registrasi 8 Bagian (`/src/pages/knowledge/RegisterRegulatoryModal.tsx`, Baru):**
   - 8 bagian collapsible dengan indikator wajib/opsional, Bahasa Indonesia formal, warna Midnight Navy `#0B1F3A` + Turquoise `#008B8B` + kartu putih bersih:
     1. Identitas Dokumen
     2. Klasifikasi Dokumen (dropdown terhubung Group → Subkategori ↔ Kategori Eksisting)
     3. Informasi Penerbitan
     4. Versi dan Keberlakuan
     5. Kerahasiaan dan Kepemilikan (menampilkan disclaimer draf kebijakan; L3/L4 mengunci `isRestricted = true`)
     6. Hubungan Dokumen
     7. Lampiran Dokumen (jujur menyatakan unggahan biner menunggu aktivasi Storage & CR-002D scanner)
     8. Ringkasan dan Konfirmasi
6. **Pustaka Regulasi (`/src/pages/KnowledgePlatformPage.tsx`):**
   - Mengganti modal registrasi inline dengan `RegisterRegulatoryModal`.
   - Memperluas filter bar: pencarian teks, Kelompok (7 grup), Subkategori (terhubung ke grup terpilih), Kategori Eksisting, Instansi Penerbit, Tahun, Status Keberlakuan, Versi, Kerahasiaan (termasuk opsi `Belum Diklasifikasikan`), Bahasa, dan tombol Reset Filter.
   - Menampilkan kolom Kelompok/Subkategori + Kategori dan badge Kerahasiaan (`Belum Diklasifikasikan` untuk dokumen lama).
7. **Pengujian Otomatis (`/tests/cr002b.taxonomy.test.ts`, Baru):**
   - 7 pengujian menyeluruh (`CR002B-01` s.d. `CR002B-07`).

## 3. Hasil Verifikasi Akhir
- `vite build`: **PASS**
- `tsc --noEmit`: **PASS (0 error)**
- `npm test`: **96/96 PASS, 0 fail, 0 skipped** (`84` baseline + `5` CR-002A + `7` CR-002B)

## 4. Catatan Penting
- Uji visual dan interaksi **Live Browser Test** masih berstatus **`NOT TESTED / PENDING MANUAL VERIFICATION`**.
- Matriks **RBAC 10×18** tetap berstatus **`PENDING PROJECT OWNER REVIEW`** (tidak diubah pada CR-002B).
- Eksekusi **BERHENTI** setelah CR-002B; `CR-002C` s.d. `CR-002F` belum dimulai.
