# ARFF_CORE_SYSTEM_INTEGRITY_REPORT.md
## Laporan Integritas Sistem, Data, Performa & Aksesibilitas

| Atribut | Nilai |
| --- | --- |
| Aplikasi | **ARFF CORE** (Existing Modular Monolith) |
| Arsitektur | React 19 + TypeScript + Vite 8 + Express 4 + Firebase Auth + Cloud Firestore (+ `MemoryStore` non-prod) |
| Database Firestore ID | `ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3` |
| Tanggal Pemeriksaan | 24 Desember 2026 |
| Status Integritas Kode | **COMPLETED** (seluruh verifikasi non-browser PASS) |
| Status Kesiapan Produksi | **NOT PRODUCTION READY** (blocker eksternal & persetujuan masih terbuka) |

---

## 1. Verifikasi Integritas Data Dashboard

Audit kode pada `src/pages/DashboardPage.tsx`, `src/pages/KnowledgePlatformPage.tsx`, dan `src/components/DashboardCharts.tsx`:

| Aspek | Status | Bukti Aktual |
| --- | --- | --- |
| Penggunaan API eksisting | COMPLETED | `DashboardPage.tsx` memanggil tepat 4 API eksisting: `knowledgeApi.dashboard()`, `knowledgeApi.regulatory.list()`, `knowledgeApi.sop.list()`, `knowledgeApi.processing.listJobs()` (baris 262–265); tanpa endpoint atau query baru |
| Tidak ada angka hardcode / dummy / statistik buatan | COMPLETED | Hasil grep `dummy|mock|simulasi|contoh angka` pada `DashboardPage.tsx` dan `DashboardCharts.tsx`: `NO_DUMMY_HITS` |
| Tidak ada grafik fiktif | COMPLETED | `DocumentStatusDonutChart` dan `DocumentCategoryBarChart` murni SVG dari `stage2Stats` & `regDocs` aktual; grafik tren historis (line chart) secara eksplisit ditangguhkan sampai endpoint agregasi tersedia |
| Nilai `0` dibedakan dari gagal / belum tersedia | COMPLETED | State eksplisit 5 kondisi (`unauthorized`, `unavailable`, `loading`, `error`, `ready`); nilai ditampilkan sebagai `—` (bukan `0`) ketika sesi belum aktif, tidak berizin, atau error |
| Pembersihan state saat ganti akun / sesi | COMPLETED | `useEffect` di `DashboardPage.tsx` langsung mengosongkan `stage2Stats`, `regDocs`, `sopDocs`, `jobs`, dan `stage2Error` saat `user?.uid`, `sessionMode`, atau `backendSessionReady` berubah |
| Penegakan permission | COMPLETED | Gating ketat `backendSessionReady === true && can('documents.read')` untuk data Stage 2 dan `can('audit.read')` untuk linimasa audit |
| Business logic & perhitungan | COMPLETED | Tidak diubah pada Increment 0–6 |

---

## 2. Inventarisasi Build, Bundel & Aset (Pengukuran Aktual)

Hasil pengukuran langsung setelah `compile_applet` (`vite build`) pada **24 Desember 2026**:

| Artefak | Ukuran Aktual | Keterangan |
| --- | --- | --- |
| `dist/` (total) | **5.6 MB** (`du -sh dist/`) | Termasuk salinan `public/assets/aistudio/` |
| `dist/index.html` | **1,608 bytes** | Entry point HTML |
| `dist/favicon.svg` | **411 bytes** | Ikon vektor resmi ARFF |
| `dist/assets/index-D44zDsPv.css` | **69,698 bytes** (~69 KB) | Bundel CSS Tailwind v4 |
| `dist/assets/index-IDuC9RL5.js` | **2,634,885 bytes** (~2.6 MB) | Bundel JS tunggal (uncompressed; tanpa code splitting `React.lazy`) |
| `dist/src/assets/images/arff_core_hero_landscape_1798102197335.jpg` | **674,024 bytes** (~659 KB) | Foto hero landscape ARFF Foam Tender |
| `dist/src/assets/images/arff_cgk_station_hero_1797937528603.jpg` | **789,407 bytes** (~771 KB) | Foto potret eksisting halaman Login |
| `dist/assets/aistudio/Dashboard_Operasional_ARFF_Bandara_Soekarno-Hatta_33c3fa02.png` | **1.6 MB** | Lampiran gambar referensi dari `public/assets/aistudio/` yang ikut tersalin ke `dist/` |

> **Catatan Kejujuran**: Skor Lighthouse, waktu FCP/LCP/TTI, dan hasil gzip aktual **tidak dicantumkan** karena tidak tersedia alat profiling browser pada container.

---

## 3. Rekomendasi Optimasi Performa (Tercatat, Tidak Dieksekusi)
1. **Code Splitting / Lazy Route** (`ISS-PERF-01`): `index-*.js` sebesar `2.6 MB` tanpa pemisahan chunk per halaman (`React.lazy` + `Suspense`).
2. **Pembersihan Lampiran Referensi dari Build Publik** (`ISS-PERF-02`): File PNG referensi `1.6 MB` di `public/assets/aistudio/` ikut terdistribusi di `dist/`.
3. **Optimasi Gambar Hero ke WebP** (`ISS-PERF-03`): Kedua foto hero berformat JPEG (`659 KB` dan `771 KB`); konversi WebP responsif (`srcset`) dapat memangkas beban unduh mobile.

---

## 4. Pemeriksaan Aksesibilitas (Static Code Review)

| Aspek | Status | Bukti Aktual |
| --- | --- | --- |
| Label & atribut ARIA | COMPLETED | `176` atribut `aria-*=` terdeteksi di `src/` |
| Role semantik, focus, & reduced motion | COMPLETED | `42` kemunculan `prefers-reduced-motion` / `focus-visible` / `sr-only` / `role=` di `src/` |
| Focus indicator global | COMPLETED | `:focus-visible { outline: 2px solid #008B8B; outline-offset: 2px; }` pada `src/index.css` |
| Preferensi reduced motion | COMPLETED | Blok `@media (prefers-reduced-motion: reduce)` aktif secara global di `src/index.css` |
| Navigasi keyboard & semantik HTML | PARTIALLY COMPLETED | Tombol aksi, form, dialog (`role="dialog" aria-modal="true"`), dan tabel semantik tersedia; audit focus-trap modal dan keyboard End-to-End belum diuji otomatis (`NOT TESTED`) |
| Kontras warna (WCAG 2.2 AA) | COMPLETED (Static Token) | Teks utama `#101828` pada `#FFFFFF`/`#F5F7FA`, status `#047857`, `#B45309`, `#B91C1C`, `#1D4ED8`, teks hero gelap dengan scrim Navy |
| Pengujian screen reader & axe-core | **NOT TESTED** | Belum ada automated accessibility test / screen reader di lingkungan container |

---

## 5. Kesimpulan Integritas Sistem
- Tidak ada perubahan pada backend (`server/`), shared schemas (`shared/`), API client (`src/api/`), Firebase service (`src/firebase/`), context (`src/context/`), `firestore.rules`, `storage.rules`, maupun `package.json` selama Increment 1–6.
- Arsitektur modular monolith utuh dengan `79` Express route terdaftar pada `server/routes/`, `10` peran & `18` izin pada `shared/rbac.ts`, dan `0` dependensi tambahan.
