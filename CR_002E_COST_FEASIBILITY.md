# ARFF CORE — `CR-002E` Cost & No-Billing Feasibility

**Anggaran Tambahan:** **`USD 0`** · Tanpa billing, tanpa Blaze Plan, tanpa API berbayar, tanpa parser/OCR cloud, tanpa vector DB eksternal.

| Kategori | Opsi | Biaya Lisensi | Biaya Komputasi / Infra | Catatan Jujur |
| --- | --- | --- | --- | --- |
| **Gratis & Lokal (Increment 1–7 Sintetis)** | Kontrak netral-vendor, `pdfjs-dist` (Apache-2.0), safe OOXML extractor (MIT/Apache-2.0) | **`$0`** (open-source) | Berjalan di komputasi *preview* yang ada (`2 vCPU`, `4 GB` RAM, `0` swap) | **Belum diinstal / belum dibenchmark**; file besar/kompleks dapat membebani RAM `4 GB` tanpa swap |
| **Gratis Lisensi, Butuh Infrastruktur Produksi** | Worker ekstraksi terisolasi & Tesseract OCR (`CR-003`) | `$0` (open-source) | **Berbayar** saat produksi (RAM/CPU worker terpisah, Storage objek hasil ekstraksi) | Jangan diasumsikan gratis untuk beban operasional penuh |
| **Berbayar (`NOT AUTHORIZED`)** | Cloud OCR API, managed parser API, AI Provider synthesis, vector DB terkelola | Berbayar | Berbayar (Blaze Plan + kuota) | **Ditunda** sampai persetujuan anggaran & legal |

**Kesimpulan:** Tahap desain (`Inc. 0`) dan pengembangan sintetik bertahap (`Inc. 1–6`) layak dirancang dengan **`USD 0`** lisensi, namun **penambahan paket npm pada Increment 2–4 tetap memerlukan persetujuan tertulis Project Owner** dan pemrosesan dokumen aktual tetap **terblokir** oleh belum tersedianya *real malware scanner* (`CR-002D`).
