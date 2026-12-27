# ARFF_CORE_KNOWN_ISSUES_REGISTER.md
## Daftar Masalah Diketahui & Pekerjaan Tersisa (Post CR-002A & CR-002B)

| Atribut | Nilai |
| --- | --- |
| Skala Prioritas | `P0` Critical · `P1` High · `P2` Medium · `P3` Low |
| Status Terakhir | Diperbarui pasca **`AUTH-FREEZE V1.0`** (26 Desember 2026) — Authentication Baseline `FROZEN — NON-PRODUCTION` |

---

## A. Visual Issues
| Issue ID | Modul | Deskripsi | Dampak | Prioritas | Status | Rekomendasi Penyelesaian | Ketergantungan | Persetujuan PO |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `ISS-VIS-01` | Login / Auth Error (`server/services/authService.ts:597,982,991`) | Pesan error penolakan allowlist telah diperbarui dari `ARFF-GOMS CGK.` ke `ARFF CORE.` (HTTP `403` & `NOT_ALLOWLISTED` tetap) | Inkonsistensi penamaan teratasi | **P2** | **RESOLVED (CR-001)** | Terverifikasi pada `tests/cr001.acceptance.test.ts` | — | Selesai |
| `ISS-VIS-02` | Metadata Aplikasi (`metadata.json:2–3`) | `"name"` diperbarui ke `"ARFF CORE"` & `"description"` diperbarui; nama eksternal workspace di UI Google AI Studio dapat memerlukan pembaruan manual bila ter-cache di luar repo | Selaras di repositori; nama panel eksternal perlu cek PO | **P2** | **RESOLVED (CR-001)*** | Cek nama proyek eksternal pada dashboard Google AI Studio secara manual | Akses panel AI Studio | Cek Manual PO |
| `ISS-VIS-03` | Ekspor Audit CSV (`server/routes/auditRoutes.ts:47`) | Prefix berkas unduhan diperbarui ke `arff-core-cgk-audit-YYYY-MM-DD.csv` | Inkonsistensi nama file ekspor teratasi | **P3** | **RESOLVED (CR-001)** | Terverifikasi pada `tests/cr001.acceptance.test.ts` | — | Selesai |

## B. Functional Issues
| Issue ID | Modul | Deskripsi | Dampak | Prioritas | Status | Rekomendasi Penyelesaian | Ketergantungan | Persetujuan PO |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `ISS-FUNC-01` | Dashboard Quick Access (`DashboardPage.tsx` vs `App.tsx`) | Rute `/roles` kini tersedia melalui `RoleManagementPage.tsx` (baca-saja, memakai `RbacMatrixSection.tsx`, digated `can('roles.read')`). **Catatan:** CRUD definisi peran penuh (`POST/PUT/DELETE /api/rbac/roles`) tidak tersedia di backend | Navigasi `/roles` teratasi; CRUD peran kustom tetap di luar cakupan CR-001 | **P1** | **RESOLVED (Read-Only, CR-001)** | Bila CRUD definisi peran dibutuhkan, jadwalkan pada CR terpisah dengan perubahan backend & audit | Keputusan tata kelola RBAC | Selesai (Navigasi) |
| `ISS-FUNC-02` | Dashboard Quick Access (`DashboardPage.tsx`) | Kartu akses cepat **Pengaturan Sistem** kini digated `allowed: can('settings.read')` selaras dengan `App.tsx` | Tidak ada lagi tautan buntu ke `AccessDenied` bagi non-`settings.read` | **P2** | **RESOLVED (CR-001)** | Terverifikasi pada `tests/cr001.acceptance.test.ts` | — | Selesai |
| `ISS-FUNC-03` | Profil Pengguna | Rute `/profile` mandiri baca-saja (`ProfilePage.tsx`) telah tersedia & terhubung dari menu akun header | Seluruh data akun `AuthenticatedPrincipal` tampil rapi dalam Bahasa Indonesia | **P3** | **RESOLVED (CR-001)** | Edit profil mandiri tetap di luar cakupan CR-001 | Prioritas produk | Selesai |
| `ISS-FUNC-04` | Grafik Tren Historis Dashboard | Line Chart tren dokumen belum diimplementasikan | Ditangguhkan jujur karena belum ada endpoint agregasi historis di backend | **P3** | OPEN | Tambahkan endpoint agregasi time-series sebelum mengaktifkan grafik tren | Backend enhancement | Ya |
| `ISS-FUNC-05` | Stage 1 Karantina Fail-Closed (`documentService.ts`) | Unggahan & revisi baru sebelumnya langsung berstatus `active` tanpa SHA-256 & tanpa blokir unduh | Telah diatasi pada **CR-002C**: default `quarantined` + 5 dimensi + SHA-256 + blokir download/preview non-`CLEAN` | **P0** | **RESOLVED (CR-002C)** | Terverifikasi oleh `LFC-001..009`, `LFC-015`, `LFC-021` | — | Selesai (Non-Prod) |

