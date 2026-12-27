# CR-002E Increment 4A — Test Matrix (`ISO-001`..`ISO-040`)

**File:** `tests/cr002e.parserIsolation.test.ts`  
**Command:** `NODE_ENV=test npx tsx --test --test-reporter=spec tests/cr002e.parserIsolation.test.ts`  
**Actual Result:** **`40 / 40 PASS`**, `0 FAIL`, `0 SKIPPED`, `duration_ms: 50973.88 ms` (`50.97 s`).

| Test ID | Description | Status | Duration (ms) |
|---|---|---|---|
| ISO-001 | Probes actual runtime capabilities honestly without inflating sandbox readiness | PASS | 92.27 |
| ISO-002 | Executes controlled subprocess startup and verifies `exitCode=0` & cleanup | PASS | 2878.60 |
| ISO-003 | Accepts valid execution request bound to document, version, and sha256 | PASS | 336.13 |
| ISO-004 | Rejects invalid/incomplete execution request prior to spawning | PASS | 1.40 |
| ISO-005 | Records complete successful execution lifecycle states | PASS | 2779.77 |
| ISO-006 | Records failed execution lifecycle cleanly for corrupted input | PASS | 2743.27 |
| ISO-007 | Rejects duplicate `executionId` and ignores duplicate IPC completion messages | PASS | 5252.98 |
| ISO-008 | Handles unexpected subprocess crash cleanly with cleanup | PASS | 314.34 |
| ISO-009 | Rejects arbitrary `executable` field from caller | PASS | 0.97 |
| ISO-010 | Rejects arbitrary CLI `args` field from caller | PASS | 0.83 |
| ISO-011 | Prevents shell injection by forbidding `shell` option | PASS | 0.51 |
| ISO-012 | Enforces strict environment allowlist on subprocess env builder | PASS | 0.26 |
| ISO-013 | Excludes sensitive credentials/tokens inside actual running subprocess | PASS | 325.43 |
| ISO-014 | Rejects unauthorized execution context (default-DENY) | PASS | 0.95 |
| ISO-015 | Rejects actual corporate document execution | PASS | 0.57 |
| ISO-016 | Enforces hard wall-clock execution timeout | PASS | 270.29 |
| ISO-017 | Terminates hanging subprocess gracefully with `SIGTERM` | PASS | 1209.20 |
| ISO-018 | Escalates to forced `SIGKILL` when subprocess ignores `SIGTERM` | PASS | 1610.97 |
| ISO-019 | Verifies subprocess exit and collects factual RSS/CPU telemetry on completion | PASS | 2768.32 |
| ISO-020 | Rejects late output after timeout deadline | PASS | 268.26 |
| ISO-021 | Enforces maximum input byte size before spawning subprocess | PASS | 0.72 |
| ISO-022 | Rejects oversized IPC output from subprocess | PASS | 360.20 |
| ISO-023 | Enforces bounded concurrency across overlapping executions | PASS | 5157.65 |
| ISO-024 | Enforces FIFO queue capacity and returns backpressure error | PASS | 5177.18 |
| ISO-025 | Supports `AbortSignal` cancellation and cleans up temp directory | PASS | 154.03 |
| ISO-026 | Documents memory protection honestly (Node heap cap != OS cgroup memory hard limit) | PASS | 122.23 |
| ISO-027 | Documents CPU protection honestly (wall-clock timeout != OS cgroup CPU quota) | PASS | 85.23 |
| ISO-028 | Verifies in-worker `fetch` block while honestly flagging OS network namespace gap | PASS | 400.66 |
| ISO-029 | Documents filesystem isolation gap honestly (dedicated tmpdir != OS mount sandbox) | PASS | 87.49 |
| ISO-030 | Verifies actual input SHA-256 before spawning subprocess | PASS | 0.59 |
| ISO-031 | Preserves exact `documentId` and `versionId` binding through subprocess boundary | PASS | 2651.69 |
| ISO-032 | Rejects subprocess output with invalid schema version | PASS | 2749.21 |
| ISO-033 | Rejects subprocess output with tampered `outputChecksum` | PASS | 2946.67 |
| ISO-034 | Rejects subprocess output containing invalid source reference | PASS | 2857.10 |
| ISO-035 | Runs synthetic PDF extraction successfully inside isolated OS subprocess | PASS | 2762.00 |
| ISO-036 | Runs synthetic DOCX extraction successfully inside isolated OS subprocess | PASS | 389.04 |
| ISO-037 | Preserves PDF physical page index and displayed page labels through isolation | PASS | 2898.35 |
| ISO-038 | Preserves DOCX structural locators without fake page numbers through isolation | PASS | 410.84 |
| ISO-039 | Synthetic isolated execution cannot authorize actual documents or PPTX upload | PASS | 0.83 |
| ISO-040 | Forbids unsafe in-process fallback when security context denies synthetic bypass | PASS | 0.43 |

## Notable Issues Found & Fixed During Test Run

Before fixes, `37/40` passed (`ISO-017`, `ISO-018`, `ISO-022` failed):
1. **`ISO-017` / `ISO-018`:** `tsx/dist/cli.mjs` spawned a wrapper grandchild process that masked `SIGTERM`, and `250–300 ms` timeout fired before worker startup finished. **Fixed** by switching to `node --import <tsx/dist/esm/index.mjs>` (direct child PID) and setting test `timeoutMs: 1200`.
2. **`ISO-022`:** Synchronous `process.exit(0)` after `process.send()` dropped the ~250 KB IPC message before flush. **Fixed** by adding `onSent` callback inside `sendResponse()` and exiting only after IPC flush callback executes.
