# CR_002C_ROLLBACK_PLAN.md
## Rencana Pemulihan Lokal CR-002C

Karena `.git` belum tersedia pada lingkungan container (`NO_GIT_REPO`), rollback menggunakan snapshot lokal di `docs/archive/pre-cr002c-snapshot/`.

### Langkah Rollback Cepat
1. Hentikan proses pengujian/server dev bila aktif.
2. Pulihkan `15` berkas cadangan `.bak` dari `docs/archive/pre-cr002c-snapshot/` ke lokasi aslinya (`types.ts`, `knowledgeTypes.ts`, `storagePolicy.ts`, `documentService.ts`, `regulatoryService.ts`, `sopService.ts`, `knowledgeService.ts`, `comparisonService.ts`, `documentRoutes.ts`, `regulatoryRoutes.ts`, `knowledgeRoutes.ts`, `storage.rules`, `DocumentManagementPage.tsx`, `KnowledgePlatformPage.tsx`, `package.json`).
3. Hapus berkas baru CR-002C bila kembali penuh ke baseline CR-002B (`shared/documentLifecycle.ts`, `server/services/malwareScanner.ts`, `server/services/knowledgeEligibility.ts`, `tests/helpers/testMalwareScanner.ts`, `tests/cr002c.lifecycle.test.ts`).
4. Pulihkan penyesuaian kecil pada `server/app.ts`, `server/routes/sopRoutes.ts`, `src/components/StatusText.tsx`, serta fixture tes baseline.
5. Jalankan `npm run build && npm run lint && npm test -- --test-reporter=spec` untuk memastikan kembali ke baseline **96 / 96 PASS**.

### Catatan Keamanan
- Karena `storage.rules` dan `firestore.rules` **tidak dipublikasikan** pada CR-002C, tidak diperlukan rollback pada Firebase Console.
- Tidak ada migrasi skema destruktif sehingga data yang sudah ada tidak terpengaruh.
