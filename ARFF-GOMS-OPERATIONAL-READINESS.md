# KESIAPAN OPERASIONAL & KEPUTUSAN GERBANG TAHAP 3 — ARFF-GOMS CGK

- **Sistem:** ARFF-GOMS CGK (`CGK/WIII`) — PT Angkasa Pura Indonesia
- **Acuan Audit:** `ARFF-GOMS-POST-STAGE-2-INTEGRATION-AUDIT.md`
- **Tanggal Penilaian:** 22 Desember 2026

---

## 1. Keputusan Gerbang Tahap 3 (*Go/No-Go Gate*)

| Kategori Penilaian | Keputusan | Dasar Objektif |
|---|---|---|
| **1. Fondasi Tahap 1 & RBAC** | **READY WITH CONDITIONS** | 59/59 tes lulus, TypeScript/build/ESLint rules bersih, matriks RBAC 0 drift. **Syarat:** tutup/amankan `/api/auth/bootstrap` (`INC1-001`) dan perketat `firestore.rules:508-512` (`INC1-002`). |
| **2. Integrasi Autentikasi & Sesi** | **NOT READY** | *Split-brain auth* (`firebase` vs `server-cookie`), token sesi diekspos di JSON body (`INC4-001`), `SESSION_SECRET` *ephemeral* (`INC4-002`), tanpa rate limit (`INC4-003`), ketidakkonsistenan `401` (`INC4-006`). |
| **3. Modul Manajemen Latihan Darurat** | **READY WITH CONDITIONS** | Skenario, jadwal, dan absensi dasar berjalan. **Syarat:** kunci integritas agregat kehadiran (`INC2-001`), terapkan workflow persetujuan status `selesai` (`INC2-002`), dan lengkapi entitas pasca-latihan/AAR (`INC2-003`). |
| **4. Modul Tahap 2 (Regulasi & Pustaka)** | **NOT READY** | Data masih di `MemoryStore` (RAM) & terkunci bagi pengguna Google SSO (`INC3-003`); terdapat celah kebocoran `isRestricted` (`INC3-001`), bypass transisi status (`INC3-002`), dan kebocoran chunk `DRAFT` (`INC3-004`). |
| **5. Empat Komponen Eksternal (`BLOCKED`)** | **BLOCKED** | AI Provider, Malware Scanner, OCR Engine, dan Firebase Storage Rules belum diaktifkan/disetujui. |

### **Keputusan Akhir:** **`NOT READY`** untuk memulai implementasi **Tahap 3 — Safety & Risk Management** secara langsung.

Sistem **dapat** masuk ke Tahap 3 setelah menyelesaikan **Gelombang Remediasi P0 & P1** di bawah ini dan memverifikasi ulang pengujian regresi.

---

## 2. Roadmap Remediasi Prioritas (Usulan untuk Persetujuan Project Owner)

> *Catatan:* Tidak satu pun perubahan di bawah ini dieksekusi selama Audit-Only Mode.

### Prioritas P0 — Pemblokir Keamanan & Integrasi (Wajib Sebelum Tahap 3)
1. **Amankan Bootstrap & Secrets (`INC1-001`, `INC4-002`, `INC4-003`):**
   - Setel `ARFF_ADMIN_PASSWORD` dan `SESSION_SECRET` kuat (minimal 32 byte acak) pada environment server; fail-fast di produksi jika kosong.
   - Nonaktifkan/kunci `POST /api/auth/bootstrap` setelah akun admin awal terbentuk.
   - Tambahkan rate limiter + lockout pada `/api/auth/*`.
2. **Satukan Autentikasi & Cookie Murni (`INC0-001`, `INC4-001`, `INC4-004`, `INC4-006`, `INC4-007`):**
   - Tambahkan pertukaran Firebase ID Token (`POST /api/auth/session`) via Firebase Admin SDK → terbitkan cookie `arff_session` `HttpOnly` tunggal terikat ke Firebase `uid`.
   - Hapus pengembalian raw session token pada JSON body browser.
   - Perketat validasi CSRF (`X-Requested-With === 'ARFF-GOMS-Web'`).
   - Satukan penanganan `401` pada `client.ts` dan `knowledgeClient.ts`, bersihkan cookie pada `/logout`, dan hentikan logging `auth.login` pada `refreshUser()`.
3. **Tutup Celah Otorisasi Tahap 2 & Latihan Darurat (`INC1-002`, `INC2-001`, `INC2-002`, `INC3-001`, `INC3-002`, `INC3-004`):**
   - Terapkan filter `isRestricted` pada `GET /api/regulatory/analyses` & `/:analysisId` serta job monitor.
   - Hapus efek samping perubahan status `SUPERSEDED`/`REVOKED` tanpa izin & `ALLOWED_TRANSITIONS` pada `POST /api/regulatory/:id/relationships`.
   - Perbaiki filter `?status=DRAFT` agar tidak pernah mengembalikan chunk yang belum terbit (`publishedToKb == false`).
   - Kunci mutasi langsung `totalPresent`/`totalExcused`/`totalAbsent` di `firestore.rules` (gunakan transaksi/agregasi terotorisasi).
   - Terapkan state machine + workflow persetujuan berwenang pada status latihan (`selesai`) dan syarat `deletion_requested` di `firestore.rules:508-512`.
