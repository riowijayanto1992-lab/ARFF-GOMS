# CR_002_PROJECT_OWNER_DECISION.md
## Lembar Keputusan Project Owner — CR-002 Phase Zero

> **Status Saat Ini:** Menunggu keputusan tertulis Project Owner. **CR-002A s.d. CR-002F belum dimulai.**

---

## Daftar Keputusan Wajib Sebelum Memulai CR-002A

| No | Poin Keputusan | Pilihan / Opsi | Dampak Utama | Keputusan PO |
| :---: | --- | --- | --- | --- |
| **1** | **Sinkronisasi Repositori Git Resmi (`ISS-DOC-01`)** | ☐ Sinkronkan sebelum `CR-002A` · ☐ Tunda | Wajib untuk rollback aman & audit perubahan kode | `PENDING` |
| **2** | **Region & Paket Firebase Storage (`ISS-INT-04`)** | ☐ Jakarta `asia-southeast2` (Blaze, tanpa free tier) · ☐ US (`us-central1`, ada free tier terbatas) · ☐ Cek Console dulu | Residensi data Indonesia vs biaya mulai GB ke-1 | `PENDING` |
| **3** | **Pemisahan Lingkungan Dev vs Prod Storage** | ☐ Buat project/bucket terpisah · ☐ Satu bucket sementara non-prod | Isolasi keamanan sebelum dokumen resmi diunggah | `PENDING` |
| **4** | **Batas Ukuran Maksimum Unggahan** | ☐ `10 MB` · ☐ `25 MB` · ☐ `50 MB` | Menyelaraskan `storage.rules` vs `firestore.rules` & config | `PENDING` |
| **5** | **Dukungan Format `.pptx`** | ☐ Izinkan `.pptx` · ☐ Tetap tolak | Memengaruhi materi pelatihan/presentasi | `PENDING` |
| **6** | **Persetujuan Taksonomi 7 Kelompok Dokumen (`CR-002B`)** | ☐ Setuju sesuai `CR_002_DOCUMENT_CLASSIFICATION.md` · ☐ Revisi | Dasar filter & klasifikasi pustaka | `PENDING` |
| **7** | **Persetujuan Usulan 4 Tingkat Kerahasiaan** | ☐ Setuju (`PUBLIC/INTERNAL/RESTRICTED/CONFIDENTIAL`) · ☐ Sesuaikan kebijakan korporat | Mengatur hak akses, OCR & kelayakan sumber AI | `PENDING` |
| **8** | **Pilihan Layanan Pemindaian Malware (`ISS-INT-02`)** | ☐ Cek SOC Korporat dulu (Opsi 4) · ☐ ClamAV Self-Hosted (Opsi 2) · ☐ Managed Cloud (Opsi 3) | Prasyarat lepas karantina produksi & anggaran infra | `PENDING` |
| **9** | **Izin Penambahan Dependency Parser Non-OCR (`CR-002E`)** | ☐ Izinkan pada `CR-002E` · ☐ Tunda ke CR-003 | Ekstraksi otomatis PDF teks/DOCX/XLSX (tanpa OCR) | `PENDING` |
| **10** | **Pengesahan Matriks RBAC (`ISS-DOC-02`) & Uji Visual (`ISS-VER-01`)** | ☐ Disahkan / Selesai diuji · ☐ Dalam proses | Prasyarat penerimaan Stage 1 penuh | `PENDING` |
| **11** | **Otorisasi Ruang Lingkup Eksekusi Berikutnya** | ☐ Hanya `CR-002A` · ☐ `CR-002A + CR-002B` · ☐ Revisi perencanaan | Tidak ada implementasi otomatis tanpa centang ini | `PENDING` |

---

## Blok Otorisasi

| Jabatan | Nama | Tanda Tangan | Tanggal | Catatan |
| --- | --- | --- | --- | --- |
| Project Owner / ARFF Manager | ____________________ | ______________ | ____/____/2026 | |
| Information Security / IT Infra | ____________________ | ______________ | ____/____/2026 | |
