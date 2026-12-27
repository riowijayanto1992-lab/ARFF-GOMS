# ARFF CORE — `CR-002E` Increment 1 Change Log

**Dependency Baru:** `0` · **Biaya Tambahan:** `USD 0` · **Mutasi Live DB/Storage:** `0` · **Restart Server:** Tidak dilakukan

| Berkas | Jenis | Ringkasan |
| --- | --- | --- |
| `shared/extractionContract.ts` | Baru | Kontrak TypeScript murni (`cr-002e-v1.0`), 14 block types, source locator anti-fabrikasi halaman DOCX, pure security gate default-DENY, hybrid storage, OCR handover, dan knowledge handover |
| `tests/cr002e.extractionContract.test.ts` | Baru | `30` unit test sintetis (`EXTC-001` s.d. `EXTC-030`) dengan `IsolatedMemoryExtractionRepo` |
| `package.json` | Modifikasi | Hanya menambahkan `tests/cr002e.extractionContract.test.ts` ke skrip `"test"` (`14` file uji) |
| `docs/archive/pre-cr-002e-inc1-snapshot/` | Baru | Snapshot rollback `package.json.bak` + `MANIFEST.json` SHA-256 |

Seluruh baseline (`AUTH-FREEZE V1.0`, Google SSO, Persistent Firestore, RBAC `10×18`, `CR-002A/B/C/D`, `.pptx` upload disabled, UI/UX) **tidak diubah**.
