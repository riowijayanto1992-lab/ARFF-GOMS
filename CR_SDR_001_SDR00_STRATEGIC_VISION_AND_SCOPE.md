# ARFF CORE — CR-SDR-001
## DELIVERABLE 1: STRATEGIC VISION & SCOPE (`SDR-00`)

- **Program:** ARFF CORE (*PT Angkasa Pura Indonesia — Soekarno-Hatta International Airport, `CGK / WIII`*)
- **Change Request:** `CR-SDR-001` — Strategic Direction Realignment (`SDR-00`)
- **Tanggal:** 2026-12-31
- **Status Owner:** `CR-OPS-001 Inc. 08 ACCEPTED WITH CONDITIONS` · `Inc. 09–11 ON HOLD` · `SDR-00 APPROVED (PLANNING & READ-ONLY AUDIT ONLY)`
- **Anggaran:** **`USD 0`** (tanpa AI API aktual, billing, deployment, perubahan kode, database, dependency, UI aktif, atau frozen baseline)
- **Production Readiness:** **`BLOCKED`**

---

## 1. Visi Strategis Baru

> **ARFF CORE — AI-Powered Knowledge & Document Intelligence Platform**  
> **READ • LEARN • ASK • ANALYZE • GENERATE**

### Tujuan Utama
Membantu personel PKP-PK memanfaatkan waktu luang saat berdinas (*idle duty window*) secara produktif dan menyenangkan melalui pengalaman **mobile-first** untuk:
1. **READ** — membaca ringkasan regulasi & pembaruan resmi terkini secara terstruktur dan terverifikasi.
2. **LEARN** — mempelajari hierarki regulasi, SOP, panduan teknis, serta *lessons learned* lewat *Daily Knowledge Feed* yang dapat digulir (*scrollable*).
3. **ASK** — berdiskusi dan bertanya kepada asisten pengetahuan berbasis RAG dengan sitasi sumber resmi yang dapat ditelusuri (tanpa halusinasi).
4. **ANALYZE** — menganalisis perubahan regulasi, skenario latihan darurat, risiko keselamatan, serta kesenjangan perencanaan & kepatuhan.
5. **GENERATE** — menghasilkan draf dokumen kerja profesional yang dapat diedit (`PPTX`, `DOCX`, `XLSX`, `PDF`) tanpa menambah beban administrasi.

---

## 2. Delapan Domain Prioritas Strategis

| # | Domain Prioritas | Nilai bagi Personel PKP-PK | Landasan Existing |
| --- | --- | --- | --- |
| 1 | **Regulatory Knowledge Center Berjenjang** | Akses cepat regulasi `INT → NAT → COR → APT → OPS → TEC → TRN` lengkap dengan status keberlakuan & hubungan pasal. | `shared/documentTaxonomy.ts`, `shared/documentLifecycle.ts`, `RegulatoryService` (Stage 2) |
| 2 | **Regulatory Update Center** | Pusat pemantauan perubahan, pencabutan, revisi & perbandingan regulasi resmi. | `ComparisonService`, `RegulatoryComparisonTab.tsx`, `REG-SYNC-01` |
| 3 | **Daily Knowledge Feed (Mobile-First, Scrollable)** | *Micro-learning* ringkas 1–3 menit saat dinas siaga untuk topik regulasi, keselamatan & teknis. | *Baru* (dibangun di atas `KnowledgeChunk` terverifikasi) |
| 4 | **AI Knowledge Assistant (RAG + Sitasi)** | Tanya-jawab kontekstual dengan pemisahan tegas fakta sumber, analisis AI, dan rekomendasi. | `knowledgeService.ts`, `KnowledgeAssistantTab.tsx`, `sourceCitationEngine.ts`, `aiProvider.ts` |
| 5 | **AI Document Studio (Editable `PPTX`, `DOCX`, `XLSX`, `PDF`)** | Ubah hasil diskusi/regulasi/skenario menjadi presentasi, kajian, matriks, atau laporan siap edit. | *Baru* (parser masuk sudah ada di `CR-002E`; generator keluar dirancang di `SDR-00`) |
| 6 | **Emergency Exercise Intelligence** | Ubah input skenario menjadi paket dokumen latihan, MSEL, *risk assessment*, evaluasi, AAR & CAPA. | Seluruh modul `CR-AEP-001 Inc. 01–12` (13 service, 12 router, 11 preview) |
| 7 | **Safety & Risk Intelligence** | Analisis risiko berbasis regulasi, tren defek/deviasi & rekomendasi mitigasi terdokumentasi. | `CR-AEP-001` (AAR/CAPA/Evaluation) + read-only `CR-OPS-001 Inc. 03–07` |
| 8 | **Planning & Compliance Intelligence** | Sintesis kesiapan kepatuhan, *gap analysis*, dan dokumen pendukung perencanaan/RKA. | `CR-AEP-001 Inc. 10` (`aepCompliance`), `CR-OPS-001 Inc. 06–08` |

