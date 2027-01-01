# ARFF CORE — CR-STAB-001
## FINAL FREEZE REPORT — BASELINE FREEZE V1.0

| Atribut | Nilai |
|---|---|
| **Program / Change Request** | **`CR-STAB-001`** — Stabilization & Hardening Program |
| **Organisasi / Bandar Udara** | PT Angkasa Pura Indonesia — Bandara Internasional Soekarno-Hatta (`CGK / WIII`) |
| **Tanggal Pembekuan Final** | `2026-12-30` |
| **Status Program** | **`CR-STAB-001: COMPLETED & FROZEN WITH CONDITIONS`** |
| **Increment 07** | **`ACCEPTED WITH CONDITIONS`** |
| **Development Roadmap** | **`8/8 COMPLETED`** (`Inc. 00` – `Inc. 07`, termasuk `Inc. 06A` sub-increment dokumentasi) |
| **Increment 06A (`CGK-AEP-2025-REV00`)** | **`DOCUMENTATION COMPLETED — SOURCE ACCESS BLOCKED`** |
| **Baseline Freeze V1.0** | **`APPROVED WITH CONDITIONS — NON-PRODUCTION ONLY`** |
| **Manifest Beku Final** | `CR_STAB_001_BASELINE_FREEZE_V1_MANIFEST.json` *(manifest baru; seluruh manifest sebelumnya tidak ditimpa)* |
| **Lingkungan** | `NON-PRODUCTION SYNTHETIC ONLY` |
| **Anggaran Tambahan** | **`USD 0`** |
| **Perubahan Kode / DB / Dependency / Config** | **`0`** pada finalisasi ini |
| **Stage 04, AI API, Actual CGK Data, Billing, Deployment** | **`NOT AUTHORIZED`** |
| **Production Readiness** | **`PRODUCTION READINESS — BLOCKED.`** |

---

## 1. Re-Verifikasi Teknis Final

| Pemeriksaan | Hasil | Bukti / Catatan |
|---|---|---|
| **Full Regression (`NODE_ENV=test npm test -- --test-concurrency=1`)** | **`819/819 PASS`** | `26 suites`, `0 fail`, `0 cancelled`, `0 skipped`, durasi **`138,702.82 ms` (`138.70s`)** |
| **TypeScript (`tsc --noEmit`)** | **`PASS`** | `0` error (verifikasi Inc. 07; nol perubahan kode setelahnya) |
| **Production Build (`NODE_ENV=production npm run build`)** | **`PASS`** | `27` JS chunks, `0` chunk warnings; Entry `35.23 kB` (`35,233 B`, gz `11,365 B`), Eager JS `376.46 kB` (`376,464 B`, gz `116,576 B`), Eager CSS `65.23 kB` (`65,226 B`, gz `12,457 B`), **Total Eager JS+CSS `441.69 kB` (`441,690 B`, gz `129,033 B`) — `< 500 kB`**, `firebase-data`/`dataService` 100% lazy |
| **Dependency Audit (`bun audit --json`)** | **`1 moderate`** | `minimatch@11.0.21` (`GHSA-p9q2-3w37-w9wr`, CVSS `5.9`, dev/lint tooling only via `eslint@10.17.0`); tidak diubah sesuai pembekuan `package.json`/`bun.lock` |
| **Visual UAT & Live Browser CSP** | **`NOT TESTED`** | `NO_BROWSER_BINARIES` dan `NO_HEADLESS_PACKAGES`; checklist manual 26 butir tersedia di `CR_STAB_001_INC05_MANUAL_VISUAL_UAT_CHECKLIST.md` |
| **Lighthouse / CWV / Browser Load Time** | **`NOT TESTED`** | Memerlukan pengujian browser desktop/mobile aktual (`QA-VIS-01`) |
| **Firestore Database & Storage Cloud** | **`UNTOUCHED`** | Zero database mutations; draf lokal `storage.rules` belum dipublikasikan |

---

## 2. Rekonsiliasi Manifest Beku & Controlled Deviations

Seluruh **9 manifest sebelumnya** tetap utuh dan tidak ditimpa:

