# CR-002E Increment 2 — Rollback Plan

**Snapshot Location:** `docs/archive/pre-cr-002e-inc2-snapshot/`  
**Manifest:** `docs/archive/pre-cr-002e-inc2-snapshot/MANIFEST.json`

## 1. Pre-Increment-2 Verified Checksums

| File | Backup Path | SHA-256 |
| :--- | :--- | :--- |
| `package.json` | `docs/archive/pre-cr-002e-inc2-snapshot/package.json.bak` | `4a90fcd86e18515d1c25d172011f58db6510b45349cd49b2604cb4edb8793a93` |
| `bun.lock` | `docs/archive/pre-cr-002e-inc2-snapshot/bun.lock.bak` | `b7a8201ed7ec6a39d8595f3f2375ca07fd1f34060bc7a6c52f0446cf8131321e` |

## 2. Deterministic Rollback Procedure

1. Restore `package.json` from `docs/archive/pre-cr-002e-inc2-snapshot/package.json.bak`.
2. Restore `bun.lock` from `docs/archive/pre-cr-002e-inc2-snapshot/bun.lock.bak`.
3. Remove new files created in Increment 2:
   - `server/services/pdfExtractionAdapter.ts`
   - `tests/fixtures/syntheticPdfBuilder.ts`
   - `tests/cr002e.pdfAdapter.test.ts`
   - `CR_002E_INC2_*.md` and `CR_002E_INC3_READINESS.md`
4. Run `bun install --frozen-lockfile` to remove `pdfjs-dist` and `@napi-rs/canvas` from `node_modules`.
5. Verify restored SHA-256 checksums match `MANIFEST.json`.
6. Run `NODE_ENV=test npm test -- --test-concurrency=1` and confirm `236 / 236 PASS`, plus `npm run lint` and `npm run build`.

No database or storage rollback is needed because Increment 2 performed **zero** live Firestore/Storage mutations.
