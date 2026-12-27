# CR-002E Increment 2 — Change Log

| File | Action | SHA-256 | Description |
| :--- | :---: | :--- | :--- |
| `package.json` | Modified | `070a960736f2c02e3e49187fed16b293bf1a7667168a8d74f6914ffe03e7c18b` | Added exact pinned `"pdfjs-dist": "6.5.438"` and appended `tests/cr002e.pdfAdapter.test.ts` to `"test"` script |
| `bun.lock` | Modified | `3ca3b11544c1948eed3a9dea1565153226505d23e0b39628d5cd593728f4c50e` | Updated lockfile for `pdfjs-dist@6.5.438` and optional `@napi-rs/canvas@1.2.1` |
| `server/services/pdfExtractionAdapter.ts` | Added | `027f1103e896ef2b434b7f85bcad9eaf60d80a2b04b5fc846fe188734f2f88be` | Isolated `PDFExtractionAdapter` implementing `DocumentExtractionAdapter` (`cr-002e-v1.0`) |
| `tests/fixtures/syntheticPdfBuilder.ts` | Added | `8fb65e607794d8e20003b665b6cbd7611a42a4ca967535fab61956f14ee1063f` | Zero-dependency reproducible synthetic PDF 1.4 fixture builder |
| `tests/cr002e.pdfAdapter.test.ts` | Added | `d2ab3cc8f5aeb298092912153d542ce41c2ac8e1f8c993f40ae1c4f6481c974e` | 30 isolated synthetic tests (`PDF-001`..`PDF-030`) |
| `docs/archive/pre-cr-002e-inc2-snapshot/*` | Added | See `MANIFEST.json` | Rollback snapshot of pre-Inc. 2 `package.json` & `bun.lock` |
| `CR_002E_INC2_*.md`, `CR_002E_INC3_READINESS.md` | Added | Documentation | 12 required deliverable reports |

## Unchanged Protected Baselines

- `AUTH-FREEZE V1.0`, Google SSO, RBAC, audit trail, session security
- `shared/extractionContract.ts` (`cr-002e-v1.0` schema unchanged)
- `shared/storagePolicy.ts` (`.pptx` `uploadEnabled: false` unchanged)
- `server/services/knowledgeService.ts` (`ISS-EXT-002` untouched)
- `server/services/documentService.ts`, active HTTP routes, `firestore.rules`, `storage.rules`
- Live Firestore and Storage (`0` mutations)