---

## 3. Batasan Ekosistem & Pencegahan Duplikasi

ARFF CORE **bukan** pengganti sistem operasional, LMS, inventaris, atau manajemen aset lain dalam ekosistem:

| Sistem Ekosistem | Peran Resmi (System of Record) | Batas ARFF CORE (`CR-SDR-001`) |
| --- | --- | --- |
| **NEXUS** | Orkestrasi/portal lintas sistem & kolaborasi operasional korporat (bila tersedia di luar repositori). | ARFF CORE hanya menyediakan kontrak referensi pasif & ekspor dokumen terkurasi; tidak menduplikasi portal korporat/SSO lintas-unit. |
| **ARFF ACADEMY** | Pelatihan formal, kurikulum, ujian, penerbitan lisensi & sertifikat kompetensi. | ARFF CORE menyediakan *informal micro-learning* (*Knowledge Feed*) & literasi regulasi; **tidak** menerbitkan sertifikat/nilai ujian LMS. |
| **FORGE** | Produksi/rekayasa/otomasi operasional atau manajemen pengembangan sistem eksternal. | ARFF CORE hanya menghasilkan *dokumen pengetahuan & intelijen* (`PPTX`/`DOCX`/`XLSX`/`PDF`), bukan CMMS/rekayasa lapangan. |
| **WHMS** | Gudang, pengadaan aktual, stok suku cadang & transaksi material. | ARFF CORE hanya membaca referensi pasif (`WHMS_MATERIAL_REFERENCE`) untuk konteks analisis/perencanaan; nol transaksi pengadaan. |
| **AVIS** | Register aset eksternal, inspeksi lapangan, telemetri & pemeliharaan aktual. | ARFF CORE hanya membaca referensi pasif (`AVIS_ASSET_INSPECTION`) untuk konteks keselamatan, kepatuhan & latihan; nol duplikasi CMMS. |

> **Catatan Audit Faktual:** Di dalam repositori saat ini, `ARFF ACADEMY`, `WHMS`, dan `AVIS` sudah memiliki *passive port descriptors* di `shared/opsMasterData.ts`, `opsPersonnel.ts`, `opsFleet.ts`, `opsEquipmentAgent.ts`, dan `opsMaintenance.ts`. Nama `NEXUS` dan `FORGE` **belum** muncul pada kode sumber (0 referensi) sehingga kontrak port pasif keduanya akan didefinisikan hanya setelah spesifikasi resmi ekosistem tersedia.

---

## 4. In-Scope vs Out-of-Scope (`SDR-00`)

- **In-Scope:** Audit read-only menyeluruh, klasifikasi fitur existing, arsitektur target, arsitektur regulasi & *Knowledge Feed*, studi kelayakan AI & generator dokumen USD 0, roadmap `SDR-00..14`, dan *Owner Decision Register*.
- **Out-of-Scope (`SDR-00`):** Perubahan source code, penghapusan fitur, migrasi/mutasi database, penambahan dependency, aktivasi AI API berbayar/aktual, scraping situs regulator otomatis, penggunaan data internal CGK tanpa otorisasi, serta kelanjutan `CR-OPS-001 Inc. 09–11` (tetap **`ON HOLD`**).
