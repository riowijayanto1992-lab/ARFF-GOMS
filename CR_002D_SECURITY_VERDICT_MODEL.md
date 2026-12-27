# ARFF CORE — `CR-002D` Security Verdict Model

**Prinsip:** Tidak menduplikasi model status kanonik 5 dimensi `CR-002C` (`shared/documentLifecycle.ts`). Seluruh verdict scanner dipetakan secara deterministik ke `FileSecurityStatus` eksisting.

---

## 1. Pemetaan Verdict Scanner → Status Keamanan Kanonik `CR-002C`

| Proposed `ScannerVerdict` | `MalwareScanOutcome` Eksisting | `FileSecurityStatus` Kanonik (`CR-002C`) | `verifiedClean` | Dampak Akses |
| --- | --- | --- | --- | --- |
| **`NOT_SCANNED`** | `PENDING` / `UNAVAILABLE` | `QUARANTINED` | `false` | Tetap di karantina; seluruh akses biner & AI diblokir |
| **`SCANNING`** | `PENDING` | `SCANNING` | `false` | Kunci aktif; unduh/preview/ekstraksi diblokir |
| **`CLEAN`** *(valid & terikat)* | `CLEAN` (`NONE_DETECTED`) | **`CLEAN`** | **`true`** | Layak untuk pemrosesan terkontrol *(belum otomatis `APPROVED` / `ACTIVE` / `PUBLISHED`)* |
| **`INFECTED`** | `INFECTED` (`THREAT_DETECTED`) | **`INFECTED`** *(lalu dapat dieskalasi ke `BLOCKED`)* | `false` | *Security hold* segera; seluruh akses diblokir & eskalasi audit |
| **`SCAN_FAILED`** | `ERROR` | `SCAN_FAILED` | `false` | Tetap terisolasi; dapat dijadwalkan ulang setelah akar masalah teratasi |
| **`SCANNER_UNAVAILABLE`** | `UNAVAILABLE` | `QUARANTINED` | `false` | Tetap di karantina; menunggu ketersediaan scanner |
| **`UNSCANNABLE`** *(celah baru)* | *(saat ini jatuh ke `ERROR`)* | `QUARANTINED` atau `BLOCKED` *(sesuai kebijakan)* | `false` | Dokumen terenkripsi/berkata sandi/korup/arsip tak terurai tidak pernah dianggap `CLEAN` |
| **`TIMEOUT`** | `TIMEOUT` | `SCAN_FAILED` | `false` | Tetap terisolasi; dapat dicoba ulang dengan batas percobaan |

## 2. Kondisi Wajib Keabsahan Verdict `CLEAN`
Verdict **`CLEAN`** hanya diterima apabila **seluruh** kondisi berikut terpenuhi secara serentak (`AND`):
1. `documentId` pada hasil scanner sama persis dengan dokumen target.
2. `versionId` sama persis dengan versi dokumen target (tidak ada pewarisan lintas versi).
3. `sha256Checksum` hasil scanner sama persis dengan hash aktual file **sebelum dan sesudah** pemindaian.
4. `scannerVersion` valid dan `signatureVersion` memenuhi batas kesegaran kebijakan (*freshness policy*).
5. `isTestOnly === false` pada lingkungan non-test / produksi.
6. Audit event hasil pemindaian berhasil disimpan secara permanen (`mandatory: true` — peningkatan yang direncanakan pada Increment 4).

## 3. Aturan Pembatalan Otomatis (`Invalidation Rules`)
Setiap perubahan berikut **otomatis membatalkan verdict `CLEAN`** dan mengembalikan status keamanan ke **`QUARANTINED`** (`scanRecord: null`):
- Unggahan versi/revisi baru (`uploadVersion`).
- Ketidakcocokan `SHA-256` saat pemindaian, unduhan, ekstraksi, atau perbandingan (`document.checksum_mismatch`).
- Penggantian objek di storage setelah pemindaian selesai.
- Pembatalan/pencabutan hasil scanner akibat insiden keamanan (*retroactive threat notification*).

## 4. Pemisahan Tanggung Jawab 5 Dimensi
Verdict **`CLEAN`** hanya memperbarui **Dimensi A (`FileSecurityStatus`)** dan **tidak pernah**:
- Menyetujui dokumen (`DocumentApprovalStatus` tetap independen).
- Mengaktifkan keberlakuan regulasi (`RegulatoryValidityStatus` tetap independen).
- Memublikasikan dokumen ke Knowledge Base / AI (`KnowledgePublicationStatus` tetap independen).
- Mengubah `DocumentProcessingStatus` secara otomatis tanpa proses ekstraksi terkontrol.
