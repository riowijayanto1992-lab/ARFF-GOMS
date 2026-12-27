# CR_002C_SECURITY_TEST_REPORT.md
## Laporan Pengujian Keamanan CR-002C (`LFC-001` – `LFC-028`)

| Atribut | Nilai |
| --- | --- |
| Berkas Pengujian | `tests/cr002c.lifecycle.test.ts` |
| Helper Terisolasi | `tests/helpers/testMalwareScanner.ts` (`isTestOnly: true`) |
| Hasil Eksekusi | **28 / 28 PASS**, `0 fail`, `0 skipped` |

### Ringkasan Cakupan Skenario
| ID | Fokus Keamanan | Status |
| --- | --- | --- |
| `LFC-001` | Upload baru masuk `quarantined` + 5 dimensi + SHA-256 + `scanRecord: null` | **PASS** |
| `LFC-002` | Blokir download & preview `quarantined` (`403`) + audit | **PASS** |
| `LFC-003` | `UnconfiguredMalwareScanner` tetap `QUARANTINED` (`UNAVAILABLE`) | **PASS** |
| `LFC-004` | Timeout scanner → fail-closed `SCAN_FAILED` (`TIMEOUT`) | **PASS** |
| `LFC-005` | Error/exception scanner → fail-closed `SCAN_FAILED` (`ERROR`) | **PASS** |
| `LFC-006` | Hasil scanner tidak valid / mismatch docId → `SCAN_FAILED` | **PASS** |
| `LFC-007` | Hasil `INFECTED` memblokir download, processing, & publikasi | **PASS** |
| `LFC-008` | Scan `CLEAN` valid mengaktifkan dokumen & mengizinkan download `200` | **PASS** |
| `LFC-009` | Revisi Stage 1 mereset dokumen & versi baru ke `QUARANTINED` | **PASS** |
| `LFC-010` | Tambah versi Regulasi mereset keamanan ke `QUARANTINED` | **PASS** |
| `LFC-011` | Revisi SOP mereset keamanan ke `QUARANTINED` & status `DRAFT` | **PASS** |
| `LFC-012` | Transisi ilegal ditolak (`409`) & dicatat `document.invalid_transition` | **PASS** |
| `LFC-013` | Publikasi Regulasi tanpa scan `CLEAN` diblokir `403` | **PASS** |
| `LFC-014` | Publikasi SOP tanpa scan `CLEAN` diblokir `403` | **PASS** |
| `LFC-015` | Manipulasi file pasca-scan → `409 CHECKSUM_MISMATCH` + audit | **PASS** |
| `LFC-016` | Eligibility Gate menolak semua dimensi tidak layak | **PASS** |
| `LFC-017` | Re-quarantine menghapus akses di Search, Query, & Citation (`403`) | **PASS** |
| `LFC-018` | `SUPERSEDED` dikecualikan default; tampil jika `includeHistorical=true` | **PASS** |
| `LFC-019` | `ComparisonService` menolak `QUARANTINED` (`403`) & checksum mismatch (`409`) | **PASS** |
| `LFC-020` | `L3_RESTRICTED`/`L4_CONFIDENTIAL` membatasi akses tanpa flag boolean | **PASS** |
| `LFC-021` | Penolakan hapus pada `quarantined` memulihkan `quarantined` | **PASS** |
| `LFC-022` | Legacy Stage 1 tanpa `fileSecurityStatus` dipetakan `QUARANTINED` | **PASS** |
| `LFC-023` | Legacy Stage 2 Regulasi & SOP tidak diasumsikan `CLEAN` | **PASS** |
| `LFC-024` | Test scanner `isTestOnly` diblokir di `NODE_ENV=production` | **PASS** |
| `LFC-025` | Bypass karantina diabaikan di `NODE_ENV=production` (`IND-04`) | **PASS** |
| `LFC-026` | Validasi teks draf lokal `storage.rules` (uji live cloud: **BLOCKED / NOT TESTED**) | **PASS (Lokal)** |
| `LFC-027` | Concurrency lock mencegah scan paralel (`409 CONCURRENT_MODIFICATION`) | **PASS** |
| `LFC-028` | Audit trail lengkap aksi kritis siklus hidup & keamanan | **PASS** |
