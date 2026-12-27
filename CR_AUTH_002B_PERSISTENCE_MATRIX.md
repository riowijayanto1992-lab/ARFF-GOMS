# CR-AUTH-002B — Persistence Coverage Matrix

- **Organisasi:** PT Angkasa Pura Indonesia — Bandara Internasional Soekarno-Hatta (`CGK / WIII`)
- **Sumber Acuan Skema:** Koleksi eksisting di `server/store/stage2FirestoreSync.ts` dan `src/firebase/dataService.ts` (tanpa duplikasi koleksi).
- **Catatan Administrator:** Tidak ada koleksi `administrators` terpisah; administrator disimpan dalam koleksi `users` dengan `role === 'system_administrator'` dan dikunci oleh `system_bootstrap/CGK`.

| Domain / Koleksi Firestore | Write Hook | Read / Lazy Reader | Startup Hydration | Bound Default | Transaction / Batch & Scoped Rollback | Failure Classification | Status Pengujian |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `users` | `saveUser` (via `UserService`, `AuthService`, bootstrap) | `fetchUserProfile(uid)` | Ya (authoritative) | `500` | Ya (`WriteBatch` + `ScopedDeltaTracker`; transaksi saat bootstrap) | **CRITICAL** (fail-closed, `PERSISTENCE_UNAVAILABLE`) | `VERIFIED` (mock) |
| `system_bootstrap/CGK` | `claimBootstrapLockAtomic` / `saveBootstrapLock` | Langsung (`doc('CGK').get()`) | Ya (pertama kali dibaca) | `1` doc | Ya (`runTransaction` wajib di produksi) | **CRITICAL** (fail-closed, blokir re-bootstrap) | `VERIFIED` (mock) |
| `system_config/CGK` | `saveSystemConfig` (via `ConfigService`) | Langsung (`doc('CGK').get()`) | Ya (merge tanpa timpa default) | `1` doc | Ya (`WriteBatch` + `ScopedDeltaTracker`) | Non-critical (`partial`) | `VERIFIED` (mock) |
| `audit_logs` | `saveAuditEvent` (via `AuditService`) | `fetchAuditEventById(eventId)` | Ya (bounded, deduplikasi `eventId` & composite key) | `200` terbaru (`orderBy timestamp desc`) | Ya (`WriteBatch` + `ScopedDeltaTracker`) | Non-critical (`partial`) | `VERIFIED` (mock) |
| `documents` | `saveDocument` (via `DocumentService`) | Bounded query | Ya (bounded metadata) | `200` terbaru (`orderBy createdAt desc`) | Ya (`WriteBatch` + `ScopedDeltaTracker`) | Non-critical (`partial`) | `VERIFIED` (mock) |
| `documents/{id}/versions` | `saveDocumentVersion` (via `DocumentService`) | `fetchDocumentVersions(docId, max)` | Ya (bounded per dokumen) | `20` / dok | Ya (`WriteBatch` + `ScopedDeltaTracker`) | Non-critical (`partial`) | `VERIFIED` (mock) |
| `aep_scenarios` | `saveAepScenario` (via `ExerciseService`) | Bounded query | Ya (bounded) | `200` | Ya (`WriteBatch` + `ScopedDeltaTracker`) | Non-critical (`partial`) | `VERIFIED` (mock) |
| `exercises` | `saveExercise` (via `ExerciseService`) | Bounded query | Ya (bounded) | `200` | Ya (`WriteBatch` + `ScopedDeltaTracker`) | Non-critical (`partial`) | `VERIFIED` (mock) |
| `exercises/{id}/attendance` | `saveExerciseAttendance` (via `ExerciseService`) | Bounded query | Ya (bounded per latihan) | `200` / latihan | Ya (`WriteBatch` + `ScopedDeltaTracker`) | Non-critical (`partial`) | `VERIFIED` (mock) |
| `server_sessions` | `saveServerSession` / `deleteServerSession` | Token hash lookup | Ya (hanya aktif, unrevoked, unexpired) | `500` | Ya (`WriteBatch` + `ScopedDeltaTracker`) | Non-critical (`partial`) | `VERIFIED` (mock) |
| `regulatory_documents` (+ `versions`) | `saveRegulatoryDocument`, `saveRegulatoryVersion` | Existing service | Ya (bounded) | `200` | Ya (`WriteBatch` + `ScopedDeltaTracker`) | Non-critical (`partial`) | `VERIFIED` (mock) |
| `regulatory_relationships` | `saveRegulatoryRelationship` | Existing service | Ya (bounded, deduplikasi) | `200` | Ya (`WriteBatch` + `ScopedDeltaTracker`) | Non-critical (`partial`) | `VERIFIED` (mock) |
| `sop_documents` (+ `versions`, `approvals`) | `saveSopDocument`, `saveSopVersion`, `saveSopApproval` | Existing service | Ya (bounded) | `200` | Ya (`WriteBatch` + `ScopedDeltaTracker`) | Non-critical (`partial`) | `VERIFIED` (mock) |
| `processing_jobs` | `saveProcessingJob` | Existing service | Ya (bounded) | `200` | Ya (`WriteBatch` + `ScopedDeltaTracker`) | Non-critical (`partial`) | `VERIFIED` (mock) |
| `knowledge_chunks` | `saveKnowledgeChunk`, `deleteKnowledgeChunk` | Existing service | Ya (bounded) | `200` | Ya (`WriteBatch` + `ScopedDeltaTracker`) | Non-critical (`partial`) | `VERIFIED` (mock) |
| `knowledge_publications` | `saveKnowledgePublication` | Existing service | Ya (bounded, deduplikasi) | `200` | Ya (`WriteBatch` + `ScopedDeltaTracker`) | Non-critical (`partial`) | `VERIFIED` (mock) |
| `ai_conversations` (+ `messages`) | `saveAiConversation`, `saveAiMessage` | Existing service | Ya (bounded) | `200` | Ya (`WriteBatch` + `ScopedDeltaTracker`) | Non-critical (`partial`) | `VERIFIED` (mock) |
| `ai_citations` | `saveAiCitation` | Existing service | Ya (bounded) | `200` | Ya (`WriteBatch` + `ScopedDeltaTracker`) | Non-critical (`partial`) | `VERIFIED` (mock) |
| `regulatory_analyses` (+ `change_items`) | `saveRegulatoryAnalysis`, `saveRegulatoryChangeItem` | Existing service | Ya (bounded) | `200` | Ya (`WriteBatch` + `ScopedDeltaTracker`) | Non-critical (`partial`) | `VERIFIED` (mock) |
| `knowledge_feedback` | `saveKnowledgeFeedback` | Existing service | Ya (bounded, deduplikasi) | `200` | Ya (`WriteBatch` + `ScopedDeltaTracker`) | Non-critical (`partial`) | `VERIFIED` (mock) |

### Catatan Cakupan Cloud & Storage
- Blob biner file dokumen pada mode lokal tetap tersimpan di `store.storageBlobs` (Firebase Storage integration berada di luar cakupan `CR-AUTH-002B`).
- Seluruh pengujian di atas berstatus **`VERIFIED` pada mock adapter** dan **`NOT TESTED` pada Cloud Firestore aktual**.