## C. Integration Dependencies
| Issue ID | Modul | Deskripsi | Dampak | Prioritas | Status | Rekomendasi Penyelesaian | Ketergantungan | Persetujuan PO |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `ISS-INT-01` | Knowledge Assistant (`aiProvider.ts`) | Generative AI Provider belum disetujui/diaktifkan (`BLOCKED_PROVIDER_APPROVAL_REQUIRED`) | Jawaban hanya berbasis kutipan deterministik tanpa sintesis LLM | **P1** | **BLOCKED** | Selesaikan persetujuan penyedia, residensi data, anggaran, dan rate limit | Legal, InfoSec, PO | **Wajib** |
| `ISS-INT-02` | Document Processing & Upload (`malwareScanner.ts`) | Kontrak `MalwareScannerProvider` & `UnconfiguredMalwareScanner` telah siap (**CR-002C**), namun engine pemindai nyata belum terintegrasi | Seluruh unggahan & job default tetap `QUARANTINED` (`UNAVAILABLE`); bypass dinonaktifkan di prod (`IND-04`) | **P0** (untuk prod dokumen) | **BLOCKED (Contract Ready — CR-002C)** | Tinjau `CR_002D_PROVIDER_DECISION_BRIEF.md` & otorisasi **CR-002D** | Infrastruktur / PO | **Wajib** |
| `ISS-INT-03` | Document Processing (`knowledgeService.ts`) | Mesin OCR belum terinstal (`BLOCKED_NOT_INSTALLED`) | PDF/gambar pindaian tidak dapat diekstrak menjadi teks untuk indeks & pencarian | **P1** | **BLOCKED** | Pilih & integrasikan OCR (Tesseract self-hosted atau cloud OCR) | Persetujuan biaya/infra | **Wajib** |
| `ISS-INT-04` | Document Management & Storage (`storage.rules`) | Draf lokal `storage.rules` diperketat pada **CR-002C** (`isCleanVerifiedDocument()` + prefix `/quarantine/`, `50 MB`, 6 segmen UPPERCASE, tanpa `.pptx`), namun **belum diaktivasi manual di Firebase Console** | Akses langsung Firebase Storage belum aktif produksi; region bucket aktual (`asia-southeast2`) juga `PENDING VERIFICATION` | **P0** (untuk prod) | **BLOCKED (Hardened Local Draft — NOT PUBLISHED)** | Uji cross-service `firestore.get()` pada Rules Playground & publikasikan manual bila diotorisasi | Akses Firebase Console | **Wajib** |
| `ISS-INT-05` | Semantic Search / Embedding | Embedding Provider & vector index belum tersedia | Pencarian hanya leksikal/metadata terstruktur | **P2** | NOT STARTED | Evaluasi pasca pengisian korpus regulasi resmi CGK | Keputusan AI Provider | Ya |
| `ISS-INT-06` | Notifikasi / Reset Kata Sandi | SMTP Email Delivery belum aktif (`smtpDeliveryEnabled: false`) | Reset/undangan pengguna hanya mode manual admin | **P2** | NOT STARTED | Integrasikan relay SMTP korporat | Tim IT Infra | Ya |
| `ISS-INT-07` | Format Dokumen `.pptx` (`shared/storagePolicy.ts`) | `.pptx` dikenali dalam matriks 5 status (`recognized: true`), tetapi unggah/proses/publikasi/AI tetap `false` | Pengguna belum dapat mengunggah berkas presentasi `.pptx` | **P2** | **DEFERRED (CR-002D/E)** | Aktifkan bertahap setelah malware scanner (CR-002D) & parser PPTX (CR-002E) siap | Keputusan PO | **Wajib** |

