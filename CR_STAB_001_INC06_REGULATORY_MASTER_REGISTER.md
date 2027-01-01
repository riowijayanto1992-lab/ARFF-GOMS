# ARFF CORE — CR-STAB-001
## INCREMENT 06 — REGULATORY MASTER REGISTER

| Atribut | Nilai |
|---|---|
| **Program / Change Request** | `CR-STAB-001` — Increment 06 (Regulatory Gap Resolution) |
| **Mode** | `REGULATORY REVIEW & DOCUMENTATION ONLY` (`NON-PRODUCTION ONLY`) |
| **Anggaran Tambahan** | `USD 0` |
| **Tanggal Verifikasi** | `2026-12-30` |
| **Klasifikasi Status** | `VERIFIED` · `SUPERSEDED` · `REVOKED` · `NOT VERIFIED` · `PENDING_INTERNAL_SOURCE` |
| **Kepatuhan Aktual CGK** | **`NOT CLAIMED`** (Data sintetis dilarang digunakan sebagai bukti kepatuhan aktual) |

> **Catatan Kejujuran Sumber:** Status `VERIFIED` diberikan **hanya** untuk identitas resmi, edisi/amandemen, tanggal berlaku, dan status keberlakuan yang terkonfirmasi dari portal resmi (`icao.int`, `peraturan.bpk.go.id`, `kemenhub.go.id`, `dephub.go.id`). Isi klausul/pasal penuh yang berbayar atau belum diunduh & ditelaah tim Legal ditandai secara jujur sebagai **`NOT VERIFIED`**.

---

## 1. Kategori `VERIFIED` (Metadata Resmi & Status Keberlakuan Aktif)

