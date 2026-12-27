# CR-002E Increment 3 Readiness — DOCX Parser Integration (PROPOSED, NOT AUTHORIZED)

**Status:** **NOT AUTHORIZED — AWAITING PROJECT OWNER DECISION**

## 1. Prerequisites Before Increment 3 Can Start

1. Formal Project Owner acceptance of CR-002E Increment 2 (with disclosed conditions).
2. Dependency security gate executed on the official npm registry & advisories for **`yauzl`** (ZIP streaming/bomb protection) and **`fast-xml-parser`** (XML parsing without XXE/entity expansion). Exact versions and CVE status remain **`UNVERIFIED`**.
3. Decision on DOCX ZIP-bomb limits (`maxEntries`, `maxCompressionRatio`, `maxTotalUncompressedBytes`), keeping zero fabricated page numbers (`DocxSourceLocator` forbids `pageNumber`/`physicalPageIndex`).
4. Separate rollback snapshot prior to installing any new package.

## 2. Outstanding Items Carried Forward

- `ISS-EXT-001`: `PERSIST-019` parallel timing flake (OPEN — technical debt).
- `ISS-EXT-002`: `server/services/knowledgeService.ts:559` hardcoded `extractionQualityScore: 0.92` (OPEN — deferred to Inc. 5/6).
- `ISS-EXT-003`: Exact version/CVE check still OPEN for `yauzl` and `fast-xml-parser`.
- OS-level parser isolation (`worker_threads` / subprocess `SIGKILL` + memory cap) required before actual document processing.
- Real malware scanner (`CR-002D` Inc. 3), `storage.rules` publication, OCR implementation, and PPTX upload remain **BLOCKED / DEFERRED**.
