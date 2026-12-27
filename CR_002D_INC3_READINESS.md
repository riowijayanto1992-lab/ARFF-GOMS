# ARFF CORE — `CR-002D` Increment 3 Readiness Brief

**Status Increment 3:** **`BLOCKED — PENDING PROJECT OWNER DECISION`** *(tidak dimulai otomatis)*

---

## 1. Apa yang Sudah Siap dari Increment 1–2
- Kontrak netral-vendor **`MalwareScannerAdapter`** & **`ScannerProviderRegistry`** siap menerima adaptor nyata tanpa mengubah layanan dokumen atau UI.
- Orkestrator **`executeOrchestratedScan()`** sudah menegakkan *health check*, freshness `12h`/`24h`, *binding* dokumen/versi/SHA-256, *post-scan checksum check*, sanitasi error, isolasi sintetis, dan *mandatory audit hook*.
- Kebijakan retensi awal (`30` hari *infected* / `365` hari *audit*) & *legal hold* sudah terstruktur.
- `206/206` pengujian otomatis lulus dengan biaya tambahan **`USD 0`**.

## 2. Prasyarat Wajib Sebelum Memulai Increment 3
1. **Keputusan Penyedia Resmi:**
   - **Prioritas 1 (Opsi A — Corporate Security Integration):** Konfirmasi tertulis ketersediaan API/SOC/antivirus internal PT Angkasa Pura Indonesia, autentikasi, konektivitas jaringan, dan perjanjian retensi `0`.
   - **Prioritas 2 (Opsi C — Dedicated Scanner Service):** Persetujuan anggaran infrastruktur privat (Cloud Run/VM worker di VPC internal, mis. ClamAV). *(Tidak dapat diandalkan pada runtime container preview 4 GB RAM / 0 swap.)*
   - **Prioritas 3 (Opsi D — Managed Malware Scanner):** Tetap *deferred* sampai persetujuan biaya, Blaze Plan, & Legal/InfoSec.
2. **Pengesahan Kebijakan Organisasi:** Validasi TTL signature `12h`/`24h`, retensi file terinfeksi `30` hari, audit `365` hari, dan validasi kebijakan `L1–L4`.
3. **Kesiapan Storage & Rules:** Aktivasi manual `storage.rules` (verifikasi `Rules Playground`) dan konfirmasi region bucket (`asia-southeast2`).
4. **Protokol Pengujian Terisolasi:** Hanya gunakan *harmless antivirus test artifact* resmi pada staging terisolasi — **dilarang** memakai malware nyata atau dokumen operasional perusahaan.
