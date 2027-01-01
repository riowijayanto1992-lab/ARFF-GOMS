# CR-BRAND-001 — INC-00: Brand Rebranding Impact Analysis
## Klasifikasi Dampak, Risiko & Batas Preservasi

**Status:** `READ-ONLY ANALYSIS — USD 0`
**Tanggal:** `2026-12-31`
**Baseline yang Dipertahankan:** `934/934 PASS`, `CR_STAB_001` (V1 + Inc. 01–07), `CR_OPS_001` (Inc. 01–08), `CR_SDR_001` (`SDR-01..04`) — seluruhnya **0 drift**.

---

### 1. Klasifikasi Area Terdampak (Tiga Kategori Ketat)

#### Kategori A — Aman untuk Rebrand Visual / Copy (Diusulkan `INC-01` & `INC-02`)
| File / Area | Perubahan yang Direncanakan | Risiko |
|---|---|---|
| `src/App.tsx` (baris 138–152) | Loading screen → `ARFF SAGE`, akronim baru, descriptor baru, *"Memuat konfigurasi ARFF SAGE..."* | Rendah (visual saja) |
| `src/components/LoadingSkeleton.tsx` | `aria-label` & teks *"Memuat ruang kerja ARFF SAGE"* | Rendah |
| `src/pages/LoginPage.tsx` (baris 68–77) | Heading `ARFF SAGE`, descriptor baru, motto *"From Scrolling to Learning"* | Rendah (tanpa menyentuh flow Google SSO) |
| `src/components/AppShell.tsx` (baris 209, 415–423, 693–699) | Top header, fallback `pageTitle`, dan footer → `ARFF SAGE` + akronim & descriptor baru. `PT Angkasa Pura Indonesia · CGK / WIII` tetap. | Rendah |
| `src/pages/DashboardPage.tsx` (baris 663) | `aria-label` → `"Ringkasan selamat datang ARFF SAGE"` (subtitle hero sudah selaras). | Rendah |
| `src/pages/SystemSettingsPage.tsx` (baris 119–121) | Akronim baru + ubah warna `text-red-700` → `#164E78` / `#006B6B`. | Rendah |
| `src/pages/ProfilePage.tsx`, `RoleManagementPage.tsx`, `UserManagementPage.tsx`, `RbacMatrixSection.tsx`, `RegisterRegulatoryModal.tsx` | Copy UI `ARFF CORE` → `ARFF SAGE`. | Rendah |
| `src/index.css` (baris 8) | Pembaruan komentar palet saja (token hex `#0B1F3A`/`#008B8B`/`#00C8C8` **tidak diubah**). | Sangat rendah |
| `index.html` (baris 12–15) | `<title>`, `<meta name="description">`, `og:title`, `og:description` → `ARFF SAGE`. | Rendah (perlu selaras `metadata.json`) |
| `public/favicon.svg` | Penyelarasan ikon tab browser ke identitas Navy/Teal `ARFF SAGE` (tidak mengubah `arff-transparent.webp`). | Rendah |
| 23 file `*-preview.html` & komponen `src/pages/{aep,ops,sdr}/*` | Pembaruan judul/header preview ke `ARFF SAGE` (disarankan **bertahap/terkendali** atau *wrapper-only* agar tidak merusak checksum manifest `CR_OPS_001` & `CR_SDR_001`!). | **Tinggi jika diedit tanpa deviation manifest** |

> **Peringatan Penting Frozen Manifests:** Banyak file `src/pages/ops/*Preview.tsx`, `ops-*-preview.html`, `src/pages/sdr/*Preview.tsx`, dan `sdr-*-preview.html` **terkunci SHA-256** di manifest `CR_OPS_001_INC01..08` dan `CR_SDR_001_SDR01..04`. Mengubah file tersebut wajib menggunakan **Deviation Manifest baru di `CR-BRAND-001`** dan **tidak pernah** menimpa manifest lama.

#### Kategori B — Terikat Kontrak / Pengujian Otomatis (Wajib Koordinasi `INC-02`)
| File / Kontrak | Detail Keterikatan | Dampak jika Diubah Tanpa Koordinasi |
|---|---|---|
| `metadata.json` (`name`, `description`) | Dikunci oleh **`tests/cr001.acceptance.test.ts:299-311`** (`assert.equal(meta.name, 'ARFF CORE')` dan regex `Integrated Governance & Operational Management Platform`). | **GAGAL 1 test** (`CR001-05`) |
| `shared/authErrors.ts:12,14,20` & `server/services/authService.ts:33` | Dikunci oleh **`tests/cr001.acceptance.test.ts:205,214`** (`assert.match(..., /ARFF CORE\./)`). | **GAGAL 1 test** (`CR001-04`) |
| `server/routes/auditRoutes.ts:47` | Filename CSV `arff-core-cgk-audit-YYYY-MM-DD.csv` dikunci oleh **`tests/cr001.acceptance.test.ts:233`**. | **GAGAL 1 test** (`CR001-04 CSV`) |
| `src/pages/AuditTrailPage.tsx:169` | Filename CSV klien `arff-core-audit-YYYY-MM-DD.csv`. | Inkonsisten dengan backend jika hanya salah satu diubah |
| `server/config.ts:10-11` & `src/firebase/dataService.ts:72-73` | Sumber data runtime `systemName` & `systemFullName` yang ditampilkan `SystemSettingsPage.tsx`. | Harus diperbarui serentak agar tampilan Settings konsisten |

