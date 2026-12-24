# LAPORAN REVIEW INDEPENDEN GATE 1–4 — ARFF-GOMS CGK
## Verifikasi Teknis Silang terhadap Source Code Aktual & Dokumentasi Resmi Cloud/Firebase

- **Sistem:** ARFF Governance & Operational Management System (`ARFF-GOMS CGK`)
- **Organisasi:** PT Angkasa Pura Indonesia — Divisi ARFF / PKP-PK (`CGK/WIII`)
- **Proyek Firebase:** `gen-lang-client-0975147263`
- **Database Firestore:** `ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3` *(named database)*
- **Tanggal Review Independen:** 23 Desember 2026
- **Mode Pemeriksaan:** **100% *READ-ONLY*** (0 perubahan kode, RBAC, Firestore Rules, Storage Rules, IAM, secret, database, billing, layanan eksternal, maupun deployment)
- **Dokumen yang Diperiksa (5 Dokumen):**
  1. `ARFF-GOMS-FIRESTORE-LIVE-ACTIVATION-REPORT.md`
  2. `ARFF-GOMS-RUNTIME-SECRET-CONFIGURATION-REPORT.md`
  3. `ARFF-GOMS-RBAC-FORMAL-APPROVAL-PACKAGE.md`
  4. `ARFF-GOMS-EXTERNAL-COMPONENT-ACTIVATION-PLAN.md`
  5. `ARFF-GOMS-GATE-1-4-REVIEW-REMEDIATION-LOG.md`
- **Status Gate 5 & Tahap 3 (*Safety & Risk Management*):** **BELUM DIMULAI**

---

## 1. Executive Summary

Pemeriksaan independen telah memverifikasi **seluruh 15 Finding ID**, seluruh referensi file/nomor baris terhadap source code aktual, konsistensi lintas kelima dokumen, kelayakan *acceptance criteria*, serta dukungan teknis aktual dari **Google Cloud IAM** dan **Firebase Storage Security Rules** melalui dokumentasi resmi.

### Hasil Ringkas
- **Kepatuhan Status & Change Control:** **LULUS** — Seluruh 15 temuan tetap berstatus **`OPEN` / `BLOCKED`** (tidak ada satu pun temuan yang ditutup menjadi `CLOSED` tanpa bukti implementasi & pengujian aktual). Matriks RBAC (`shared/rbac.ts`), rules, IAM, secret, database, dan deployment tetap utuh.
- **Akurasi Referensi File & Nomor Baris:** **Tinggi (100% referensi inti cocok)** dengan source code aktual; ditemukan catatan penyempurnaan ruang lingkup pada beberapa bagian.
- **Temuan Kritis Baru dari Review Independen:** Ditemukan **6 temuan tambahan (`IND-01` s.d. `IND-06`)**, termasuk **1 temuan `CRITICAL`** (*named database* **tidak didukung** oleh `firestore.get()` pada Firebase Storage Rules) dan **2 temuan `HIGH`** (jalur *auto-provisioning* kedua `BOOTSTRAPPED_ADMIN_EMAIL` di luar `/bootstrap`, serta flag HTTP `allowQuarantineBypassForVerifiedText` yang mem-bypass karantina malware!).

### **KEPUTUSAN FINAL GATE REVIEW: `APPROVED WITH CONDITIONS`**
Kelima dokumen **memenuhi syarat sebagai baseline rancangan yang jujur dan dapat ditelusuri**, **TETAPI belum boleh langsung dieksekusi ke tahap implementasi** sebelum **6 temuan baru (`IND-01` s.d. `IND-06`)** diperbarui ke dalam desain Gate 1, Gate 2, dan Gate 4 serta disetujui Project Owner. *(Tidak disetujui untuk langsung melompat ke Gate 5 maupun Tahap 3.)*

---

## 2. Review per Gate

