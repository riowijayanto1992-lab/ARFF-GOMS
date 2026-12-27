# CR-002E Increment 4A — Parser Isolation & Resource Hardening Proposal

**Status:** **PROPOSAL ONLY — NOT AUTHORIZED — NOT IMPLEMENTED**  
**Scope:** Shared isolation boundary for `PDFExtractionAdapter`, `DOCXExtractionAdapter`, and future `PPTXExtractionAdapter`.

## 1. Worker Threads vs OS Subprocess Assessment

| Criterion | Node.js `worker_threads` | Dedicated OS Subprocess (`child_process` / sandbox) |
| :--- | :--- | :--- |
| Hard timeout / preemption | `worker.terminate()` interrupts JS loop | `SIGKILL` terminates entire process immediately |
| Memory isolation | V8 `resourceLimits.maxOldGenerationSizeMb` (shared OS PID/heap risks) | Independent OS address space (`--max-old-space-size`, cgroup/rlimit) |
| Security boundary strength | **NOT equivalent to OS process/container isolation** | **Stronger process isolation** (recommended for untrusted live files) |
| Network isolation | Shares host/process network namespace | Can enforce stricter env/policy; OS netns requires container/gVisor config |
| Startup overhead | Low (~10–30 ms) | Moderate (~50–150 ms per worker or warm pool) |
| Container compatibility (`2 vCPU / 4 GB gVisor`) | Compatible | Compatible (max concurrency `1–2` workers) |
| Additional Cost | **USD 0** | **USD 0** (within existing runtime) / cloud job cost if externalized |

## 2. Recommended Target Architecture (Zero Extra Budget Option)

1. **Dedicated Extraction Worker Pool** running as an isolated child process (`fork()` / `spawn('node', [...])`) with `--max-old-space-size=512`, stripped environment variables (no Firebase/session secrets!), and IPC JSON message contract.
2. **Process Lifecycle & Hard Timeout:** Supervisor enforces wall-clock deadline (e.g., `10 s`) → sends `SIGTERM`, then `SIGKILL` after grace period; recycles worker after `N` jobs or error.
3. **No Temp File / No Network Contract:** Passes bounded byte buffers strictly via IPC/stdio (or ephemeral private tmpdir deleted immediately in `finally`), blocks outbound HTTP/fetch hooks, enforces `maxConcurrentExtractions = 2`.
4. **Failure Containment & Resource Testing:** Crash, OOM, infinite loop, and concurrency-storm synthetic tests verify API server responsiveness remains unaffected.

*Note: Even with Increment 4A, **real malware scanning (`CR-002D` Inc. 3)** remains a separate mandatory gate before authorizing actual document processing.*
