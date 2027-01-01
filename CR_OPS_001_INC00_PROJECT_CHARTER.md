# ARFF CORE — STAGE 04 (`CR-OPS-001`)
## INCREMENT 00 — PROJECT CHARTER: OPERATIONAL MANAGEMENT & READINESS

| Atribut | Nilai |
|---|---|
| **Program / Platform** | **ARFF CORE** (*PT Angkasa Pura Indonesia — Bandar Udara Internasional Soekarno-Hatta, `CGK / WIII`*) |
| **Stage / Change Request** | **Stage 04 — `CR-OPS-001`** (*Operational Management & Readiness*) |
| **Increment** | **`Increment 00 — Project Charter & Architecture`** |
| **Tanggal** | `2026-12-30` |
| **Status Keputusan Owner** | `CR-STAB-001 Baseline V1.0`: **`ACCEPTED & FROZEN WITH CONDITIONS`** · `CR-OPS-001 Inc. 00`: **`APPROVED — PLANNING ONLY`** |
| **Baseline Sumber (Beku)** | `CR_STAB_001_BASELINE_FREEZE_V1_MANIFEST.json` (`819/819 PASS`, `NODE_ENV=production` eager JS+CSS `441.69 kB`) |
| **Lingkungan Target** | `NON-PRODUCTION SYNTHETIC ONLY` *(tanpa data operasional aktual CGK)* |
| **Anggaran Tambahan** | **`USD 0`** |
| **Perubahan Kode / DB / Dependency** | **`0`** *(Planning Only — No Implementation)* |
| **Increment 01–11** | **`NOT AUTHORIZED`** |
| **AI API / Actual CGK Data / Billing / Deployment** | **`NOT AUTHORIZED`** |
| **Production Readiness** | **`PRODUCTION READINESS — BLOCKED.`** |

---

## 1. Latar Belakang & Mandat

Menindaklanjuti pembekuan **`CR-STAB-001 Baseline V1.0`** (`COMPLETED & FROZEN WITH CONDITIONS`, `819/819 PASS`), ARFF CORE telah memiliki fondasi yang stabil untuk autentikasi Google SSO fail-closed, otorisasi RBAC `10 × 18`, isolasi bandara, klasifikasi dokumen `L1–L4`, platform regulasi/SOP, manajemen latihan darurat dasar, serta 11 modul pratinjau terisolasi `CR-AEP-001`.

Namun, domain inti **manajemen operasional dan kesiapsiagaan harian unit PKP-PK / ARFF** — mulai dari master data operasional, personel, roster/shift, armada kendaraan, peralatan, bahan pemadam, inspeksi, pemeliharaan (*maintenance*), pemantauan kategori PKP-PK, pelaporan operasional, perencanaan anggaran, kepatuhan operasional, hingga dasbor kesiapsiagaan — belum diimplementasikan. **`CR-OPS-001`** disusun sebagai peta jalan Stage 04 untuk menutup kesenjangan tersebut secara bertahap, terukur, **non-duplikatif**, **tanpa data fiktif**, dan **tetap dalam batas `USD 0` serta `NON-PRODUCTION ONLY`**.

---

## 2. Tujuan Program

1. **Menyediakan fondasi arsitektur tunggal** bagi seluruh siklus operasional PKP-PK (aset, personel, bahan pemadam, kelaikan, kesiapsiagaan) yang terhubung aman ke fondasi `CR-002F`, `CR-AEP-001`, dan `CR-STAB-001`.
2. **Mencegah duplikasi** terhadap modul existing (`users`, `documents`, `regulatory-knowledge`, `exercise-management`, `CR-AEP-001 Inc. 01–12`, serta 3 rute *placeholder* di `src/App.tsx`).
3. **Menjaga pemisahan tegas (*decoupled boundaries*)** dengan sistem eksternal/masa depan (`CR-AEP-001`, `ARFF ACADEMY`, `WHMS`, dan `AVIS`) tanpa *hard runtime dependency*.
4. **Menegakkan kejujuran data & regulasi**: tidak ada angka kapasitas, jumlah armada, rasio personel, atau nilai anggaran CGK aktual yang dikarang; seluruh angka referensi menunggu verifikasi klausul primer (`PR-DJPU 06/2026`, `ICAO Annex 14 Vol I`, `Doc 9137 Part 1`) dan dokumen resmi internal CGK (`PENDING_INTERNAL_CGK_SOURCE`).
5. **Menyiapkan *gate* terkendali** per increment (`Inc. 01–11`), masing-masing membutuhkan persetujuan eksplisit Project Owner.

---

## 3. Ruang Lingkup Program (`CR-OPS-001`)

### Dalam Ruang Lingkup (Perencanaan Stage 04 — `Inc. 00–11`)
- Master Data Operasional (stasiun/pos, tipe armada, kelas peralatan, jenis bahan pemadam, kode status kelaikan, pusat biaya)
- Manajemen Personel & Kompetensi Ringkas *(metadata operasional; bukan pengganti `ARFF ACADEMY`)*
- Penjadwalan Shift / Roster & Kesiapan Kru Harian
- Registri Armada Kendaraan PKP-PK & Status Kelaikan (*Serviceable / Limited / Unserviceable*)
- Registri Peralatan & Perlengkapan Penyelamatan (*Rescue & Ancillary Equipment*)
- Manajemen Stok & Mutu Bahan Pemadam (*Principal & Complementary Extinguishing Agents*)
- Inspeksi Harian / Berkala & Temuan (*Checklist & Defect Logging*)
- Manajemen Pemeliharaan (*Preventive & Corrective Maintenance Work Orders*)
- Evaluasi Kategori PKP-PK (*Category Monitoring* berbasis parameter terverifikasi — **bukan klaim aktual tanpa sumber resmi**)
- Pelaporan Operasional & Analitik Non-AI (deterministik, ekspor CSV aman & cetak A4)
- Perencanaan Anggaran & Pemeliharaan Operasional (mengaktifkan rute `/modules/budget-planning`)
- Pemetaan Kepatuhan Operasional & Audit Kesiapsiagaan (mengaktifkan rute `/modules/readiness-compliance`, terhubung ke `REG-SYNC-01`)
- Dasbor Kesiapsiagaan Operasional Terpadu (*Strict `NO DATA` principle*; tanpa angka palsu)

