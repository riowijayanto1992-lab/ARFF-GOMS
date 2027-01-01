# CR-BRAND-001 — INC-00: Rebranding Roadmap (Inc. 00–04)
## Peta Jalan Rebranding ARFF CORE → ARFF SAGE (USD 0)

**Status:** `PLANNING COMPLETE — WAITING FOR PROJECT OWNER APPROVAL`
**Tanggal:** `2026-12-31`
**Biaya Target:** `USD 0` (tanpa dependency baru, tanpa AI API, tanpa billing/deployment eksternal)
**Status Program Paralel:** `SDR-05–14: ON HOLD sementara` · `CR-OPS-001 Inc. 09–11: ON HOLD` · `PRODUCTION READINESS: BLOCKED`

---

### 1. Ringkasan Peta Jalan Inc. 00–04

| Increment | Judul | Status | Dampak Kode | Gate Persetujuan |
|---|---|---|---|---|
| **INC-00** | Brand Identity Audit, Specification, Impact Analysis & Roadmap | **SELESAI (dokumen ini)** | **Read-Only (0 file kode)** | STOP — Tunggu approval Owner |
| **INC-01** | Core UI Shell Rebrand & Brand Constants (`shared/brand.ts`) | NOT AUTHORIZED | UI utama saja (`App`, `LoginPage`, `AppShell`, `DashboardPage`, `LoadingSkeleton`, `SystemSettingsPage`, copy halaman profil/peran/pengguna/RBAC/modal, `favicon.svg`) | Persetujuan Owner atas Spec `INC-00` + Deviation Manifest |
| **INC-02** | Runtime Config, Metadata, Auth Messages & Test Contract Alignment | NOT AUTHORIZED | `metadata.json`, `index.html`, `server/config.ts`, `src/firebase/dataService.ts`, `shared/authErrors.ts`, `server/services/authService.ts`, *(opsional: CSV filename)*, update `tests/cr001.acceptance.test.ts` | Persetujuan eksplisit perubahan kontrak & CSV naming |
| **INC-03** | PWA Web App Manifest, Icon Audit & Light/Dark Preview Alignment | NOT AUTHORIZED | `public/manifest.webmanifest`, link manifest di `index.html`, audit maskable icons, penyelarasan judul preview `aep/ops/sdr` terpilih (tanpa menimpa manifest lama) | Persetujuan Owner atas cakupan preview & PWA (tanpa aggressive SW cache) |
| **INC-04** | Final Visual QA, Regression, Bundle Check, Handover & Unfreeze Decision | NOT AUTHORIZED | Read-only QA + 4 deliverable final + `CR_BRAND_001_INC04_CHECKSUM_MANIFEST.json` | Owner sign-off untuk menutup `CR-BRAND-001` & keputusan membuka kembali `SDR-05–14` |

---

### 2. Rincian Scope & Acceptance Criteria per Increment

#### INC-00 — Brand Identity & Impact Analysis *(Current — CLOSED upon review)*
- **Deliverables:** Audit, Brand Identity Specification, Impact Analysis, Roadmap `Inc. 00–04`, SHA-256 manifest `INC-00`.
- **Verifikasi:** 0 perubahan kode, 0 drift manifest `CR_STAB_001`, `CR_OPS_001`, `CR_SDR_001`.

#### INC-01 — Core UI Shell Rebrand & Single Source of Truth (`USD 0`)
- Tambahkan modul konstanta murni `shared/brand.ts` (`BRAND_NAME`, `BRAND_ACRONYM`, `BRAND_DESCRIPTOR`, `BRAND_MOTTO`, `BRAND_PILLARS`, `BRAND_ORG`, `BRAND_AIRPORT`).
- Perbarui tampilan visual (mempertahankan palet InJourney Airports `#0B1F3A` / `#008B8B` / `#00C8C8` dan logo resmi `arff-transparent.webp`):
  - `src/App.tsx` (loading splash)
  - `src/components/LoadingSkeleton.tsx`
  - `src/pages/LoginPage.tsx` (heading `ARFF SAGE`, descriptor, motto, pillars — **tanpa** mengubah handler Google SSO)
  - `src/components/AppShell.tsx` (top header, fallback title, footer)
  - `src/pages/DashboardPage.tsx` (`aria-label` saja; 5 domain & hero WebP tetap utuh)
  - `src/pages/SystemSettingsPage.tsx` (akronim baru & ganti `text-red-700` → `#164E78`/`#006B6B`)
  - Copy UI di `ProfilePage`, `RoleManagementPage`, `UserManagementPage`, `RbacMatrixSection`, `RegisterRegulatoryModal`.
  - Selaraskan `public/favicon.svg` (ikon tab browser bernuansa Midnight Navy + Turquoise).
