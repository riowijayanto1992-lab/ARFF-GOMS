# CR_002_STORAGE_COST_ESTIMATION.md
## Estimasi Kapasitas Penyimpanan & Proyeksi Biaya (Non-Binding Planning)

| Atribut | Nilai |
| --- | --- |
| Bucket Aktual | `gen-lang-client-0975147263.firebasestorage.app` *(tipe baru pasca-Sept 2024)* |
| Status Billing | **Tidak diaktifkan** pada Phase Zero; tidak menjanjikan kuota gratis produksi |
| Basis Unit | **`1 GB = 1,000 MB`** (desimal) untuk kejelasan perencanaan |
| Status Tarif | Lihat kolom verifikasi masing-masing (tarif regional/enterprise dapat berubah) |

---

## 1. Tarif Referensi Resmi yang Diverifikasi

| Komponen | Region US (`us-central1`, `us-west1`, `us-east1`) — `*.firebasestorage.app` | Region Jakarta (`asia-southeast2`) — Standard Storage | Status Tarif |
| --- | --- | --- | :---: |
| **No-Cost Tier** | `5 GB-bulan` stored · `100 GB/bulan` egress · `5.000` Class A ops/bln · `50.000` Class B ops/bln *(hanya di 3 region US)* | **Tidak berlaku** (ditagih mulai GB ke-1) | **VERIFIED** (dokumentasi resmi Firebase Storage) |
| **Standard Storage (At-Rest)** | `~$0.020–$0.026 / GB-bulan` | **`$0.023 / GB-bulan`** | **VERIFIED (baseline)** — konfirmasi akhir di GCP Calculator |
| **Network Egress (Internet, Premium Tier)** | `~$0.12 / GB` *(0–1 TB/bln)* | **`~$0.12 / GB`** *(ESTIMATE baseline Premium Tier)* | **`ESTIMATE` / verifikasi region** |
| **Standard Network Tier Egress** | — | **`~$0.085 / GB`** *(bila dikonfigurasi)* | **`ESTIMATE`** |
| **Class A / Class B Operations** | Di atas kuota gratis US: sesuai tarif GCS standar | Sesuai tarif GCS `asia-southeast2` | **`PRICE NOT VERIFIED`** |
| **Firestore `firestore.get()` dari Rules & Indeks Chunk** | Mengikuti tarif Firestore | Mengikuti tarif Firestore (`ai-studio-arffgomscgk-...`) | **`PRICE NOT VERIFIED`** |
| **Compute Malware Scanner (ClamAV) / OCR / AI** | Terpisah | Terpisah (compute + egress internal) | **`PRICE NOT VERIFIED`** |

> *Catatan Penting:* PPN, kurs USD/IDR, kontrak enterprise PT Angkasa Pura Indonesia, dan diskon committed-use **tidak** dimasukkan dalam estimasi ini.

---

## 2. Asumsi Faktor Pengali Kapasitas (**ASUMSI PERENCANAAN**)

| Komponen | Faktor Pengali terhadap Ukuran Asli (`Original`) | Dasar Asumsi |
| --- | :---: | --- |
| **Original Document** | `1.00×` | `Jumlah Dokumen × Rata-rata Ukuran` |
| **Historical Versions** | `+1.50×` | Rata-rata 1,5 revisi historis immutable per dokumen |
| **Extracted Text** | `+0.02×` | Teks murni rata-rata ~2% dari ukuran berkas biner |
| **OCR Output** | `+0.05×` | Rata-rata ~5% (hOCR/JSON + teks; untuk PDF scan penuh dapat >10%) |
| **Index & Metadata** | `+0.08×` | Chunk, metadata, relasi (belum termasuk vector embedding!) |
| **Backup (1× Salinan Terpisah)** | `+1.00×` | 1× salinan cadangan snapshot / export arsip |
| **Total Penyimpanan (Tanpa Backup)** | **`2.65×`** | Subtotal aktif + historis + teks + OCR + indeks |
| **Total Penyimpanan (Termasuk Backup)** | **`3.65×`** | Total kapasitas terencana termasuk cadangan |
| **Network Egress / Bulan** | **`1.25×`** | Asumsi ~50% dari pool `Original + Historical` (`2.50×`) diunduh setiap bulan |

---

## 3. Matriks Estimasi Kapasitas (GB)

