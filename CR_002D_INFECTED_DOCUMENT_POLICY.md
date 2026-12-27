# ARFF CORE — `CR-002D` Infected Document Handling & Retention Policy

**Status:** Baseline Teknis & Usulan Kebijakan (`shared/scannerContract.ts`) — *memerlukan pengesahan resmi organisasi sebelum produksi*.

---

## 1. Penanganan Dokumen Terinfeksi
`INFECTED → BLOCKED / SECURITY HOLD`. Dokumen terinfeksi **dilarang keras** untuk:
- Diunduh pengguna biasa maupun dipratinjau.
- Diekstraksi, diproses OCR, diindeks, atau dipublikasikan.
- Digunakan oleh Asisten Pengetahuan / AI / RAG.
- Dikirim ke layanan eksternal tanpa persetujuan keamanan resmi.

## 2. Usulan Retensi & Legal Hold
- **`INFECTED_FILE_RETENTION_DAYS = 30`** (maksimal 30 hari sebagai usulan awal, tervalidasi `validateRetentionPolicyConfig`).
- **`SECURITY_AUDIT_RETENTION_DAYS = 365`** (minimum 365 hari).
- **Tidak ada automatic deletion job** pada Increment 1–2.
- **Aturan `evaluateRetentionDeletionEligibility()`:**
  - `legalHold === true` → penghapusan **diblokir** (`LEGAL_HOLD_ACTIVE`).
  - `securityInvestigationHold === true` atau `UNDER_INVESTIGATION` → penghapusan **diblokir** (`SECURITY_INVESTIGATION_HOLD_ACTIVE`).
  - Tanpa persetujuan pejabat berwenang (`approvedByAuthorizedOfficer !== true`) → **diblokir** (`EXPLICIT_APPROVAL_REQUIRED`).
  - Sebelum `retentionDeadline` → **diblokir** (`RETENTION_PERIOD_ACTIVE`).

## 3. Metadata Investigasi Tersedia (`InfectedDocumentMetadata`)
`documentId`, `versionId`, `sha256Checksum`, `scannerVerdict` (`INFECTED`), `scannerIdentity`, `detectedAt`, `sanitizedThreatId`, `investigationStatus`, `retentionDeadline`, `legalHold`, `securityInvestigationHold`, `auditCorrelationId`.  
**Isi file terinfeksi tidak pernah disimpan di dalam `audit_logs`.**