| Manifest | SHA-256 (Tidak Berubah) | Status |
|---|---|---|
| `CR_002F_BASELINE_FREEZE_V1_MANIFEST.json` | `9cadcbeb477bb093d04ed45798cfc8d140a92ff3af208e8a730e352d362f0818` | `PRESERVED — 16/20 MATCH` (+4 deviasi terotorisasi = `20/20`) |
| `CR_AEP_001_BASELINE_FREEZE_V1_MANIFEST.json` | `91697f0f6b6a6abd822b3b957a3581ebc2aeca06a05e2974a7ed66406f37584b` | `PRESERVED — 30/31 MATCH` (+1 deviasi terotorisasi = `31/31`) |
| `CR_STAB_001_INC01_DEVIATION_MANIFEST.json` | `a6aeda56ecc1e5dd42fce8693460b879182025284a31329d4ef4f2d9a2ccd8ce` | `PRESERVED` |
| `CR_STAB_001_INC02_DEVIATION_MANIFEST.json` | `493a78e126be348f53336f965f2f0c641e975bfcf49628fb9642862f45432dc6` | `PRESERVED` |
| `CR_STAB_001_INC03_DEVIATION_MANIFEST.json` | `b044995ab2b0c6b78c78845e16c370897cff51e246309157a6781f70d2339e74` | `PRESERVED` |
| `CR_STAB_001_INC04_DEVIATION_MANIFEST.json` | `b762cd9e31c2b5c311daee3892b7a4c6e040ddc651b6345c6b136d6edd743872` | `PRESERVED` |
| `CR_STAB_001_INC05_DEVIATION_MANIFEST.json` | `9b5883f870e94f41df70d12eb03c5df201082b64497673ba75829c87ddb2caec` | `PRESERVED` |
| `CR_STAB_001_INC07_CHECKSUM_MANIFEST.json` | `a60ddad6de92399b2c18756ef51cd1c76dfc4c51402d8f6ccf689458158ccbc5` | `PRESERVED` |
| `CR_STAB_001_BASELINE_FREEZE_V1_CANDIDATE.json` | `8ac8d7945347fba919b7d4c492f10ad427402bf87167a618143f0b5d80824e0a` | `PRESERVED` |

### 2.1 Rincian Rekonsiliasi `CR_002F` (`16/20 MATCH` + `4` Deviasi Terotorisasi = `20/20`)

| Berkas | SHA-256 Beku `CR_002F` | Rantai Deviasi Terotorisasi | SHA-256 Saat Ini | Manifest Otorisasi | Status |
|---|---|---|---|---|---|
| `package.json` | `b6d5194e8eef0b912f1133cc9e2a83ad052aac5ab989dcadca8e9b4c03a2966c` | Pra-STAB (`CR-AEP-001`): `7d7b6f12...` → Inc. 01: `e40c8335...` → Inc. 02: `0b6eb551...` → Inc. 03: `0d861cb4...` *(baris 13 `scripts.test` saja; 0 dependency baru)* | `0d861cb40ae2139b9a6913f695799f0435886d935f80f97b5414f11220b9512d` | `INC01` → `INC02` → `INC03` | **`RECONCILED — AUTHORIZED`** |
| `server/routes/knowledgeRoutes.ts` | `892654e717dacc920add0aad30d240c617f4d7f07663167d5a4d47b9585a6221` | `SEC-BYPASS-01/05`: decoupling quarantine override dari proxy `documents.delete` | `b544c7a4961bdb5212794b171dc3f848371a7d802ca5def0443568560422416e` | `INC01` | **`RECONCILED — AUTHORIZED`** |
| `server/services/knowledgeService.ts` | `213cad120f0b53e644667094b34f90b2c628eb211f3464e9c5d241feabc15132` | `SEC-BYPASS-01..05`: fail-closed quarantinePolicy, audit metadata, hapus false-CLEAN, `BLOCKED_NOT_INTEGRATED`, konfidensialitas SOP | `facb881322af76e65d186bdf95276fae049161f4f3abeacfe9a38446ef1c2684` | `INC01` | **`RECONCILED — AUTHORIZED`** |
| `shared/knowledgeTypes.ts` | `94ee3968b35677b8ac7f38141d2bca61a2dccf2d3e01b7833b7ec5ab5a960154` | `SEC-BYPASS-04`: tambahan field opsional `isRestricted` & `confidentialityLevel` pada `SopDocument` | `bca5442d9efc2fc1b977fe874e33c6b582dab56a226ed9dc4110103634d32cc4` | `INC01` | **`RECONCILED — AUTHORIZED`** |

### 2.2 Rincian Rekonsiliasi `CR_AEP_001` (`30/31 MATCH` + `1` Deviasi Terotorisasi = `31/31`)

- `priorManifestsPreservedUnchangedSha256`: **`12/12 MATCH`**
- `isolatedPreviewPagesSha256`: **`11/11 MATCH`**
- `preservedCoreFilesSha256`: **`7/8 MATCH`** + `1` deviasi terotorisasi:

| Berkas | SHA-256 Beku `CR_AEP_001` | Perubahan Terotorisasi | SHA-256 Saat Ini | Manifest Otorisasi | Status |
|---|---|---|---|---|---|
| `server/routes/regulatoryRoutes.ts` | `0bfd9ad8406bebc9f7b3fc159f979771372162ade4359ce7707eadc3a1093dfe` | Mengganti 3 proxy check `documents.delete` menjadi `requireGovernanceAction()` | `3ede29e96a6e0fcc592fb4d10e42547916555ef78526dc877f366b780943d486` | `INC02` | **`RECONCILED — AUTHORIZED`** |

**Total deviasi tanpa otorisasi: `0`.**

---

## 3. Konsolidasi Development Roadmap `CR-STAB-001` (`8/8 COMPLETED`)

