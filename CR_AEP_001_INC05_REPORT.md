# ARFF CORE — CR-AEP-001 Increment 05 Report
## Tabletop Exercise Simulation

- **Status Eksekusi:** SELESAI (menunggu review & keputusan Project Owner)
- **Lingkungan:** `NON-PRODUCTION SYNTHETIC ONLY`
- **Additional Budget:** `USD 0`
- **Increment 06:** `NOT AUTHORIZED`
- **Production Readiness:** `BLOCKED`

---

## 1. Ringkasan Hasil

Increment 05 mengimplementasikan modul **Tabletop Exercise Simulation** secara terisolasi dan terintegrasi langsung dengan **Scenario Builder (Increment 02)** serta **approved MSEL (Increment 04)**:

1. **Kontrak, State Machine & RBAC (`shared/aepTabletopSim.ts`)**
   - Disclaimer wajib: `SYNTHETIC — EXERCISE ONLY · SIMULASI MEJA DISKUSI (BUKAN OPERASIONAL / DISPATCH NYATA)`.
   - Notice tanpa penilaian otomatis: seluruh catatan observer bersifat deskriptif untuk evaluasi manusia.
   - State machine ketat (`draft → scheduled → running ↔ paused → completed / stopped / cancelled → in_review → approved / rejected → archived`).
   - Helper clock deterministik (`createIdleClock`, `computeElapsedSimSeconds`, `formatSimClock`, `getDueScheduledInjects`) dan replay builder (`buildReplayEntries`).
   - RBAC granular & backward-compatible (`11` kapabilitas `aep.ttx.*`) tanpa memodifikasi `shared/rbac.ts`.

2. **Service & Router Terisolasi**
   - `server/services/aep/aepTabletopSimService.ts`: gate wajib `msel.status === 'approved'` (`MSEL_NOT_APPROVED`); blokir keras `dataOrigin !== 'SYNTHETIC'`, `isOfficialCgkData`, `liveDispatchConnected`, `externalCommsConnected`, dan `autoScoringEnabled`; deteksi prompt-injection; pengiriman inject manual dan terjadwal tanpa duplikasi; log respons/keputusan peserta; koordinasi antarinstansi simulasi & ACK; catatan observer & referensi bukti deskriptif; replay timeline dengan filter `upToSimSeconds`; isolasi `airportScope` & kerahasiaan `L3/L4`; SoD & gate persetujuan eksekutif; arsip immutable; integritas SHA-256; audit wajib dengan rollback; ekspor CSV aman dari formula injection.
   - `server/routes/aepTabletopSimRoutes.ts`: router Express terisolasi (**tidak di-mount** pada frozen `server/app.ts`).

3. **Isolated Interactive Preview**
   - `/aep-tabletop-sim-preview.html`, `/src/pages/aep/ttxPreviewMain.tsx`, `/src/pages/aep/AepTabletopSimPreview.tsx`.
   - Exercise Controller Dashboard interaktif dengan pengalih peran demo, simulasi klasifikasi `L2/L3/L4`, simulation clock (`1x/2x/5x`, Mulai/Jeda/Lanjutkan/Selesai/Hentikan), pengiriman inject manual/terjadwal/lewati, log respons & koordinasi antarinstansi simulasi dengan ACK, catatan observer deskriptif (tanpa skor otomatis), timeline replay berfilter waktu, riwayat sesi, workflow persetujuan/SoD/arsip, audit trail, dan ekspor CSV aman.

---

## 2. Verifikasi & Audit

| Pemeriksaan | Hasil |
| --- | --- |
| Snapshot Rollback | Tersimpan di `docs/archive/pre-cr-aep-001-inc5-snapshot/` (`SNAPSHOT_SHA256.txt`) |
| Test Terarah Inc. 05 (`tests/crAep001.inc05.tabletopSim.test.ts`) | **24/24 PASS** (`0 fail`, `0 skipped`, `2540.84 ms`) |
| Full Sequential Regression (`npm test -- --test-concurrency=1`) | **642/642 PASS** (`16 suites`, `0 fail`, `0 cancelled`, `0 skipped`, `86185.29 ms`) |
| TypeScript Check (`tsc --noEmit`) | **PASS** |
| Production Build (`vite build`) | **PASS** |
| Dependency Audit (`bun audit --json`) | **`{}`** (0 temuan, `dependencies: 19`, `devDependencies: 9`, **0 dependency baru**) |
| Frozen Baseline (`CR_002F_BASELINE_FREEZE_V1_MANIFEST.json`) | **19/20 MATCH** (1 deviasi terkontrol: `package.json` baris 13 `scripts.test` saja; manifest beku tidak ditimpa) |
| Integritas Increment 04 (`CR_AEP_001_INC04_DEVIATION_MANIFEST.json`) | **7/7 MATCH** (`0 diff`) |
| File Terjaga (`bun.lock`, `parserIsolationService.ts`, `cr002e.parserIsolation.test.ts`) | **3/3 MATCH** |

Manifest deviasi terkontrol terpisah disimpan di `CR_AEP_001_INC05_DEVIATION_MANIFEST.json`.

---

## 3. Batasan & Open Blockers yang Tetap Berlaku

- Tidak terhubung ke sistem dispatch, komunikasi operasional nyata, AI API aktif, cloud, billing, atau mutasi database aktif.
- Tidak ada standar respons resmi CGK yang dikarang maupun penilaian otomatis tanpa dasar terverifikasi.
- Seluruh open issues sebelumnya tetap aktif: `SEC-BYPASS-01..05`, `ISS-EXT-003`, scanner & OS sandbox produksi (`PENDING IT/SOC`, `productionSandboxReady = false`), visual verification (`NOT TESTED`), pemrosesan dokumen (`BLOCKED`), PPTX (`DISABLED`), dan `UX-06..11` (`DEFERRED`).

---

**PRODUCTION READINESS — BLOCKED.**

**STOP — WAIT FOR PROJECT OWNER APPROVAL.**
