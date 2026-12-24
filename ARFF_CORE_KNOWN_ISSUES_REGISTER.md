# ARFF_CORE_KNOWN_ISSUES_REGISTER.md
## Daftar Masalah Diketahui & Pekerjaan Tersisa (Increment 6)

| Atribut | Nilai |
| --- | --- |
| Skala Prioritas | `P0` Critical · `P1` High · `P2` Medium · `P3` Low |
| Kebijakan Increment 6 | **Tidak ada perbaikan otomatis pada kode sumber**; seluruh temuan dicatat untuk keputusan Project Owner |

---

## A. Visual Issues
| Issue ID | Modul | Deskripsi | Dampak | Prioritas | Status | Rekomendasi Penyelesaian | Ketergantungan | Persetujuan PO |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `ISS-VIS-01` | Login / Auth Error (`server/services/authService.ts:597,982,991`) | Pesan error penolakan allowlist masih menampilkan teks `ARFF-GOMS CGK` | Inkonsistensi penamaan kecil bagi pengguna yang ditolak masuk | **P2** | OPEN | Ubah 3 string pesan pengguna menjadi `ARFF CORE` (tanpa mengubah logika auth) | Patch terpisah | Ya |
| `ISS-VIS-02` | Metadata Aplikasi (`metadata.json:2–3`) | `"name": "ARFF-GOMS CGK"` dan deskripsi `"Stage 1: System Foundation & Security."` | Nama applet pada platform AI Studio belum selaras dengan `ARFF CORE` | **P2** | OPEN | Perbarui hanya bila disetujui Project Owner (mengingat aturan *never rename* tanpa izin) | Keputusan PO | Ya |
| `ISS-VIS-03` | Ekspor Audit CSV (`server/routes/auditRoutes.ts:47`) | Nama berkas unduhan masih `arff-goms-cgk-audit-YYYY-MM-DD.csv` | Inkonsistensi minor penamaan laporan ekspor | **P3** | OPEN | Pertimbangkan ganti ke `arff-core-audit-YYYY-MM-DD.csv` bila tidak ada integrasi eksternal bergantung pada nama file | Audit konsumen CSV | Ya |

## B. Functional Issues
| Issue ID | Modul | Deskripsi | Dampak | Prioritas | Status | Rekomendasi Penyelesaian | Ketergantungan | Persetujuan PO |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `ISS-FUNC-01` | Dashboard Quick Access (`DashboardPage.tsx` vs `App.tsx`) | Kartu akses cepat **Peran & Hak Akses** mengarah ke `/roles`, namun `src/App.tsx` tidak memiliki rute `/roles` (jatuh ke `DashboardPage`) | Klik tautan kembali ke dasbor, membingungkan pengguna dengan izin `roles.read` | **P1** | OPEN | Arahkan ke `/settings` (tempat matriks RBAC berada) atau tambah rute `/roles` khusus | Patch routing UI | Ya |
| `ISS-FUNC-02` | Dashboard Quick Access (`DashboardPage.tsx` vs `App.tsx:156`) | Kartu akses cepat **Pengaturan Sistem** dipasang `allowed: true`, padahal `App.tsx` membatasi `/settings` dengan `can('settings.read')` | Pengguna tanpa izin `settings.read` melihat kartu lalu mendapat layar `AccessDenied` | **P2** | OPEN | Ganti `allowed: true` menjadi `allowed: can('settings.read')` | Patch UI RBAC | Ya |
| `ISS-FUNC-03` | Profil Pengguna | Tidak ada rute `/profile` mandiri (profil hanya tersedia dalam dropdown akun header) | Tidak menjadi blocker; informasi inti tetap terlihat | **P3** | OPEN | Evaluasi kebutuhan halaman profil mandiri pada iterasi berikutnya | Prioritas produk | Opsional |
| `ISS-FUNC-04` | Grafik Tren Historis Dashboard | Line Chart tren dokumen belum diimplementasikan | Ditangguhkan jujur karena belum ada endpoint agregasi historis di backend | **P3** | OPEN | Tambahkan endpoint agregasi time-series sebelum mengaktifkan grafik tren | Backend enhancement | Ya |

## C. Integration Dependencies
| Issue ID | Modul | Deskripsi | Dampak | Prioritas | Status | Rekomendasi Penyelesaian | Ketergantungan | Persetujuan PO |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `ISS-INT-01` | Knowledge Assistant (`aiProvider.ts`) | Generative AI Provider belum disetujui/diaktifkan (`BLOCKED_PROVIDER_APPROVAL_REQUIRED`) | Jawaban hanya berbasis kutipan deterministik tanpa sintesis LLM | **P1** | **BLOCKED** | Selesaikan persetujuan penyedia, residensi data, anggaran, dan rate limit | Legal, InfoSec, PO | **Wajib** |
| `ISS-INT-02` | Document Processing (`knowledgeService.ts`) | Automated Malware Scanner belum terintegrasi (`BLOCKED_NOT_INTEGRATED`) | Semua job pemrosesan default berstatus `QUARANTINED` (bypass dinonaktifkan di prod oleh `IND-04`) | **P0** (untuk prod dokumen) | **BLOCKED** | Integrasikan ClamAV atau cloud scanning API + worker karantina | Infrastruktur / PO | **Wajib** |
| `ISS-INT-03` | Document Processing (`knowledgeService.ts`) | Mesin OCR belum terinstal (`BLOCKED_NOT_INSTALLED`) | PDF/gambar pindaian tidak dapat diekstrak menjadi teks untuk indeks & pencarian | **P1** | **BLOCKED** | Pilih & integrasikan OCR (Tesseract self-hosted atau cloud OCR) | Persetujuan biaya/infra | **Wajib** |
| `ISS-INT-04` | Document Management & Storage (`storage.rules`) | `storage.rules` belum diaktivasi manual di Firebase Console | Unggah/unduh berkas biner via Firebase Storage belum siap produksi | **P0** (untuk prod) | **BLOCKED** | Salin & terbitkan `storage.rules` di Console + uji `firestore.get()` untuk DB ID bernama di Rules Playground | Akses Firebase Console | **Wajib** |
| `ISS-INT-05` | Semantic Search / Embedding | Embedding Provider & vector index belum tersedia | Pencarian hanya leksikal/metadata terstruktur | **P2** | NOT STARTED | Evaluasi pasca pengisian korpus regulasi resmi CGK | Keputusan AI Provider | Ya |
| `ISS-INT-06` | Notifikasi / Reset Kata Sandi | SMTP Email Delivery belum aktif (`smtpDeliveryEnabled: false`) | Reset/undangan pengguna hanya mode manual admin | **P2** | NOT STARTED | Integrasikan relay SMTP korporat | Tim IT Infra | Ya |

