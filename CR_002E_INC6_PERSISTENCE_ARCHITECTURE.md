# ARFF CORE — CR-002E Increment 6: Hybrid Persistence Architecture

**Organization:** PT Angkasa Pura Indonesia  
**Airport:** Soekarno-Hatta International Airport (`CGK / WIII`)  
**Environment:** Non-Production Synthetic Only (`USD 0`, zero new dependencies)  
**Active Cloud Resources Created:** **NONE** (no bucket, collection, subcollection, or object created)

---

## 1. Two-Tier Hybrid Storage Separation

| Tier | Responsibility | Isolated Synthetic Adapter | Contract |
|---|---|---|---|
| **Firestore Metadata Tier** | Bounded extraction metadata, checksums, object pointer, factual quality summary, OCR/indexing handover statuses, version flags, retention marker, audit correlation | `SyntheticFirestoreMetadataRepository` | `ExtractionMetadataRepositoryContract` |
| **Private Object Storage Tier** | Full serialized `StructuredDocumentContent` JSON (blocks, source references, provenance, embedded metadata, warnings, factual quality report) | `SyntheticPrivateObjectStorageRepository` | `PrivateContentStorageRepositoryContract` |

Full extracted content is **never** embedded inside a single Firestore document (enforced at runtime by `METADATA_MUST_NOT_EMBED_FULL_CONTENT`, `PERS-OCR-002`).

## 2. Explicit Non-Atomicity Disclosure

Firestore and Object Storage **do not provide distributed atomic transactions across services**. Increment 6 therefore uses explicit **staged persistence**:

`PENDING` → `CONTENT_STAGED` → Read-Back Verify Object → `COMMITTED` (Metadata) → `READ_BACK_VERIFIED`

`distributedAtomicTransactionClaimed` is hardcoded `false` in every orchestrator outcome.

## 3. Core Modules & SHA-256

| Module | SHA-256 |
|---|---|
| `server/services/extractionPersistenceContracts.ts` | `d935b9d35006bcb0b0593e1b2126ad84122a90ff5e74f1a33f2b25f80e7c71db` |
| `server/services/extractionPersistenceRepositories.ts` | `2f69e36170cbaf45a36b00f9a132879f56d33d3dc5d1414dfdf6a903d79ca2b2` |
| `server/services/extractionPersistenceOrchestrator.ts` | `2177c9ef7aec027846328166dd812e6cfa51c342f1f85be0b4f94bec99e2e58e` |
| `server/services/ocrAndIndexingHandover.ts` | `9219a60ee593cba1fe8c4592c41330f2b982c9d51c30d668268ab48b9653bffb` |
| `server/services/factualQualityEvaluator.ts` | `b9f718d6d60d7182c2efa73258d720b3d9da8b558f38d1fb9ab0e7f9f64f72b9` |

## 4. Schema & Retention Governance

- Persistence schema version: `cr-002e-inc6-persist-v1` (wraps extraction schema `cr-002e-v1.0`).
- `publishable: false` and `indexed: false` are enforced structurally on every persisted record.
- `retentionPolicyStatus: 'PROVISIONAL_NO_AUTO_DELETE'` — no automatic permanent deletion is implemented or authorized.
