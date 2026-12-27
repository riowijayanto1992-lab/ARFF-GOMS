# ARFF CORE — `CR-002D` Scanner Options Assessment

**Lingkungan:** Non-Production · **Billing:** `NOT AUTHORIZED`  
Evaluasi dilakukan secara objektif dengan membedakan **fakta terverifikasi**, **asumsi**, dan **rekomendasi**.

---

## 1. Perbandingan Lima Opsi Pemindai Malware

| Kriteria | Opsi A: Corporate Security Integration | Opsi B: ClamAV Self-Hosted | Opsi C: Dedicated Scanner Service | Opsi D: Managed Malware Scanner | Opsi E: Synthetic Test Scanner |
| --- | --- | --- | --- | --- | --- |
| **Ketersediaan Aktual** | **Belum dikonfirmasi** (asumsi perlu konfirmasi IT/SOC PT Angkasa Pura Indonesia) | **Tidak terpasang** (`clamscan`/`clamd`/`freshclam` tidak ada di container) | **Belum tersedia** (tidak ada resource cloud baru yang diotorisasi) | **Belum tersedia** (memerlukan billing/Blaze) | **Tersedia** (`tests/helpers/testMalwareScanner.ts`, hanya `NODE_ENV=test`) |
| **Kontrak Integrasi** | Perlu kesepakatan API/mTLS/queue internal organisasi | CLI (`clamscan`) atau TCP socket (`clamd`) | REST/gRPC privat terautentikasi (IAM/mTLS) | Cloud API / Firebase Extension berlisensi | Implementasi `MalwareScannerProvider` dengan `isTestOnly = true` |
| **Autentikasi & Jaringan** | SSO/mTLS/VPN korporat | Lokal/privat tanpa egress kecuali `freshclam` | Service-to-service IAM / VPC privat | GCP IAM / API key / billing account | In-process (tanpa jaringan) |
| **Kerahasiaan & Residensi Data** | **Tertinggi** (data tetap dalam batas korporat) | **Tinggi** (self-hosted, tidak mengirim file ke pihak ketiga) | **Tinggi** (VPC/region terkelola internal) | **Menengah–Tinggi** (tergantung kontrak residensi data vendor) | **Aman untuk data sintetis saja** |
| **Kompatibilitas Runtime AI Studio Preview** | Bergantung akses jaringan privat (umumnya **tidak tersedia** di sandbox) | **Tidak direkomendasikan / Belum terverifikasi** (`4 GB` RAM, `0` swap, *ephemeral*, gVisor) | Tidak dapat dijalankan di dalam container *preview* | Tidak aktif tanpa Blaze/billing | **Kompatibel penuh** (khusus uji otomatis terisolasi) |
| **Kebutuhan CPU/RAM/Storage** | Dikelola organisasi | `clamd`: ~1.5–2.5 GB RAM + signature ratusan MB; update rutin | Container worker terpisah (mis. 1–2 vCPU, 2–4 GB RAM) | Dikelola penyedia cloud | Minimal |
| **Biaya Lisensi vs Infrastruktur** | Lisensi mungkin sudah ada; biaya integrasi internal | **Lisensi gratis**, tetapi **tetap butuh biaya infra** (RAM/CPU/egress update/maintenance) | **Lisensi gratis** (jika ClamAV), **biaya infra cloud berbayar** | **Berbayar** (billing + per-scan/extension) | **Gratis (`$0`)** — tidak untuk file nyata |
| **Tanggung Jawab Pemeliharaan** | Tim SOC / Keamanan Siber organisasi | Tim IT/DevOps ARFF (update DB signature, monitoring, restart) | Tim Cloud/DevOps ARFF | Vendor (dengan SLA) | Tim pengembang (regression suite) |
| **Kesesuaian `L1`–`L4`** | Sangat layak untuk `L1`–`L4` | Layak untuk `L1`–`L4` jika di VPC privat | Layak untuk `L1`–`L4` jika di VPC privat | Wajib tinjauan Legal/InfoSec untuk `L3`–`L4` | **Dilarang** untuk dokumen aktual |

## 2. Catatan Penting Opsi E (Synthetic Test Scanner)
- **Wajib `isTestOnly = true`** dan **ditolak keras** oleh `assertScannerSafeForEnvironment()` di luar `NODE_ENV === 'test'` (dan di seluruh `NODE_ENV === 'production'`).
- **Tidak pernah** menjadi *production fallback* maupun memberi status `CLEAN` kepada dokumen perusahaan aktual.

## 3. Rekomendasi Strategis (Tanpa Asumsi)
1. **Non-Production / Saat Ini (Zero-Billing):** Pertahankan **`UnconfiguredMalwareScanner`** sebagai default runtime (*fail-closed* → tetap `QUARANTINED`) dan gunakan **Opsi E (Synthetic Test Scanner)** hanya pada automated test suite terisolasi.
2. **Jangka Menengah / Staging & Produksi:** Minta konfirmasi resmi **Opsi A (Corporate Security Integration)** terlebih dahulu karena paling sesuai untuk dokumen `L1`–`L4` dan berpotensi memanfaatkan investasi keamanan yang sudah dimiliki PT Angkasa Pura Indonesia. Jika Opsi A tidak tersedia, siapkan **Opsi C (Dedicated Scanner Service berbasis ClamAV di container privat terpisah)** pada tahap produksi beranggaran resmi.
