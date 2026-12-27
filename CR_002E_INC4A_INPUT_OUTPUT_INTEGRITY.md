# CR-002E Increment 4A — Input & Output Integrity

## Pre-Spawn Input Integrity (Parent Process)

1. Rejects caller-supplied `executable`, `args`, and `shell` fields (`ISO-009`, `ISO-010`, `ISO-011`).
2. Validates required identity fields (`executionId`, `documentId`, `versionId`, `airportCode`, `auditCorrelationId`) (`ISO-004`).
3. Rejects duplicate `executionId` (`ISO-007`).
4. Runs default-DENY `validateExtractionSecurityContext()` and rejects `isActualDocument: true` (`ISO-014`, `ISO-015`).
5. Validates `inputBytes` is non-empty `Uint8Array` within `policy.maxInputBytes` (`ISO-021`).
6. Validates `sourceFileSha256` format (`SHA256_HEX_REGEX`) and recomputes actual SHA-256 BEFORE spawning (`ISO-030`).

## In-Worker Defense-in-Depth

1. Re-validates `validateExtractionSecurityContext()` and rejects `isActualDocument: true`.
2. Recomputes SHA-256 of decoded `inputBase64` inside the subprocess and rejects mismatch (`CHECKSUM_MISMATCH`).
3. Passes `sourceFileSha256`, `documentId`, `versionId`, `airportCode`, and `auditCorrelationId` directly into the adapter.

## Post-Execution Output Integrity (`ParserOutputValidator`)

Located in `server/services/parserOutputValidator.ts`, run strictly in the **parent** process:

1. **Serialized IPC Size Check:** Rejects responses exceeding `maxOutputBytes` or `maxIpcMessageBytes` (`ISO-022`).
2. **Execution Identity Match:** Verifies `resp.executionId === expectedExecutionId`, `identity.documentId === expectedDocumentId`, `identity.versionId === expectedVersionId`, `identity.sourceFileSha256 === expectedSourceFileSha256` (`ISO-031`).
3. **Schema Version Lock:** Verifies `provenance.extractionSchemaVersion === 'cr-002e-v1.0'` (`ISO-032`).
4. **Canonical Content & Source Reference Validation:** Runs `validateStructuredContent()` on output content and source references (`ISO-034`).
5. **Recomputed Output Checksum:** Calls `computeExpectedOutputChecksum()` and rejects tampered `outputChecksum` (`ISO-033`).
6. **Governance Field Prohibition:** Explicitly rejects output containing `approvalStatus` or `publicationStatus` fields so a parser subprocess cannot spoof approval or publication state.

## No Unsafe Fallback

If the subprocess runtime is unavailable, crashes, times out, or fails validation, `ParserIsolationService` fails closed and never falls back to unsafe in-process parsing (`ISO-040`).
