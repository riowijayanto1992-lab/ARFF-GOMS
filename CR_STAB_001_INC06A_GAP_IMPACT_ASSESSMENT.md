# ARFF CORE — CR-STAB-001
## INCREMENT 06A — AEP GAP & IMPACT ASSESSMENT

| Atribut | Nilai |
|---|---|
| **Dokumen Acuan** | `CGK-AEP-2025-REV00` (`SOURCE_RECEIVED — PENDING_VALIDATION`, **`BLOCKED_SOURCE_ACCESS`**) |
| **Tanggal** | `2026-12-30` |
| **Cakupan Dampak** | Kebutuhan Sistem Saat Ini, Stage 04 (*AI / Intelligence Readiness*), dan Stage 05 (*Operationalization & Production*) |

---

## 1. Gap Regulasi & Akses Teridentifikasi

1. **`AEP-ACCESS-01` (`CRITICAL`, `BLOCKED_SOURCE_ACCESS`):** File PDF resmi 474 halaman `CGK-AEP-2025-REV00` tidak tersedia di workspace dan prasyarat keamanan pengolahan `L3 — RESTRICTED` (Malware Scanner produksi, OS Sandbox parser, publikasi `storage.rules`, dan persetujuan keamanan lingkungan) belum terpenuhi.
2. **`AEP-TEMP-01` (`HIGH`, `OPEN`):** Tanggal pengesahan tercantum (`4 Agustus 2025`) mendahului **`PR-DJPU 06 Tahun 2026`** (`1 Jul 2026`, mencabut `PR 30/2022`), **`UU No. 21 Tahun 2025`** (`24 Des 2025`), serta tahap berlaku **`ICAO Annex 14 Vol I Amdt 18`** (`27 Nov 2025` & **`26 Nov 2026` Sec. 9.7 *ground handling***). Wajib dikonfirmasi apakah Revisi 01 / Addendum telah diterbitkan.
3. **`AEP-CLASS-01` (`HIGH`, `PENDING_OWNER_CONFIRMATION`):** Dokumen diajukan sebagai **`L3 — RESTRICTED`**, namun bagian spesifik dalam 13 Appendix (mis. peta grid, daftar kontak darurat, *salvage*, atau skenario keamanan) berpotensi **`L4 — CONFIDENTIAL`**. Diperlukan kebijakan pemisahan klasifikasi per bagian (*section-level redaction/tiering*).
4. **`AEP-SIGN-01` (`HIGH`, `NOT VERIFIED`):** Lembar pengesahan asli, jabatan pejabat penandatangan, nomor SK, dan integritas halaman 1–474 (SHA-256) belum dapat diverifikasi.

---

## 2. Perubahan Kebutuhan Sistem yang Diproyeksikan

*(Dicatatkan sebagai kebutuhan desain masa depan — **tidak** diimplementasikan pada Inc. 06A.)*

| ID | Kebutuhan Sistem | Dampak Teknis |
|---|---|---|
| `REQ-AEP-01` | **Skema Dokumen Besar (474 Halaman)** | Validasi batas ukuran unggahan, ekstraksi bertahap/asinkron berbasis antrean di dalam OS Sandbox, dan pemecahan indeks per BAB/Appendix (hindari pemrosesan monolitik dalam memori). |
| `REQ-AEP-02` | **Klasifikasi Bertingkat per BAB/Appendix (`L3` vs `L4`)** | Dukungan penandaan `confidentialityLevel` pada level *chunk/section* (bukan hanya level dokumen induk) agar bagian `L4` tidak bocor ke peran `L3`. |
| `REQ-AEP-03` | **Sinkronisasi Register Regulasi (`REG-SYNC-01`)** | Perbarui `shared/aepCompliance.ts` untuk `PR-DJPU 06/2026` (`in_force`), `PR 30/2022` (`revoked`), `PR 21/2023` (`in_force`), `KP 326/2019` (`revoked`), dan `ICAO Doc 9137 Part 1 & 3`. |
| `REQ-AEP-04` | **Deteksi Revisi & Peringatan Kedaluwarsa Tahunan** | Tambahkan peringatan otomatis tinjauan AEP apabila usia revisi melebihi 12 bulan (bila dikonfirmasi klausul resmi Legal). |
| `REQ-AEP-05` | **Validasi Klaster & Kontak *Salvage*** | Pastikan entitas *Agency Coordination* (`CR-AEP-001` Inc. 06) mendukung atribut klaster *salvage* sesuai `PR-DJPU 06/2026`. |

---

## 3. Potensi Dampak terhadap Stage 04–05

| Tahap | Dampak Langsung | Status Gerbang |
|---|---|---|
| **Stage 04 (AI / Grounding & Advanced Intelligence)** | **Tidak boleh** melakukan grounding/indexing atas `CGK-AEP-2025-REV00` sebelum `AEP-ACCESS-01`, `AEP-CLASS-01`, `AEP-TEMP-01`, `INFRA-MALWARE-01`, dan `INFRA-SANDBOX-01` ditutup serta izin AI API/data diberikan. Risiko halusinasi & kebocoran `L3`/`L4` tinggi bila dipaksakan. | **`NOT AUTHORIZED`** |
| **Stage 05 (Production & Operational Compliance)** | Klaim kepatuhan operasional aktual CGK, dasbor KPI nyata, dan operasionalisasi *closed-loop* CAPA bergantung penuh pada status `VERIFIED` dari AEP terkini (Revisi 00/01 yang sudah harmonis dengan `PR-DJPU 06/2026`). | **`BLOCKED`** |
