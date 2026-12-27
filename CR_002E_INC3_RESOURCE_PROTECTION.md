# CR-002E Increment 3 — Resource Protection

## 1. Distinction of Isolation Layers

- **Application-level resource limits (IMPLEMENTED):** Enforced inside `DOCXExtractionAdapter` (`DEFAULT_DOCX_EXTRACTION_LIMITS`).
- **Worker-level / OS-level CPU & memory isolation (NOT IMPLEMENTED — BLOCKER):** Proposed separately in `CR_002E_INC4A_PARSER_ISOLATION_PROPOSAL.md`. Application-level timeouts are **NOT** claimed as OS-level isolation.

## 2. Configured Limits (`DEFAULT_DOCX_EXTRACTION_LIMITS`)

| Limit | Value | Basis / Relation to `storagePolicy` |
| :--- | :--- | :--- |
| `maxCompressedFileBytes` | `20 MB` | Capped `<= 50 MB` canonical `MAX_UPLOAD_FILE_BYTES` |
| `maxDecompressedTotalBytes` | `50 MB` | Actual streamed bytes counted per chunk |
| `maxArchiveEntryCount` | `500` | Central directory + live entry counter |
| `maxIndividualEntryBytes` | `10 MB` | Actual streamed bytes per entry |
| `maxCompressionRatio` | `100:1` | Actual ratio checked after `> 1024` bytes |
| `maxXmlBytes` | `5 MB` | Pre-parse byte cap |
| `maxXmlDepth` | `64` | Enforced in parser & post-parse walk |
| `maxXmlNodeCount` | `50,000` | Enforced in post-parse walk |
| `maxExtractedChars` | `2,000,000` | Caps heap string accumulation |
| `maxContentBlocks` | `10,000` | Caps block/reference arrays |
| `timeoutMs` | `10,000 ms` | Cooperative deadline + `AbortSignal` |
| `maxConcurrentExtractions` | `2` | Matches `2 vCPU` container capacity |