## D. Performance Improvements
| Issue ID | Modul | Deskripsi | Dampak | Prioritas | Status | Rekomendasi Penyelesaian | Ketergantungan | Persetujuan PO |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `ISS-PERF-01` | Bundel JS (`dist/assets/index-*.js`) | Bundel JS tunggal `~2.65 MB` tanpa code splitting | Beban awal halaman lebih besar di jaringan seluler lambat | **P2** | OPEN | Terapkan `React.lazy` + `Suspense` per halaman & `manualChunks` Vite | Patch build | Ya |
| `ISS-PERF-02` | Aset Publik (`public/assets/aistudio/`) | PNG mockup referensi (`1,576,014 B`) telah dipindahkan ke `docs/archive/reference-assets/` | `dist/assets/aistudio/` turun dari `~1.9 MB` menjadi `311 KB` | **P2** | **RESOLVED (CR-001)** | Terverifikasi tidak tersisa di `public/` maupun `dist/` | — | Selesai |
| `ISS-PERF-03` | Aset Hero (`src/assets/images/`) | Hero dashboard menyajikan WebP `70,194 B` (hemat `89,6%`). Foto stasiun login (`771 KB`) belum dikonversi | Hero dashboard sudah optimal; foto login dapat dioptimasi nanti | **P3** | **PARTIALLY RESOLVED (CR-001)** | Opsional konversi foto stasiun login ke WebP | Patch aset | Opsional |

## E. Documentation Requirements
| Issue ID | Modul | Deskripsi | Dampak | Prioritas | Status | Rekomendasi Penyelesaian | Ketergantungan | Persetujuan PO |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `ISS-DOC-01` | Version Control | Direktori `.git` tidak tersedia pada container (`NO_GIT_REPO`); snapshot lokal `.bak` tersimpan di `docs/archive/pre-cr002c-snapshot/` | Tidak ada commit SHA / tag otomatis; pemulihan memakai `CR_002C_ROLLBACK_PLAN.md` | **P1** | OPEN (Local Snapshot Ready) | Sinkronkan repositori ke Git remote resmi privat perusahaan sebelum rilis/deployment | Akses Git org | Ya |
| `ISS-DOC-02` | Tata Kelola RBAC | Draf `ARFF_CORE_ROLE_PERMISSION_MATRIX.md` (`10 peran × 18 izin`) belum ditandatangani resmi manajemen ARFF | Dokumen tersedia untuk ditinjau; tidak diubah pada CR-002C | **P1** | **PENDING FORMAL SIGN-OFF** | Finalisasi tanda tangan manajemen pada `ARFF_CORE_ROLE_PERMISSION_MATRIX.md` | Manajemen ARFF | **Wajib** |
| `ISS-DOC-03` | Kebijakan Kerahasiaan (`L1`–`L4`) | Enforcement `L3_RESTRICTED` / `L4_CONFIDENTIAL` kini aktif di seluruh layanan (**CR-002C**), namun pengesahan kebijakan korporat masih berstatus draf | Perlu validasi resmi klasifikasi informasi sebelum penerapan operasional | **P1** | **DRAFT — PENDING CORPORATE POLICY VALIDATION** | Validasi tingkat kerahasiaan dengan Divisi Keamanan Informasi / Legal PT Angkasa Pura Indonesia | Kebijakan Korporat | **Wajib** |
| `ISS-DOC-04` | Region Firebase | Konfirmasi region aktual Firestore & Storage (`asia-southeast2`) belum diverifikasi di Console | Risiko ketidakpastian residensi data produksi | **P1** | **PENDING VERIFICATION** | Verifikasi region aktual pada Firebase Console | Akses Firebase Console | **Wajib** |

## F. External Service Approval
- Tercakup pada `ISS-INT-01` (AI Provider), `ISS-INT-02` (Malware Scanner / CR-002D), `ISS-INT-03` (OCR), `ISS-INT-04` (aktivasi manual Firebase Storage Rules), `ISS-INT-05` (Embedding), dan `ISS-INT-06` (SMTP). Seluruhnya **menunggu persetujuan tertulis Project Owner** dan tidak diaktifkan otomatis.

