# ARFF CORE — CR-002F Phase 3: Open Issues Register

- **Tanggal Verifikasi:** 2026-12-27
- **Tahap:** Stage 2 — Non-Production Synthetic Only
- **Status Freeze:** **HOLD — P0 BLOCKER (`SEC-BYPASS-01`, `SEC-BYPASS-02`)**
- **Production Readiness:** **BLOCKED**

| ID | Severitas | Status | Lokasi | Ringkasan Temuan | Dampak / Catatan |
| :--- | :---: | :---: | :--- | :--- | :--- |
| **SEC-BYPASS-01** | **P0** | **OPEN (BLOCKER)** | `server/routes/knowledgeRoutes.ts:58-72`, `server/services/knowledgeService.ts:316-323, 481-503` | Direct API `allowQuarantineBypassForVerifiedText=true` pada `NODE_ENV !== 'production'` oleh pemegang `documents.delete` (`system_administrator`, `department_head`) melewati dialog `UX-01`, memproses dokumen `QUARANTINED`, membuat `ProcessingJob` `PUBLISHED`, menandai `chunk.publishedToKb = true`, menambahkan `knowledgePublications`, dan memutasi `doc.publicationStatus = 'PUBLISHED'` meski `fileSecurityStatus` tetap `QUARANTINED`. | **Terblokir** di `NODE_ENV=production` dan di retrieval (`search`/`query`/`dashboard`/`citations`). Diperlukan konfirmasi/remediasi Project Owner sebelum freeze. *(Catatan: `tests/remediation.security.test.ts:511,701` saat ini mengandalkan flag ini di `NODE_ENV=test`.)* |
| **SEC-BYPASS-02** | **P0** | **OPEN (BLOCKER)** | `server/services/knowledgeService.ts:602-613` | `audit.recordSafe` saat publikasi via bypass non-produksi mencatat `action: 'knowledge.publish'`, `result: 'SUCCESS'`, **`metadata: {}`** tanpa mencatat `allowQuarantineBypassForVerifiedText`, `bypassUsed`, `malwareScanStatus: 'SKIPPED_TEST_TEXT'`, ataupun `fileSecurityStatus`. | Auditor tidak dapat membedakan publikasi `CLEAN` dari publikasi bypass karantina pada jejak audit. |
| **SEC-BYPASS-03** | **P1** | **OPEN (LATENT)** | `server/services/knowledgeService.ts:323, 442, 566` | Bila `store.config.malwareScanningEnabled = true`, dokumen `QUARANTINED` tanpa `scanRecord` melewati Gate 1 meski `allowBypass=false` dan diberi cap `malwareScanStatus: 'CLEAN'`. | Laten saat ini (`malwareScanningEnabled: false`), tetapi berisiko tinggi segera setelah scanner malware nyata diaktifkan. |
| **SEC-BYPASS-04** | **P2** | **OPEN** | `shared/knowledgeTypes.ts`, `server/services/knowledgeService.ts:241-267` | `SopDocument` belum memiliki field `confidentialityLevel` / `isRestricted`, sehingga pemrosesan SOP selalu menetapkan `isRestricted = false`. | UI `UX-05` sudah fail-closed (`Belum Diklasifikasikan`). |
| **SEC-BYPASS-05** | **P2** | **OPEN** | `server/routes/knowledgeRoutes.ts:67` | Otoritas bypass karantina non-produksi menggunakan izin proxy `documents.delete`, bukan izin keamanan khusus. | Perlu ditinjau saat tata kelola RBAC final disahkan. |
| **ISS-EXT-001** | — | **CLOSED** | `tests/cr002e.persistenceOcr.test.ts` | Timing flake `PERSIST-019`. | Terverifikasi `CLOSED` (CR-002F Phase 1). |
| **ISS-EXT-002** | — | **CLOSED** | `server/services/knowledgeService.ts` | Hardcoded `extractionQualityScore: 0.92`. | Terverifikasi `CLEAN_NO_092`. |
| **ISS-EXT-003** | **P1** | **OPEN** | Supply chain / runtime audit | Tracking isu terbuka dari baseline CR-002E (`bun audit --json` = `{}`). | Tetap `OPEN` sesuai keputusan Project Owner. |
| **UX-06..UX-11** | P2–P3 | **DEFERRED** | Frontend UI | Responsivitas modal `grid-cols-3`, warna tombol unggah, aksesibilitas tab/ARIA/Escape, skeleton tab 2–3, disable transisi invalid, label enum mentah, sinkronisasi URL, pemecahan `KnowledgePlatformPage.tsx`. | Ditunda sesuai keputusan Project Owner (`DEFERRED`). |
| **QA-VIS-01** | P2 | **NOT TESTED** | Runtime browser | Screenshot & verifikasi visual desktop/mobile `UX-01..UX-05`. | Tidak ada binary Chromium/Playwright di sandbox (`NO_BROWSER_SCREENSHOT_TOOL`). |
| **INFRA-MALWARE-01** | **P0** (Prod) | **PENDING IT/SOC** | Corporate infrastructure | Integrasi corporate malware scanner nyata. | `PENDING_IT_SOC_CONFIRMATION`. |
| **INFRA-SANDBOX-01** | **P0** (Prod) | **PENDING IT/SOC** | Corporate infrastructure | Production OS sandbox untuk isolasi parser dokumen nyata. | `PENDING_IT_SOC_CONFIRMATION`. |
| **GOV-DOCPROC-01** | **P0** (Prod) | **BLOCKED** | Platform policy | Pemrosesan dokumen korporat aktual & upload `.pptx`. | Actual doc processing `BLOCKED`; `.pptx` upload `DISABLED`. |
| **GOV-SCOPE-01** | — | **NOT AUTHORIZED** | Roadmap | OCR nyata, AI generatif/vector indexing aktif, `CR-AEP-001`, publikasi Storage Rules, Phase 4, & Production Deployment. | Seluruhnya `NOT AUTHORIZED`. |
