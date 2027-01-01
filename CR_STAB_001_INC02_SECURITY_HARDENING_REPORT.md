# ARFF CORE — CR-STAB-001 Increment 02
## Security Hardening Report — Authentication & Authorization Hardening

- **Tanggal:** 2026-12-29
- **Lingkungan:** `NON-PRODUCTION ONLY` (Bandara Internasional Soekarno-Hatta — `CGK / WIII`)
- **Anggaran Tambahan:** `USD 0`
- **Keputusan Project Owner:** Increment 01 `ACCEPTED WITH CONDITIONS`; Increment 02 `APPROVED`
- **Status Kesiapan Produksi:** **`PRODUCTION READINESS — BLOCKED`**
- **Otorisasi Lanjutan:** **`Increment 03 dan Stage 04: NOT AUTHORIZED`**

---

## 1. Ringkasan Eksekutif

Increment 02 menyelesaikan residu temuan `SEC-BYPASS-05` dan `SEC-CSP-01`, serta melaksanakan audit menyeluruh dan verifikasi uji negatif pada seluruh 7 domain autentikasi & otorisasi yang ditetapkan dalam ruang lingkup `CR-STAB-001` Increment 02.

- **Zero Privilege Expansion:** Modul kebijakan baru `server/security/governancePolicy.ts` memformalkan otorisasi approve/publish/status-changing regulasi, validasi perbandingan, serta approve/publish SOP hanya untuk `system_administrator` dan `department_head` — persis sama dengan pemegang `documents.delete` sebelumnya — tanpa mengubah `shared/rbac.ts` beku (`ALL_PERMISSIONS.length === 18`).
- **Decoupling dari `documents.delete` Proxy:** Seluruh 5 titik proxy `documents.delete` yang tersisa pada `server/routes/regulatoryRoutes.ts` (3 titik) dan `server/routes/sopRoutes.ts` (2 titik) telah diganti dengan middleware fail-closed `requireGovernanceAction(...)`. Kode error HTTP tetap menggunakan kode kanonik `FORBIDDEN` (`403`) agar kompatibel penuh dengan kontrak API dan `tests/remediation.security.test.ts`.
- **SEC-CSP-01 Remediated (API Enforced + HTML Report-Only):** `server/middleware/requestContext.ts` kini menetapkan `Content-Security-Policy` enforcing (`default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`) untuk seluruh route `/api` dan `/api/*`, serta `Content-Security-Policy-Report-Only` pada respons non-API agar Google SSO dan iframe pratinjau terisolasi tetap berjalan tanpa gangguan.
- **Verifikasi Aktual:**
  - Full regression: **`807/807 PASS`** (`25 suites`, `0 fail`, `0 cancelled`, `0 skipped`, `128.7s`) — naik dari baseline `797/797` (+10 uji negatif baru `AUTHZ-001..010`).
  - TypeScript check (`tsc --noEmit`): **PASS** (bersih).
  - Build (`vite build`): **PASS**.
  - Dependency audit (`bun audit --json`): **`{}` (0 temuan)**.
  - Database aktif Firestore: **tidak dimutasi**; `bun.lock`, `shared/rbac.ts`, `shared/types.ts`, dan `server/app.ts` **100% utuh**.

---

## 2. Status 7 Area Audit & Hardening

