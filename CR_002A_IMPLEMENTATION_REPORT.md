# ARFF CORE — CR-002A IMPLEMENTATION REPORT
**Organisasi:** PT Angkasa Pura Indonesia — Bandara Internasional Soekarno-Hatta (`CGK / WIII`)  
**Change Request:** CR-002A (Storage Policy, Path Canonicalization & Format Capability Alignment)  
**Lingkungan Eksekusi:** Non-Production  
**Status:** COMPLETED — ACCEPTANCE GATE PASSED  
**Production Deployment:** NOT AUTHORIZED  

---

## 1. Ringkasan Eksekusi
CR-002A menyelaraskan kebijakan penyimpanan dokumen di sisi aplikasi, server, dan draf lokal `storage.rules` tanpa mempublikasikan aturan ke Firebase Console, tanpa membuat/memigrasikan bucket, tanpa mengaktifkan billing Blaze, dan tanpa menambahkan dependency baru.

## 2. Perubahan Utama
1. **Modul kebijakan tunggal `/shared/storagePolicy.ts` (Baru):**
   - `MAX_UPLOAD_FILE_MB = 50` dan `MAX_UPLOAD_FILE_BYTES = 50 * 1024 * 1024` (`52.428.800` bytes).
   - `STORAGE_PATH_CANONICAL_PATTERN = 'airports/{AIRPORT}/documents/{MODULE_UPPER}/{documentId}/{versionFileName}'`.
   - `STORAGE_RULES_STATUS = 'MANUAL_CONSOLE_ACTIVATION_REQUIRED'`.
   - `ALLOWED_MODULE_CODE_REGEX = /^[A-Z0-9_]{2,32}$/` dan helper `normalizeModuleCode()`.
   - `DOCUMENT_FORMAT_CAPABILITIES` — matriks kapabilitas 5 status (`recognized`, `uploadEnabled`, `processingSupported`, `publishable`, `aiSourceEligible`). Format `.pptx` dikenali (`recognized: true`), tetapi seluruh aktivasi unggah/pemrosesan/publikasi/AI tetap `false` hingga CR-002D & CR-002E.
2. **Penyelarasan Batas Ukuran Unggahan (`50 MB`):**
   - `/server/config.ts`: `DEFAULT_MAX_UPLOAD_BYTES = MAX_UPLOAD_FILE_BYTES`.
   - `/src/firebase/dataService.ts`: menggunakan `MAX_UPLOAD_FILE_BYTES` dan `MAX_UPLOAD_FILE_MB` dari `/shared/storagePolicy.ts`.
   - `/src/pages/DocumentManagementPage.tsx`: label batas ukuran diperbarui ke `maks. 50 MB`.
   - `/src/pages/SystemSettingsPage.tsx`: nilai default tampilan diperbarui ke `useState(50)`.
   - `/storage.rules` *(draf lokal saja, BELUM dipublikasikan)*: header `CR-002A Aligned — MANUAL CONSOLE ACTIVATION REQUIRED`, batas ukuran `request.resource.size <= 50 * 1024 * 1024`, MIME `.pptx` tetap dikecualikan.
3. **Kanonikalisasi `storagePath` (6 segmen UPPERCASE):**
   - `/server/security/fileValidation.ts`: `buildConfinedStoragePath` menghasilkan pola kanonik 6 segmen dengan `normalizeModuleCode` dan sanitasi traversal.
   - `/server/services/documentService.ts`: memakai pola kanonik untuk unggahan baru dan revisi versi; jalur historis 5 segmen tetap dapat dibaca/diunduh tanpa migrasi.
4. **Pengujian Otomatis:**
   - Ditambahkan `/tests/cr002a.alignment.test.ts` (5 pengujian: CR002A-01 s.d. CR002A-05).

## 3. Hasil Gerbang Penerimaan CR-002A
- `vite build`: **PASS**
- `tsc --noEmit`: **PASS (0 error)**
- `npm test`: **89/89 PASS, 0 fail** (`84` baseline + `5` CR-002A)

## 4. Batasan yang Dipatuhi
- Tidak ada publikasi `storage.rules` atau `firestore.rules`.
- Tidak ada pembuatan/migrasi bucket atau perubahan region (`asia-southeast2` tetap perencanaan).
- Tidak ada aktivasi billing, malware scanner, OCR, atau AI eksternal.
- Tidak ada penambahan dependency `package.json`.
- Snapshot rollback lokal tersimpan di `docs/archive/pre-cr002-snapshot/*.bak`.