- **Acceptance Criteria:**
  - Nol teks `ARFF CORE` atau `COMMAND • OPERATIONS • RESPONSE • EMERGENCY` tersisa pada layar utama (Login, Splash, Header, Sidebar, Footer, Settings).
  - Kontras WCAG 2.2 AA/AAA terverifikasi & responsif 360–430 px / tablet / desktop.
  - Eager JS+CSS `< 500 kB`, `tsc --noEmit` 0 error, `934/934` baseline tetap **PASS**.
  - `CR_BRAND_001_INC01_DEVIATION_MANIFEST.json` diterbitkan.

#### INC-02 — Metadata, Runtime Config, Auth Messages & Contract Tests (`USD 0`)
- Perbarui `index.html` (`<title>`, `<meta description>`, `og:title`, `og:description`) dan `metadata.json` (pertahankan `requestFramePermissions` & `majorCapabilities`).
- Perbarui `server/config.ts` (`PILOT_AIRPORT.systemName`/`systemFullName`), `src/firebase/dataService.ts` (mirror config), `shared/authErrors.ts`, dan `server/services/authService.ts`.
- **Keputusan terpisah Owner dibutuhkan sebelum `INC-02`:**
  - Apakah filename ekspor CSV ikut diubah menjadi `arff-sage-cgk-audit-YYYY-MM-DD.csv` atau dipertahankan `arff-core-cgk-audit-` untuk kompatibilitas skrip operasional?
- Perbarui assertion string di `tests/cr001.acceptance.test.ts` agar sinkron dengan `ARFF SAGE` (tanpa melonggarkan assertion keamanan `403 NOT_ALLOWLISTED`, anti-enumeration, maupun RBAC 10×18).
- **Acceptance Criteria:** `934/934+` test PASS, nol regresi auth/RBAC/CSRF (`X-Requested-With: ARFF-GOMS-Web` tetap utuh).

#### INC-03 — PWA Web App Manifest & Isolated Previews Alignment (`USD 0`)
- Tambahkan `public/manifest.webmanifest` (`name`, `short_name: "ARFF SAGE"`, `theme_color: "#0B1F3A"`, `background_color: "#F5F7FA"`, `display: "standalone"`, ikon 192/512 existing) dan tautkan di `index.html`.
- Audit kualitas `icon-192x192.png`, `icon-512x512.png`, `apple-touch-icon.png`, dan opsi maskable icon.
- Perbarui `<title>` & header teks pada preview terisolasi yang diotorisasi Owner (`sdr-*-preview.html`, `ops-*-preview.html`, `aep-*-preview.html`) — dengan **deviation manifest terpisah** tanpa memodifikasi manifest historis.
- **Jangan** menambahkan service worker caching untuk endpoint `/api/*` atau sesi auth.

#### INC-04 — Verification, Visual QA & Transition Closure (`USD 0`)
- Uji manual & visual lintas mobile (`360–430 px`), tablet, desktop, Light/Dark mode (preview SDR).
- Verifikasi akhir: `934/934+` test PASS, `tsc --noEmit` 0 error, `NODE_ENV=production npm run build`, eager JS+CSS `< 500 kB`, `bun audit --json`, zero `@google/genai` imports, zero drift pada dokumen & identifier Kategori C.
- Terbitkan 4 deliverable penutupan `CR-BRAND-001` beserta SHA-256 manifest.
- Sampaikan rekomendasi Owner untuk melanjutkan kembali **`SDR-05–14`**.

---

### 3. Strategi Rollback

- Setiap increment `INC-01..03` bersifat modular dan terisolasi dengan manifest SHA-256 masing-masing.
- Karena database Firestore, autentikasi, `shared/rbac.ts`, CSRF header (`ARFF-GOMS-Web`), dan cookie (`arff_session`) **tidak disentuh**, rollback cukup mengembalikan file UI/metadata pada increment terkait ke hash manifest sebelumnya (`CR_SDR_001_SDR04_CHECKSUM_MANIFEST.json` / `CR_STAB_001_BASELINE_FREEZE_V1_MANIFEST.json`) tanpa migrasi data.

---

### 4. Rekonsiliasi dengan Roadmap `CR-SDR-001`

- **`SDR-05–14` berstatus `ON HOLD sementara`** selama `CR-BRAND-001` berlangsung agar fitur AI Knowledge Assistant, Document Studio (`PPTX`/`DOCX`/`XLSX`/`PDF`), dan Exercise Intelligence selanjutnya langsung memakai identitas resmi **`ARFF SAGE`** tanpa rework ganda.
- **`CR-OPS-001 Inc. 09–11`** tetap **`ON HOLD`**.
- **`PRODUCTION READINESS`** tetap **`BLOCKED`** (`REG-SYNC-01`, `DEP-AUDIT-01`, `QA-VIS-01`, `OD-SDR-07`, `SDR-04-01..04`).