| # | Area Audit | Status | Bukti & Catatan Faktual |
|---|---|---|---|
| 1 | **Google SSO & Session Security** | **PASS (VERIFIED)** | Autentikasi khusus Google SSO; `bootstrapSchema` & `firebaseSessionSchema` memakai `.strict()` Zod (`400 VALIDATION_ERROR` jika field hak akses disisipkan); rotasi cookie saat login; cookie `HttpOnly; Secure; SameSite=None; Partitioned`; CSRF `Sec-Fetch-Site: cross-site` ditolak `403 CSRF_REJECTED`; pencabutan sesi instan saat akun `suspended` atau keluar dari allowlist (`AUTHZ-005`, `AUTHZ-008`). |
| 2 | **Server-side RBAC Enforcement & Residu `SEC-BYPASS-05`** | **PASS (CLOSED)** | Seluruh 5 titik proxy `documents.delete` di `regulatoryRoutes.ts` & `sopRoutes.ts` diganti `requireGovernanceAction(...)` yang memeriksa `req.principal.role` secara eksplisit (tidak pernah membaca `documents.delete`). Peran non-tata kelola (`arff_supervisor`, `operational_officer`, `safety_risk_officer`, `management_viewer`, `auditor`) ditolak `403 FORBIDDEN` dengan pesan `kewenangan tata kelola` (`AUTHZ-001`, `AUTHZ-002`, `AUTHZ-003`). `shared/rbac.ts` tetap beku (`ALL_PERMISSIONS.length === 18`). *Catatan transparansi:* pencatatan audit khusus di dalam middleware `requireGovernanceAction` ditunda agar `server/app.ts` dan signature factory route beku tidak dimodifikasi; audit penolakan tetap tercatat pada `authorize.ts`, `authenticate.ts`, dan service SoD. |
| 3 | **Maker-Checker & Segregation of Duties (SoD)** | **PASS (VERIFIED)** | Blokir aksi diri sendiri diverifikasi pada `sopService.ts` (`SELF_REVIEW_FORBIDDEN`, `SELF_APPROVAL_FORBIDDEN`), `userService.ts` (`SELF_ROLE_CHANGE_FORBIDDEN`, `SELF_STATUS_CHANGE_FORBIDDEN`, `SELF_LOCKOUT_FORBIDDEN`), `regulatoryService.ts` (`SELF_RELATIONSHIP`), dan `comparisonService.ts` (`SELF_APPROVAL_FORBIDDEN`). Diuji langsung via `AUTHZ-004`. |
| 4 | **Airport Scope Isolation (`CGK`)** | **PASS (VERIFIED)** | `server/middleware/authenticate.ts` menolak manipulasi header `X-Airport-Code: SUB` maupun query `?airportCode=DPS` dengan `403 AIRPORT_SCOPE_DENIED` serta mencatat `auth.access_denied` (`AUTHZ-007`). |
| 5 | **Confidentiality L1–L4** | **PASS (VERIFIED)** | Enforcement `L1_PUBLIC..L4_CONFIDENTIAL` dan `isRestricted` tetap utuh dari Inc. 01 serta lolos seluruh suite `tests/remediation.security.test.ts` (`ACL-001..010`) dan `tests/crStab001.inc01.secBypass.test.ts`. |
| 6 | **Privilege Escalation Prevention** | **PASS (VERIFIED)** | `PATCH /api/users/:uid` membuang field tak dikenal (`role`, `permissions`, `airportScope`) tanpa mengubah hak akses pengguna (`AUTHZ-006`). Bootstrap/session menolak field privilege via `.strict()` (`AUTHZ-005`). |
| 7 | **Fail-Closed & Production In-Memory Fallback Ban + `SEC-CSP-01`** | **PASS (CLOSED untuk API; Report-Only untuk HTML)** | `NODE_ENV=production` tanpa `SESSION_SECRET` valid menghasilkan `503 SESSION_SECRET_NOT_CONFIGURED`; dengan secret valid tetapi tanpa Firestore aktif menghasilkan `503 PERSISTENCE_UNAVAILABLE` tanpa fallback memori (`AUTHZ-009`). Test malware scanner ditolak keras pada `NODE_ENV=production` (`TEST_SCANNER_FORBIDDEN_IN_PRODUCTION`). Header CSP API enforcing dan HTML Report-Only diverifikasi pada `AUTHZ-010`. |

---

## 3. Penutupan & Perubahan Status Temuan

| ID Temuan | Status Sebelumnya (Inc. 01) | Status Setelah Inc. 02 | Catatan |
|---|---|---|---|
| **SEC-BYPASS-05** | `PARTIAL — QUARANTINE OVERRIDE CLOSED` | **`CLOSED (VERIFIED)`** | Quarantine override telah dipisah pada Inc. 01 (`quarantinePolicy.ts`); residu approve/publish/status-changing pada Regulatory, Comparison, dan SOP kini dipisah melalui `server/security/governancePolicy.ts` tanpa perubahan `shared/rbac.ts` dan tanpa ekspansi privilege. |
| **SEC-CSP-01** | `OPEN` | **`PARTIAL-CLOSED (API ENFORCED / HTML REPORT-ONLY)`** | API `/api` & `/api/*` menerapkan `Content-Security-Policy` enforcing penuh. Respons HTML non-API menerapkan `Content-Security-Policy-Report-Only` agar tidak mematahkan Google SSO/iframe sebelum uji browser & promosi ke enforcing pasca-UAT visual (`QA-VIS-01`). |

