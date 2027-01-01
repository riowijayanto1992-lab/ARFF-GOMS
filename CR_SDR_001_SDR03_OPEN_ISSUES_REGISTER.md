# ARFF CORE — CR-SDR-001 · SDR-03
## Open Issues & Preserved Blockers Register

- **Tanggal:** 2026-12-31
- **Status Kesiapan Produksi:** `BLOCKED`

---

## 1. Isu Baru / Status Terbuka `SDR-03`

| Issue ID | Severity | Status | Deskripsi & Mitigasi |
|---|---|---|---|
| `SDR-03-01` | Medium | `COMING SOON` | Tombol **`Tanya AI`** berstatus `COMING SOON` — menunggu otorisasi RAG / Generative AI pada fase `SDR-04–14`. |
| `SDR-03-02` | Medium | `COMING SOON` | Tombol **`Buat PPTX`** berstatus `COMING SOON` — menunggu persetujuan dependency & fase Document Studio (`SDR-04–14`). |
| `SDR-03-03` | High | `BLOCKED` | Konten yang merujuk dokumen internal CGK (`sdrfeed_11_cgk_blocked`) tetap diblokir penuh dari feed, bookmark, pencarian, dan related content (`OD-SDR-07`). |
| `SDR-03-04` | Low | `OPEN (ISOLATED)` | Bookmark saat ini disimpan di repositori in-memory terisolasi (belum dipersist ke database live sesuai larangan mutasi DB `SDR-03`). |

---

## 2. Blocker & Isu Sebelumnya yang Tetap Dipertahankan

| Issue ID | Severity | Status | Keterangan |
|---|---|---|---|
| `DEP-AUDIT-01` | Moderate | `OPEN` | `3 moderate` dev-tooling advisories pada `minimatch` (`GHSA-p9q2-3w37-w9wr`, `GHSA-69rp-mmxg-f33g`) dan `@isaacs/nonrecursive-glob-match` (`GHSA-69rp-mmxg-f33g`). Zero dependency baru pada `SDR-03`. |
| `REG-SYNC-01` | High | `OPEN` | Isi pasal resmi `PR-DJPU 06/2026`, `ICAO Annex 14`, dan `Doc 9137` belum disinkronkan dari sumber resmi; seluruh kartu feed bertanda `SYNTHETIC`. |
| `QA-VIS-01` | Medium | `NOT TESTED` | Preview mobile-first terisolasi (`sdr-knowledge-feed-preview.html`) belum melalui visual browser UAT lintas layar (360–430 px, tablet, desktop) & verifikasi visual Light/Dark Mode. |
| `SDR-01-01..04` | Medium–High | `PRESERVED` | Seluruh isu terbuka dari `CR_SDR_001_SDR01_OPEN_ISSUES_REGISTER.md` tetap berlaku. |
| `SDR-02-01..04` | Medium–High | `PRESERVED` | Seluruh isu terbuka dari `CR_SDR_001_SDR02_OPEN_ISSUES_REGISTER.md` tetap berlaku. |
| `CR-OPS-001 Inc. 09–11` | Governance | `ON HOLD` | Tetap ditangguhkan sesuai keputusan Owner. |
| `SDR-04–14` | Governance | `NOT AUTHORIZED` | Tidak diimplementasikan sebelum persetujuan tertulis Project Owner. |
