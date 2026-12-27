# CR-002E Increment 3 — XML & External Content Security (`fast-xml-parser@5.12.2`)

## 1. Pre-Parse & Parser Hardening

Every OOXML XML part passes through `parseXmlSafely()` in `server/services/docxExtractionAdapter.ts`:
1. **Byte size limit:** `maxXmlBytes` (default `5 MB`) — rejects oversized XML before decoding (`DOCX-031`).
2. **Pre-parse DTD/entity rejection:** Rejects any XML matching `/<!\s*(DOCTYPE|ENTITY|ELEMENT|ATTLIST|NOTATION)\b/i` (`DOCX-029`).
3. **Numeric character reference flood check:** Rejects XML with `> 500` numeric references (`&#...;`).
4. **Well-formedness check:** `XMLValidator.validate(xmlText, { allowBooleanAttributes: false })` — safe against `CVE-2026-141469` in `5.12.2` (`DOCX-028`).
5. **Safe parsing:** `XMLParser({ preserveOrder: true, ignoreAttributes: false, parseTagValue: false, parseAttributeValue: false, processEntities: false, ignoreDeclaration: true, ignorePiTags: true, maxNestedTags: limits.maxXmlDepth })`.
6. **Post-parse depth & node count walk:** Enforces `maxXmlDepth` (default `64`) and `maxXmlNodeCount` (default `50,000`) (`DOCX-031`).
7. **Standard 5-entity decoding only:** Local `decodeStandardXmlText()` decodes only `&lt;`, `&gt;`, `&quot;`, `&apos;`, `&amp;` without re-enabling general entity expansion.

## 2. External Relationships & Active Content (`DOCX-030`)

- `word/_rels/document.xml.rels` is inspected for `TargetMode="External"` and `http(s)://` targets.
- External relationships are **never fetched**, logged into `externalRelationshipsDetected` / `unsupportedContentIndicators` / warnings, and force status `PARTIAL` (`fetchCalls === 0`).
- `DOCX-034` verifies sanitized errors never leak tokens, URLs, or raw XML.
