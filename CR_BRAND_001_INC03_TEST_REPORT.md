# CR-BRAND-001 — INC-03 TEST REPORT

**Mode Uji:** `NODE_ENV=test` (lokal, sintetis, USD 0)  
**Grand Total:** **`950 / 950 PASS`** (`934` baseline + `9` INC-02 + `7` INC-03) · **`0 fail`** · **`0 skipped`**

---

## 1. Hasil Regresi Penuh

| Batch / Suite | Berkas | Tes | Lulus | Gagal |
| :--- | ---: | ---: | ---: | ---: |
| Batch A (`authFreezeV1`, `cr001`, `cr002a–f`) | 17 | 399 | 399 | 0 |
| Batch B (`crAep001` Inc. 01–12 incl. re-verified `inc12`, `crAuth*`) | 16 | 315 | 315 | 0 |
| Batch C (`crOps001` Inc. 01–08, `crSdr001` SDR-01–04, `crStab001` Inc. 01–03, `remediation`, `stage1`, `stage2`, `waveA`) | 19 | 220 | 220 | 0 |
| `tests/crBrand001.inc02.loginShell.test.ts` | 1 | 9 | 9 | 0 |
| `tests/crBrand001.inc03.dashboardTheme.test.ts` | 1 | 7 | 7 | 0 |
| **TOTAL** | **54** | **950** | **950** | **0** |

*Catatan:* Pada eksekusi pertama Batch B, tes `AEP12-016` mendeteksi perubahan warna jam hero besar dari `#00C8C8` ke `#B2F5EA`. Jam hero besar (`24–34 px`, `font-semibold`) dikembalikan ke `#00C8C8` (`3,25:1` **WCAG AA Large Text** di atas `#006573` dan `5,59:1` **AA Normal** di atas `#003F48`), sementara teks kecil eyebrow tetap `#B2F5EA` (`5,51:1` AA Normal). Setelah itu `crAep001.inc12` lulus **16/16**.

---

## 2. Validasi Kontras WCAG AA (Programatis)

| Pasangan Warna | Rasio | Status WCAG 2.1 |
| :--- | ---: | :--- |
| `#FFFFFF` di atas `#006573` (Primary) | `6,75 : 1` | **AA PASS** |
| `#FFFFFF` di atas `#004E59` (Hover/Deep) | `9,40 : 1` | **AAA PASS** |
| `#FFFFFF` di atas `#005561` (Header Controls) | `8,50 : 1` | **AAA PASS** |
| `#006573` di atas `#FFFFFF` | `6,75 : 1` | **AA PASS** |
| `#006573` di atas `#F5F7FA` (Canvas) | `6,29 : 1` | **AA PASS** |
| `#006573` di atas `#E6F4F5` (Soft Tint) | `5,99 : 1` | **AA PASS** |
| `#B2F5EA` di atas `#006573` (Header/Eyebrow) | `5,51 : 1` | **AA PASS** |
| `#00C8C8` di atas `#003F48` (Hero Edge) | `5,59 : 1` | **AA PASS** |
| `#00C8C8` di atas `#006573` (Hero Clock 24–34 px) | `3,25 : 1` | **AA Large Text PASS** |

---

## 3. Build, Typecheck, Bundle, Audit & Manifest

| Pemeriksaan | Hasil |
| :--- | :--- |
| `compile_applet` | **PASS** |
| `lint_applet` (`tsc --noEmit`) | **PASS (0 error)** |
| `NODE_ENV=production npm run build` | **PASS** |
| Eager Bundle (`dist/index.html`) | **`451.62 kB`** (`< 500 kB` — **PASS**) |
| `package.json` SHA-256 | `0d861cb40ae2139b9a6913f695799f0435886d935f80f97b5414f11220b9512d` (**IDENTIK**) |
| `bun.lock` SHA-256 | `569707cb46ef15676a24ed38990ab8993e2e0fa9fa53830a07da726d923e0290` (**IDENTIK**) |
| `bun audit --json` | **3 moderate** (tidak berubah, *dev/lint tooling only* — `DEP-AUDIT-01`) |
| 23 Prior Frozen Manifests | **483 asersi · 6 file deviasi terkendali · `0` drift tidak sah** |

*Belum Diuji (Dipertahankan Transparan):* Visual UAT langsung pada perangkat desktop/tablet/smartphone fisik serta Lighthouse/Core Web Vitals tetap dicatat pada `QA-VIS-01`.

---

`SDR-05–14: ON HOLD.`  
`INC-04: NOT AUTHORIZED.`  
`PRODUCTION READINESS — BLOCKED.`  
`STOP AFTER INC-03 — WAIT FOR PROJECT OWNER APPROVAL.`
