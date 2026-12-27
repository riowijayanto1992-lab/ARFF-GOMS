# ARFF CORE — CR-002F Phase 0: Acceptance Criteria

**Organization:** PT Angkasa Pura Indonesia  
**Airport:** Soekarno-Hatta International Airport (`CGK / WIII`)

---

## 1. Phase 0 Acceptance Criteria (Planning Only — Current Gate)

| ID | Criterion | Verification Method | Phase 0 Status |
|---|---|---|---|
| **AC-P0-01** | CR-002E Baseline V1.0 manifest verified (`30 / 30` exact SHA-256 matches) | Automated Node SHA-256 check against `CR_002E_BASELINE_MANIFEST.json` | **`PASS`** (`30/30 OK`) |
| **AC-P0-02** | Integration architecture covers Document Mgmt, Regulatory, SOP/Knowledge, Search, AI Assistant, OCR, Indexing/RAG & `CR-AEP-001` | `CR_002F_ARCHITECTURE.md` | **`PASS`** |
| **AC-P0-03** | Roadmap & dependency matrix sequenced without auto-start | `CR_002F_INTEGRATION_ROADMAP.md` | **`PASS`** |
| **AC-P0-04** | Concrete remediation plan for `ISS-EXT-001`, `ISS-EXT-002`, `ISS-EXT-003` grounded in exact lines | `CR_002F_REMEDIATION_PLAN.md` | **`PASS`** |
| **AC-P0-05** | Mandatory security gates (`SG-01..SG-10`) enforce default-DENY & fail-closed | `CR_002F_SECURITY_GATES.md` | **`PASS`** |
| **AC-P0-06** | Zero source code, UI/UX, DB, IAM, RBAC, dependency, or `bun.lock` changes | Checksum check (`bun.lock`, `package.json`, `knowledgeService.ts` unchanged) | **`PASS`** |
| **AC-P0-07** | Additional budget **`USD 0`**; Phase 1+ remains **`NOT AUTHORIZED`** | Governance verification | **`PASS`** |

## 2. Phase 1 Acceptance Criteria (Future — `NOT AUTHORIZED`)

- `ISS-EXT-001` closed: `PERSIST-019` passes `20/20` consecutive stress runs with deterministic failure targeting.
- `ISS-EXT-002` closed: literal `0.92` removed from `knowledgeService.ts:559`, replaced with `null` / factual indicators from `factualQualityEvaluator.ts`, backward-compatible with legacy jobs.
- Isolated synthetic E2E pipeline tests connect `unifiedSecurityGate` → `parserIsolationService` → adapters → `ExtractionPersistenceOrchestrator` → `sourceCitationEngine` → `knowledgeEligibility` → `UnconfiguredAiProvider` with zero live Firestore/Storage mutations.
- Full sequential regression (`>462` tests), `tsc --noEmit`, `vite build`, and `bun audit --json` all `PASS`.

## 3. Phase 2–4 Pre-Production Acceptance Gates (Future — `BLOCKED`)

- Official PT Angkasa Pura Indonesia confirmation + live integration test of Option A Corporate Malware Scanner (with signature freshness monitoring).
- Verified Production OS Sandbox passing syscall/memory/CPU/network/filesystem escape tests.
- Published & audited Storage Rules + ratified corporate retention schedule.
- Ground-truth accuracy benchmark approved by ARFF subject-matter experts before activating OCR, live indexing, or generative AI synthesis.
