# CR-BRAND-001 — INC-00: Existing Brand Identity Audit
## Audit Read-Only Branding ARFF CORE → ARFF SAGE

**Status:** `READ-ONLY AUDIT — USD 0`
**Tanggal:** `2026-12-31`
**Owner Decision:** `ARFF CORE → ARFF SAGE`
**Cakupan:** Audit faktual seluruh aset visual, UI, metadata, PWA, HTML entry points, konfigurasi backend, identifier teknis, dan dokumentasi repositori. Tidak ada perubahan kode, dependency, database, billing, atau deployment.

---

### 1. Ringkasan Kuantitatif Referensi Branding (Hasil Pemindaian Aktual)

| Cakupan | `ARFF CORE` (files / hits) | `arff-core` (files / hits) | `ARFF-GOMS` / `arffgoms` (files / hits) | Tagline Lama `COMMAND • OPERATIONS` (files / hits) | `Angkasa Pura` / `InJourney` (files / hits) |
|---|---:|---:|---:|---:|---:|
| `src/` (`.ts`, `.tsx`, `.css`) | 34 / 61 | 1 / 1 | 2 / 6 | 3 / 3 | 2 / 4 (`Angkasa Pura`) |
| `server/` (`.ts`) | 93 / 97 | 2 / 2 | 2 / 2 | 0 / 0 | 1 / 1 (`Angkasa Pura`) |
| `shared/` (`.ts`) | 30 / 34 | 0 / 0 | 2 / 3 | 0 / 0 | 1 / 1 (`Angkasa Pura`) |
| `tests/` (`.ts`) | 41 / 46 | 1 / 2 | 13 / 33 | 0 / 0 | 2 / 11 (`InJourney`) |
| Root `*.html` & JSON config | 25 / 28 | 0 / 0 | 1 / 1 | 1 / 2 | 1 / 1 (`Angkasa Pura`) |
| Root `*.md` (383 file historis) | 260 file | — | 62 file | — | — |

> Catatan penting: Sebagian besar kemunculan `ARFF CORE` di `server/` (93 file) dan `shared/` (30 file) adalah **header komentar kode** (`* ARFF CORE — CR-...`), bukan teks antarmuka pengguna (UI). Hanya segelintir file yang memuat string runtime/UI atau kontrak pengujian.

---

### 2. Audit Permukaan Visual & Identitas Existing

#### 2.1 Logo, Ikon & Aset Gambar
| Aset | Ukuran | Temuan Audit |
|---|---|---|
| `src/components/ARFFLogo.tsx` | 31 baris | Merender logo resmi korps `arff-transparent.webp` (fallback `arff-transparent.png`), alt `"Logo ARFF – Pati Hagni Kapti Rahayu"`. **Netral terhadap nama `CORE`/`SAGE` — dapat dipertahankan 100% utuh.** |
| `public/assets/branding/arff-official.jpeg` | 284 KB | Master JPEG logo resmi ARFF. |
| `public/assets/branding/arff-transparent.png` | 1.2 MB | PNG transparan fallback logo resmi. |
| `public/assets/branding/arff-transparent.webp` | 192 KB | Derivatif WebP teroptimasi yang digunakan runtime. |
| `public/favicon.svg` | 411 B | **Ketidaksinkronan terdeteksi:** masih berupa SVG perisai merah `#B91C1C` (warisan `BrandMark` lama, tidak sinkron dengan logo resmi `arff-transparent.webp` maupun nuansa Midnight Navy/Teal InJourney Airports). |
| `public/favicon.ico`, `favicon-32x32.png`, `favicon-48x48.png`, `apple-touch-icon.png`, `icon-192x192.png`, `icon-512x512.png` | 2.5–154 KB | Ikon bitmap tersedia di `public/` dan dirujuk di `index.html`. Perlu audit visual pada Inc. 01 untuk memastikan keselarasan dengan ARFF SAGE. |
| `src/assets/images/arff_cgk_station_hero_1797937528603.{jpg,webp}` | 771 KB / 87 KB | Hero Login (`LoginPage.tsx`). Nama file netral (tidak mengandung `core`). |
| `src/assets/images/arff_core_hero_landscape_1798102197335.{jpg,webp}` | 659 KB / 69 KB | Hero Dashboard (`DashboardPage.tsx`). **Nama file memuat `arff_core_` dan dikunci oleh `tests/cr001.acceptance.test.ts:315-316,358` — jangan di-rename.** |

