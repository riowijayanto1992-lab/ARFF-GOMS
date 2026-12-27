# CR-002E Increment 4A — Network Isolation

## Layer Distinction

| Protection Layer | Implemented? | Mechanism | Verified Evidence |
|---|---|---|---|
| In-worker `globalThis.fetch` block | **YES** (defense-in-depth) | `parserIsolationWorker.ts` replaces `globalThis.fetch` with a function throwing `ExtractionError('PARSER_NETWORK_ACCESS_FORBIDDEN')` | `ISO-028` PASS (`fetchBlockedInWorker: true`) |
| Credential stripping | **YES** | Env allowlist strips tokens/keys so worker cannot easily authenticate outbound requests | `ISO-012`, `ISO-013` PASS |
| No external URLs in adapters | **YES** | `pdfExtractionAdapter` & `docxExtractionAdapter` operate strictly on in-memory `Uint8Array` | Inc. 2 / Inc. 3 baselines |
| **OS network namespace (`unshare -n`)** | **`BLOCKED`** | Returns `Operation not permitted` for `uid=1000` | Runtime probe, `ISO-001` |
| User network namespace (`unshare -r -n`) | `SUPPORTED` (preview only) | Succeeds in gVisor preview, **NOT** enabled as a production guarantee because it depends on host unprivileged userns policy | Runtime probe |
| **Firewall / egress deny policy** | **NOT implemented** | Requires infrastructure/container network policy | `ISO-028` |

## Honest Limitation Statement

Overriding `globalThis.fetch` inside JavaScript is **defense-in-depth only**. It does **NOT** block:
- Direct `node:http`, `node:https`, `node:net`, `node:tls`, `node:dgram`, or `node:dns` usage
- Native addons or runtime-level syscalls
- Compromised dependencies restoring or bypassing `globalThis.fetch`

Before processing real/untrusted corporate documents, **OS-level network isolation** (empty network namespace or container egress firewall blocking all outbound traffic) is mandatory.
