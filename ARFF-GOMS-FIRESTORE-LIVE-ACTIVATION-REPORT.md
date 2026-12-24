# LAPORAN & RANCANGAN AKTIVASI FIRESTORE LIVE — ARFF-GOMS CGK
## Gate 1 (Revisi Review): Verifikasi Identitas, Evaluasi Ulang Least Privilege IAM & Desain Write-Before-Commit

- **Organisasi:** PT Angkasa Pura Indonesia — Divisi ARFF / PKP-PK
- **Bandar Udara:** Bandar Udara Internasional Soekarno-Hatta (`CGK/WIII`)
- **Sistem:** ARFF Governance & Operational Management System (`ARFF-GOMS CGK`)
- **Tanggal Revisi Review:** 23 Desember 2026 *(Pembaruan pasca-Review Independen: `IND-05`, `IND-06a`)*
- **Status Dokumen:** **REVISI RANCANGAN (`APPROVED WITH CONDITIONS` untuk penyempurnaan dokumen saja — BELUM DIIMPLEMENTASIKAN)**
- **Keputusan Project Owner atas IAM Preview:** **DITUNDA** hingga verifikasi identitas, kebutuhan, dan *least privilege* selesai.
- **Keputusan Project Owner atas Proyek Produksi:** Google Cloud Project terpisah **DISETUJUI SEBAGAI DESAIN TARGET** (verifikasi arsitektur sebelum implementasi).
- **Keputusan Project Owner atas `roles/firebaseauth.viewer` / `checkRevoked=true`:** **DITUNDA** hingga kajian teknis selesai.
- **Status Tahap 3 (*Safety & Risk Management*):** **BELUM DIMULAI**

> **Batas Kewenangan:** Dokumen ini murni berisi hasil verifikasi *read-only* dan penyempurnaan rancangan arsitektur. **Tidak ada** perubahan kode sumber, IAM, secret, `firestore.rules`, database, maupun deployment.

---

## 1. Verifikasi Identitas Proyek & Service Account

| Parameter | Lingkungan Preview / Uji Saat Ini | Desain Target Produksi (Terpisah) |
|---|---|---|
| **Google Cloud / Firebase Project ID** | `gen-lang-client-0975147263` *(milik Project Owner)* | **Proyek GCP/Firebase terpisah** *(ID belum ditentukan / menunggu penyediaan)* |
| **Firestore Database ID** | `ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3` *(named database)* | Named database produksi khusus *(bukan `(default)`)* |
| **Storage Bucket** | `gen-lang-client-0975147263.firebasestorage.app` | Bucket produksi khusus pada proyek terpisah |
| **Service Account Runtime** | `ais-sandbox@ais-asia-northeast1-cbcb7ed92a.iam.gserviceaccount.com` *(terverifikasi dari metadata container preview)* | **Dedicated Cloud Run Service Account** (pola: `arff-goms-prod-run@<PROD_PROJECT>.iam.gserviceaccount.com`) — **bukan** service account preview |
| **Mekanisme Kredensial** | *Application Default Credentials* (ADC) — **tanpa** file JSON key | ADC terpasang pada Cloud Run service — **tanpa** file JSON key |
| **Koneksi Live Saat Ini** | `connected: false`, `reason: "iam_permission_denied"` (`in-memory-local-adapter`) | Belum disediakan |

