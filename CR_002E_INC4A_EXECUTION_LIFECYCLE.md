# CR-002E Increment 4A — Execution Lifecycle

## Lifecycle States (`ParserExecutionState`)

`CREATED` → `VALIDATING` → `STARTING` → `RUNNING` → terminal state (`COMPLETED` | `FAILED` | `TIMED_OUT` | `CANCELLED`) → `TERMINATED` (when force-stopped) → `CLEANED_UP`.

Every execution records `stateHistory: ParserExecutionState[]` inside `ParserExecutionTelemetry`.

## Termination Reasons (`ParserTerminationReason`)

- `NONE` — initial state before exit
- `COMPLETED` — valid IPC `PARSE_COMPLETE` passed `ParserOutputValidator` and worker exited cleanly
- `PARSER_ERROR` — worker returned sanitized `PARSE_ERROR`
- `INVALID_OUTPUT` — IPC output failed schema, identity, checksum, or governance validation
- `IPC_LIMIT_EXCEEDED` — serialized IPC output exceeded `maxOutputBytes` or `maxIpcMessageBytes`
- `TIMEOUT_GRACEFUL` — deadline hit; subprocess exited on `SIGTERM` within `gracefulKillTimeoutMs`
- `TIMEOUT_FORCED` — deadline hit; subprocess ignored `SIGTERM` and was killed with `SIGKILL`
- `CANCELLED` — `AbortSignal` triggered stop and cleanup
- `UNEXPECTED_EXIT` — child crashed/exited before returning valid IPC output or spawn failed
- `SECURITY_REJECTED` — rejected by orchestrator before spawning subprocess

## Duplicate & Late Message Handling

- `handlingIpcResult` lock flag prevents the race between `child.on('message')`, `child.on('exit')`, `timeoutTimer`, and `onAbort`.
- Duplicate `executionId` rejected pre-spawn with `PARSER_DUPLICATE_EXECUTION_ID` (`ISO-007`).
- Duplicate `PARSE_COMPLETE` IPC messages increment `duplicateCompletionRejected` and are ignored (`ISO-007`).
- Messages arriving after timeout or cancellation increment `lateOutputRejected` and are ignored (`ISO-020`).

## Cleanup & Telemetry

- On every exit path (`COMPLETED`, `FAILED`, `TIMED_OUT`, `CANCELLED`), `finishCleanup()`:
  1. Clears `timeoutTimer`
  2. Detaches `AbortSignal` listener
  3. Verifies `tmpDir` starts with `path.resolve(os.tmpdir()) + path.sep` and removes it with `fs.rmSync(resolved, { recursive: true, force: true })`
  4. Records `cleanedUp = !fs.existsSync(resolved)` and appends `'CLEANED_UP'` to `stateHistory`.
- Telemetry records `executionId`, `parserType`, `finalState`, `stateHistory`, `terminationReason`, `durationMs`, `exitCode`, `exitSignal`, `timedOut`, `inputByteCount`, `outputByteCount`, `peakRssBytes`, `cpuUserMs`, `cpuSystemMs`, `cleanedUp`, `duplicateCompletionRejected`, `lateOutputRejected`, `limitViolated`, `auditCorrelationId`.