4. **Perkeras & Aktifkan Firebase Storage Rules + Validasi Upload (`INC5-001`, `INC5-002`, `INC5-006`):**
   - Perbarui `/storage.rules` dengan pemeriksaan allowlist, `accountStatus`, RBAC, `airportScope`, dan `isRestricted`.
   - Selaraskan batas ukuran (`10 MB`) dan struktur `storagePath` serta tambahkan validasi *magic bytes* sebelum simpan permanen.

### Prioritas P1 — Persistensi & Kelengkapan Operasional
5. **Migrasi Tahap 2 & Sesi dari `MemoryStore` ke Cloud Firestore (`INC3-003`, `INC4-002`).**
6. **Lengkapi Entitas Pasca-Latihan Darurat (`INC2-003`) & Atomisitas Audit (`INC2-004`, `INC2-005`, `INC5-005`):** dokumen latihan, log pelaksanaan, AAR, temuan, evaluasi, rekomendasi, audit ekspor CSV, dan audit cabang `OCR_REQUIRED`.
7. **Hardening SOP & Perbandingan (`INC3-005..010`):** periksa pembuat revisi aktif pada *self-approval*, *self-review block*, jaga v1.0 tetap terbit saat revisi baru dibuat, validasi `sourceType`, dan perluas deteksi *prompt injection* ke input `question`.

### Prioritas P2 — Keandalan Produksi & Optimasi
8. **Header & Operasional Server (`INC6-002`, `INC6-003`, `INC6-005`):** tambahkan HSTS/CSP kompatibel, *graceful shutdown* (`SIGTERM`/`SIGINT`), verifikasi skrip `"start"` produksi, dan jalankan `npm audit`/SBOM.
9. **Optimasi Frontend & Kebersihan Repositori (`INC0-004`, `INC0-008`, `INC6-001`, `INC6-004`):** *code splitting* (`2.53 MB` JS), kompresi gambar hero (`789 KB`), pembersihan draft file duplikat, dan pembaruan label `"Tahap 1"` pada `metadata.json`/`server/config.ts`.

---

## 3. Rencana Kesiapan & Aktivasi 4 Komponen `BLOCKED`

| Komponen | Pemilik Keputusan | Prasyarat Aktivasi | Pengujian Verifikasi Pasca-Aktivasi |
|---|---|---|---|
| **1. Firebase Storage Rules** | Project Owner & Firebase Admin | Hardening aturan lokal selesai → publikasi manual di Firebase Console (`Storage → Rules` bucket `gen-lang-client-0975147263.firebasestorage.app`) | Uji non-login, email terverifikasi non-allowlist, read-only `create`, `update`/`delete` file historis, > batas ukuran/MIME terlarang (semua ditolak), dan pengguna CGK berwenang (berhasil) |
| **2. Malware Scanner** | Tim Keamanan Informasi / Infra | Pilihan mesin antivirus (ClamAV container / Cloud Scanner) & integrasi ke Express + Storage | Uji unggah file **EICAR** di kedua jalur → status `INFECTED`, dikarantina, tidak masuk KB, tercatat di audit trail |
| **3. OCR Engine** | Project Owner & Divisi ARFF | Pilihan engine (Tesseract on-prem / layanan OCR cloud enterprise) + persetujuan residensi data | Uji PDF pindai Bahasa Indonesia resolusi baik (`extractionQualityScore` terukur) dan buram (`LOW_QUALITY`), tercatat di audit trail |
| **4. AI Provider (LLM)** | Project Owner, Legal & InfoSec | Persetujuan tertulis residensi data, kontrak enterprise, batas anggaran bulanan, API key server-only (tanpa `VITE_*`) | Benchmark `AI-001`..`AI-010`, verifikasi penolakan sitasi palsu, tidak ada kebocoran key di bundle klien, fallback `PROVIDER_ERROR` aman |

---

## 4. *Project Owner Approval Gate*

Mohon keputusan tertulis Project Owner untuk langkah berikutnya:

- [ ] **Persetujuan 1 — Gelombang Remediasi P0 & P1:** Izinkan perbaikan kode dan rules sesuai Bagian 2 (tanpa mengubah matriks RBAC Tahap 1).
- [ ] **Persetujuan 2 — Pengesahan Resmi Matriks RBAC Tahap 1 & Izin Latihan Darurat (`exercises.*`).**
- [ ] **Persetujuan 3 — Aktivasi Manual `storage.rules` (setelah diperkeras) di Firebase Console.**
- [ ] **Persetujuan 4 — Keputusan Penyedia untuk Malware Scanner, OCR Engine, dan AI Provider** (serta SMTP untuk reset password).
- [ ] **Persetujuan 5 — Verifikasi Ulang & Pembukaan Gerbang Tahap 3 (*Safety & Risk Management*).**
