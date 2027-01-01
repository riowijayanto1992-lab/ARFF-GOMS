# ARFF CORE — CR-STAB-001 Increment 03
## Storage & Document Security Report

- **Tanggal:** 2026-12-29
- **Lingkungan:** `NON-PRODUCTION ONLY` (Bandara Internasional Soekarno-Hatta — `CGK / WIII`)
- **Anggaran Tambahan:** `USD 0`
- **Keputusan Project Owner:** Increment 02 `ACCEPTED WITH CONDITIONS`; Increment 03 `APPROVED`
- **Status Kesiapan Produksi:** **`PRODUCTION READINESS — BLOCKED`**
- **Otorisasi Lanjutan:** **`Increment 04 dan Stage 04: NOT AUTHORIZED`**

---

## 1. Ringkasan Eksekutif

Increment 03 mengaudit dan memperkuat keamanan penyimpanan serta dokumen pada 8 area ruang lingkup secara lokal tanpa biaya tambahan, tanpa publikasi `storage.rules`, tanpa mengaktifkan scanner sintetis di produksi, dan tanpa memproses dokumen aktual CGK.

- **Hardened Draft `storage.rules` (TIDAK Dipublikasikan):** Menambahkan validasi peran (`hasValidRole`), blokir ekstensi ganda/berbahaya (`hasAllowedExtension`), allowlist MIME bersama (`hasAllowedMimeType`), gerbang kerahasiaan `L3_RESTRICTED` / `L4_CONFIDENTIAL` / `isRestricted` (`canAccessConfidentiality`), pemblokiran pembacaan langsung untuk status `archived` dan `deletion_requested`, pengetatan jalur `/airports/CGK/quarantine/{moduleCode}/{documentId}/{fileName}`, serta deduplikasi `firestore.get()` pada `canReadCgkDocument`.
- **Hardened Upload & Download Controls:**
  - `server/security/fileValidation.ts`: Menolak byte NUL pada nama file (`INVALID_FILE_NAME`), ketidakcocokan `file.size` vs `buffer.length` (`FILE_SIZE_MISMATCH`), ekstensi ganda berbahaya (`payload.exe.pdf`, `deck.pptx.pdf`, `vector.svg.png`, dsb.), stub PDF pendek (< 8 byte), serta header executable PE/ELF/Mach-O yang menyamar sebagai `.txt`/`.csv`.
  - `server/routes/documentRoutes.ts`: Menyaring `Content-Disposition` filename dengan `sanitizeFileName`, menambahkan header `X-File-Security-Status: CLEAN` dan `X-Document-Sha256`, serta menerapkan `Content-Security-Policy: default-src 'none'; sandbox` pada pratinjau inline `text/plain` / `text/csv`.
  - `server/services/documentService.ts`: Menutup celah `updateMetadata` dengan `normalizeModuleCode`, memblokir unduhan jika versi aktif berstatus `quarantined` (sekaligus tetap mengizinkan unduhan versi historis yang sudah `CLEAN` sesuai `DOC-T09`), mewajibkan keberadaan `sha256Checksum` (fail-closed `CHECKSUM_MISSING`), dan memvalidasi `storagePath` agar terkungkung di dalam `airports/{airportCode}/` (`INVALID_STORAGE_PATH`).
- **Verifikasi Aktual:**
  - Full regression: **`819/819 PASS`** (`26 suites`, `0 fail`, `0 cancelled`, `0 skipped`, `127.9s`) — naik dari baseline `807/807` (+12 uji negatif sintetis `STGSEC-001..012`).
  - TypeScript check (`tsc --noEmit`): **PASS**.
  - Build (`vite build`): **PASS**.
  - Dependency audit (`bun audit --json`): **`{}` (0 temuan)**.
  - `productionSandboxReady`: **`false`** (tidak diklaim siap tanpa bukti enforcement OS/IT-SOC).

---

