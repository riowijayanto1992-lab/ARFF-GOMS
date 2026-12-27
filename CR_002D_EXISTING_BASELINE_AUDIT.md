# ARFF CORE — `CR-002D` Existing Baseline Audit (`Increment 0`)

**Organisasi:** PT Angkasa Pura Indonesia — Bandara Internasional Soekarno-Hatta (`CGK / WIII`)  
**Cakupan:** Pemeriksaan baca-saja kode aktual (tanpa perubahan source code / DB / dependency)  
**Baseline:** `AUTH-FREEZE V1.0` (`FROZEN — NON-PRODUCTION`, `176/176 PASS`) · `CR-002A/B/C` (*Accepted With Conditions*, `124/124` pada gerbang CR-002C)

---

## 1. Matriks Audit Komponen Aktual

| Area | Status Aktual | Bukti Kode (Fakta Terverifikasi) | Celah / Kebutuhan `CR-002D` |
| --- | --- | --- | --- |
| **Document Upload** | **Tersedia** | `DocumentService.upload()` (`server/services/documentService.ts:118–307`) & `uploadVersion()` (`:317–462`), default `status: 'quarantined'`, `fileSecurityStatus: 'QUARANTINED'`, `scanRecord: null` | Rollback metadata/blob lokal tersedia; belum menggunakan object storage cloud nyata |
| **Storage Adapter** | **Parsial (In-Memory Blob)** | Blob disimpan di `this.store.storageBlobs` (`Map` di memori); path kanonik 6 segmen via `buildConfinedStoragePath()` (`server/security/fileValidation.ts:71–98`); `storage.rules` masih draf lokal *unpublished* | Belum ada adapter Firebase Storage / Cloud Storage privat produksi |
| **Quarantine Storage** | **Parsial (Logical + Rules Draft)** | Status metadata `QUARANTINED` & blokir unduh aktif; `storage.rules:90–95` mendefinisikan prefix `/airports/CGK/quarantine/...` (`allow read, update, delete: if false`) | Path upload aktual masih langsung ke `/airports/CGK/documents/...`, belum dipisahkan fisik ke prefix karantina |
| **Document Lifecycle (5 Dimensi)** | **Tersedia** | `shared/documentLifecycle.ts`: `FileSecurityStatus`, `DocumentProcessingStatus`, `DocumentApprovalStatus`, `RegulatoryValidityStatus`, `KnowledgePublicationStatus` + tabel transisi | Tidak perlu dibangun ulang |
| **Document Versioning** | **Tersedia** | `DocumentVersion` immutable per upload, anti-pewarisan status (`uploadVersion` reset seluruh 5 dimensi & `scanRecord: null`) | Perlu *distributed lock* di multi-instance produksi |
| **File, MIME & Size Validation** | **Tersedia (Dasar)** | `server/security/fileValidation.ts:7–147`: maks `50 MB` (`shared/storagePolicy.ts:8–9`), ekstensi allowlist, `.pptx` diblokir, cocok MIME, *magic bytes* (`%PDF-`, PNG, JPEG, `PK\x03\x04`, TXT/CSV NUL/MZ/ELF) | Belum mendeteksi macro OOXML (`vbaProject.bin`), zip bomb, password-protected, PDF JS tertanam, atau korupsi struktur |
| **SHA-256 Checksum** | **Tersedia** | `sha256Hex()` (`server/services/knowledgeEligibility.ts:42–44`), dihitung saat upload & diperiksa sebelum scan/download | Perlu verifikasi ulang *pasca*-`await` scanning & *atomic write* lintas instance |
| **Malware Scanner Contract** | **Tersedia (Dasar)** | `MalwareScannerProvider`, `UnconfiguredMalwareScanner`, `assertScannerSafeForEnvironment`, `executeFailClosedScan` (`server/services/malwareScanner.ts:26–194`) | Belum memiliki `healthCheck()`, `getScannerStatus()`, `getScannerVersion()`, `getSignatureVersion()`, dan verdict eksplisit `UNSCANNABLE` |
| **Scan Endpoints** | **Tersedia** | `POST /api/documents/:documentId/scan`, `/api/regulatory/:id/scan`, `/api/sop/:id/scan` (dilindungi izin `documents.update` + `activeLocks` per `documentId`) | Belum menggunakan *mandatory audit* pada `scanVersion` (`recordSafe` dipakai di baris `511` & `554`) |
| **Audit Trail** | **Tersedia** | Persisten di Firestore (`audit_logs`): `document.upload`, `document.quarantine_assign`, `document.quarantine_blocked`, `document.scan_request`, `document.scan_result`, `document.scan_failed`, `document.checksum_mismatch` | Perlu peningkatan ke `audit.record({ mandatory: true })` untuk hasil keamanan agar kegagalan audit membatalkan transisi `CLEAN` |
| **Download Authorization** | **Tersedia** | `getFileForDownload()` & `getVersionForDownload()` memanggil `assertCleanAndVerifiedForDownload()` (`documentService.ts:586–660`), wajib `CLEAN` + `validateMalwareScanRecordForVersion()` + cocok SHA-256 | Belum ada uji langsung terhadap Firebase Storage Rules terpublikasi |
| **Preview Authorization** | **Parsial (Terikat Download)** | Tidak ada endpoint preview independen yang mengizinkan akses non-`CLEAN`; gerbang `assertCleanAndVerifiedForDownload` melindungi pembacaan biner | Jika fitur preview ditambahkan kelak, wajib melewati gerbang `CLEAN` yang sama |
| **Extraction & Knowledge Index Auth** | **Tersedia** | `evaluateKnowledgeSourceEligibility()` (`server/services/knowledgeEligibility.ts:50–132`) memblokir `QUARANTINED`/`INFECTED`/`SCAN_FAILED`/`BLOCKED`/`CHECKSUM_MISMATCH`; bypass teks terverifikasi dimatikan di produksi (`IND-04`) | Belum terhubung ke engine OCR nyata (`CR-003`) atau parser biner (`CR-002E`) |

## 2. Pengukuran Runtime Container Aktual (Read-Only)
- **OS / Kernel:** `Linux localhost 4.19.0-gvisor x86_64` (sandbox gVisor)
- **CPU / RAM / Swap:** `2 vCPU`, `4096 MB` RAM total (`~3069 MB` tersedia saat pemeriksaan), **`0 MB` swap**
- **Disk:** `188 GB` tersedia di `/` dan `189 GB` di `/tmp` *(ephemeral container — tidak persisten lintas rebuild)*
- **Biner Tersedia:** `python3` (`/usr/bin/python3`)
- **Biner Tidak Tersedia:** `clamscan`, `clamdscan`, `clamd`, `freshclam`, `docker`, `podman`, `java`, `gsutil`

## 3. Kesimpulan Audit
Fondasi tata kelola dokumen dan *fail-closed gate* **`CR-002C`** sudah kuat dan **tidak perlu dibangun ulang**. Fokus `CR-002D` pada increment berikutnya adalah memperluas kontrak netral-vendor, memperketat audit wajib dan verifikasi *post-scan*, merancang pemisahan fisik prefix karantina, serta menunggu keputusan Project Owner terkait **penyedia pemindai malware nyata**.
