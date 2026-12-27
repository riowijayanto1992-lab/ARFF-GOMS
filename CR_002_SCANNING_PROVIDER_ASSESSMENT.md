# CR_002_SCANNING_PROVIDER_ASSESSMENT.md
## Penilaian & Rekomendasi Integrasi Pemindaian Malware Otomatis (`ISS-INT-02`)

| Atribut | Nilai |
| --- | --- |
| Status Saat Ini | **`BLOCKED_NOT_INTEGRATED`** (`malwareScanningEnabled: false`) |
| Tujuan | Melindungi Firebase Storage & pipeline pengetahuan dari virus, trojan, skrip berbahaya, dan makro berbahaya |
| Tindakan Phase Zero | Studi komparatif saja — **tidak menginstal paket, tidak mengaktifkan provider berbayar, tidak mengirim dokumen keluar** |

---

## 1. Perbandingan 4 Alternatif Strategi Pemindaian

| Parameter | 1. Layanan Internal (Wrapper Sendiri + Rule YARA/Hash) | 2. ClamAV Self-Hosted (Container Terisolasi di GCP Jakarta/On-Prem) | 3. Managed Cloud Scanning (mis. Cloud API/Defender/VT Enterprise) | 4. Layanan Keamanan Korporat Eksisting (SOC/EDR/Sandbox PT Angkasa Pura Indonesia) |
| --- | --- | --- | --- | --- |
| **Biaya Lisensi** | Tidak ada (internal) | **Gratis** (open-source GPLv2) | Ada (pay-per-scan / SaaS per bulan — **`PRICE NOT VERIFIED`**) | Umumnya sudah tercakup kontrak korporat (cek tim IT Security) |
| **Biaya Infrastruktur** | Rendah (reuse app server) | Sedang (Cloud Run/VM ≥ 2–4 GB RAM untuk `clamd` signature DB — **`ESTIMATE`**) | Rendah (serverless client) | Tidak ada / minimal (menggunakan infrastruktur eksisting) |
| **Biaya Operasional** | Tinggi untuk maintenance signature | Sedang (update `freshclam` otomatis + monitoring) | Rendah | Rendah–sedang (SLA internal SOC) |
| **Kebutuhan Pemeliharaan** | Tinggi & berisiko *false negative* | Sedang (otomatisasi container & alert DB signature basi) | Rendah (dikelola vendor) | Rendah (dikelola tim keamanan korporat) |
| **Kompatibilitas Platform** | Tinggi (Node.js) | Tinggi (sidecar/service HTTP/TCP `clamd` + bucket karantina GCP) | Tinggi (REST API) | Bervariasi (ICAP/REST/webhook — perlu verifikasi IT) |
| **Kerahasiaan Dokumen** | Sangat tinggi (lokal) | **Sangat tinggi** (file tidak keluar VPC/project perusahaan) | **Sedang–rendah** kecuali enterprise DPA & non-sharing (*hindari API publik yang membagikan sample!*) | **Sangat tinggi** (di dalam perimeter perusahaan) |
| **Lokasi Pemrosesan Data** | Internal | Dapat dipin di **`asia-southeast2` (Jakarta)** / on-prem | Bergantung region vendor (cek residensi data!) | Internal / region korporat Indonesia |
| **Persetujuan Perusahaan** | InfoSec | InfoSec & Infra (persetujuan biaya compute) | **Legal + InfoSec + DPO + PO (ketat)** | InfoSec / SOC koordinasi internal |
| **Dukungan Teknis** | Tim developer internal | Komunitas + tim infra internal | SLA vendor enterprise | Tim IT Security / SOC internal |
| **Ketersediaan Layanan** | Langsung namun **tidak memadai** sebagai AV utama | Cepat disiapkan pasca persetujuan VM/Cloud Run | Membutuhkan pengadaan & kontrak | Bergantung kesiapan API/antrean SOC |

---

## 2. Rekomendasi Teknis Bertahap (Prioritas Keamanan Data Perusahaan)

1. **Opsi Utama (Rekomendasi Jangka Menengah): Cek & Integrasikan Opsi 4 (Layanan Keamanan Korporat Eksisting)**
   - Ajukan pertanyaan ke Divisi IT Security / SOC PT Angkasa Pura Indonesia apakah sudah tersedia *malware scanning gateway*, *ICAP server*, atau *sandbox* korporat yang dapat dipanggil melalui jaringan privat. Jika tersedia, opsi ini memberi kepatuhan, residensi data, dan efisiensi biaya terbaik.
