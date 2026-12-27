# ARFF CORE — `CR-002D` Increment 1–2 Rollback Plan

**Snapshot Lokasi:** `docs/archive/pre-cr-002d-inc1-2-snapshot/`  
**Manifest:** `docs/archive/pre-cr-002d-inc1-2-snapshot/MANIFEST.json` (4 file `.bak` dengan checksum SHA-256, bebas secret & data pengguna).

---

## 1. Berkas yang Dikembalikan Saat Rollback
- `shared/documentLifecycle.ts` ← `shared__documentLifecycle.ts.bak`
- `server/services/malwareScanner.ts` ← `server__services__malwareScanner.ts.bak`
- `server/services/documentService.ts` ← `server__services__documentService.ts.bak`
- `package.json` ← `package.json.bak`

## 2. Berkas Baru yang Dihapus Saat Rollback
- `shared/scannerContract.ts`
- `server/services/syntheticMalwareScanner.ts`
- `tests/cr002d.malwareFoundation.test.ts`

## 3. Langkah Verifikasi Pasca-Rollback
1. Pulihkan 4 file `.bak` di atas dan verifikasi checksum SHA-256 sesuai `MANIFEST.json`.
2. Hapus 3 file kode/uji baru di atas.
3. Jalankan `tsc --noEmit`, `vite build`, dan `NODE_ENV=test npm test` (target kembali `176/176 PASS`).
4. Tidak diperlukan rollback database atau storage karena **tidak ada** mutasi live yang dilakukan pada Increment 1–2.
