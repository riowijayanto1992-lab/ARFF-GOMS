# ARFF CORE — STAGE 04 (`CR-OPS-001`)
## INCREMENT 00 — DEVELOPMENT ROADMAP (INCREMENT 00–11)

| Atribut | Nilai |
|---|---|
| **Stage / Change Request** | **Stage 04 — `CR-OPS-001`** (*Operational Management & Readiness*) |
| **Rentang Roadmap** | **`Increment 00 – 11` (12 Increment)** |
| **Tanggal** | `2026-12-30` |
| **Anggaran Tambahan** | **`USD 0`** (tanpa AI API, tanpa dependency berbayar, tanpa billing) |
| **Lingkungan Target** | `NON-PRODUCTION SYNTHETIC ONLY` |
| **Status Otorisasi Saat Ini** | **`Inc. 00`: `APPROVED — PLANNING ONLY`** · **`Inc. 01–11`: `NOT AUTHORIZED`** |
| **Production Readiness** | **`PRODUCTION READINESS — BLOCKED.`** |

> **Aturan Gerbang (*Stage-Gate*):** Setiap increment hanya dapat dimulai setelah persetujuan tertulis Project Owner. Seluruh increment wajib menjaga **`≥ 819/819 PASS`**, `tsc --noEmit` 0 error, `NODE_ENV=production` initial eager JS+CSS **`< 500 kB`** (`React.lazy()`), nol mutasi manifest beku sebelumnya, dan label **`SYNTHETIC — NON-PRODUCTION`** tanpa data CGK aktual.

---

## Peta Jalan Lengkap `Increment 00–11`

