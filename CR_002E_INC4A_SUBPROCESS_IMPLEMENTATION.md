# CR-002E Increment 4A — Subprocess Implementation

**Zero New npm Dependencies · Direct Child PID Execution (No Wrapper Grandchild)**

## Module Inventory

| File | Role | Key Exports |
|---|---|---|
| `server/services/parserIsolationContracts.ts` | Shared types, policy defaults, env allowlist, error class | `DEFAULT_PARSER_RESOURCE_POLICY`, `ALLOWED_SUBPROCESS_ENV_KEYS`, `buildSanitizedSubprocessEnv()`, `ParserExecutionError`, IPC types |
| `server/services/parserOutputValidator.ts` | Strict output & integrity verifier in parent process | `ParserOutputValidator.validate()`, `computeExpectedOutputChecksum()` |
| `server/services/parserIsolationWorker.ts` | Server-controlled subprocess entry point | Dispatches `PDFExtractionAdapter` / `DOCXExtractionAdapter`; refuses PPTX & actual docs; flushes IPC before exit |
| `server/services/parserIsolationService.ts` | Capability probe, subprocess manager, orchestrator, runner, service | `probeRuntimeIsolationCapabilities()`, `ParserSubprocessManager`, `ParserExecutionOrchestrator`, `IsolatedParserRunner`, `ParserIsolationService` |
| `tests/cr002e.parserIsolation.test.ts` | Real subprocess verification suite | `ISO-001` through `ISO-040` |

## Why `node --import <tsx-esm-loader>` Replaced `tsx/dist/cli.mjs`

During empirical verification (`ISO-017`, `ISO-018`), spawning `node node_modules/tsx/dist/cli.mjs parserIsolationWorker.ts` introduced a `tsx` CLI wrapper process that spawned a grandchild Node process. That wrapper masked `SIGTERM` signal reporting (`exitSignal: null`) and delayed worker startup.

Switching to:
```ts
node --max-old-space-size=512 --import file://.../node_modules/tsx/dist/esm/index.mjs parserIsolationWorker.ts
```
ensures:
1. The worker script executes directly inside the spawned child PID (no intermediate CLI wrapper).
2. `process.kill(-pid, 'SIGTERM')` and `SIGKILL` escalation deliver deterministic exit signals (`exitSignal === 'SIGTERM'` in `ISO-017`, `exitSignal === 'SIGKILL'` in `ISO-018`).
3. `stdio: ['ignore', 'ignore', 'pipe', 'ipc']` isolates stdin/stdout from raw document leakage.

## IPC Flush Reliability Fix

During `ISO-022` (`oversized_output`, ~250 KB JSON), calling `process.exit(0)` immediately after `process.send(payload)` closed the IPC channel before the large message flushed. Updating `sendResponse(payload, onSent)` to invoke `process.send(payload, () => onSent?.())` guarantees every response (`PARSE_COMPLETE`, `PARSE_ERROR`, probes, and `duplicate_complete`) finishes sending before exit.

## Default Resource Policy (`DEFAULT_PARSER_RESOURCE_POLICY`)

| Field | Value |
|---|---|
| `maxOldSpaceSizeMb` | `512` |
| `maxConcurrentExecutions` | `2` |
| `maxQueueSize` | `4` |
| `timeoutMs` | `10_000` |
| `gracefulKillTimeoutMs` | `500` |
| `maxInputBytes` | `20 * 1024 * 1024` (20 MB) |
| `maxOutputBytes` | `10 * 1024 * 1024` (10 MB) |
| `maxIpcMessageBytes` | `12 * 1024 * 1024` (12 MB) |
| `maxRetries` | `0` |

## Subprocess Environment Allowlist

`ALLOWED_SUBPROCESS_ENV_KEYS`: `PATH`, `HOME`, `TMPDIR`, `TEMP`, `TMP`, `LANG`, `LC_ALL`, `NODE_ENV`, `TZ`, `SYSTEMROOT`.  
All other variables (secrets, tokens, API keys, service account credentials) are stripped by `buildSanitizedSubprocessEnv()`.

## Test-Only Fault Hooks

`__testFaultMode` hooks in `parserIsolationWorker.ts` (`hang`, `ignore_sigterm`, `crash`, `duplicate_complete`, `late_output`, `oversized_output`, `bad_schema`, `bad_checksum`, `bad_source_ref`, `env_probe`, `network_probe`, `sleep_then_ok`) are strictly gated by:
```ts
process.env.NODE_ENV === 'test' &&
msg.securityContext?.isActualDocument === false &&
!!msg.__testFaultMode
```
They cannot activate outside test mode or on actual documents.
