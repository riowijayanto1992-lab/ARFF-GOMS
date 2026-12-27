# CR-002E Increment 4 — Rollback Plan

## Snapshot Location

`docs/archive/pre-cr-002e-inc4-snapshot/`
- `package.json.bak` (`cc9b891bc88c217fb76f1d2c3ce434785133216213c0966413402e671bc7ccf4`)
- `bun.lock.bak` (`569707cb46ef15676a24ed38990ab8993e2e0fa9fa53830a07da726d923e0290`)
- `parserIsolationService.ts.bak` (`dccedf357e2abd278913960ce42099de08ac4ccc4708743371bdb3d3f0eac168`)
- `parserIsolationWorker.ts.bak` (`a1c93ad6e2fa3239a46f5a766edf9b1652637367d702ae631ebec50362f71327`)
- `cr002e.parserIsolation.test.ts.bak` (`6ebf816bf731409acaf82b3fc675a03dc3894d8086412165b20c7ced211906c3`)
- `ARFF_CORE_NEXT_DEVELOPMENT_ROADMAP.md.bak` (`705cf5a078576b5e7f2b84f357acc00bb439045ffd506c9966e03ea8e048951d`)
- `MANIFEST.json`

## Deterministic Rollback Steps

1. Restore modified files from snapshot:
   ```bash
   cp docs/archive/pre-cr-002e-inc4-snapshot/package.json.bak package.json
   cp docs/archive/pre-cr-002e-inc4-snapshot/parserIsolationService.ts.bak server/services/parserIsolationService.ts
   cp docs/archive/pre-cr-002e-inc4-snapshot/parserIsolationWorker.ts.bak server/services/parserIsolationWorker.ts
   cp docs/archive/pre-cr-002e-inc4-snapshot/ARFF_CORE_NEXT_DEVELOPMENT_ROADMAP.md.bak ARFF_CORE_NEXT_DEVELOPMENT_ROADMAP.md
   ```
   (Revert the optional `allowSyntheticPptxInIsolatedTest` property in `server/services/parserIsolationContracts.ts` if removing Increment 4 types completely.)
2. Remove Increment 4 new files:
   ```bash
   rm -f server/services/pptxExtractionAdapter.ts \
         tests/fixtures/syntheticPptxBuilder.ts \
         tests/cr002e.pptxAdapter.test.ts
   ```
3. Confirm `bun.lock` matches `569707cb46ef15676a24ed38990ab8993e2e0fa9fa53830a07da726d923e0290` (no `bun install` required).
4. Re-run baseline verification:
   ```bash
   NODE_ENV=test npm test -- --test-concurrency=1
   npm run lint
   npm run build
   ```
   Expected result: **`342 / 342 PASS`**, `tsc --noEmit` 0 errors, `vite build` succeeded.

Zero active data impact: no Firestore, Cloud Storage, IAM, RBAC, Auth, or Rules mutations were performed.
