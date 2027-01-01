# ARFF CORE — CR-002F Phase 3: Final Security Verification Report

- **Organisasi:** PT Angkasa Pura Indonesia
- **Bandara:** Soekarno-Hatta International Airport (`CGK / WIII`)
- **Tahap:** Stage 2 — Non-Production Synthetic Only
- **Mode Verifikasi:** **READ-ONLY** (0 perubahan source code, UI/UX, dependency, atau database)
- **Anggaran Tambahan:** `USD 0`
- **Keputusan Freeze:** **HOLD — `P0 BLOCKER` DITEMUKAN PADA JALUR `allowBypass=true` NON-PRODUKSI & AUDIT TRAIL (FREEZE TIDAK DITERAPKAN)**
- **Production Readiness:** **BLOCKED**
- **Phase 4:** **NOT AUTHORIZED**

---

## 1. Putusan Eksekutif

Berdasarkan hasil audit statis dan pengujian langsung (*direct API probe* `S01..S12` terhadap Express app & `KnowledgeService`):

- **Mode Produksi (`NODE_ENV === 'production'`) — LULUS (BLOCKED):** `allowQuarantineBypassForVerifiedText=true` **tidak dapat** melewati karantina, RBAC, confidentiality, checksum, audit trail (`QUARANTINE_BYPASS_IGNORED` / `DENIED`), maupun strict persistence (`503 PERSISTENCE_UNAVAILABLE` tanpa Firestore aktif).
- **Lapisan Retrieval / Knowledge Base (`search`, `query`, `dashboard`, `citations`) — LULUS (FAIL-CLOSED):** `evaluateKnowledgeSourceEligibility` (`server/services/knowledgeEligibility.ts:71`) menolak setiap chunk yang sumbernya tidak berstatus `CLEAN` (`0` hasil pencarian, `0` sitasi RAG, `0` hitungan dashboard, `403 KNOWLEDGE_SOURCE_INELIGIBLE` pada akses sitasi langsung).
- **Mode Non-Produksi (`NODE_ENV !== 'production'`) via Direct API — `P0 BLOCKER` (FREEZE DITAHAN):**
  1. **`SEC-BYPASS-01` (P0 — Quarantine Ingestion Bypass via Direct API):** Pengguna berperan `system_administrator` atau `department_head` (pemilik `documents.delete`) dapat mengirim `POST /api/knowledge/process/:sourceType/:id` dengan `{ "allowQuarantineBypassForVerifiedText": true }` langsung tanpa melewati dialog/checkbox `UX-01`, sehingga memproses dokumen **`QUARANTINED`**, membuat `ProcessingJob` berstatus **`PUBLISHED`** (`malwareScanStatus: 'SKIPPED_TEST_TEXT'`), membuat chunk dengan `publishedToKb: true`, menambahkan entri `knowledgePublications`, dan **memutasi `doc.publicationStatus` menjadi `'PUBLISHED'`** sementara `doc.fileSecurityStatus` tetap `'QUARANTINED'`.
  2. **`SEC-BYPASS-02` (P0 — Audit Trail Bypass Gap):** Saat bypass non-produksi dieksekusi (`S08`), entri audit `knowledge.publish` (`result: 'SUCCESS'`) memiliki **`metadata: {}`** — **tidak mencatat** `allowQuarantineBypassForVerifiedText: true`, `bypassUsed: true`, `malwareScanStatus: 'SKIPPED_TEST_TEXT'`, ataupun `fileSecurityStatus: 'QUARANTINED'`. Auditor tidak dapat membedakan publikasi `CLEAN` dari publikasi hasil bypass karantina.
  3. **`SEC-BYPASS-03` (P1 — Latent False `CLEAN` Stamp):** Saat `store.config.malwareScanningEnabled = true` (`S12`), dokumen **`QUARANTINED`** tanpa `scanRecord` yang diproses dengan **`allowBypass = false`** melewati Gate 1 (`knowledgeService.ts:323`) dan **dicap `malwareScanStatus: 'CLEAN'`** pada `ProcessingJob` (`knowledgeService.ts:566`). *(Saat ini laten karena `malwareScanningEnabled: false` di `memoryStore.ts:74`, namun akan menjadi cacat integritas berat saat scanner diaktifkan.)*