| ID | Instrumen Regulasi | Edisi / Penetapan / Amandemen | Status Hukum | Keterkaitan Hierarki | Sumber Verifikasi | Status Teks Klausul Penuh |
|---|---|---|---|---|---|---|
| `REG-ICAO-A14-V1` | **ICAO Annex 14, Volume I** (*Aerodrome Design and Operations*) | **9th Edition (July 2022)**; **Amendment 18** diadopsi **28 Mar 2025** (`AN 4/1.2.31-25/23`), efektif **4 Agu 2025**, berlaku bertahap: **27 Nov 2025** (desain aerodrome, visual aids, apron), **26 Nov 2026** (Section 9.7 *ground handling*), **21 Nov 2030** (OLS baru). *Amendment 19* belum diadopsi per akhir 2026. | `in_force` (`VERIFIED`) | Acuan internasional utama untuk AEP (Sec. 9.1) & RFF (Sec. 9.2) | `icao.int`, `store.icao.int` | **`NOT VERIFIED`** (teks klausul PDF penuh berbayar; perbandingan verbatim Amdt 17 vs 18 Chapter 9 menunggu salinan resmi) |
| `REG-ICAO-9137-P1` | **ICAO Doc 9137-AN/898, Part 1** (*Rescue and Firefighting*) | **4th Edition (2015)**, dengan Amendment No. 1 (**2023**) | `in_force` (`VERIFIED`) | Pedoman teknis operasional RFF/PKP-PK di bawah Annex 14 Vol I | `icao.int` / ICAO Store | **`NOT VERIFIED`** (salinan resmi penuh diperlukan untuk pemetaan klausul rinci) |
| `REG-ICAO-9137-P3` | **ICAO Doc 9137-AN/898, Part 3** (*Wildlife Hazard Management*, dahulu *Wildlife Control and Reduction*) | **5th Edition (2020)** | `in_force` (`VERIFIED`) | Acuan sekunder keselamatan aerodrome / mitigasi bahaya satwa (relevan untuk modul *Safety & Risk*, bukan standar utama latihan PKP-PK) | `icao.int` / ICAO Store | **`NOT VERIFIED`** |
| `REG-ICAO-9137-P7` | **ICAO Doc 9137-AN/898, Part 7** (*Airport Emergency Planning*) | **2nd Edition (1991)** | `in_force` (`VERIFIED`) | Pedoman teknis perencanaan & latihan AEP (Tabletop, Partial, Full-Scale) di bawah Annex 14 Vol I | `icao.int` / ICAO Store | **`NOT VERIFIED`** |
| `REG-ID-UU-1-2009` | **UU No. 1 Tahun 2009** tentang Penerbangan | Diubah sebagian oleh **UU No. 6 Tahun 2023** (penetapan Perppu 2/2022 Cipta Kerja); dicabut sebagian oleh **UU No. 21 Tahun 2025** tentang Pengelolaan Ruang Udara (diundangkan **24 Des 2025**: Pasal 7 ayat (2)–(4), Pasal 8, Pasal 401, Pasal 402) | `in_force_amended` (`VERIFIED`) | Payung undang-undang nasional penerbangan sipil | `peraturan.bpk.go.id` | **`NOT VERIFIED`** (telaah pasal spesifik keselamatan/PKP-PK/AEP pasca perubahan oleh Legal → `REG-CLAUSE-01`) |
| `REG-ID-PM-95-2021` | **PM Perhubungan No. PM 95 Tahun 2021** (*CASR Part 139 tentang Aerodrome*) | Ditetapkan **24 Des 2021**, berlaku **28 Des 2021**; batang tubuh belum dicabut/diubah per akhir 2026 | `in_force` (`VERIFIED`) | Peraturan menteri pelaksana UU 1/2009; mencabut **PM 83 Tahun 2017** | `peraturan.bpk.go.id`, `jdih.dephub.go.id` | **`NOT VERIFIED`** (`REG-CLAUSE-01`) |
| `REG-DJPU-PR-06-2026` | **PR-DJPU 06 Tahun 2026** (*Manual of Standard CASR Part 139 Volume IV — Pelayanan PKP-PK*) | Ditetapkan & mulai berlaku **1 Juli 2026** | `in_force` (`VERIFIED`) | Turunan teknis PM 95/2021 untuk PKP-PK; **mencabut PR 30 Tahun 2022**; menegaskan operasi PKP-PK berpedoman pada AEP, SOP PKP-PK, serta kontak/klaster peralatan & tim *salvage* | `kemenhub.go.id`, `dephub.go.id` | **`NOT VERIFIED`** (telaah PDF penuh pasal per pasal oleh Legal/Compliance → `REG-CLAUSE-02`) |
| `REG-DJPU-PR-21-2023` | **PR 21 Tahun 2023** (*Manual of Standard CASR Part 139 Volume I — Aerodrome Daratan*) | Ditetapkan 2023 (mencabut **KP 326 Tahun 2019**) | `in_force` (`VERIFIED`) | Turunan teknis PM 95/2021 untuk standar aerodrome daratan termasuk AEP | `kemenhub.go.id` | **`NOT VERIFIED`** (`REG-CLAUSE-02`) |
| `REG-DJPU-KP-172-2017` | **KP 172 Tahun 2017** (*Petunjuk Teknis Pengawasan AEP & PKP-PK*) | Ditetapkan **18 Jul 2017**; diubah sebagian oleh **KP 321 Tahun 2018** | `in_force_amended` (`VERIFIED`) | Petunjuk teknis pengawasan AEP & PKP-PK; perlu harmonisasi formal dengan `PR-DJPU 06/2026` & `PR 21/2023` | `kemenhub.go.id`, `dephub.go.id` | **`NOT VERIFIED`** (`REG-CLAUSE-03`) |
| `REG-DJPU-KP-321-2018` | **KP 321 Tahun 2018** (*Perubahan atas KP 172 Tahun 2017*) | Ditetapkan 2018 | `in_force` (`VERIFIED`) | Perubahan parsial `KP 172 Tahun 2017` | `dephub.go.id` | **`NOT VERIFIED`** (`REG-CLAUSE-03`) |

---

## 2. Kategori `REVOKED` & `SUPERSEDED` (Dilarang untuk Klaim Kepatuhan Aktif)

| ID | Instrumen Regulasi | Status | Digantikan / Dicabut Oleh | Aturan Penggunaan di ARFF CORE |
|---|---|---|---|---|
| `REG-ID-PM-83-2017` | **PM 83 Tahun 2017** (*CASR Part 139 Bandar Udara*) | **`REVOKED`** | **PM 95 Tahun 2021** (28 Des 2021) | Hanya catatan historis & deteksi sitasi usang; **diblokir** untuk klaim kepatuhan aktif. |
| `REG-DJPU-PR-30-2022` | **PR 30 Tahun 2022** (*MOS CASR Part 139 Volume IV PKP-PK*) | **`REVOKED`** *(temuan baru Inc. 06)* | **PR-DJPU 06 Tahun 2026** (1 Jul 2026) | Hanya catatan historis; **wajib digantikan** acuan aktifnya ke `PR-DJPU 06 Tahun 2026` pada pembaruan register kode mendatang (`REG-SYNC-01`). |
| `REG-DJPU-KP-326-2019` | **KP 326 Tahun 2019** (*MOS CASR Part 139 Volume I Bandar Udara*) | **`SUPERSEDED / REVOKED`** | **PR 21 Tahun 2023** | Hanya catatan historis; **diblokir** untuk klaim kepatuhan aktif. |

