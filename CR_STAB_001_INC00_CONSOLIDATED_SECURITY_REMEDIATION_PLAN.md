# ARFF CORE — CR-STAB-001 Consolidated Security Remediation Plan

**Program:** ARFF CORE — Stabilization Planning (`CR-STAB-001`, Increment 00)  
**Basis:** `CSA-001` (7 dokumen audit) & `CR-AEP-001 Baseline Freeze V1.0`  
**Mode:** **PLANNING & READ-ONLY ONLY** | **Additional Budget:** **`USD 0`**  
**Baseline Verified:** **`790/790 PASS`** (`23 suites`, `0 fail`, `0 skipped`, `122816.28 ms`), `CR_AEP_001` (`12/12`, `11/11`, `8/8` MATCH), `CR_002F` (`19/20` MATCH, hanya `package.json` baris 13 `scripts.test`).  
**Authorization Status:** **`Increment 01 & Stage 04: NOT AUTHORIZED`**

---

## 1. Pemisahan Tegas: Lokal USD 0 vs Ketergantungan Eksternal

| Kategori | Item Remediasi | Kebutuhan Eksternal | Estimasi Biaya | Gate Otorisasi |
|---|---|---|---|---|
| **A. Lokal (Code/Test — USD 0)** | `SEC-BYPASS-01` (default-off / blokir bypass) | Tidak ada | `USD 0` | Memerlukan otorisasi `CR-STAB-001` Inc. 01 |
| **A. Lokal (Code/Test — USD 0)** | `SEC-BYPASS-02` (metadata audit bypass lengkap) | Tidak ada | `USD 0` | Inc. 01 |
| **A. Lokal (Code/Test — USD 0)** | `SEC-BYPASS-03` (fix false-`CLEAN` di `knowledgeService.ts:323,442,566` & `:167`) | Tidak ada | `USD 0` | Inc. 01 |
| **A. Lokal (Code/Test — USD 0)** | `SEC-BYPASS-04` (`confidentialityLevel`/`isRestricted` pada `SopDocument` + `isRestrictedJob`) | Tidak ada | `USD 0` | Inc. 02 |
| **A. Lokal (Code/Test — USD 0)** | `SEC-BYPASS-05` (izin khusus non-proxy di `shared/rbac.ts` menggantikan `documents.delete`) | Tidak ada | `USD 0` | Inc. 02 |
| **A. Lokal (Code/Test — USD 0)** | `SEC-CSP-01` (header `Content-Security-Policy` `Report-Only` → `Enforce` di `requestContext.ts`) | Tidak ada | `USD 0` | Inc. 01 |
| **A. Lokal (Code/Test — USD 0)** | `ISS-EXT-003` (rekonsiliasi formal & bukti `bun audit --json` = `{}`) | Tidak ada | `USD 0` | Inc. 01 |
| **A. Lokal (Code/Test — USD 0)** | `DOC-COMMENT-01` (bersihkan komentar usang `factualQualityEvaluator.ts:8`) | Tidak ada | `USD 0` | Inc. 02 |
| **B. Eksternal / IT/SOC / IAM** | `INFRA-MALWARE-01` (corporate malware scanner nyata) | **IT/SOC + Infrastruktur/Lisensi** | TBD (di luar USD 0) | Persetujuan IT/SOC & PO |
| **B. Eksternal / IT/SOC / IAM** | `INFRA-SANDBOX-01` (OS/container sandbox parser `productionSandboxReady = true`) | **IT/SOC + Platform Container** | TBD | Persetujuan IT/SOC & PO |
| **B. Eksternal / Firebase Console IAM** | `STG-RULES-01` (uji Rules Playground lintas-DB & publikasi manual `storage.rules`) | **IAM / Firebase Console Owner** | USD 0 (akses IAM) | Persetujuan PO & IAM |
| **B. Eksternal / QA Browser** | `QA-VIS-01` (Visual UAT desktop & mobile nyata) | **Perangkat/Browser QA** | USD 0 | Jadwal QA/PO |
| **B. Eksternal / Internal CGK & Legal** | `REG-CGK-01` (`AEP`/`SOP` CGK) & `REG-CLAUSE-01` (verifikasi teks klausul rinci) | **ARFF CGK Document Control & Legal** | USD 0 (internal) | Otorisasi Document Owner |

---

## 2. Urutan Eksekusi Aman (Bila Diotorisasi)

1. **Gelombang 1 (Lokal USD 0 — Pre-Prod Code Patch):** `SEC-BYPASS-01`, `SEC-BYPASS-02`, `SEC-BYPASS-03`, `SEC-CSP-01`, `ISS-EXT-003` + regression suite keamanan baru.
2. **Gelombang 2 (Lokal USD 0 — Least-Privilege & Schema Defense-in-Depth):** `SEC-BYPASS-04`, `SEC-BYPASS-05`, `DOC-COMMENT-01`.
3. **Gelombang 3 (Eksternal — Non-Code Gates):** `QA-VIS-01`, `STG-RULES-01` (playground + approval), `REG-CGK-01`, `REG-CLAUSE-01`.
4. **Gelombang 4 (IT/SOC — Production Infrastructure Gates):** `INFRA-MALWARE-01`, `INFRA-SANDBOX-01`, independent penetration test, serta re-evaluasi `.pptx` (`DISABLED`).

## 3. Aturan Non-Negotiable
- Tidak ada blocker yang boleh ditandai `CLOSED` hanya karena dokumen rencana selesai; penutupan wajib disertai kode teruji, log verifikasi, atau sign-off pemilik resmi.
- Seluruh perubahan masa depan wajib membuat rollback snapshot dan deviation manifest baru tanpa menimpa `CR_002F` maupun `CR_AEP_001_BASELINE_FREEZE_V1_MANIFEST.json`.

**`Increment 01 & Stage 04: NOT AUTHORIZED.`**  
**`STOP — WAIT FOR PROJECT OWNER APPROVAL.`**
