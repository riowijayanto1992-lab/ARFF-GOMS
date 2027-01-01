# ARFF CORE — CR-STAB-001
## INCREMENT 06 — CONSOLIDATED REGULATORY GAP MATRIX

| Atribut | Nilai |
|---|---|
| **Program / Change Request** | `CR-STAB-001` — Increment 06 (Regulatory Gap Resolution) |
| **Sumber Konsolidasi** | Stage 01–03, `CR-AEP-001` Inc. 00 & Inc. 10, `CSA-001`, `CR-STAB-001` Inc. 00–05 |
| **Tanggal** | `2026-12-30` |
| **Status Keseluruhan** | **OPEN / BLOCKED** (Tidak ada gap ditutup tanpa sumber primer terverifikasi) |

---

## Matriks Gap Regulasi Terkonsolidasi

| Gap ID | Asal Temuan | Kategori | Severity | Deskripsi Gap | Status Saat Ini | Pemilik Tindak Lanjut | Syarat Penutupan (Evidence) |
|---|---|---|---|---|---|---|---|
| `REG-GAP-01` | `CR-AEP-001` Inc. 00/10, `CSA-001` | Dokumen Internal CGK | **CRITICAL** | **AEP resmi CGK/WIII** belum diserahkan ke Document Control / repositori terkendali. | **`PENDING_INTERNAL_SOURCE`** | Document Control / ARFF CGK | Salinan sah terkendali + nomor revisi + tanggal berlaku + persetujuan SoD (pasca scanner & OS sandbox siap). |
| `REG-GAP-02` | `CR-AEP-001` Inc. 00/10, `CSA-001` | Dokumen Internal CGK | **CRITICAL** | **SOP / Manual Operasi PKP-PK CGK** terkini belum tersedia. | **`PENDING_INTERNAL_SOURCE`** | ARFF CGK / Operations | Salinan sah terkendali + tanda tangan pejabat berwenang. |
| `REG-GAP-03` | `CR-AEP-001` Inc. 00 | Data Operasional CGK | **HIGH** | Kategori RFF resmi, spesifikasi armada, agen pemadam, & formasi personel shift aktual CGK belum terverifikasi. | **`PENDING_INTERNAL_SOURCE`** | ARFF CGK / Safety | Dokumen penetapan resmi kategori RFF CGK (termasuk penyesuaian `PR-DJPU 06/2026`). |
| `REG-GAP-04` | `CR-STAB-001` Inc. 06 *(baru)* | Sinkronisasi Regulasi Nasional | **HIGH** | **`PR-DJPU 06 Tahun 2026`** (berlaku 1 Jul 2026) telah **mencabut `PR 30 Tahun 2022`**. Register kode `shared/aepCompliance.ts` (frozen `CR-AEP-001`) belum mencantumkan `PR-DJPU 06/2026`, `PR 21/2023`, `KP 326/2019` (revoked), `PR 30/2022` (revoked), maupun `ICAO Doc 9137 Part 1 & 3`. | **`OPEN` (`REG-SYNC-01`)** | Project Owner / Dev | Change Request terotorisasi untuk pembaruan terkontrol `shared/aepCompliance.ts` & pengujian regresi. |
| `REG-GAP-05` | `CR-AEP-001` Inc. 10, Inc. 00 | Telaah Klausul Hukum | **HIGH** | Verifikasi teks klausul/pasal penuh **UU 1/2009** (pasca `UU 6/2023` & `UU 21/2025`), **PM 95/2021**, **`PR-DJPU 06/2026`**, **`PR 21/2023`**, dan harmonisasi **`KP 172/2017 jo. KP 321/2018`**. | **`NOT VERIFIED`** (`REG-CLAUSE-01..03`) | Legal & Compliance | Berita acara telaah hukum dengan kutipan pasal terverifikasi dari PDF resmi JDIH. |
| `REG-GAP-06` | `CR-STAB-001` Inc. 06 *(baru)* | Verifikasi Teks ICAO | **MEDIUM** | Salinan teks resmi berlisensi **ICAO Annex 14 Vol I (9th Ed., Amdt 18 — incl. Sec. 9.7 *ground handling* efektif 26 Nov 2026)** & **Doc 9137 Parts 1, 3, & 7** belum diunggah untuk pemetaan verbatim klausul. | **`NOT VERIFIED`** (`REG-ICAO-TEXT-01`) | Compliance / Aviation Safety | Bukti langganan/salinan berlisensi resmi `store.icao.int` & pemetaan klausul manusia. |
| `REG-GAP-07` | `CR-AEP-001` Inc. 00 | Klasifikasi & Retensi | **HIGH** | Pemetaan resmi tingkat kerahasiaan **`L1–L4`** serta jadwal retensi untuk AEP, grid map, kontak darurat, *salvage*, & rekaman evaluasi belum disahkan. | **`PENDING_INTERNAL_SOURCE`** | Document Control / Security / Legal | Kebijakan klasifikasi & retensi resmi yang ditandatangani pemilik dokumen. |
| `REG-GAP-08` | `CR-STAB-001` Inc. 06 *(baru)* | Keterkaitan *Salvage* | **MEDIUM** | `PR-DJPU 06/2026` menekankan kewajiban rincian/klaster penanganan darurat & kontak peralatan/tim *salvage* di dalam AEP — belum ada data resmi CGK maupun validasi alur koordinasinya. | **`PENDING_INTERNAL_SOURCE`** | ARFF CGK / EOC | Daftar kontak & prosedur *salvage* sah dari dokumen AEP CGK. |
| `REG-GAP-09` | `CSA-001`, `CR-STAB-001` Inc. 03 | Prasyarat Upload Dokumen | **CRITICAL** | Pengunggahan dokumen resmi CGK (`AEP`, `SOP`, `PDF regulasi`) **tetap diblokir** hingga **Malware Scanner produksi** & **OS Sandbox isolasi parser** aktif (`productionSandboxReady: false`). | **BLOCKED** | IT/SOC & Infrastructure | Persetujuan keamanan IT/SOC + bukti uji integrasi scanner/sandbox nyata + publikasi `storage.rules`. |

---

## Ringkasan Hitung Status Gap

- **`PENDING_INTERNAL_SOURCE`:** `5` gap (`REG-GAP-01`, `02`, `03`, `07`, `08`)
- **`NOT VERIFIED`:** `2` gap (`REG-GAP-05`, `06`)
- **`OPEN` (Sinkronisasi Register Kode Terkontrol):** `1` gap (`REG-GAP-04`)
- **`BLOCKED` (Prasyarat Keamanan Upload):** `1` gap (`REG-GAP-09`)
- **Ditutup pada Inc. 06 tanpa bukti primer:** **`0`**
