# CR-AUTH-002C — Rollback Plan

**Snapshot Cadangan:** `docs/archive/pre-cr-auth-002c-snapshot/`  
**Manifest:** `docs/archive/pre-cr-auth-002c-snapshot/MANIFEST.json` (berisi checksum SHA-256; tanpa secret atau data operasional).

## 1. Berkas yang Dipulihkan dari Cadangan `.bak`
1. `docs/archive/pre-cr-auth-002c-snapshot/server__store__stage2FirestoreSync.ts.bak` → `server/store/stage2FirestoreSync.ts`
2. `docs/archive/pre-cr-auth-002c-snapshot/src__context__AuthContext.tsx.bak` → `src/context/AuthContext.tsx`
3. `docs/archive/pre-cr-auth-002c-snapshot/package.json.bak` → `package.json`

## 2. Berkas Baru yang Dihapus Saat Rollback
1. `shared/authErrors.ts`
2. `tests/crAuth002c.hardening.test.ts`

## 3. Verifikasi Pasca Rollback
1. Jalankan pemeriksaan SHA-256 sesuai `MANIFEST.json`.
2. Jalankan `npx tsc --noEmit` (`0 error`), `npm run build` (`PASS`), dan `NODE_ENV=test npm test -- --test-reporter=spec` (`161/161 PASS`).
3. Tidak ada rollback database yang diperlukan karena **`CR-AUTH-002C` tidak melakukan mutasi terhadap Cloud Firestore aktif**.
