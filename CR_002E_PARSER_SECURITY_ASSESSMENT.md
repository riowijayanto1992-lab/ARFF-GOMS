# ARFF CORE — `CR-002E` Parser Security & Resource Protection Assessment

**Status:** Desain Pengamanan (`Increment 0`) · Nilai batas awal ditandai sebagai **usulan konservatif berbasis kapasitas container preview (`2 vCPU`, `4096 MB RAM`, `0 swap`)** — wajib dituning lewat benchmark Increment 2–4.

---

## 1. Evaluasi 19 Ancaman Parser

| # | Ancaman | Mitigasi Rancangan Wajib |
| --- | --- | --- |
| 1 | Malformed PDF | Parsing di worker terisolasi, tangkap error terstruktur, kembalikan `FAILED` tersanitasi |
| 2 | Corrupted DOCX | Validasi struktur ZIP central directory & XML wajib (`word/document.xml`) sebelum parse |
| 3 | Corrupted PPTX | Validasi struktur ZIP & `ppt/presentation.xml` sebelum parse |
| 4 | Embedded executable content | Blokir/abaikan binari tertanam (`word/embeddings/*`, `ppt/embeddings/*`), laporkan `missingContentIndicators` |
| 5 | Malicious XML | Parser XML tanpa evaluasi kode, nonaktifkan `processEntities` |
| 6 | XML External Entity (XXE) | **Tolak keras** seluruh `<!DOCTYPE` dan `<!ENTITY`; nonaktifkan resolusi entitas eksternal |
| 7 | ZIP bomb | Pra-inspeksi ukuran terkompresi, total ukuran dekompresi, dan rasio kompresi maksimum sebelum ekstraksi penuh |
| 8 | Excessive decompression | Ekstraksi streaming dengan counter byte kumulatif; hentikan segera bila melampaui batas |
| 9 | Excessive XML nesting | Batas kedalaman node XML; tolak bila melampaui ambang |
| 10 | Embedded macro content | Deteksi entri `vbaProject.bin` / `vbaData.xml` / macro rels → tolak & kembalikan peringatan keamanan |
| 11 | Password-protected document | Deteksi flag proteksi PDF/OOXML → status `PASSWORD_PROTECTED` (bukan crash, bukan `CLEAN`) |
| 12 | Encrypted document | Deteksi stream terenkripsi → status `ENCRYPTED` (tetap tidak diproses) |
| 13 | External resource fetching | Nonaktifkan seluruh resolusi URL/HTTP/file pada parser (`isEvalSupported: false`, tanpa external rel fetch) |
| 14 | Parser timeout | Batas waktu keras + `AbortSignal` / terminasi worker thread |
| 15 | Memory exhaustion | Jalankan di worker terpisah dengan batas heap; hindari memuat seluruh dekompresi ZIP ke memori sekaligus |
| 16 | CPU exhaustion | Batas konkurensi worker (`maxConcurrentJobs`) & timeout per dokumen |
| 17 | File replacement during extraction | Re-verifikasi `sourceFileSha256` & status `CLEAN` tepat sebelum menyimpan hasil ekstraksi |
| 18 | Unauthorized extraction | Wajib RBAC + `airportScope` (`CGK`) + real `CLEAN` clearance (`CR-002C/D`) |
| 19 | Extracted content leakage | Dilarang mencetak teks dokumen di log/error/audit; wariskan klasifikasi `L1–L4` ke seluruh hasil & chunk |

## 2. Batas Sumber Daya Awal (Usulan Konservatif — *Perlu Benchmark Increment 2–4*)
- *Maks. ukuran file input:* **`50 MB`** (selaras `shared/storagePolicy.ts`).
- *Maks. waktu proses per dokumen:* diusulkan sebagai **configurable** (`timeoutMs` terpisah dari `5000 ms` scanner; nilai final ditetapkan lewat benchmark file sintetis PDF/DOCX/PPTX pada sandbox `2 vCPU / 4 GB RAM`).
- *Maks. total ukuran dekompresi arsip OOXML:* **configurable** (disesuaikan agar rasio dekompresi ekstrem & ledakan RAM di `4 GB / 0 swap` ditolak sebelum buffer dialokasikan penuh).
- *Maks. jumlah entri arsip & kedalaman XML:* **configurable** dan ditolak *fail-closed* bila terlampaui.
- *Maks. ukuran output teks terstruktur:* **configurable** untuk mencegah pembengkakan memori dan batas dokumen Firestore.
- **Prinsip utama:** Tidak ada angka SLA final yang diklaim terverifikasi sebelum benchmark Increment 2–4 dijalankan.