| Gate | Kekuatan Utama | Gap / Catatan Kritis dari Review Independen | Penilaian |
|---|---|---|---|
| **Gate 1 — Firestore** | Koreksi jujur atas `roles/datastore.user`, pemisahan proyek produksi, prioritas *write-before-commit*, uji `ATOM-01..06` dan `FS-LIVE-01..08` solid. | `IND-05` (*exact permissions* `roles/datastore.user` & catatan uji IAM Condition terhadap panggilan SDK); `IND-06a` (pemisahan jalur Client SDK Tahap 1/Latihan vs. Admin SDK Tahap 2 perlu diperjelas). | **APPROVED WITH CONDITIONS** |
| **Gate 2 — Runtime Secret** | Inventaris `BOOTSTRAPPED_ADMIN_EMAIL` akurat (3 file), rekomendasi fail-fast `SESSION_SECRET`, desain sentinel `system_bootstrap/CGK`, `BREAK_GLASS_ENABLED=false` tepat. | **`IND-02` (HIGH):** `loginWithFirebaseIdToken()` (`authService.ts:658-682`) & `firestore.rules:421` juga melakukan *auto-provisioning* admin pemilik sehingga dapat menembus penguncian `/bootstrap`! **`IND-03` (MEDIUM):** `32` karakter hex hanya **128-bit**, bukan 256-bit entropi. | **APPROVED WITH CONDITIONS** |
| **Gate 3 — RBAC** | Matriks 10×18 akurat 100%, `isDraftGovernance: true` utuh, lembar tanda tangan kosong, temuan *self-approval* penghapusan dokumen & `INC2-002` + *dual control* sangat tepat. | Tidak ada celah baru yang terlewat di analisis dokumen; konsisten penuh dengan `shared/rbac.ts`, `documentService.ts:562-591`, `exerciseService.ts:444-455`, dan `firestore.rules:496-519,598-609`. | **APPROVED** *(siap menunggu tanda tangan & penutupan `G3-REV-01..03` di gate implementasi)* |
| **Gate 4 — External Components** | Seluruh 4 komponen jujur tetap `BLOCKED`, matriks `STR-01..15` lengkap, ambang OCR terukur, *budget/quota* AI & uji EICAR terdefinisi jelas. | **`IND-01` (CRITICAL):** `firestore.get()` pada Firebase Storage Rules **tidak mendukung named database** (hanya `(default)`)! **`IND-04` (HIGH):** endpoint HTTP `knowledgeRoutes.ts:63-66` mengekspos flag `allowQuarantineBypassForVerifiedText`! `IND-06b` (metodologi CER/WER OCR) & `IND-06c` (Cloud Billing budget lag vs. app-side hard cap). | **NOT APPROVED *(khusus desain `storage.rules` cross-service)*** → **Perlu Revisi Desain Sebelum Implementasi** |

---

## 3. Verifikasi Detail Seluruh 15 Finding ID

