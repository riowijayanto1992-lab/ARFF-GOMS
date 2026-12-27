# ARFF CORE — `CR-002E` Parser Options Assessment

**Biaya Tambahan:** `USD 0` · **Instalasi pada Increment 0:** **TIDAK ADA**  
Semua evaluasi berbasis literatur teknis umum & kompatibilitas runtime Node.js/TypeScript sandbox (`2 vCPU`, `4 GB RAM`, `0 swap`, gVisor) — status pengujian performa/memori nyata ditandai **`UNVERIFIED`** hingga increment parser diotorisasi.

---

## 1. Perbandingan Opsi PDF

| Kriteria | `pdfjs-dist` (PDF.js — Mozilla) | `pdf-parse` | CLI Lokal (`pdftotext` / Poppler) |
| --- | --- | --- | --- |
| **Lisensi** | Apache-2.0 | MIT | GPL (biner sistem) |
| **Pemeliharaan** | Aktif & luas (Mozilla) | Pemeliharaan komunitas lebih jarang | Aktif (Poppler) |
| **Keamanan & Risiko** | Permukaan serangan parser kompleks; wajib `disableEval`, `isEvalSupported: false`, tanpa fetch eksternal, batas memori/halaman | Membungkus versi `pdf.js` lama (*known risk*: dependency usang bila tidak dipin/diperbarui) | Biner C/C++ (tidak terpasang di container sandbox) |
| **Kompatibilitas Runtime & TS** | Node.js ESM + tipe TS tersedia (*build legacy*) | Node.js, tipe TS via `@types` | Tidak tersedia di container *preview* |
| **Kualitas Ekstraksi & Page Locator** | **Sangat baik**: teks per halaman fisik, label halaman, koordinat/blok, metadata PDF, deteksi halaman kosong/gambar | Dasar: teks gabungan; pemetaan per halaman terbatas | Baik untuk teks polos, terbatas untuk struktur blok |
| **CPU / Memori / Footprint** | Sedang–Tinggi (footprint paket cukup besar; wajib uji di `4 GB` RAM) | Ringan–Sedang | Ringan (namun butuh biner OS) |
| **Jaringan / Privasi / Biaya** | Lokal 100%, tanpa egress, lisensi `$0` | Lokal 100%, tanpa egress, lisensi `$0` | Lokal 100%, butuh infra OS |
| **Rekomendasi** | **Kandidat Utama (Increment 2)** — dengan worker terisolasi & batas ketat | **Tidak direkomendasikan** (risiko PDF.js lama & locator lemah) | **Deferred** (tidak tersedia di sandbox) |

## 2. Perbandingan Opsi DOCX

| Kriteria | `mammoth` | OOXML Direct Extraction (`jszip`/`yauzl` + XML parser aman tanpa XXE) |
| --- | --- | --- |
| **Lisensi** | BSD-2-Clause | MIT / Apache-2.0 (tergantung library ZIP/XML) |
| **Fokus & Kualitas** | Konversi semantik ke HTML/teks mentah (headings, paragraf, tabel dasar) | **Kontrol penuh**: `word/document.xml`, header/footer, metadata `docProps/core.xml`, **deteksi macro `vbaProject.bin`**, **deteksi relasi eksternal (`_rels`)**, **batas ZIP bomb & kedalaman XML** |
| **Source Locator** | Terbatas (kehilangan index blok/tabel rinci setelah konversi teks polos) | **Sangat baik**: section, heading hierarchy, paragraph index, tabel & sel (tanpa mengarang nomor halaman!) |
| **Keamanan Parser** | Tidak mengekspos guardrail ZIP-bomb/macro eksplisit sebelum ekstraksi | **Lebih kuat**: pra-inspeksi ukuran dekompresi, jumlah entri, rasio kompresi, blokir `DOCTYPE`/XXE |
| **Kompatibilitas TS & Biaya** | Baik, lisensi `$0`, lokal | Baik, lisensi `$0`, lokal |
| **Rekomendasi** | Kandidat sekunder untuk pratinjau teks cepat | **Kandidat Utama (Increment 3)** — kontrol keamanan & source locator terbaik |

## 3. Perbandingan Opsi PPTX *(Desain Saja — Upload Tetap DISABLED)*

| Kriteria | OOXML Direct Extraction (ZIP + XML parser aman) | Library PPTX pihak ketiga |
| --- | --- | --- |
| **Kemampuan** | Jumlah slide, judul slide, teks per shape, *speaker notes* (`ppt/notesSlides/`), tabel, deteksi *embedded object* & *external rels*, deteksi `vbaProject.bin` | Bervariasi; banyak berfokus pada *generation* bukan *safe extraction* |
| **Source Locator** | Slide number + shape ID + notes reference deterministik | Kurang deterministik |
| **Keamanan & Biaya** | Bisa berbagi lapisan ZIP/XML defensif yang sama dengan DOCX (`$0`) | Footprint & risiko supply chain lebih besar |
| **Rekomendasi** | **Kandidat Utama (Increment 4 — sintetik saja)** dengan mesin keamanan OOXML yang sama | **Tidak direkomendasikan** |

## 4. Ringkasan Rekomendasi Teknologi *(Menunggu Persetujuan Dependency)*
- **PDF:** **`pdfjs-dist`** (legacy build, `isEvalSupported: false`, tanpa fetch eksternal, isolasi worker).
- **DOCX & PPTX:** **Shared Safe OOXML Extractor** (library ZIP streaming dengan batas ukuran/entri + parser XML tanpa DTD/XXE).
- *Catatan:* Seluruh pilihan masih **belum diinstal dan belum diuji di container (`UNVERIFIED`)**; penambahan paket npm pada Increment 2–4 memerlukan **persetujuan tertulis Project Owner**.