### Di Luar Ruang Lingkup (`OUT OF SCOPE` / `NOT AUTHORIZED`)
- Aktivasi **AI API** atau pemrosesan LLM/OCR eksternal
- Penggunaan, impor, atau penyimpanan **data aktual CGK** (termasuk isi `CGK-AEP-2025-REV00` selama masih `BLOCKED_SOURCE_ACCESS`)
- Implementasi kode, perubahan skema database aktif, penambahan *dependency*, publikasi `storage.rules`, *billing*, dan *deployment* produksi pada Increment 00
- Penggantian sistem **HRIS/LMS (`ARFF ACADEMY`)**, **manajemen gudang/pengadaan penuh (`WHMS`)**, atau **manajemen aset/inspeksi vendor (`AVIS`)**
- Modifikasi langsung *frozen manifests* (`CR_002F`, `CR_AEP_001`, `CR_STAB_001`)

---

## 4. Pemangku Kepentingan & Tata Kelola (RACI Ringkas)

| Peran / Pihak | Tanggung Jawab Utama di `CR-OPS-001` |
|---|---|
| **Project Owner** | Otorisasi *increment*, penetapan kebijakan klasifikasi `L1–L4`, persetujuan penggunaan data resmi CGK, *budget*, dan *go/no-go* produksi. |
| **ARFF / PKP-PK Operations (`CGK / WIII`)** | Pemilik kebutuhan bisnis, validasi alur kerja shift/inspeksi/maintenance, dan penyedia dokumen internal resmi (setelah diotorisasi). |
| **Safety, Risk & Compliance / Legal** | Verifikasi klausul penuh `PR-DJPU 06/2026`, `ICAO Annex 14 Vol I`, `Doc 9137 Part 1`, serta persetujuan *compliance mapping* (SoD). |
| **IT / SOC & Infra** | Penutupan `INFRA-MALWARE-01`, `INFRA-SANDBOX-01`, publikasi `STORAGE-RULES-01`, dan *enforcement* `NODE_ENV=production` (`PERF-ENV-01`). |
| **Engineering Team** | Penyusunan arsitektur, kontrak data, pengujian regresi (`≥ 819`), keamanan fail-closed, dan keterlacakan deviasi terkontrol. |
| **QA & Auditor** | Eksekusi *Visual UAT* browser aktual (`QA-VIS-01`), validasi audit trail, SoD, dan kepatuhan prinsip `NO DATA` / `SYNTHETIC ONLY`. |

---

## 5. Prinsip Non-Negosiasi & Restriksi

1. **Zero Fabrication:** Tidak ada angka kapasitas tangki, *discharge rate*, waktu tanggap aktual, jumlah personel minimum, daftar armada CGK, maupun kode pasal regulasi yang dikarang.
2. **Strict `SYNTHETIC — NON-PRODUCTION` Tagging:** Selama otorisasi data aktual belum diberikan, seluruh fixture harus berlabel `dataOrigin: 'SYNTHETIC'`, `isOfficialCgkData: false`, dan `isActualComplianceRecord: false`.
3. **Preserve Frozen Baselines:** Seluruh file dan manifest beku `CR_002F`, `CR_AEP_001`, dan `CR_STAB_001` serta baseline **`819/819 PASS`** wajib dipertahankan.
4. **Preserve Open Issues:** Seluruh isu terbuka (`INFRA-MALWARE-01`, `INFRA-SANDBOX-01`, `STORAGE-RULES-01`, `AEP-ACCESS-01`, `AEP-TEMP-01`, `REG-GAP-01..09`, `QA-VIS-01`, `SEC-CSP-01/02`, `DEP-AUDIT-01`, `PERF-ENV-01`, `UX-AAR-01/02`, dll.) tetap aktif hingga ditutup dengan bukti aktual.
5. **Segregation of Duties (SoD) & Fail-Closed:** Setiap persetujuan kritis (`maker !== checker`), pembatasan `L1–L4`, isolasi `airportScope`, dan verifikasi server-side wajib diterapkan.
6. **Budget Ceiling:** **`USD 0`** (tanpa *dependency* berbayar, layanan cloud baru, atau AI API).

---

## 6. Kriteria Keberhasilan Increment 00

- Audit *read-only* terhadap seluruh modul existing terdokumentasi tanpa perubahan kode/DB.
- Enam (6) dokumen perencanaan resmi (`Project Charter`, `Architecture`, `Gap Analysis`, `Regulatory Traceability`, `Development Roadmap`, `Owner Decision Register`) diterbitkan lengkap.
- Seluruh manifest beku dan baseline **`819/819 PASS`** tetap utuh (`0` perubahan source code, `0` perubahan DB).
- Daftar keputusan kritis (`OD-OPS-*`) diserahkan untuk persetujuan Project Owner sebelum membuka Increment 01.

---

**Increment 01–11: NOT AUTHORIZED.**  
**PRODUCTION READINESS — BLOCKED.**  
**STOP — WAIT FOR PROJECT OWNER APPROVAL.**
