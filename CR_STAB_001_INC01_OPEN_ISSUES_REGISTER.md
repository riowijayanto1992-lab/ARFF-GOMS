# ARFF CORE — CR-STAB-001 Increment 01 Open Issues Register

**As Of:** `2026-12-29` | **Mode:** `NON-PRODUCTION ONLY` | **Production Readiness:** **`BLOCKED`**

| Issue ID | Prioritas | Status | Bukti / Catatan |
|---|---|---|---|
| `SEC-BYPASS-01` | P0 (Pre-Prod) | **`CLOSED (VERIFIED)`** | Fail-closed default (`ALLOW_NONPROD_QUARANTINE_BYPASS !== 'true'`) & larangan publish dokumen `QUARANTINED` (`STAB-001`, `STAB-002`, `STAB-007`). |
| `SEC-BYPASS-02` | P0 (Pre-Prod) | **`CLOSED (VERIFIED)`** | Metadata audit terstruktur `quarantineOverride*` tidak teredaksi (`STAB-003`). |
| `SEC-BYPASS-03` | P1 (Latent) | **`CLOSED (VERIFIED)`** | Flag `malwareScanningEnabled` tidak lagi memicu false-`CLEAN` maupun status `'ACTIVE'` palsu (`STAB-004`). |
| `SEC-BYPASS-04` | P2 | **`CLOSED (VERIFIED)`** | `confidentialityLevel`/`isRestricted` ditegakkan pada `SopDocument`, `SopService`, dan `KnowledgeService` (`STAB-005`). |
| `SEC-BYPASS-05` | P2 | **`PARTIAL — QUARANTINE OVERRIDE CLOSED`** | Override karantina sudah dilepas penuh dari `documents.delete` (`STAB-006`). Residu: endpoint approve/publish pada `regulatoryRoutes.ts` & `sopRoutes.ts` masih memakai `documents.delete` (menunggu formalisasi RBAC Tahap 04). |
| `INFRA-MALWARE-01` | P0 (Prod) | **`PENDING IT/SOC`** | Corporate malware scanner nyata belum terintegrasi. |
| `INFRA-SANDBOX-01` | P0 (Prod) | **`PENDING IT/SOC`** | OS sandbox isolasi parser belum tersedia (`productionSandboxReady = false`). |
| `GOV-DOCPROC-01` | P0 (Prod) | **`BLOCKED`** | Pemrosesan dokumen korporat aktual diblokir; `.pptx` tetap `DISABLED`. |
| `STG-RULES-01` | P0 (Prod) | **`BLOCKED`** | `storage.rules` belum diuji di Firebase Rules Playground & belum dipublikasikan. |
| `ISS-EXT-003` | P1 | **`OPEN`** | Perlu rekonsiliasi formal (`bun audit --json` = `{}`). |
| `SEC-CSP-01` | P2 | **`OPEN`** | Header global `Content-Security-Policy` belum ditambahkan pada `requestContext.ts`. |
| `REG-CGK-01` | P1 | **`PENDING_INTERNAL_CGK_SOURCE`** | Sumber primer AEP & SOP internal CGK belum tersedia. |
| `REG-CLAUSE-01` | P1 | **`PENDING_VERIFICATION`** | Verifikasi teks klausul rinci `UU 1/2009`, `PM 95/2021`, `KP 172/2017`. |
| `QA-VIS-01` | P2 | **`NOT TESTED`** | Visual UAT desktop/mobile nyata (`NO LIVE BROWSER TOOL`). |
| `PERF-BUNDLE-01` | P2 | **`OPEN`** | Bundle utama `1,559.26 kB` (`gzip 413.38 kB`). |
| `BUILD-PREVIEW-01` | P2 | **`OPEN`** | `11` HTML pratinjau belum terdaftar sebagai entry multi-page `vite.config.ts`. |
| `OPS-START-01` | P2 | **`NOT VERIFIED`** | `"start": "node server.ts"` belum diverifikasi pada container runtime produksi. |
| `PKG-HYGIENE-01` | P3 | **`OPEN`** | Tool build/dev berada di `dependencies`. |
| `UX-06..11` | P2–P3 | **`DEFERRED`** | Backlog UI/UX & modularisasi 4 halaman monolitik. |
| `DOC-COMMENT-01` | P3 | **`OPEN`** | Komentar usang di `server/services/factualQualityEvaluator.ts:8`. |

**`Increment 02 dan Stage 04: NOT AUTHORIZED.`**  
**`PRODUCTION READINESS — BLOCKED.`**  
**`STOP — WAIT FOR PROJECT OWNER APPROVAL.`**
