# ARFF CORE — CR-002F Phase 3: Focused UX Remediation Report (`UX-01` s/d `UX-05`)

- **Organisasi:** PT Angkasa Pura Indonesia
- **Bandara:** Soekarno-Hatta International Airport (`CGK / WIII`)
- **Tahap:** Stage 2 — Non-Production Synthetic Only
- **Keputusan Project Owner:** Opsi 1 APPROVED (`P0–P1`, `UX-01` s/d `UX-05` ONLY)
- **Anggaran Tambahan:** `USD 0`
- **Dependency Baru:** `0` (`dependencies: 19`, `devDependencies: 9`, `bun.lock` unchanged)
- **Phase 4:** `NOT AUTHORIZED`

---

## 1. Ringkasan Before / After (`UX-01` s/d `UX-05`)

| Item | Prioritas | File yang Diubah | Sebelum (Before) | Sesudah (After) | Bukti | Status |
| :--- | :---: | :--- | :--- | :--- | :--- | :---: |
| **UX-01** | P0 | `src/pages/KnowledgePlatformPage.tsx`, `src/components/ConfirmDialog.tsx` | Tombol inline `"Indeks Teks"` langsung menjalankan `allowBypass = true` tanpa konfirmasi eksplisit. | Diganti tombol peringatan `"Indeks Darurat (Bypass)"` (amber + tooltip) yang membuka `ConfirmDialog` (`Konfirmasi Indeks Darurat (Bypass Keamanan)`) dengan checkbox pengakuan wajib (`confirmDisabled={!bypassAcknowledged}`). | `UXR-001..010` + `tsc` + `vite build` | **REMEDIATED (code & unit test)** |
| **UX-02** | P0 | `src/utils/sourceLocator.ts`, `src/pages/KnowledgePlatformPage.tsx`, `src/pages/knowledge/KnowledgeAssistantTab.tsx` | Label lokasi sitasi menampilkan `Hal. {page}` tanpa syarat untuk semua format (berisiko mengarang nomor halaman untuk DOCX/PPTX). | Menggunakan helper `formatCitationLocation(...)` yang menampilkan referensi asli (paragraf/heading/slide/halaman) tanpa memalsukan nomor halaman. | `UXR-001..010` + `tsc` + `vite build` | **REMEDIATED (code & unit test)** |
| **UX-03** | P1 | `src/utils/sourceLocator.ts`, `src/components/AppShell.tsx` | Breadcrumb bandara hardcoded ke `CGK`. | Menggunakan `resolveActiveAirportBreadcrumb(user?.activeAirportCode)` sehingga mengikuti konteks bandara aktif pengguna secara dinamis. | `UXR-001..010` + `tsc` + `vite build` | **REMEDIATED (code & unit test)** |
| **UX-04** | P1 | `src/utils/sourceLocator.ts`, `src/pages/KnowledgePlatformPage.tsx`, `src/pages/knowledge/KnowledgeAssistantTab.tsx` | Dokumen historis kurang mencolok dan mudah disalahartikan sebagai ketentuan aktif. | Label eksplisit `HISTORIS · ${regulatoryStatusLabel(...)}` dan banner peringatan sumber historis ditampilkan saat `isHistoricalSourceStatus(...)` bernilai `true`. | `UXR-001..010` + `tsc` + `vite build` | **REMEDIATED (code & unit test)** |
| **UX-05** | P1 | `src/utils/sourceLocator.ts`, `src/pages/DocumentManagementPage.tsx`, `src/pages/KnowledgePlatformPage.tsx` | Kolom `Kerahasiaan` tidak tampil pada tabel DM & SOP; status keamanan file & ringkasan 5 dimensi tidak tampil pada SOP. | Kolom `Kerahasiaan` ditambahkan dengan prinsip fail-closed (`resolveConfidentialityDisplay`, nilai kosong → `Belum Diklasifikasikan`, bukan `L1_PUBLIC`). Tabel SOP menampilkan `fileSecurityStatus` lewat `resolveSopFiveDimensions(s)` (`shared/documentLifecycle.ts` tanpa diubah), dan drawer detail SOP menampilkan panel 5 dimensi + kerahasiaan. | `UXR-001..010` + `tsc` + `vite build` | **REMEDIATED (code & unit test)** |

---

## 2. Verifikasi Teknis & Pengujian

| Pemeriksaan | Perintah / Tool | Hasil Aktual |
| :--- | :--- | :--- |
| Suite remedi UX | `tests/cr002f.uxRemediation.test.ts` (`UXR-001..010`) | **10 / 10 PASS** (`0 fail`, `0 skipped`, `515.76 ms`) |
| Regresi sekuensial penuh | `NODE_ENV=test npm test -- --test-concurrency=1` | **522 / 522 PASS** (`10 suites`, `24 files`, `0 fail`, `0 cancelled`, `0 skipped`, `0 todo`, `107693.020928 ms`) |
| TypeScript check | `tsc --noEmit` (`lint_applet`) | **PASS** (`0 errors`) |
| Production build | `vite build` (`compile_applet`) | **PASS** |
| Dependency audit | `bun audit --json` | **`{}`** (0 vulnerabilities reported) |
| Kebijakan upload PPTX | `grep -rn "pptx" ... \| grep -i "accept"` | **`NO_PPTX_IN_ACCEPT`** (tetap `DISABLED`) |
| Kebersihan skor hardcoded | `grep -n "0\.92" server/services/knowledgeService.ts` | **`CLEAN_NO_092`** |
| **Screenshot & rendered layout desktop/mobile** | Chromium / Playwright | **`NOT TESTED`** (`NO_BROWSER_SCREENSHOT_TOOL` — tidak ada binary browser di lingkungan sandbox ini) |