---

## 4. Ringkasan Uji Negatif Baru (`tests/crStab001.inc02.authHardening.test.ts`)

| Test ID | Fokus | Hasil |
|---|---|---|
| `AUTHZ-001` | `governancePolicy` bebas `documents.delete`, `ALL_PERMISSIONS.length === 18`, zero privilege expansion | PASS |
| `AUTHZ-002` | Penolakan `403 FORBIDDEN` (governance policy) pada 6 endpoint tata kelola Regulatory/Comparison/SOP untuk peran non-governance | PASS |
| `AUTHZ-003` | Peran sah `department_head` dapat menyetujui & mempublikasikan SOP setelah SoD & scan bersih | PASS |
| `AUTHZ-004` | Blokir `SELF_REVIEW_FORBIDDEN`, `SELF_ROLE_CHANGE_FORBIDDEN`, dan `SELF_STATUS_CHANGE_FORBIDDEN` | PASS |
| `AUTHZ-005` | `.strict()` schema menolak injeksi field privilege pada `/api/auth/bootstrap` & `/api/auth/firebase-session` | PASS |
| `AUTHZ-006` | `PATCH /api/users/:uid` membuang eskalasi `role`, `permissions`, `airportScope` | PASS |
| `AUTHZ-007` | Isolasi bandara `CGK` menolak `X-Airport-Code: SUB` & `?airportCode=DPS` (`403 AIRPORT_SCOPE_DENIED`) | PASS |
| `AUTHZ-008` | Blokir cookie hilang (`401`), `Sec-Fetch-Site: cross-site` (`403 CSRF_REJECTED`), pencabutan sesi akun `suspended` (`403 ACCOUNT_SUSPENDED`) | PASS |
| `AUTHZ-009` | Guard produksi fail-closed (`503 SESSION_SECRET_NOT_CONFIGURED` & `503 PERSISTENCE_UNAVAILABLE`) tanpa fallback memori | PASS |
| `AUTHZ-010` | Verifikasi header `Content-Security-Policy` enforcing pada `/api/*` dan `Content-Security-Policy-Report-Only` pada HTML | PASS |

---

## 5. Integritas Baseline Beku & Rollback

- **Rollback snapshot:** `docs/archive/pre-cr-stab-001-inc02-snapshot/` (`SNAPSHOT_SHA256.txt`: `9a0f59733b9eb33c1c029fa53ad0306761f259e7b5a7e17bbd9868f68f642b55`).
- **Manifest lama tidak ditimpa:**
  - `CR_002F_BASELINE_FREEZE_V1_MANIFEST.json`: `9cadcbeb477bb093d04ed45798cfc8d140a92ff3af208e8a730e352d362f0818` (`16/20 MATCH`, 4 deviasi terkendali).
  - `CR_AEP_001_BASELINE_FREEZE_V1_MANIFEST.json`: `91697f0f6b6a6abd822b3b957a3581ebc2aeca06a05e2974a7ed66406f37584b` (`preservedCoreFilesSha256`: `7/8 MATCH`, deviasi baru terkendali pada `server/routes/regulatoryRoutes.ts`; `isolatedPreviewPagesSha256`: `11/11 MATCH`; `priorManifestsPreservedUnchangedSha256`: `12/12 MATCH`).
  - `CR_STAB_001_INC01_DEVIATION_MANIFEST.json`: `a6aeda56ecc1e5dd42fce8693460b879182025284a31329d4ef4f2d9a2ccd8ce`.
- **Rincian checksum lengkap:** `CR_STAB_001_INC02_DEVIATION_MANIFEST.json`.

---

## 6. Batasan & Gate Selanjutnya

- Tidak ada perubahan IAM/Firebase Console, publikasi Storage/Firestore rules, AI API, dependensi baru, billing, maupun deployment.
- Seluruh blocker infrastruktur, scanner malware nyata, OS sandbox, Storage rules, sumber internal CGK, dan UAT visual desktop/mobile tetap **OPEN** (lihat `CR_STAB_001_INC02_OPEN_ISSUES_REGISTER.md`).
- **Increment 03 dan Stage 04: NOT AUTHORIZED.**
- **PRODUCTION READINESS — BLOCKED.**
- **STOP — WAIT FOR PROJECT OWNER APPROVAL.**
