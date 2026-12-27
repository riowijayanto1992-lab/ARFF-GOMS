# CR-002E Increment 3 — Dependency Security Assessment (`yauzl` & `fast-xml-parser`)

**Organization:** PT Angkasa Pura Indonesia (`CGK / WIII`) · **Environment:** Non-Production · **Budget:** USD 0  
**Gate Verdict:** **PASS — BOTH PACKAGES EXACT PINNED**

## 1. Registry & Provenance Verification

| Attribute | `yauzl` | `fast-xml-parser` |
| :--- | :--- | :--- |
| Exact Installed Version | **`3.4.0`** (no `^`/`~`) | **`5.12.2`** (no `^`/`~`) |
| Release Timestamp | `2026-06-07T12:57:28.479Z` | `2026-12-24T08:50:12.831Z` |
| Official Repository | `github.com/thejoshwolfe/yauzl` | `github.com/NaturalIntelligence/fast-xml-parser` |
| Maintainer(s) | `superjoe`, `thejoshwolfe` | `amitgupta` |
| License | `MIT` | `MIT` |
| Integrity (SHA-512) | `sha512-jIH9yLR9wqr0wOS0TpBvo/g/2UgZH5qePVbjgRliiF0BYvOZyaBknKsF+x9Iht0O6sqgnB93rCICdOZFecJuDw==` | `sha512-41m7UgssYJpDLS/25I6IS+4ESRp3Qc4MJUKhTKM/nRw9mBvSvu+/VkwAFW7rSrpMNF9ZrEZC3zcZMf7wsgd65Q==` |
| Runtime Dependencies | `pend ~1.2.0` (1 tiny pure-JS dep) | `strnum`, `is-unsafe`, `xml-naming`, `fast-xml-builder`, `@nodable/entities`, `path-expression-matcher` (pure JS) |
| Disk Size (`node_modules`) | `109K` | `1.3M` |
| Native Binaries Required | None | None |
| Additional Direct Deps (`@types/*`) | **None** (local `server/types/yauzl.d.ts` used) | Bundled types included |

## 2. Advisory & CVE Review

| Package | Advisory | Affected Range | Severity | Status on Installed Version |
| :--- | :--- | :--- | :---: | :--- |
| `yauzl` | `CVE-2026-31988` (NTFS timestamp off-by-one DoS) | `= 3.2.0` | Moderate | **FIXED (`3.2.1+`) — NOT AFFECTED** |
| `fast-xml-parser` | `CVE-2026-25896` (Entity regex bypass) | `>= 4.1.3, < 5.3.5` | Critical | **FIXED (`5.3.5+`) — NOT AFFECTED** |
| `fast-xml-parser` | `CVE-2026-26278` (DOCTYPE entity expansion DoS) | `4.1.3 – 5.3.5` | High | **FIXED (`5.3.6+`) — NOT AFFECTED** |
| `fast-xml-parser` | `CVE-2026-33036` (Numeric char ref bypass) | `<= 5.5.5` | High | **FIXED (`5.5.6+`) — NOT AFFECTED** |
| `fast-xml-parser` | `CVE-2026-73569` (Repeated DOCTYPE resets limits) | `>= 5.9.3, < 5.10.1` | High | **FIXED (`5.10.1+`) — NOT AFFECTED** |
| `fast-xml-parser` | `CVE-2026-141469` (`scanAttributeTokens` ReDoS) | `5.0.0 – 5.12.0` | Medium | **FIXED (`5.12.1+`) — NOT AFFECTED** |

- **Pre-install `bun audit --json`:** `{}` (`0` advisories).
- **Post-install `bun audit --json`:** `{}` (`0` advisories).
- **Lockfile:** `bun.lock` (SHA-256: `569707cb46ef15676a24ed38990ab8993e2e0fa9fa53830a07da726d923e0290`).

## 3. Runtime Compatibility & Security Capability

- Node.js `v22.24.0`, `typescript@7.1.2`, `vite@8.4.5`, `tsx@4.23.16`: **PASS**.
- `yauzl.fromBuffer()` supports `lazyEntries: true`, `validateEntrySizes: true`, `strictFileNames: true`, and streaming reads directly in memory.
- `fast-xml-parser@5.12.2` supports `processEntities: false`, `preserveOrder: true`, `maxNestedTags`, and `XMLValidator.validate()` (plus pre-parse DTD/entity rejection).
