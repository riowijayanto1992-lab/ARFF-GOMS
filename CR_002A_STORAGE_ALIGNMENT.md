# ARFF CORE — CR-002A STORAGE ALIGNMENT
**Organisasi:** PT Angkasa Pura Indonesia — Bandara Internasional Soekarno-Hatta (`CGK / WIII`)  
**Scope:** Penyelarasan Kontrak Penyimpanan Dokumen (Non-Production)  
**Bucket Konfigurasi:** `gen-lang-client-0975147263.firebasestorage.app` *(verifikasi region aktual manual)*  

---

## 1. Perbandingan Sebelum & Sesudah CR-002A
| Komponen | Sebelum CR-002A | Sesudah CR-002A | Status |
|---|---|---|---|
| `server/config.ts` (`DEFAULT_MAX_UPLOAD_BYTES`) | `10 MB` (`10.485.760` B) | `50 MB` (`52.428.800` B) | Selaras |
| `src/firebase/dataService.ts` | `10 MB` hardcoded | `MAX_UPLOAD_FILE_BYTES` (`50 MB`) | Selaras |
| `storage.rules` (lokal, belum dipublikasi) | `10 MB` | `50 * 1024 * 1024` (`50 MB`) | Draf Lokal Selaras |
| `firestore.rules` | `52428800` B (`50 MB`) | `52428800` B (`50 MB`) | Selaras |
| `DocumentManagementPage.tsx` | Label `maks. 10 MB` | Label `maks. 50 MB` | Selaras |
| `SystemSettingsPage.tsx` | Default `10` MB | Default `50` MB | Selaras |
| `buildConfinedStoragePath` | 5 segmen, `moduleCode` lowercase | 6 segmen, `moduleCode` UPPERCASE | Selaras |
| Dokumen lama 5 segmen | Aktif di store | Tetap terbaca & dapat diunduh | Kompatibel |
| Format `.pptx` | Tidak dimodelkan 5 status | `recognized: true`, lainnya `false` | Sesuai Keputusan PO #5 |

## 2. Pola Path Kanonik
- **Path Kanonik Baru (6 segmen):**  
  `airports/{AIRPORT}/documents/{MODULE_UPPER}/{documentId}/{versionFileName}`
- **Regex `moduleCode`:** `/^[A-Z0-9_]{2,32}$/`
- **Contoh:**  
  `airports/CGK/documents/TATA_KELOLA/doc_abc123/ver_xyz_SOP_ARFF.pdf`
- **Proteksi Path Traversal:** Segmen `..`, karakter non-aman, dan spasi disanitasi; root selalu terkunci pada `airports/{AIRPORT}/documents/`.

## 3. Matriks Kapabilitas Format (5 Status)
Sumber tunggal: `/shared/storagePolicy.ts` (`DOCUMENT_FORMAT_CAPABILITIES`).
- Format `.pptx` ditandai `recognized: true`, namun `uploadEnabled: false`, `processingSupported: false`, `publishable: false`, `aiSourceEligible: false`, dan tetap dikecualikan dari `storage.rules` hingga malware scanner (CR-002D) dan parser (CR-002E) siap.
- Format unggahan terizinkan (seperti `.pdf`, dll.) memiliki `uploadEnabled: true`, namun `processingSupported`, `publishable`, dan `aiSourceEligible` tetap `false` sampai gerbang CR-002D/CR-002E tervalidasi.

## 4. Region & Catatan Biaya
- Prioritas perencanaan region: `asia-southeast2` (Jakarta) sesuai Keputusan PO #2.
- Catatan harga resmi Google Cloud/Firebase: kuota gratis `*.firebasestorage.app` hanya berlaku untuk `us-central1`, `us-west1`, `us-east1`. Untuk `asia-southeast2`, tagihan dimulai dari GB pertama (Standard Storage ≈ `$0,023/GB-bulan`; egress ≈ `$0,12/GB`, estimasi indikatif).
- **Tidak ada** pembuatan bucket baru, migrasi region, atau aktivasi billing pada CR-002A.
