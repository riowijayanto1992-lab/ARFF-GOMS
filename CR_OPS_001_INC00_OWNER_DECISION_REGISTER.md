# ARFF CORE — STAGE 04 (`CR-OPS-001`)
## INCREMENT 00 — OWNER DECISION REGISTER

| Atribut | Nilai |
|---|---|
| **Stage / Change Request** | **Stage 04 — `CR-OPS-001`** |
| **Increment** | **`Increment 00 — Project Charter & Architecture`** |
| **Tanggal** | `2026-12-30` |
| **Anggaran Tambahan** | **`USD 0`** |

---

## 1. Keputusan yang Telah Ditetapkan Project Owner

| ID | Keputusan | Status | Tanggal | Catatan |
|---|---|---|---|---|
| `OD-OPS-00A` | `CR-STAB-001 Baseline V1.0` | **`ACCEPTED & FROZEN WITH CONDITIONS`** | `2026-12-30` | Manifest `CR_STAB_001_BASELINE_FREEZE_V1_MANIFEST.json` tetap beku; `819/819 PASS`. |
| `OD-OPS-00B` | `CR-OPS-001 Increment 00 (Project Charter & Architecture)` | **`APPROVED — PLANNING ONLY`** | `2026-12-30` | Tanpa implementasi kode, DB, dependency, AI API, billing, atau deployment. |
| `OD-OPS-00C` | `CR-OPS-001 Increment 01–11` | **`NOT AUTHORIZED`** | `2026-12-30` | Memerlukan otorisasi tertulis bertahap per increment. |
| `OD-OPS-00D` | `AI API`, `Actual CGK Data`, `Billing`, `Production Deployment` | **`NOT AUTHORIZED`** | `2026-12-30` | **`PRODUCTION READINESS — BLOCKED.`** |

---

## 2. Keputusan Tertunda yang Memerlukan Persetujuan Project Owner

