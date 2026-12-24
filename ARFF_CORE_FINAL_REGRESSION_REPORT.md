# ARFF_CORE_FINAL_REGRESSION_REPORT.md
## Laporan Pengujian Regresi Akhir — Pasca Increment 5

| Atribut | Nilai |
| --- | --- |
| Aplikasi | **ARFF CORE** — CGK / WIII |
| Lingkungan Uji | Non-production container (`MemoryStore` & mock seam untuk uji kegagalan Firestore) |
| Tanggal Eksekusi | 24 Desember 2026 |
| Perubahan / Penghapusan Test | **Tidak ada** |

---

## 1. Ringkasan Seluruh Pemeriksaan yang Tersedia

| No | Jenis Pemeriksaan | Perintah / Tool | Status | Hasil Aktual |
| --- | --- | --- | --- | --- |
| 1 | TypeScript Check | `lint_applet` (`tsc --noEmit`) | **PASS** | `0` error |
| 2 | Existing Lint | `npm run lint` (`tsc --noEmit`) | **PASS** | `package.json` memetakan script `"lint"` ke `tsc --noEmit`; `eslint.config.mjs` hanya memuat aturan `@firebase/eslint-plugin-security-rules` (belum dijalankan terpisah sebagai CI script) |
| 3 | Production Build | `compile_applet` (`vite build`) | **PASS** | `Build succeeded` — CSS `69,698 B`, JS `2,634,885 B`, total `dist/` `5.6 MB` |
| 4 | Unit Test | `npm test` (tergabung) | **PASS** | Termasuk di dalam `76` test runner Node (`tsx --test`) |
| 5 | Integration Test | `npm test` (tergabung) | **PASS** | Menguji alur HTTP Express end-to-end, Auth, RBAC, Documents, Exercises, Regulatory, SOP, Knowledge, Comparison, Search |
| 6 | Regression Test | `npm test -- --test-reporter=spec` | **PASS** | **76/76 PASS**, `0 fail`, `0 skipped`, `0 cancelled`, `duration_ms: 17794.81 ms` |
| 7 | Existing UI Test | Tidak tersedia (no Playwright/Cypress/RTL) | **NOT TESTED** | Belum ada automated UI test suite pada repositori |
| 8 | Existing Accessibility Test | Tidak tersedia (no axe-core/pa11y) | **NOT TESTED** | Hanya static code review (`176` atribut `aria-*=`, `42` aturan `prefers-reduced-motion`/`focus-visible`/`role=`) |

---

## 2. Rekonsiliasi Baseline Pengujian

| Milestone | Jumlah Test | Passed | Failed | Skipped | Catatan |
| --- | --- | --- | --- | --- | --- |
| Stage 1 Baseline | **51** | 51 | 0 | 0 | `tests/stage1.acceptance.test.ts` |
| Visual Increment 4 Baseline | **76** | 76 | 0 | 0 | 51 Stage 1 + 8 Stage 2 + 4 Remediation + 13 Wave A |
| **Post-Increment 5 (Increment 6)** | **76** | **76** | **0** | **0** | **Tidak ada perubahan jumlah test; 0 regresi** |

### Rincian per Berkas Test (Terverifikasi via `grep -cE "^\s*(await )?test\(" tests/*.ts`)
| Berkas Test | Jumlah Test | Cakupan Utama |
| --- | --- | --- |
| `tests/stage1.acceptance.test.ts` | **51** | Auth, Session, CSRF, Users, Allowlist, RBAC, Airport Scope, Audit, Documents (`DOC-T01..T11`), Exercises (`EX-T01..T07`) |
| `tests/stage2.acceptance.test.ts` | **8** | Kelompok komprehensif `REG-001..009`, `SOP-001..008`, `SRC-001..007`, `AI-001..010`, `CMP-001..009`, `SEC-201..204` |
| `tests/remediation.security.test.ts` | **4** | `G2-REV-02/IND-03`, `G2-REV-03/IND-02`, `G2-REV-04`, `G1-REV-02 & ATOM` |
| `tests/waveA.security.test.ts` | **13** | `IND-04`, `WA-REV-02`, `WA-REV-01 CONC-01..05`, `WA-REV-07` multi-instance bootstrap |
| **Total** | **76** | **`pass 76`, `fail 0`, `cancelled 0`, `skipped 0`, `todo 0`** |

---

## 3. Kesimpulan Regression Testing
- Tidak ada kegagalan, tidak ada test yang dihapus/dimodifikasi, dan tidak ada mock tambahan untuk menyembunyikan error.
- Pengujian UI browser otomatis dan accessibility runner otomatis belum ada pada repositori sehingga jujur berstatus **NOT TESTED**.
