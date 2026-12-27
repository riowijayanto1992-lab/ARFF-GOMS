# CR_002_STORAGE_READINESS.md
## Penilaian Kesiapan Firebase Storage (`ISS-INT-04`)

| Atribut | Nilai |
| --- | --- |
| Project ID (`firebase-applet-config.json`) | `gen-lang-client-0975147263` |
| Storage Bucket | `gen-lang-client-0975147263.firebasestorage.app` *(tipe bucket baru pasca-Sept 2024, bukan legacy `*.appspot.com`)* |
| Named Firestore Database ID | `ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3` |
| Status Aktivasi `storage.rules` | **`BLOCKED — MANUAL_CONSOLE_ACTIVATION_REQUIRED`** |
| Tindakan Phase Zero | Analisis baca-saja; **tidak ada** perubahan konfigurasi, publikasi rules, atau aktivasi billing |

---

## 1. Pemisahan Status Kesiapan

### A. Konfigurasi yang Sudah Tersedia (Fakta Aktual)
- SDK klien Firebase Storage sudah diinisialisasi (`src/firebase/config.ts:4,12` — `getStorage(app)`).
- Operasi unggah & unduh klien sudah tertulis di `src/firebase/dataService.ts` (`uploadBytes`, `getDownloadURL` pada baris `19, 1123–1128, 1224–1225, 1283–1284`).
- Validasi server-side ekstensi, MIME type, ukuran, sanitasi nama file, path confinement, dan *magic bytes* sudah aktif di `server/security/fileValidation.ts`.
- Draft keamanan `storage.rules` (`77` baris) sudah menerapkan default-deny, verifikasi `email_verified`, cek `allowlisted == true`, `accountStatus == 'active'`, `'CGK' in airportScope`, whitelist role unggah, dan immutability (`allow update, delete: if false`).
- `firestore.rules` untuk `/documents/{documentId}` dan subkoleksi `/versions/{versionId}` sudah tersedia.

### B. Konfigurasi yang Belum Aktif / Belum Selaras (Temuan Teknis Kritis!)
1. **Aturan Storage belum terbit di Cloud**: `DeployRules` RPC internal hanya men-deploy `firestore.rules`, **tidak** `storage.rules`.
2. **Ketidakselarasan batas ukuran unggahan (`10 MB` vs `50 MB`)**:
   - `storage.rules:63`, `server/config.ts:17`, dan `src/firebase/dataService.ts:522` membatasi **`10 MB`**.
   - `firestore.rules:202,237,284` dan `server/services/configService.ts:45` mengizinkan konfigurasi hingga **`50 MB`**.
   - *Risiko:* bila admin menaikkan `maxUploadSizeBytes` ke >10 MB melalui Pengaturan Sistem, unggahan via Firebase Storage akan gagal ditolak rules.
3. **Ketidakselarasan pola `storagePath` antara Backend & Client/Rules**:
   - `storage.rules:54` & `src/firebase/dataService.ts:1123`: `airports/CGK/documents/{moduleCode}/{documentId}/{versionId}_{safeName}` (**`moduleCode` HURUF BESAR** sesuai regex `^[A-Z0-9_]+$`, 6 segmen).
   - `server/security/fileValidation.ts:72–82` (`buildConfinedStoragePath`): `airports/CGK/documents/{safeModule}/{documentId}_{versionId}{safeExt}` (**huruf kecil**, 5 segmen).
   - *Risiko:* bila backend langsung menulis/membaca memakai path `buildConfinedStoragePath` terhadap `storage.rules`, operasi akan ditolak karena jumlah segmen & kapitalisasi `moduleCode` tidak cocok.
4. **Ketidakselarasan format `.pptx`**:
   - Saat ini hanya `.pdf`, `.png`, `.jpg`, `.jpeg`, `.txt`, `.csv`, `.docx`, `.xlsx` yang diizinkan (`storage.rules:65`, `server/config.ts:19–38`, `dataService.ts:177`). **`.pptx` belum diizinkan** di seluruh lapisan.