## G. Manual Verification Required
| Issue ID | Modul | Deskripsi | Dampak | Prioritas | Status | Rekomendasi Penyelesaian | Ketergantungan | Persetujuan PO |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `ISS-VER-01` | Seluruh Halaman UI | Live browser testing pada 9 ukuran viewport (`320px–1920px`), termasuk panel 5 dimensi & banner karantina CR-002C, belum dilakukan di container | Risiko overflow/layout minor pada browser fisik tertentu belum tereliminasi 100% | **P1** | **NOT TESTED** | Lakukan peninjauan visual manual melalui URL Preview (desktop, tablet, mobile) & tambahkan Playwright CI | Perangkat uji / CI | **Wajib** |
| `ISS-VER-02` | Aksesibilitas | Screen reader, focus-trap modal, dan `axe-core` belum diuji otomatis | Kepatuhan WCAG 2.2 AA belum terverifikasi otomatis end-to-end | **P2** | **NOT TESTED** | Jalankan audit `axe-core` + uji keyboard manual | Tooling QA | Ya |
| `ISS-VER-03` | Pengisian Korpus Data Asli | Sistem belum memuat regulasi & SOP resmi ARFF CGK (tanpa dummy data) | Fungsionalitas pencarian, perbandingan, dan asisten belum teruji dengan dokumen produksi aktual | **P1** | OPEN | Unggah & validasi korpus uji regulasi PKP-PK CGK setelah prasyarat Storage/Scan/OCR siap | Dokumen resmi CGK | **Wajib** |
| `ISS-VER-04` | Firebase Storage Direct Access | Uji langsung akses Storage dengan rules terpublikasi (`LFC-026` cloud) belum dapat dijalankan karena rules belum dipublikasikan | Isolasi Storage langsung di cloud belum terverifikasi end-to-end | **P0** | **BLOCKED / NOT TESTED** | Jalankan uji di staging setelah aktivasi manual `storage.rules` & verifikasi Rules Playground | Akses Firebase Console | **Wajib** |

## H. Authentication & Persistence (`AUTH-FREEZE V1.0`)
| Issue ID | Modul | Deskripsi | Dampak | Prioritas | Status | Rekomendasi Penyelesaian | Ketergantungan | Persetujuan PO |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `ISS-AUTH-01` | Bootstrap Sentinel (`system_bootstrap/CGK`) | Sentinel belum tersedia pasca provisioning awal sebelum rekonsiliasi | Telah direkonsiliasi sekali secara transaksional (`reconciled_existing_admin`, repeat call `NO-OP`) + 1 audit event (`admin.action`, alias `auth.bootstrap_sentinel_reconciled`) | **P0** | **RESOLVED (`AUTH-FREEZE V1.0`)** | Baseline dibekukan (`FROZEN — NON-PRODUCTION`); lihat `AUTH_FREEZE_V1_SENTINEL_RECONCILIATION.md` | — | Selesai (Non-Prod) |
| `ISS-AUTH-02` | Administrator Registry (`admins/{uid}`) | `claimBootstrapLockAtomic` sebelumnya tidak menulis marker `admins/{uid}` yang diwajibkan `firestore.rules` | Telah diperbaiki atomik di `stage2FirestoreSync.ts` (3 field tepat) & divalidasi `reconcileBootstrapSentinel`; data live tetap konsisten (`1/1`) | **P1** | **RESOLVED (`AUTH-FREEZE V1.0`)** | Terverifikasi oleh `FREEZE-001..006` & `HARDEN-002` | — | Selesai (Non-Prod) |
| `ISS-AUTH-03` | Service Account Isolation | Runtime *preview* memakai SA bersama (`ais-sandbox@...`) | Belum layak untuk lingkungan produksi | **P0** (untuk prod) | **DEFERRED (Production Blocker)** | Gunakan proyek Firebase & *dedicated production service account* terpisah saat rilis produksi | Proyek GCP Produksi | **Wajib** |
| `ISS-AUTH-04` | Firebase Admin Auth API (`identitytoolkit`) | API Identity Toolkit dinonaktifkan pada proyek runtime *preview* | Pemanggilan `getUser`/`listUsers` via Admin SDK terblokir di *preview* | **P1** | **BLOCKED** | Aktifkan & verifikasi pada proyek staging/produksi | Akses GCP Console | **Wajib** |
| `ISS-AUTH-05` | Firestore Emulator (CI) | Java runtime tidak tersedia di container *preview* | Uji integrasi emulator lokal tidak dapat dijalankan di container | **P2** | **BLOCKED** | Jalankan pada pipeline CI resmi dengan Java runtime | Pipeline CI | Ya |
| `ISS-AUTH-06` | Production Runtime & `STRICT_SECRET_FAIL_FAST` | Belum diuji di Cloud Run produksi dengan `NODE_ENV=production` & Secret Manager | Kesiapan produksi belum final (`NOT READY`) | **P0** (untuk prod) | **NOT TESTED** | Uji penuh pada lingkungan staging/produksi sebelum rilis | Infrastruktur Produksi | **Wajib** |

