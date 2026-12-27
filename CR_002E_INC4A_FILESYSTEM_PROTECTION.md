# CR-002E Increment 4A — Filesystem Protection

## Layer Distinction

| Protection Layer | Implemented? | Mechanism | Verified Evidence |
|---|---|---|---|
| Per-execution temp directory | **YES** | `fs.mkdtempSync(path.join(baseTmp, 'arff-parser-<safeId>-'))` with `chmod 0o700` | `server/services/parserIsolationService.ts:121` |
| Safe directory ID sanitization | **YES** | `executionId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48)` | Prevents path traversal in dir name |
| Base tmpdir confinement check | **YES** | Verifies `resolved.startsWith(baseTmp + path.sep)` before returning and before `rmSync` | `TEMP_DIR_CONFINEMENT_FAILED` |
| Subprocess `cwd` set to temp dir | **YES** | Spawn option `cwd: tmpDir` | `server/services/parserIsolationService.ts:195` |
| Guaranteed cleanup | **YES** | `fs.rmSync(resolved, { recursive: true, force: true })` on success, error, crash, timeout, cancel | `ISO-002`, `ISO-006`, `ISO-008`, `ISO-016`, `ISO-018`, `ISO-025` PASS |
| **OS mount namespace (`unshare -m`)** | **`BLOCKED`** | Returns `Operation not permitted` for `uid=1000` | Runtime probe, `ISO-001` |
| **Read-only rootfs / chroot / bind-mount jail** | **NOT implemented** | No `bwrap` / `firejail` / `nsjail` / container runtime inside preview | `ISO-029` PASS |

## Honest Limitation Statement

A dedicated `0o700` temp directory as `cwd` provides **filesystem hygiene and cleanup**, **NOT** OS filesystem sandboxing. A compromised subprocess running as `uid=1000` still shares the container's visible filesystem and could theoretically read other world-readable or `uid=1000`-readable files. Production live document parsing requires container/OS mount isolation (read-only rootfs, minimal writable scratch mount, no app secrets on disk).