| # | Increment | Deliverable Utama | Status Akhir |
|---|---|---|---|
| 1 | `Inc. 00` | Stabilization Planning (8 rencana dari `CSA-001`) | `COMPLETED` (`ACCEPTED WITH CONDITIONS`) |
| 2 | `Inc. 01` | Security Bypass Remediation (`SEC-BYPASS-01..05`) | `COMPLETED` (`ACCEPTED WITH CONDITIONS`) |
| 3 | `Inc. 02` | AuthN & AuthZ Hardening (`RBAC`, `SoD`, `L1–L4`, `SEC-CSP-01`) | `COMPLETED` (`ACCEPTED WITH CONDITIONS`) |
| 4 | `Inc. 03` | Storage & Document Security (draf `storage.rules` lokal, fail-closed, IT/SOC checklist) | `COMPLETED` (`ACCEPTED WITH CONDITIONS`) |
| 5 | `Inc. 04` | Performance & Bundle Optimization (eager JS+CSS `441.69 kB`, hero WebP, lazy data) | `COMPLETED` (`ACCEPTED WITH CONDITIONS`) |
| 6 | `Inc. 05` | UI/UX & Visual UAT (audit statis, checklist 26 butir; live Visual UAT `NOT TESTED`) | `COMPLETED` (`ACCEPTED WITH CONDITIONS`) |
| 7 | `Inc. 06` | Regulatory Gap Resolution (`PR-DJPU 06/2026`, `PR 21/2023`, `UU 21/2025`, `Annex 14 Amdt 18`, `Doc 9137`) | `COMPLETED` (`ACCEPTED WITH CONDITIONS`) |
| 8 | `Inc. 07` | Final Audit & Stabilization Freeze (termasuk sub-increment `Inc. 06A` dokumentasi AEP CGK) | `COMPLETED` (`ACCEPTED WITH CONDITIONS`) |

> **Sub-increment `Inc. 06A`:** **`DOCUMENTATION COMPLETED — SOURCE ACCESS BLOCKED`** — `CGK-AEP-2025-REV00` (474 hlm, 9 BAB, 13 Appendix, `L3 — RESTRICTED`) tetap **`SOURCE_RECEIVED — PENDING_VALIDATION`** dengan akses isi **`BLOCKED_SOURCE_ACCESS`**.

---

## 4. Isu Terbuka, Security Blockers & Regulatory Gaps (Dipertahankan)

Tidak ada blocker yang ditutup tanpa bukti aktual:

- **Security & Infra (CRITICAL / BLOCKED):** `INFRA-MALWARE-01` (malware scanner produksi), `INFRA-SANDBOX-01` (`productionSandboxReady: false`), `STORAGE-RULES-01` (draf `storage.rules` belum dipublikasikan).
- **Internal Source & AEP (CRITICAL / HIGH):** `AEP-ACCESS-01` (`CGK-AEP-2025-REV00`: `SOURCE_RECEIVED — PENDING_VALIDATION`, `BLOCKED_SOURCE_ACCESS`), `AEP-TEMP-01` (pengesahan `4 Agu 2025` mendahului `PR-DJPU 06/2026`, `UU 21/2025`, dan tanggal bertahap `Annex 14 Amdt 18`), `AEP-CLASS-01`, `AEP-SIGN-01`.
- **Regulatory Gaps:** `REG-GAP-01..09` (dokumen internal CGK pending, teks klausul penuh regulasi primer `NOT VERIFIED`, `REG-SYNC-01` sinkronisasi `PR-DJPU 06/2026` ke `shared/aepCompliance.ts` belum dilakukan).
- **Visual UAT & Web Security:** `QA-VIS-01` (Visual UAT, Lighthouse, CWV, browser load times **`NOT TESTED`**), `SEC-CSP-01` (CSP HTML masih `Report-Only`), `SEC-CSP-02` (`80+` inline `style={{}}` di 13 file `.tsx`).
- **Dependency & Build Pipeline:** `DEP-AUDIT-01` (`minimatch@11.0.21`, moderate, dev-tooling only), `PERF-ENV-01` (CI/CD wajib menetapkan `NODE_ENV=production`).
- **UI/UX & Hygiene:** `UX-AAR-01` (`print-break-avoid` tidak terdefinisi 7×; tanpa `@page { size: A4; }`), `UX-AAR-02` (3 tabel cetak AAR tanpa `overflow-x-auto`), `UX-CLK-01`, `UX-DLG-01`, `UX-ERR-01`, `PKG-HYGIENE-01`, `TS-UNUSED-01`.

Rincian lengkap tersedia di `CR_STAB_001_CONSOLIDATED_OPEN_ISSUES_REGISTER.md` dan `CR_STAB_001_REGULATORY_BASELINE_REGISTER.md`.

---

## 5. Pernyataan Pembekuan & Otorisasi

- **`CR-STAB-001: COMPLETED & FROZEN WITH CONDITIONS`**
- **Baseline Freeze V1.0:** **`APPROVED WITH CONDITIONS — NON-PRODUCTION ONLY`**
- **Additional Budget:** **`USD 0`**
- **Stage 04, AI API, actual CGK data, billing dan deployment:** **`NOT AUTHORIZED`**

**PRODUCTION READINESS — BLOCKED.**

**STOP — WAIT FOR PROJECT OWNER APPROVAL.**
