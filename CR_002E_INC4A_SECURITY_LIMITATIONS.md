# CR-002E Increment 4A — Security Limitations

## Security Capability Matrix (Honest Classification)

| Control Area | Application-Level | Subprocess-Level | OS-Enforced Isolation | Production Readiness |
|---|---|---|---|---|
| Process / crash boundary | Default-DENY gate | **YES** — dedicated OS PID (`detached: true`, no wrapper grandchild) | Partial (OS process boundary, not VM/seccomp) | **PARTIAL** |
| Command injection & shell safety | Caller `executable`/`args`/`shell` rejected | `shell: false`, server-controlled entry point | N/A | **READY (Non-Prod)** |
| Credential / env hygiene | Strict allowlist (`ALLOWED_SUBPROCESS_ENV_KEYS`) | Verified stripped inside worker (`ISO-013`) | Not kernel namespace | **PARTIAL** |
| CPU protection | Concurrency cap (`2`), FIFO queue (`4`) | Wall-clock timeout + `SIGTERM`→`SIGKILL` pg kill | **NO** — `/sys/fs/cgroup` empty (`UNSUPPORTED`) | **`NOT READY`** |
| Memory protection | Input/output/IPC byte bounds | `--max-old-space-size=512` (V8 heap only) | **NO** — no cgroup `memory.max` (`UNSUPPORTED`) | **`NOT READY`** |
| Network isolation | No external URLs in adapters | `globalThis.fetch` blocked (`ISO-028`) | **NO** — `unshare -n` `BLOCKED`; no firewall | **`NOT READY`** |
| Filesystem isolation | Safe ID sanitization & path confinement | `0o700` per-exec tmpdir `cwd` + cleanup | **NO** — `unshare -m` `BLOCKED`; no read-only rootfs | **`NOT READY`** |
| Sandbox binaries (`bwrap`/`firejail`/`nsjail`/`docker`/`podman`) | N/A | N/A | **NO** — none installed (`UNSUPPORTED`) | **`NOT READY`** |
| Malware scanning (real scanner) | Contract ready (`CR-002D`) | N/A | Option A `UNVERIFIED`, Options C/D `DEFERRED` | **`NOT READY`** |
| Storage rules publication | N/A | N/A | Not authorized / not published | **`NOT READY`** |

## Mandatory Gaps Before Live / Production Document Processing

1. Container/OS **cgroup v2** CPU quota (`cpu.max`) and total-memory hard limit (`memory.max`).
2. **OS network namespace** or strict container egress firewall blocking all outbound sockets (including `node:net`/`http`/`https`/`dns`).
3. **OS mount namespace** with read-only root filesystem and minimal writable scratch mount (no app credentials on disk).
4. **Seccomp-bpf / dedicated sandbox runtime** (e.g., gVisor/Kata/Bubblewrap/Cloud Run isolated worker service).
5. Confirmed **real corporate malware scanner** integration (`CR-002D` Option A or approved alternative).
6. Formal resolution of `ISS-EXT-002` (`knowledgeService.ts:559`), PDF table extraction, and DOCX nested/merged table limitations.
7. Separate Project Owner authorization for **actual document processing**, **PPTX upload/parser**, and **production deployment**.

## Explicit Non-Claims

- Dedicated OS subprocess ≠ full OS/container sandbox.
- `--max-old-space-size` ≠ OS hard total-memory limit.
- In-worker `globalThis.fetch` block ≠ OS network isolation.
- Dedicated `0o700` tmpdir `cwd` ≠ OS filesystem sandbox.
- Wall-clock timeout ≠ OS cgroup CPU quota.
