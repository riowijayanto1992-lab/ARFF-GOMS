# CR-SDR-001 — SDR-04 Open Issues & Governance Register

**Tanggal:** `2026-12-31`
**Status:** `ACTIVE — PRODUCTION READINESS BLOCKED`

---

### 1. Open Issues Baru pada SDR-04

| ID | Tingkat | Deskripsi | Dampak / Tindak Lanjut |
|---|---|---|---|
| `SDR-04-01` | HIGH (Planned) | Mesin saat ini bersifat **Extractive RAG Interim deterministik (USD 0)**; sintesis **Generative AI** belum diaktifkan. | `UnconfiguredGenerativeAiAdapter` tetap non-aktif (`BLOCKED_PROVIDER_APPROVAL_REQUIRED`) sampai persetujuan biaya, keamanan data L1–L4, dan CR terpisah (`OD-SDR-04`). |
| `SDR-04-02` | MEDIUM | Retrieval masih menggunakan **hybrid lexical scoring lokal** (stopword ID/EN + sinonim ARFF + phrase boost), belum menggunakan vector embeddings/semantic reranker. | Evaluasi embeddings lokal atau provider terotorisasi setelah `SDR-04` diterima dan sesuai batas biaya. |
| `SDR-04-03` | MEDIUM | Riwayat kueri & sitasi (`SdrAiRetrievalRepository`) masih **in-memory** tanpa persistensi Firestore/DB live. | Migrasi ke penyimpanan persisten hanya dilakukan setelah otorisasi backend/production DB terpisah. |
| `SDR-04-04` | LOW | Router `/sdr04` dan preview `sdr-ai-engine-preview.html` sengaja **terisolasi** (belum di-mount pada `server/app.ts` / `src/App.tsx`). | Integrasi ke aplikasi utama menunggu persetujuan Owner pada fase integrasi berikutnya. |

### 2. Open Issues & Blocker yang Dipertahankan Utuh (Preserved)

| ID | Status | Ringkasan |
|---|---|---|
| `DEP-AUDIT-01` | OPEN | 3 advisory `moderate` dev-tooling pre-existing (`@isaacs/nonrecursive-glob-match` `GHSA-69rp-mmxg-f33g`, `minimatch` `GHSA-p9q2-3w37-w9wr` & `GHSA-69rp-mmxg-f33g`). Tidak ada dependency baru pada `SDR-04`. |
| `REG-SYNC-01` | OPEN / BLOCKED | Teks resmi regulasi nasional/internasional (termasuk `PR-DJPU 06/2026` & data aktual CGK) belum tersinkronisasi; kueri terkait wajib fail-closed `INDETERMINATE`. |
| `QA-VIS-01` | OPEN | Verifikasi visual lintas perangkat fisik & pembaca layar belum dijalankan pada lingkungan produksi. |
| `OD-SDR-07` | BLOCKED | Dokumen internal CGK tetap diblokir penuh dari indexing, Feed, RAG, Studio, dan Exercise. |
| `SDR-01-01..04` | PRESERVED | Open issues arsitektur regulasi `SDR-01` dipertahankan utuh. |
| `SDR-02-01..04` | PRESERVED | Open issues Regulatory Update Center `SDR-02` dipertahankan utuh. |
| `SDR-03-01..04` | PRESERVED | Open issues Knowledge Feed & Mobile Experience `SDR-03` dipertahankan utuh. |
| `CR-OPS-001 Inc. 09–11` | ON HOLD | Tetap ditangguhkan sesuai Owner Decision. |
| `SDR-05–14` | NOT AUTHORIZED | Belum diotorisasi; dilarang diimplementasikan sebelum persetujuan Owner. |
| `PRODUCTION READINESS` | BLOCKED | Belum siap produksi (tidak ada AI API aktual, persistensi produksi, ataupun data resmi terverifikasi). |
