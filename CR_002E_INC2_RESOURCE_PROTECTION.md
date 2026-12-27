# CR-002E Increment 2 — Resource Protection

## 1. Runtime Baseline

Measured container environment: `Linux 4.19.0-gvisor x86_64`, `2 vCPU`, `4096 MB` RAM (`0 MB` swap), `Node.js v22.24.0`, canonical `storagePolicy.MAX_UPLOAD_FILE_BYTES = 50 MB`.

## 2. Configurable Adapter Limits (`DEFAULT_PDF_EXTRACTION_LIMITS`)

| Limit | Default Value | Hard Cap / Rationale | Test Evidence |
| :--- | :--- | :--- | :--- |
| `maxFileSizeBytes` | `20 MB` | Capped `<= 50 MB` canonical `storagePolicy` | `PDF-024` PASS |
| `maxPages` | `200` | Prevents runaway page iteration | `PDF-024` PASS |
| `maxExtractedChars` | `2,000,000` | Bounds heap text accumulation | `PDF-024` PASS |
| `maxContentBlocks` | `10,000` | Bounds block/reference array growth | `PDF-024` PASS |
| `timeoutMs` | `10,000 ms` | Per-document deadline + `AbortSignal` | `PDF-025` PASS |
| `maxConcurrentExtractions` | `2` | Matches `2 vCPU` container capacity | Enforced via counter (`0` leaked) |
| `maxImageSize` (pdf.js) | `1` pixel | Prevents oversized raster decoding | `VERIFIED_PDFJS_SECURITY_CONFIG` |

## 3. Cancellation & Teardown Architecture

- Uses `AbortController` / `AbortSignal` plus timer deadline checked before load and between every page.
- On timeout, abort, or completion, `safeDestroy()` invokes `loadingTask.destroy()` (and guards `typeof pdfDocument.destroy === 'function'`) and decrements `activeExtractions` in `finally`.
- Test `PDF-025` verifies both `PDF_PARSER_TIMEOUT` and `PDF_EXTRACTION_CANCELLED` leave `getActivePdfExtractionCount() === 0`.

## 4. Honest Limitation / Production Blocker

In-process `Promise.race` + cooperative checks **cannot forcibly preempt a synchronous infinite loop inside JavaScript on the main Node.js event loop**. True production-grade parser isolation requires running `PDFExtractionAdapter` inside a dedicated **OS subprocess or `worker_threads` worker with hard memory limits and `worker.terminate()` / `SIGKILL`** before authorizing untrusted actual document processing in production.