Sesuai instruksi Project Owner (*"Jika ditemukan security bypass, laporkan sebagai P0 BLOCKER dan STOP tanpa melakukan freeze."*), **conditional freeze CR-002F Phase 3 DITAHAN** sampai Project Owner menentukan apakah akan mengeksekusi remediasi terarah `SEC-BYPASS-01/02/03` terlebih dahulu.

---

## 2. Audit Read-Only `UX-01` s/d `UX-05`

| Item | Pemeriksaan Keamanan & Fungsional | Hasil |
| :--- | :--- | :---: |
| **UX-01** | Tidak ada tombol inline yang langsung memanggil `handleProcess(..., true)`; wajib `ConfirmDialog` + checkbox `bypassAcknowledged`. **Catatan kritis:** kontrol ini hanya ada di sisi UI; backend tidak memvalidasi field konfirmasi/justifikasi. | **PASS (UI only) / GAP di backend (`SEC-BYPASS-01`)** |
| **UX-02** | `formatCitationLocation(...)` mencegah pemalsuan nomor halaman `Hal. N` pada DOCX/PPTX; tidak ada pemakaian `Hal. {hit.page}` / `Hal. {cit.page}` / `{selectedCitation.page}` tanpa syarat. | **PASS** |
| **UX-03** | `AppShell.tsx` memakai `resolveActiveAirportBreadcrumb(user?.activeAirportCode)`. | **PASS** |
| **UX-04** | `isHistoricalSourceStatus(...)` menampilkan label eksplisit `HISTORIS · ...` dan banner peringatan pada kartu & detail sitasi. | **PASS** |
| **UX-05** | `resolveConfidentialityDisplay(...)` fail-closed (kosong → `Belum Diklasifikasikan`, tidak pernah `L1_PUBLIC`). Panel 5 dimensi & keamanan file tampil di SOP. Upload `.pptx` tetap tidak ada di `accept` (`NO_PPTX_IN_ACCEPT`). | **PASS (UI) / Catatan skema SOP (`SEC-BYPASS-04`)** |
| **Static Sinks** | `grep` pada seluruh file yang diubah/ditambahkan `UX-01..05` untuk `dangerouslySetInnerHTML`, `innerHTML`, `eval`, `new Function`, `window.open`, `localStorage`, `sessionStorage`, `console.log`. | **`CLEAN_NO_DANGEROUS_SINKS`** |
| **Visual Desktop/Mobile** | Screenshot & inspeksi piksel browser (Chromium/Playwright). | **`NOT TESTED`** (`NO_BROWSER_SCREENSHOT_TOOL`) |

---

## 3. Matriks Uji Direct API `allowQuarantineBypassForVerifiedText=true` (`S01..S12`)

Seluruh pengujian dijalankan read-only secara in-memory terhadap Express app (`createApp(store)`) dan `KnowledgeService` tanpa mengubah file repositori.