| Skenario | Avg Size | Original (`1×`) | Hist. (`1.5×`) | Text+OCR+Idx (`0.15×`) | Backup (`1×`) | **Total Storage (`3.65×`)** | **Est. Egress/bln (`1.25×`)** |
| --- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **A (100 doc)** | 5 MB | 0.50 GB | 0.75 GB | 0.08 GB | 0.50 GB | **1.83 GB** | 0.63 GB |
| **A (100 doc)** | 10 MB | 1.00 GB | 1.50 GB | 0.15 GB | 1.00 GB | **3.65 GB** | 1.25 GB |
| **A (100 doc)** | 25 MB | 2.50 GB | 3.75 GB | 0.38 GB | 2.50 GB | **9.13 GB** | 3.13 GB |
| **B (500 doc)** | 5 MB | 2.50 GB | 3.75 GB | 0.38 GB | 2.50 GB | **9.13 GB** | 3.13 GB |
| **B (500 doc)** | 10 MB | 5.00 GB | 7.50 GB | 0.75 GB | 5.00 GB | **18.25 GB** | 6.25 GB |
| **B (500 doc)** | 25 MB | 12.50 GB | 18.75 GB | 1.88 GB | 12.50 GB | **45.63 GB** | 15.63 GB |
| **C (1.000 doc)** | 5 MB | 5.00 GB | 7.50 GB | 0.75 GB | 5.00 GB | **18.25 GB** | 6.25 GB |
| **C (1.000 doc)** | 10 MB | 10.00 GB | 15.00 GB | 1.50 GB | 10.00 GB | **36.50 GB** | 12.50 GB |
| **C (1.000 doc)** | 25 MB | 25.00 GB | 37.50 GB | 3.75 GB | 25.00 GB | **91.25 GB** | 31.25 GB |
| **D (5.000 doc)** | 5 MB | 25.00 GB | 37.50 GB | 3.75 GB | 25.00 GB | **91.25 GB** | 31.25 GB |
| **D (5.000 doc)** | 10 MB | 50.00 GB | 75.00 GB | 7.50 GB | 50.00 GB | **182.50 GB** | 62.50 GB |
| **D (5.000 doc)** | 25 MB | 125.00 GB | 187.50 GB | 18.75 GB | 125.00 GB | **456.25 GB** | 156.25 GB |

---

## 4. Estimasi Biaya Bulanan Storage + Egress Saja (**`ESTIMATE` — Jakarta `asia-southeast2`**)

*Menggunakan baseline **`$0.023 / GB-bln`** Storage + **`$0.12 / GB`** Egress Premium Tier (tanpa kuota gratis karena Jakarta; **di luar** Firestore ops, Class A/B ops, malware scanner compute, OCR, AI, dan pajak):*

| Skenario | Avg Size | Est. Storage / bln | Est. Egress / bln | **Subtotal Est. / bln (USD)** |
| --- | :---: | :---: | :---: | :---: |
| **A (100 doc)** | 5 MB | $0.04 | $0.08 | **$0.12** |
| **A (100 doc)** | 10 MB | $0.08 | $0.15 | **$0.23** |
| **A (100 doc)** | 25 MB | $0.21 | $0.38 | **$0.59** |
| **B (500 doc)** | 5 MB | $0.21 | $0.38 | **$0.59** |
| **B (500 doc)** | 10 MB | $0.42 | $0.75 | **$1.17** |
| **B (500 doc)** | 25 MB | $1.05 | $1.88 | **$2.93** |
| **C (1.000 doc)** | 5 MB | $0.42 | $0.75 | **$1.17** |
| **C (1.000 doc)** | 10 MB | $0.84 | $1.50 | **$2.34** |
| **C (1.000 doc)** | 25 MB | $2.10 | $3.75 | **$5.85** |
| **D (5.000 doc)** | 5 MB | $2.10 | $3.75 | **$5.85** |
| **D (5.000 doc)** | 10 MB | $4.20 | $7.50 | **$11.70** |
| **D (5.000 doc)** | 25 MB | $10.49 | $18.75 | **$29.24** |

---

## 5. Kesimpulan Perencanaan Biaya
1. **Biaya penyimpanan murni sangat rendah**, bahkan pada Skenario D (5.000 doc × 25 MB = `456.25 GB` total → ~$10.49/bln).
2. **Penggerak biaya utama adalah Network Egress** (bila frekuensi unduh tinggi) serta **komponen non-storage** seperti compute scanner malware (ClamAV VM/Cloud Run), OCR cloud (bila dipilih), dan LLM API (pada CR mendatang).
3. **Wajib pasang Budget Alert & Quota** di GCP sebelum billing produksi diaktifkan.
