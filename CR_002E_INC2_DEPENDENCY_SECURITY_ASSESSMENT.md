# CR-002E Increment 2 — Dependency Security Assessment (`pdfjs-dist`)

**Organization:** PT Angkasa Pura Indonesia (`CGK / WIII`)  
**Application:** ARFF CORE · **Environment:** Non-Production · **Budget:** USD 0  
**Issue Resolved:** `ISS-EXT-003` (for `pdfjs-dist` only; `yauzl` and `fast-xml-parser` remain DEFERRED)  
**Gate Verdict:** **PASS — `pdfjs-dist@6.5.438` EXACT PINNED**

## 1. Registry & Provenance Verification

| Attribute | Verified Value |
| :--- | :--- |
| Package | `pdfjs-dist` |
| Exact Installed Version | `6.5.438` (pinned in `package.json`, no caret/tilde) |
| Release Timestamp | `2026-11-01T18:22:21.690Z` (`dist-tags.latest`) |
| Official Repository | `git+https://github.com/mozilla/pdf.js.git` |
| Publishers / Maintainers | `yurydelendik`, `pdfjsbot`, `brendandahl`, `calixteman`, `pdfjs-release-automation` (`@mozilla.com`) |
| Tarball | `https://registry.npmjs.org/pdfjs-dist/-/pdfjs-dist-6.5.438.tgz` |
| Integrity (SHA-512) | `sha512-vg8Pw1x+AFKy4AMDvhuWl5cOYV8d698UoEANoFFhc79hqXDnZQqnOXoxw3HG907WHOg1JYOvLhP756boddFxpA==` |
| Registry ECDSA Signatures | 2 signatures verified on npm metadata |
| License | `Apache-2.0` |
| Unpacked Size | `37,616,588` bytes (`37M` on disk in `node_modules/pdfjs-dist`) |

## 2. Dependencies & Transitive Audit

- **Direct required runtime `dependencies`:** **0** (none).
- **Optional dependency:** `@napi-rs/canvas` (`^1.0.13`, resolved `1.2.1`, MIT, `186K` on disk; Rust/Skia wrapper). **Not invoked** by `PDFExtractionAdapter` during headless text extraction.
- **Lockfile:** `bun.lock` (SHA-256 post-install: `3ca3b11544c1948eed3a9dea1565153226505d23e0b39628d5cd593728f4c50e`). Note: `package-lock.json` is not used in this repo; `bun audit --json` is the lockfile-matching read-only audit tool.
- **Pre-install `bun audit --json`:** `{}` (0 advisories).
- **Post-install `bun audit --json`:** `{}` (0 advisories).
- **Forbidden packages check:** `yauzl`, `fast-xml-parser`, `tesseract`, and PDF generator libraries were **NOT** installed.

## 3. Known CVEs & Advisories Review

| Advisory / Issue | Affected Range | Status on `6.5.438` | Notes |
| :--- | :--- | :--- | :--- |
| `CVE-2024-4367` (High — JS exec via `isEvalSupported`) | `<= 4.1.392` | **FIXED / NOT AFFECTED** | `isEvalSupported` removed in `pdfjs-dist@6.x` |
| `CVE-2026-16633` (High — XSS via `PDFScriptingManager`) | `>= 5.6.83` and `< 6.2.108` | **FIXED / NOT AFFECTED** | Fixed in `6.2.108+`; adapter never uses `AnnotationLayer` or `enableScripting` |
| `AIKIDO-2026-990697` (AcroForm font-sizing DoS loop) | `2.13.216` – `6.3.289` | **FIXED / NOT AFFECTED** | Fixed in `6.4.299+` |
| Direct CVEs on `6.5.438` | `6.5.438` | **NONE FOUND** | Verified via web advisory check and `bun audit --json` |

## 4. Runtime & Stack Compatibility

| Target | Required | Observed | Result |
| :--- | :--- | :--- | :--- |
| Node.js | `>=22.13.0 \|\| >=24` | `v22.24.0` | **PASS** |
| TypeScript (`tsc --noEmit`) | Types bundled (`types/`) | `0 error` (`typescript@7.1.2`) | **PASS** |
| ESM / `tsx` | `legacy/build/pdf.mjs` | Loads cleanly in `NODE_ENV=test` | **PASS** |
| Vite Build (`vite build`) | Tree-shaken / server-only | `Build succeeded` (`vite@8.4.5`) | **PASS** |
| Express Backend | No DOM globals required | Isolated server service (not wired to routes) | **PASS** |
| Native Binary Requirement | None for text extraction | `@napi-rs/canvas` optional & unused | **PASS** |
| Container Memory (`4096 MB`) | Headless text parsing | Verified on synthetic fixtures | **PASS** |

## 5. Additional Findings / Disclosure

- `pdfjs-dist@6.5.438` `PDFDocumentProxy` does **not** expose `.destroy()` on the document proxy itself in all code paths; teardown must guard `typeof pdfDocument.destroy === 'function'` and invoke `loadingTask.destroy()`. Handled in `server/services/pdfExtractionAdapter.ts`.