| ID | Topik Keputusan | Opsi yang Disarankan | Dampak / Increment Terkait | Status |
|---|---|---|---|---|
| `OD-OPS-01` | **Otorisasi Mulai `CR-OPS-001 Inc. 01`** *(Master Data Operasional & Layered RBAC — Synthetic Only, USD 0)* | (A) Setujui **isolated preview/service mode** (seperti pola `CR-AEP-001`, tanpa menyentuh `server/app.ts` / `App.tsx`); atau (B) Setujui pemasangan lazy route langsung ke aplikasi utama non-produksi. | Menentukan dampak ke manifest beku `CR_002F`/`CR_AEP_001`/`CR_STAB_001`. | **`PENDING_OWNER_DECISION`** |
| `OD-OPS-02` | **Strategi RBAC Operasional** | **(Rekomendasi):** Gunakan *layered capability* **`hasOpsCapability()`** tanpa mengubah `shared/rbac.ts` (10 × 18 *frozen*); alternatif: perluas `shared/rbac.ts` dengan *permission* `ops.*` eksplisit pada CR terpisah. | Menghindari *proxy permission* (`documents.delete`) & menjaga *backward compatibility*. | **`PENDING_OWNER_DECISION`** |
| `OD-OPS-03` | **Aktivasi Rute Existing `/modules/budget-planning` & `/modules/readiness-compliance`** | Tetap *placeholder* hingga `Inc. 09–10`, kemudian ganti secara lazy-loaded dengan otorisasi peran ketat (bukan `dashboard.read`). | Mencegah duplikasi menu di `AppShell.tsx` & menjaga bundle `< 500 kB`. | **`PENDING_OWNER_DECISION`** |
| `OD-OPS-04` | **Otorisasi Sinkronisasi Regulasi (`REG-SYNC-01`)** | Setujui pembaruan terkontrol `shared/aepCompliance.ts` (`PR-DJPU 06/2026` `in_force`, `PR 30/2022` `revoked`, `PR 21/2023` `in_force`, `KP 326/2019` `revoked`, `Doc 9137 Part 1 & 3`) — dikerjakan dengan manifest deviasi terkontrol. | Menutup referensi usang `PR 30/2022` sebelum `Inc. 10`. | **`PENDING_OWNER_DECISION`** |
| `OD-OPS-05` | **Penyediaan Salinan Resmi Regulasi Primer & Parameter Kategori PKP-PK** | Tim Legal/ARFF menyediakan PDF penuh **`PR-DJPU 06/2026`**, salinan berlisensi **`ICAO Annex 14 Vol I` (9th Ed., Amdt 18)**, dan **`Doc 9137 Part 1` (4th Ed. + Amdt 1 2023)** sebelum mengaktifkan rumus aktual `Inc. 08`. | Selama belum tersedia, `Inc. 08` hanya boleh berjalan dengan mode **`NO DATA / CONFIGURABLE PENDING_VERIFICATION`**. | **`PENDING_OWNER_DECISION`** |
| `OD-OPS-06` | **Tata Kelola Integrasi Eksternal (`ARFF ACADEMY`, `WHMS`, `AVIS`)** | Konfirmasi apakah ketiga sistem sudah memiliki pemilik sistem, jadwal API, dan izin keamanan IT/SOC; selama belum ada, pertahankan status **`CONTRACT DEFINED — NOT INTEGRATED`**. | Mencegah *hard coupling* dan biaya integrasi tak terencana. | **`PENDING_OWNER_DECISION`** |
| `OD-OPS-07` | **Kebijakan Klasifikasi `L1–L4` & Akses `CGK-AEP-2025-REV00`** | Tetapkan pemisahan resmi `L3` vs `L4` (`AEP-CLASS-01`) dan jalankan gate IT/SOC sebelum membuka akses baca terkontrol (`AEP-ACCESS-01`, `AEP-TEMP-01`). | Menentukan perlindungan data operasional sensitif. | **`PENDING_OWNER_DECISION`** |
| `OD-OPS-08` | **Jendela Pemeliharaan Isu Terbuka `CR-STAB-001`** | Jadwalkan eksekusi Manual Visual UAT (`QA-VIS-01`), *fix* non-breaking `UX-AAR-01/02`, penutupan IT/SOC (`INFRA-MALWARE-01`, `INFRA-SANDBOX-01`, `STORAGE-RULES-01`), serta *review* `DEP-AUDIT-01` (`minimatch@11.0.21`). | Mengurangi utang teknis dan menyiapkan jalan menuju *production readiness*. | **`PENDING_OWNER_DECISION`** |

---

## 3. Daftar Isu Terbuka & Blocker yang Tetap Dipertahankan (Dari `CR-STAB-001`)

- **CRITICAL / BLOCKED:** `INFRA-MALWARE-01`, `INFRA-SANDBOX-01` (`productionSandboxReady: false`), `STORAGE-RULES-01`, `AEP-ACCESS-01` (`CGK-AEP-2025-REV00`: `SOURCE_RECEIVED — PENDING_VALIDATION`, `BLOCKED_SOURCE_ACCESS`).
- **HIGH / OPEN:** `AEP-TEMP-01`, `AEP-CLASS-01`, `AEP-SIGN-01`, `REG-GAP-01..09` (`REG-SYNC-01`), `QA-VIS-01` (**`NOT TESTED`**), `SEC-CSP-01` (HTML `Report-Only`).
- **MEDIUM / MODERATE / LOW:** `SEC-CSP-02`, `DEP-AUDIT-01` (`minimatch@11.0.21`), `PERF-ENV-01`, `UX-AAR-01`, `UX-AAR-02`, `UX-CLK-01`, `UX-DLG-01`, `UX-ERR-01`, `PKG-HYGIENE-01`, `TS-UNUSED-01`.

---

**Increment 01–11: NOT AUTHORIZED.**  
**PRODUCTION READINESS — BLOCKED.**  
**STOP — WAIT FOR PROJECT OWNER APPROVAL.**
