# CR-002E Increment 4A — Runtime Capability Assessment

**Organization:** PT Angkasa Pura Indonesia — Soekarno-Hatta International Airport (`CGK / WIII`)  
**Application:** ARFF CORE (Non-Production)  
**Assessment Method:** Empirical live probing via `probeRuntimeIsolationCapabilities()` (`server/services/parserIsolationService.ts`) and direct shell probes (`uid=1000`).  
**Additional Budget:** USD 0 · **New npm Dependencies:** None.

## Host Runtime Snapshot

| Property | Actual Observed Value |
|---|---|
| OS / Platform | `linux` |
| Kernel Release | `4.19.0-gvisor` |
| Architecture | `x64` |
| Node.js Version | `v22.24.0` |
| CPU Count | `2` vCPU |
| Total Memory | `4096 MB` |
| Free Memory (at probe) | `3001 MB` (earlier probe: `2974 MB`) |
| Effective User | `uid=1000` (non-root) |

## Isolation Capability Matrix (Empirical)

| Capability | Status | Observed Evidence | Production Portability |
|---|---|---|---|
| `childProcessSpawn` (`child_process.spawn`) | `SUPPORTED` | Spawns dedicated worker via `node --import <tsx-esm-loader> parserIsolationWorker.ts` (`shell: false`, `detached: true`) | Standard Node.js |
| `workerThreads` | `SUPPORTED` | `worker_threads.Worker` present (NOT selected as primary boundary because it shares OS process memory/crash domain) | Standard Node.js |
| `processGroupKill` (`process.kill(-pid, sig)`) | `SUPPORTED` | Verified live with `SIGTERM` (`ISO-017`) and `SIGKILL` escalation (`ISO-018`) | Standard POSIX |
| `tmpDirWritable` | `SUPPORTED` | `os.tmpdir()` (`/tmp`) writable; per-execution `0o700` dir created & removed | Standard POSIX |
| `prlimitBinary` | `SUPPORTED` | `prlimit --cpu=5 true` exited 0 (preview only; not wired as default wrapper) | Host-dependent |
| `osCgroupCpuQuota` | `UNSUPPORTED` | `/sys/fs/cgroup` is empty inside gVisor preview container | Requires container orchestrator (K8s / Cloud Run / cgroup v2) |
| `osCgroupMemoryLimit` | `UNSUPPORTED` | `/sys/fs/cgroup` is empty inside gVisor preview container | Requires container orchestrator |
| `networkNamespaceRoot` (`unshare -n`) | `BLOCKED` | Returns `Operation not permitted` for `uid=1000` | Requires `CAP_SYS_ADMIN` / container netns |
| `networkNamespaceUser` (`unshare -r -n`) | `SUPPORTED` | Succeeds inside gVisor preview (NOT relied upon as production guarantee) | Non-portable / kernel policy dependent |
| `mountNamespace` (`unshare -m`) | `BLOCKED` | Returns `Operation not permitted` for `uid=1000` | Requires container mount isolation |
| `dedicatedSandboxBinary` (`bwrap`, `bubblewrap`, `firejail`, `nsjail`, `docker`, `podman`, `cgcreate`) | `UNSUPPORTED` | None found on `PATH` | Requires dedicated container/sandbox runtime |
| `productionSandboxReady` | **`false`** | Explicitly hardcoded `false` in `probeRuntimeIsolationCapabilities()` | **`NOT READY`** |

## Selected Non-Production Baseline

- **Selected Option:** **Option B — Dedicated OS Subprocess** (`node --max-old-space-size=512 --import <tsx-esm-loader> parserIsolationWorker.ts`).
- **Rejected as Primary Boundary:** In-process execution (shared crash/memory domain) and `worker_threads` (shared OS process crash/address space).
- **Deferred for Production:** Full OS/container sandbox (cgroups v2 CPU/RAM hard limits, OS network namespace egress deny, read-only rootfs/mount namespace, seccomp-bpf).

## Honest Conclusion

This environment supports **application-level and subprocess-level** isolation for non-production synthetic fixture testing (`40/40 PASS`). It does **not** provide OS-enforced cgroup, network, or mount sandbox isolation. `productionSandboxReady` remains **`false`**.
