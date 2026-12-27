# ARFF CORE — CR-002E Increment 5: Confidentiality & Access Control

**Organization:** PT Angkasa Pura Indonesia  
**Airport:** Soekarno-Hatta International Airport (`CGK / WIII`)  
**Environment:** Non-Production Synthetic Only  
**RBAC Baseline:** `shared/rbac.ts` (10 roles × 18 permissions; SHA-256: `217bec49974f713b42149b475c503dbfe36d9a4b5033013ca229c40efed9827d`)  
**Taxonomy:** `shared/documentTaxonomy.ts` (`L1_PUBLIC | L2_INTERNAL | L3_RESTRICTED | L4_CONFIDENTIAL`)

---

## 1. Confidentiality Inheritance & Classification Rules

| Level | `isConfidentialRestricted()` | Operational Citation Access | Knowledge Publication | AI Source |
|---|---|---|---|---|
| `null` (unclassified) | Fail-closed (restricted) | **DENIED** (`CONFIDENTIALITY_UNCLASSIFIED_RESTRICTED`) | **DENIED** | **DENIED** |
| `L1_PUBLIC` | `false` | Allowed if RBAC + scope + CLEAN + APPROVED | Eligible only if format policy allows (currently `false`) | Eligible only if format policy allows (currently `false`) |
| `L2_INTERNAL` | `false` | Allowed if RBAC + scope + CLEAN + APPROVED | Eligible only if format policy allows (currently `false`) | Eligible only if format policy allows (currently `false`) |
| `L3_RESTRICTED` | `true` | Requires explicit `hasRestrictedDocumentClearance: true` | **DENIED** | **DENIED** |
| `L4_CONFIDENTIAL` | `true` | Requires explicit `hasRestrictedDocumentClearance: true` | **DENIED** | **DENIED** |

Unclassified (`null`) documents are **never** widened to `L1_PUBLIC` (`SEC-CIT-028`).

## 2. Redaction Behavior (`authorizeCitationAccess`)

Unauthorized citation reads never leak `rawText`:

| Failure Condition | Returned `displayText` | Reason Code |
|---|---|---|
| Missing actor / invalid role | `[REDACTED_UNAUTHORIZED]` | `ACTOR_UNAUTHORIZED` |
| Missing `documents.read` permission | `[REDACTED_UNAUTHORIZED]` | `RBAC_DOCUMENTS_READ_DENIED` |
| Cross-airport access | `[REDACTED_CROSS_AIRPORT]` | `CROSS_AIRPORT_ACCESS_DENIED` |
| `fileSecurityStatus !== 'CLEAN'` | `[REDACTED_SECURITY_HOLD]` | `SECURITY_STATUS_<status>` |
| Speaker note without restricted clearance | `[REDACTED_SPEAKER_NOTE]` | `SPEAKER_NOTES_ACCESS_RESTRICTED` |
| `null` / `L3_RESTRICTED` / `L4_CONFIDENTIAL` without clearance | `[REDACTED_CONFIDENTIAL_CONTENT]` | `CONFIDENTIALITY_DENIED:<level>` |
| Historical version without `allowHistoricalAccess` | `[HISTORICAL_VERSION_RESTRICTED]` | `HISTORICAL_ACCESS_NOT_REQUESTED` |

## 3. Speaker Notes Isolation

PPTX `SPEAKER_NOTE` blocks are structurally isolated from visible slide content:
- Rejected from operational citation eligibility (`SPEAKER_NOTES_RESTRICTED_NO_AUTO_PUBLISH`).
- Rejected from knowledge publication and AI source eligibility.
- Redacted (`[REDACTED_SPEAKER_NOTE]`) unless the caller carries explicit `hasRestrictedDocumentClearance: true` (`SEC-CIT-029`, `SEC-CIT-032`).

## 4. Baseline Protection

- Zero changes to `shared/rbac.ts`, Firebase Auth, Google SSO, airport scope isolation rules, or Firestore Security Rules.
- No production IAM or clearance policy changes performed.