## D. Performance Improvements
| Issue ID | Modul | Deskripsi | Dampak | Prioritas | Status | Rekomendasi Penyelesaian | Ketergantungan | Persetujuan PO |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `ISS-PERF-01` | Bundel JS (`dist/assets/index-*.js`) | Bundel JS tunggal `2,634,885 bytes` (~2.6 MB) tanpa code splitting | Beban awal halaman lebih besar di jaringan seluler lambat | **P2** | OPEN | Terapkan `React.lazy` + `Suspense` per halaman & `manualChunks` Vite | Patch build | Ya |
| `ISS-PERF-02` | Aset Publik (`public/assets/aistudio/`) | PNG mockup referensi `1.6 MB` ikut tersalin ke `dist/assets/aistudio/` | Memperbesar ukuran build `dist/` (`5.6 MB`) tanpa dipakai oleh aplikasi runtime | **P2** | OPEN | Pindahkan berkas referensi keluar dari `public/` atau kecualikan saat build produksi | Verifikasi tidak ada `<img>` merujuk file | Ya |
| `ISS-PERF-03` | Aset Hero (`src/assets/images/`) | Kedua foto hero masih JPEG (`659 KB` dan `771 KB`) | Dapat menurunkan LCP mobile | **P3** | OPEN | Konversi ke WebP responsif (`srcset`) dengan fallback JPEG | Patch aset | Ya |

## E. Documentation Requirements
| Issue ID | Modul | Deskripsi | Dampak | Prioritas | Status | Rekomendasi Penyelesaian | Ketergantungan | Persetujuan PO |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `ISS-DOC-01` | Version Control | Direktori `.git` tidak tersedia pada container | Tidak ada commit SHA / tag otomatis; rollback manual per file | **P1** | OPEN | Sinkronkan repositori ke Git remote resmi sebelum rilis/deployment | Akses Git org | Ya |
| `ISS-DOC-02` | Tata Kelola RBAC | Matriks 10 peran × 18 izin belum ditandatangani resmi oleh manajemen ARFF | Penetapan kewenangan produksi belum sah | **P1** | OPEN | Finalisasi tanda tangan `ARFF-GOMS-RBAC-FORMAL-APPROVAL-PACKAGE.md` | Manajemen ARFF | **Wajib** |

## F. External Service Approval
- Tercakup pada `ISS-INT-01` (AI Provider), `ISS-INT-02` (Malware Scanner), `ISS-INT-03` (OCR), `ISS-INT-04` (aktivasi manual Firebase Storage Rules), `ISS-INT-05` (Embedding), dan `ISS-INT-06` (SMTP). Seluruhnya **menunggu persetujuan tertulis Project Owner** dan tidak diaktifkan otomatis.

## G. Manual Verification Required
| Issue ID | Modul | Deskripsi | Dampak | Prioritas | Status | Rekomendasi Penyelesaian | Ketergantungan | Persetujuan PO |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `ISS-VER-01` | Seluruh Halaman UI | Live browser testing pada 9 ukuran viewport (`320px–1920px`) belum dilakukan di container | Risiko overflow/layout minor pada browser fisik tertentu belum tereliminasi 100% | **P1** | **NOT TESTED** | Lakukan peninjauan visual manual melalui URL Preview (desktop, tablet, mobile) & tambahkan Playwright CI | Perangkat uji / CI | **Wajib** |
| `ISS-VER-02` | Aksesibilitas | Screen reader, focus-trap modal, dan `axe-core` belum diuji otomatis | Kepatuhan WCAG 2.2 AA belum terverifikasi otomatis end-to-end | **P2** | **NOT TESTED** | Jalankan audit `axe-core` + uji keyboard manual | Tooling QA | Ya |
| `ISS-VER-03` | Pengisian Korpus Data Asli | Sistem belum memuat regulasi & SOP resmi ARFF CGK (tanpa dummy data) | Fungsionalitas pencarian, perbandingan, dan asisten belum teruji dengan dokumen produksi aktual | **P1** | OPEN | Unggah & validasi korpus uji regulasi PKP-PK CGK setelah prasyarat Storage/Scan/OCR siap | Dokumen resmi CGK | **Wajib** |
