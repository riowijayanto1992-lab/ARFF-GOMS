# ARFF CORE — CR-STAB-001 Increment 03
## Consolidated Open Issues Register

- **Tanggal Pembaruan:** 2026-12-29
- **Acuan Sebelumnya:** `CR_STAB_001_INC02_OPEN_ISSUES_REGISTER.md`
- **Status Kesiapan Produksi:** **`PRODUCTION READINESS — BLOCKED`**
- **Otorisasi Lanjutan:** **`Increment 04 dan Stage 04: NOT AUTHORIZED`**

---

## 1. Status Temuan yang Telah Ditangani (Inc. 01–03)

| ID | Status Inc. 02 | Status Inc. 03 | Bukti Aktual |
|---|---|---|---|
| `SEC-BYPASS-01..04` | `CLOSED (VERIFIED)` | **`CLOSED (VERIFIED)`** | Lolos regression penuh (`819/819 PASS`). |
| `SEC-BYPASS-05` | `CLOSED (VERIFIED)` | **`CLOSED (VERIFIED)`** | Lolos regression penuh (`819/819 PASS`). |
| `SEC-CSP-01` | `PARTIAL-CLOSED` | **`PARTIAL-CLOSED (API ENFORCED / HTML REPORT-ONLY / INLINE TEXT SANDBOXED)`** | Ditambahkan `Content-Security-Policy: default-src 'none'; sandbox` pada pratinjau inline `text/plain` & `text/csv` (`STGSEC-009`). |
| `DOC-HARDEN-03` (baru Inc. 03) | — | **`CLOSED (VERIFIED)`** | Penguatan draf `storage.rules` (belum dipublikasikan), `fileValidation.ts` (NUL, size mismatch, double-ext, PDF stub, Mach-O), `documentRoutes.ts` (sanitasi `Content-Disposition` & header integritas), dan `documentService.ts` (normalisasi `moduleCode`, `CHECKSUM_MISSING`, path confinement, status karantina versi aktif). |

---

## 2. Daftar Isu Terbuka & Blocker Eksternal (Dipertahankan Utuh)

| ID | Kategori | Tingkat | Status | Pemilik | Ringkasan Blocker |
|---|---|---|---|---|---|
| `INFRA-MALWARE-01` | Security / Infra | Critical | **BLOCKED** | IT / SOC / Infra | Belum ada mesin pemindai malware produksi; hanya `UnconfiguredMalwareScanner` (fail-closed) dan scanner sintetis khusus pengujian. |
| `INFRA-SANDBOX-01` | Security / Infra | Critical | **BLOCKED** | IT / Infra | OS sandbox parser belum ditegakkan (`osCgroupCpuQuota/MemoryLimit: UNSUPPORTED`, `networkNamespaceRoot/mountNamespace: BLOCKED`, `productionSandboxReady: false`). |
| `STG-RULES-01` | Security / Cloud | Critical | **BLOCKED** | Firebase / IAM Owner | Draf `storage.rules` telah diperkuat secara lokal namun **belum dipublikasikan** dan belum diuji pada Firebase Rules Playground terhadap named DB ID. |
| `GOV-DOCPROC-01` | Governance / Audit | Medium | **OPEN** | Project Owner / Compliance | Kebijakan operasional persetujuan dokumen, SLA karantina, audit middleware `requireGovernanceAction`, serta keputusan SoD pemisahan pengaju–pemutus pada `deletion-decision` (saat ini masih single-admin sesuai `DOC-T10`/`DOC-T11`). |
| `CONF-L4-POLICY-01` | Governance / Security | Medium | **OPEN** | Corporate Policy / PO | Draf `L3_RESTRICTED`/`L4_CONFIDENTIAL` masih berstatus `PENDING CORPORATE POLICY VALIDATION`; penyempitan peran khusus `L4_CONFIDENTIAL` menunggu keputusan resmi. |
| `QA-VIS-01` | QA / UI | High | **NOT TESTED** | QA / Project Owner | Visual UAT desktop/mobile dan audit pelanggaran CSP Report-Only pada HTML belum dijalankan di browser aktual. |
| `REG-CGK-01` | Regulatory | High | **BLOCKED** | ARFF CGK / Doc Control | Dokumen internal AEP dan SOP aktual CGK masih `PENDING_INTERNAL_CGK_SOURCE`. |
| `REG-CLAUSE-01` | Regulatory | Medium | **OPEN** | Compliance / SME | Pemetaan klausul resmi ke SOP internal belum lengkap tanpa sumber primer CGK. |
| `ISS-EXT-003` | External / Infra | Medium | **OPEN** | IT / Vendor | SMTP/notifikasi dan layanan OCR/AI produksi belum diotorisasi. |
| `PERF-BUNDLE-01` | Performance | Medium | **OPEN** | Engineering | Optimasi bundle & code-splitting frontend belum dijalankan. |
| `BUILD-PREVIEW-01` | Build / Tooling | Low | **OPEN** | Engineering | Validasi packaging preview lintas lingkungan produksi belum selesai. |
| `OPS-START-01` | Operations | Medium | **OPEN** | DevOps / SRE | Prosedur startup `node server.ts`, graceful shutdown, dan readiness probe di Cloud Run target belum diverifikasi. |
| `PKG-HYGIENE-01` | Hygiene | Low | **OPEN** | Engineering | Pembersihan paket dev/runtime & artefak build belum dijalankan (`bun.lock` beku). |
| `UX-06` .. `UX-11` | UI / UX | Low–Medium | **OPEN** | Product / Design | Backlog penyempurnaan UI/UX pasca-freeze. |
| `DOC-COMMENT-01` | Documentation | Low | **OPEN** | Engineering | Sinkronisasi komentar teknis minor lintas modul lama. |
| `SEC-CSP-01-HTML` | Security / Browser | Medium | **OPEN (RESIDUAL)** | QA / Engineering | Promosi CSP Report-Only HTML ke enforcing menunggu hasil `QA-VIS-01`. |

---

## 3. Catatan Pengendalian

- Tidak ada blocker eksternal yang ditutup tanpa bukti aktual.
- **Increment 04 dan Stage 04: NOT AUTHORIZED.**
- **PRODUCTION READINESS — BLOCKED.**
- **STOP — WAIT FOR PROJECT OWNER APPROVAL.**