### 1.1 Pemisahan Jalur SDK Aktual (Klarifikasi Arsitektur Transisi — `IND-06a`)
| Domain Modul | SDK yang Digunakan Aktual | Jalur Otorisasi & Persistensi |
|---|---|---|
| **Tahap 1** *(Pengguna, Dokumen, Audit)* & **Manajemen Latihan Darurat** *(Skenario AEP, Jadwal, Kehadiran)* | **Client Firebase SDK** (`src/firebase/dataService.ts`) | Mengakses Cloud Firestore langsung dari browser; dijaga penuh oleh **`firestore.rules`**. |
| **Tahap 2** *(Regulasi, SOP, Pemrosesan, Knowledge, Perbandingan, Asisten)* & **`server_sessions`** | **Firebase Admin SDK** (`server/store/stage2FirestoreSync.ts`) | Mengakses Cloud Firestore dari server Express; *bypass* `firestore.rules`; dijaga penuh oleh middleware backend (cookie `HttpOnly`, CSRF, RBAC, `airportScope`, `isRestricted`). |
| **File Biner Lampiran Storage** *(Target Revisi `IND-01`)* | **Firebase Admin SDK via Proxy Backend Express** *(rencana target)* | Akses klien langsung ke Storage ditutup (`allow read, write: if false;`). Memerlukan hak IAM Storage terpisah minimal (lihat Bagian 2.3). |

### Peringatan Cakupan Identitas (Preview vs. Produksi)
1. Service account `ais-sandbox@ais-asia-northeast1-cbcb7ed92a.iam.gserviceaccount.com` **digunakan bersama** oleh seluruh aplikasi preview AI Studio milik pemilik proyek; hak akses yang diberikan akan tersedia bagi aplikasi preview/remix lain milik akun yang sama.
2. Hak akses level proyek mencakup **seluruh database Firestore** dalam proyek tersebut (termasuk `(default)` maupun database bernama lain yang ada atau dibuat kemudian).
3. Grant preview **tidak otomatis** berlaku pada aplikasi Cloud Run produksi. Identitas runtime produksi wajib diverifikasi dan dikelola terpisah.
4. Dilarang membuat, mengunduh, atau menyimpan file *service account private key* JSON di repositori maupun variabel frontend.

---

## 2. Evaluasi Ulang Klaim *Least Privilege* untuk `roles/datastore.user`

### 2.1 Koreksi Klaim Awal (`G1-REV-01`)
Klaim pada versi awal Gate 1 bahwa `roles/datastore.user` adalah *"TEPAT & MINIMUM"* **dikoreksi**:

- `roles/datastore.user` adalah **peran bawaan (*predefined role*) terkecil** yang mendukung operasi baca/tulis Firestore, **bukan *true least privilege*** secara teknis.
- **Alasan 1 — Cakupan Lintas-Database:** Pada level proyek, `roles/datastore.user` memberikan izin akses ke **seluruh database Firestore di dalam proyek `gen-lang-client-0975147263`**, bukan hanya ke `ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3`.
- **Alasan 2 — Kelebihan Izin Entitas & Metadata:** `roles/datastore.user` mengizinkan `datastore.entities.delete` di **semua** koleksi (padahal kode ARFF-GOMS melarang penghapusan `audit_logs`, `regulatory_versions`, `sop_versions`, dll.) serta izin di luar kebutuhan runtime inti aplikasi (seperti manajemen transaksi/operasi luas tertentu pada entity & namespace).
- **Alasan 3 — Admin SDK Melewati `firestore.rules`:** Setiap celah otorisasi di backend Express akan berdampak langsung ke database karena IAM tidak memeriksa RBAC atau atribut `isRestricted`.

### 2.2 Pemetaan Operasi Firestore Aktual oleh Backend (`Stage2FirestoreSync`)

Berdasarkan `server/store/stage2FirestoreSync.ts` dan `server/firebase/admin.ts`:

| Operasi SDK Aktual | Koleksi yang Diakses | Izin IAM yang Dibutuhkan |
|---|---|---|
| Probe startup `.doc('CGK').get()` | `system_config` | `datastore.entities.get` |
| Hidrasi startup `.get()` | 15 koleksi/subkoleksi Tahap 2 + `server_sessions` | `datastore.entities.get`, `datastore.entities.list` |
| Baca profil SSO saat login | `users` | `datastore.entities.get` |
| Penulisan dokumen & audit `.doc(id).set(...)` | 15 koleksi/subkoleksi Tahap 2, `server_sessions`, `audit_logs` *(append-only)* | `datastore.entities.create`, `datastore.entities.update` |
| Penghapusan dokumen `.doc(id).delete()` | `knowledge_chunks` *(pembaruan indeks)* dan `server_sessions` *(logout/kedaluwarsa)* | `datastore.entities.delete` |
| Transaksi atomik *(target write-before-commit)* | Pasangan koleksi domain + `audit_logs` | `datastore.entities.allocateIds` *(bila diperlukan)* + `get/create/update` |