#### 2.2 Splash / Loading, Login, Application Shell, Dashboard & Settings
| File | Baris | Temuan Branding Existing |
|---|---|---|
| `src/App.tsx` | 138–152 | Layar loading inisialisasi: wordmark `ARFF CORE`, akronim lama `COMMAND • OPERATIONS • RESPONSE • EMERGENCY`, tagline lama `Integrated Governance & Operational Management Platform`, teks `"Memuat konfigurasi ARFF CORE..."`. |
| `src/components/LoadingSkeleton.tsx` | 49, 52 | `aria-label="Memuat ruang kerja ARFF CORE"` dan `"Memuat ARFF CORE..."`. |
| `src/pages/LoginPage.tsx` | 68–77 | Heading `ARFF CORE` (Teal `#008B8B`), subjudul `Aircraft Rescue and Fire Fighting` / `Soekarno-Hatta International Airport`. Belum menampilkan tagline strategis baru. |
| `src/components/AppShell.tsx` | 209, 381–384, 415–423, 693–706 | Fallback judul `ARFF CORE`; top header dark navy menampilkan `ARFF CORE`, akronim lama, dan tagline lama; sidebar & footer menampilkan `PT Angkasa Pura Indonesia · Soekarno-Hatta · CGK / WIII` dan `ARFF CORE` + tagline lama. |
| `src/pages/DashboardPage.tsx` | 663, 689–697 | `aria-label="Ringkasan selamat datang ARFF CORE"`; hero subtitle `"Pusat Tata Kelola Regulasi dan Pengetahuan ARFF"` (sudah selaras arah Knowledge Platform!). |
| `src/pages/SystemSettingsPage.tsx` | 117–124, 131 | Mengambil `config.pilotAirport.systemName` & `systemFullName` dari backend/Firebase; **masih hardcode** akronim lama `COMMAND • OPERATIONS • RESPONSE • EMERGENCY` berwarna `text-red-700` di baris 119–120. |
| `src/pages/ProfilePage.tsx`, `RoleManagementPage.tsx`, `UserManagementPage.tsx`, `RbacMatrixSection.tsx`, `RegisterRegulatoryModal.tsx` | Bervariasi | Referensi teks copy UI ke `ARFF CORE` (7 kemunculan lintas 5 file). |
| `src/pages/AuditTrailPage.tsx` | 169 | Nama file download CSV klien: ``arff-core-audit-${date}.csv``. |

#### 2.3 Preview Terisolasi (Non-Production HTML & TSX)
- Terdapat **24 file `*.html` di root**:
  - `index.html` (entry utama produksi)
  - 11 preview `aep-*-preview.html`
  - 8 preview `ops-*-preview.html`
  - 4 preview `sdr-*-preview.html` (`sdr-regulatory`, `sdr-update-center`, `sdr-knowledge-feed`, `sdr-ai-engine`)
- Seluruh 24 `<title>` diawali **`ARFF CORE`**.
- Komponen preview di `src/pages/aep/*`, `src/pages/ops/*`, dan `src/pages/sdr/*` juga memuat header teks `ARFF CORE` (catatan: `SdrKnowledgeFeedPreview.tsx` sudah memakai slogan *"From Scrolling to Learning"* dan mempertahankan 5 domain dashboard).

