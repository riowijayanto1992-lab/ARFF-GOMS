# ARFF CORE — `CR-002E` Increment 1 Test Matrix (`EXTC-001` – `EXTC-030`)

**Berkas Uji:** `tests/cr002e.extractionContract.test.ts` (`30 / 30 PASS` menggunakan pure validators & synthetic fixtures — **belum menguji parser biner PDF/DOCX/PPTX**).

| ID | Deskripsi | Status |
| --- | --- | --- |
| `EXTC-001` | Valid PDF extraction contract | **`PASS`** |
| `EXTC-002` | Valid DOCX extraction contract | **`PASS`** |
| `EXTC-003` | Valid PPTX extraction contract + upload tetap `false` | **`PASS`** |
| `EXTC-004` | Unsupported format rejection | **`PASS`** |
| `EXTC-005` | Structured content validation | **`PASS`** |
| `EXTC-006` | Content block sequence validation | **`PASS`** |
| `EXTC-007` | Metadata provenance separation | **`PASS`** |
| `EXTC-008` | Governance metadata protection | **`PASS`** |
| `EXTC-009` | PDF page locator validation | **`PASS`** |
| `EXTC-010` | DOCX paragraph locator validation (tolak fake page) | **`PASS`** |
| `EXTC-011` | DOCX table locator validation | **`PASS`** |
| `EXTC-012` | PPTX slide locator validation | **`PASS`** |
| `EXTC-013` | Document version binding | **`PASS`** |
| `EXTC-014` | SHA-256 binding | **`PASS`** |
| `EXTC-015` | Invalid source reference rejection | **`PASS`** |
| `EXTC-016` | Missing security clearance rejection | **`PASS`** |
| `EXTC-017` | Invalid scanner verdict rejection | **`PASS`** |
| `EXTC-018` | Stale signature rejection | **`PASS`** |
| `EXTC-019` | Checksum mismatch rejection | **`PASS`** |
| `EXTC-020` | Document version mismatch rejection | **`PASS`** |
| `EXTC-021` | Synthetic clearance rejection for actual documents | **`PASS`** |
| `EXTC-022` | Cross-airport context rejection | **`PASS`** |
| `EXTC-023` | Missing permission rejection | **`PASS`** |
| `EXTC-024` | Audit persistence unavailable rejection | **`PASS`** |
| `EXTC-025` | Hybrid storage contract validation | **`PASS`** |
| `EXTC-026` | Private object reference validation (tolak URL/token) | **`PASS`** |
| `EXTC-027` | Extraction invalidation contract | **`PASS`** |
| `EXTC-028` | OCR handover validation | **`PASS`** |
| `EXTC-029` | Knowledge indexing eligibility validation | **`PASS`** |
| `EXTC-030` | Extraction does not automatically publish knowledge | **`PASS`** |

*Catatan jujur:* Pengujian parser biner aktual (`EXT-001..030`) berstatus **`DEFERRED` / `NOT TESTED`** sampai Increment 2–7 diotorisasi.