| Finding ID | Akurasi Klaim & Bukti Source Code | Kelayakan Acceptance Criteria | Status Kejujuran | Hasil Review |
|---|---|---|---|---|
| **G1-REV-01** | **Cocok & terverifikasi resmi:** GCP docs mengonfirmasi `roles/datastore.user` berlaku lintas-DB di level proyek, memuat `datastore.entities.*` + `datastore.databases.get/getMetadata/list`, `datastore.schemas.list`, `datastore.namespaces.*`, `datastore.statistics.*`, `appengine.applications.get`, `resourcemanager.projects.get/list`. **IAM Conditions `resource.name == "projects/PROJECT_ID/databases/DATABASE_ID"` didukung GCP** pada API/data-plane (Console UI memiliki keterbatasan tampilan). Per-koleksi IAM tidak didukung. | Layak, **perlu penyesuaian minor** daftar izin exact Custom Role & uji kondisi IAM di Simulator/SDK (`IND-05`). | Valid (`OPEN`) | **PASS WITH NOTE** |
| **G1-REV-02** | **Cocok:** `server/app.ts:87-129`, `stage2FirestoreSync.ts:203-209,424-434`, `server.ts:16-30` benar mengonfirmasi *mutate RAM dulu → flush belakangan* & fallback diam-diam ke `in-memory-local-adapter`. | Layak & dapat diuji. | Valid (`OPEN`) | **PASS** |
| **G1-REV-03** | **Cocok:** `ATOM-01..06` dan `FS-LIVE-01..08` melengkapi `DB-001..010` yang hanya memakai `FakeFirestoreDb`. | Layak & terukur. | Valid (`OPEN`) | **PASS** |
| **G2-REV-01** | **Cocok tepat:** `server/firebase/admin.ts:17`, `src/firebase/config.ts:84`, `firestore.rules:28-30` seluruhnya memuat literal `'riowijayanto1992@gmail.com'`. | Kurang mencakup jalur kedua `authService.ts:658` & `firestore.rules:421` (lihat **`IND-02`**). | Valid (`OPEN`) | **PASS WITH NOTE** |
| **G2-REV-02** | **Cocok:** `server/security/tokens.ts:5-14` saat ini warning + `crypto.randomBytes(32).toString('hex')` (bukan fail-fast). | **Presisi kriptografi perlu diperbaiki** (`>= 43` char base64url atau `>= 64` char hex untuk 256-bit — lihat **`IND-03`**). | Valid (`OPEN`) | **PASS WITH NOTE** |
| **G2-REV-03** | **Cocok:** `authService.ts:219-339` memeriksa `isBootstrapRequired()` sebelum `await verifyIdToken()` (line `229`) & `await hashPassword()` (line `291`) dan menulis di `line 315`. | **Perlu diperluas** agar mencakup `loginWithFirebaseIdToken()` (`line 658`) & `firestore.rules:421` (`IND-02`). | Valid (`OPEN`) | **PASS WITH NOTE** |
| **G2-REV-04** | **Cocok:** `authRoutes.ts:137-157` tidak punya flag `BREAK_GLASS_ENABLED` dan tidak memanggil `isSafeCookieMutation(req)`. `smtpDeliveryEnabled: false` hardcoded di `memoryStore.ts:75`, `dataService.ts:527,1433`. | Layak & dapat diuji (`403 BREAK_GLASS_DISABLED` & `403 CSRF_REJECTED`). | Valid (`OPEN`) | **PASS** |
| **G3-REV-01** | **Cocok tepat:** `documentService.ts:562-591` dan `firestore.rules:496-519` sama-sama **tidak** memeriksa `deletionRequestedBy != actor.uid / request.auth.uid`. | Layak & dapat diuji langsung (negatif self-approval → `403` / Firestore denied). | Valid (`OPEN`) | **PASS** |
| **G3-REV-02** | **Cocok tepat:** `exerciseService.ts:444-455` dan `firestore.rules:598-609` mengizinkan transisi `berlangsung → selesai` tanpa persetujuan *non-self*. | Layak & terukur. | Valid (`OPEN`) | **PASS** |
| **G3-REV-03** | **Cocok tepat:** `shared/rbac.ts:29-54` memberikan 18/18 izin pada `system_administrator`; kolom tanda tangan & pemilik kewenangan terverifikasi kosong. | Layak & realistis. | Valid (`OPEN`) | **PASS** |
| **G4-REV-01** | **Sebagian cocok — celah arsitektur besar ditemukan!** Benar `storage.rules:54-58` belum memeriksa `isRestricted`. **NAMUN**, `storage.rules:28-30` menargetkan *named database* `ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3`, padahal **Firebase Storage Rules `firestore.get()` hanya mendukung database `(default)`!** (Lihat **`IND-01`**.) | **Tidak layak dieksekusi dengan `firestore.get()` ke named DB** — wajib direvisi ke arsitektur proxy backend default-deny! | Valid (`BLOCKED`) | **REQUIRES DESIGN REVISION** |
| **G4-REV-02** | **Cocok sebagai daftar uji target**, tetapi prasyarat `STR-01..07` di Rules Playground tidak akan berjalan terhadap named DB sampai `IND-01` diselesaikan (uji harus dilakukan pada backend endpoint proxy ATAU `(default)` mirror). | Perlu penyesuaian target uji setelah keputusan arsitektur `IND-01`. | Valid (`BLOCKED`) | **PASS WITH NOTE** |
| **G4-REV-03** | **Ambang baik**, namun belum merinci metodologi pengukuran (normalisasi teks, formula Levenshtein, komposisi dokumen, & verifikasi manual angka kritis — lihat `IND-06b`). | Perlu dilengkapi metodologi uji terstandar. | Valid (`BLOCKED`) | **PASS WITH NOTE** |
| **G4-REV-04** | **Rancangan kontrol bagus**, namun Cloud Billing Budget Alerts **bukan hard cap real-time** karena ada jeda pelaporan billing — *hard cap* wajib ditegakkan di *app-side ledger* Firestore (lihat `IND-06c`). | Perlu penegasan pemisahan app-side cap vs billing alert. | Valid (`BLOCKED`) | **PASS WITH NOTE** |
| **G4-REV-05** | **Ditemukan bypass di kode aktual!** `knowledgeService.ts:248` & **`knowledgeRoutes.ts:63-66`** mengekspos `allowQuarantineBypassForVerifiedText` ke HTTP bagi pemegang `documents.delete` (lihat **`IND-04`**)! | Wajib ditambah kriteria: *flag bypass nonaktif di produksi*. | Valid (`BLOCKED`) | **PASS WITH NOTE** |

