# CR-002E Increment 4A — Isolation Architecture

**Organization:** PT Angkasa Pura Indonesia — Soekarno-Hatta International Airport (`CGK / WIII`)  
**Application:** ARFF CORE (Non-Production · Synthetic Only · USD 0)

## Architectural Choice: Dedicated OS Subprocess (Option B)

```
Caller (server / test)
  │
  ▼
ParserIsolationService
  │
  ▼
IsolatedParserRunner (frozen ParserResourcePolicy)
  │
  ▼
ParserExecutionOrchestrator
  ├─ Rejects caller-supplied executable / args / shell
  ├─ Validates identity fields & format capability (PPTX denied)
  ├─ Rejects duplicate executionId
  ├─ Default-DENY validateExtractionSecurityContext() + blocks isActualDocument=true
  ├─ Validates input size & recomputes SHA-256 BEFORE spawn
  └─ Enforces bounded concurrency (2) & FIFO queue cap (4) with backpressure
  │
  ▼
ParserSubprocessManager
  ├─ Creates per-execution temp dir (/tmp/arff-parser-<safeId>-*, chmod 0o700)
  ├─ Builds sanitized env allowlist (ALLOWED_SUBPROCESS_ENV_KEYS)
  ├─ Spawns direct child PID:
  │    node --max-old-space-size=<N> --import file://.../tsx/dist/esm/index.mjs parserIsolationWorker.ts
  │    (shell: false, detached: true, stdio: ['ignore', 'ignore', 'pipe', 'ipc'])
  ├─ Wall-clock timeout timer + AbortSignal listener + SIGTERM → SIGKILL process group kill
  └─ Bounded IPC size check + ParserOutputValidator (schema, identity, checksum, no governance fields)
  │
  ▼  (IPC channel — strictly structured JSON)
parserIsolationWorker.ts (Dedicated OS Subprocess)
  ├─ Defense-in-depth globalThis.fetch override (throws ExtractionError)
  ├─ Defense-in-depth security context check + isActualDocument block
  ├─ Re-verifies input SHA-256 inside subprocess
  ├─ Dispatches ONLY to PDFExtractionAdapter or DOCXExtractionAdapter (refuses PPTX)
  └─ Flushes response via process.send(payload, () => process.exit(code))
```

## Key Security Boundaries & Non-Claims

| Boundary | Implemented Layer | NOT Claimed To Be |
|---|---|---|
| Crash & memory fault containment | Dedicated OS subprocess PID (`detached: true`) | Not a VM or seccomp-bpf sandbox |
| Command injection resistance | Server-controlled entry point, `shell: false`, caller `executable`/`args`/`shell` rejected | N/A |
| Secret exposure reduction | Strict env allowlist (`PATH`, `HOME`, `TMPDIR`, `TEMP`, `TMP`, `LANG`, `LC_ALL`, `NODE_ENV`, `TZ`, `SYSTEMROOT`) | Not kernel credential namespace isolation |
| Network egress guard | In-worker `globalThis.fetch` block | **Not** OS network namespace / firewall isolation |
| Filesystem hygiene | Dedicated `0o700` tmpdir as `cwd`, path confinement check, guaranteed `rmSync` cleanup | **Not** chroot / mount namespace / read-only rootfs |
| Memory cap | `--max-old-space-size=512` (V8 heap) + telemetry | **Not** OS cgroup total-RSS hard limit |
| CPU / hang cap | Wall-clock timer + `SIGTERM`→`SIGKILL` process group kill | **Not** OS cgroup CPU quota |
| No unsafe fallback | `PARSER_SUBPROCESS_UNAVAILABLE` thrown; in-process fallback forbidden | N/A |

## Preserved Baselines

- `AUTH-FREEZE V1.0`, Google SSO, Persistent Firestore, `storage.rules` untouched.
- `shared/storagePolicy.ts` untouched (`.pptx` `uploadEnabled: false`, `processingSupported: false`).
- `shared/extractionContract.ts` untouched (`cr-002e-v1.0`).
- `server/services/pdfExtractionAdapter.ts` and `server/services/docxExtractionAdapter.ts` untouched.
- `server/services/knowledgeService.ts` untouched (`ISS-EXT-002` open).