> **Rekomendasi Rebrand Kontrak:** Perbarui pesan user-facing (`authErrors`, `authService`, `server/config.ts`, `dataService.ts`, `metadata.json`, `index.html`) secara atomic pada `INC-02` disertai **re-baseline test `cr001.acceptance.test.ts`** (melalui Owner Approval + Deviation Manifest `CR-BRAND-001`). Untuk nama file CSV ekspor (`arff-sage-cgk-audit-...`), koordinasikan agar kompatibel dengan prosedur IT/audit internal terlebih dahulu.

#### Kategori C — Identifier Teknis & Arsip Historis (**JANGAN DIUBAH / FROZEN**)
| Identifier / Aset | Lokasi | Alasan Preservasi Wajib |
|---|---|---|
| `firestoreDatabaseId`: `ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3` | `firebase-applet-config.json:6` | ID database Firestore live; mengubahnya memutus seluruh persistensi produksi/dev. |
| `SESSION_COOKIE_NAME`: `'arff_session'` | `server/security/cookies.ts:3` | Sudah netral (`arff_`), mengubahnya memaksa logout semua sesi aktif. |
| CSRF Header: `X-Requested-With: ARFF-GOMS-Web` | `server/security/cookies.ts:76`, `src/api/client.ts` (5x), `src/api/knowledgeClient.ts` (1x) | Mengubah nilai header menyebabkan **403 CSRF rejection** bila client/server tidak sinkron dan memutus kontrak pengujian `cr001`, `crAuth001..002c`, `crStab001..03`. |
| `actorEmail: 'system@arff-core.local'` | `server/services/ops/opsBudgetService.ts:405` | Bagian dari catatan audit sintetis & terkunci checksum `CR_OPS_001_INC08`. |
| `src/assets/images/arff_core_hero_landscape_1798102197335.{jpg,webp}` | `src/pages/DashboardPage.tsx:59-60` | Dikunci `tests/cr001.acceptance.test.ts:315-316,358` & manifest stabilisasi. |
| Seluruh historical Change Request IDs (`CR-001`, `CR-002*`, `CR-AUTH-*`, `CR-AEP-001`, `CR-STAB-001`, `CR-OPS-001`, `CR-SDR-001`) | Kode & dokumentasi | Traceability audit & kepatuhan tata kelola. |
| Seluruh 383 root `*.md` & 33 `*_MANIFEST.json` historis | Root repositori | Frozen historical records; mengubahnya merusak SHA-256 chain of custody. |
| Komentar `ARFF CORE` / `ARFF-GOMS` di `server/` & `shared/` | 123 file komentar | Tidak terlihat pengguna; mengeditnya hanya menambah churn besar dan mematahkan frozen manifests tanpa manfaat UX. |
| `package.json` (`"name": "react-example"`) | Root | Tidak terlihat pengguna; hindari churn file terkunci. |

---

### 2. Matriks Risiko & Mitigasi

| ID Risiko | Deskripsi Risiko | Tingkat | Mitigasi |
|---|---|---|---|
| `BR-R01` | Kegagalan regresi `cr001.acceptance.test.ts` akibat perubahan `metadata.json`, `authErrors`, atau CSV filename. | **Tinggi** | Lakukan di `INC-02` setelah Owner Approval eksplisit; perbarui test kontrak bersama kode dan catat di Deviation Manifest. |
| `BR-R02` | Putusnya sesi login / 403 CSRF bila `X-Requested-With: ARFF-GOMS-Web` atau `arff_session` disentuh. | **Kritis** | Kunci di **Kategori C (NO-TOUCH)**. |
| `BR-R03` | Drift SHA-256 pada manifest `CR_STAB_001`, `CR_OPS_001`, `CR_SDR_001` jika preview/file frozen ikut diedit. | **Tinggi** | Jangan menimpa manifest lama; gunakan `CR_BRAND_001_INC01..04_DEVIATION_MANIFEST.json` yang eksplisit mencatat file & alasan visual rebrand. |
| `BR-R04` | Inkonsistensi nama `ARFF CORE` vs `ARFF SAGE` pada antarmuka utama (header, login, splash, settings, title). | Sedang | Gunakan satu konstanta terpusat `shared/brand.ts` (diusulkan pada `INC-01`) agar single source of truth. |
| `BR-R05` | Overclaim kapabilitas AI karena descriptor *"AI-Powered Knowledge & Document Intelligence Platform"*. | Sedang | Cantumkan status jujur `Extractive RAG Interim (USD 0)` / `COMING SOON` pada modul AI & Studio sampai `OD-SDR-04` disetujui. |
| `BR-R06` | Eager JS+CSS bundle melewati `500 kB` (saat ini `449.16 kB`, sisa margin **`50.84 kB`**). | Rendah–Sedang | Hanya ubah string/konstanta teks & favicon SVG ringan; nol dependency baru; verifikasi bundle `< 500 kB` setiap increment. |
| `BR-R07` | Kesalahan cache PWA jika service worker aktif sebelum strategi auth cache dirancang. | Sedang | Di `INC-03`, tambahkan **Web App Manifest statis dulu** tanpa aggressive caching `/api/*`. |

---

### 3. Dampak terhadap Keamanan, Database, Auth & RBAC

- **Autentikasi Google SSO / Firebase Auth:** **0 dampak** (tidak ada perubahan flow, token, allowlist, atau `firebase-applet-config.json`).
- **RBAC (10 peran × 18 izin):** **0 dampak** (`shared/rbac.ts` tetap utuh).
- **Database Firestore live (`ai-studio-arffgomscgk-...`):** **0 dampak** (tidak ada migrasi schema atau rename koleksi).
- **Audit Trail Records:** **0 dampak** (rekaman lama tidak pernah ditulis ulang).
- **Lima Domain Dashboard:** **0 dampak** (seluruh route, nama domain, dan hak akses tetap sama).
- **Biaya / Dependency:** **USD 0**, **0 dependency baru**.
