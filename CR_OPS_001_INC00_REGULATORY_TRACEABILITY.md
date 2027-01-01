# ARFF CORE — STAGE 04 (`CR-OPS-001`)
## INCREMENT 00 — REGULATORY TRACEABILITY MATRIX

| Atribut | Nilai |
|---|---|
| **Stage / Change Request** | **Stage 04 — `CR-OPS-001`** |
| **Increment** | **`Increment 00 — Project Charter & Architecture`** |
| **Tanggal** | `2026-12-30` |
| **Sumber Acuan Utama** | `CR_STAB_001_INC06_REGULATORY_MASTER_REGISTER.md` & verifikasi metadata publik (`2026-12-30`) |
| **Klaim Kepatuhan Aktual CGK** | **`NOT CLAIMED`** *(data sintetis dilarang menjadi bukti kepatuhan aktual)* |

> **Prinsip Kejujuran Regulasi:** Kolom **Status Metadata** menyatakan keterverifikasian judul, edisi/amandemen, tanggal berlaku, dan status dicabut/aktif dari sumber resmi publik (`icao.int`, `kemenhub.go.id`, `dephub.go.id`, `peraturan.bpk.go.id`). Kolom **Status Teks Klausul** tetap **`NOT VERIFIED`** hingga salinan resmi berlisensi/PDF penuh ditelaah langsung oleh tim Legal/Compliance. **Tidak ada nomor pasal, tabel kuantitatif, volume air/busa, laju pancar, rasio personel, atau waktu tanggap aktual CGK yang dikarang pada dokumen ini.**

---

## 1. Status Sumber Regulasi Primer & Pendukung

| ID | Instrumen Regulasi | Edisi / Amandemen / Tanggal | Status Hukum | Status Metadata | Status Teks Klausul Penuh |
|---|---|---|---|---|---|
| `REG-DJPU-PR-06-2026` | **PR-DJPU 06 Tahun 2026** (*Manual of Standard CASR Part 139 Volume IV — Pelayanan PKP-PK*) | Ditetapkan & berlaku **1 Juli 2026** | **`in_force`** *(mencabut `PR 30 Tahun 2022`)* | **`VERIFIED`** (`kemenhub.go.id`, `dephub.go.id`) | **`NOT VERIFIED`** (`REG-CLAUSE-02` — telaah PDF penuh wajib sebelum mengunci rumus kategori/kapasitas di `Inc. 08`) |
| `REG-ICAO-A14-V1` | **ICAO Annex 14, Volume I** (*Aerodrome Design and Operations*) | **9th Edition (Jul 2022)**; **Amendment 18** diadopsi **28 Mar 2025**, efektif **4 Agu 2025**, berlaku bertahap **27 Nov 2025** / **26 Nov 2026** *(Sec. 9.7 ground handling)* / **21 Nov 2030** *(OLS)* | **`in_force`** | **`VERIFIED`** (`icao.int`) | **`NOT VERIFIED`** (`REG-ICAO-TEXT-01` — teks berbayar berlisensi ICAO) |
| `REG-ICAO-9137-P1` | **ICAO Doc 9137-AN/898, Part 1** (*Rescue and Fire Fighting*) | **4th Edition (2015)** + **Amendment No. 1 (13 Jan 2023)** *(pembaruan ToC/Acronyms, Ch. 1 & Ch. 2)* | **`in_force`** | **`VERIFIED`** (`icao.int`) | **`NOT VERIFIED`** (`REG-ICAO-TEXT-01` — salinan resmi penuh diperlukan) |
| `REG-ID-PM-95-2021` | **PM 95 Tahun 2021** (*CASR Part 139 — Aerodrome*) | Berlaku **28 Des 2021** *(mencabut `PM 83 Tahun 2017`)* | **`in_force`** | **`VERIFIED`** (`peraturan.bpk.go.id`, `jdih.dephub.go.id`) | **`NOT VERIFIED`** (`REG-CLAUSE-01`) |
| `REG-ID-UU-1-2009` | **UU No. 1 Tahun 2009** (*Penerbangan*) | Diubah `UU 6/2023`; dicabut sebagian `UU 21/2025` (**24 Des 2025**: Ps. 7(2)–(4), 8, 401, 402) | **`in_force_amended`** | **`VERIFIED`** (`peraturan.bpk.go.id`) | **`NOT VERIFIED`** (`REG-CLAUSE-01`) |
| `REG-DJPU-PR-21-2023` | **PR 21 Tahun 2023** (*MOS CASR 139 Vol I — Aerodrome Daratan*) | Ditetapkan **2023** *(mencabut `KP 326 Tahun 2019`)* | **`in_force`** | **`VERIFIED`** (`kemenhub.go.id`) | **`NOT VERIFIED`** (`REG-CLAUSE-02`) |
| `REG-DJPU-KP-172-2017` | **KP 172/2017 jo. KP 321/2018** (*Pengawasan AEP & PKP-PK*) | `2017 / 2018` | **`in_force_amended`** | **`VERIFIED`** | **`NOT VERIFIED`** (`REG-CLAUSE-03` — perlu harmonisasi vs `PR-DJPU 06/2026`) |
| `REG-DJPU-PR-30-2022` | **PR 30 Tahun 2022** (*MOS 139 Vol IV PKP-PK*) | Dicabut **1 Juli 2026** | **`REVOKED`** | **`VERIFIED`** | **Diblokir untuk kepatuhan aktif** (wajib sinkronisasi kode **`REG-SYNC-01`**) |
| `REG-ID-PM-83-2017` | **PM 83 Tahun 2017** | Dicabut **28 Des 2021** | **`REVOKED`** | **`VERIFIED`** | **Diblokir untuk kepatuhan aktif** |
| `REG-DJPU-KP-326-2019` | **KP 326 Tahun 2019** | Dicabut **2023** | **`SUPERSEDED / REVOKED`** | **`VERIFIED`** | **Diblokir untuk kepatuhan aktif** |
| `CGK-AEP-2025-REV00` | **AEP CGK/WIII 2025** (`474 hlm`, `9 BAB`, `13 Appendix`, `L3`) | Disusun `11 Jul 2025`, pengesahan tercantum `4 Agu 2025` | **`SOURCE_RECEIVED — PENDING_VALIDATION`** | Akses isi **`BLOCKED_SOURCE_ACCESS`** | **`NOT VERIFIED`** (`AEP-TEMP-01`: mendahului `PR-DJPU 06/2026` & `UU 21/2025`) |
| `REG-CGK-OPS-INTERNAL` | **SOP PKP-PK, Penetapan Kategori RFF, Armada, Formasi Shift & Salvage CGK** | — | **`PENDING_INTERNAL_SOURCE`** | Belum diterima | **`PENDING_INTERNAL_SOURCE`** |

