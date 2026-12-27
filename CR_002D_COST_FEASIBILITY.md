# ARFF CORE — `CR-002D` Cost & No-Billing Feasibility Assessment

**Kebijakan Saat Ini:** **Tanpa aktivasi billing**, **tanpa Blaze Plan**, **tanpa langganan API berbayar**, **tanpa resource cloud berbayar baru**, **tanpa kartu kredit**.

---

## 1. Klasifikasi Jujur Kelayakan Biaya & Runtime

| Kategori | Opsi / Pendekatan | Biaya Lisensi | Biaya Infrastruktur | Kompatibel Runtime AI Studio Preview? | Status Rekomendasi |
| --- | --- | --- | --- | --- | --- |
| **Benar-benar Tanpa Billing ($0)** | `UnconfiguredMalwareScanner` (default *fail-closed*) | Gratis | `$0` | **Ya** | **AKTIF SAAT INI** (non-production & aman) |
| **Benar-benar Tanpa Billing ($0)** | `SyntheticTestAdapter` (`isTestOnly = true`, uji otomatis saja) | Gratis | `$0` | **Ya** (`NODE_ENV=test`) | **DIREKOMENDASIKAN** untuk Increment 1–2 |
| **Gratis Lisensi, Butuh Infrastruktur** | **Opsi B — ClamAV Self-Hosted** | Gratis (open-source GPL) | **Ada** (CPU/RAM `~1.5–2.5 GB`, penyimpanan signature, bandwidth update, operasional patch) | **TIDAK TERVERIFIKASI / BERISIKO TINGGI** (`4 GB` RAM total, `0` swap, *ephemeral*, gVisor, tanpa binary/docker) | **JANGAN** dipasang di runtime preview saat ini |
| **Gratis Lisensi, Butuh Infrastruktur** | **Opsi C — Dedicated Scanner Service (Cloud Run/VM privat)** | Gratis (jika ClamAV) | **Berbayar** (memerlukan GCP billing / VPC / Cloud Run worker) | Tidak (di luar container *preview*) | **TAHAP PRODUKSI** (setelah budget disetujui) |
| **Perlu Persetujuan Organisasi** | **Opsi A — Corporate Security Integration** | Berpotensi sudah tercakup lisensi korporat | Biaya integrasi & koneksi privat internal | Umumnya **tidak** dari sandbox publik | **PRIORITAS KONFIRMASI** ke tim IT/SOC |
| **Berbayar (Tidak Diotorisasi)** | **Opsi D — Managed Malware Scanner API / Extension** | Berbayar per-scan / paket | Berbayar (Blaze Plan + billing) | Tidak aktif tanpa billing | **NOT AUTHORIZED** |

## 2. Fakta Pengukuran Container Preview Saat Ini
- Container berjalan di sandbox **gVisor** dengan **`2 vCPU`**, **`4096 MB` RAM total**, **`0 MB` swap**, dan disk *ephemeral*.
- Tidak tersedia `clamscan`, `clamd`, `freshclam`, `docker`, maupun `podman`.
- **Kesimpulan jujur:** Kita **tidak dapat menjamin** ClamAV dapat berjalan stabil atau gratis pada runtime AI Studio saat ini. Menjalankan `clamd` di samping server Node/Vite pada `4 GB` RAM tanpa swap berisiko tinggi memicu *out-of-memory* dan hilangnya database signature setiap container dibangun ulang.

## 3. Strategi Biaya Optimal untuk Project Owner
1. **Sekarang (Non-Production, $0):** Lanjutkan kontrak netral-vendor + *orchestrator* + uji sintetis (Increment 1–2) tanpa biaya apa pun.
2. **Paralel (Tata Kelola):** Ajukan permintaan informasi resmi kepada Divisi IT/SOC PT Angkasa Pura Indonesia mengenai ketersediaan **Opsi A**.
3. **Saat Persiapan Produksi (Dengan Anggaran Resmi):** Jika Opsi A tidak tersedia, alokasikan anggaran infrastruktur untuk **Opsi C (Dedicated Scanner Service privat berbasis ClamAV)** atau evaluasi **Opsi D** secara formal.
