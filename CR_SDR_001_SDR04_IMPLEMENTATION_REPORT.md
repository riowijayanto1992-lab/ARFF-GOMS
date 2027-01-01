# CR-SDR-001 — SDR-04 Implementation Report
## Central AI Engine & Verified Extractive RAG

**Status:** `COMPLETED (LOCAL SYNTHETIC ONLY — USD 0)`
**Tanggal:** `2026-12-31`
**Owner Decision:** `SDR-03: ACCEPTED WITH CONDITIONS — CLOSED`, `SDR-04: APPROVED`, `SDR-05–14: NOT AUTHORIZED`, `PRODUCTION READINESS — BLOCKED`

---

### 1. Ringkasan Eksekutif

Implementasi `SDR-04` membangun fondasi **Central Shared AI Engine & Verified Extractive RAG** secara terisolasi dan deterministik (`USD 0`), tanpa impor maupun panggilan `@google/genai`, tanpa AI API aktual, tanpa dependency baru, tanpa data internal CGK, tanpa mutasi database live, tanpa billing, dan tanpa deployment.

Modul ini menggunakan ulang secara read-only:
- `server/services/aiProvider.ts` (pola tata kelola `UnconfiguredAiProvider`)
- `server/services/knowledgeService.ts` (pola prompt-injection guard & stopword dwibahasa)
- `server/services/sourceCitationEngine.ts` (prinsip validasi sumber ketat & anti-fabrikasi)
- `SDR-01` (`SdrRegulatoryService`: klausul & catatan regulasi)
- `SDR-02` (`SdrUpdateCenterService`: handover pembaruan terverifikasi)
- `SDR-03` (`SdrKnowledgeFeedService`: item published Knowledge Feed)

Lima domain dashboard ARFF CORE dan identitas visual corporate (`#0B1F3A`, `#008B8B`, `#00C8C8`) tetap dipertahankan utuh.

---

### 2. Daftar Berkas Terisolasi SDR-04 (9 Berkas)

1. `shared/sdrAiEngine.ts` — Kontrak browser-safe untuk `SdrAiTaskType` (5 tugas lintas domain), `SdrAiExecutionMode`, `SdrClauseCitation`, `SdrUncertaintyReport`, `SdrAiStructuredAnswer`, `SdrGenerativeAiProviderAdapter`, `SDR_AI_PROVIDER_DESCRIPTORS`, kamus sinonim dwibahasa `SDR_ARFF_SYNONYMS`, deteksi prompt injection ID/EN (`detectSdrPromptInjection`), dan layered RBAC `SDR_AI_RBAC_MATRIX` (tanpa proxy `documents.delete`).
2. `server/services/sdr/sdrAiProviderAdapter.ts` — `UnconfiguredGenerativeAiAdapter` (non-aktif, mengembalikan `BLOCKED_PROVIDER_APPROVAL_REQUIRED`, `actualAiApiCalled: false`, `estimatedCostUsd: 0`) dan `buildDeterministicExtractiveSummary`.
3. `server/services/sdr/sdrAiRetrievalRepository.ts` — Repository in-memory untuk riwayat kueri & sitasi dengan `createSnapshot()`/`restoreSnapshot()` untuk atomic rollback.
4. `server/services/sdr/sdrAiEngineService.ts` — Layanan utama: pre-retrieval RBAC/scope/L1–L4/OD-SDR-07 CGK block, Source Validation Gate (SHA-256 64-hex, penolakan sumber unverified/CGK blocked, penandaan `HISTORICAL_DISCLOSED`), hybrid lexical RAG (stopword ID/EN + sinonim ARFF + phrase boost), Uncertainty Detection Engine (`GROUNDED_SYNTHETIC`, `PARTIAL_COVERAGE`, `HISTORICAL_DISCLOSURE`, `CONFLICT_DETECTED`, `INSUFFICIENT_EVIDENCE`, `INDETERMINATE`), hard policy guards (`useExternalAiApi`, `sendRestrictedToExternal`, `isInternalCgkDocument`, `enableAutoScrape`), atomic audit rollback, `verifyAnswerIntegrity`, dan `exportHistoryCsv` (formula-safe).
5. `server/routes/sdrAiEngineRoutes.ts` — Express router terisolasi (**tidak** di-mount pada `server/app.ts`) dengan endpoint `/meta`, `/adapter/status`, `/query`, `/history`, `/history/:answerId/verify`, dan `/export.csv` (`X-Content-Type-Options: nosniff`).
6. `sdr-ai-engine-preview.html` — Entry HTML terisolasi untuk preview responsif mobile-first.
7. `src/pages/sdr/sdrAiEnginePreviewMain.tsx` — Entry mount React terisolasi.
8. `src/pages/sdr/SdrAiEnginePreview.tsx` — Preview mobile-first Light/Dark (**tidak** di-mount pada `src/App.tsx`) dengan simulasi Extractive RAG lokal deterministik, tombol skenario cepat (Grounded, Konflik/Historis, `INDETERMINATE`, Prompt Injection), blok terpisah *Kutipan Sumber Terverifikasi*, *Deteksi Ketidakpastian*, *Clause-Level Citations*, *Provider Adapter Status (USD 0)*, dan *5 Domain ARFF CORE*.
9. `tests/crSdr001.sdr04.aiEngineRag.test.ts` — Suite pengujian komprehensif (12 test).

---

### 3. Verifikasi Isolasi & Kepatuhan Pembatasan

- **Impor `@google/genai`:** `0` (hanya teks komentar dokumentasi).
- **Panggilan AI API aktual / biaya:** `actualAiApiCalled: false`, `estimatedCostUsd: 0`.
- **Modifikasi file frozen (`src/App.tsx`, `server/app.ts`, `shared/rbac.ts`, `package.json`, `CR-STAB-001`, `CR-OPS-001 Inc. 01–08`, `SDR-01..03`):** `0`.
- **Dependency baru:** `0`.
- **Mutasi database live / dokumen internal CGK / automated scraping:** `0`.
- **Catatan perbaikan minor sebelum verifikasi final:** Typo `EXTRACIVE` pada `SDR_AI_SYNTHETIC_BANNER` di `shared/sdrAiEngine.ts` diperbaiki menjadi `EXTRACTIVE`.
