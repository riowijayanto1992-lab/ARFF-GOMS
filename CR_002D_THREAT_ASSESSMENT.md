# ARFF CORE — `CR-002D` File Security Threat Assessment

**Status:** Penilaian Ancaman Arsitektural (`Increment 0`)  
Dokumen yang tidak dapat diperiksa secara memadai **tidak pernah otomatis dianggap `CLEAN`**.

---

## 1. Matriks Evaluasi 18 Ancaman Utama

| # | Ancaman | Perlindungan Aktual (`CR-002C`) | Celah / Mitigasi Target (`CR-002D`) |
| --- | --- | --- | --- |
| 1 | **Malicious file upload** | Default `QUARANTINED`, blokir unduh/ekstraksi/AI, allowlist ekstensi | Integrasi pemindai malware nyata (Opsi A/C) sebelum status `CLEAN` |
| 2 | **MIME spoofing** | Validasi `EXTENSION_TO_MIMES` + `magic bytes` (`fileValidation.ts:128–144`) | Pertahankan; tambah validasi struktur dalam file pada parser/scanner |
| 3 | **File extension mismatch** | Ditolak `400 MIME_TYPE_MISMATCH` / `FILE_SIGNATURE_INVALID` | Pertahankan; tolak ekstensi ganda berbahaya (`file.pdf.exe`) bila perlu |
| 4 | **Corrupted documents** | Hanya cek header biner awal | Klasifikasikan sebagai `UNSCANNABLE` / `SCAN_FAILED` (tetap karantina) |
| 5 | **Embedded malicious content** *(PDF JS/objek)* | **Belum terdeteksi** | Perlu inspeksi engine malware nyata / sandbox parser (`CR-002E`) |
| 6 | **Macro-enabled documents** *(`.docm`/VBA dalam `.docx`/`.xlsx`)* | `.docm`/`.xlsm` diblokir oleh allowlist ekstensi; isi ZIP OOXML **belum** diperiksa | Deteksi entri `vbaProject.bin` di OOXML & tandai `UNSCANNABLE` / `BLOCKED` |
| 7 | **Password-protected files** | **Belum terdeteksi** | Scanner mengembalikan `UNSCANNABLE` (bukan `CLEAN`); tetap di karantina |
| 8 | **Encrypted archives** | `.zip`/`.rar`/`.7z` diblokir; OOXML terenkripsi **belum** dideteksi | Tandai `UNSCANNABLE`; jangan pernah melewati gerbang `CLEAN` |
| 9 | **Archive bombs** *(ZIP bomb di `.docx`/`.xlsx`)* | Batas upload `50 MB`, rasio ekstraksi **belum** dibatasi | Terapkan batas *decompressed size*, jumlah entri, dan kedalaman di worker scanner |
| 10 | **Excessive decompression** | **Belum dibatasi** | Batasi memori & waktu dekompresi per dokumen pada worker terisolasi |
| 11 | **Scanner timeout** | `Promise.race` dengan `timeoutMs` (`malwareScanner.ts:112–115`) → `SCAN_FAILED` | Pastikan pembatalan proses/request aktual (*AbortSignal*) agar tidak bocor resource |
| 12 | **Scanner resource exhaustion** | Lock per dokumen (`activeLocks`) | Tambah *bounded queue*, batas konkurensi global, dan isolasi worker terpisah |
| 13 | **File replacement after scanning** | Pre-scan & download SHA-256 check | Tambah **re-verifikasi SHA-256 segera setelah `await scanFile()`** & object versioning immutable |
| 14 | **Checksum mismatch** | Mengembalikan `QUARANTINED`, hapus `scanRecord`, audit `document.checksum_mismatch` (`documentService.ts:488–509`) | Pertahankan di seluruh gerbang baca, proses, perbandingan, dan publikasi |
| 15 | **Concurrent document version replacement** | `activeLocks` per `documentId` (satu instance) | Tambahkan transaksi / *distributed lock* untuk multi-instance produksi |
| 16 | **Unauthorized quarantine release** | Tidak ada endpoint bypass; `documents.update` + verdict `CLEAN` wajib; bypass teks dimatikan di produksi | Tambah *mandatory audit* dan larang pelepasan manual ke `CLEAN` tanpa `ScanResult` valid |
| 17 | **Unauthorized download** | `assertCleanAndVerifiedForDownload` + `airportScope` + draf `storage.rules` | Aktivasi & uji `storage.rules` terpublikasi + verifikasi Rules Playground |
| 18 | **Audit Trail tampering** | `audit_logs` Firestore persisten, *server-side write*, aturan append-only | Ubah `recordSafe` pada `scanVersion` (`documentService.ts:511,554`) menjadi **`audit.record({ mandatory: true })`** agar gagal audit membatalkan perubahan ke `CLEAN` |