### 2.3 Evaluasi Pembatasan Akses & Custom Role yang Benar-Benar Didukung GCP (`IND-05`)

**Daftar Izin Resmi yang Dibundel dalam `roles/datastore.user` (Referensi Google Cloud):**
- Proyek/App Engine: `appengine.applications.get`, `resourcemanager.projects.get`, `resourcemanager.projects.list`.
- Database/Metadata: `datastore.databases.get`, `datastore.databases.getMetadata`, `datastore.databases.list`, `datastore.schemas.list`, `datastore.namespaces.get`, `datastore.namespaces.list`, `datastore.statistics.get`, `datastore.statistics.list`.
- Entitas (wildcard): `datastore.entities.*` (seluruh baca, tulis, buat, ubah, hapus, query, allocateIds pada semua koleksi).

| Opsi Pembatasan | Didukung GCP/Firestore? | Tingkat Isolasi | Evaluasi & Keterbatasan Faktual |
|---|---|---|---|
| **1. Proyek GCP/Firebase Terpisah untuk Produksi** | **YA (Didukung penuh)** | **Tertinggi** *(batas *blast radius* keras)* | Memisahkan database produksi dari aplikasi preview lain. Sudah disetujui Project Owner sebagai **desain target**. |
| **2. IAM Condition Tingkat Database** | **YA (Terverifikasi di dokumentasi resmi Google Cloud)** | **Tinggi (per database)** | Format resmi ekspresi: `resource.name == "projects/<PROJECT_ID>/databases/<DATABASE_ID>"` (ditegakkan pada API/REST/*data-plane* untuk `roles/datastore.user` maupun Custom Role). **Catatan penting:** sebagian tampilan Console UI tidak sepenuhnya menyaring daftar database, **dan** wajib diuji terhadap panggilan aktual `firebase-admin` SDK (`get`, `list`, `runTransaction`, `getMetadata`) agar tidak menolak metadata call yang memakai path proyek. |
| **3. Custom IAM Role** (hanya izin entitas + database minimum) | **YA (Didukung penuh)** | **Sedang** *(menghilangkan izin admin/statistik/namespace/impor-ekspor)* | Kandidat izin minimum untuk diuji terhadap `firebase-admin`: `datastore.databases.get`, `datastore.databases.getMetadata`, `datastore.entities.get`, `datastore.entities.list`, `datastore.entities.create`, `datastore.entities.update`, `datastore.entities.delete`, dan `datastore.entities.allocateIds` (jika memakai transaksi/auto-ID). **Tidak boleh** langsung diasumsikan final sebelum lulus uji `FS-LIVE-01..08` nyata. |
| **4. Pembatasan IAM Per Koleksi** (mis. larang `delete` di `audit_logs` lewat IAM) | **TIDAK DIDUKUNG** oleh Cloud IAM Firestore | — | Cloud IAM Firestore tidak mendukung kondisi per koleksi/dokumen. Oleh karena itu, sifat *append-only* `audit_logs` dan versi *immutable* **wajib** ditegakkan oleh kode server + ekspor arsip log terpisah (Cloud Logging / GCS WORM sink pada arsitektur produksi) + audit berkala. |
| **5. Izin Storage Minimum untuk Proxy Backend (`IND-01` → Gate 4)** | **YA (Didukung penuh)** | **Tinggi (per bucket)** | Jika proxy Express melayani unggah/unduh file Storage (menggantikan `storage.rules` cross-service ke named DB), berikan **hanya** `roles/storage.objectCreator` + `roles/storage.objectViewer` dengan IAM Condition khusus bucket produksi — **dilarang** memakai `roles/storage.admin`. |

### 2.4 Rekomendasi Bertahap (Status: **Menunggu Persetujuan — Belum Dieksekusi**)
1. **Lingkungan Preview / Uji Terbatas (Sementara):** Tetap **ditunda**. Bila Project Owner nantinya menyetujui uji live sementara pada `gen-lang-client-0975147263`, prioritaskan **Custom Role minimal** (atau `roles/datastore.user` **hanya jika** dipasangkan IAM Condition per database yang telah terverifikasi) dengan masa berlaku terbatas (*time-boxed*) dan dicabut segera setelah pengujian selesai.
2. **Lingkungan Produksi:** Wajib menggunakan **proyek GCP terpisah** + **dedicated Cloud Run service account** + **Custom Role minimal** + verifikasi IAM Condition per named database + pencadangan/ekspor `audit_logs` independen (*tamper-evident*).
3. **Peran yang Tetap Dilarang:** `roles/owner`, `roles/editor`, `roles/firebase.admin`, dan penggunaan file JSON service account key.
4. **Peran `roles/firebaseauth.viewer`:** Tetap **DITUNDA** hingga kajian teknis `checkRevoked=true` selesai.

---

## 3. Panduan Pemberian IAM Manual (Hanya Setelah Disetujui Project Owner)

> **BELUM DIIZINKAN DIEKSEKUSI SEKARANG.**

1. Pastikan proyek target benar (uji terbatas: `gen-lang-client-0975147263`; produksi: **proyek GCP produksi terpisah**).
2. Jika menggunakan **Custom Role**, buat terlebih dahulu di **IAM & Admin → Roles** dengan daftar izin minimum pada Bagian 2.3 (uji terlebih dahulu pada lingkungan staging/uji).
3. Buka **IAM & Admin → IAM → Grant Access**.
4. Masukkan principal service account yang sesuai lingkungan (jangan campur preview vs. produksi).
5. Berikan peran **Custom Role minimal** (atau `roles/datastore.user` sementara hanya bila disetujui tertulis).
6. Pasang **IAM Condition** untuk named database target apabila terverifikasi didukung pada API yang dipanggil Admin SDK di proyek tersebut.
7. Catat nomor persetujuan, pemberi persetujuan, dan timestamp pada log tata kelola; lalu restart server.
8. Jalankan uji `FS-LIVE-01..08` pada data uji terisolasi (`test_gate1_*`).
9. **Rollback:** Hapus binding IAM segera bila ditemukan anomali akses atau setelah jendela uji terbatas berakhir.

---

## 4. Desain Utama: *Write-Before-Commit* (Anti *Split-Brain*) & Kontrol `/api/auth`

*(Status: **REKOMENDASI DESAIN — BELUM DIIMPLEMENTASIKAN PADA KODE**)*

### 4.1 Masalah Arsitektur Saat Ini
- Pada `server/app.ts:87-129` dan `server/store/stage2FirestoreSync.ts:424-434`, mutasi ditulis ke `MemoryStore` **terlebih dahulu**, lalu `flushPendingWrites()` dipanggil setelahnya. Apabila penulisan ke Firestore gagal, server mengembalikan HTTP `503` **tetapi perubahan sudah terlanjur berada di `MemoryStore`** (*split-brain* antara memori server dan database).
- Pada `server.ts:16-30` dan `stage2FirestoreSync.ts:203-209`, kegagalan koneksi Firestore masih jatuh ke `in-memory-local-adapter` secara diam-diam termasuk pada `NODE_ENV=production`.
- `flushStage2Writes` belum membungkus `/api/auth`, sehingga penulisan/pencabutan `server_sessions` masih *fire-and-forget*.

### 4.2 Arsitektur Target: *Write-Before-Commit* (Diprioritaskan)

Alur wajib untuk setiap operasi mutasi di mode `firebase` / produksi:

1. **Validasi Penuh (Read-Only):** Autentikasi cookie `HttpOnly`, CSRF, RBAC, `airportScope: ['CGK']`, `isRestricted`, Zod schema, dan *state machine* bisnis diverifikasi **tanpa** mengubah `MemoryStore`.
2. **Bangun Payload & Event Audit Wajib:** Susun dokumen domain target beserta objek `AuditEvent` wajib (`beforeSnapshot`, `afterSnapshot`, `correlationId`).
3. **Commit Atomik ke Firestore Terlebih Dahulu:** Jalankan `db.runTransaction(...)` atau `db.batch()` yang menulis dokumen domain **dan** `audit_logs/{eventId}` secara atomik ke Firestore.
4. **Cabang Sukses:** **Hanya setelah** *commit* Firestore mengembalikan sukses (`Promise` resolved), perbarui cache `MemoryStore` lokal lalu kirim respons HTTP `200/201`.
5. **Cabang Gagal (`503`):** Bila *commit* Firestore gagal atau *timeout*, **`MemoryStore` tidak diubah sama sekali** (tidak perlu logika *rollback* RAM yang rawan *bug*), catat metrik kegagalan ke log server terstruktur (tanpa data sensitif), dan kirim HTTP **`503 SERVICE_UNAVAILABLE` (`PERSISTENCE_WRITE_FAILED`)**.

### 4.3 Penolakan Fallback Diam-Diam & Kebijakan Adaptor Produksi
- Ketika `NODE_ENV === 'production'`, server **dilarang** berpindah diam-diam ke `in-memory-local-adapter` apabila koneksi/hidrasi Firestore gagal.
- Operasi mutasi & pembacaan data operasional wajib mengembalikan HTTP **`503 PERSISTENCE_UNAVAILABLE`**, sementara `/api/system/health` & `/api/system/persistence-status` melaporkan kondisi degradasi secara eksplisit (tanpa membocorkan detail kredensial/stack trace).
- Adaptor `in-memory-local-adapter` tetap dipertahankan **khusus** untuk pengujian otomatis unit/lokal terisolasi.

### 4.4 Pembungkusan `/api/auth` & Pengecualian Publik Eksplisit
- Seluruh penulisan dan pencabutan `server_sessions` pada `POST /api/auth/bootstrap`, `/firebase-session`, `/session`, `/login`, dan `/logout` wajib mengikuti pola *write-before-commit* sebelum cookie dikirim/dicabut.
- Urutan pada `handleFirebaseSessionExchange` (`server/routes/authRoutes.ts:185-196`) wajib diperbaiki agar token Firebase baru diverifikasi **terlebih dahulu** sebelum cookie sesi lama dicabut.

---

## 5. Spesifikasi Uji Atomisitas Transaksi & Audit Log

Melengkapi skenario `FS-LIVE`, berikut definisi uji atomisitas yang wajib dijalankan sebelum produksi:

| ID Uji | Skenario Atomisitas | Perilaku Wajib | Status |
|---|---|---|---|
| `ATOM-01` | Mutasi dokumen domain + `audit_logs` dalam 1 transaksi/batch saat commit sukses | Dokumen domain **dan** event audit sama-sama tersimpan di Firestore dan cache `MemoryStore` terbarui dengan timestamp identik. | **NOT RUN (desain baru)** |
| `ATOM-02` | Kegagalan penulisan `audit_logs` di tengah transaksi | Dokumen domain **batal tersimpan** di Firestore; `MemoryStore` tetap identik dengan kondisi sebelum request; respons HTTP `503`. | **NOT RUN (desain baru)** |
| `ATOM-03` | Kegagalan penulisan dokumen domain di tengah transaksi | Tidak ada *orphan* event audit `SUCCESS` di `audit_logs`; `MemoryStore` tidak berubah; respons HTTP `503`. | **NOT RUN (desain baru)** |
| `ATOM-04` | Pembacaan ulang pasca-kegagalan `503` | Request `GET` berikutnya mengembalikan state lama yang konsisten dari Firestore & `MemoryStore` (*zero split-brain*). | **NOT RUN (desain baru)** |
| `ATOM-05` | Mutasi konkuren pada 1 dokumen (mis. transisi status SOP / bootstrap / absensi) | `runTransaction` mendeteksi konflik versi dan menolak atau me-retry secara aman tanpa kehilangan update (*lost update*) atau duplikasi record. | **NOT RUN (desain baru)** |
| `ATOM-06` | Kegagalan tulis `server_sessions` saat login SSO | Cookie `arff_session` **tidak** dikirim ke klien; respons HTTP `503`; sesi lama tidak terhapus bila token baru gagal dipersistensi. | **NOT RUN (desain baru)** |

---

## 6. Rencana Pengujian Firestore Terisolasi (`FS-LIVE-01` s.d. `FS-LIVE-08`)

Gunakan **hanya** dokumen bertanda prefix uji terisolasi (`test_gate1_*`) tanpa data operasional sensitif. Jangan dijalankan pada database produksi tanpa izin tertulis.

| ID Uji | Skenario | Kriteria Lulus | Status Saat Ini |
|---|---|---|---|
| `FS-LIVE-01` | Probe koneksi `probeAdminFirestoreAccess()` | `connected: true`, `reason: "ok"`, `mode: "firebase"` | **BLOCKED (IAM ditunda)** |
| `FS-LIVE-02` | CRUD terisolasi (Create, Read, Update, Query) | Data terbaca konsisten di named database target | **BLOCKED (IAM ditunda)** |
| `FS-LIVE-03` | Transaksi & atomisitas `audit_logs` | Mengacu pada `ATOM-01..06`: penulisan data + `audit_logs` keduanya berhasil atau keduanya batal | **BLOCKED (IAM ditunda)** |
| `FS-LIVE-04` | Persistensi Dokumen, SOP, Regulasi & Knowledge | Seluruh 15 koleksi/subkoleksi Tahap 2 tersimpan dengan ID deterministik | **BLOCKED (IAM ditunda)** |
| `FS-LIVE-05` | Pemulihan lintas *server restart* | Data & `server_sessions` aktif tetap utuh setelah restart proses Node | **BLOCKED (IAM ditunda)** |
| `FS-LIVE-06` | Uji idempotensi *retry* | Pengulangan `.set(id)` tidak menghasilkan duplikasi record | **BLOCKED (IAM ditunda)** |
| `FS-LIVE-07` | Simulasi kegagalan tulis (`503`) di produksi | Mengembalikan HTTP `503`, **tidak** menulis fallback ke RAM, tidak ada *split-brain* | **NOT VERIFIED (desain baru)** |
| `FS-LIVE-08` | Pembersihan data uji | Dokumen `test_gate1_*` dibersihkan sesuai prosedur *(kecuali `audit_logs` yang immutable)* | **NOT RUN** |

*(Catatan: `DB-001..010` lulus terhadap `FakeFirestoreDb`, namun **bukan** bukti koneksi Cloud Firestore live.)*

---

## 7. Kriteria Lulus Gate 1

1. Proyek produksi terpisah dan dedicated Cloud Run service account ditetapkan serta diverifikasi.
2. Evaluasi *Custom Role* minimal + *IAM Condition* (jika didukung) selesai dan disetujui tertulis Project Owner.
3. Desain *write-before-commit* (beserta penolakan fallback diam-diam & pembungkusan `/api/auth`) telah diimplementasikan (pada gate implementasi terpisah) dan lulus `ATOM-01..06`.
4. Uji `FS-LIVE-01..08` lulus pada lingkungan uji terisolasi (Firestore nyata).
5. Prosedur pencadangan/ekspor independen `audit_logs` ditetapkan untuk mengompensasi ketiadaan IAM per-koleksi.