## 2. Status 8 Area Audit & Hardening

| # | Area Audit | Status | Bukti & Catatan Faktual |
|---|---|---|---|
| 1 | **Draft Firebase Storage Security Rules** | **HARDENED DRAFT — NOT PUBLISHED** | `storage.rules` diperkuat secara lokal (validasi peran, ekstensi, MIME, karantina, kerahasiaan L3/L4, blokir status `archived`/`deletion_requested`, immutability `update/delete: false`, `.pptx` tetap dikecualikan). **Belum dipublikasikan** ke Firebase Console; menunggu uji Rules Playground lintas-DB oleh IAM/Firebase Owner (`STG-RULES-01`). |
| 2 | **Document Upload & Quarantine Security** | **PASS (VERIFIED)** | Seluruh unggahan baru dan revisi baru selalu mulai berstatus `quarantined` / `QUARANTINED`, tidak pernah mewarisi status `CLEAN` versi sebelumnya, dan ditolak saat `POST /api/documents` untuk `.pptx` (`STGSEC-005`, `STGSEC-006`). |
| 3 | **File Type, Size & Checksum Validation** | **PASS (VERIFIED)** | Batas `50 MB`, pemeriksaan `file.size === buffer.length`, penolakan NUL byte & ekstensi ganda berbahaya, magic bytes PDF (>= 8 byte), PNG, JPEG, OOXML ZIP, dan penolakan PE/ELF/Mach-O pada `.txt`/`.csv`, serta fail-closed `CHECKSUM_MISSING` / `CHECKSUM_MISMATCH` (`STGSEC-002..004`, `STGSEC-008`). |
| 4 | **Document Access & Download Authorization** | **PASS (VERIFIED)** | Gerbang unduhan memeriksa status karantina versi aktif, integritas `scanRecord`, batas path `airports/{airportCode}/`, `sha256Checksum`, sanitasi `Content-Disposition`, dan CSP sandbox pada inline text/csv (`STGSEC-008`, `STGSEC-009`). |
| 5 | **Confidentiality L1–L4 & Airport Isolation** | **PASS (VERIFIED — DRAFT POLICY)** | Isolasi bandara `CGK` ditegakkan pada upload, download, dan path confinement (`STGSEC-011`). Draf `storage.rules` kini menyertakan gerbang L3/L4 (`isRestricted` & `confidentialityLevel`) selaras backend (`documents.update` parity). *Catatan:* penyempitan peran khusus `L4_CONFIDENTIAL` masih menunggu validasi kebijakan korporat (`CONFIDENTIALITY_DRAFT_NOTICE`). |
| 6 | **Malware Scanner Integration Readiness** | **BLOCKED (PENDING IT/SOC)** | Tanpa scanner aktif, `UnconfiguredMalwareScanner` tetap fail-closed (`SCANNER_UNAVAILABLE` → `QUARANTINED`). `SyntheticMalwareScannerAdapter` diblokir di `NODE_ENV=production`, ditolak `ScannerProviderRegistry`, dan dilarang membersihkan `isActualDocument: true` (`STGSEC-006`, `STGSEC-007`). |
| 7 | **Parser Isolation & OS Sandbox Readiness** | **BLOCKED (PENDING IT/SOC)** | Probe runtime aktual (`kernel 4.19.0-gvisor`, Node `v22.24.0`): `osCgroupCpuQuota: UNSUPPORTED`, `osCgroupMemoryLimit: UNSUPPORTED`, `networkNamespaceRoot: BLOCKED`, `mountNamespace: BLOCKED`, `dedicatedSandboxBinary: UNSUPPORTED`, **`productionSandboxReady: false`**. Env sanitasi terbukti menghapus semua secret/kunci (`STGSEC-012`). |
| 8 | **Document Lifecycle & Audit Integrity** | **PASS (VERIFIED)** | `updateMetadata` menormalisasi `moduleCode` (`STGSEC-010`), arsip tidak dapat diubah (`409`), file historis tetap tersimpan, dan audit event tercatat untuk upload, karantina, scan, penolakan, unduhan, serta update. *Catatan:* SoD pemisahan pengaju dan pemutus pada `deletion-decision` dicatat sebagai item tata kelola (`GOV-DOCPROC-01`). |

