# CR-002E Increment 4 — Resource Protection

## Preserved Increment 4A Limits (Unchanged)

| Parameter | Configured Value | Layer |
|---|---|---|
| `maxInputBytes` | `20 MB` | Application-level |
| `maxOutputBytes` | `10 MB` | Application-level |
| `maxIpcMessageBytes` | `12 MB` | Subprocess IPC boundary |
| `maxConcurrentExecutions` | `2` | Application-level |
| `maxQueueSize` | `4` | Application-level |
| `timeoutMs` | `10,000 ms` | Subprocess wall-clock kill |
| `gracefulKillTimeoutMs` | `500 ms` | Subprocess `SIGTERM`→`SIGKILL` |
| `maxOldSpaceSizeMb` | `512 MB` | V8 heap cap only (NOT OS RSS hard limit) |

## Empirical Subprocess Telemetry Comparison (Synthetic Fixtures)

| Format | Observed Wall Duration | Observed `peakRssBytes` | Observed `cpuUserMs` | `exitCode` / `cleanedUp` |
|---|---|---|---|---|
| **PPTX** (`buildRichStructuredPptx`, 14 blocks) | **`375 ms`** (`0.38 s`) | **`156,860,416` (`~149.6 MB`)** | **`40 ms`** | `0` / `true` |
| DOCX (`yauzl` + `fast-xml-parser`) | `~340–480 ms` | `~163–168 MB` | `~30–40 ms` | `0` / `true` |
| PDF (`pdfjs-dist@6.5.438`) | `~2,650–2,950 ms` | `~508–512 MB` | `~2,170 ms` | `0` / `true` |

## Layer Distinction & Honest Production Status

- **Application-level protection:** Active (byte caps, concurrency, FIFO queue, ZIP/XML caps).
- **Subprocess-level protection:** Active (direct child PID, V8 heap flag, wall-clock timeout, `SIGTERM`→`SIGKILL`).
- **OS-enforced isolation:** **`UNSUPPORTED / BLOCKED`** (no cgroup CPU quota, no cgroup `memory.max`, `unshare -n` blocked, `unshare -m` blocked, no sandbox binary).
- **Production parser security readiness:** **`NOT READY`**.
