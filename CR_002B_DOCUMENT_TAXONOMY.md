# ARFF CORE — CR-002B DOCUMENT TAXONOMY
**Organisasi:** PT Angkasa Pura Indonesia — Bandara Internasional Soekarno-Hatta (`CGK / WIII`)  
**Sumber Tunggal:** `/shared/documentTaxonomy.ts`  
**Status:** Implemented (Backward-Compatible with 12 Legacy Categories)

---

## 1. Struktur 7 Kelompok Resmi & Subkategori
| Kode | Kelompok | Jumlah | Subkategori |
|---|---|---:|---|
| `INT` | International Regulation | 4 | `icao_annex` (ICAO Annex), `icao_document` (ICAO Document), `international_standard` (International Standard), `international_guidance_material` (International Guidance Material) |
| `NAT` | National Regulation | 9 | `undang_undang`, `peraturan_pemerintah`, `peraturan_menteri_perhubungan`, `keputusan_menteri_perhubungan`, `keputusan_direktur_jenderal`, `peraturan_direktur_jenderal`, `surat_edaran`, `casr`, `manual_of_standard` |
| `COR` | Corporate Regulation | 6 | `keputusan_direksi`, `peraturan_direksi`, `surat_edaran_direksi`, `kebijakan_internal`, `instruksi_manajemen`, `pedoman_perusahaan` |
| `APT` | Airport Document | 5 | `airport_manual`, `airport_emergency_plan`, `airport_safety_document`, `local_procedure`, `airport_operational_procedure` |
| `OPS` | ARFF Operational Document | 6 | `standard_operating_procedure`, `instruksi_kerja`, `operational_manual`, `tactical_procedure`, `checklist`, `formulir` |
| `TEC` | Technical Knowledge | 5 | `vehicle_manual`, `equipment_manual`, `maintenance_manual`, `technical_bulletin`, `manufacturer_guidance` |
| `TRN` | Training & Development | 6 | `modul_pelatihan`, `materi_pembelajaran`, `lesson_learned`, `exercise_report`, `case_study`, `training_evaluation` |

**Total:** 7 kelompok resmi, 41 subkategori.

## 2. Pemetaan 12 Kategori Lama → Kelompok & Subkategori Bawaan
| Legacy `RegulatoryCategory` | Grup Turunan | Subkategori Bawaan |
|---|---|---|
| `icao_annexes` | `INT` | `icao_annex` |
| `icao_documents` | `INT` | `icao_document` |
| `peraturan_perundang_undangan` | `NAT` | `undang_undang` |
| `regulasi_teknis_penerbangan` | `NAT` | `manual_of_standard` |
| `ketentuan_regulator` | `NAT` | `keputusan_direktur_jenderal` |
| `civil_aviation_regulations` | `NAT` | `casr` |
| `peraturan_internal_perusahaan` | `COR` | `peraturan_direksi` |
| `sop_internal` | `OPS` | `standard_operating_procedure` |
| `work_instruction` | `OPS` | `instruksi_kerja` |
| `technical_manual` | `TEC` | `equipment_manual` |
| `technical_guidance` | `TEC` | `technical_bulletin` |
| `supporting_references` | `APT` | `airport_manual` |

## 3. Draf Klasifikasi Kerahasiaan (L1–L4)
> **DRAFT — PENDING CORPORATE POLICY VALIDATION.** Belum merupakan kebijakan resmi perusahaan; dokumen lama tanpa klasifikasi tidak otomatis dianggap `PUBLIC`.

| Kode | Label | Pembatasan Akses Otomatis |
|---|---|---|
| `null` / `undefined` | Belum Diklasifikasikan | Mengikuti `isRestricted` eksisting |
| `L1_PUBLIC` | `L1 · PUBLIC` | Tidak (`false`) |
| `L2_INTERNAL` | `L2 · INTERNAL` | Tidak (`false`) |
| `L3_RESTRICTED` | `L3 · RESTRICTED` | **Ya (`isRestricted = true`)** — memerlukan izin `documents.update` |
| `L4_CONFIDENTIAL` | `L4 · CONFIDENTIAL` | **Ya (`isRestricted = true`)** — memerlukan izin `documents.update` |
