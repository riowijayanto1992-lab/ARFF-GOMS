# CR_002D_PROVIDER_DECISION_BRIEF.md
## Ringkasan Keputusan Penyedia Pemindai Malware (Untuk CR-002D)

**Status:** *Belum diotorisasi — tidak ada layanan eksternal atau billing yang diaktifkan.*

### Tujuan CR-002D
Mengganti `UnconfiguredMalwareScanner` default dengan implementasi `MalwareScannerProvider` nyata yang terhubung ke bucket karantina privat, sehingga berkas valid dapat memperoleh `MalwareScanRecord` `CLEAN` secara otomatis.

### Opsi Arsitektur untuk Pertimbangan Project Owner
| Opsi | Kelebihan | Risiko / Catatan | Estimasi Kesiapan |
| --- | --- | --- | --- |
| **A. ClamAV Self-Hosted (Container Worker Privat)** | Tanpa biaya lisensi per-scan, residensi data penuh di infrastruktur internal/GCP project | Butuh pembaruan definisi virus rutin, memori minimum ~1.5–2 GB, pemeliharaan container | Menengah |
| **B. Cloud Managed Malware Scanning API / Extension** | Beban operasional rendah, update signature otomatis | Memerlukan **persetujuan billing/Blaze**, evaluasi residensi data hukum, & kontrak vendor | Cepat (setelah approval) |
| **C. Hybrid Queue (Staging Bucket + Dedicated Scan Service)** | Isolasi penuh antara bucket karantina & bucket terverifikasi, audit kuat | Membutuhkan setup 2 bucket, IAM cross-service, & Cloud Functions/Run worker | Menengah-Tinggi |

### Informasi yang Diperlukan Sebelum Memulai CR-002D
1. Pilihan resmi penyedia (Opsi A / B / C) dan anggaran/persetujuan billing (bila berbayar).
2. Konfirmasi region aktual bucket Firebase Storage & Firestore (`asia-southeast2` vs aktual).
3. Kebijakan retensi file `INFECTED` / `QUARANTINED` dan SLA waktu pemindaian (`timeoutMs`).
4. Aktivasi manual dan verifikasi Rules Playground untuk `storage.rules` CR-002C.
