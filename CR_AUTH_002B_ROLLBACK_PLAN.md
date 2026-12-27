# CR-AUTH-002B — Rollback Plan & Snapshot Manifest

- **Lokasi Snapshot:** `docs/archive/pre-cr-auth-002b-snapshot/`
- **Berkas Manifest:** `docs/archive/pre-cr-auth-002b-snapshot/MANIFEST.json`
- **Jumlah Berkas Dicadangkan:** **`14 / 14` berkas lengkap** (terverifikasi SHA-256)
- **Bebas Secret & Data Aktual:** `YA` (`excludesSecrets: true`, `excludesActualData: true`)
- **Catatan Snapshot Historis `CR-AUTH-001`:** Tidak mengklaim kelengkapan pemulihan historis `CR-AUTH-001` karena 9 file asli tidak ada dalam snapshot pra-`CR-AUTH-001`. Snapshot `CR-AUTH-002B` ini berdiri sendiri dan lengkap untuk seluruh berkas yang dimodifikasi/dihapus pada `CR-AUTH-002B`.

---

## 1. Berkas yang Dipulihkan dari Snapshot (13 Dimodifikasi + 1 Dihapus)

1. `server.ts` ← `server.ts.bak`
2. `package.json` ← `package.json.bak`
3. `shared/types.ts` ← `shared__types.ts.bak`
4. `server/app.ts` ← `server__app.ts.bak`
5. `server/firebase/admin.ts` ← `server__firebase__admin.ts.bak`
6. `server/security/password.ts` ← `server__security__password.ts.bak` *(file legacy yang dihapus — dipulihkan saat rollback)*
7. `server/store/memoryStore.ts` ← `server__store__memoryStore.ts.bak`
8. `server/store/stage2FirestoreSync.ts` ← `server__store__stage2FirestoreSync.ts.bak`
9. `server/services/authService.ts` ← `server__services__authService.ts.bak`
10. `server/services/userService.ts` ← `server__services__userService.ts.bak`
11. `server/services/configService.ts` ← `server__services__configService.ts.bak`
12. `server/services/documentService.ts` ← `server__services__documentService.ts.bak`
13. `server/services/exerciseService.ts` ← `server__services__exerciseService.ts.bak`
14. `server/routes/systemRoutes.ts` ← `server__routes__systemRoutes.ts.bak`

*(Hash SHA-256 setiap file tercatat persis di `docs/archive/pre-cr-auth-002b-snapshot/MANIFEST.json`.)*

---

## 2. File Baru yang Harus Dihapus Saat Rollback

1. `tests/crAuth002b.persistence.test.ts`
2. `CR_AUTH_002B_IMPLEMENTATION_REPORT.md`
3. `CR_AUTH_002B_PERSISTENCE_MATRIX.md`
4. `CR_AUTH_002B_TEST_REPORT.md`
5. `CR_AUTH_002B_ROLLBACK_PLAN.md`
6. `CR_AUTH_002B_COST_ASSESSMENT.md`

---

## 3. Prosedur Rollback Terkendali

1. Hentikan proses server non-produksi jika sedang berjalan.
2. Salin kembali seluruh 14 berkas dari `docs/archive/pre-cr-auth-002b-snapshot/*.bak` ke jalur aslinya sesuai `MANIFEST.json` dan verifikasi ulang checksum SHA-256.
3. Hapus ke-6 file baru pada Bagian 2.
4. Jalankan verifikasi baseline:
   - `NODE_ENV=test npm test` → harus kembali **`141 / 141 PASS`**.
   - `npx tsc --noEmit && npm run build` → harus **`PASS` (`0 error`)**.
5. Tidak ada perubahan cloud/database yang perlu dibatalkan karena `CR-AUTH-002B` tidak menyentuh Firebase Console, IAM, *billing*, maupun Rules.
