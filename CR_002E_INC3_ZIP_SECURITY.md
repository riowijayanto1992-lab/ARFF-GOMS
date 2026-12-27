# CR-002E Increment 3 — ZIP Security Protection (`yauzl@3.4.0`)

All archive processing uses `yauzl.fromBuffer()` with **`lazyEntries: true`, `decodeStrings: true`, `validateEntrySizes: true`, `strictFileNames: true`**, streaming **strictly in memory** (zero filesystem extraction).

| Control | Limit / Rule | Test Evidence | Status |
| :--- | :--- | :--- | :---: |
| Magic header & corrupted ZIP | Must start with `PK\x03\x04` / valid EOCDR | `DOCX-022` PASS | **PASS** |
| Max compressed file size | `20 MB` (capped `<= 50 MB` `storagePolicy`) | Enforced pre-parse | **PASS** |
| Max archive entry count | `500` entries | `DOCX-023` PASS | **PASS** |
| Max individual entry size (actual streamed) | `10 MB` (counted per chunk, not header) | Enforced in `data` event | **PASS** |
| Max total decompressed size (actual streamed) | `50 MB` (counted per chunk) | `DOCX-024` PASS | **PASS** |
| Max compression ratio (actual streamed) | `100:1` after `> 1024` bytes | `DOCX-025` PASS | **PASS** |
| Path traversal / absolute paths / backslash / NUL | Rejected natively by `yauzl` + `isSafeArchiveEntryName()` | `DOCX-026` PASS (`ZIP_PATH_TRAVERSAL`) | **PASS** |
| Duplicate entry names | Case-insensitive `Set` check | `DOCX-027` PASS | **PASS** |
| Encrypted entries / archives | `entry.isEncrypted()` rejected | `DOCX-033` PASS (`DOCX_ENCRYPTED_ARCHIVE`) | **PASS** |
| Unsupported compression methods | Only STORE (`0`) and DEFLATE (`8`) allowed | Enforced per entry | **PASS** |
| Macro / VBA / ActiveX / OLE | Rejected (`vbaProject.bin`, `macros/`, `activeX/`, `embeddings/`, `macroEnabled` ContentType) | `DOCX-032` PASS | **PASS** |
| Embedded executables & nested archives | Rejected (`.exe`, `.dll`, `.bat`, `.ps1`, `.zip`, `.docx`, etc.) | `DOCX-033` PASS | **PASS** |