#### 2.4 Metadata, OpenGraph & PWA Readiness
| File | Temuan Audit |
|---|---|
| `metadata.json` | `"name": "ARFF CORE"`, `"description": "Integrated Governance & Operational Management Platform..."`, `"majorCapabilities": ["MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API"]`. **Dikunci oleh `tests/cr001.acceptance.test.ts:299-311`.** (Catatan kebijakan environment: `metadata.json` tidak boleh di-rename sembarangan tanpa persetujuan eksplisit Project Owner & update test). |
| `index.html` | `<title>`, `<meta name="description">`, `og:title`, `og:description` seluruhnya memakai `ARFF CORE` + `COMMAND • OPERATIONS • RESPONSE • EMERGENCY`. |
| **PWA Manifest & Service Worker** | **GAP TERDETEKSI:** Tidak ditemukan `manifest.json` / `site.webmanifest` maupun service worker (`sw.js`) di `public/` atau tag `<link rel="manifest">` di `index.html`. Hanya aset ikon PNG/ICO/SVG yang tersedia. |
| `package.json` | `"name": "react-example"` (placeholder template, bukan `arff-core`). Tidak berpengaruh ke branding UI; tidak perlu disentuh. |

#### 2.5 Backend, Keamanan & Identifier Teknis Legacy
| Lokasi | Nilai | Klasifikasi |
|---|---|---|
| `server/config.ts:10-11` | `systemName: 'ARFF CORE'`, `systemFullName: 'Integrated Governance & Operational Management Platform'` | Runtime Config (Category B) |
| `src/firebase/dataService.ts:72-73` | Duplikat `PILOT_AIRPORT.systemName` / `systemFullName` di client Firebase adapter | Runtime Config (Category B) |
| `shared/authErrors.ts:12,14,20` & `server/services/authService.ts:33` | Pesan error `NOT_ALLOWLISTED`, `NO_PERMISSION`, `SERVICE_UNAVAILABLE` menyebut `ARFF CORE` | Contract-Locked (`tests/cr001.acceptance.test.ts:205,214`) |
| `server/routes/auditRoutes.ts:47` | Filename CSV `arff-core-cgk-audit-YYYY-MM-DD.csv` | Contract-Locked (`tests/cr001.acceptance.test.ts:233`) |
| `server/security/cookies.ts:3` | `SESSION_COOKIE_NAME = 'arff_session'` | Technical ID — Netral, **preserve** |
| `server/security/cookies.ts:76` & `src/api/client.ts` (5x) & `src/api/knowledgeClient.ts` (1x) | Header CSRF `X-Requested-With: ARFF-GOMS-Web` | Legacy Security Token — **DO NOT RENAME** (risiko putus sesi & CSRF) |
| `firebase-applet-config.json:6` | `firestoreDatabaseId: "ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3"` | Historical DB ID — **DO NOT RENAME** |
| `server/services/ops/opsBudgetService.ts:405` | `actorEmail: 'system@arff-core.local'` | Historical Audit Actor — **DO NOT RENAME** |
| `ARFF_CORE_DESIGN_SYSTEM.md` & 260 file `*.md` root | Dokumen historis, laporan freeze, dan bukti audit | Frozen Historical Records — **DO NOT RENAME** |

---

### 3. Lima Domain Dashboard Existing (Wajib Dipertahankan)

Dari `server/config.ts:52-112` (sinkron dengan `src/firebase/dataService.ts` dan `SDR-03`/`SDR-04`):
1. **Regulasi & Pustaka Pengetahuan** (`/modules/regulatory-knowledge`)
2. **Manajemen Latihan Darurat** (`/modules/exercise-management`)
3. **Keselamatan & Manajemen Risiko** (`/modules/safety-risk-management`)
4. **Anggaran & Perencanaan Operasional** (`/modules/budget-planning`)
5. **Audit Kesiapsiagaan & Kepatuhan** (`/modules/readiness-compliance`)
