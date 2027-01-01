# ARFF CORE — CR-002F PHASE 3: READ-ONLY SYNTHETIC UX REVIEW

**Organization:** PT Angkasa Pura Indonesia  
**Airport:** Soekarno-Hatta International Airport (`CGK / WIII`)  
**Scope:** Read-Only Source, Navigation, Flow & Governance UX Review (ZERO code/UI changes)  
**Environment:** `NON-PRODUCTION SYNTHETIC ONLY`  
**Additional Budget:** `USD 0`  
**Phase 4 Authorization:** **`NOT AUTHORIZED`**

---

## 1. Phase 3 Evidence Verification (PASS)

Seluruh **15/15** berkas baseline, Phase 1, Phase 2, dan Phase 3 diverifikasi byte-for-byte identik terhadap `docs/archive/pre-cr-002f-phase3-snapshot/MANIFEST.json`:

- `package.json`: `67ea91d1ba85f008f0e41fdbb3ae949ff8b805da95e822ae7d562d7337b8c704` (UNCHANGED)
- `bun.lock`: `569707cb46ef15676a24ed38990ab8993e2e0fa9fa53830a07da726d923e0290` (UNCHANGED)
- `server/services/advancedSyntheticIntegration.ts`: `69cf9e13b4f88da02f2cac21f81708c07ff7fdc681696e3a93e76ae85abea258` (UNCHANGED)
- `tests/cr002f.phase3.e2e.test.ts`: `0994c4be47e40385d7d6b09fbce39491cc787753d9715f05cffea24541972a10` (UNCHANGED)
- `server/services/documentIntelligenceIntegration.ts`: `3d0bbdfb999251dda845f34af323cc4c6467c8e2816f089e74302a520faa6c4c` (UNCHANGED)
- `tests/cr002f.phase2.integration.test.ts`: `3550a81f1da71d349b9295c8356941cf86d5247493bd87a8a552702042d341fd` (UNCHANGED)
- `server/services/knowledgeService.ts`: `213cad120f0b53e644667094b34f90b2c628eb211f3464e9c5d241feabc15132` (**`CLEAN_NO_092`**)
- `shared/knowledgeTypes.ts`, `shared/storagePolicy.ts`, `shared/extractionContract.ts`, `shared/rbac.ts`, `server/services/factualQualityEvaluator.ts`, `tests/crAuth002b.persistence.test.ts`, `tests/cr002e.persistenceOcr.test.ts`, `tests/cr002f.phase1.e2e.test.ts`: **SELURUHNYA IDENTIK**
- `bun audit --json`: **`{}`** (`0` advisories; `ISS-EXT-003` tetap **`OPEN`** untuk monitoring)

---

## 2. Visual Verification & Screenshot Status

| Verification Dimension | Method | Status |
|---|---|---|
| Live Browser Screenshot Capture | Checked `which chromium chromium-browser google-chrome playwright` → `NO_BROWSER_SCREENSHOT_TOOL` | **`NOT TESTED`** |
| Actual Rendered Responsive Pixels (360px / 768px / 1280px+) | Tidak tersedia browser engine di container | **`NOT TESTED`** |
| Visual Contrast / Font Loading / Focus Ring Rendering | Tidak tersedia browser engine di container | **`NOT TESTED`** |
| Static DOM / Tailwind / Flow / RBAC / Status / Citation Audit | Inspeksi kode sumber read-only pada `src/App.tsx`, `src/components/*`, `src/pages/*` | **TESTED (Static)** |

---

## 3. Module-by-Module UX Evaluation (Static Review)

### A. Global Navigation & App Shell (`src/App.tsx`, `src/components/AppShell.tsx`)
- **Kelebihan:** Sidebar kolapsibel (`lg:`), drawer mobile dengan `Escape` & klik backdrop, jam WIB aktual (`tabular-nums`), pusat notifikasi lazy-load, serta guard RBAC konsisten pada semua rute (`AccessDenied`). Deep-link dari `DashboardPage.tsx` ke tab `KnowledgePlatformPage` (`regulatory`, `sop`, `processing`, `dashboard`) berjalan rapi via `key={tab:query}`.
- **Kekurangan:** Breadcrumb header (`AppShell.tsx:670-672`) menuliskan literal **`CGK`** (tidak dinamis mengikuti `user.activeAirportCode` seperti dropdown akun di baris `599`). Navigasi juga berbasis `useState` tanpa sinkronisasi URL path, sehingga *refresh* browser selalu kembali ke `/dashboard`.

