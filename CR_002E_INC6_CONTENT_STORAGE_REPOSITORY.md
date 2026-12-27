# ARFF CORE — CR-002E Increment 6: Private Content Storage Repository

**Organization:** PT Angkasa Pura Indonesia  
**Airport:** Soekarno-Hatta International Airport (`CGK / WIII`)  
**Implementation:** `SyntheticPrivateObjectStorageRepository` (`server/services/extractionPersistenceRepositories.ts`)  
**SHA-256:** `2f69e36170cbaf45a36b00f9a132879f56d33d3dc5d1414dfdf6a903d79ca2b2`

---

## 1. Server-Generated Path Format

Built strictly via `buildServerExtractionStoragePath()` in `extractionPersistenceContracts.ts`:

```text
airports/{AIRPORT_CODE}/extractions/{documentId}/{versionId}/{extractionId}.json
```

Each segment must match `/^[A-Za-z0-9][A-Za-z0-9_-]{0,80}$/`. `validatePrivateStoragePath()` rejects:
- Path traversal (`..`, `\`, `//`, `\0`, leading `/`)
- Arbitrary non-canonical prefixes (e.g., `airports/CGK/documents/...`)
- Public URL / query / signed URL markers (`://`, `?`, `#`, `token=`, `alt=media`, `public`, `signed`)
- Cross-airport mismatches (`PERS-OCR-006`, `PERS-OCR-019`)

## 2. Write & Integrity Controls

- Payload cap enforced via `DEFAULT_MAX_EXTRACTED_CONTENT_BYTES = 10 MiB` (configurable per call, `PERS-OCR-007`).
- Empty JSON payloads rejected (`CONTENT_EMPTY_REJECTED`, `PERS-OCR-008`).
- SHA-256 verified against `expectedChecksumSha256` before storing (`CONTENT_CHECKSUM_MISMATCH`, `PERS-OCR-004`).
- Existing object path cannot be silently overwritten (`STORAGE_OBJECT_ALREADY_EXISTS`).
- No public URL or live signed URL is ever generated.

## 3. Authorized Read-Back Controls (`retrieveAuthorizedContent`)

Enforced strictly **before** reading payload bytes:
1. Valid actor, valid RBAC role (`documents.read`), and matching airport scope (`PERS-OCR-017`, `018`, `019`).
2. `validatePrivateStoragePath(ref.storagePath, access.airportCode)`.
3. `fileSecurityStatus === 'CLEAN'` (`PERS-OCR-021`).
4. Confidentiality check: `null` denied; `L3_RESTRICTED` / `L4_CONFIDENTIAL` require `hasRestrictedDocumentClearance` (`PERS-OCR-020`).
5. Committed state check: only `COMMITTED`, `READ_BACK_VERIFIED`, or `SUPERSEDED` (with `allowHistoricalAccess: true`) allowed (`PERS-OCR-016`, `023`).
6. Binding check: `ref` matches `metadata` on `documentId`, `versionId`, `extractionId`, `storagePath` (`PERS-OCR-025`).
7. SHA-256 checksum recomputed on read-back; tampered bytes fail closed (`READ_BACK_CHECKSUM_MISMATCH`, `PERS-OCR-015`).

## 4. Provisional Retention

Orphaned objects are marked `quarantined: true` via `quarantineOrphanObject()`, never permanently deleted (`PERS-OCR-013`).
