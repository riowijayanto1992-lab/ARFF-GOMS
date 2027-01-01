# ARFF CORE — CR-SDR-001
## DELIVERABLE 5: AI & DOCUMENT GENERATION FEASIBILITY (`SDR-00`)

---

## 1. Status Kesiapan AI & Generator Saat Ini (Audit Faktual)

| Komponen | Kondisi Aktual di Codebase | Biaya Saat Ini | Celah Utama (Gap) |
| --- | --- | --- | --- |
| **SDK AI (`@google/genai`)** | Tercantum di `package.json` (`^2.4.0`), **0 import** di `server/`, `src/`, `shared/`. | USD 0 | Belum ada adapter server-side aktif; menunggu persetujuan Owner & kebijakan biaya/privasi data. |
| **Governance Adapter AI** | `UnconfiguredAiProvider` aktif di `aiProvider.ts` & `aepScenarioProviders.ts`. | USD 0 | Sintesis naratif generatif mengembalikan `BLOCKED_PROVIDER_APPROVAL_REQUIRED`. |
| **Deterministic Provider** | `DeterministicSyntheticProvider` (`aepScenarioProviders.ts`) aktif untuk draf skenario. | USD 0 | Hanya mencakup skenario latihan; belum diperluas ke ringkasan feed, kajian, atau slide deck. |
| **RAG & Sitasi** | `knowledgeService.ts` punya chunking struktural (`BAB`/`Pasal`/`Halaman`), pencarian leksikal, filter `isHistorical`/`isRestricted`, & `PROMPT_INJECTION_PATTERNS`. | USD 0 | Belum ada *semantic/vector embeddings* untuk pertanyaan sinonim/parafrase lintas Bahasa Indonesia–Inggris. |
| **Ekstraksi Dokumen Masuk** | `pdfExtractionAdapter.ts`, `docxExtractionAdapter.ts`, `pptxExtractionAdapter.ts` + worker terisolasi (`CR-002E`). | USD 0 | OCR dokumen hasil pindaian (`OCR_REQUIRED`) belum terpasang; scan malware produksi menunggu `INFRA-MALWARE-01`. |
| **Generator Dokumen Keluar (`PPTX`, `DOCX`, `XLSX`, `PDF`)** | **Belum ada** (0 library penulis OOXML/PDF di `package.json`; hanya ekspor CSV & `window.print()`). | USD 0 | Perlu arsitektur *Document Studio* berbasis template & paket writer terbuka (lazy-loaded). |

---

## 2. Kelayakan AI pada Anggaran **`USD 0`** vs Opsi Lanjutan

| Kapabilitas | Jalur **USD 0** (Tanpa Billing / API Eksternal) | Jalur Opsional Berizin (Memerlukan Persetujuan Owner & Anggaran) | Rekomendasi |
| --- | --- | --- | --- |
| **RAG Retrieval & Sitasi** | **FEASIBLE (100%)** — keyword/BM25/TF-IDF lokal + sinonim domain ARFF (*PKP-PK/ARFF, busa/foam, kategori*) di atas `KnowledgeChunk` terverifikasi. | Vector embeddings cloud (mis. Gemini Embeddings / pgvector) untuk pencarian semantik lintas bahasa. | Mulai dari **Hybrid Lexical USD 0**, sediakan `EmbeddingProvider` pasif. |
| **Ringkasan & Kartu Feed** | **FEASIBLE (Deterministik)** — ekstraksi kalimat inti terstruktur + template 3 poin TL;DR dari teks tervalidasi (kurasi manusia). | Ringkasan otomatis berbasis LLM server-side dengan *human approval* (SoD). | **Deterministik USD 0** dahulu agar nol risiko halusinasi. |
| **Tanya-Jawab Asisten AI** | **FEASIBLE (Extractive QA)** — jawaban menyusun kutipan terverifikasi (`KETENTUAN_SUMBER`) + template implikasi terpisah (`BELUM_TERVERIFIKASI`). | Sintesis generatif LLM (mis. `@google/genai` server-side proxy) dengan guard sitasi ketat & kuota harian. | Aktifkan *Extractive Mode* dulu; LLM hanya setelah `OD-SDR-04` disetujui. |
| **Exercise / Safety / Planning Intelligence** | **FEASIBLE (Template + Rule Engine)** — reuse `DeterministicSyntheticProvider`, matriks risiko & `opsReadiness` deterministik. | Asisten penyusun narasi AAR, analisis akar masalah & kajian komparatif berbasis LLM. | Optimalkan mesin deterministik existing di `CR-AEP-001` & `CR-OPS-001`. |
| **OCR Dokumen Pindaian** | **TERBATAS** — hanya `contentText` manual; OCR penuh membutuhkan binary/layanan eksternal. | Cloud OCR / Tesseract server container. | Tetap ditandai `OCR_REQUIRED` hingga infrastruktur disetujui. |

> **Kebijakan Keamanan AI Wajib:** Tanpa persetujuan tertulis Project Owner, **dilarang** mengirim dokumen korporat `L3_RESTRICTED` / `L4_CONFIDENTIAL` atau data aktual `CGK` ke endpoint AI eksternal mana pun.

---

## 3. Kelayakan *AI Document Studio* — Output Editable `PPTX`, `DOCX`, `XLSX`, `PDF`

Semua format target dapat dibangun sebagai **open-source, lazy-loaded (0 beban pada eager bundle `< 500 kB`)**, dengan pemisahan ketat antara **Intermediate Document Model (JSON kanonis)** dan **Format Renderer**:

| Format | Kelayakan Editable | Kandidat Teknis (Baru di CR Terpisah — **Belum Diinstal**) | Catatan Ukuran Bundle & Keamanan |
| --- | --- | --- | --- |
| **`DOCX`** | Editable penuh (Word/LibreOffice/Google Docs) | `docx` (library MIT, pure JS) | Lazy chunk (~120–180 kB gz); sanitasi XML teks wajib; tanpa makro (`.docm` ditolak). |
| **`PPTX`** | Editable penuh (slide, shape, tabel, catatan pembicara) | `pptxgenjs` (MIT, pure JS) | Lazy chunk (~100–160 kB gz); template korporat navy/turquoise `#0B1F3A` / `#00C8C8`. |
| **`XLSX`** | Editable penuh (sheet, rumus aman, filter, gaya tabel) | `exceljs` atau builder OOXML minimal (waspada CVE/audit) | Lazy chunk; wajib formula-injection neutralization (reuse `escapeCsvCell` logic). |
| **`PDF`** | Cetak & arsip resmi siap bagikan (read-only) | `pdf-lib` / `@media print` browser native (`USD 0`, 0 dependency!) | Tahap awal gunakan **Print-to-PDF native browser** (0 dependency, 0 kB bundle); `pdf-lib` opsional nanti. |

### Arsitektur *Document Studio* Hemat Biaya & Zero Vendor Lock-In
1. Setiap modul (*Feed*, *Assistant*, *Exercise*, *Safety*, *Planning*) memancarkan **Canonical Studio Draft JSON** (judul, klasifikasi `L1–L4`, metadata sumber & SHA-256, bagian/slide/tabel, label `SYNTHETIC`/`DRAFT`/`VERIFIED`).
2. Pengguna dapat **mengedit draf JSON/outline di UI Studio** sebelum ekspor.
3. Renderer spesifik format (`renderDocx`, `renderPptx`, `renderXlsx`, `renderPdf`) dimuat lewat `dynamic import()` hanya saat tombol unduh ditekan.
4. Setiap file keluaran otomatis menyertakan **halaman/sheet sitasi sumber & disclaimer tata kelola**.
