# CR-002E Increment 4 — Subprocess Integration

## Shared Increment 4A Architecture Reused

`PPTXExtractionAdapter` executes through the **exact same** shared subprocess pipeline built in Increment 4A — zero parallel bypass paths exist:

1. `ParserIsolationService`
2. `IsolatedParserRunner`
3. `ParserExecutionOrchestrator`
4. `ParserSubprocessManager`
5. `ParserOutputValidator`
6. `parserIsolationWorker.ts`

## Synthetic-Only Double-Gate Dispatch

To preserve `shared/storagePolicy.ts` (`uploadEnabled: false`, `processingSupported: false`) AND keep `ISO-039` passing unchanged, PPTX dispatch requires **all five** conditions simultaneously at **both** the parent orchestrator (`parserIsolationService.ts`) and child worker (`parserIsolationWorker.ts`):

1. `process.env.NODE_ENV === 'test'`
2. `allowSyntheticPptxInIsolatedTest === true`
3. `securityContext.isActualDocument === false`
4. `securityContext.scannerProvenance === 'SYNTHETIC_TEST'`
5. `securityContext.allowSyntheticInIsolatedTest === true`

Any request missing any condition fails closed with `PPTX_UPLOAD_AND_PROCESSING_DISABLED` (`PPTX-039`, `PPTX-040`, `ISO-039`).

## Verified Subprocess Guarantees

- `shell: false`, server-controlled worker entry point, strict env allowlist.
- Pre-spawn and in-worker SHA-256 verification.
- Bounded IPC (`12 MB`), output validator (`cr-002e-v1.0`, identity, `outputChecksum`, no `approvalStatus`/`publicationStatus`).
- Hard wall-clock timeout + `SIGTERM`→`SIGKILL` escalation + temp dir cleanup (`PPTX-037`).
- Tampered `outputChecksum` rejected (`PPTX-038`).
- Successful end-to-end synthetic PPTX extraction (`PPTX-036`: `finalState: COMPLETED`, `exitCode: 0`, `cleanedUp: true`).
