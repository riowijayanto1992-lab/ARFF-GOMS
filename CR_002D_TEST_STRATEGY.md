# ARFF CORE — `CR-002D` Test Strategy

**Status:** Rencana Pengujian (`Increment 0` — belum dijalankan)  
**Aturan Keselamatan:** **Dilarang** menggunakan malware nyata atau dokumen operasional perusahaan. Seluruh uji otomatis memakai data sintetis (dan hanya *harmless antivirus test artifact* resmi seperti string uji standar pada lingkungan terisolasi ketika scanner nyata telah diotorisasi).

---

## 1. Matriks Skenario Uji Wajib (`SCAN-T01` s.d. `SCAN-T17`)

| ID | Skenario | Hasil yang Diharapkan | Jenis Uji |
| --- | --- | --- | --- |
| `SCAN-T01` | Clean synthetic file | `CLEAN`, `verifiedClean: true`, terikat `docId`, `versionId`, `sha256` | Unit / Synthetic (Inc. 2) |
| `SCAN-T02` | Approved harmless antivirus test artifact | `INFECTED`, `verifiedClean: false`, *security hold*, audit tercatat | Isolated Real Scanner (Inc. 3/5) |
| `SCAN-T03` | Scanner unavailable (`Unconfigured`) | `QUARANTINED`, `SCANNER_UNAVAILABLE`, `verifiedClean: false` | Unit / Integration (Inc. 2) |
| `SCAN-T04` | Scanner timeout | `SCAN_FAILED`, `SCANNER_TIMEOUT`, resource/timer dibersihkan | Unit / Failure Sim (Inc. 2/5) |
| `SCAN-T05` | Scanner failure / exception | `SCAN_FAILED`, `SCANNER_EXECUTION_ERROR`, tanpa stack trace bocor | Unit / Failure Sim (Inc. 2/5) |
| `SCAN-T06` | Invalid / malformed scanner response | Ditolak *fail-closed* (`SCAN_FAILED`), tidak pernah `CLEAN` | Unit (Inc. 2) |
| `SCAN-T07` | Invalid / mismatched SHA-256 checksum | `QUARANTINED`, `CHECKSUM_MISMATCH`, `scanRecord` dibersihkan | Unit / Integration (Inc. 2/4) |
| `SCAN-T08` | File changed during / after scanning | Re-verifikasi *post-scan* mendeteksi mismatch → kembali `QUARANTINED` | Integration (Inc. 4/5) |
| `SCAN-T09` | Duplicate scan request | Terkendali aman/idempoten tanpa merusak audit atau status | Integration (Inc. 4) |
| `SCAN-T10` | Concurrent scan request | Ditolak `409 CONCURRENT_MODIFICATION` oleh lock | Integration (Inc. 4) |
| `SCAN-T11` | Unauthorized scan request (tanpa `documents.update` / beda bandara) | Ditolak `403`, audit `auth.access_denied` | Security RBAC (Inc. 4) |
| `SCAN-T12` | Unauthorized quarantine release / bypass | Ditolak `403`, tidak pernah beralih ke `CLEAN` tanpa `ScanResult` valid | Security (Inc. 4/5) |
| `SCAN-T13` | Extraction / OCR before `CLEAN` | Ditolak `403 DOCUMENT_QUARANTINED` | Lifecycle Gate (Inc. 4) |
| `SCAN-T14` | Download / Preview before `CLEAN` | Ditolak `403 DOCUMENT_QUARANTINED`, audit `document.quarantine_blocked` | Lifecycle Gate (Inc. 4) |
| `SCAN-T15` | Knowledge indexing / AI / RAG before `CLEAN` | Tidak terindeks / ditolak `KNOWLEDGE_SOURCE_INELIGIBLE` | Knowledge Gate (Inc. 4) |
| `SCAN-T16` | Audit persistence failure saat scan | Transisi ke `CLEAN` dibatalkan (*fail-closed* rollback) | Resilience (Inc. 4/5) |
| `SCAN-T17` | Production synthetic scanner rejection | `500 TEST_SCANNER_FORBIDDEN_IN_PRODUCTION` pada `NODE_ENV=production` | Security Guard (Inc. 2) |

## 2. Pengujian Tambahan yang Direkomendasikan (Tahap Scanner Nyata)
- Signature database kedaluwarsa (*stale signature*) → `SCANNER_UNAVAILABLE` / tetap karantina.
- Berkas PDF/OOXML terenkripsi / berkata sandi → `UNSCANNABLE` (tetap karantina).
- Arsip OOXML rasio kompresi ekstrem (simulasi sintetis kecil) → `UNSCANNABLE` / `BLOCKED`.
- Verifikasi penghapusan file sementara di direktori kerja setelah scan selesai/gagal.

## 3. Gerbang Keberhasilan Pengujian
- Increment 2: seluruh uji sintetis lulus + **`176/176`** regresi baseline tetap lulus + `tsc --noEmit` `0 error`.
- Increment 5: seluruh simulasi kegagalan lulus tanpa *bypass* maupun *orphan state* pada lingkungan terisolasi sebelum penerimaan scanner nyata.
