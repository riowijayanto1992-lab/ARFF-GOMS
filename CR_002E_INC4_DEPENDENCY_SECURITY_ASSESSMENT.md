# CR-002E Increment 4 — Dependency Security Assessment

**Organization:** PT Angkasa Pura Indonesia — Soekarno-Hatta International Airport (`CGK / WIII`)  
**Scope:** Pre-implementation security gate for **reused** existing dependencies (`yauzl`, `fast-xml-parser`).  
**New npm Dependencies:** **`0`** · **Upgrades Performed:** **`0`** · **Additional Budget:** **`USD 0`**.

## Verified Dependency Inventory

| Package | Exact Installed Version | License | Provenance | Transitive Deps | Node Engines |
|---|---|---|---|---|---|
| `yauzl` | `3.4.0` | `MIT` | `git+https://github.com/thejoshwolfe/yauzl.git` | `pend ~1.2.0` | `>=12` |
| `fast-xml-parser` | `5.12.2` | `MIT` | `git+https://github.com/NaturalIntelligence/fast-xml-parser.git` | `@nodable/entities ^3.1.0`, `fast-xml-builder ^1.3.4`, `is-unsafe ^2.0.4`, `path-expression-matcher ^1.6.2`, `strnum ^2.5.1`, `xml-naming ^0.3.1` | Runtime compatible (`Node v22.24.0`) |

## Security Gate Verification

| Check | Actual Result | Evidence |
|---|---|---|
| Lockfile Integrity (`bun.lock`) | **UNCHANGED** (byte-for-byte identical to pre-Inc. 4 snapshot) | `sha256: 569707cb46ef15676a24ed38990ab8993e2e0fa9fa53830a07da726d923e0290` |
| Known Vulnerabilities (`bun audit --json`) | **`{}` (0 known advisories reported)** | Live `bun audit --json` run |
| Package Manager Unchanged | **YES** (existing `bun.lock`) | No lockfile replacement |
| ZIP Streaming Protection | `yauzl.fromBuffer` with `lazyEntries: true`, `validateEntrySizes: true`, `strictFileNames: true`, actual streamed byte counter | `server/services/pptxExtractionAdapter.ts` |
| XML Entity Protection | Pre-parse DTD/ENTITY/ELEMENT/ATTLIST/NOTATION rejection, numeric entity limit (`500`), `processEntities: false`, `XMLValidator.validate` | `server/services/pptxExtractionAdapter.ts` |
| Pre-Parse Complexity Protection | Linear tag-depth & open-tag scan BEFORE `XMLValidator`/`XMLParser` + post-parse verification | `preCheckXmlComplexity()` |

## Honest Caveat

A clean `bun audit --json` result (`{}`) does **NOT** guarantee that `yauzl` or `fast-xml-parser` are completely vulnerability-free. Ongoing parser dependency monitoring (`ISS-EXT-003`) and OS-level container/sandbox isolation remain mandatory before processing untrusted or live corporate documents.
