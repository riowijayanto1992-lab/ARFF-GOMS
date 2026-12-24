# ARFF_CORE_STAGE_2_FUNCTIONAL_STATUS.md
## Status Integritas Fungsional Stage 2 — Regulatory & Knowledge Platform

| Atribut | Nilai |
| --- | --- |
| Cakupan | 5 Modul Utama Regulatory & Knowledge Platform |
| Referensi Arsitektur | `server/routes/regulatoryRoutes.ts`, `sopRoutes.ts`, `knowledgeRoutes.ts` |
| Basis Pengujian Otomatis | `tests/stage2.acceptance.test.ts` (8 kelompok uji komprehensif — **PASS**) |
| Tanggal Verifikasi | 24 Desember 2026 |
| Catatan Penting | Ketersediaan tampilan antarmuka **tidak** berarti modul selesai penuh untuk produksi |

---

## Matriks Kondisi Aktual per Modul Stage 2

### 2.1 Regulatory Library
| Dimensi | Kondisi Aktual |
| --- | --- |
| UI Availability | **COMPLETED** — Tab `Dasbor Regulasi` & `Pustaka Regulasi`, modal tambah regulasi, drawer detail, riwayat versi, verifikasi SHA-256, relasi |
| Backend Integration | **COMPLETED** — `/api/regulatory/*` (`regulatoryService.ts`) |
| Database Persistence | **COMPLETED** — Sinkronisasi Cloud Firestore transaksional + rollback (`flushStage2Writes`) & `MemoryStore` non-prod |
| Existing Permission Enforcement | **COMPLETED** — `documents.read`, `documents.upload`, `documents.update`, `documents.delete`, isolasi scope `CGK` |
| Audit Integration | **COMPLETED** — Seluruh registrasi, transisi status, versi baru, dan relasi dicatat ke `audit_logs` |
| Data Availability | **PARTIALLY COMPLETED** — Sistem bebas data regulasi palsu; menunggu pengisian & validasi dokumen regulasi resmi oleh pengguna |
| Existing Test Result | **PASS** (`REG-001..009` di `stage2.acceptance.test.ts`) |
| External Dependencies | Pemindaian malware otomatis (`BLOCKED`), OCR dokumen pindaian (`BLOCKED`), aktivasi manual `storage.rules` |
| Outstanding Requirements | Unggah biner PDF terintegrasi Storage produksi, scanning malware, OCR otomatis, dan pengisian korpus regulasi resmi |
| **Status Modul** | **PARTIALLY COMPLETED** |

### 2.2 SOP & Technical Knowledge Management
| Dimensi | Kondisi Aktual |
| --- | --- |
| UI Availability | **COMPLETED** — Tab `Manajemen SOP`, modal buat draf SOP, drawer alur persetujuan & revisi versi |
| Backend Integration | **COMPLETED** — `/api/sop/*` (`sopService.ts`) |
| Database Persistence | **COMPLETED** — Sinkronisasi Firestore transaksional + rollback (`flushStage2Writes`) |
| Existing Permission Enforcement | **COMPLETED** — Separation of Duties (larangan self-approval) + RBAC `documents.*` |
| Audit Integration | **COMPLETED** — Tercatat penuh pada `audit_logs` |
| Data Availability | **PARTIALLY COMPLETED** — Belum berisi data SOP produksi resmi (tanpa dummy data) |
| Existing Test Result | **PASS** (`SOP-001..008` di `stage2.acceptance.test.ts`) |
| External Dependencies | Sama dengan Regulatory Library untuk lampiran file & OCR; tidak bergantung pada LLM |
| Outstanding Requirements | Pengisian SOP resmi ARFF CGK, penetapan otoritas peninjau/penyetuju definitif |
| **Status Modul** | **PARTIALLY COMPLETED** |