2. **Opsi Fallback Terbaik (Jika Opsi 4 Tidak Tersedia): Opsi 2 — ClamAV Self-Hosted Terisolasi (`asia-southeast2` / VPC Internal)**
   - Menjalankan pola **Two-Bucket Quarantine Architecture**:
     - Upload masuk ke path/bucket karantina (`quarantine/`).
     - Worker terisolasi (`clamd` + `freshclam` harian) memindai stream biner.
     - Hasil `CLEAN` → salin otomatis ke path resmi (`airports/CGK/documents/...`) + catat checksum & versi signature ke `audit_logs`.
     - Hasil `INFECTED` / `SCAN_FAILED` → tahan di karantina, blokir unduhan, catat insiden audit & notifikasi admin.
   - **Keunggulan**: tanpa biaya lisensi, tanpa mengirim dokumen rahasia ARFF ke pihak ketiga, mendukung *data residency* Indonesia.
3. **Opsi 3 (Managed Cloud Scanning)**: hanya dipertimbangkan bila organisasi menyetujui DPA/non-sharing tertulis dan biaya per-dokumen. **Dilarang keras** memakai layanan pemindai publik gratis (mis. unggah sample ke server publik) untuk dokumen internal/rahasia perusahaan.
4. **Opsi 1 (Rule Internal Saja)**: tetap dipertahankan sebagai **lapisan pertahanan tambahan** (*magic bytes*, blok ekstensi, validasi MIME, batas ukuran), tetapi **bukan pengganti** mesin antivirus.

---

## 3. Kesiapan Pemrosesan Format Dokumen (Bagian Terkait CR-002 Section 9)

| Format | Dukungan Upload Saat Ini | Ekstraksi Teks Saat Ini | Kebutuhan OCR | Metadata & Ref Halaman | Preservasi Struktur | Keterbatasan Utama | Pengembangan Berikutnya |
| --- | :---: | :---: | :---: | :---: | :---: | --- | --- |
| **PDF berbasis teks** | **Ya** | *Hanya `contentText` manual* | Tidak (kecuali gambar sisipan) | Ref halaman disiapkan di chunk; jumlah halaman belum otomatis | Sedang (parser regex Bab/Pasal) | Belum ada parser PDF biner (`pdf-parse`/Poppler) | Pasang parser PDF biner + pemeta halaman |
| **PDF hasil pindai** | **Ya** | **Tidak** (`OCR_REQUIRED`) | **WAJIB** (di luar CR-002 → **CR-003**) | Perlu hOCR/bbox | Rendah–sedang tanpa OCR layout | Terblokir `ISS-INT-03` | Evaluasi Tesseract/Cloud OCR pada CR-003 |
| **DOCX** | **Ya** | *Hanya `contentText` manual* | Tidak | Tidak otomatis | Tinggi (OOXML heading/tabel) | Belum ada parser OOXML (`mammoth`) | Integrasi parser DOCX (CR-002E/003) |
| **XLSX** | **Ya** | *Hanya `contentText` manual* | Tidak | Tidak (perlu sheet/row ref) | Sedang (tabel/sheet) | Rentan kehilangan konteks rumus/gabungan sel | Parser XLSX + serialisasi tabel terstruktur |
| **PPTX** | **Tidak** *(belum diizinkan)* | **Tidak** | Opsional (teks di gambar) | Slide ref belum ada | Sedang (per slide) | Ditolak di `storage.rules` & `server/config.ts` | Tambah MIME/ekstensi pada `CR-002A` jika disetujui |
| **PNG** | **Ya** | **Tidak** (`OCR_REQUIRED`) | **WAJIB** (jika berisi teks) | Dimensi/EXIF terbatas | Rendah | Tanpa OCR tidak dapat diindeks | OCR pada CR-003 |
| **JPEG** | **Ya** | **Tidak** (`OCR_REQUIRED`) | **WAJIB** (jika berisi teks) | Dimensi/EXIF terbatas | Rendah | Tanpa OCR tidak dapat diindeks | OCR pada CR-003 |

> **Sesuai Batasan CR-002:** **OCR tidak diimplementasikan pada CR-002** dan dialokasikan untuk pertimbangan pada **CR-003**.