### B. Document Management (`src/pages/DocumentManagementPage.tsx`)
- **Kelebihan:** Kebijakan unggah `.pptx` tetap **`DISABLED`** (`accept=".pdf,.png,.jpg,.jpeg,.txt,.csv,.docx,.xlsx"`, baris `733, 739`). Pemisahan aksi pratinjau/unduh berdasarkan `fileSecurityStatus === 'CLEAN'` jelas (`Diblokir` dengan tooltip karantina). Panel riwayat versi menampilkan **5 dimensi status** (`Keamanan File`, `Pemrosesan Dokumen`, `Persetujuan`, `Keberlakuan`, `Publikasi Pengetahuan`) secara terpisah + jejak audit per dokumen. Alur penghapusan mempertahankan file historis (arsip/pulih).
- **Kekurangan:**
  - Tidak menampilkan kolom **Tingkat Kerahasiaan (`L1–L4`)** di tabel utama (`562-569`).
  - Modal **Ubah Metadata** memakai `grid grid-cols-3` tanpa breakpoint mobile dan tanpa `<label>` visual (`880-920`).
  - Tombol aksi utama non-destruktif (`Unggah Dokumen`, `Simpan Revisi Baru`) memakai `bg-red-700`, bentrok semantik dengan tombol hapus/bahaya dan tidak selaras dengan palet Midnight Navy `#0B1F3A` / Teal `#008B8B` di `KnowledgePlatformPage`.
  - Tabel utama (`559`) tidak memiliki `min-w-[...]` sehingga rentan terjepit pada layar tablet.
  - Modal/drawer tidak mendukung penutupan via tombol `Escape`.

### C. Regulatory Library (`src/pages/KnowledgePlatformPage.tsx` Tab `regulatory` & `RegisterRegulatoryModal.tsx`)
- **Kelebihan:** Form registrasi 8 bagian (`CR-002B`) sangat terstruktur dengan penanda bidang wajib, peringatan draf kebijakan kerahasiaan (`CONFIDENTIALITY_DRAFT_NOTICE`), auto-lock `isRestricted` untuk `L3/L4`, serta penjelasan transparan bahwa unggah biner menunggu aktivasi Storage Rules & pemindaian malware (`RegisterRegulatoryModal.tsx:743-748`). Tabel regulasi menampilkan Kelompok, Subkategori, Kerahasiaan, Versi, Status, dan `fileSecurityStatus`. Verifikasi SHA-256 tersedia langsung di drawer detail.
- **Kekurangan:**
  - Saat `loading === true`, tabel menampilkan `<EmptyState>` alih-alih `<TableSkeleton>` (`965-969`).
  - Drawer detail (`1678-1689`) menampilkan seluruh 8 tombol transisi siklus hidup sekaligus tanpa menonaktifkan transisi yang tidak valid dari status aktif.
  - Belum ada tombol `aria-label` pada tombol `<X>` penutup drawer (`1588-1594`) maupun `Escape` key handler.

### D. SOP & Technical Knowledge (`src/pages/KnowledgePlatformPage.tsx` Tab `sop`)
- **Kelebihan:** Menekankan `Separation of Duties aktif` pada alur persetujuan dan memisahkan tombol `Ajukan`, `Mulai Tinjauan`, `Kembalikan Revisi`, `Setujui`, `Tolak`, dan `Terbitkan`.
- **Kekurangan:**
  - Tabel SOP (`1107-1150`) dan Drawer Detail SOP (`1815-1970`) **belum menampilkan** kolom/indikator **Kerahasiaan (`L1–L4`)**, **Keamanan File (`fileSecurityStatus`)**, maupun **5 dimensi lifecycle** (tidak konsisten dengan Pustaka Regulasi & Manajemen Dokumen).
  - Saat `loading === true`, menampilkan `<EmptyState>` alih-alih skeleton (`1100-1104`).
  - Aksi `Setujui`, `Tolak`, dan `Terbitkan` seluruhnya digantung pada izin `documents.delete` (`1887-1911`).
  - Tombol `<X>` penutup modal/drawer (`1497, 1829`) tidak memiliki `aria-label`.

