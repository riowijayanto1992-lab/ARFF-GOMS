# ARFF CORE — CR-002 ROLLBACK PLAN
**Organisasi:** PT Angkasa Pura Indonesia — Bandara Internasional Soekarno-Hatta (`CGK / WIII`)  
**Status Git:** `NO_GIT_REPO` (menggunakan snapshot lokal pra-CR-002)  
**Lokasi Snapshot:** `docs/archive/pre-cr002-snapshot/` (13 file `.bak`)

---

## 1. Daftar File Snapshot Pra-CR-002
1. `config.ts.bak` → `server/config.ts`
2. `dataService.ts.bak` → `src/firebase/dataService.ts`
3. `DocumentManagementPage.tsx.bak` → `src/pages/DocumentManagementPage.tsx`
4. `documentService.ts.bak` → `server/services/documentService.ts`
5. `fileValidation.ts.bak` → `server/security/fileValidation.ts`
6. `knowledgeClient.ts.bak` → `src/api/knowledgeClient.ts`
7. `KnowledgePlatformPage.tsx.bak` → `src/pages/KnowledgePlatformPage.tsx`
8. `knowledgeTypes.ts.bak` → `shared/knowledgeTypes.ts`
9. `package.json.bak` → `package.json`
10. `regulatoryRoutes.ts.bak` → `server/routes/regulatoryRoutes.ts`
11. `regulatoryService.ts.bak` → `server/services/regulatoryService.ts`
12. `storage.rules.bak` → `storage.rules`
13. `SystemSettingsPage.tsx.bak` → `src/pages/SystemSettingsPage.tsx`

## 2. Prosedur Rollback CR-002B Saja (Kembali ke Baseline CR-002A)
1. Pulihkan `knowledgeTypes.ts`, `regulatoryService.ts`, `regulatoryRoutes.ts`, `knowledgeClient.ts`, `KnowledgePlatformPage.tsx` dari `.bak`.
2. Hapus file baru CR-002B: `shared/documentTaxonomy.ts`, `src/pages/knowledge/RegisterRegulatoryModal.tsx`, `tests/cr002b.taxonomy.test.ts`.
3. Hapus referensi `tests/cr002b.taxonomy.test.ts` dari script `"test"` di `package.json`.
4. Jalankan `npm run lint`, `npm run build`, dan `npm test` (target: `89/89 PASS`).

## 3. Prosedur Rollback Penuh CR-002A + CR-002B (Kembali ke Baseline CR-001)
1. Pulihkan seluruh 13 file dari `docs/archive/pre-cr002-snapshot/*.bak` ke jalur aslinya.
2. Hapus seluruh file baru CR-002A & CR-002B (`shared/storagePolicy.ts`, `shared/documentTaxonomy.ts`, `src/pages/knowledge/RegisterRegulatoryModal.tsx`, `tests/cr002a.alignment.test.ts`, `tests/cr002b.taxonomy.test.ts`).
3. Jalankan `npm run lint`, `npm run build`, dan `npm test` (target: `84/84 PASS`).

## 4. Keamanan Data Saat Rollback
- Tidak ada migrasi skema destruktif maupun penghapusan data lama pada CR-002A/CR-002B.
- Jika terdapat dokumen baru yang sudah menyimpan field opsional CR-002B di Firestore, dokumen tersebut tetap aman terbaca saat rollback karena field bersifat tambahan opsional.
- Tidak ada perubahan `storage.rules` maupun `firestore.rules` yang dipublikasikan ke produksi, sehingga tidak diperlukan rollback aturan cloud.