---

## 3. Ringkasan Uji Negatif Sintetis (`tests/crStab001.inc03.storageSecurity.test.ts`)

Seluruh 12 uji (`STGSEC-001` s.d. `STGSEC-012`) menggunakan fixture sintetis tanpa dokumen aktual CGK dan lulus **12/12 PASS**:
- `STGSEC-001`: Audit statis draf `storage.rules` (status `NOT PUBLISHED`, peran, ekstensi, MIME, L3/L4, karantina, arsip, immutability, bebas `.pptx`).
- `STGSEC-002`: Tolak nama file berisi NUL, `size !== buffer.length`, dan ukuran > batas konfigurasi.
- `STGSEC-003`: Tolak ekstensi ganda berbahaya; izinkan nama versi sah (`SOP_ARFF_v1.2.pdf`).
- `STGSEC-004`: Tolak stub PDF pendek serta biner PE/ELF/Mach-O yang menyamar sebagai teks.
- `STGSEC-005`: `.pptx` tetap nonaktif dan ditolak API upload (`400 FILE_TYPE_NOT_ALLOWED`).
- `STGSEC-006`: Fail-closed dengan `UnconfiguredMalwareScanner` (`QUARANTINED`, `SCANNER_UNAVAILABLE`, unduhan `403 DOCUMENT_QUARANTINED`).
- `STGSEC-007`: Scanner sintetis diblokir di produksi, di registry, dan pada dokumen aktual.
- `STGSEC-008`: Gerbang unduhan menolak `quarantined` pada versi aktif, path keluar `airports/CGK/`, checksum hilang, dan blob termodifikasi.
- `STGSEC-009`: Header unduhan terverifikasi (`Content-Disposition` disanitasi, `X-File-Security-Status`, `X-Document-Sha256`, `Cache-Control: no-store`, `nosniff`, CSP sandbox inline text).
- `STGSEC-010`: `updateMetadata` menormalisasi `moduleCode` dan mencatat jejak audit.
- `STGSEC-011`: Isolasi bandara menolak upload `SUB` dan unduhan rekaman `DPS` (`403 AIRPORT_SCOPE_DENIED`).
- `STGSEC-012`: Probe isolasi parser melaporkan `productionSandboxReady: false` dan sanitasi env membuang seluruh secret/kunci.

---

## 4. Rollback & Integritas Baseline

- **Rollback snapshot:** `docs/archive/pre-cr-stab-001-inc03-snapshot/` (`SNAPSHOT_SHA256.txt`: `bf39b92ec236df7b748dada3339a57def3059d54e7323583f1dcbd758adbdb40`).
- **Manifest lama tidak ditimpa:** `CR_002F` (`16/20 MATCH`), `CR_AEP_001` (`preservedCoreFiles`: `7/8 MATCH`, `isolatedPreviewPages`: `11/11 MATCH`, `priorManifests`: `12/12 MATCH`), `INC01`, dan `INC02` tetap utuh.
- **File inti tetap utuh:** `server/app.ts`, `shared/rbac.ts`, `shared/types.ts`, `bun.lock`, `server/services/malwareScanner.ts`, `server/services/parserIsolationContracts.ts`.
- **Rincian lengkap:** `CR_STAB_001_INC03_DEVIATION_MANIFEST.json`.

---

## 5. Penutup Gate

- **Increment 04 dan Stage 04: NOT AUTHORIZED.**
- **PRODUCTION READINESS — BLOCKED.**
- **STOP — WAIT FOR PROJECT OWNER APPROVAL.**