### E. Document Intelligence (`processing`, `search`, `comparison`, `assistant`)
- **Kelebihan:**
  - `KnowledgeAssistantTab.tsx` (`174-191`) secara transparan menyatakan AI provider terhambat (`Terhambat — Menunggu Persetujuan Pemilik Sistem`) dan memisahkan 4 tingkat provenance (`KETENTUAN SUMBER`, `ANALISIS AI`, `REKOMENDASI`, `BELUM TERVERIFIKASI`).
  - `RegulatoryComparisonTab.tsx` (`168-176`) menampilkan peringatan penting bahwa ketentuan yang tidak ditemukan tidak otomatis berarti dicabut.
  - `Monitor Pemrosesan` (`1159-1163`) menegaskan pemindaian malware otomatis belum terintegrasi dan default fail-closed ke `Dikarantina`.
- **Kekurangan Kritis & Sedang:**
  - **Risiko Keamanan UX:** Tombol `"Indeks Teks"` (`KnowledgePlatformPage.tsx:1224-1232, 1257-1265`) memanggil `handleProcess(..., allowBypass = true)` tanpa dialog konfirmasi, tooltip peringatan, atau label bypass keamanan!
  - **Asumsi Nomor Halaman Palsu:** `KnowledgePlatformPage.tsx:1445` (`Hal. {hit.page}`) dan `KnowledgeAssistantTab.tsx:484, 509` (`Hal. {cit.page}`) mengasumsikan semua dokumen memiliki nomor halaman fisik. Saat terhubung ke engine CR-002E pada Phase 4, DOCX menggunakan locator struktural (tanpa nomor halaman) dan PPTX menggunakan `slideNumber`.
  - **Badge `HISTORIS` Kurang Eksplisit:** Pada `Pencarian Cerdas` (`1453-1456`) dan `Asisten Pengetahuan` (`472-478`), sumber `SUPERSEDED`/`REVOKED` belum menampilkan penanda eksplisit **`HISTORIS`** sebagaimana kontrak backend Phase 2/3.
  - **Label Enum Mentah di Monitor Pemrosesan:** Kolom `Malware` dan `OCR` (`1300-1305`) menampilkan kode mentah (`j.malwareScanStatus`, `j.ocrStatus`), dan belum menampilkan status prasyarat live (`PENDING_IT_SOC_CONFIRMATION`) maupun ringkasan kualitas faktual (`factualQualitySummary`).
  - **Kesenjangan UI vs Adapter Phase 2–3:** UI aktif masih memanggil `knowledgeApi` / `firebaseData` lama dan belum terhubung ke `SyntheticDocumentIntelligenceCoordinator` / `SyntheticAdvancedIntegrationFacade` (sesuai pembatasan non-produksi saat ini).
  - **Aksesibilitas Tab Strip:** Tab navigasi (`KnowledgePlatformPage.tsx:614-637`) belum memiliki `role="tablist"`, `role="tab"`, dan `aria-selected`.
  - **Overload RBAC `documents.delete`:** Digunakan sekaligus untuk approve/publish SOP, bypass indeks teks, dan validasi perbandingan regulasi.

---

## 4. Prioritized UX Recommendations (NOT Implemented — Read-Only)

