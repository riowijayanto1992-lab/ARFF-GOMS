# CR-002E Increment 3 — Change Log

| File | Action | SHA-256 | Description |
| :--- | :---: | :--- | :--- |
| `package.json` | Modified | `f31c53d7f3f564a485bbcc64db7959936c72cc5eda9ae9e13a852e38a56afdeb` | Added exact pinned `"yauzl": "3.4.0"` & `"fast-xml-parser": "5.12.2"`, appended `tests/cr002e.docxAdapter.test.ts` to `"test"` |
| `bun.lock` | Modified | `569707cb46ef15676a24ed38990ab8993e2e0fa9fa53830a07da726d923e0290` | Updated lockfile (`bun audit --json` = `{}`) |
| `server/types/yauzl.d.ts` | Added | `c8a10327e12993d3e674b46d2043a25e05b7a8c2a392ec3675744e26a0eba895` | Minimal local ambient TypeScript typing (zero extra `@types/*` package) |
| `server/services/docxExtractionAdapter.ts` | Added | `71c9b7c5192d2e1c17fcb98775d1e3a6267c8d17a87e88a1c5226e93ddd17de6` | Isolated `DOCXExtractionAdapter` (`cr-002e-v1.0` unchanged) |
| `tests/fixtures/syntheticDocxBuilder.ts` | Added | `7e08f194d0298b1dfacb300aa1e0e14a0d6fd662e6dddd4838912a942f00d582` | Zero-dependency synthetic OOXML/ZIP fixture builder |
| `tests/cr002e.docxAdapter.test.ts` | Added | `1f2816686f19b6ac209a4eb3eb1be1831ba6dac2c3e596736057eaaeccdf7fd3` | 36 isolated synthetic tests (`DOCX-001`..`DOCX-036`) |
| `docs/archive/pre-cr-002e-inc3-snapshot/*` | Added | See `MANIFEST.json` | Rollback snapshot of pre-Inc. 3 `package.json` & `bun.lock` |
| 14 `CR_002E_INC*.md` deliverables | Added | Documentation | Complete Increment 3 & 4A proposal documentation |

## Unchanged Protected Baselines

`AUTH-FREEZE V1.0`, Google SSO, RBAC, audit trail, `shared/extractionContract.ts`, `shared/storagePolicy.ts` (`.pptx` `uploadEnabled: false`), `server/services/pdfExtractionAdapter.ts`, `server/services/knowledgeService.ts`, `server/services/documentService.ts`, `firestore.rules`, `storage.rules`, live Firestore/Storage (`0` mutations).
