# ARFF CORE — CR-002F Open Issues Register V1.0 (Finalized at Baseline Freeze)

- **Baseline:** `CR-002F Baseline V1.0 — FROZEN WITH CONDITIONS`
- **Production Readiness:** `BLOCKED`
- **Tanggal:** 2026-12-27
- **Lingkungan:** `NON-PRODUCTION SYNTHETIC ONLY`

| ID | Severitas | Status | Target Tahap Penutupan | Ringkasan |
| :--- | :---: | :---: | :--- | :--- |
| **SEC-BYPASS-01** | P0 (Pre-Prod) | **OPEN (CONDITION)** | Pre-Phase 4 Security Patch | Direct API `allowQuarantineBypassForVerifiedText=true` di `NODE_ENV !== 'production'` melewati dialog `UX-01`, membuat job `PUBLISHED`, `publishedToKb=true`, dan memutasi `publicationStatus='PUBLISHED'` pada dokumen `QUARANTINED`. Terblokir di `NODE_ENV=production` dan di retrieval. |
| **SEC-BYPASS-02** | P0 (Pre-Prod) | **OPEN (CONDITION)** | Pre-Phase 4 Security Patch | Audit `knowledge.publish` saat bypass non-produksi tidak mencatat metadata bypass (`metadata: {}`). |
| **SEC-BYPASS-03** | P1 (Latent) | **OPEN (CONDITION)** | Pre-Scanner Activation | Saat `malwareScanningEnabled=true`, dokumen `QUARANTINED` tanpa `scanRecord` melewati Gate 1 meski `allowBypass=false` dan dicap `CLEAN`. |
| **SEC-BYPASS-04** | P2 | **OPEN** | Post-Freeze / Phase 4 | Skema `SopDocument` belum memiliki `confidentialityLevel` / `isRestricted` (UI `UX-05` sudah fail-closed). |
| **SEC-BYPASS-05** | P2 | **OPEN** | RBAC Finalization | Otoritas bypass non-prod memakai izin proxy `documents.delete`, bukan izin keamanan khusus. |
| **ISS-EXT-001** | — | **CLOSED** | Phase 1 | Timing flake `PERSIST-019` telah diperbaiki. |
| **ISS-EXT-002** | — | **CLOSED** | Phase 1 | Hardcoded `0.92` diganti evaluator faktual (`CLEAN_NO_092`). |
| **ISS-EXT-003** | P1 | **OPEN** | Pre-Production Audit | Isu terbuka baseline CR-002E (`bun audit --json` = `{}`). |
| **UX-06..UX-11** | P2–P3 | **DEFERRED** | Post-Phase 3 UX Backlog | Responsivitas modal, warna tombol unggah, ARIA/Escape, skeleton tab 2–3, disable transisi invalid, label enum mentah, sinkronisasi URL, modularisasi `KnowledgePlatformPage.tsx`. |
| **QA-VIS-01** | P2 | **NOT TESTED** | QA Environment w/ Browser | Screenshot & inspeksi visual desktop/mobile `UX-01..UX-05`. |
| **INFRA-MALWARE-01** | P0 (Prod) | **PENDING IT/SOC** | Pre-Production | Corporate malware scanner nyata belum terhubung. |
| **INFRA-SANDBOX-01** | P0 (Prod) | **PENDING IT/SOC** | Pre-Production | Production OS sandbox isolasi parser belum tersedia. |
| **GOV-DOCPROC-01** | P0 (Prod) | **BLOCKED** | Project Owner Gate | Pemrosesan dokumen korporat aktual tetap `BLOCKED`; upload `.pptx` tetap `DISABLED`. |
| **GOV-SCOPE-01** | — | **NOT AUTHORIZED** | Future CR | OCR, AI generatif/vector indexing aktif, `CR-AEP-001`, publikasi Storage Rules, Phase 4, dan Production Deployment. |
