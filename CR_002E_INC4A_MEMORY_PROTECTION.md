# CR-002E Increment 4A — Memory Protection

## Layer Distinction

| Protection Layer | Implemented? | Mechanism | Verified Evidence |
|---|---|---|---|
| Application-level input bound | **YES** | `maxInputBytes: 20 MB` checked pre-spawn | `ISO-021` PASS |
| Application-level output / IPC bound | **YES** | `maxOutputBytes: 10 MB`, `maxIpcMessageBytes: 12 MB` enforced in parent | `ISO-022` PASS |
| Subprocess V8 heap cap | **YES** | `--max-old-space-size=512` (clamped `64..2048 MB`) passed to `node` | `server/services/parserIsolationService.ts:186` |
| Bounded concurrency | **YES** | `maxConcurrentExecutions: 2` caps parallel worker memory footprint | `ISO-023`, `ISO-024` PASS |
| Empirical RSS telemetry | **YES** | `process.memoryUsage().rss` reported in `peakRssBytes` | `ISO-019` PASS |
| **OS-enforced cgroup memory hard limit** | **`UNSUPPORTED` (NOT enforced)** | `/sys/fs/cgroup` is empty in gVisor preview container | `ISO-001`, `ISO-026` PASS |

## Empirical Subprocess RSS Measurements

- Host container: `4096 MB` total RAM (`~2974–3001 MB` free at probe time).
- **PDF subprocess (`pdfjs-dist@6.5.438` + `tsx`):** `peakRssBytes ~508–512 MB` per worker.
- **DOCX subprocess (`yauzl@3.4.0` + `fast-xml-parser@5.12.2` + `tsx`):** `peakRssBytes ~163–168 MB` per worker.
- With `maxConcurrentExecutions: 2`, worst-case concurrent PDF synthetic workers consume ~`1.0–1.05 GB` RSS — safe inside `~3 GB` free memory in this preview container.

## Honest Limitation Statement

`--max-old-space-size` caps **only the V8 JavaScript old-space heap**. It does **NOT** cap:
- Node.js ArrayBuffers / external `Uint8Array` allocations
- C++/WASM allocations or zlib inflate buffers
- V8 young generation / code space / stack
- Total process RSS

Production live document parsing requires **OS/container cgroup memory hard limits** (e.g., cgroup v2 `memory.max` with OOM isolation) and real memory-budgeted admission control.
