# KARTU SKOR KESIAPAN PRODUKSI (*PRODUCTION READINESS SCORECARD*)
## ARFF-GOMS CGK — Post Remediation P0/P1

- **Sistem:** ARFF-GOMS CGK (`CGK/WIII`) — PT Angkasa Pura Indonesia
- **Tanggal Penilaian:** 23 Desember 2026
- **Acuan Bukti:** `ARFF-GOMS-FINAL-VERIFICATION-REPORT.md` (hasil verifikasi independen *read-only*)

---

## 1. Perhitungan Skor Tertimbang

| Kategori | Bobot | Skor (0–100) | Nilai Tertimbang | Status Kategori | Dasar Penilaian Objektif |
|---|---:|---:|---:|---|---|
| **A. Security & Auth** | **25%** | **82** | **20,50** | **PARTIALLY VERIFIED** | **Kuat:** cookie `HttpOnly` tunggal, bypass `Bearer` ditolak (`401`), CSRF/`cross-site` ditolak (`403`), `/bootstrap` terkunci token Firebase + Zod `.strict()`, `isRestricted` & `DRAFT` tertutup, `bun audit` 0 kerentanan, `eslint firestore.rules` lulus, `NO_WEB_STORAGE_USAGE`, 0 secret di kode/VITE. **Pengurang:** `SESSION_SECRET` & `ARFF_ADMIN_PASSWORD` `MISSING`; `verifyIdToken` tanpa `checkRevoked=true`; `POST /login` tanpa CSRF check; tanpa CSP; `storage.rules` belum cek `isRestricted` & belum aktif. |
| **B. Data Persistence & Integrity** | **25%** | **55** | **13,75** | **BLOCKED** | **Kuat:** client SDK Tahap 1 & latihan terhubung Firestore + `writeBatch`/`runTransaction` atomik; `audit_logs` & `versions` immutable; `firestore.rules` menutup `INC1-002` & membatasi delta ±1; adaptor `Stage2FirestoreSync` + `server_sessions` lulus uji terisolasi. **Pengurang:** IAM Admin Firestore live **`iam_permission_denied`** (`in-memory-local-adapter`); gagal tulis `503` belum rollback RAM; `flushStage2Writes` belum membungkus `/api/auth`; ketidakkonsistenan `50 MB` vs `10 MB` di `firestore.rules`. |
| **C. Functional Integration** | **20%** | **78** | **15,60** | **PARTIALLY VERIFIED** | **Kuat:** Tahap 1 lengkap; 7 tab Tahap 2 terbuka untuk Google SSO (`backendSessionReady`); latihan darurat mendukung skenario AEP, jadwal, absensi, ekspor CSV. **Pengurang:** `INC2-003` (AAR, temuan, evaluasi, rekomendasi pasca-latihan) belum tersedia; `sopService.createRevision()` menurunkan hitungan `sopPublished` saat revisi draf terbuka; 4 layanan eksternal `BLOCKED`. |
| **D. Reliability & Testing** | **15%** | **86** | **12,90** | **VERIFIED** *(uji lokal)* | **Kuat:** 63/63 tes otomatis lulus segar (`19,97 dtk`), `vite build` lulus, `tsc --noEmit` 0 error, `SIGTERM`/`SIGINT` graceful shutdown aktif, seluruh probe live `curl` terverifikasi. **Pengurang:** belum ada uji integrasi otomatis Firestore live; bundle JS tunggal `2,5 MB` tanpa *code splitting*; belum ada E2E interaktif Google SSO produksi; `"start": "node server.ts"` perlu verifikasi runtime produksi. |
| **E. Operational Readiness** | **15%** | **58** | **8,70** | **NOT READY** *(produksi)* | **Kuat:** transparansi status `BLOCKED` di UI/API, dokumentasi audit & remediasi lengkap, matriks RBAC 0 drift kode. **Pengurang:** tidak ada file `.env` / secret produksi / SMTP; `.env.example` belum lengkap; bukan repositori Git; `storage.rules` belum dideploy manual; 4 komponen eksternal & pengesahan formal RBAC masih `BLOCKED`; `server/config.ts:11` masih `"Tahap 1"`. |
| **TOTAL** | **100%** | — | **71,45 / 100** | **`READY WITH CONDITIONS`** *(uji internal)* / **`NOT READY`** *(produksi publik)* | Memenuhi syarat untuk evaluasi penerimaan internal terbatas, **belum memenuhi syarat** untuk produksi penuh atau pembukaan Tahap 3 tanpa syarat. |

---

## 2. Kriteria Ambang Batas Keputusan

| Rentang Skor | Arti Keputusan |
|---|---|
| `90 – 100` | `READY` — Siap produksi & Tahap 3. |
| `70 – 89` *(posisi saat ini: **71,45**)* | **`READY WITH CONDITIONS`** — Fondasi & perbaikan kode kuat, tetapi wajib menutup prasyarat blocker sebelum produksi penuh / Tahap 3 tanpa syarat. |
| `< 70` | `NOT READY` — Dilarang melanjutkan sebelum remediasi struktural selesai. |

---

## 3. Syarat Wajib Sebelum Go-Live Produksi & Pembukaan Tahap 3

1. **[P0 — Blocker]** Berikan peran `roles/datastore.user` pada `ais-sandbox@ais-asia-northeast1-cbcb7ed92a.iam.gserviceaccount.com` di proyek `gen-lang-client-0975147263` (atau konfigurasikan IAM service account produksi), restart server, dan verifikasi `firestoreConnected: true`.
2. **[P0 — Blocker]** Konfigurasikan `SESSION_SECRET` (≥ 32 byte acak) dan `ARFF_ADMIN_PASSWORD` di secret manager/environment server (perbarui `.env.example`).
3. **[P0 — Blocker]** Aktivasi dan uji manual `/storage.rules` di Firebase Console (tambahkan pemeriksaan `isRestricted` sebelum publikasi bila lampiran terbatas disimpan di Storage).
4. **[P1 — Integritas]** Tambahkan mekanisme rollback state in-memory saat `flushPendingWrites()` gagal dan bungkus rute `/api/auth` untuk memastikan persistensi `server_sessions`.
5. **[P1 — Tata Kelola]** Pengesahan tertulis matriks RBAC (`shared/rbac.ts`, 10 role × 18 izin) oleh Project Owner.
6. **[P1 — Fungsional / Antrean]** Keputusan jadwal penyelesaian `INC2-003` (AAR/evaluasi latihan) dan persetujuan non-self penyelesaian latihan (`INC2-002`).
7. **[P2 — Ops]** Inisialisasi kontrol versi Git untuk riwayat perubahan & rollback; verifikasi skrip `"start"` produksi; tambah header CSP & *code splitting*; putuskan status 4 komponen `BLOCKED`.