| Priority | ID | Recommendation | Affected File(s) |
|---|---|---|---|
| **P0 (Critical)** | UX-01 | Ganti label/alur tombol `"Indeks Teks"` (`allowBypass = true`) dengan peringatan eksplisit + dialog konfirmasi + alasan wajib, atau sembunyikan sampai kebijakan bypass diratifikasi. | `KnowledgePlatformPage.tsx:1224-1265` |
| **P0 (Critical)** | UX-02 | Ganti rendering statis `Hal. {page}` dengan formatter locator sadar-format (PDF: `Hal. N`, DOCX: locator struktural tanpa nomor halaman, PPTX: `Slide N`). | `KnowledgePlatformPage.tsx:1445`, `KnowledgeAssistantTab.tsx:484,509` |
| **P1 (High)** | UX-03 | Gunakan `user.activeAirportCode` dinamis pada breadcrumb header, bukan literal `CGK`. | `AppShell.tsx:670-672` |
| **P1 (High)** | UX-04 | Tampilkan badge eksplisit **`HISTORIS`** + banner konteks pada setiap hasil pencarian, sitasi, dan perbandingan versi `SUPERSEDED`/`REVOKED`/`ARCHIVED`. | `KnowledgePlatformPage.tsx:1453`, `KnowledgeAssistantTab.tsx:472` |
| **P1 (High)** | UX-05 | Samakan visibilitas **Tingkat Kerahasiaan (`L1–L4`)**, `fileSecurityStatus`, dan **panel 5 dimensi** pada tabel & drawer **SOP** dan **Manajemen Dokumen**. | `DocumentManagementPage.tsx:562`, `KnowledgePlatformPage.tsx:1107,1815` |
| **P2 (Medium)** | UX-06 | Perbaiki responsivitas & label pada Modal Ubah Metadata (`grid-cols-1 sm:grid-cols-3`, tambahkan `<label>`) dan tambahkan `min-w-[...]` pada tabel `DocumentManagementPage`. | `DocumentManagementPage.tsx:559,880` |
| **P2 (Medium)** | UX-07 | Tambahkan `Escape` key handler, focus trap, `aria-label` tombol `<X>`, serta `role="tablist"` / `role="tab"` / `aria-selected`. | `KnowledgePlatformPage.tsx`, `DocumentManagementPage.tsx` |
| **P2 (Medium)** | UX-08 | Selaraskan warna tombol aksi utama `DocumentManagementPage` dari `bg-red-700` ke token korporat `#0B1F3A` / `#008B8B` (sisakan merah khusus aksi destruktif). | `DocumentManagementPage.tsx:479,839,1070` |
| **P2 (Medium)** | UX-09 | Tampilkan `<TableSkeleton>` saat `loading === true` di tab `regulatory` & `sop`, serta nonaktifkan tombol transisi lifecycle yang tidak valid dari status aktif. | `KnowledgePlatformPage.tsx:965,1100,1678,1859` |
| **P3 (Low)** | UX-10 | Terjemahkan kode enum mentah di `Monitor Pemrosesan` (`malwareScanStatus`, `ocrStatus`), tampilkan `PENDING_IT_SOC_CONFIRMATION`, sinkronkan rute ke URL, dan pertimbangkan pemecahan `KnowledgePlatformPage.tsx` (1.974 baris) menjadi sub-komponen tab. | `KnowledgePlatformPage.tsx:1292-1308`, `App.tsx:74` |
| **P3 (Low)** | UX-11 | Lakukan uji visual browser nyata (screenshot 360px/768px/1280px, kontras, focus ring, overflow) pada lingkungan staging yang memiliki headless Chromium/Playwright. | Seluruh modul UI |

---

## 5. Constraints Compliance Confirmation

- Source code & UI/UX diubah: **TIDAK (0 perubahan)**.
- Dependency baru / mutasi DB aktif / cloud / billing: **TIDAK (`USD 0`)**.
- Frozen baselines & Phase 3 hashes: **15/15 IDENTIK**.
- `ISS-EXT-003`: **tetap `OPEN`**.
- Corporate Malware Scanner & Production OS Sandbox: **tetap `PENDING_IT_SOC_CONFIRMATION`**.
- Actual document processing: **`BLOCKED`** · `.pptx` upload: **`DISABLED`** · OCR / AI / `CR-AEP-001` / Storage Rules / Production: **`NOT AUTHORIZED`**.

---

**STOP — WAIT FOR PROJECT OWNER DECISION.**
