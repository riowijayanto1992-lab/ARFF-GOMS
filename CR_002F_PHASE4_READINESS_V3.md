# ARFF CORE — CR-002F Phase 4 Readiness Assessment (v3)

- **Organisasi:** PT Angkasa Pura Indonesia
- **Bandara:** Soekarno-Hatta International Airport (`CGK / WIII`)
- **Status CR-002F Phase 3:** **HOLD — P0 BLOCKER (`NOT FROZEN`)**
- **Status Phase 4:** **NOT AUTHORIZED**
- **Production Readiness:** **BLOCKED**
- **Anggaran Tambahan:** `USD 0`

---

## 1. Ringkasan Kesiapan

| Domain | Status Saat Ini | Keterangan |
| :--- | :---: | :--- |
| Regresi Otomatis (`24` file) | **PASS (`522/522`)** | Seluruh baseline `AUTH-FREEZE V1.0`, `CR-002E V1.0`, dan `CR-002F Phase 1–3` tetap hijau. |
| Keamanan Jalur Produksi (`NODE_ENV=production`) | **PASS (BLOCKED)** | `allowBypass=true` ditolak di server (`QUARANTINE_BYPASS_IGNORED` / `503` tanpa Firestore). |
| Keamanan Retrieval (`search`, `query`, `dashboard`, `citations`) | **PASS (FAIL-CLOSED)** | `evaluateKnowledgeSourceEligibility` menolak semua chunk non-`CLEAN`. |
| **Keamanan Direct API Bypass Non-Produksi & Audit Trail** | **FAIL (`P0 BLOCKER`)** | `SEC-BYPASS-01` (mutasi `publicationStatus='PUBLISHED'` & `publishedToKb=true` pada dokumen `QUARANTINED`), `SEC-BYPASS-02` (`metadata: {}` tanpa log bypass), dan `SEC-BYPASS-03` (cap `CLEAN` palsu saat `malwareScanningEnabled=true`). |
| Verifikasi Visual Browser (Desktop/Mobile) | **`NOT TESTED`** | Tidak ada binary Chromium/Playwright di sandbox. |
| Prasyarat Produksi (Malware Scanner & OS Sandbox) | **`PENDING_IT_SOC_CONFIRMATION`** | Actual document processing tetap `BLOCKED`, upload `.pptx` tetap `DISABLED`. |
| `ISS-EXT-003` | **`OPEN`** | Tetap dipantau pada register isu terbuka. |

---

## 2. Opsi Keputusan untuk Project Owner (Sebelum Freeze Phase 3 / Phase 4)

1. **Opsi A (Direkomendasikan) — Remediasi Terarah `SEC-BYPASS-01/02/03` + Re-Audit Singkat:**
   - Wajibkan audit metadata lengkap pada setiap bypass non-produksi (`bypassUsed: true`, `allowQuarantineBypassForVerifiedText: true`, `malwareScanStatus: 'SKIPPED_TEST_TEXT'`, `fileSecurityStatus`, `actorUid`, alasan/pengakuan eksplisit dari body API).
   - Jangan mutasi `doc.publicationStatus` menjadi `'PUBLISHED'` bila `fileSecurityStatus !== 'CLEAN'`, serta pastikan Gate 1 tidak pernah meloloskan atau mencap `'CLEAN'` pada dokumen tanpa `versionCleanVerified === true` saat `malwareScanningEnabled === true` (`SEC-BYPASS-03`).
   - Pastikan test `DB-001` / `ACL-001..010` tetap kompatibel (karena sudah memanggil `/scan` terlebih dahulu) dan tambahkan test direct-API khusus `SEC-BYPASS-01..03`.
   - Setelah terverifikasi, tetapkan `CR-002F PHASE 3 — FROZEN WITH CONDITIONS`.
2. **Opsi B — Risiko Diterima Tertulis (Synthetic Dev Only):**
   - Menerima `SEC-BYPASS-01/02` sementara hanya untuk lingkungan non-produksi sintetis (dengan catatan `NODE_ENV=production` dan retrieval gate tetap terverifikasi menolak bypass), sambil menjadwalkan perbaikan `SEC-BYPASS-01/02/03` sebelum mengizinkan koneksi scanner malware nyata atau Phase 4.

---

## 3. Batasan yang Tetap Berlaku

- `ISS-EXT-003`: **OPEN**.
- Corporate malware scanner & Production OS Sandbox: **PENDING IT/SOC CONFIRMATION**.
- Actual document processing: **BLOCKED**.
- PPTX upload: **DISABLED**.
- OCR nyata, AI aktif/vector indexing, `CR-AEP-001`, publikasi Storage Rules, **Phase 4**, dan Production Deployment: **NOT AUTHORIZED**.
