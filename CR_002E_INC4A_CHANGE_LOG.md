# CR-002E Increment 4A — Change Log

**Change Request:** CR-002E Increment 4A — Parser Isolation & Resource Hardening  
**Environment:** Non-Production · **Budget Used:** USD 0 · **New npm Dependencies:** None (`0`)

## Code & Test Files Added / Modified

| Path | Action | SHA-256 Checksum |
|---|---|---|
| `server/services/parserIsolationContracts.ts` | Added | `426b574d833a8f3f7c6546906f9a44b3421be3d799fd075305c5d2d463fd9fb9` |
| `server/services/parserOutputValidator.ts` | Added | `aaf407bc646844a29da68fdc3ac023f500680b0c111cccaa39226685aa7e7113` |
| `server/services/parserIsolationWorker.ts` | Added | `a1c93ad6e2fa3239a46f5a766edf9b1652637367d702ae631ebec50362f71327` |
| `server/services/parserIsolationService.ts` | Added | `dccedf357e2abd278913960ce42099de08ac4ccc4708743371bdb3d3f0eac168` |
| `tests/cr002e.parserIsolation.test.ts` | Added | `6ebf816bf731409acaf82b3fc675a03dc3894d8086412165b20c7ced211906c3` |
| `package.json` | Modified (`"test"` script only — appended `tests/cr002e.parserIsolation.test.ts`) | `cc9b891bc88c217fb76f1d2c3ce434785133216213c0966413402e671bc7ccf4` |
| `bun.lock` | **Unchanged** | `569707cb46ef15676a24ed38990ab8993e2e0fa9fa53830a07da726d923e0290` |

## Rollback Snapshot

- `docs/archive/pre-cr-002e-inc4a-snapshot/package.json.bak` (`f31c53d7f3f564a485bbcc64db7959936c72cc5eda9ae9e13a852e38a56afdeb`)
- `docs/archive/pre-cr-002e-inc4a-snapshot/bun.lock.bak` (`569707cb46ef15676a24ed38990ab8993e2e0fa9fa53830a07da726d923e0290`)
- `docs/archive/pre-cr-002e-inc4a-snapshot/MANIFEST.json`

## Explicitly Unchanged Systems

- `AUTH-FREEZE V1.0`, Google SSO, Firebase Auth, Persistent Firestore, `storage.rules`
- `shared/storagePolicy.ts` (`.pptx` remains `uploadEnabled: false`, `processingSupported: false`)
- `shared/extractionContract.ts` (`cr-002e-v1.0`)
- `server/services/pdfExtractionAdapter.ts` & `server/services/docxExtractionAdapter.ts`
- `server/services/knowledgeService.ts` (`ISS-EXT-002` open)
- Frontend UI components (no redesign)
- No live Firestore or Cloud Storage mutations performed
- No dev server restart performed