### 2.3 ARFF Knowledge Assistant
| Dimensi | Kondisi Aktual |
| --- | --- |
| UI Availability | **COMPLETED** — Tab `Asisten Pengetahuan`, riwayat percakapan, kartu 4-tier provenance, inspeksi sitasi, umpan balik kualitas |
| Backend Integration | **PARTIALLY COMPLETED** — `/api/knowledge/query`, riwayat, sitasi, feedback berjalan dengan adapter default `UnconfiguredAiProvider` |
| Database Persistence | **COMPLETED** — Percakapan, pesan, sitasi, dan feedback tersimpan di backend/Firestore |
| Existing Permission Enforcement | **COMPLETED** — Autentikasi, CSRF, filter scope `CGK`, gating dokumen terbatas |
| Audit Integration | **COMPLETED** — Aktivitas query & evaluasi tercatat |
| Data Availability | **PARTIALLY COMPLETED** — Bergantung pada dokumen regulasi/SOP yang telah diterbitkan & diproses ke Knowledge Base |
| Existing Test Result | **PASS** (`AI-001..010` di `stage2.acceptance.test.ts`, termasuk penolakan sitasi palsu & prompt injection) |
| External Dependencies | **BLOCKED** — Penyedia AI generatif (LLM) & Embedding/RAG belum disetujui Project Owner (`STAGE_2_AI_PROVIDER_ASSESSMENT.md`) |
| Outstanding Requirements | Persetujuan tertulis penyedia AI & residensi data, penetapan anggaran & rate limit, benchmark evaluasi akurasi sitasi pada korpus CGK |
| **Status Modul** | **BLOCKED** (sintesis AI generatif terhambat menunggu persetujuan penyedia; mode kutipan deterministik aktif) |

### 2.4 Regulatory Change Analysis (Regulatory Comparison)
| Dimensi | Kondisi Aktual |
| --- | --- |
| UI Availability | **COMPLETED** — Tab `Perbandingan Regulasi`, strip ringkasan 6 angka, badge perubahan, tinjauan manusia |
| Backend Integration | **COMPLETED** — `/api/regulatory/compare` & endpoint tinjauan (`comparisonService.ts`) |
| Database Persistence | **COMPLETED** — Hasil perbandingan & status validasi manusia tersimpan |
| Existing Permission Enforcement | **COMPLETED** — RBAC `documents.read` / `documents.update` |
| Audit Integration | **COMPLETED** — Tercatat pada `audit_logs` |
| Data Availability | **PARTIALLY COMPLETED** — Memerlukan minimal 2 versi/dokumen regulasi resmi terindeks |
| Existing Test Result | **PASS** (`CMP-001..009` di `stage2.acceptance.test.ts`) |
| External Dependencies | Opsional: LLM untuk interpretasi semantik lanjutan (`BLOCKED`); pembandingan struktural berjalan deterministik |
| Outstanding Requirements | Pengujian pada dokumen regulasi Indonesia/ICAO multi-halaman aktual & SOP tinjauan ketentuan peralihan oleh tim kepatuhan |
| **Status Modul** | **PARTIALLY COMPLETED** |

### 2.5 Intelligent Search & Citation
| Dimensi | Kondisi Aktual |
| --- | --- |
| UI Availability | **COMPLETED** — Tab `Pencarian Cerdas` + panel pencarian pintas dari Dashboard Utama (`initialSearchQuery`) |
| Backend Integration | **COMPLETED** — `/api/knowledge/search` (`knowledgeService.ts`), filter nomor dokumen, otoritas, tahun, pasal, kategori, status, versi, historis |
| Database Persistence | **COMPLETED** — Indeks segmen/chunk tersimpan di Knowledge Base backend/Firestore |
| Existing Permission Enforcement | **COMPLETED** — Isolasi dokumen terbatas & scope bandara `CGK` (`SEC-201..204`) |
| Audit Integration | **COMPLETED** — Pencarian & verifikasi sitasi terintegrasi audit |
| Data Availability | **PARTIALLY COMPLETED** — Bergantung pada volume dokumen yang telah diproses/diindeks |
| Existing Test Result | **PASS** (`SRC-001..007` & `SEC-201..204` di `stage2.acceptance.test.ts`) |
| External Dependencies | Semantic / vector search (embedding provider) **belum diaktifkan**; pencarian saat ini berbasis pencocokan terstruktur/leksikal |
| Outstanding Requirements | Evaluasi apakah pencarian vektor diperlukan setelah korpus regulasi CGK diisi, serta integrasi OCR untuk dokumen pindaian |
| **Status Modul** | **PARTIALLY COMPLETED** |

---

## Ringkasan Status Stage 2
| Modul | Status Akhir |
| --- | --- |
| 2.1 Regulatory Library | **PARTIALLY COMPLETED** |
| 2.2 SOP & Technical Knowledge Management | **PARTIALLY COMPLETED** |
| 2.3 ARFF Knowledge Assistant | **BLOCKED** (mode AI generatif menunggu persetujuan; retrieval deterministik berjalan) |
| 2.4 Regulatory Change Analysis | **PARTIALLY COMPLETED** |
| 2.5 Intelligent Search & Citation | **PARTIALLY COMPLETED** |
