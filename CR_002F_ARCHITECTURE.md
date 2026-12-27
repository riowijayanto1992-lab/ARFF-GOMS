# ARFF CORE — CR-002F Phase 0: Document Intelligence Integration Architecture

**Organization:** PT Angkasa Pura Indonesia  
**Airport:** Soekarno-Hatta International Airport (`CGK / WIII`)  
**Phase:** CR-002F Phase 0 — **Planning & Documentation Only**  
**Source Baseline:** CR-002E Document Extraction Baseline V1.0 (`30 / 30` manifest SHA-256 verified)  
**Environment:** Non-Production Synthetic Only · **Additional Budget:** **`USD 0`**  
**Phase 1+ Status:** **`NOT AUTHORIZED`** · **Production Readiness:** **`BLOCKED`**

---

## 1. End-to-End Logical Integration Flow (Target Architecture — Not Yet Wired)

```text
[Upload / Governance Layer]
  documentService.ts | regulatoryService.ts | sopService.ts
          |
          v  (Default-DENY Security Gate + CR-002D Malware Verdict)
[Security & Isolation Boundary]
  unifiedSecurityGate.ts -> parserIsolationService.ts (OS Sandbox REQUIRED before live files)
          |
          v  (CR-002E Extraction Baseline V1.0 — cr-002e-v1.0)
[Format Extraction Adapters]
  pdfExtractionAdapter.ts | docxExtractionAdapter.ts | pptxExtractionAdapter.ts (upload DISABLED)
          |
          +--> factualQualityEvaluator.ts (ISS-EXT-002 target replacement — zero hardcoded 0.92)
          +--> ocrAndIndexingHandover.ts -> OCR Queue Contract (NO OCR engine yet; DEFERRED)
          |
          v  (Staged Hybrid Persistence — non-atomic, read-back verified)
[Hybrid Storage Tier]
  Firestore Metadata Repo (bounded)  <-->  Private Object Storage (full JSON, server paths, SHA-256)
          |
          v  (5-Stage Eligibility Separation + CR-002C 5-Dimension Lifecycle)
[Citation & Knowledge Eligibility Layer]
  sourceCitationEngine.ts + knowledgeEligibility.ts (evaluateKnowledgeSourceEligibility)
          |
          +--> Intelligent Search (deterministic keyword/filter over eligible active chunks)
          +--> Regulatory / SOP Comparison (comparisonService.ts — version-bound citations)
          +--> AI Knowledge Assistant (aiProvider.ts — currently UnconfiguredAiProvider, BLOCKED)
          +--> Future Proposal: CR-AEP-001 (Emergency Exercise Planning — PROPOSED ONLY)
```

## 2. Module-by-Module Integration Mapping

| Existing ARFF CORE Module | CR-002E Frozen Module(s) to Integrate | Data / Contract Boundary | Current State |
|---|---|---|---|
| **Document Management** (`documentService.ts`) | `unifiedSecurityGate.ts`, `extractionLifecycleAdapter.ts`, `extractionPersistenceOrchestrator.ts` | Trigger extraction **only** when `fileSecurityStatus === 'CLEAN'` and valid CR-002D `ScanResult` binds `documentId + versionId + sha256`. Updates `processingStatus` only (never auto-approves/publishes). | Not wired (`BLOCKED` for live files) |
| **Regulatory Library** (`regulatoryService.ts`) | `pdfExtractionAdapter.ts`, `docxExtractionAdapter.ts`, `sourceCitationEngine.ts` | Preserves regulatory validity (`ACTIVE` vs `SUPERSEDED`/`REVOKED`/`EXPIRED`) and binds PDF physical pages / DOCX structural locators (`no fake DOCX page numbers`). Historical citations require opt-in and carry `HISTORIS` badge. | Not wired (manual text flow intact) |
| **SOP & Technical Knowledge** (`sopService.ts`, `knowledgeService.ts`) | `factualQualityEvaluator.ts`, `ocrAndIndexingHandover.ts`, `extractionPersistenceContracts.ts` | Replaces legacy `extractionQualityScore: 0.92` (`knowledgeService.ts:559`, `ISS-EXT-002`) with nullable/factual indicators once Phase 1 is authorized. Keeps PPTX speaker notes excluded from auto-publication. | Not wired (`ISS-EXT-002` `OPEN`) |
| **Intelligent Search** (`knowledgeService.ts` + `knowledgeEligibility.ts`) | `sourceCitationEngine.ts`, `evaluateKnowledgeIndexingHandover()` | Every search hit must pass `evaluateKnowledgeSourceEligibility()` **and** `authorizeCitationAccess()` (RBAC, airport scope, confidentiality, CLEAN security status, version validity). Zero leakage of redacted text in snippets. | Deterministic text search only; vector/semantic search `DEFERRED` |
| **AI Knowledge Assistant** (`aiProvider.ts` — `UnconfiguredAiProvider`) | `sourceCitationEngine.ts` (`citationEligible`), `ocrAndIndexingHandover.ts` | Accepts **only** verified, grounded, active `VerifiedCitation[]` with exact quotes from source blocks. Must disclose historical or conflicting sources. External LLM stays `BLOCKED_PROVIDER_APPROVAL_REQUIRED`. | `UnconfiguredAiProvider` active (`NOT AUTHORIZED`) |
| **OCR Readiness** (Future CR-003 / Phase 3) | `generateOcrHandoverRecords()` (`ocrAndIndexingHandover.ts`) | Consumes `OcrHandoverRecord` queue for `IMAGE_ONLY_PDF`, `MIXED_CONTENT_PAGE`, `EMPTY_EXTRACTION`, `IMAGE_PLACEHOLDER`, `UNKNOWN`. OCR output must re-enter extraction validation & never bypass security clearance. | Contract ready; engine `DEFERRED` |
| **Knowledge Indexing / RAG** (Future Phase 3) | `evaluateKnowledgeIndexingHandover()` | Separates persisted metadata from active indexing (`indexed: false`). Vector store / embeddings only consume `ELIGIBLE_HANDOVER_READY_NOT_INDEXED` chunks after format policy update. | Contract ready; vector DB/embeddings `DEFERRED` |
| **`CR-AEP-001` (Future Proposal)** | `sourceCitationEngine.ts`, `regulatoryService.ts`, `exerciseService.ts` | Grounded future emergency exercise scenario planning referencing verified published SOP/ARFF regulations with traceable citations. Must NOT alter current Emergency Exercise menu without separate CR approval. | **`PROPOSED ONLY` — NOT AUTHORIZED** |

## 3. Architectural Non-Negotiables

1. **Five-Stage Separation:** `Extracted` ≠ `Validated Ref` ≠ `Citation Eligible` ≠ `Knowledge Published` ≠ `AI Source Eligible`.
2. **Non-Atomic Hybrid Persistence:** Firestore and Private Object Storage require staged commits (`CONTENT_STAGED` → verify → `COMMITTED` → `READ_BACK_VERIFIED`) with orphan quarantine (`PROVISIONAL_NO_AUTO_DELETE`).
3. **Zero Fabricated Grounding:** No invented DOCX page numbers, no invented PPTX slide numbers, no ungrounded quotes, and no hardcoded `0.92` quality score.
4. **Baseline Preservation:** `AUTH-FREEZE V1.0`, `shared/rbac.ts`, `shared/storagePolicy.ts`, and `CR-002E Baseline V1.0` remain unchanged during Phase 0.
