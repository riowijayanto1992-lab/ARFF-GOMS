# ARFF CORE — CR-002E Increment 5: Test Matrix (`SEC-CIT-001..SEC-CIT-040`)

**Organization:** PT Angkasa Pura Indonesia  
**Airport:** Soekarno-Hatta International Airport (`CGK / WIII`)  
**Test File:** `tests/cr002e.securityCitation.test.ts`  
**SHA-256:** `f758994d3e8ca57ad03903e07a48910e1fa023895be08fc3dee94b72115c725c`  
**Command:** `NODE_ENV=test npx tsx --test --test-reporter=spec tests/cr002e.securityCitation.test.ts`  
**Actual Result:** `40 / 40 PASS` (`0 fail`, `0 skipped`, `0 cancelled`, `5.52 s` duration)

| ID | Category | Verified Behavior | Result | Duration |
|---|---|---|---|---|
| `SEC-CIT-001` | Gate / RBAC | Allows valid authorized synthetic request when every security gate check passes | PASS | 85.57 ms |
| `SEC-CIT-002` | Gate / RBAC | Denies missing actor (default-DENY) | PASS | 92.12 ms |
| `SEC-CIT-003` | Gate / RBAC | Denies actor lacking required RBAC permission | PASS | 101.02 ms |
| `SEC-CIT-004` | Gate / Scope | Denies cross-airport access outside actor allowedAirportScope | PASS | 118.16 ms |
| `SEC-CIT-005` | Gate / RBAC | Denies invalid role string | PASS | 87.52 ms |
| `SEC-CIT-006` | Malware | Rejects missing scanner verdict fail-closed as QUARANTINED | PASS | 89.06 ms |
| `SEC-CIT-007` | Malware | Rejects invalid unknown scanner verdict value | PASS | 86.42 ms |
| `SEC-CIT-008` | Malware | Rejects expired/stale scanner signature verdict (>= 24h) | PASS | 84.41 ms |
| `SEC-CIT-009` | Malware | Allows aging verdict between 12h and 24h with explicit warning | PASS | 125.07 ms |
| `SEC-CIT-010` | Binding | Rejects verdict documentId mismatch | PASS | 93.65 ms |
| `SEC-CIT-011` | Binding | Rejects verdict versionId mismatch (prior version clearance invalid) | PASS | 89.38 ms |
| `SEC-CIT-012` | Binding | Rejects verdict SHA-256 mismatch and file byte hash mismatch | PASS | 193.80 ms |
| `SEC-CIT-013` | Malware | Blocks INFECTED verdict permanently as BLOCKED | PASS | 109.45 ms |
| `SEC-CIT-014` | Malware | Quarantines UNSCANNABLE verdict fail-closed | PASS | 84.32 ms |
| `SEC-CIT-015` | Malware | Fails closed on SCANNER_UNAVAILABLE, TIMEOUT, and SCAN_FAILED verdicts | PASS | 263.36 ms |
| `SEC-CIT-016` | Malware | Rejects unauthorized scanner provider identity | PASS | 109.37 ms |
| `SEC-CIT-017` | Governance | Forbids synthetic verdict from clearing actual corporate documents | PASS | 87.70 ms |
| `SEC-CIT-018` | Governance | Blocks actual documents even with CLEAN REAL_SCANNER verdict when OS sandbox is not ready | PASS | 89.58 ms |
| `SEC-CIT-019` | Audit | Fails closed when audit persistence is unavailable | PASS | 83.52 ms |
| `SEC-CIT-020` | Isolation | Fails closed when parser isolation readiness is false | PASS | 85.95 ms |
| `SEC-CIT-021` | Citation PDF | Validates canonical PDF citation bound to page, block, version, sha256, and quote | PASS | 2327.90 ms |
| `SEC-CIT-022` | Citation PDF | Rejects fictitious PDF page number beyond document pageCount | PASS | 8.55 ms |
| `SEC-CIT-023` | Citation DOCX | Validates DOCX structural citation (section, headingHierarchy, paragraph, table) | PASS | 46.18 ms |
| `SEC-CIT-024` | Citation DOCX | Rejects fabricated DOCX pageNumber and fictitious table row index | PASS | 4.64 ms |
| `SEC-CIT-025` | Citation PPTX | Validates PPTX visible slide citation and speaker note citation distinctly | PASS | 15.94 ms |
| `SEC-CIT-026` | Citation PPTX | Rejects fictitious PPTX slide number and ungrounded quote text | PASS | 6.24 ms |
| `SEC-CIT-027` | Citation | Rejects orphan blockId and provenance mismatch in citation validation | PASS | 5.29 ms |
| `SEC-CIT-028` | Confidentiality | Enforces confidentiality inheritance and blocks unclassified null from widening | PASS | 0.42 ms |
| `SEC-CIT-029` | Confidentiality | Redacts restricted content and speaker notes from unauthorized citation access | PASS | 0.35 ms |
| `SEC-CIT-030` | Eligibility | Denies operational citation on quarantined, blocked, or unapproved documents | PASS | 0.23 ms |
| `SEC-CIT-031` | Versioning | Distinguishes superseded/archived historical citations and tags historicalOnly | PASS | 0.14 ms |
| `SEC-CIT-032` | Notes | Blocks speaker notes from auto-publication, operational citation, and AI source | PASS | 0.12 ms |
| `SEC-CIT-033` | Lifecycle | Extraction success NEVER alters approvalStatus or publicationStatus | PASS | 0.41 ms |
| `SEC-CIT-034` | Lifecycle | Extraction failure never yields publishable or citation-eligible record | PASS | 0.19 ms |
| `SEC-CIT-035` | Lifecycle | Rejects duplicate extractionId and late result after timeout | PASS | 0.18 ms |
| `SEC-CIT-036` | Lifecycle | Version replacement resets clearance and invalidates prior extraction eligibility | PASS | 0.33 ms |
| `SEC-CIT-037` | Audit | Audit write failure fails closed without mutating lifecycle state | PASS | 0.22 ms |
| `SEC-CIT-038` | Eligibility | Enforces strict publication & AI source eligibility (format policies respected) | PASS | 0.17 ms |
| `SEC-CIT-039` | Governance | Keeps actual document processing blocked and PPTX upload disabled | PASS | 1.43 ms |
| `SEC-CIT-040` | Safety | Forbids unsafe production fallback when isolation or security fails | PASS | 103.88 ms |
