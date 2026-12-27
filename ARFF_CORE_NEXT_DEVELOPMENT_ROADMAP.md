# ARFF_CORE_NEXT_DEVELOPMENT_ROADMAP.md
## Rekomendasi Peta Jalan Pengembangan Berikutnya (Prioritas Penyelesaian Stage 2)

| Atribut | Nilai |
| --- | --- |
| Status Dokumen | **REKOMENDASI — BELUM DIIMPLEMENTASIKAN** |
| Fokus Utama | Menutup seluruh blocker produksi Stage 1–2 dan memaksimalkan nilai tata kelola ARFF CORE |

---

## Peta Jalan Evaluasi 14 Area

| No | Area Pengembangan | Kondisi Aktual | Pekerjaan yang Tersisa | Manfaat Bisnis | Prioritas | Ketergantungan | Kompleksitas | Potensi Biaya | Kriteria Penerimaan |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | **Regulatory Document Registration** | UI + API + SHA-256 + Firestore selesai | Pengisian korpus regulasi resmi & unggah biner via Storage produksi | Sentralisasi regulasi CGK tunggal | **P0** | Aktivasi `storage.rules`, malware scan | Rendah–Sedang | Rendah (storage) | Dokumen PDF resmi terdaftar, checksum tervalidasi, tersimpan di Storage & Firestore |
| 2 | **Regulatory Document Validation** | Workflow `SUBMITTED → UNDER_REVIEW → APPROVED/PUBLISHED` aktif | Pengesahan peran validator resmi & SOP validasi berkala | Akuntabilitas hukum & pencegahan regulasi kedaluwarsa | **P1** | Pengesahan matriks RBAC | Rendah | Tidak ada | Jejak validasi 100% teraudit dan disetujui otoritas resmi |
| 3 | **SOP Approval Workflow** | Alur lengkap + Separation of Duties teruji (`SOP-001..008`) | Penetapan pemilik proses & pejabat penyetuju definitif + notifikasi email | Mempercepat revisi SOP tanpa risiko self-approval | **P1** | SMTP optional, RBAC resmi | Rendah | Rendah (jika SMTP) | Minimal 1 siklus SOP resmi CGK terbit melalui approval berjenjang |
| 4 | **Document Processing Engine** | Chunking teks & status job aktif; default karantina aktif | Parser PDF/DOCX penuh, antrean asinkron, dan integrasi malware scanner | Eliminasi input manual teks regulasi panjang | **P0** | Malware scanner (`ClamAV`/cloud), Storage | Tinggi | Rendah–Sedang | Berkas PDF/DOCX terunggah dipindai, diekstrak, di-chunk, dan teraudit otomatis |
| 5 | **OCR Integration** | **BLOCKED** (`BLOCKED_NOT_INSTALLED`) | Integrasi Tesseract self-hosted atau cloud OCR dengan confidence score | Membuka arsip PDF/SK hasil pindai lama | **P1** | Pemilihan engine & infra | Sedang–Tinggi | 0 (OSS) / Pay-per-page (cloud) | PDF hasil pindai terbaca akurat dan memiliki jalur tinjauan manusia |
| 6 | **Knowledge Indexing** | Indeks teks/metadata terstruktur aktif | Penambahan indeks hybrid (BM25 + vector embedding bila disetujui) | Presisi pencarian pada ratusan regulasi | **P1** | Processing engine, OCR, Embedding | Sedang | Rendah–Sedang | Semua regulasi & SOP `PUBLISHED` otomatis terindeks tanpa duplikasi |
| 7 | **Intelligent Search** | Pencarian multi-filter & sitasi aktif (`SRC-001..007`) | Evaluasi semantic search lintas sinonim + tuning ranking Bahasa Indonesia | Menemukan pasal relevan dalam hitungan detik | **P1** | Knowledge Indexing, korpus CGK | Sedang | Rendah–Sedang | Uji relevansi oleh SME ARFF mencapai target akurasi top-5 |
| 8 | **AI Knowledge Assistant** | UI 4-tier selesai; sintesis LLM **BLOCKED** (`UnconfiguredAiProvider`) | Aktivasi adapter produksi, batas kuota/rate limit, logging token | Ringkasan lintas regulasi yang cepat & tetap terikat sumber | **P1** | Persetujuan AI Provider, InfoSec & Legal | Sedang | Pay-per-token / GPU | Jawaban memisahkan Fakta Sumber, Analisis AI, Rekomendasi & lulus `AI-001..010` |
| 9 | **Retrieval Augmented Generation (RAG)** | Retrieval deterministik & anti-prompt-injection aktif | Hubungkan hybrid retrieval ke LLM terotorisasi dengan grounding ketat | Menekan halusinasi & menjaga kepatuhan sumber | **P1** | AI Provider, Embedding, Indexing | Tinggi | Mengikuti AI/Embedding | 0 sitasi fiktif; jawaban tidak bersumber ditolak secara jujur |
| 10 | **Citation Verification** | Verifikasi eksistensi chunk deterministik selesai (`AI-009`) | Uji silang konsistensi klaim semantik (entailment) pasca LLM aktif | Kepercayaan penuh pengguna terhadap jawaban | **P1** | RAG aktif | Sedang | Tidak ada–Rendah | Setiap klaim kunci tertaut ke nomor dokumen, versi, halaman, & pasal valid |
| 11 | **Regulatory Change Analysis** | Perbandingan struktural (`ADDED/MODIFIED/DELETED/RETAINED/RELOCATED`) aktif | Uji pada dokumen regulasi aktual multi-bab & interpretasi semantik opsional | Mempercepat gap analysis perubahan ICAO/KP/PR | **P2** | Korpus versi regulasi aktual | Sedang | Rendah | Laporan perbandingan disetujui tim kepatuhan ARFF |
| 12 | **Knowledge Governance** | Aturan dasar status & dokumen terbatas aktif | Kebijakan retensi, jadwal tinjauan ulang berkala, dashboard kepatuhan | Menjaga kualitas KB jangka panjang | **P2** | SOP tata kelola internal | Rendah–Sedang | Tidak ada | Siklus review berkala berjalan dan teraudit |
| 13 | **Human Validation Workflow** | Tinjauan hasil perbandingan & feedback asisten tersedia | Eskalasi formal ketika feedback ditandai `needs_review` / `inaccurate` | Menutup umpan balik akurasi secara sistematis | **P2** | Knowledge Governance | Rendah–Sedang | Tidak ada | Setiap laporan ketidakakuratan memiliki SLA tindak lanjut & status penyelesaian |
| 14 | **AI Quality Evaluation** | Skema rating dasar tersedia | Dataset benchmark emas ARFF CGK (Q&A resmi) + evaluasi berkala | Pengawasan objektif sebelum & sesudah upgrade model | **P2** | AI Provider aktif, SME ARFF | Sedang | Rendah | Skor akurasi sitasi & grounding terdokumentasi per versi prompt/model |

