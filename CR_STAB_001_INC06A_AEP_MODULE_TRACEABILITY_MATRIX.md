# ARFF CORE — CR-STAB-001
## INCREMENT 06A — AEP MODULE TRACEABILITY MATRIX (`CR-AEP-001` Inc. 01–12)

| Atribut | Nilai |
|---|---|
| **Dokumen Sumber** | `CGK-AEP-2025-REV00` (`SOURCE_RECEIVED — PENDING_VALIDATION`, `BLOCKED_SOURCE_ACCESS`) |
| **Target Pemetaan** | Seluruh modul `CR-AEP-001` Increment 01–12 (Baseline V1.0 — Non-Production Synthetic Only) |
| **Status Pemetaan Isi Aktual** | **`BLOCKED_SOURCE_ACCESS`** (Tidak ada BAB/Appendix aktual yang dikarang) |

---

## Matriks Keterlacakan `CGK-AEP-2025-REV00` ↔ `CR-AEP-001` Inc. 01–12

| Inc. | Modul `CR-AEP-001` | Area Konten AEP CGK yang Diperlukan *(menunggu inventarisasi 9 BAB / 13 Appendix)* | Klasifikasi Sensitivitas yang Diharapkan | Status Traceability Saat Ini | Catatan Kesiapan / Dampak |
|---:|---|---|---|---|---|
| **01** | **Master Data** | Kategori RFF resmi, unit/armada, instansi eksternal, peran & struktur komando lokal CGK | `L2`–`L3` | `PENDING_SOURCE_ACCESS` | Saat ini memakai master data sintetis. |
| **02** | **Scenario Builder** | Jenis skenario keadaan darurat resmi, zona/grid bandara, *staging area*, asumsi lokal | `L3`–`L4` | `PENDING_SOURCE_ACCESS` | Peta grid & titik kumpul berpotensi `L4_CONFIDENTIAL`. |
| **03** | **Scenario Generator (Deterministic, Non-AI)** | Template grounding terverifikasi (`documentId + versionId + sha256`) | `L3` | `BLOCKED_BY_SECURITY_GATE` | **AI API tetap `NOT AUTHORIZED`**; tidak ada grounding isi CGK sebelum scanner/sandbox siap. |
| **04** | **MSEL Builder** | Alur eskalasi, *triggers*, saluran komunikasi, & urutan respons baku CGK | `L3` | `PENDING_SOURCE_ACCESS` | Kontrak MSEL siap menerima referensi pasal setelah dokumen `VERIFIED`. |
| **05** | **Tabletop Simulation (TTX)** | Peran EOC, struktur *Incident Commander*, dan keputusan operasional standar | `L3` | `PENDING_SOURCE_ACCESS` | Tetap terisolasi dengan banner `SIMULASI LATIHAN`. |
| **06** | **Resource & Agency Coordination** | Daftar instansi pendukung, MoU, klaster darurat, & kontak *salvage* (terkait `PR-DJPU 06/2026`) | `L3`–`L4` | `PENDING_SOURCE_ACCESS` | Kontak pribadi/kritis wajib diproteksi `L4` & RBAC ketat. |
| **07** | **Exercise Evaluation** | Kriteria evaluasi kualitatif resmi, sasaran latihan, & tolok ukur lokal CGK | `L2`–`L3` | `PENDING_SOURCE_ACCESS` | Dilarang mengarang target waktu respons resmi CGK. |
| **08** | **After Action Review (AAR, A4)** | Format resmi AAR/laporan latihan & rantai pengesahan pejabat CGK | `L3` | `PENDING_SOURCE_ACCESS` | Catatan UI Inc. 05: perbaiki `print-break-avoid` & 3 tabel cetak (`UX-AAR-01/02`). |
| **09** | **CAPA Monitoring** | Alur tindak lanjut *deficiencies* & mekanisme revisi AEP/SOP terkendali | `L2`–`L3` | `PENDING_SOURCE_ACCESS` | SoD maker-checker sudah tersedia di layanan. |
| **10** | **Regulatory Compliance Mapping** | Peta regulasi resmi yang dirujuk di dalam AEP vs `PR-DJPU 06/2026`, `PR 21/2023`, `PM 95/2021`, `ICAO` | `L2` | `PENDING_SOURCE_ACCESS` | `shared/aepCompliance.ts` perlu CR sinkronisasi `REG-SYNC-01` (terpisah). |
| **11** | **Exercise Intelligence Dashboard** | KPI/agregasi riwayat latihan nyata & siklus tahunan | `L2` | `NO DATA` (Strict) | Tetap menampilkan `NO DATA` sampai data operasional nyata diotorisasi. |
| **12** | **Unified Workspace Integration** | Hak akses `L3`/`L4`, isolasi bandara, dan *audit trail* lintas modul | `L3`–`L4` | `READY (Non-Prod Shell)` | Terisolasi non-production; produksi tetap `BLOCKED`. |
