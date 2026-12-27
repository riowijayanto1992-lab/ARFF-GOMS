# ARFF CORE — `CR-002E` Increment 1 Rollback Plan

**Snapshot Lokasi:** `docs/archive/pre-cr-002e-inc1-snapshot/` (`package.json.bak` + `MANIFEST.json` SHA-256).

## Langkah Rollback
1. Salin `docs/archive/pre-cr-002e-inc1-snapshot/package.json.bak` kembali ke `package.json` dan verifikasi checksum SHA-256.
2. Hapus file baru:
   - `shared/extractionContract.ts`
   - `tests/cr002e.extractionContract.test.ts`
3. Jalankan `tsc --noEmit`, `vite build`, dan `NODE_ENV=test npm test -- --test-concurrency=1` (target kembali **`206/206 PASS`**).
4. Tidak ada rollback database/storage karena **nol mutasi live** dilakukan pada Increment 1.
