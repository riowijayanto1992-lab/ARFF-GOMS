# CR-002E Increment 4A — CPU Protection

## Layer Distinction

| Protection Layer | Implemented? | Mechanism | Verified Evidence |
|---|---|---|---|
| Application-level concurrency control | **YES** | `maxConcurrentExecutions: 2`, `maxQueueSize: 4`, FIFO queue backpressure (`PARSER_QUEUE_FULL`) | `ISO-023`, `ISO-024` PASS |
| Subprocess-level wall-clock timeout | **YES** | Parent `setTimeout` (`timeoutMs: 10_000` default) → `SIGTERM` → `gracefulKillTimeoutMs: 500` → `SIGKILL` process group kill | `ISO-016`, `ISO-017`, `ISO-018`, `ISO-020`, `ISO-025` PASS |
| Empirical CPU telemetry | **YES** | `process.cpuUsage(startCpu)` reported in `cpuUserMs` / `cpuSystemMs` | `ISO-019` PASS |
| `prlimit --cpu` binary | `SUPPORTED` (preview only) | `prlimit --cpu=5 true` exited 0; NOT wired as automatic runtime wrapper | Runtime probe |
| **OS-enforced cgroup CPU quota** | **`UNSUPPORTED` (NOT enforced)** | `/sys/fs/cgroup` is empty in gVisor preview container | `ISO-001`, `ISO-027` PASS |

## Observed Subprocess CPU Profile (Synthetic Fixtures)

- **PDF (`pdfjs-dist@6.5.438`):** ~`2170 ms` CPU user time, ~`2.4–2.9 s` wall-clock including ESM loader startup.
- **DOCX (`yauzl@3.4.0` + `fast-xml-parser@5.12.2`):** ~`30–40 ms` CPU user time, ~`0.34–0.48 s` wall-clock including ESM loader startup.

## Honest Limitation Statement

Wall-clock timeout (`SIGTERM`→`SIGKILL`) terminates hanging or runaway subprocesses, **but is NOT equivalent to an OS cgroup CPU quota or scheduler throttling**. A subprocess spinning on 100% of one or both vCPUs consumes host CPU until the timeout fires. Production live document parsing requires container-level CPU limits (e.g., Kubernetes `resources.limits.cpu` / Cloud Run vCPU allocation / cgroup v2 `cpu.max`).
