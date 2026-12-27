# CR_002C_REGRESSION_TEST_REPORT.md
## Laporan Pengujian Regresi & Kompilasi CR-002C

| Pemeriksaan | Hasil |
| --- | --- |
| `npm run build` (`vite build`) | **PASS** |
| `npm run lint` (`tsc --noEmit`) | **PASS (`0` error)** |
| `NODE_ENV=test npm test -- --test-reporter=spec` | **124 / 124 PASS** (`0 fail`, `0 skipped`, durasi `31.06s`) |

### 1. Rincian Suite
- Suite baseline (Stage 1, Stage 2, Remediation, Wave A, CR-001, CR-002A, CR-002B): **96 / 96 PASS**.
- Suite baru CR-002C (`tests/cr002c.lifecycle.test.ts`): **28 / 28 PASS** (`LFC-001` – `LFC-028`).

### 2. Penyesuaian Fixture Tes Baseline (Tanpa Menghapus Tes atau Melemahkan Assertion)
Karena kebijakan *fail-closed quarantine* CR-002C kini memblokir unduh/publikasi sebelum pemindaian `CLEAN`, beberapa fixture pengujian pra-CR-002C diperbarui dengan menyuntikkan `TestOnlyMalwareScanner` (`isTestOnly: true`, hanya diizinkan pada `NODE_ENV === 'test'`, ditolak di produksi):
- `tests/stage1.acceptance.test.ts` (`DOC-T09`, `DOC-T11`): melakukan `POST /api/documents/:id/scan` oleh principal berwenang (`documents.update`) sebelum menguji unduh v1 dan pemulihan status `active`.
- `tests/cr002a.alignment.test.ts` (`CR002A-04`): menambahkan entri `documentVersions` legacy, **memverifikasi penolakan `403 DOCUMENT_QUARANTINED` terlebih dahulu**, lalu melakukan scan `CLEAN` dan memverifikasi jalur legacy 5 segmen tetap dapat diunduh `200`.
- `tests/stage2.acceptance.test.ts` (`seedPublishedReg`, `SOP-006`, `AI-009`, `AI-010`) dan `tests/remediation.security.test.ts` (`DB-001..010`, `ACL-001..010`): memanggil `POST /scan` sebelum transisi ke `PUBLISHED`.
- Tidak ada *backdoor* pada kode runtime produksi.
