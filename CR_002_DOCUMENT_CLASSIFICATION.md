# CR_002_DOCUMENT_CLASSIFICATION.md
## Rancangan Klasifikasi Dokumen & Pemetaan ke Sistem Eksisting

| Atribut | Nilai |
| --- | --- |
| Status Dokumen | **RANCANGAN AWAL — PENDING PROJECT OWNER REVIEW** |
| Perubahan Database / Kode | **Tidak ada** pada Phase Zero |
| Sumber Pemetaan Eksisting | `shared/knowledgeTypes.ts` (`REGULATORY_CATEGORY_OPTIONS`), `shared/types.ts` (`DocumentRecord.documentType` / `moduleCode`) |

---

## 1. Catatan Klasifikasi Eksisting (Fakta Aktual)
Saat ini terdapat **dua skema klasifikasi terpisah**:
1. **Stage 1 (`DocumentRecord`)**: menggunakan teks bebas `documentType` (default `'SOP / Prosedur'`) dan `moduleCode` (default `'TATA_KELOLA'`). Tidak ada enum baku.
2. **Stage 2 (`RegulatoryDocument.regulatoryCategory`)**: memiliki **12 nilai enum baku**:
   `peraturan_perundang_undangan`, `regulasi_teknis_penerbangan`, `ketentuan_regulator`, `icao_annexes`, `icao_documents`, `civil_aviation_regulations`, `peraturan_internal_perusahaan`, `sop_internal`, `technical_manual`, `work_instruction`, `technical_guidance`, `supporting_references`.

---

## 2. Matriks Pemetaan 7 Kelompok Klasifikasi Usulan vs Eksisting

| Kelompok Usulan (CR-002) | Subkategori Usulan | Pemetaan `regulatoryCategory` Eksisting | Status Kecocokan | Rekomendasi CR-002B |
| --- | --- | --- | :---: | --- |
| **A. INTERNATIONAL REGULATION** | ICAO Annex | `icao_annexes` | **Cocok langsung** | Pertahankan |
| | ICAO Document | `icao_documents` | **Cocok langsung** | Pertahankan |
| | International Standard | `regulasi_teknis_penerbangan` / `icao_documents` | Parsial | Tambah field `subCategory` |
| | International Guidance Material | `technical_guidance` / `icao_documents` | Parsial | Tambah field `subCategory` |
| **B. NATIONAL REGULATION** | Undang-Undang | `peraturan_perundang_undangan` | Parsial (tergabung) | Pisah di `subCategory` |
| | Peraturan Pemerintah | `peraturan_perundang_undangan` | Parsial (tergabung) | Pisah di `subCategory` |
| | Peraturan Menteri Perhubungan | `peraturan_perundang_undangan` / `regulasi_teknis_penerbangan` | Parsial | Pisah di `subCategory` |
| | Keputusan Direktur Jenderal | `ketentuan_regulator` | Parsial (tergabung) | Pisah di `subCategory` |
| | Peraturan Direktur Jenderal | `ketentuan_regulator` | Parsial (tergabung) | Pisah di `subCategory` |
| | Surat Edaran (Regulator) | `ketentuan_regulator` | Parsial (tergabung) | Pisah di `subCategory` |
| | CASR | `civil_aviation_regulations` | **Cocok langsung** | Pertahankan |
| | Manual of Standard (MOS) | `regulasi_teknis_penerbangan` | Parsial | Tambah `subCategory` `manual_of_standard` |
| **C. CORPORATE REGULATION** | Keputusan Direksi | `peraturan_internal_perusahaan` | Parsial (tergabung) | Pisah di `subCategory` |
| | Peraturan Direksi | `peraturan_internal_perusahaan` | Parsial (tergabung) | Pisah di `subCategory` |
| | Surat Edaran Direksi | `peraturan_internal_perusahaan` | Parsial (tergabung) | Pisah di `subCategory` |
| | Kebijakan Internal | `peraturan_internal_perusahaan` | Parsial (tergabung) | Pisah di `subCategory` |
| | Instruksi Manajemen | `peraturan_internal_perusahaan` | Parsial (tergabung) | Pisah di `subCategory` |
| **D. AIRPORT DOCUMENT** | Airport Manual | *Belum ada kategori khusus* (masuk `supporting_references` / `peraturan_internal_perusahaan`) | **Belum tersedia** | Tambah grup `airport_document` |
| | Airport Emergency Plan (AEP) | *Belum ada kategori khusus* (terkait modul `aep_scenarios`) | **Belum tersedia** | Tambah grup `airport_document` + `subCategory: aep` |
| | Local Procedure | `sop_internal` / `supporting_references` | Parsial | Tambah `subCategory: local_procedure` |
| | Airport Safety Document | `supporting_references` | **Belum tersedia** | Tambah `subCategory: airport_safety` |
| **E. ARFF OPERATIONAL DOCUMENT** | Standard Operating Procedure | `sop_internal` (+ koleksi `SopDocument`) | **Cocok langsung** | Hubungkan ID `SopDocument` ↔ `RegulatoryDocument` |
| | Instruksi Kerja (IK) | `work_instruction` | **Cocok langsung** | Pertahankan |
| | Operational Manual | `technical_manual` | Parsial | Bedakan dari Vehicle/Equipment manual via `subCategory` |
| | Tactical Procedure | `sop_internal` / `work_instruction` | Parsial | Tambah `subCategory: tactical_procedure` |
| | Checklist | `supporting_references` / `linkedFormRefs` | **Belum tersedia** | Tambah `subCategory: checklist` |
| | Formulir | `supporting_references` / `linkedFormRefs` | **Belum tersedia** | Tambah `subCategory: form` |
| **F. TECHNICAL KNOWLEDGE** | Vehicle Manual | `technical_manual` | Parsial | Tambah grup `technical_knowledge` + `subCategory` |
| | Equipment Manual | `technical_manual` | Parsial | Tambah `subCategory: equipment_manual` |
| | Maintenance Manual | `technical_manual` | Parsial | Tambah `subCategory: maintenance_manual` |
| | Technical Bulletin | `technical_guidance` | Parsial | Tambah `subCategory: technical_bulletin` |
| | Manufacturer Guidance | `technical_guidance` | Parsial | Tambah `subCategory: manufacturer_guidance` |
| **G. TRAINING & DEVELOPMENT** | Modul Pelatihan | *Belum ada kategori khusus* | **Belum tersedia** | Tambah grup `training_development` |
| | Materi Pembelajaran | *Belum ada kategori khusus* | **Belum tersedia** | Tambah `subCategory: learning_material` |
| | Lesson Learned | *Belum ada kategori khusus* | **Belum tersedia** | Tambah `subCategory: lesson_learned` |
| | Exercise Report | *Belum ada kategori khusus* (terkait modul Latihan) | **Belum tersedia** | Tambah `subCategory: exercise_report` |
| | Case Study | *Belum ada kategori khusus* | **Belum tersedia** | Tambah `subCategory: case_study` |

---

## 3. Ringkasan Rekomendasi Teknis (Untuk CR-002B)
- **Pertahankan kompatibilitas mundur**: jangan menghapus 12 nilai enum `RegulatoryCategory` eksisting.
- Gunakan pendekatan **2 tingkat (`documentGroup` + `subCategory`)** di atas metadata eksisting agar mudah difilter tanpa memecahkan data/test Stage 2.
- Satukan referensi taksonomi ini antara Stage 1 (`DocumentManagementPage`) dan Stage 2 (`Regulatory Library`).