**Catatan perbaikan snapshot TypeScript:** Pada pengecekan `tsc --noEmit` awal, file cadangan `.tsx` di `docs/archive/pre-cr-002f-ux-remediation-snapshot/` sempat ikut terbaca oleh `tsconfig.json`. Keenam file cadangan diberi ekstensi `.bak` mengikuti konvensi `docs/archive/pre-cr-002f-phase3-snapshot/` tanpa mengubah `tsconfig.json`, dengan SHA-256 identik byte-per-byte. Setelah penamaan `.bak`, `tsc --noEmit` lulus bersih (`0 errors`).

---

## 3. Verifikasi Integritas Baseline (SHA-256)

Seluruh file baseline yang dilindungi tetap **UNCHANGED**:

| File Baseline | SHA-256 | Status |
| :--- | :--- | :---: |
| `bun.lock` | `569707cb46ef15676a24ed38990ab8993e2e0fa9fa53830a07da726d923e0290` | UNCHANGED |
| `shared/knowledgeTypes.ts` | `94ee3968b35677b8ac7f38141d2bca61a2dccf2d3e01b7833b7ec5ab5a960154` | UNCHANGED |
| `shared/storagePolicy.ts` | `93f1875036bd210777777f79b8d54426c3047467edaf52ecbdebb5343d5572a6` | UNCHANGED |
| `shared/extractionContract.ts` | `6fbfc384087ea4516d0982f9c7bfe6e518df4c30bc3bd8965d2756d5b12f220f` | UNCHANGED |
| `shared/rbac.ts` | `217bec49974f713b42149b475c503dbfe36d9a4b5033013ca229c40efed9827d` | UNCHANGED |
| `shared/documentLifecycle.ts` | `1e05fb54d69f40d3c5c0736bf0a120ad339e3fa7232760fbd55388f6d4c532e9` | UNCHANGED |
| `server/services/knowledgeService.ts` | `213cad120f0b53e644667094b34f90b2c628eb211f3464e9c5d241feabc15132` | UNCHANGED (`CLEAN_NO_092`) |
| `server/services/documentIntelligenceIntegration.ts` | `3d0bbdfb999251dda845f34af323cc4c6467c8e2816f089e74302a520faa6c4c` | UNCHANGED |
| `server/services/advancedSyntheticIntegration.ts` | `69cf9e13b4f88da02f2cac21f81708c07ff7fdc681696e3a93e76ae85abea258` | UNCHANGED |

Manifest lengkap beserta checksum seluruh file yang diubah/ditambahkan dan file backup tersimpan di `docs/archive/pre-cr-002f-ux-remediation-snapshot/MANIFEST.json`.

---

## 4. Prosedur Rollback

Untuk mengembalikan seluruh perubahan UX remediation ke kondisi sebelum Opsi 1:

1. Salin kembali setiap file `.bak` dari `docs/archive/pre-cr-002f-ux-remediation-snapshot/` ke path aslinya (sesuai daftar `backups` di `MANIFEST.json`).
2. Hapus `src/utils/sourceLocator.ts` dan `tests/cr002f.uxRemediation.test.ts`.
3. Verifikasi SHA-256 sesuai nilai `backups[].sha256` di `MANIFEST.json`.
4. Jalankan ulang `NODE_ENV=test npm test -- --test-concurrency=1` (target kembali `512/512 PASS`), `tsc --noEmit`, dan `vite build`.

---

## 5. Item Di Luar Scope & Blocker yang Tetap Terbuka

- **Di luar scope (tidak disentuh):** `UX-06`, `UX-07`, `UX-08`, `UX-09`, `UX-10`, `UX-11`.
- **Verifikasi visual runtime (desktop/mobile & screenshot):** **`NOT TESTED`** (tidak tersedia Chromium/Playwright di sandbox; perlu dicek manual di browser atau lingkungan QA yang memiliki browser).
- **`ISS-EXT-001` & `ISS-EXT-002`:** `CLOSED`.
- **`ISS-EXT-003`:** `OPEN`.
- **Corporate malware scanner & Production OS Sandbox:** `PENDING_IT_SOC_CONFIRMATION`.
- **Actual document processing:** `BLOCKED`.
- **PPTX upload:** `DISABLED`.
- **OCR, active AI/vector indexing, `CR-AEP-001`, Storage Rules publication, Phase 4, & Production Deployment:** `NOT AUTHORIZED`.
