# ARFF CORE — CR-002F Phase 0: Integration Roadmap & Dependency Matrix

**Organization:** PT Angkasa Pura Indonesia  
**Airport:** Soekarno-Hatta International Airport (`CGK / WIII`)  
**Phase:** CR-002F Phase 0 — Planning Only (`USD 0`, no code changes)  
**Authorization Status:** Phase 0 `APPROVED` · Phase 1+ **`NOT AUTHORIZED`**

---

## 1. Phased Integration Roadmap

| Phase | Scope | Budget | Code / Infra Changes | Exit Gate |
|---|---|---|---|---|
| **Phase 0** *(Current)* | Final CR-002E audit check, integration architecture, remediation plan, security gates, acceptance criteria, Phase 1 readiness | `USD 0` | **None** (docs only) | Project Owner approves Phase 0 deliverables |
| **Phase 1** *(NOT AUTHORIZED)* | Close `ISS-EXT-002` (wire `factualQualityEvaluator.ts` into `knowledgeService.ts` + nullable `extractionQualityScore`), stabilize `ISS-EXT-001` (`PERSIST-019` determinism), isolated synthetic end-to-end orchestration tests connecting CR-002E modules to `knowledgeEligibility.ts` & `UnconfiguredAiProvider` | `USD 0` | Isolated backend/test changes only; zero UI redesign, zero new deps, zero live DB mutations | `ISS-EXT-001` & `ISS-EXT-002` closed; full regression `PASS`; `tsc` + `vite build` `PASS` |
| **Phase 2** *(NOT AUTHORIZED)* | Infrastructure & Governance Gate: Corporate Malware Scanner confirmation/integration (Option A), Production OS Sandbox (seccomp/cgroups/netns/read-only rootfs), Storage Rules publication, ratified retention policy, SCA gate for `ISS-EXT-003` | TBD (Infra / SOC) | Real security & storage infrastructure | Security & Project Owner sign-off for **non-synthetic** pilot |
| **Phase 3** *(NOT AUTHORIZED)* | Controlled Live Pilot: Real PDF/DOCX extraction (non-production staging), optional OCR engine (`CR-003`), optional `.pptx` enablement, active search/indexing handover, citation UI review | TBD (Pilot) | Controlled staging deployment | Pilot accuracy & security audit with ground truth |
| **Phase 4** *(NOT AUTHORIZED)* | RAG / AI Knowledge Assistant activation (approved LLM provider replacing `UnconfiguredAiProvider`) & separate review of **`CR-AEP-001`** | TBD (AI / Licensing) | External AI API + vector/search index | Privacy, legal, grounding & hallucination evaluation |

## 2. Dependency Matrix

| Capability | Depends On | Current Blocker |
|---|---|---|
| CR-002F Phase 1 (Synthetic E2E + `ISS-EXT-001/002`) | Phase 0 approval + explicit authorization to edit `knowledgeService.ts` & `tests/crAuth002b.persistence.test.ts` | Awaiting Project Owner decision |
| Live PDF/DOCX Document Extraction | Phase 2 (Option A Real Malware Scanner + Production OS Sandbox + Storage Rules) | Scanner `UNVERIFIED`, Sandbox `DEFERRED`, Rules `NOT AUTHORIZED` |
| `.pptx` Upload Enablement | Live PDF/DOCX prerequisites + explicit `shared/storagePolicy.ts` change | `uploadEnabled: false` (`DISABLED`) |
| Actual OCR Processing | Phase 2 + OCR Engine decision (Tesseract / SDK / API) + privacy/budget approval | `DEFERRED` |
| Active Knowledge Indexing / Vector DB | Phase 2 + ratified confidentiality/retention policy + format policy `publishable: true` | `DEFERRED` |
| Live AI Knowledge Assistant Synthesis (RAG) | Active Knowledge Indexing + approved AI provider + privacy/DLP & grounding audit | `UnconfiguredAiProvider` (`NOT AUTHORIZED`) |
| `CR-AEP-001` (Emergency Exercise Planning) | Separate Change Request + verified regulatory/SOP citation layer + AI decision | **`PROPOSED ONLY`** |

## 3. Non-Negotiable Sequencing Rule

No phase may auto-start after the previous phase finishes. Every transition requires explicit written authorization from the Project Owner.
