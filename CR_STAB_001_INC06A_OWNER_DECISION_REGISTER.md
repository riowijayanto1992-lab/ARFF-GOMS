# ARFF CORE — CR-STAB-001
## INCREMENT 06A — OWNER DECISION REGISTER

| Atribut | Nilai |
|---|---|
| **Program / Change Request** | `CR-STAB-001` — Increment 06A |
| **Tanggal** | `2026-12-30` |
| **Status** | **`MENUNGGU KEPUTUSAN PROJECT OWNER`** |

---

## Keputusan Prioritas yang Diperlukan

| ID | Prioritas | Keputusan yang Diminta | Opsi yang Disarankan | Dampak bila Ditunda |
|---|---|---|---|---|
| `OD-06A-01` | **P0** | **Mekanisme Akses Sah & Lingkungan Validasi `CGK-AEP-2025-REV00` (`L3`)** | **(a)** Tahan pemrosesan digital di ARFF CORE hingga IT/SOC mengaktifkan Malware Scanner, OS Sandbox, & `storage.rules`; lakukan telaah manual **offline** oleh tim Compliance/ARFF CGK lalu masukkan *metadata/ringkasan ter-redaksi* saja. *(Dilarang mengunggah PDF L3 ke lingkungan non-production tanpa izin IT/SOC.)* | `AEP-ACCESS-01` tetap `BLOCKED_SOURCE_ACCESS`; seluruh pemetaan 9 BAB / 13 Appendix tertunda. |
| `OD-06A-02` | **P1** | **Konfirmasi Revisi Terkini & Status Berlaku AEP CGK** | Minta Document Control CGK mengonfirmasi apakah `CGK-AEP-2025-REV00` (`4 Agu 2025`) masih berlaku atau sudah ada **Revisi 01 / Addendum 2026** pasca `PR-DJPU 06/2026` (`1 Jul 2026`) & `UU 21/2025` (`24 Des 2025`). | Risiko membangun kebutuhan di atas referensi usang (`PR 30/2022` `REVOKED`). |
| `OD-06A-03` | **P1** | **Pengesahan Klasifikasi Bertingkat (`L3` vs `L4`)** | Tetapkan bagian mana dari 9 BAB / 13 Appendix yang `L3 — RESTRICTED` dan bagian mana yang wajib dinaikkan ke `L4 — CONFIDENTIAL` (peta grid, kontak darurat/krisis, *salvage*, keamanan). | Mencegah kebocoran data sensitif ketika integrasi dokumen dibuka kelak (`AEP-CLASS-01`). |
| `OD-06A-04` | **P1** | **Otorisasi CR Sinkronisasi Register Regulasi (`REG-SYNC-01`)** | Setujui pembaruan terkontrol `shared/aepCompliance.ts` (tetap non-prod, `USD 0`) untuk memasukkan `PR-DJPU 06/2026` (`in_force`), `PR 30/2022` (`revoked`), `PR 21/2023` (`in_force`), `KP 326/2019` (`revoked`), & `ICAO Doc 9137 Part 1/3`. | Register kepatuhan kode tertinggal dari status hukum nasional 2026. |
| `OD-06A-05` | **P2** | **Penugasan Eksekusi Manual Visual UAT (`QA-VIS-01`)** | Jalankan 26 butir `CR_STAB_001_INC05_MANUAL_VISUAL_UAT_CHECKLIST.md` di browser aktual termasuk uji konsol CSP `Report-Only`. | Visual UAT & CSP HTML enforcing tetap `NOT TESTED` / `BLOCKED`. |
| `OD-06A-06` | **P2** | **Otorisasi Perbaikan Minor UI/AAR & Maintenance `minimatch`** | Jadwalkan CR kecil non-breaking terpisah untuk memperbaiki `UX-AAR-01/02` (`break-inside-avoid` + `@page A4` + wrapper tabel), serta maintenance window untuk `minimatch@11.0.21` (dev-tooling). | Cetak AAR A4 berpotensi memotong tabel/seksi antarhalaman. |

---

**INCREMENT 07 DAN STAGE 04: NOT AUTHORIZED.**  
**PRODUCTION READINESS — BLOCKED.**  
**STOP — WAIT FOR PROJECT OWNER APPROVAL.**