---

## Urutan Eksekusi yang Disarankan (Setelah Persetujuan PO)
1. **Gelombang 0 (Tata Kelola & Quick Fixes)**: Sinkronisasi Git resmi, tanda tangan matriks RBAC, perbaikan tautan `/roles` & `settings.read`, penyelarasan 3 pesan error allowlist (`authService.ts`) & keputusan `metadata.json`, pembersihan PNG `1.6 MB` dari `public/assets/aistudio/`, dan aktivasi manual `storage.rules`.
2. **Gelombang 1 (Pipeline Dokumen Aman)**: Integrasi Malware Scanning (`ClamAV`/cloud), parser PDF/DOCX penuh, OCR Service, dan pengisian/validasi korpus regulasi & SOP resmi ARFF CGK.
3. **Gelombang 2 (AI & Hybrid RAG Terkendali)**: Setelah persetujuan tertulis penyedia AI, residensi data, dan anggaran — aktifkan Embedding, Hybrid Search, adapter `AiProvider` produksi, dan benchmark evaluasi kualitas `AI-001..010`.
4. **Gelombang 3 (Optimasi & Skalabilitas)**: Code splitting `React.lazy`, konversi gambar hero ke WebP, integrasi SMTP, Playwright visual CI (`320px–1920px`), dan pengujian `axe-core`.

---

## Registrasi Usulan Pengembangan Masa Depan — `CR-AEP-001`

| Atribut | Nilai |
| --- | --- |
| ID Usulan | **`CR-AEP-001`** |
| Judul | **AI Emergency Exercise Planning, Simulation & Evaluation System** |
| Status | **`PROPOSED — NOT AUTHORIZED`** (registrasi roadmap saja; tidak ada implementasi) |
| Cakupan Masa Depan | AI Scenario Generator, Emergency Scenario Master Database, Master Scenario Events List (MSEL), Exercise Objective Generator, Exercise Simulation, Exercise Evaluation, AI After Action Report, Corrective Action Management, Regulatory Knowledge Integration, Exercise Intelligence Dashboard |
| Ketergantungan Wajib | Verified Regulatory Knowledge Base, Approved AEP & SOP sources, AI governance, Security clearance, Human review & approval |
| Pembatasan Saat Ini | Jangan mengimplementasikan fitur `CR-AEP-001`, jangan mengubah menu Latihan Darurat, dan jangan mengaktifkan AI Provider sebelum otorisasi tertulis Project Owner |
