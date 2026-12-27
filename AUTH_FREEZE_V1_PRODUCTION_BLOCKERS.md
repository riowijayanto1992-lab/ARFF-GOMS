# ARFF CORE — `AUTH-FREEZE V1.0` Production Blockers

**Status Kesiapan Produksi:** **`NOT READY`**  
**Production Deployment:** **`NOT AUTHORIZED`**  
**Billing Activation:** **`NOT AUTHORIZED`**

Dokumen ini mencatat seluruh prasyarat teknis, keamanan, dan tata kelola yang **ditangguhkan** dari lingkungan non-production dan **wajib diselesaikan** sebelum otorisasi rilis produksi ARFF CORE.

---

## 1. Blocker Kritis (`P0` / Wajib Sebelum Produksi)

| ID | Area | Status | Persyaratan Penyelesaian |
| --- | --- | --- | --- |
| `BLK-PROD-01` | Pemisahan Lingkungan & Proyek Firebase | **`DEFERRED`** | Buat proyek GCP/Firebase **Produksi** terpisah (jangan memakai database non-production `ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3`) |
| `BLK-PROD-02` | Dedicated Production Service Account | **`DEFERRED`** | Ganti akun layanan *preview* bersama (`ais-sandbox@...`) dengan Service Account khusus produksi berizin minimum (*least privilege*) dan IAM Condition ke database produksi |
| `BLK-PROD-03` | Pengujian `NODE_ENV=production` & Fail-Closed | **`NOT TESTED`** | Uji end-to-end di lingkungan staging/Cloud Run dengan `NODE_ENV=production`, `STRICT_SECRET_FAIL_FAST=true`, dan `SESSION_SECRET` dari Secret Manager (memastikan tanpa fallback ke `DEVELOPMENT_MEMORY`) |
| `BLK-PROD-04` | Firebase Security Rules & Storage Rules | **`BLOCKED`** | Audit akhir dan publikasi manual `firestore.rules` dan draf lokal `storage.rules` (termasuk pengujian cross-service di Rules Playground) serta verifikasi region residensi data (`asia-southeast2`) |
| `BLK-PROD-05` | Layanan Pemindai Malware (`CR-002D`) | **`BLOCKED`** | Kontrak tersedia, namun engine pemindai nyata belum disetujui/diintegrasikan; produksi pengelolaan dokumen wajib mengaktifkan pemindai nyata |

## 2. Blocker Menengah / Tata Kelola (`P1`)

| ID | Area | Status | Persyaratan Penyelesaian |
| --- | --- | --- | --- |
| `BLK-PROD-06` | Pengesahan Formal Matriks RBAC `10 × 18` | **`DEFERRED`** | Diterima sebagai baseline teknis; memerlukan tanda tangan resmi manajemen ARFF PT Angkasa Pura Indonesia |
| `BLK-PROD-07` | Kebijakan Kerahasiaan `L1`–`L4` | **`DEFERRED`** | Memerlukan validasi resmi Divisi Keamanan Informasi / Legal |
| `BLK-PROD-08` | Firebase Admin Auth API (`identitytoolkit`) | **`BLOCKED`** | API nonaktif pada proyek runtime *preview*; perlu diaktifkan & diverifikasi pada proyek staging/produksi untuk operasi `getUser`/`listUsers` |
| `BLK-PROD-09` | Uji Integrasi Firestore Emulator (CI) | **`BLOCKED`** | Java runtime tidak tersedia di container *preview*; perlu dijalankan pada pipeline CI resmi |
| `BLK-PROD-10` | Sinkronisasi Repositori Git Resmi | **`DEFERRED`** | Direktori `.git` belum tersedia di container (`NO_GIT_REPO`); gunakan repositori privat korporat untuk tag rilis & jejak commit resmi |
| `BLK-PROD-11` | Uji Browser Manual (`320px–1920px`) & Aksesibilitas | **`NOT TESTED`** | Diperlukan uji visual langsung lintas perangkat dan pemeriksaan aksesibilitas sebelum operasional pengguna akhir |

## 3. Catatan Penting
Seluruh item di atas **tidak** diaktifkan atau diubah pada tahap `AUTH-FREEZE V1.0`. Status autentikasi hanya dibekukan untuk lingkungan **Non-Production**.