5. **Belum ada verifikasi bucket region & billing tier**:
   - `firebase-applet-config.json` tidak memuat field region bucket (`us-central1` vs `asia-southeast2` Jakarta).

### C. Konfigurasi yang Memerlukan Tindakan Manual
- Memverifikasi **region lokasi bucket**, **status paket billing (Spark vs Blaze)**, dan **CORS policy** melalui Firebase Console → Storage.
- Mempublikasikan `storage.rules` secara manual di **Firebase Console → Storage → Rules** (setelah selaras pada `CR-002A`).
- Menguji ekspresi lintas-layanan **`firestore.get(/databases/ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3/documents/users/$(request.auth.uid))`** di **Rules Playground** untuk memastikan dukungan named database ID!
- Mengonfirmasi mekanisme **backup / versioning bucket** (Object Versioning atau jadwal export GCP Cloud Storage) dan **retention policy**.
- Memastikan layanan **development** dan **production** memakai bucket/project terpisah (saat ini hanya satu `firebase-applet-config.json` yang terkonfigurasi).

### D. Konfigurasi yang Membutuhkan Persetujuan Administrator / PO
- Persetujuan **region penyimpanan & residensi data** (apakah regulasi/kebijakan perusahaan mewajibkan `asia-southeast2` Jakarta atau mengizinkan US multi-region).
- Persetujuan **aktivasi billing Blaze** (jika bucket berada di luar `us-central1`/`us-west1`/`us-east1` atau melebihi kuota tanpa biaya).
- Persetujuan **batas ukuran file standar** (mis. 10 MB vs 25 MB vs 50 MB) dan penambahan format `.pptx`.
- Persetujuan **aktivasi `storage.rules` produksi** setelah uji Rules Playground berhasil.

---

## 2. Status Lingkungan Development vs Production

| Aspek | Development / Preview | Production |
| --- | --- | --- |
| Adapter Persistensi | `MemoryStore` (test/non-prod) atau Firebase client langsung (`dataService.ts`) | Wajib Cloud Firestore + Firebase Storage (`ALLOW_IN_MEMORY_ADAPTER` diabaikan di prod oleh `WA-REV-02`) |
| `storage.rules` | Draft lokal di repo; belum terkonfirmasi aktif di Console | **`NOT ACTIVATED / BLOCKED`** |
| Pemisahan Bucket Dev vs Prod | Belum ada bucket terpisah dalam konfigurasi repo | Memerlukan project/bucket produksi terisolasi |
| `malwareScanningEnabled` | `false` | `false` (bypass karantina diblokir mutlak oleh `IND-04`) |

---

## 3. Potensi Biaya & Ketergantungan Layanan Firebase Lain
- **Ketergantungan:**
  - **Firebase Auth**: `storage.rules` mensyaratkan `request.auth != null && request.auth.token.email_verified == true`.
  - **Cloud Firestore**: `storage.rules` memanggil `firestore.get(...)` pada koleksi `users/{uid}` untuk memeriksa `allowlisted`, `accountStatus`, `airportScope`, dan `role` (setiap baca/tulis Storage yang memicu `firestore.get()` menghasilkan **1 Firestore document read** yang ikut kuota/billing Firestore).
  - **Firebase Admin SDK / IAM**: akses server-side ke Storage/Firestore membutuhkan kredensial IAM di proyek milik organisasi (bukan Starter Tier yang dikelola platform).
- **Potensi Biaya:** Lihat rincian kuantitatif & tarif resmi di `CR_002_STORAGE_COST_ESTIMATION.md`. **Penting:** Untuk bucket `*.firebasestorage.app`, kuota gratis Blaze (`5 GB-month`, `100 GB/bulan` egress) **hanya berlaku di `us-central1`, `us-west1`, `us-east1`**. Bila ditempatkan di `asia-southeast2` (Jakarta), biaya berlaku mulai GB pertama.

> **Rekomendasi Teknis (Untuk CR-002A):** Selaraskan pola `storagePath`, kapitalisasi `moduleCode`, batas ukuran upload (disarankan `25 MB` setelah persetujuan PO), dan dukungan `.pptx` terlebih dahulu sebelum mempublikasikan `storage.rules`.
