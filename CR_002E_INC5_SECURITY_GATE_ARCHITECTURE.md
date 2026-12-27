# ARFF CORE — CR-002E Increment 5: Security Gate Architecture

**Organization:** PT Angkasa Pura Indonesia  
**Airport:** Soekarno-Hatta International Airport (`CGK / WIII`)  
**Environment:** Non-Production Synthetic Only  
**Additional Budget:** USD 0  
**Module:** `server/services/unifiedSecurityGate.ts`  
**SHA-256:** `013620404ad274ea6542b1d1a5d1b844f596a1377219ef2a2d2579e50b3ac8c4`

---

## 1. Design Principle: Default-DENY Unified Security Gate

`evaluateUnifiedExtractionSecurityGate(input)` enforces a single fail-closed authorization boundary before any document extraction may occur. Every failure appends a machine-readable reason code; `authorized` is `true` **only** when `reasons.length === 0`.

Hard-coded invariant outputs:
- `productionReady: false` (type literal `false`)
- `actualDocumentAllowed: false` (type literal `false`)
- `isolatedSyntheticOnly`: `true` only when `!isActualDocument && scan.provenance === 'SYNTHETIC_TEST' && allowSyntheticInIsolatedTest === true`.

## 2. Ordered Verification Gates

| Order | Gate | Canonical Dependency | Fail-Closed Behavior |
|---|---|---|---|
| 1 | Actor Authentication | `SecurityGateActor` | Missing actor/actorId -> `ACTOR_MISSING` |
| 2 | Role Validity & RBAC | `shared/rbac.ts` (`isValidRole`, `getRolePermissions`, `hasPermission`) | Invalid role -> `ACTOR_ROLE_INVALID`; missing permission (default `documents.read`) -> `RBAC_PERMISSION_DENIED:<perm>` |
| 3 | Airport Scope Isolation | `actor.allowedAirportScope` | Missing airport or scope mismatch -> `AIRPORT_SCOPE_DENIED` |
| 4 | Document/Version/Format Binding | `shared/extractionContract.ts` | Empty IDs -> `DOCUMENT_VERSION_BINDING_MISSING`; unsupported format -> `UNSUPPORTED_EXTRACTION_FORMAT` |
| 5 | SHA-256 Integrity | `SHA256_HEX_REGEX` + Node `crypto` | Invalid hex -> `EXPECTED_SHA256_INVALID`; byte digest mismatch -> `FILE_SHA256_MISMATCH` |
| 6 | Audit Persistence Readiness | `auditPersistenceReady` | `false` -> `AUDIT_PERSISTENCE_UNAVAILABLE` |
| 7 | CR-002D Malware Verdict | `shared/scannerContract.ts` | Missing/invalid/non-CLEAN/stale/mismatched/unauthorized provider -> DENY (`QUARANTINED` or `BLOCKED`) |
| 8 | Document Security Status | `FileSecurityStatus` (CR-002C) | Anything other than `'CLEAN'` -> DENY (`BLOCKED` for `BLOCKED`/`INFECTED`, else `QUARANTINED`) |
| 9 | Format & PPTX Upload Policy | `shared/storagePolicy.ts` (`getFormatCapability('.pptx')`) | PPTX blocked unless synthetic double-gated (`!isActualDocument && allowSyntheticPptxInIsolatedTest && allowSyntheticInIsolatedTest && provenance === 'SYNTHETIC_TEST'`) |
| 10 | Parser Isolation & OS Sandbox | `probeRuntimeIsolationCapabilities()` (`parserIsolationService.ts`) | Missing child-process isolation -> `PARSER_ISOLATION_NOT_READY`; any `isActualDocument: true` -> `ACTUAL_DOCUMENT_PROCESSING_BLOCKED` (plus `PRODUCTION_OS_SANDBOX_NOT_READY` if sandbox unavailable) |

## 3. Non-Bypassable Boundaries

- No bypass flag exists for `INFECTED`, `UNSCANNABLE`, missing audit persistence, invalid RBAC, cross-airport access, or SHA-256 mismatch.
- `SYNTHETIC_TEST` verdicts are strictly rejected for `isActualDocument: true` (`SYNTHETIC_VERDICT_FORBIDDEN_FOR_ACTUAL_DOCUMENT`).
- Even a `CLEAN` verdict from `REAL_SCANNER` cannot authorize `isActualDocument: true` during Increment 5 because `ACTUAL_DOCUMENT_PROCESSING_BLOCKED` is unconditionally enforced.
- Verified by `SEC-CIT-001` through `SEC-CIT-020`, `SEC-CIT-039`, and `SEC-CIT-040` (`PASS`).
