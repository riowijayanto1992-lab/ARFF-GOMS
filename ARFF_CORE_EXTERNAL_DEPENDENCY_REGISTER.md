# ARFF_CORE_EXTERNAL_DEPENDENCY_REGISTER.md
## Daftar Ketergantungan & Status Integrasi Eksternal

| Atribut | Nilai |
| --- | --- |
| Aplikasi | **ARFF CORE** — CGK / WIII |
| Tanggal Audit | 24 Desember 2026 |
| Kebijakan Keamanan | Tidak menampilkan API key, password, token, atau credential rahasia |
| Aktivasi Layanan Baru / Berbayar | **NOT AUTHORIZED** (tidak ada layanan baru diaktifkan) |

---

## Inventarisasi 9 Layanan & Integrasi Eksternal Stage 2 (+ Layanan Pendukung)

| No | Nama Layanan | Tujuan Penggunaan | Status Implementasi | Status Konfigurasi | Ketergantungan Eksternal | Kebutuhan Persetujuan | Potensi Biaya | Kebutuhan Pengembangan Lanjutan |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | **Generative AI Provider** (kandidat: Vertex AI / Gemini, Azure OpenAI, atau self-hosted) | Sintesis naratif jawaban pada ARFF Knowledge Assistant | **BLOCKED** (`UnconfiguredAiProvider` aktif sebagai default; `@google/genai` ada di `package.json` tetapi belum dihubungkan) | Belum dikonfigurasi untuk produksi (`aiProviderStatus: BLOCKED_PROVIDER_APPROVAL_REQUIRED`) | Kontrak penyedia, API key server-side, kebijakan residensi data | **Wajib** — Persetujuan tertulis Project Owner, Keamanan Informasi & Legal | **Ada** (pay-per-token atau GPU self-hosted; angka pasti menunggu kontrak/volume) | Implementasi adapter produksi, batas kuota/rate limit, logging metadata token, benchmark `AI-001..010` |
| 2 | **Embedding Provider** | Representasi vektor dokumen regulasi & kueri | **NOT STARTED** | Belum dikonfigurasi | Penyedia embedding & vector index | **Wajib** (terkait penyedia AI & residensi data) | **Ada** (pay-per-token / storage vektor) | Integrasi pipeline chunk embedding & indeks vektor |
| 3 | **Retrieval Augmented Generation (RAG)** | Jawaban AI berbasis sumber regulasi terverifikasi | **PARTIALLY COMPLETED** (retrieval deterministik + deteksi konflik + 4-tier provenance selesai; sintesis LLM **BLOCKED**) | Mode deterministik aktif tanpa LLM eksternal | Bergantung pada Generative AI & Embedding Provider | **Wajib** untuk aktivasi sintesis LLM | Mengikuti biaya AI & Embedding Provider | Integrasi hybrid retrieval (leksikal + vektor) & evaluasi halusinasi |
| 4 | **OCR Service** (mis. Cloud Vision / Document AI / Tesseract) | Ekstraksi teks dari PDF/gambar hasil pindai | **BLOCKED** (`ocrEngineStatus: BLOCKED_NOT_INSTALLED`) | Belum terinstal/terintegrasi | Binary OCR / API OCR eksternal | **Wajib** bila memakai layanan cloud berbayar | **Tidak ada** (self-hosted open-source) / **Ada** (cloud OCR per halaman) | Pipeline ekstraksi OCR, deteksi confidence score, verifikasi manusia |
| 5 | **Document Processing** | Validasi, chunking pasal/bab, checksum SHA-256, status job | **PARTIALLY COMPLETED** (chunking teks & checksum aktif; bypass karantina produksi dinonaktifkan oleh `IND-04`) | Aktif untuk teks terverifikasi di non-prod; produksi dibatasi oleh malware scanner & OCR | Bergantung pada Malware Scanner & OCR Service | Diperlukan untuk SOP validasi manual sementara (jika ada) | Tidak ada untuk logic internal | Parser PDF/DOCX penuh + orkestrasi antrean asinkron |
| 6 | **Semantic Search** | Pencarian makna lintas istilah/sinonim regulasi | **NOT STARTED** (pencarian terstruktur & leksikal aktif) | Belum dikonfigurasi | Embedding Provider & vector store | **Wajib** jika mengaktifkan layanan berbayar | Mengikuti Embedding Provider | Indeks hybrid BM25 + vector similarity |
| 7 | **Firebase Storage** | Penyimpanan berkas dokumen asli (PDF/DOCX/XLSX/gambar) | **PARTIALLY COMPLETED** (`storageRulesStatus: MANUAL_CONSOLE_ACTIVATION_REQUIRED`) | Draft `storage.rules` tersedia; **belum diaktivasi manual** di Firebase Console | Firebase Console → Storage → Rules | **Wajib** — Aktivasi manual & uji Rules Playground lintas-layanan `firestore.get()` | Mengikuti kuota & tarif Firebase Storage | Verifikasi dukungan `firestore.get()` terhadap DB ID bernama `ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3` |
| 8 | **Automated Document Scanning (Malware)** | Pemindaian virus/malware otomatis pada berkas unggahan | **BLOCKED** (`malwareScannerStatus: BLOCKED_NOT_INTEGRATED`) | `malwareScanningEnabled: false`; default status job `QUARANTINED` | ClamAV / layanan scanning cloud | **Wajib** (pemilihan layanan & biaya infrastruktur) | **Tidak ada** (ClamAV self-hosted + biaya compute) / **Ada** (API komersial) | Worker scanning asinkron, kebijakan karantina/pelepasan file teraudit |
| 9 | **Citation Verification** | Validasi bahwa sitasi merujuk ke chunk/pasal resmi aktual | **COMPLETED** (verifikasi deterministik aktif; sitasi palsu ditolak di `AI-009`) | Aktif di `knowledgeService.ts` | Tidak ada ketergantungan eksternal wajib untuk verifikasi eksistensi chunk | Diperlukan evaluasi berkala oleh SME ARFF setelah LLM aktif | Tidak ada (logic internal) | Uji silang akurasi klaim semantik (entailment) pasca aktivasi LLM |

### Layanan Pendukung Stage 1 (Inventarisasi Tambahan)
| Nama Layanan | Tujuan | Status Implementasi | Catatan |
| --- | --- | --- | --- |
| **SMTP Email Delivery** | Notifikasi undangan akun, reset kata sandi, persetujuan | **NOT STARTED** (`smtpDeliveryEnabled: false`, mode `manual_admin_only`) | Perlu persetujuan penyedia SMTP korporat & kredensial server-side |

---

## Catatan Kunci Lingkungan (Hanya Nama Variabel dari `.env.example`, Tanpa Nilai)
`GEMINI_API_KEY`, `APP_URL`, `ARFF_ADMIN_EMAIL`, `ARFF_ADMIN_PASSWORD`, `FIREBASE_PROJECT_ID`.

> Tidak ada secret, token, atau nilai credential yang ditampilkan dalam laporan ini.