---

## 3. Kategori `NOT VERIFIED` (Membutuhkan Telaah Teks Primer Penuh oleh Legal / Compliance)

1. **`REG-CLAUSE-01`:** Pemetaan pasal rinci **UU 1/2009** (pasca UU 6/2023 & UU 21/2025) dan **PM 95/2021** terkait kewajiban PKP-PK, AEP, dan siklus evaluasi.
2. **`REG-CLAUSE-02`:** Telaah pasal demi pasal PDF resmi **PR-DJPU 06 Tahun 2026** (MOS 139 Vol IV — perubahan teknis baru dibanding PR 30/2022) dan **PR 21 Tahun 2023** (MOS 139 Vol I).
3. **`REG-CLAUSE-03`:** Verifikasi harmonisasi keberlakuan **KP 172/2017 jo. KP 321/2018** terhadap `PR-DJPU 06/2026` & `PR 21/2023` melalui JDIH DJPU / konsultasi resmi.
4. **`REG-ICAO-TEXT-01`:** Salinan teks klausul resmi berlisensi **ICAO Annex 14 Vol I (9th Ed., Amdt 18)** dan **ICAO Doc 9137 Parts 1, 3, & 7** untuk memverifikasi teks verbatim (terutama dampak Amdt 18 Section 9.7 *ground handling* terhadap koordinasi AEP/PKP-PK).
5. **`REG-SYNC-01`:** Pembaruan terkontrol referensi `PR-DJPU 06 Tahun 2026` (`in_force`), `PR 30 Tahun 2022` (`revoked`), `PR 21 Tahun 2023` (`in_force`), dan `ICAO Doc 9137 Part 1 & Part 3` ke dalam `shared/aepCompliance.ts` (tidak dilakukan pada Inc. 06 karena pembatasan *documentation only* & frozen baseline).

---

## 4. Kategori `PENDING_INTERNAL_SOURCE` (Dokumen Resmi Internal CGK / WIII)

| ID | Dokumen Internal | Status | Keterangan |
|---|---|---|---|
| `REG-CGK-AEP-INTERNAL` | **Aerodrome Emergency Plan (AEP) CGK / WIII** terkini | **`PENDING_INTERNAL_SOURCE`** | Tidak tersedia di repositori. Dilarang mengarang isi, nomor edisi, kontak darurat, atau *staging area*. |
| `REG-CGK-SOP-PKPPK` | **SOP / Manual Operasi PKP-PK (ARFF) CGK** terkini | **`PENDING_INTERNAL_SOURCE`** | Tidak tersedia di repositori. |
| `REG-CGK-RFF-CAT` | **Penetapan Kategori RFF, Komposisi Armada, & Formasi Shift CGK** | **`PENDING_INTERNAL_SOURCE`** | Data aktual tidak boleh difabrikasi. |
| `REG-CGK-CLASS-POLICY` | **Kebijakan Klasifikasi Kerahasiaan (`L1–L4`) & Retensi AEP/SOP CGK** | **`PENDING_INTERNAL_SOURCE`** | Menentukan batas akses peran terhadap grid map, kontak kritis, dan skenario keamanan. |
| `REG-CGK-SALVAGE` | **Rincian Klaster Penanganan Darurat & Kontak Tim *Salvage* CGK** | **`PENDING_INTERNAL_SOURCE`** | Dimandatkan oleh keterkaitan AEP dalam `PR-DJPU 06 Tahun 2026`. |

---

## 5. Catatan Kepatuhan Kejujuran Data

- Tidak ada nomor pasal, edisi, amandemen, atau kewajiban yang dikarang.
- `PM 83/2017`, `PR 30/2022`, dan `KP 326/2019` **tidak boleh** dipakai sebagai dasar kepatuhan aktif.
- Tidak ada persentase kepatuhan aktual CGK yang diklaim sebelum sumber primer `NOT VERIFIED` dan `PENDING_INTERNAL_SOURCE` disahkan secara resmi.
