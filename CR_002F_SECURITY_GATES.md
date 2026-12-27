# ARFF CORE — CR-002F Phase 0: Security Gates & Mandatory Controls

**Organization:** PT Angkasa Pura Indonesia  
**Airport:** Soekarno-Hatta International Airport (`CGK / WIII`)  
**Principle:** **DEFAULT-DENY · FAIL-CLOSED · NO AUTOMATIC BYPASS**

---

## 1. Mandatory Security Gates Across CR-002F Integration

| Gate ID | Applies To | Enforced Condition | Fail-Closed Behavior | Existing Enforcer |
|---|---|---|---|---|
| **SG-01** | Extraction Entry | Valid actor, RBAC permission (`shared/rbac.ts`), airport scope, `auditPersistenceReady === true` | DENY, audit reason logged | `unifiedSecurityGate.ts` |
| **SG-02** | Malware Clearance | Valid CR-002D `ScanResult` (`verdict === 'CLEAN'`, signature `<24h`, matching `documentId + versionId + sha256`, authorized provider, `REAL_SCANNER` required for live files) | `INFECTED`→`BLOCKED`, all others→`QUARANTINED` | `unifiedSecurityGate.ts`, `shared/scannerContract.ts` |
| **SG-03** | Parser Isolation | Child-process isolation (`Inc. 4A`) for synthetic tests; **full OS sandbox (seccomp/cgroups/netns/read-only rootfs)** for live files | DENY (`PRODUCTION_OS_SANDBOX_NOT_READY`) | `parserIsolationService.ts` |
| **SG-04** | Format Policy | Respects `shared/storagePolicy.ts` (`uploadEnabled`, `processingSupported`, `publishable`, `aiSourceEligible`) | `.pptx` upload `DISABLED`; live `.pdf`/`.docx`/`.pptx` publish/AI `false` | `shared/storagePolicy.ts` |
| **SG-05** | Hybrid Persistence | Staged writes (`CONTENT_STAGED` → verify → `COMMITTED` → `READ_BACK_VERIFIED`), server-generated paths, `<=10 MiB` cap, zero public/signed URLs | `FAILED_PARTIAL`, orphan quarantined (no auto-delete) | `extractionPersistenceOrchestrator.ts` |
| **SG-06** | Citation Integrity | Matching `documentId`, `versionId`, `sourceFileSha256`, `blockId`, `quoteText` in source, no fake DOCX page/PPTX slide | DENY citation | `sourceCitationEngine.ts` |
| **SG-07** | Confidentiality & Notes | `null` unclassified denied; `L3_RESTRICTED`/`L4_CONFIDENTIAL` require clearance; PPTX speaker notes excluded from auto-publish/indexing | Redacted (`[REDACTED_*]`) | `sourceCitationEngine.ts`, `extractionPersistenceRepositories.ts` |
| **SG-08** | Search & Eligibility | Active non-historical version (unless explicit historical opt-in with `HISTORIS` badge), `CLEAN` + `APPROVED` + `ACTIVE` + `PUBLISHED` | Excluded from search/assistant | `knowledgeEligibility.ts` |
| **SG-09** | OCR Handover | OCR candidate generation never grants security clearance; quarantined/restricted/actual blocked until Phase 2 | `BLOCKED_SECURITY_CLEARANCE` / `BLOCKED_CONFIDENTIALITY` | `ocrAndIndexingHandover.ts` |
| **SG-10** | AI / RAG Grounding | External LLM blocked behind `UnconfiguredAiProvider`; future provider must receive ONLY `SG-08`-cleared grounded citations, disclose conflicts/history, never execute instructions inside documents | `BLOCKED_PROVIDER_APPROVAL_REQUIRED` | `aiProvider.ts` |

## 2. Explicit Non-Production Boundaries Preserved

- Zero Firestore/Storage Rules publication without separate authorization.
- Zero bypass of `AUTH-FREEZE V1.0`, Google SSO, or RBAC 10 × 18.
- Zero automatic permanent deletion (`PROVISIONAL_NO_AUTO_DELETE`).
