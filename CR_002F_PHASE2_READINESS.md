# ARFF CORE — CR-002F Phase 2 Readiness Assessment

**Organization:** PT Angkasa Pura Indonesia  
**Airport:** Soekarno-Hatta International Airport (`CGK / WIII`)  
**Phase 1 Status:** **`COMPLETED WITH CONDITIONS — NON-PRODUCTION SYNTHETIC ONLY`**  
**Phase 2 Status:** **`NOT AUTHORIZED`** · **Production Readiness:** **`BLOCKED`**

---

## 1. Completed Prerequisites (CR-002F Phase 1)

- `ISS-EXT-001` (`PERSIST-019`) **`CLOSED`** (`20/20` stress runs PASS).
- `ISS-EXT-002` (`knowledgeService.ts:559` hardcoded `0.92`) **`CLOSED`** (`CLEAN_NO_092`, factual evaluator wired).
- Full synthetic E2E pipeline verified (`E2E-F1-001..010`: `10/10 PASS`).
- Full sequential regression **`472/472 PASS`** (`93.09 s`), `tsc --noEmit` PASS, `vite build` PASS, `bun audit --json` = `{}`.

## 2. Mandatory External Gates Blocking Phase 2 (Non-Synthetic Infrastructure)

| Gate | Status | Owner |
|---|---|---|
| Corporate Malware Scanner Confirmation & API (Option A) | `UNVERIFIED` / `DEFERRED` | PT Angkasa Pura Indonesia IT / SOC |
| Production OS Sandbox (seccomp / cgroups / netns / read-only rootfs) | `DEFERRED` | Infrastructure / Security |
| Firebase Storage Security Rules Publication | `NOT AUTHORIZED` | Security / Project Owner |
| Official Retention Policy Ratification | `PROVISIONAL_NO_AUTO_DELETE` | Legal / Governance |
| `ISS-EXT-003` Ongoing Supply-Chain SCA Monitoring | `OPEN` (currently `{}`) | Engineering / Security |
| OCR Engine Selection & Privacy Review (`CR-003`) | `DEFERRED` | Project Owner |
| `.pptx` Upload Policy Enablement | `DISABLED` | Project Owner |
| Active Vector Indexing & AI Provider (`UnconfiguredAiProvider`) | `NOT AUTHORIZED` / `DEFERRED` | Project Owner |
| `CR-AEP-001` | `PROPOSED ONLY` | Project Owner |

## 3. Project Owner Decisions Required

1. Formal acceptance of **CR-002F Phase 1** (`ISS-EXT-001` & `ISS-EXT-002` closed, `ISS-EXT-003` open).
2. Confirmation whether to hold at Phase 1 pending IT/SOC confirmation on Option A real malware scanner & Production OS Sandbox before authorizing **Phase 2**.
