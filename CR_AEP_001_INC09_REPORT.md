# CR-AEP-001 — Increment 09 Report: Corrective Action Monitoring (CAPA)

- **Tanggal:** 2026-12-28
- **Mode:** `NON-PRODUCTION SYNTHETIC ONLY`
- **Additional Budget:** `USD 0`
- **Production Readiness:** `BLOCKED`
- **Increment 10 Status:** `NOT AUTHORIZED`
- **Prior Baseline:** `CR-AEP-001 Increment 08` (`708/708 PASS`) — `ACCEPTED WITH CONDITIONS`

---

## 1. Ringkasan Eksekusi

Increment 09 mengimplementasikan modul **Corrective Action Monitoring (CAPA)** yang terintegrasi secara *read-only* dengan **Master Data (Inc. 01)**, **Exercise Evaluation (Inc. 07)**, dan **Approved AAR (Inc. 08)**, dengan penegakan wajib verifikasi efektivitas manusia yang independen dari pelaksana tindakan (PIC), pembuat, dan pengunggah bukti penyelesaian, tanpa menyentuh `server/app.ts`, `shared/rbac.ts`, maupun manifest baseline beku `CR_002F_BASELINE_FREEZE_V1_MANIFEST.json`.

### Ruang Lingkup Terimplementasi
1. **Rollback Snapshot:** `docs/archive/pre-cr-aep-001-inc9-snapshot/` (`6` berkas `.bak` + `SNAPSHOT_SHA256.txt`).
2. **Kontrak, Overdue Tracking & RBAC (`shared/aepCapa.ts`):**
   - Model lengkap: Register temuan & CAPA, Root Cause Analysis (RCA), rencana tindakan korektif & preventif (`isOperationalMandate: false`), PIC, prioritas, target penyelesaian (`YYYY-MM-DD`), progres & log pembaruan, bukti penyelesaian, verifikasi efektivitas, penutupan, dan pembukaan kembali (*reopening*).
   - Kalkulator deterministik `computeCapaOverdueState()` (`on_track`, `due_soon`, `overdue`, `closed`, `cancelled`), `computeCapaDashboardSummary()`, dan validator `validateCapaClosureReadiness()`.
   - State machine ketat: `open → in_progress | cancelled`, `in_progress → pending_verification | open | cancelled`, `pending_verification → closed | in_progress | cancelled`, `closed → reopened`, `reopened → in_progress | pending_verification | cancelled`, `cancelled → []`.
   - 10 kapabilitas RBAC granular backward-compatible (`aep.capa.*`) tanpa mutasi pada `shared/rbac.ts`.
3. **Service & Router Terisolasi (`server/services/aep/aepCapaService.ts`, `server/routes/aepCapaRoutes.ts`):**
   - Integrasi ketat dengan AAR **hanya** bila berstatus `approved` dan `isFinalized === true` (`AAR_NOT_APPROVED_FOR_CAPA` jika draf/belum disetujui), termasuk utilitas `importFromApprovedAar()`.
   - Penegakan independensi mutlak (`SOD_CAPA_INDEPENDENCE_VIOLATION`): verifikator efektivitas dan penutup CAPA dilarang sama dengan `picUid`, `createdByUid`, atau pengunggah `completionEvidence`.
   - Hard-block pada `dataOrigin !== 'SYNTHETIC'`, `isOfficialCgkData`, `fabricatedFindingsAllowed`, `fabricatedRootCauseAllowed`, `skipIndependentVerification`, duplikat `itemId`/`evidenceId`, serta prompt-injection/script tag.
   - Gerbang persetujuan eksekutif pada penutupan `L3/L4`, isolasi `airportScope` & kerahasiaan `L3/L4`, blokir penurunan klasifikasi (*downgrade*), versioning immutable (`v1 closed → v2 open`), pembatalan immutable, SHA-256 snapshot integrity, rollback wajib saat `AuditService` gagal, dan ekspor CSV aman terhadap formula injection.
   - Express router terisolasi (tidak dipasang pada `server/app.ts` yang dibekukan).
4. **CAPA Dashboard & Isolated Interactive Preview (`aep-capa-preview.html`, `src/pages/aep/capaPreviewMain.tsx`, `src/pages/aep/AepCapaPreview.tsx`):**
   - 5 tab: Dashboard & Register (KPI, filter status/pencarian, penandaan *overdue*), RCA & Rencana, Progres & Bukti, Verifikasi & Tutup (demo independensi PIC vs verifikator/eksekutif), serta Audit & Kesiapan.

---

## 2. Verifikasi & Audit

| Pemeriksaan | Hasil | Detail |
| :--- | :--- | :--- |
| Targeted Inc. 09 (`tests/crAep001.inc09.capa.test.ts`) | **PASS** | `22/22` (`AEP9-001..AEP9-022`), `1152.85 ms` |
| Full Sequential Regression (`NODE_ENV=test npm test -- --test-concurrency=1`) | **PASS** | `730/730`, `20 suites`, `0 fail`, `0 cancelled`, `0 skipped`, `93492.15 ms` |
| TypeScript Check (`tsc --noEmit`) | **PASS** | `0` error |
| Production Build (`vite build`) | **PASS** | Build berhasil |
| Dependency Audit (`bun audit --json`) | **PASS** | `{}` (`dependencies: 19`, `devDependencies: 9`, `0` dependency baru) |
| Frozen Baseline (`CR_002F_BASELINE_FREEZE_V1_MANIFEST.json`) | **MATCH** | `19/20 MATCH`, 1 deviasi terkontrol: `package.json` line 13 (`scripts.test`) saja |
| Prior Increment (`CR_AEP_001_INC08_DEVIATION_MANIFEST.json`) | **MATCH** | `7/7 MATCH`, `0 diff` |
| Preserved Files (`bun.lock`, `parserIsolationService.ts`, `tests/cr002e.parserIsolation.test.ts`) | **MATCH** | Seluruh checksum identik |

### Catatan Perbaikan Selama Verifikasi
- Pengujian `AEP9-017` dan `AEP9-022` awalnya memanggil `submitForVerification` langsung dari status `open` tanpa memperbarui progres ke `in_progress`. Diperbaiki di sisi pengujian dengan menambahkan langkah `updateProgress` / `POST /progress` sebelum pengajuan verifikasi sesuai *state machine* yang berlaku.

---

## 3. Batasan & Open Issues (Tetap Berlaku)

- Seluruh data wajib `SYNTHETIC — EXERCISE ONLY`; tanpa temuan, bukti, atau akar masalah fiktif.
- Penutupan CAPA wajib melalui verifikasi manusia independen dari pelaksana tindakan (PIC), pembuat, dan pengunggah bukti; klasifikasi `L3/L4` wajib penutupan eksekutif.
- Seluruh isu terbuka tetap tercatat dan belum diselesaikan: `SEC-BYPASS-01..05`, `ISS-EXT-003`, scanner & OS sandbox `PENDING IT/SOC`, `productionSandboxReady = false`, visual verification `NOT TESTED`, document processing `BLOCKED`, PPTX `DISABLED`, dan `UX-06..11` `DEFERRED`.
- Tidak ada API AI aktif, mutasi database aktif, cloud, billing, maupun deployment.
- **Manifest deviasi:** `CR_AEP_001_INC09_DEVIATION_MANIFEST.json`.
- **Increment 10:** `NOT AUTHORIZED`.

---

PRODUCTION READINESS — BLOCKED.

STOP — WAIT FOR PROJECT OWNER APPROVAL.
