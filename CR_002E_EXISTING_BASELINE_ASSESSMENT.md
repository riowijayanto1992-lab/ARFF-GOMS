# ARFF CORE — `CR-002E` Existing Baseline Assessment (`Increment 0`)

**Organisasi:** PT Angkasa Pura Indonesia — Bandara Internasional Soekarno-Hatta (`CGK / WIII`)  
**Cakupan:** Pemeriksaan baca-saja kode aktual (tanpa perubahan source code, dependency, DB, atau Storage)  
**Baseline Terverifikasi:** `AUTH-FREEZE V1.0` (`FROZEN — NON-PRODUCTION`) · `CR-002A/B/C` · `CR-002D Increment 1–2` (`206/206 PASS`, *real malware scanner belum tersedia*).

---

## 1. Status Komponen Eksisting

| Komponen | Status | Bukti Aktual Repository |
| --- | --- | --- |
| Document Upload | **`IMPLEMENTED`** | `DocumentService.upload()` & `uploadVersion()` (`server/services/documentService.ts`) |
| Storage Policy & `.pptx` Lock | **`IMPLEMENTED`** | `shared/storagePolicy.ts`: `50 MB`, path kanonik 6 segmen, **`.pptx` tetap `uploadEnabled: false`, `processingSupported: false`, `publishable: false`, `aiSourceEligible: false`** |
| Document Metadata & Taxonomy | **`IMPLEMENTED`** | `shared/documentTaxonomy.ts` (7 kelompok, 11 metadata opsional, `L1–L4`) |
| Document Versioning | **`IMPLEMENTED`** | `DocumentVersion` immutable per upload, anti-pewarisan status |
| 5-Dimension Status (`Security`, `Processing`, `Approval`, `Validity`, `Publication`) | **`IMPLEMENTED`** | `shared/documentLifecycle.ts` |
| SHA-256 Checksum & Re-check | **`IMPLEMENTED`** | `sha256Hex()` + pre/post-scan verification (`documentService.ts`) |
| Malware Scanner Contract & Synthetic Adapter (`CR-002D` Inc. 1–2) | **`IMPLEMENTED`** | `shared/scannerContract.ts`, `server/services/malwareScanner.ts`, `server/services/syntheticMalwareScanner.ts` (*real scanner: **`BLOCKED / NOT INTEGRATED`***) |
| Quarantine Governance & Fail-Closed Gates | **`IMPLEMENTED`** | `assertCleanAndVerifiedForDownload()`, `evaluateKnowledgeSourceEligibility()` |
| Audit Trail | **`IMPLEMENTED`** | Persisten di Cloud Firestore (`audit_logs`) |
| Text Chunking & Idempotent Reprocess (Manual `contentText`) | **`PARTIALLY IMPLEMENTED`** | `KnowledgeService.processDocument()` (`server/services/knowledgeService.ts:310–596`) memproses teks terstruktur manual `contentText`; **belum ada ekstraksi biner PDF/DOCX/PPTX** |
| Hardcoded Quality Score | **Temuan Koreksi** | `knowledgeService.ts:559` menulis `extractionQualityScore: 0.92` statis; pada `CR-002E` wajib diganti metrik terukur (bukan skor fiktif) |
| Binary Parser Dependencies (PDF / DOCX / PPTX / XML / ZIP) | **`NOT IMPLEMENTED`** | `package.json` tidak memiliki library parser dokumen biner apa pun |
| OCR Engine (Tesseract / Cloud OCR) | **`BLOCKED` / `DEFERRED`** | Deteksi teks kosong (`< 15` char → `OCR_REQUIRED`) ada di `knowledgeService.ts:413–468`; engine OCR belum dipasang (`CR-003`) |
| Vector Database / Embeddings / AI Provider | **`DEFERRED`** | `UnconfiguredAiProvider` aktif; tanpa vector DB |

## 2. Kondisi Khusus `.pptx`
Pada `shared/storagePolicy.ts:93–104`, `.pptx` tetap `recognized: true` namun **`uploadEnabled: false`**, **`processingSupported: false`**, **`publishable: false`**, dan **`aiSourceEligible: false`**. `storage.rules` juga mengecualikan MIME `.pptx`. Status ini **wajib dipertahankan** hingga real malware scanner, proteksi parser, dan *storage security gate* disetujui.