---

## 2. Matriks Keterlacakan Modul `CR-OPS-001` ke Regulasi

| Increment / Modul `CR-OPS-001` | Domain Operasional | Referensi Regulasi Terkait | Topik Teknis yang Dirujuk *(Tingkat Tinggi — Tanpa Klausul Fiktif)* | Syarat Verifikasi Sebelum *Go-Live* |
|---|---|---|---|---|
| `Inc. 01` — Master Data Operasional | Stasiun, tipe kendaraan, kelas peralatan, jenis bahan pemadam, status kelaikan | `PR-DJPU 06/2026`, `Annex 14 Vol I` (Sec. 9.2), `Doc 9137 Part 1` | Taksonomi kategori, jenis agen pemadam utama & pelengkap, tipe stasiun | `REG-CLAUSE-02`, `REG-ICAO-TEXT-01`, `REG-CGK-OPS-INTERNAL` |
| `Inc. 02` — Personel & Kesiapan Kru | Profil operasional & ringkasan kualifikasi (*read-only* `ARFF ACADEMY`) | `PR-DJPU 06/2026`, `Doc 9137 Part 1` | Persyaratan kompetensi/lisensi personel PKP-PK | `REG-CLAUSE-02`, `REG-CGK-OPS-INTERNAL` |
| `Inc. 03` — Roster & Shift | Jadwal shift, *swap* SoD, ketersediaan kru per pos | `PR-DJPU 06/2026`, `Doc 9137 Part 1` | Kesiapan operasional personel selama jam operasi bandara | `REG-CLAUSE-02`, `REG-CGK-OPS-INTERNAL` *(angka minimum dilarang dikarang)* |
| `Inc. 04` — Armada Kendaraan PKP-PK | Registri armada, kelaikan (*serviceable / limited / unserviceable*), jam operasi | `PR-DJPU 06/2026`, `Annex 14 Vol I` (Sec. 9.2), `Doc 9137 Part 1` | Persyaratan ketersediaan & spesifikasi kendaraan PKP-PK serta penempatan stasiun | `REG-CLAUSE-02`, `REG-ICAO-TEXT-01`, `REG-CGK-OPS-INTERNAL` |
| `Inc. 05` — Peralatan & Bahan Pemadam | Peralatan penyelamatan, *ledger* agen pemadam (*principal* & *complementary*), kedaluwarsa, uji mutu | `PR-DJPU 06/2026`, `Annex 14 Vol I` (Sec. 9.2), `Doc 9137 Part 1` (Ch. 2 & *extinguishing agents*) | Level proteksi, *reserve quantities*, tingkat performa busa, agen pelengkap | `REG-CLAUSE-02`, `REG-ICAO-TEXT-01` *(dilarang mengunci tabel liter/kg tanpa salinan resmi)* |
| `Inc. 06` — Inspeksi Harian / Berkala | Checklist shift/berkala, defek, bukti terlampir (`documents`) | `PR-DJPU 06/2026`, `KP 172/2017 jo. KP 321/2018` | Pengawasan kesiapan operasional & dokumentasi inspeksi | `REG-CLAUSE-02`, `REG-CLAUSE-03`, `REG-CGK-OPS-INTERNAL` |
| `Inc. 07` — Pemeliharaan (*Maintenance*) | PM/CM *work order*, *downtime*, RTS SoD | `PR-DJPU 06/2026`, `Doc 9137 Part 1` | Pemeliharaan armada/peralatan agar tetap memenuhi kesiapan operasi | `REG-CLAUSE-02`, `REG-CGK-OPS-INTERNAL` |
| `Inc. 08` — Evaluasi Kategori PKP-PK | *Category Monitoring*, *remission/downgrade alert* | `PR-DJPU 06/2026`, `Annex 14 Vol I` (Sec. 9.2), `Doc 9137 Part 1` (Ch. 2 + Amdt 1 2023) | Konsep *critical area*, penentuan kategori proteksi, perubahan/penurunan kategori operasional | **HARD GATE:** Formula numerik dilarang diaktifkan sebelum `REG-CLAUSE-02` & `REG-ICAO-TEXT-01` `VERIFIED` oleh Legal/ARFF! |
| `Inc. 09` — Pelaporan & Anggaran | Laporan harian/bulanan, RKAP operasional & pemeliharaan | `PM 95/2021`, `PR-DJPU 06/2026`, `KP 172/2017` | Pelaporan pengawasan internal & dukungan perencanaan keberlanjutan layanan | `REG-CLAUSE-01`, `REG-CLAUSE-02`, kebijakan anggaran internal PT API |
| `Inc. 10` — Compliance Operasional | Matriks kepatuhan operasional (`/modules/readiness-compliance`) & `REG-SYNC-01` | Seluruh instrumen `in_force` *(memblokir `PM 83/2017`, `PR 30/2022`, `KP 326/2019`)* | Validasi silang bukti operasional vs regulasi aktif; larangan `compliant_actual` saat sintetis | Penutupan `REG-SYNC-01`, `REG-CLAUSE-01..03`, `AEP-ACCESS-01`, `AEP-TEMP-01` |
| `Inc. 11` — Readiness Dashboard | Ringkasan kesiapsiagaan terpadu (`NO DATA` strict) | `PR-DJPU 06/2026`, `Annex 14 Vol I` | Transparansi status kelaikan & *gap* tanpa klaim palsu | Seluruh status data sintetis diberi label jelas `NON-ACTUAL` |