---

## 4. Temuan Tambahan Baru dari Review Independen (`IND-01` s.d. `IND-06`)

| ID | Severity | Bukti Teknis Aktual | Dampak / Risiko | Rekomendasi Perbaikan Desain |
|---|---|---|---|---|
| **IND-01** | **CRITICAL** | Dokumentasi resmi Firebase (`firebase.google.com`): *"Cloud Storage Security Rules cross-service `firestore.get()` / `firestore.exists()` **hanya mendukung database `(default)`** dan dibatasi maks. **2** pembacaan dokumen unik per evaluasi."* Dibandingkan dengan `storage.rules:28-30` yang merujuk `/databases/ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3/documents/...`. | Draf `storage.rules` **tidak dapat bekerja** pada proyek *named database* saat dipublikasikan, serta pengecekan `/users/{uid}` + dokumen induk `isRestricted` menghabiskan kuota 2/2 read (tanpa ruang fleksibilitas). | **Ubah desain Gate 4:** Tetapkan **`allow read, write: if false;`** pada Storage untuk akses klien langsung; salurkan seluruh unggah/unduh file melalui **endpoint backend Express terautentikasi** (Admin SDK memeriksa RBAC, `isRestricted`, `airportScope`, karantina malware, dan mencatat `audit_logs`). Hindari mirroring ACL ke `(default)` DB kecuali mutlak diperlukan. |
| **IND-02** | **HIGH** | `server/services/authService.ts:658-682` (`loginWithFirebaseIdToken()` auto-provisions `system_administrator` bila `!user && normalizedEmail === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()`); `firestore.rules:421` (`isBootstrappedAdmin()` permanen dapat `create` doc `system_administrator`). | Walaupun `/api/auth/bootstrap` dikunci dengan `system_bootstrap/CGK` (`G2-REV-03`), **dua jalur lain masih terbuka** dan dapat menciptakan ulang akun `system_administrator` setelah bootstrap selesai atau bila akun lama dihapus/diganti. | Perluas desain `G2-REV-03`: periksa status kunci `system_bootstrap/CGK` juga di `loginWithFirebaseIdToken()` **dan** pada `firestore.rules:421` (hanya izinkan create owner saat dokumen sentinel bootstrap belum ada / belum terkunci). |
| **IND-03** | **MEDIUM** | `ARFF-GOMS-RUNTIME-SECRET-CONFIGURATION-REPORT.md` Bagian 2.2 menyebut *"panjang efektif kurang dari 32 karakter (target: ≥ 32 byte acak kriptografis / 256-bit entropi)"*. Bandingkan `server/security/tokens.ts:6` (`>= 16`). | Kesalahpahaman spesifikasi: string **32 karakter heksadesimal** hanya memiliki **16 byte = 128-bit entropi**, **bukan** 256-bit. | Pertegas kriteria validasi `SESSION_SECRET`: minimum **≥ 43 karakter base64/base64url** (hasil 32 byte acak) **atau ≥ 64 karakter hex** (hasil 32 byte acak), serta larang nilai karakter berulang/entropi rendah. |
| **IND-04** | **HIGH** | `server/routes/knowledgeRoutes.ts:63-66` & `server/services/knowledgeService.ts:248,300` & `src/api/knowledgeClient.ts:232,238`: endpoint HTTP menerima `allowQuarantineBypassForVerifiedText: true` untuk pemegang `documents.delete` (`system_administrator`, `department_head`). | Memungkinkan bypass gerbang karantina malware (`malwareScanningEnabled: false`) melalui API HTTP biasa dengan label `SKIPPED_TEST_TEXT`, bertentangan dengan prinsip ***fail-closed*** Gate 4 (`G4-REV-05`). | Nonaktifkan total parameter `allowQuarantineBypassForVerifiedText` pada `NODE_ENV=production` (hanya diizinkan di unit test terisolasi / via *break-glass* berpersetujuan tertulis & *mandatory audit log*). |
| **IND-05** | **MEDIUM** | Dokumentasi resmi GCP (`roles/datastore.user`): memuat `datastore.entities.*`, `datastore.databases.get`, `datastore.databases.getMetadata`, `datastore.databases.list`, `datastore.schemas.list`, `datastore.namespaces.*`, `datastore.statistics.*`, `appengine.applications.get`, `resourcemanager.projects.get/list`. | Custom Role yang hanya mencantumkan 6 izin entitas tanpa uji SDK nyata berisiko memicu `PERMISSION_DENIED` pada transaksi/metadata call (`allocateIds`, `getMetadata`), dan kondisi `resource.name == ...` perlu diuji di IAM Simulator + `firebase-admin`. | Perbarui tabel izin Custom Role Gate 1 sesuai daftar resmi GCP & jadikan uji `FS-LIVE-01..08` memakai Custom Role + IAM Condition sebagai syarat wajib sebelum menyimpulkan peran minimum final. |
| **IND-06** | **LOW** | Audit silang dokumentasi Gate 1 & Gate 4. | (a) Gate 1 belum menegaskan perbedaan arsitektur: Tahap 1 & Latihan memakai **Client Firebase SDK**, Tahap 2 memakai **Admin SDK**; (b) Gate 4 OCR belum merinci normalisasi teks, formula Levenshtein, komposisi sampel & *blind review* angka kritis; (c) Gate 4 AI belum menegaskan **Cloud Billing Budget Alert tidak real-time** sehingga *hard cap* wajib memakai *ledger* token/biaya atomik di sisi aplikasi. | Tambahkan tiga klarifikasi teknis singkat tersebut pada revisi dokumen Gate 1 & Gate 4 berikutnya. |

