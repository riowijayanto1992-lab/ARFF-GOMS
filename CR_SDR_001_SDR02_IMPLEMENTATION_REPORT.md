# ARFF CORE — CR-SDR-001 · SDR-02
## Implementation Report — Regulatory Update Center

- **Tanggal:** 2026-12-31
- **Change Request:** `CR-SDR-001` — `SDR-02: Regulatory Update Center`
- **Keputusan Owner:** `SDR-01: ACCEPTED WITH CONDITIONS` · `SDR-02: APPROVED`
- **Lingkungan:** `LOCAL SYNTHETIC ONLY — USD 0`
- **Status Kesiapan Produksi:** `BLOCKED` (`SDR-03–14: NOT AUTHORIZED`)

---

## 1. Ringkasan Eksekutif & Penyelarasan Diagram

Modul **Regulatory Update Center (SDR-02)** dibangun secara terisolasi tanpa memodifikasi berkas frozen (`CR_STAB_001`), `CR-OPS-001 Inc. 01–08`, `SDR-01`, `shared/rbac.ts`, `server/app.ts`, `src/App.tsx`, maupun `package.json`.

Alur mengikuti diagram arsitektur yang dilampirkan (`public/assets/aistudio/mermaid-diagram__3__bb80cec8.png`):

```
Official Regulatory Sources
  → Regulatory Update Register
  → Source Verification
  → Version Comparison
  → Impact Analysis
  → Human Review (SoD Maker ≠ Checker)
  → Daily Knowledge Feed (SDR-03 — NOT AUTHORIZED)
      ├── Baca Ringkasan
      ├── Pelajari Regulasi
      ├── Tanya AI
      └── Buat Presentasi PPTX
```

### Catatan Penyelarasan Roadmap (Tanpa Memodifikasi SDR-01 Frozen)
Keputusan Owner `CR-SDR-001` menetapkan **SDR-02 = Regulatory Update Center** dan **Daily Knowledge Feed = SDR-03**. Catatan penyelarasan ini direkam pada `SDR_02_ROADMAP_ALIGNMENT_NOTE` di `shared/sdrRegulatoryUpdateCenter.ts` agar berkas frozen `SDR-01` tetap `0` drift.

---

## 2. Reuse Modul Existing (Read-Only)

1. `shared/sdrRegulatoryArchitecture.ts` (5-tier, normative nature, `SDR_PRIMARY_RELATIONSHIP_TYPES`, prioritas Studio `PPTX → DOCX → XLSX → PDF`).
2. `server/services/sdr/sdrRegulatoryService.ts` (jumlah record katalog SDR-01 dibaca read-only via `sdr01ReusedRecordsCount`, terverifikasi `8` record).
3. `shared/knowledgeTypes.ts` (reuse kanonis `ChangeType` dan `RelationshipType`).
4. `shared/documentTaxonomy.ts` (klasifikasi kerahasiaan `L1–L4`).
5. `server/services/comparisonService.ts` (semantik klasifikasi perubahan & *transition disclaimer*).

---

## 3. Tujuh Kapabilitas yang Diimplementasikan

