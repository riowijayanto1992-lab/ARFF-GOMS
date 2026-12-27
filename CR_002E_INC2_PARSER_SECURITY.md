# CR-002E Increment 2 — Parser Security Controls

## 1. Verified `pdfjs-dist@6.5.438` Configuration

All options below were verified directly against `node_modules/pdfjs-dist/types/src/display/api.d.ts` before use:

```ts
VERIFIED_PDFJS_SECURITY_CONFIG = {
  disableFontFace: true,
  useSystemFonts: false,
  useWorkerFetch: false,
  useWasm: false,
  stopAtErrors: true,
  enableXfa: false,
  disableRange: true,
  disableStream: true,
  disableAutoFetch: true,
  pdfBug: false,
  isOffscreenCanvasSupported: false,
  isImageDecoderSupported: false,
  maxImageSize: 1,
  verbosity: 0, // VerbosityLevel.ERRORS
}
```

- **Removed/Viewer-only flags not blindly passed:** `isEvalSupported` does not exist in `pdfjs-dist@6.5.438` `DocumentInitParameters` (removed upstream). `enableScripting` belongs only to viewer `AnnotationLayer` (defaults to `false`) and is never loaded by this adapter.
- **Data input:** In-memory copied `Uint8Array` via `data` only. `url`, `cMapUrl`, `standardFontDataUrl`, `iccUrl`, `wasmUrl`, and `docBaseUrl` are never supplied.
- **APIs never invoked:** `render()`, `AnnotationLayer`, `PDFScriptingManager`, `getAttachments()`, or hyperlink navigation.

## 2. Threat Coverage Summary

| Control | Enforcement | Test Evidence | Status |
| :--- | :--- | :--- | :--- |
| Embedded JavaScript / `OpenAction` | Never loads scripting manager/sandbox | `PDF-028` PASS | **PASS** |
| External resource / URI fetching | `useWorkerFetch: false`, `disableAutoFetch: true`, no URLs | `PDF-027` PASS (`fetchCalls === 0`) | **PASS** |
| Password / Encrypted PDFs | Rejected via `PasswordException` | `PDF-022` PASS (`PDF_PASSWORD_PROTECTED`) | **PASS** |
| Corrupted / Non-PDF files | Magic header `%PDF-x.y` check + `stopAtErrors: true` | `PDF-021`, `PDF-023` PASS | **PASS** |
| Sanitized error reporting | Strips URLs, tokens, control chars, length-capped (180 chars) | `PDF-026` PASS | **PASS** |
| Active HTML / XSS output | Plain text strings only; no HTML rendered | Structural guarantee | **PASS** |
| Default-DENY security gate | Blocks `isActualDocument: true` with synthetic clearance | `PDF-029` PASS | **PASS** |
| PPTX upload disabled | `shared/storagePolicy.ts` untouched | `PDF-029` PASS | **PASS** |
| Auto-knowledge publication | `evaluateExtractionKnowledgeEligibility()` returns `false` | `PDF-030` PASS | **PASS** |
| OS-level sandbox / worker process isolation | Not yet implemented (in-process async cleanup only) | Documented limitation | **BLOCKED (Production Gate)** |