---

## 5. Konsistensi Lintas Lima Dokumen

- **Identitas Proyek & DB:** Konsisten (`gen-lang-client-0975147263` / `ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3`).
- **Jumlah Role/Permission:** Konsisten (**10 role × 18 izin**, `isDraftGovernance: true`).
- **Status 4 Komponen Eksternal:** Konsisten (seluruhnya **`BLOCKED`**).
- **Status Gate 5 & Tahap 3:** Konsisten (**BELUM DIMULAI**).
- **Cek Verifikasi Referensi Baris:** Seluruh nomor baris utama yang dikutip (`admin.ts:17`, `config.ts:84`, `tokens.ts:5-14`, `authService.ts:219-339`, `authRoutes.ts:137-157`, `documentService.ts:562-591`, `exerciseService.ts:444-455`, `firestore.rules:28-30,69-79,487-519,598-609,677`, `storage.rules:54-58`, `knowledgeService.ts:158-160,248-327`, `server.ts:10,16-30,32,56`, `package.json:17`) **terverifikasi akurat**.
- **Satu inkonsistensi faktual antar-klaim:** Gate 4 mengklaim *"setiap unggahan dikarantina otomatis"* padahal kode memiliki flag HTTP `allowQuarantineBypassForVerifiedText` (`IND-04`), dan Gate 4 masih mengasumsikan `storage.rules` dapat memanggil `firestore.get()` ke named DB (`IND-01`).

