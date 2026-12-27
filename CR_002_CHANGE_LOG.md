# ARFF CORE — CR-002 CHANGE LOG
**Organisasi:** PT Angkasa Pura Indonesia — Bandara Internasional Soekarno-Hatta (`CGK / WIII`)  
**Cakupan:** CR-002A & CR-002B (Non-Production)  

---

## CR-002A — Storage Alignment
### File Baru
- `shared/storagePolicy.ts` — konstanta batas ukuran `50 MB`, pola path kanonik 6 segmen, status aturan manual, normalisasi `moduleCode`, dan matriks kapabilitas format 5 status (`.pptx` terkunci non-unggah).
- `tests/cr002a.alignment.test.ts` — 5 pengujian otomatis CR-002A.

### File Dimodifikasi
- `server/config.ts` — menyelaraskan `DEFAULT_MAX_UPLOAD_BYTES` ke `MAX_UPLOAD_FILE_BYTES`.
- `server/security/fileValidation.ts` — path kanonik 6 segmen UPPERCASE via `normalizeModuleCode`.
- `server/services/documentService.ts` — penggunaan `normalizeModuleCode` dan path kanonik untuk dokumen/versi baru.
- `src/firebase/dataService.ts` — menyelaraskan batas unggahan `50 MB` dan normalisasi `moduleCode`.
- `src/pages/DocumentManagementPage.tsx` — memperbarui label batas unggahan ke `maks. 50 MB`.
- `src/pages/SystemSettingsPage.tsx` — memperbarui default tampilan ke `50` MB.
- `storage.rules` *(draf lokal, belum dipublikasikan)* — menyelaraskan batas ukuran ke `50 * 1024 * 1024` bytes, menjaga `.pptx` tetap dikecualikan.
- `package.json` — mendaftarkan `tests/cr002a.alignment.test.ts`.

---

## CR-002B — Document Taxonomy & Metadata Extension
### File Baru
- `shared/documentTaxonomy.ts` — 7 kelompok resmi (`INT`, `NAT`, `COR`, `APT`, `OPS`, `TEC`, `TRN`), 41 subkategori, pemetaan 12 kategori lama, dan draf kerahasiaan `L1`–`L4`.
- `src/pages/knowledge/RegisterRegulatoryModal.tsx` — modal registrasi regulasi 8 bagian collapsible dalam Bahasa Indonesia formal.
- `tests/cr002b.taxonomy.test.ts` — 7 pengujian otomatis CR-002B.

### File Dimodifikasi
- `shared/knowledgeTypes.ts` — menambahkan 11 bidang metadata opsional pada `RegulatoryDocument`.
- `server/services/regulatoryService.ts` — filter baru, validasi grup/subkategori, helper `isDocRestricted(doc)` pada seluruh endpoint mutasi/baca, serta audit `afterSnapshot`.
- `server/routes/regulatoryRoutes.ts` — validasi Zod untuk 11 field opsional dan query parameter filter.
- `src/api/knowledgeClient.ts` — perluasan tipe filter `regulatory.list` dan body `regulatory.register`.
- `src/pages/KnowledgePlatformPage.tsx` — integrasi `RegisterRegulatoryModal`, filter bar diperluas (10 filter + reset), serta kolom kelompok/subkategori dan badge kerahasiaan (`Belum Diklasifikasikan` untuk data lama).
- `package.json` — mendaftarkan `tests/cr002b.taxonomy.test.ts`.

### Snapshot Backup Lokal
- `docs/archive/pre-cr002-snapshot/*.bak` (13 file snapshot pra-CR-002; repositori `.git` tidak tersedia pada container).
