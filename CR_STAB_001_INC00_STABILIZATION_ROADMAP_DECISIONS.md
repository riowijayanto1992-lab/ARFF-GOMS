# ARFF CORE — CR-STAB-001 Stabilization Roadmap, Acceptance Criteria & Owner Decisions

**Program:** `CR-STAB-001` — Stabilization Planning (Increment 00)  
**Mode:** `PLANNING & READ-ONLY ONLY` | **Additional Budget:** `USD 0`  
**Status Otorisasi:** **`Increment 01 & Stage 04: NOT AUTHORIZED`**

---

## 1. Usulan Roadmap Stabilisasi (`CR-STAB-001`)

| Increment | Fokus | Kategori Sumber Daya | Dependency | Estimasi Biaya | Status |
|---|---|---|---|---|---|
| **Inc. 00** | Stabilization Planning (8 dokumen rencana & verifikasi baseline `790/790 PASS`) | Lokal (Read-Only) | `CSA-001` | `USD 0` | **`COMPLETED (WAIT APPROVAL)`** |
| **Inc. 01** | Security Patch Gelombang 1: `SEC-BYPASS-01`, `SEC-BYPASS-02`, `SEC-BYPASS-03`, `SEC-CSP-01`, `ISS-EXT-003` + uji keamanan baru | **Lokal (Code/Test)** | Approval PO | **`USD 0`** | **`NOT AUTHORIZED`** |
| **Inc. 02** | Least-Privilege & Defense-in-Depth: `SEC-BYPASS-04`, `SEC-BYPASS-05`, `DOC-COMMENT-01`, plus hygiene `package.json` (opsional) | **Lokal (Code/Test)** | Inc. 01 | **`USD 0`** | **`NOT AUTHORIZED`** |
| **Inc. 03** | Performance & UX Stability: code-splitting `<500 kB`, modularisasi halaman monolitik, `start` script verification, `UX-06..11` terpilih | **Lokal (Code/Test)** | Inc. 02 | **`USD 0`** | **`NOT AUTHORIZED`** |
| **Inc. 04** | QA Browser Visual UAT (`QA-VIS-01`) + Rules Playground Verification (`STG-RULES-01`) | **Eksternal (QA Browser & IAM)** | Inc. 01–03 | `USD 0` (internal) | **`NOT AUTHORIZED`** |
| **Inc. 05** | Corporate Infrastructure & Regulatory Sign-Off (`INFRA-MALWARE-01`, `INFRA-SANDBOX-01`, `REG-CGK-01`, `REG-CLAUSE-01`) | **IT/SOC, Legal & CGK Doc Control** | Inc. 04 + IT/SOC | **TBD (di luar USD 0)** | **`NOT AUTHORIZED`** |

---

## 2. Acceptance Criteria Per Fase

- **Inc. 01:**
  - Bypass non-prod ditolak `403` secara default; metadata audit lengkap teruji; `malwareScanStatus` tidak pernah false-`CLEAN` saat `malwareScanningEnabled=true` tanpa `scanRecord`; header CSP `Report-Only`/`Enforce` teruji; regresi `≥790` uji **`100% PASS`**; `bun audit --json` = `{}`.
- **Inc. 02:**
  - `SopDocument` menegakkan `confidentialityLevel`/`isRestricted` di backend & `isRestrictedJob`; `documents.delete` dilepas dari otoritas bypass/publish; regresi **`100% PASS`**.
- **Inc. 03:**
  - Initial JS chunk `<500 kB` (minified), `tsc --noEmit` & `vite build` bersih, runtime `start` terverifikasi, tanpa dependency baru.
- **Inc. 04:**
  - Screenshot & sign-off manual desktop/mobile untuk seluruh halaman + laporan lulus 10 skenario Rules Playground `storage.rules` pada named DB ID.
- **Inc. 05:**
  - Uji EICAR + negative timeout lulus pada scanner korporat nyata, `productionSandboxReady = true` disetujui IT/SOC, dokumen AEP/SOP CGK & tinjauan klausul Legal disahkan.

---

## 3. Daftar Keputusan Project Owner yang Diperlukan

| ID | Prioritas | Keputusan yang Diminta | Rekomendasi |
|---|---|---|---|
| `DEC-STAB-01` | **P0** | Setujui eksekusi **`CR-STAB-001` Increment 01** (patch lokal USD 0 untuk `SEC-BYPASS-01/02/03`, `SEC-CSP-01`, `ISS-EXT-003`)? | **Setujui** — risiko rendah, dampak keamanan paling besar, biaya USD 0. |
| `DEC-STAB-02` | **P1** | Setujui **Increment 02** (`SEC-BYPASS-04/05`, `DOC-COMMENT-01`) segera setelah Inc. 01 lulus? | **Setujui bertahap** setelah Inc. 01 diverifikasi. |
| `DEC-STAB-03` | **P1** | Setujui **Increment 03** (optimasi bundle `<500 kB`, modularisasi UI, `start` script check)? | **Setujui bertahap** agar tidak mengganggu stabilitas patch keamanan. |
| `DEC-STAB-04` | **P0 (Prod)** | Tetapkan PIC **IT/SOC** untuk `INFRA-MALWARE-01` & `INFRA-SANDBOX-01` serta **IAM** untuk uji Playground `STG-RULES-01`? | **Wajib dijadwalkan paralel** untuk membuka blokir produksi. |
| `DEC-STAB-05` | **P1 (QA)** | Tetapkan PIC **QA** untuk Visual UAT browser nyata (`QA-VIS-01`)? | **Wajib** sebelum penutupan `QA-VIS-01`. |
| `DEC-STAB-06` | **P1 (Legal/CGK)** | Tetapkan jadwal penyerahan sumber internal **AEP & SOP CGK** (`REG-CGK-01`) & verifikasi klausul rinci (`REG-CLAUSE-01`)? | **Wajib** sebelum klaim kepatuhan CGK aktual. |
| `DEC-STAB-07` | **P0 (Gate)** | Konfirmasi bahwa publikasi rules, `AI API`, `actual CGK data`, `dependency baru`, `billing`, dan **`Stage 04`** tetap **`NOT AUTHORIZED`**? | **Ya — pertahankan `NOT AUTHORIZED`.** |

---

**`Increment 01 dan Stage 04: NOT AUTHORIZED.`**  
**`PRODUCTION READINESS — BLOCKED.`**  
**`STOP — WAIT FOR PROJECT OWNER APPROVAL.`**