---

## 6. Risiko Residual & Dependensi Antar-Gate

1. **Dependensi Kritis Gate 1 → Gate 2 → Gate 3:**
   - Penguncian bootstrap anti-race (`system_bootstrap/CGK` di Gate 2 / `IND-02`) dan `server_sessions` **memerlukan** koneksi Firestore live *write-before-commit* (Gate 1) agar berlaku lintas replika & tahan restart.
   - `INC2-002` & `G3-REV-01` (Gate 3) harus disinkronkan di **dua tempat** (backend Express + `firestore.rules`) untuk menghindari *bypass* jalur Client SDK.
2. **Dependensi Kritis Gate 4 → Gate 1:**
   - Jika solusi `IND-01` adalah proxy backend untuk file Storage, maka backend Express juga memerlukan hak IAM Storage minimal khusus (mis. `roles/storage.objectCreator` + `roles/storage.objectViewer` dengan kondisi bucket khusus pada proyek produksi terpisah — **jangan** gunakan `roles/storage.admin`).
3. **Risiko Residual Organisasi:**
   - Workspace masih belum berupa repositori Git (tidak ada jejak commit/branch protection/rollback versi kode).
   - `INC2-003` (evaluasi pasca-latihan/AAR) tetap terbuka sebagai utang fungsional terpisah.
   - Pengesahan tertulis `isDraftGovernance` dan tanda tangan pejabat berwenang belum tersedia.

---

## 7. Rekomendasi Akhir Gate Review

**Keputusan: `APPROVED WITH CONDITIONS`**

1. **Setujui** lima dokumen Gate 1–4 sebagai catatan audit dan desain yang jujur, **namun tahan** izin implementasi kode maupun perubahan infrastruktur sampai **6 temuan baru (`IND-01` s.d. `IND-06`)** dimasukkan sebagai adendum/revisi pada dokumen Gate 1, Gate 2, dan Gate 4:
   - Prioritas 1: Putuskan arsitektur file Storage untuk *named database* (**`IND-01`** — sangat direkomendasikan proxy backend + `allow read, write: if false;` di Storage Rules).
   - Prioritas 2: Tutup jalur *auto-provisioning* kedua `BOOTSTRAPPED_ADMIN_EMAIL` (**`IND-02`**) dan matikan flag bypass karantina malware HTTP di produksi (**`IND-04`**).
   - Prioritas 3: Koreksi syarat entropi `SESSION_SECRET` (`>= 43` base64url / `>= 64` hex — **`IND-03`**), daftar izin Custom Role + catatan uji kondisi IAM (**`IND-05`**), serta detail metodologi OCR & *app-side AI budget ledger* (**`IND-06`**).
2. **Tetap Jaga:** Gate 5 (`ARFF-GOMS-INTERNAL-OPERATIONAL-VALIDATION-REPORT.md`) dan **Tahap 3 (*Safety & Risk Management*)** **BELUM DIMULAI**.
3. **Kepatuhan:** Tidak ada satu pun temuan yang diubah ke `CLOSED`; tidak ada perubahan kode, RBAC, rules, IAM, secret, database, billing, layanan eksternal, maupun deployment selama review independen ini.