| Inc. | Nama Deliverable | Cakupan Fungsional Utama | Ketergantungan / Prasyarat | Kriteria Lulus (*Exit Gate*) | Status Otorisasi |
|---|---|---|---|---|---|
| **`Inc. 00`** | **Project Charter & Architecture** | Audit *read-only* existing, Gap Analysis, arsitektur fungsional, model data, RBAC berlapis, workflow, batas integrasi (`CR-AEP-001`, `ARFF ACADEMY`, `WHMS`, `AVIS`), Regulatory Traceability, Roadmap `00–11`, Owner Decision Register. | `CR-STAB-001 Baseline V1.0` (`FROZEN WITH CONDITIONS`). | 6 dokumen diterbitkan; `0` perubahan kode/DB/manifest beku. | **`APPROVED — PLANNING ONLY`** |
| **`Inc. 01`** | **Operational Master Data & Layered RBAC** | Kontrak `shared/opsMasterData.ts`, *envelope* audit `OpsAuditEnvelope`, lapisan `hasOpsCapability()`, stasiun/pos, tipe armada, kelas peralatan, jenis bahan pemadam, kode status kelaikan, & *cost center* (`SYNTHETIC`). | Persetujuan `OD-OPS-01` & `OD-OPS-02`. | Unit & RBAC/SoD/airport-isolation tests PASS; `0` mutasi `shared/rbac.ts` (kecuali disetujui `OD-OPS-02`). | **`NOT AUTHORIZED`** |
| **`Inc. 02`** | **Personnel Profiles & Crew Readiness** | Profil operasional personel (merujuk opsional `linkedUserUid` dari `users` — **anti-duplikasi**), unit/regu, posisi operasional, & kontrak baca-saja **`QualificationStatusPort`** (`ARFF ACADEMY`: `NOT_INTEGRATED`). | `Inc. 01` selesai & diterima. | Fail-closed saat kualifikasi `unknown`/`expired`; tidak ada PII nyata CGK. | **`NOT AUTHORIZED`** |
| **`Inc. 03`** | **Shift Scheduling & Roster Management** | Template shift, penjadwalan roster per pos/regu, pengajuan & persetujuan *swap shift* (SoD), absensi shift harian, dan indikator *staffing threshold* berbasis konfigurasi (tanpa angka minimum fiktif). | `Inc. 02` selesai & diterima. | Anti-double-booking, SoD swap, & isolasi bandara teruji penuh. | **`NOT AUTHORIZED`** |
| **`Inc. 04`** | **Fleet / Vehicle Registry** | Registri armada PKP-PK (`ops_vehicles`), klasifikasi peran kendaraan, status kelaikan (*Serviceable / Limited / Unserviceable / Out of Service*), meter/jam operasi, tautan manual `TEC` (`documents`), & port pasif `AVIS` (`NOT_INTEGRATED`). | `Inc. 01` selesai & diterima. | Transisi status kelaikan teraudit penuh; tanpa daftar armada nyata CGK. | **`NOT AUTHORIZED`** |
| **`Inc. 05`** | **Equipment & Extinguishing Agents Ledger** | Inventaris peralatan penyelamatan (`ops_equipment`, jadwal kalibrasi) + *append-only ledger* bahan pemadam (`ops_extinguishing_agents` & `ops_agent_transactions`: air, *principal foam*, *complementary*), lot/expiry, uji mutu, & port pasif `WHMS` (`NOT_INTEGRATED`). | `Inc. 01` & `Inc. 04`. | Saldo deterministik anti-negatif; *stock adjustment* wajib SoD. | **`NOT AUTHORIZED`** |
| **`Inc. 06`** | **Daily & Periodic Inspections** | Template inspeksi dinamis (`shift`/`daily`/`weekly`/`monthly`), eksekusi inspeksi kendaraan/peralatan/bahan pemadam/pos, pencatatan defek (`ops_defects`), lampiran bukti via `DocumentService` (tetap menghormati `INFRA-MALWARE-01`). | `Inc. 03`, `Inc. 04`, `Inc. 05`. | Defek kritis memicu peringatan status kelaikan otomatis & audit event. | **`NOT AUTHORIZED`** |
| **`Inc. 07`** | **Preventive & Corrective Maintenance (CMMS)** | Jadwal PM, *work order* CM dari defek inspeksi, *downtime tracking*, catatan suku cadang (referensi pasif `WHMS`), serta verifikasi independen *Return-to-Service* (`maker !== checker`). | `Inc. 06` selesai & diterima. | Uji negatif SoD RTS (`maker === checker` ditolak `403`); riwayat *downtime* akurat. | **`NOT AUTHORIZED`** |
| **`Inc. 08`** | **PKP-PK Category Monitoring Engine** | Mesin evaluasi deterministik kategori PKP-PK (*Category Monitoring* & *remission/downgrade alert*) menggunakan `ConfigurableRuleSet`. **Jika rule set atau input belum lengkap/terverifikasi → wajib `NO DATA / INCOMPLETE`.** | `Inc. 03`, `Inc. 04`, `Inc. 05`, `Inc. 07` + **`OD-OPS-05` (`REG-CLAUSE-02` & `REG-ICAO-TEXT-01` untuk parameter aktual)**. | Zero fabricated formulas; pengujian deterministik batas/remisi/NO DATA. | **`NOT AUTHORIZED`** |
| **`Inc. 09`** | **Operational Reporting & Budget Planning** | Laporan shift harian, kelaikan armada, *ledger* bahan pemadam, rekap PM/CM (CSV *formula-injection safe* & cetak A4 dengan `@page { size: A4; }` — tanpa bug `UX-AAR-01/02`) + aktivasi rute `/modules/budget-planning` (`ops_budget_plans`, SoD persetujuan). | `Inc. 04`–`Inc. 08`. | Verifikasi ekspor CSV aman, A4 print styling terdefinisi, & RBAC anggaran. | **`NOT AUTHORIZED`** |
| **`Inc. 10`** | **Operational Compliance & Readiness Audit** | Penyelesaian **`REG-SYNC-01`** (`PR-DJPU 06/2026` `in_force`, `PR 30/2022` `revoked`, `PR 21/2023`, `Doc 9137 Part 1 & 3`), matriks kepatuhan operasional, & aktivasi `/modules/readiness-compliance` (anti regulasi dicabut & anti `compliant_actual` sintetis). | `Inc. 08`, `Inc. 09`, + persetujuan `OD-OPS-04` (`REG-SYNC-01`). | Validator memblokir regulasi dicabut & klaim kepatuhan aktual sintetis. | **`NOT AUTHORIZED`** |
| **`Inc. 11`** | **Integrated Readiness Dashboard & Freeze Candidate** | Dasbor Kesiapsiagaan Operasional terpadu (strict **`NO DATA`**, pure SVG charts, *read-only* snapshot lintas `Inc. 01–10` + port *read-only* ke `CR-AEP-001`), regresi penuh, *bundle budget* `< 500 kB`, & paket `CR-OPS-001 Baseline Freeze V1.0 Candidate`. | `Inc. 01–10` selesai + `QA-VIS-01` (manual browser checklist). | Full regression PASS, `NODE_ENV=production` JS+CSS `< 500 kB`, rekonsiliasi deviasi `0` tak terotorisasi. | **`NOT AUTHORIZED`** |

---

## Ketergantungan Paralel Lintas-Program (Wajib Sebelum Produksi, di Luar `Inc. 00`)

1. **IT / SOC:** `INFRA-MALWARE-01`, `INFRA-SANDBOX-01`, publikasi `STORAGE-RULES-01`, *enforcement* `PERF-ENV-01` (`NODE_ENV=production`).
2. **QA / Owner:** Eksekusi Manual Visual UAT (`QA-VIS-01`) & evaluasi browser *enforcing* `SEC-CSP-01/02`.
3. **Legal / Compliance / Document Control CGK:** `REG-CLAUSE-01..03`, `REG-ICAO-TEXT-01`, akses & validasi `CGK-AEP-2025-REV00` (`AEP-ACCESS-01`, `AEP-TEMP-01`, `AEP-CLASS-01`, `AEP-SIGN-01`), dan `REG-CGK-OPS-INTERNAL`.
4. **Maintenance Window (Opsional/Terotorisasi):** Pembaruan `DEP-AUDIT-01` (`minimatch@11.0.21`), perbaikan non-breaking `UX-AAR-01/02`, serta kebersihan aset `PKG-HYGIENE-01`.

---

**Increment 01–11: NOT AUTHORIZED.**  
**PRODUCTION READINESS — BLOCKED.**