---

## 3. Aturan Penggunaan Regulasi pada Implementasi Mendatang

1. **Sinkronisasi Wajib `REG-SYNC-01`:** Sebelum atau bersamaan dengan `Inc. 10`, `shared/aepCompliance.ts` wajib diperbarui (atas izin Owner) agar `PR-DJPU 06/2026` berstatus `in_force`, `PR 30/2022` berstatus `revoked`, `PR 21/2023` berstatus `in_force`, `KP 326/2019` berstatus `revoked`, dan `ICAO Doc 9137 Part 1 & Part 3` terdaftar.
2. **Dilarang Menulis Konstanta Regulasi Tanpa Sitasi Resmi:** `Inc. 08` (*Category Calculator*) harus menerima parameter tabel sebagai **`ConfigurableRuleSet`** yang bertanda `verificationStatus: 'PENDING_VERIFICATION'` sampai salinan resmi `PR-DJPU 06/2026` dan `Doc 9137 Part 1` (Consolidated 4th Ed. + Amdt 1 2023) disahkan oleh *Compliance/ARFF CGK*.
3. **Pemisahan `SYNTHETIC` vs `ACTUAL`:** Setiap baris kepatuhan dengan `dataOrigin === 'SYNTHETIC'` wajib ditolak jika ditandai `compliant_actual`.
4. **Dampak `AEP-TEMP-01`:** Karena `CGK-AEP-2025-REV00` tertanggal `4 Agu 2025` (mendahului `PR-DJPU 06/2026` `1 Jul 2026`), setiap integrasi operasional dengan AEP CGK di masa depan wajib menunggu konfirmasi status revisi AEP dari Document Control CGK.

---

**Increment 01–11: NOT AUTHORIZED.**  
**PRODUCTION READINESS — BLOCKED.**
