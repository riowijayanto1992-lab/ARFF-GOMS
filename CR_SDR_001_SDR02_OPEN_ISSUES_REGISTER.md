# ARFF CORE — CR-SDR-001 · SDR-02
## Open Issues & Preserved Blockers Register

- **Tanggal:** 2026-12-31
- **Status Kesiapan Produksi:** `BLOCKED`

---

## 1. Isu Baru / Catatan Terbuka `SDR-02`

| Issue ID | Severity | Status | Deskripsi & Mitigasi |
|---|---|---|---|
| `SDR-02-01` | Medium | `OPEN (DESIGNED)` | Monitoring sumber resmi masih bersifat **passive manual curation** (`NOT_CHECKED` hingga diperiksa manusia). Otomatisasi RSS/webhook/API hanya memiliki kontrak adaptor `AUTOMATED_MONITORING_ADAPTER_PORT` dan menunggu CR terpisah (`OD-SDR-03`). |
| `SDR-02-02` | High | `BLOCKED` | Dokumen internal CGK (`APT-CGK-AEP-PENDING-SYN` & sumber `src_apt_cgk_blocked`) tetap **BLOCKED** dari pemeriksaan, notifikasi, handover Feed SDR-03, AI Assistant, dan Studio (`OD-SDR-07`). |
| `SDR-02-03` | Medium | `OPEN (DEFERRED)` | Handover menuju **Daily Knowledge Feed (`SDR-03`)** dan **AI Knowledge Assistant** tersedia sebagai kontrak & endpoint terisolasi (`listHandoversForTarget`); integrasi live antar-modul menunggu otorisasi `SDR-03–14`. |
| `SDR-02-04` | Low | `OPEN (RECORDED)` | Penyelarasan nomor fase: `SDR-02` diotorisasi Owner sebagai **Regulatory Update Center** dan `Daily Knowledge Feed` sebagai `SDR-03`. Dicatat pada `SDR_02_ROADMAP_ALIGNMENT_NOTE` tanpa memodifikasi berkas frozen `SDR-01`. |

---

## 2. Blocker & Isu Sebelumnya yang Tetap Dipertahankan

| Issue ID | Severity | Status | Keterangan |
|---|---|---|---|
| `DEP-AUDIT-01` | Moderate | `OPEN` | `3 moderate` dev-tooling advisories pada `minimatch` (`GHSA-p9q2-3w37-w9wr`, `GHSA-69rp-mmxg-f33g`) dan `@isaacs/nonrecursive-glob-match` (`GHSA-69rp-mmxg-f33g`). Tidak ada dependency baru yang ditambahkan pada `SDR-02`. |
| `REG-SYNC-01` | High | `OPEN` | Isi pasal resmi `PR-DJPU 06/2026`, `ICAO Annex 14`, dan `Doc 9137` belum disinkronkan dari sumber resmi. Seluruh perbandingan dan dampak dalam `SDR-02` ditandai `SYNTHETIC` / `INDETERMINATE`. |
| `QA-VIS-01` | Medium | `NOT TESTED` | Preview mobile-first terisolasi (`sdr-update-center-preview.html`) belum melalui visual browser UAT lintas perangkat. |
| `SDR-01-01..04` | Medium–High | `PRESERVED` | Seluruh isu terbuka dari `CR_SDR_001_SDR01_OPEN_ISSUES_REGISTER.md` tetap berlaku. |
| `CR-OPS-001 Inc. 09–11` | Governance | `ON HOLD` | Tetap ditangguhkan sesuai keputusan Owner. |
| `SDR-03–14` | Governance | `NOT AUTHORIZED` | Tidak diimplementasikan sebelum persetujuan tertulis Project Owner. |