| Modul | Implementasi | Kontrol Utama |
|---|---|---|
| Official Regulatory Source Directory | Katalog `ICAO`, `JDIH Kemenhub`, `DJPU`, `Technical References`, `Corporate Placeholder`, dan `Airport Internal CGK [BLOCKED]` | `PASSIVE_MANUAL_CURATION`, `scrapingAllowed: false`, `networkCallsAllowed: false`; sumber belum dicek berstatus `NOT_CHECKED` & `lastCheckedAt: null` |
| Regulatory Update Timeline | Kronologi perubahan yang memisahkan tegas 4 tanggal | `publicationDate`, `effectiveDate`, `verificationDate`, dan `lastCheckedAt` tidak pernah disatukan atau dikarang |
| New & Amended Regulation Register | Status `ACTIVE`, `SUPERSEDED`, `REVOKED`, `PENDING_VERIFICATION` & relasi (`NEW_ISSUANCE`, `IMPLEMENTS`, `REFERENCES`, `AMENDS`, `SUPERSEDES`, `REVOKES`) | SHA-256 tamper detection, audit atomik, guard penolakan klaim verifikasi dini |
| Regulatory Version Comparison | Perbandingan terstruktur dengan `ChangeType` (`ADDED`, `MODIFIED`, `DELETED`, `RETAINED`, `RELOCATED`, `UNCLEAR`) | Disertai `SDR_UPDATE_TRANSITION_DISCLAIMER` (klausul hilang ≠ pencabutan otomatis) |
| Regulatory Impact Analysis | Matriks dampak per domain operasional, SOP, armada, personel, latihan/AEP, dan Feed/Studio | Mendukung `INDETERMINATE` secara fail-closed tanpa mengarang dampak hukum aktual |
| Latest Regulation Notifications | Feed notifikasi dengan status baca/belum baca per UID pengguna | Dibatasi cakupan bandara & `L1–L4`; hanya diterbitkan sesudah Human Review; internal CGK & pending dikecualikan |
| Regulatory Update Digest | Ringkasan `DAILY`, `WEEKLY`, dan `MONTHLY` + ekspor CSV aman | Memisahkan item aktif terverifikasi, pending, historis, diblokir, dan `uncheckedSourcesCount`; sanitasi formula CSV |

---

## 4. Keamanan, Tata Kelola & Port Extensible

- **Anti-Scraping Hard Guard (`OD-SDR-03`):** `403 AUTOMATED_SCRAPING_BLOCKED_PASSIVE_ONLY` bila meminta `enableAutoScrape` atau `automatedMonitoring`.
- **Internal CGK Hard Guard (`OD-SDR-07`):** `403 INTERNAL_CGK_DOCUMENT_BLOCKED` untuk seluruh dokumen/sumber internal CGK.
- **Anti-Fabrication Guard:** `400 UNVERIFIED_SOURCE_CLAIM_BLOCKED` bila pendaftaran mengklaim `sourceVerified: true`, `verificationDate`, atau `lastCheckedAt`.
- **Handover Fail-Closed (`SDR-03` & `AI Assistant`):**
  - `daily_knowledge_feed_sdr03` & `buat_presentasi_pptx`: hanya `ACTIVE` + `sourceVerified` + `verificationDate != null` + `APPROVED_FOR_HANDOVER` + `!internalCgkBlocked`.
  - `ai_knowledge_assistant`: mengizinkan `ACTIVE` serta item historis (`SUPERSEDED`/`REVOKED`) **hanya** dengan `isHistoricalDisclosureRequired: true`.
- **Layered RBAC:** `hasSdrUpdateCapability` tanpa memodifikasi `shared/rbac.ts` dan **tanpa** proxy `documents.delete`.
- **Maker-Checker SoD & Atomic Audit:** Pembuat/pengaju dilarang menyetujui pembaruan sendiri (`403 SOD_VIOLATION`); seluruh mutasi di-rollback otomatis apabila penulisan audit wajib gagal.
- **Extensible Ports (Zero Network / Zero Scraping):** `OFFICIAL_SOURCE_MANUAL_INTAKE_PORT` (aktif pasif lokal), `AUTOMATED_MONITORING_ADAPTER_PORT` (kontrak non-aktif), `FEED_HANDOVER_PORT_SDR03`, dan `AI_ASSISTANT_CONTEXT_PORT`.

---

## 5. Daftar Berkas Baru Terisolasi (9 Berkas)

1. `shared/sdrRegulatoryUpdateCenter.ts`
2. `server/services/sdr/sdrUpdateCenterSeed.ts`
3. `server/services/sdr/sdrUpdateCenterRepository.ts`
4. `server/services/sdr/sdrUpdateCenterService.ts`
5. `server/routes/sdrUpdateCenterRoutes.ts`
6. `sdr-update-center-preview.html`
7. `src/pages/sdr/sdrUpdateCenterPreviewMain.tsx`
8. `src/pages/sdr/SdrUpdateCenterPreview.tsx`
9. `tests/crSdr001.sdr02.regulatoryUpdateCenter.test.ts`

Zero mutasi database live · zero dependency baru · zero AI API aktual · zero automated scraping · zero deployment.
