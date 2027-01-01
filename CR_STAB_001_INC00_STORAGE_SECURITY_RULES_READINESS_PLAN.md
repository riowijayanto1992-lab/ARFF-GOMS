# ARFF CORE — CR-STAB-001 Storage Security Rules Readiness Plan

**Target Berkas:** `/storage.rules` (status saat ini: **`BLOCKED — MANUAL CONSOLE ACTIVATION REQUIRED (NOT PUBLISHED)`**)  
**Named Firestore DB ID:** `ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3`  
**Peringatan:** Pada `CR-STAB-001 Increment 00` **tidak ada** publikasi atau modifikasi `storage.rules` maupun `firestore.rules`.

---

## 1. Pemisahan Pekerjaan: Lokal USD 0 vs IAM / Firebase Console

| Langkah | Pelaksana | Kebutuhan | Status |
|---|---|---|---|
| Review statis jalur path, batas ukuran `50 MB`, allowlist MIME, blokir `.pptx`, immutable `update/delete: false` | Lokal (Engineering, `USD 0`) | Tidak ada | **Terverifikasi di `CSA-001`** |
| Penyelarasan field metadata `fileSecurityStatus`, `confidentialityLevel` (terkait `SEC-BYPASS-04`) | Lokal (Engineering, `USD 0`, Inc. 02) | Tidak ada | **Direncanakan** |
| **Uji lintas-layanan `firestore.get()` terhadap named DB ID di Firebase Rules Playground** | **IAM / Firebase Console Owner** | Akses Firebase Console | **`BLOCKED / PENDING`** |
| **Publikasi manual `storage.rules` ke Staging lalu Production** | **IAM / Release Owner** | Persetujuan tertulis PO + hasil Playground PASS | **`NOT AUTHORIZED`** |

---

## 2. Skenario Uji Wajib Sebelum Publikasi (Rules Playground Matrix)

1. **Unauthenticated read/write:** Harus **DENY** pada `/airports/CGK/documents/**` dan `/airports/CGK/quarantine/**`.
2. **Email belum terverifikasi (`email_verified == false`):** Harus **DENY**.
3. **User aktif tapi tidak allowlisted / tidak memiliki `'CGK'` di `airportScope`:** Harus **DENY**.
4. **Read dokumen dengan `fileSecurityStatus != 'CLEAN'` atau `status == 'quarantined'`:** Harus **DENY** (membuktikan fail-closed lintas-DB `firestore.get()` bekerja benar pada named DB ID!).
5. **Read dokumen dengan `fileSecurityStatus == 'CLEAN'` oleh user CGK berizin:** Harus **ALLOW**.
6. **Read pada `/airports/CGK/quarantine/**`:** Harus selalu **DENY** bagi seluruh client.
7. **Create file `.pptx` atau MIME di luar allowlist:** Harus **DENY**.
8. **Create file > `50 MB` atau nama file mengandung traversal / karakter ilegal:** Harus **DENY**.
9. **Update atau delete file historis:** Harus selalu **DENY** (immutability).
10. **Akses path di luar `/airports/CGK/**`:** Harus selalu **DENY**.

## 3. Risiko Teknis Kritis yang Harus Diverifikasi
- Pada beberapa konfigurasi proyek Firebase, `firestore.get(/databases/<NAMED_DB_ID>/documents/...)` dari Storage Rules memiliki batasan dukungan/quota atau perilaku berbeda dibanding `(default)`. Jika Rules Playground menolak sintaks named DB ID, diperlukan **signed-URL / server-mediated download** di backend Express sebagai alternatif aman.

## 4. Rollback Plan Publikasi Rules
- Simpan salinan versi aktif `storage.rules` sebelumnya di Firebase Console sebelum klik Publish.
- Jika terjadi kegagalan akses tak terduga pasca-aktivasi, lakukan rollback instan melalui riwayat versi Firebase Console Rules atau terapkan aturan default-deny darurat.
