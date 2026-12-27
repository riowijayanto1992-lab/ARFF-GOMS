# ARFF CORE — `CR-002E` Storage & Persistence Design

**Status:** Rancangan (`Increment 0` — tanpa mutasi Firestore/Storage aktif)

---

## 1. Pemisahan Penyimpanan (Menghormati Batas 1 MiB Firestore)
| Artefak | Target Penyimpanan | Alasan |
| --- | --- | --- |
| **Original Document (biner)** | Object Storage privat (`/airports/CGK/documents/...` & prefix `/quarantine/`) | Biner hingga `50 MB`; tidak pernah masuk Firestore |
| **Extraction Metadata & Provenance** | Cloud Firestore (`document_extractions/{extractionId}`) | Dokumen ringkas (`<< 1 MiB`), mudah diquery per `documentId` + `versionId` |
| **Structured Content & Source References** *(dokumen besar)* | **Object Storage** (JSON terkompresi/terenkripsi) **atau subcollection terpaginasi** bila kecil | **Dilarang** menaruh seluruh hasil ekstraksi besar dalam satu dokumen Firestore (batas `1 MiB` & boros kuota write/read) |
| **Extraction Audit** | Cloud Firestore (`audit_logs`) | Append-only, tanpa isi teks dokumen |
| **Extraction Version History** | Terikat ke `versionId` + `sourceFileSha256` + `outputChecksum` | Mendukung jejak audit & re-ekstraksi deterministik |

## 2. Tata Kelola & Efisiensi
- **Idempotency & Pencegahan Duplikasi:** Kunci idempoten gabungan `documentId + versionId + sourceFileSha256 + extractorVersion`. Permintaan ulang dengan kunci sama tidak menulis ulang chunk duplikat.
- **Re-extraction:** Hanya dijalankan atas permintaan berwenang atau pembaruan versi parser; versi lama ditandai historis sebelum versi baru diaktifkan.
- **Confidentiality Inheritance:** Seluruh output ekstraksi & `SourceReference` mewarisi `confidentialityLevel` (`L1–L4`) dan `isRestricted` dari dokumen induk.
- **Retention & Deletion:** Mengikuti kebijakan retensi & *legal hold* dokumen induk (`CR-002D`); tidak ada penghapusan otomatis pada tahap ini.
- **Kuota Firestore:** Hindari *fan-out write* berlebih; simpan hanya ringkasan metadata di dokumen induk dan pecah konten besar ke Object Storage.
