# CR-002E Increment 3 — Rollback Plan

**Snapshot:** `docs/archive/pre-cr-002e-inc3-snapshot/` (`MANIFEST.json`)

| File | Backup | Pre-Inc. 3 SHA-256 |
| :--- | :--- | :--- |
| `package.json` | `docs/archive/pre-cr-002e-inc3-snapshot/package.json.bak` | `070a960736f2c02e3e49187fed16b293bf1a7667168a8d74f6914ffe03e7c18b` |
| `bun.lock` | `docs/archive/pre-cr-002e-inc3-snapshot/bun.lock.bak` | `3ca3b11544c1948eed3a9dea1565153226505d23e0b39628d5cd593728f4c50e` |

## Rollback Steps

1. Copy `package.json.bak` → `package.json` and `bun.lock.bak` → `bun.lock`.
2. Delete all new files listed in `MANIFEST.json` (`server/types/yauzl.d.ts`, `server/services/docxExtractionAdapter.ts`, `tests/fixtures/syntheticDocxBuilder.ts`, `tests/cr002e.docxAdapter.test.ts`, and the 14 Increment 3 markdown deliverables).
3. Run `bun install --frozen-lockfile` to remove `yauzl` and `fast-xml-parser`.
4. Verify SHA-256 checksums match `MANIFEST.json`.
5. Run `NODE_ENV=test npm test -- --test-concurrency=1` and confirm `266 / 266 PASS`.
