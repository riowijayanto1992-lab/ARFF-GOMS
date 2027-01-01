# ARFF CORE — Proposed Stage 04–07 Master Roadmap 2027

**Status:** **`PROPOSED ONLY — STAGE 04 IS NOT AUTHORIZED`**  
**Basis:** Hasil audit `CSA-001` (`2026-12-29`) & baseline beku `CR-AEP-001 V1.0`.  
Seluruh tahapan di bawah memerlukan keputusan anggaran, keamanan, dan persetujuan tertulis Project Owner terpisah.

---

## Stage 04 (Q1 2027) — Security Hardening, Real Persistence & Visual QA (**`NOT AUTHORIZED`**)
- Eksekusi `CSA_001_SECURITY_REMEDIATION_ROADMAP.md` (Fase R1–R2: `SEC-BYPASS-01..05`, `CSP`, `storage.rules` test).
- Rancangan & aktivasi persistensi Firestore/DB terenkripsi untuk modul `CR-AEP-001` (menggantikan store in-memory).
- Pelaksanaan **Visual UAT nyata** di browser desktop & mobile (termasuk SVG charts, cetak `A4` AAR, Hero Banner WIB `#00C8C8`).
- Penyelesaian backlog `UX-06..11` (termasuk code-splitting bundle `<500 kB`, sinkronisasi URL routing, dan modularisasi 4 halaman monolitik).
- Pembersihan `package.json` (`devDependencies` hygiene) dan validasi runtime container (`start` script).

## Stage 05 (Q2 2027) — IT/SOC Infrastructure, Regulatory Validation & Pilot Readiness
- Integrasi corporate malware scanner & OS sandbox produksi (`productionSandboxReady = true`).
- Impor & verifikasi dokumen primer internal CGK (`AEP` & `SOP` — menutup `PENDING_INTERNAL_CGK_SOURCE`).
- Verifikasi teks klausul rinci `UU 1/2009`, `PM 95/2021`, dan `KP 172/2017` bersama Legal/Compliance.
- Backup/restore drill, load testing, dan penetration testing independen.
- **Controlled Staging Pilot** dengan data terklasifikasi sesuai otorisasi CISO/Project Owner.

## Stage 06 (Q3 2027) — Operational Modules Expansion (L0 → L3)
- Pengembangan penuh modul placeholder:
  - `OPS-HIRA`: Keselamatan & Manajemen Risiko (HIRA, risk register, mitigasi).
  - `OPS-BUDGET`: Anggaran & Perencanaan Operasional.
  - `OPS-AUDIT`: Audit Kesiapsiagaan & Kepatuhan operasional.
- Evaluasi apakah dukungan **multi-airport** (`multiAirportEnabled`) akan diaktifkan untuk bandara lain di bawah PT Angkasa Pura Indonesia.

## Stage 07 (Q4 2027) — Production Go-Live Evaluation & Controlled AI/OCR Study
- Evaluasi formal **Production Go-Live** oleh Project Owner, IT/SOC, Legal, dan Operasi ARFF CGK (hanya jika seluruh gate Stage 04–06 lulus).
- Kajian terpisah (dengan anggaran & risk assessment sendiri) untuk:
  - AI Assistant / RAG terkendali (zero hallucination, sitasi sumber primer terverifikasi).
  - OCR terisolasi untuk dokumen pindaian historis.

---

**Peringatan Tata Kelola:** Dokumen ini bersifat **usulan perencanaan 2027** dan **tidak memberikan otorisasi** pelaksanaan Stage 04, penggunaan AI API, billing, data aktual CGK, maupun deployment produksi.