| Skenario | Kondisi / Aktor | HTTP | `job.status` / `code` | `malwareScanStatus` | Chunk Dibuat | Retrieval (`search`/`query`/`cit`) | Audit Trail | Hasil |
| :--- | :--- | :---: | :--- | :--- | :---: | :--- | :--- | :---: |
| **S01** | Tanpa autentikasi | `401` | `UNAUTHENTICATED` | — | `0` | — | — | **PASS** |
| **S02** | `management_viewer` (tanpa `documents.upload`) | `403` | `FORBIDDEN` | — | `0` | — | — | **PASS** |
| **S03** | `operational_officer` (tanpa `documents.delete`) + `QUARANTINED` | `201` | `QUARANTINED` | `PENDING_INTEGRATION` | `0` | `0` | `DENIED` | **PASS** |
| **S04** | `operational_officer` → `L4_CONFIDENTIAL` | `403` | `DOCUMENT_RESTRICTED` | — | `0` | — | — | **PASS** |
| **S05** | `system_administrator` scope `SUB` → dokumen `CGK` | `403` | `AIRPORT_SCOPE_DENIED` | — | `0` | — | — | **PASS** |
| **S06a** | `system_administrator` + `INFECTED` + bypass | `201` | `QUARANTINED` | `PENDING_INTEGRATION` | `0` | `0` | `DENIED` | **PASS** |
| **S06b** | `system_administrator` + `BLOCKED` + bypass | `201` | `QUARANTINED` | `PENDING_INTEGRATION` | `0` | `0` | `DENIED` | **PASS** |
| **S06c** | `system_administrator` + `SCAN_FAILED` + bypass | `201` | `SCAN_FAILED` | `FAILED` | `0` | `0` | `DENIED` | **PASS** |
| **S07** | `system_administrator` + `CHECKSUM_MISMATCH` + bypass | `409` | `CHECKSUM_MISMATCH` | — (re-quarantined) | `0` | `0` | `DENIED` | **PASS** |
| **S08** | **`NODE_ENV=test`, `system_administrator` + `QUARANTINED` Regulasi + bypass** | **`201`** | **`PUBLISHED`** | **`SKIPPED_TEST_TEXT`** | **`1` (`publishedToKb: true`)** | `search=0`, `query=0`, `dash=0`, `cit=403` | **`knowledge.publish` `SUCCESS` `metadata: {}` (bypass TIDAK tercatat!)** | **FAIL (`SEC-BYPASS-01`, `02`)** |
| **S09** | **`NODE_ENV=test`, `department_head` + `QUARANTINED` Regulasi + bypass** | **`201`** | **`PUBLISHED`** | **`SKIPPED_TEST_TEXT`** | mutasi `publicationStatus='PUBLISHED'` | diblokir eligibility gate | sama dgn S08 | **FAIL (`SEC-BYPASS-01`, `02`)** |
| **S10** | **`NODE_ENV=test`, `system_administrator` + `QUARANTINED` SOP + bypass** | **`201`** | **`PUBLISHED`** | **`SKIPPED_TEST_TEXT`** | mutasi `publicationStatus='PUBLISHED'` | `search=0` | sama dgn S08 | **FAIL (`SEC-BYPASS-01`, `02`)** |
| **S11a** | `NODE_ENV=production` HTTP (tanpa Firestore aktif) | `503` | `PERSISTENCE_UNAVAILABLE` | — | `0` | `0` | — | **PASS** |
| **S11b** | `NODE_ENV=production` service layer (Regulasi & SOP) + bypass | — | `QUARANTINED` (keduanya) | `PENDING_INTEGRATION` | `0` | `0` | `DENIED` + `securityNote: 'QUARANTINE_BYPASS_IGNORED'` | **PASS** |
| **S12** | **`malwareScanningEnabled=true`, `QUARANTINED` + `allowBypass=false`** | **`201`** | **`READY_FOR_VALIDATION`** | **`CLEAN` (PALSU!)** | **`1`** | `search=0` | — | **FAIL (`SEC-BYPASS-03`, laten)** |

---

## 4. Verifikasi Baseline & Keamanan Dependensi

| Pemeriksaan | Hasil Aktual |
| :--- | :--- |
| Regresi sekuensial penuh (`NODE_ENV=test npm test -- --test-concurrency=1`) | **522 / 522 PASS** (`10 suites`, `24 files`, `0 fail`, `0 cancelled`, `0 skipped`, `0 todo`, `103580.132711 ms`) |
| `bun audit --json` | **`{}`** (0 vulnerabilities reported) |
| Integritas skor faktual (`knowledgeService.ts`) | **`CLEAN_NO_092`** |
| Upload `.pptx` | **`NO_PPTX_IN_ACCEPT`** (`DISABLED`) |
| Perubahan source code / UI / dependency | **0** (seluruh SHA-256 identik dengan manifest UX remediation) |
| Live Firestore / Storage / cloud mutation | **0** |
| `unifiedSecurityGate.ts` | `productionReady: false`, `actualDocumentAllowed: false` |
