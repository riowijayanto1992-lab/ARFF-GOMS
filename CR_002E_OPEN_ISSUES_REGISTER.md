# ARFF CORE — CR-002E Open Issues Register & Remediation Roadmap

**Organization:** PT Angkasa Pura Indonesia  
**Airport:** Soekarno-Hatta International Airport (`CGK / WIII`)  
**Baseline:** CR-002E Document Extraction Baseline V1.0 (Frozen, Non-Prod Synthetic Only)

---

## 1. Open Issues Register (All Preserved as `OPEN`)

| ID | Status | Severity | Location / Evidence | Remediation Roadmap (Pending Separate Authorization) |
|---|---|---|---|---|
| `ISS-EXT-001` | **OPEN** | Low–Medium (CI determinism) | `tests/crAuth002b.persistence.test.ts:862` (`PERSIST-019`) — intermittent race inside `Promise.all` with `db.batchCommitHook` (observed in Inc. 4 `381/382` and Inc. 5 Run 1 `421/422`; passed in Inc. 6 `462/462` and Inc. 7 `462/462`). | **Phase 1 (CR-002F / Auth Test Maintenance):** Authorize targeted deterministic synchronization (e.g., fail targeted `uid` rather than `commitCalls === 1`) without altering production auth logic. |
| `ISS-EXT-002` | **OPEN** | Medium (data fidelity / governance) | `server/services/knowledgeService.ts:559` — unconditional literal `extractionQualityScore: 0.92`. Isolated replacement module ready (`server/services/factualQualityEvaluator.ts`). | **Phase 1 (CR-002F):** Authorize replacing `0.92` with `number | null` + factual indicators from `evaluateFactualExtractionQuality()`, displaying `"Belum Diukur"` when unmeasured. |
| `ISS-EXT-003` | **OPEN** | Medium (supply-chain) | `pdfjs-dist@6.5.438`, `yauzl@3.4.0`, `fast-xml-parser@5.12.2`. Current `bun audit --json` = `{}` (`0` advisories). | **Ongoing / Pre-Production Gate:** Scheduled lockfile audit prior to every increment and mandatory SCA gate before any live deployment. |

## 2. Structural & External Deferrals (Blocking Production)

| Blocker | Status | Owner | Pre-Production Gate |
|---|---|---|---|
| Corporate Malware Scanner (Option A SOC) | `UNVERIFIED` / `DEFERRED` | PT Angkasa Pura Indonesia IT / SOC | Official confirmation, API contract, signature freshness SLA |
| Production OS Sandbox (seccomp / cgroups / netns / read-only rootfs) | `DEFERRED` | Infrastructure / Security | Hard resource & syscall isolation outside gVisor dev sandbox |
| Real OCR Engine (scanned PDF / image-only pages) | `DEFERRED` | Project Owner | Engine selection, privacy review, budget approval |
| Active Knowledge Indexing / Embeddings / Vector DB / AI | `DEFERRED` / `NOT AUTHORIZED` | Project Owner | CR-002F+ approval, privacy & hallucination controls |
| Firebase Storage Security Rules Publication | `NOT AUTHORIZED` | Security / Project Owner | Separate console activation approval |
| Official Document Retention Policy | `PROVISIONAL_NO_AUTO_DELETE` | Legal / Governance | Ratified retention schedule before any automated deletion |
| PDF Table Extraction & Complex DOCX/PPTX Visuals | `DEFERRED` / Known Limit | Engineering | Scoped enhancement after baseline freeze |
| `.pptx` Upload Enablement | `DISABLED` | Project Owner | Allowed only after scanner + OS sandbox readiness |
| `CR-AEP-001` | `PROPOSED ONLY` | Project Owner | Separate future Change Request review |
