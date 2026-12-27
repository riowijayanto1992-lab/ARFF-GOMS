# CR-002E Increment 4A — Rollback Plan

## Snapshot Reference

Pre-Increment 4A snapshot stored in:
`docs/archive/pre-cr-002e-inc4a-snapshot/`
- `package.json.bak` (`sha256: f31c53d7f3f564a485bbcc64db7959936c72cc5eda9ae9e13a852e38a56afdeb`)
- `bun.lock.bak` (`sha256: 569707cb46ef15676a24ed38990ab8993e2e0fa9fa53830a07da726d923e0290`)
- `MANIFEST.json`

Because Increment 4A added **zero npm dependencies**, created **zero database migrations**, and made **zero live Firestore/Storage/Auth/IAM/Rules mutations**, rollback is fully local, deterministic, and lossless.

## Rollback Steps

1. Restore `package.json`:
   ```bash
   cp docs/archive/pre-cr-002e-inc4a-snapshot/package.json.bak package.json
   ```
   Verify `sha256sum package.json` equals `f31c53d7f3f564a485bbcc64db7959936c72cc5eda9ae9e13a852e38a56afdeb`.
2. Confirm `bun.lock` is already unchanged (`569707cb46ef15676a24ed38990ab8993e2e0fa9fa53830a07da726d923e0290`). No `bun install` needed.
3. Remove the 5 Increment 4A files:
   ```bash
   rm -f server/services/parserIsolationContracts.ts \
         server/services/parserOutputValidator.ts \
         server/services/parserIsolationWorker.ts \
         server/services/parserIsolationService.ts \
         tests/cr002e.parserIsolation.test.ts
   ```
4. Optionally archive or remove the 16 `CR_002E_INC4A_*.md` / `CR_002E_INC4_READINESS_UPDATE.md` documents.
5. Re-verify pre-Inc. 4A baseline:
   ```bash
   NODE_ENV=test npm test -- --test-concurrency=1
   npm run lint
   npm run build
   ```
   Expected result: **`302 / 302 PASS`**, `tsc --noEmit` 0 errors, `vite build` succeeded.

## Impact of Rollback

- Zero data loss (no Firestore/Storage mutations occurred).
- `AUTH-FREEZE V1.0`, `CR-002D`, `CR-002E` Inc. 1–3 baselines remain completely intact.
