# ARFF CORE — CR-002F Readiness Assessment & Handover
## Document Intelligence Integration (NOT AUTHORIZED — Handover Package Only)

**Organization:** PT Angkasa Pura Indonesia  
**Airport:** Soekarno-Hatta International Airport (`CGK / WIII`)  
**Source Baseline:** **`CR-002E Document Extraction Baseline V1.0 (Frozen, Non-Prod Synthetic Only)`**  
**CR-002F Authorization Status:** **`NOT AUTHORIZED`**  
**Production Readiness:** **`BLOCKED`**

---

## 1. Handover Summary — Verified Assets Ready for CR-002F

CR-002F inherits a verified, zero-dependency-delta (`USD 0`), `462/462 PASS` frozen foundation:
- **Canonical Extraction Model:** `shared/extractionContract.ts` (`cr-002e-v1.0`) with PDF/DOCX/PPTX adapters and isolated subprocess wrapper (`Inc. 4A`).
- **Security & Citation Layer:** Default-DENY `unifiedSecurityGate.ts`, `sourceCitationEngine.ts` (5-stage separation, anti-fabrication, confidentiality & speaker-note isolation), and `extractionLifecycleAdapter.ts` (CR-002C 5-dimension model).
- **Hybrid Persistence & Handover Layer:** `extractionPersistenceContracts.ts`, `extractionPersistenceRepositories.ts`, `extractionPersistenceOrchestrator.ts`, `ocrAndIndexingHandover.ts`, and `factualQualityEvaluator.ts` (`ISS-EXT-002` remediation module ready to wire).
- **Exact Checksum Anchor:** `CR_002E_BASELINE_MANIFEST.json`.

## 2. Recommended CR-002F Phasing (Requires Explicit Project Owner Decision)

| Phase | Proposed Scope | Budget | Pre-Requisite |
|---|---|---|---|
| **CR-002F Phase 0** | Architecture & Threat Model for Document Intelligence Integration | `USD 0` | Project Owner approval |
| **CR-002F Phase 1** | Close `ISS-EXT-002` (wire `factualQualityEvaluator.ts` into `knowledgeService.ts:559`) & stabilize `ISS-EXT-001` (`PERSIST-019` test determinism) | `USD 0` | Separate authorization to touch `knowledgeService.ts` & frozen test |
| **CR-002F Phase 2** | Live infrastructure prerequisites: Corporate Malware Scanner (Option A), Production OS Sandbox, Storage Rules publication, ratified retention policy | TBD (Governance) | PT Angkasa Pura Indonesia IT/SOC & Security sign-off |
| **CR-002F Phase 3** | Controlled pilot for OCR engine, active knowledge indexing, citation UI, and AI grounding (strictly gated by Phase 2) | TBD (Budget) | Explicit approval; no auto-start |

## 3. Hard Guardrails Inherited by CR-002F

- Never bypass `fileSecurityStatus === 'CLEAN'` or `unifiedSecurityGate.ts`.
- Never treat extracted content as automatically approved, valid, published, or AI-eligible.
- Never fabricate DOCX page numbers, PPTX slide numbers, quotes, or accuracy percentages.
- Never process live corporate documents before real malware scanning and OS-level sandboxing are operational.
- Keep `CR-AEP-001` as a separate proposal unless explicitly authorized.
