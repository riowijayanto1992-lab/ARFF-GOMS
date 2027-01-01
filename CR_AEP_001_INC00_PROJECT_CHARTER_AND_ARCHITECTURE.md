# ARFF CORE — CR-AEP-001 (Increment 00)
## Project Charter, Audit Existing, Arsitektur Sistem, Data Model, & Safeguards

- **Nama Program:** AI Emergency Exercise Planning, Simulation & Evaluation System (`CR-AEP-001`)
- **Organisasi:** PT Angkasa Pura Indonesia
- **Bandara:** Soekarno-Hatta International Airport (`CGK / WIII`)
- **Tahap:** Increment 00 — **PLANNING & ARCHITECTURE ONLY** (0 perubahan source code, UI/UX, dependency, database, AI API, cloud, billing, atau deployment)
- **Anggaran Tambahan:** **`USD 0`**
- **Baseline Terlindung:** `AUTH-FREEZE V1.0`, `CR-002D`, `CR-002E Baseline V1.0`, dan **`CR-002F Baseline V1.0 — FROZEN WITH CONDITIONS`** (`522/522 PASS`, `20/20` SHA-256 identik)
- **Prinsip Utama AI:** *AI strictly sebagai alat bantu perencanaan & simulasi latihan, **BUKAN** pengambil keputusan operasional darurat nyata.*

---

## 1. Audit Read-Only Modul Manajemen Latihan Darurat Existing

Seluruh temuan berikut diverifikasi langsung dari kode repositori tanpa modifikasi:

| Komponen | Lokasi Existing | Kondisi Aktual | Kesenjangan (Gap) terhadap `CR-AEP-001` |
| :--- | :--- | :--- | :--- |
| **Shared Types & Labels** | `shared/types.ts:313-394`, `shared/exerciseLabels.ts` | Memiliki `AepScenario` (`7` kategori, `4` level: `full_scale`/`partial`/`tabletop`/`drill_rutin`, `3` status: `aktif`/`draf`/`diarsipkan`), `ExerciseRecord` (`terjadwal`/`berlangsung`/`selesai`/`dibatalkan`, counter `totalPresent`/`totalExcused`/`totalAbsent`), dan `AttendanceRecord` (`hadir`/`terlambat`/`izin`/`tidak_hadir`). | Belum ada entitas **MSEL**, **AI Scenario Draft / Approval**, **Tabletop Simulation Session & Turn/Decision Log**, **Evaluasi / Scoring Rubric**, **AAR**, **Corrective Action (CAPA)**, maupun tautan ke versi dokumen AEP/SOP di Regulatory Library. |
| **Backend Routes** | `server/routes/exerciseRoutes.ts` (`273` baris) | Endpoint REST terlindungi `authenticate` + `requirePermission` + Zod validation: `GET/POST/PATCH /api/exercises/scenarios`, `GET/POST/GET:id/PATCH /api/exercises`, `GET/POST/PATCH /api/exercises/:id/attendance`, `GET /api/exercises/:id/attendance/export` (CSV formula-injection neutralized). | Belum ada endpoint MSEL, simulasi tabletop, evaluator checklist/scoring, AAR, CAPA, maupun adapter AI Scenario Generator. |
| **Backend Service** | `server/services/exerciseService.ts` (`706` baris) | Enforce airport scope (`assertAirportScope`), state machine jadwal (`terjadwal → berlangsung/dibatalkan`, `berlangsung → selesai/dibatalkan`, terminal `selesai`/`dibatalkan`), larangan jadwal memakai skenario `diarsipkan`, larangan absensi pada jadwal `dibatalkan`, audit **wajib (`mandatory: true`)** dengan rollback in-memory bila audit gagal, dan export CSV audit `recordSafe`. | Belum ada pemisahan tugas (*Segregation of Duties* / SoD) antara penyusun skenario dan penyetuju skenario; belum ada versioning skenario AEP; belum ada pencatatan inject/event timeline, bukti evaluasi, atau penutupan CAPA. |
| **Firestore Rules & Sync** | `firestore.rules:534-650`, `server/store/stage2FirestoreSync.ts:116-118` | Koleksi `/aep_scenarios/{scenarioId}`, `/exercises/{exerciseId}`, dan subkoleksi `/exercises/{exerciseId}/attendance/{attendanceId}` dengan `allow delete: if false`, validasi `airportCode == 'CGK'`, dan `request.time`. | Koleksi baru MSEL, Tabletop, Evaluasi, AAR, dan CAPA perlu dirancang aditif tanpa merusak aturan existing. **Publikasi Storage Rules tetap `NOT AUTHORIZED`.** |
| **Frontend UI** | `src/pages/ExerciseManagementPage.tsx` (`1751` baris), `src/api/client.ts:352-480`, `src/components/AppShell.tsx:49,64` | 3 tab: `schedules`, `scenarios`, `attendance`. Mendukung dual mode (`api` & `firebaseData`), RBAC UI (`exercises.manage`, `exercises.attendance`). | File monolitik (`1751` baris) — disarankan fitur baru dibuat sebagai subkomponen modular. Belum ada tampilan MSEL, panel simulasi TTX, lembar evaluasi, AAR, atau tracker CAPA. |
| **RBAC Existing** | `shared/rbac.ts` (matriks `10 × 18` beku) | `exercises.read` (10/10 peran), `exercises.manage` (5 peran: `system_administrator`, `department_head`, `arff_supervisor`, `safety_risk_officer`, `exercise_controller`), `exercises.attendance` (6 peran: `system_administrator`, `department_head`, `arff_supervisor`, `operational_officer`, `exercise_controller`, `evaluator`). | Belum ada izin terpisah untuk *approve scenario*, *conduct evaluation*, *approve AAR*, atau *close CAPA* (dipertahankan backward-compatible terhadap matriks `10 × 18` beku hingga CR RBAC disetujui!). |
| **AI Provider Gate** | `server/services/aiProvider.ts` | `UnconfiguredAiProvider` (`isConfigured = false`, `BLOCKED_NO_APPROVED_PROVIDER`). Menolak panggilan LLM eksternal tanpa otorisasi Project Owner. | AI Scenario Generator **wajib** memakai adapter berpagar serupa (`UnconfiguredScenarioAiProvider`) + mode deterministik/template sintetis selama belum ada otorisasi API AI. |

---

## 2. Project Charter `CR-AEP-001`

- **Visi:** Menyediakan alur kerja end-to-end berbasis bukti untuk perencanaan, simulasi *tabletop*, pelaksanaan, evaluasi objektif, *After Action Review* (AAR), dan tindak lanjut *Corrective Action* (CAPA) latihan penanggulangan keadaan darurat di Bandara Soekarno-Hatta (`CGK / WIII`).
- **Tujuan Terukur:**
  1. Mempertautkan setiap latihan darurat dengan skenario AEP berversi dan referensi dokumen resmi yang terverifikasi (tanpa mengarang standar).
  2. Menyediakan **MSEL** (*Master Scenario Events List*) terstruktur untuk mengendalikan *injects* dan mengamati respons lintas unit.
  3. Menyediakan ruang **Tabletop Simulation (TTX)** berbasis giliran (*turn-based*) untuk melatih koordinasi, komunikasi, dan pengambilan keputusan **dalam lingkungan latihan**.
  4. Menghubungkan **Kehadiran**, **Lembar Evaluasi**, **AAR**, dan **CAPA** menjadi satu siklus tertutup (*closed-loop*) yang dapat diaudit.
  5. Menyiapkan kontrak **AI Scenario Generator** yang deterministik/sintetis secara default, wajib *human-in-the-loop* (draf → tinjau → persetujuan SoD), dan terikat pada sumber regulasi/SOP yang lolos gerbang keamanan `CR-002F`.
- **Non-Goals (Di Luar Lingkup):**
  - **BUKAN** sistem komando darurat langsung (*real-time emergency dispatch / EOC live command*).
  - **BUKAN** pengambil keputusan otonom saat insiden nyata.
  - **BUKAN** aktivasi API AI berbayar, cloud resource baru, atau OCR/vector indexing baru.
  - Tidak mengubah `AUTH-FREEZE V1.0`, `CR-002E`, atau `CR-002F Baseline V1.0`.

---

## 3. Functional Requirements (`FR-AEP-01` s/d `FR-AEP-16`)

| Kode | Modul | Kebutuhan Fungsional | Prioritas |
| :--- | :--- | :--- | :---: |
| **FR-AEP-01** | Skenario AEP | Memperluas `AepScenario` secara aditif (via referensi versi & tautan `regulatoryDocumentIds`/`sopIds` yang terverifikasi) tanpa memutus skema existing. | P0 |
| **FR-AEP-02** | Persetujuan Skenario | Menambahkan workflow draf → tinjauan → persetujuan manusia (*SoD*: penyusun ≠ penyetuju) sebelum skenario AI atau revisi besar dapat dipakai di jadwal. | P0 |
| **FR-AEP-03** | Jadwal Latihan | Mempertahankan `ExerciseRecord` existing + menampilkan keterkaitan siklus pengujian AEP (mis. Full-Scale 2 tahun / modular 3 tahun & Partial tahunan — mengacu ICAO Annex 14 9.1.13). | P0 |
| **FR-AEP-04** | AI Scenario Generator (Contract) | Menghasilkan draf terstruktur (tujuan, asumsi sintetis, unit terkait, outline inject, referensi sumber terverifikasi) melalui `ScenarioGeneratorProvider` (default: deterministik/template sintetis, `LIVE LLM = BLOCKED`). | P1 |
| **FR-AEP-05** | Safeguard AI | Menandai setiap output AI sebagai **`DRAFT_AI_GENERATED — MEMERLUKAN TINJAUAN MANUSIA`**, menolak sitasi tidak terverifikasi, dan memisahkan data sintetis dari operasional aktual. | P0 |
| **FR-AEP-06** | MSEL | Mengelola daftar *inject* berurutan waktu (`T+00:00`, `T+00:05`, …) berisi pemicu, pengirim (*controller*), penerima (*player/unit*), ekspektasi tindakan berbasis sumber, dan status pengiriman (`planned`/`injected`/`acknowledged`/`skipped`). | P0 |
| **FR-AEP-07** | Tabletop Simulation | Menjalankan sesi TTX berbasis fase/giliran (*inject → diskusi → keputusan tim → pencatatan rasional*), mendukung *pause/resume*, pencatat waktu (*elapsed sim clock*), dan log keputusan yang *append-only*. | P1 |
| **FR-AEP-08** | Kehadiran Terintegrasi | Menggunakan `exercises/{id}/attendance` existing untuk menghubungkan peserta simulasi/lapangan dengan peran TTX (`controller`, `player`, `evaluator`, `observer`). | P0 |
| **FR-AEP-09** | Evaluasi & Rubrik | Lembar observasi evaluator per tujuan/inject: status objektif (`met`/`partially_met`/`not_met`/`not_observed`), bukti faktual, catatan waktu respons aktual (hanya bila diukur manusia — tanpa fabrikasi!), dan penanda kelemahan/kekuatan. | P0 |
| **FR-AEP-10** | After Action Review (AAR) | Menyusun draf AAR terstruktur dari ringkasan jadwal, kehadiran, log MSEL/TTX, dan temuan evaluasi (kekuatan, area perbaikan, *deficiencies* terhadap AEP/SOP, rekomendasi). | P0 |
| **FR-AEP-11** | Human Approval AAR | AAR wajib melalui tinjauan & pengesahan manusia (terpisah dari evaluator bila memungkinkan) dan mengunci snapshot *read-only* setelah `APPROVED`. | P0 |
| **FR-AEP-12** | Corrective Action (CAPA) | Setiap *deficiency* di AAR dapat diturunkan menjadi `CorrectiveAction` (pemilik tindakan, unit, prioritas, tenggat waktu, tautan dokumen AEP/SOP terdampak, status `open`/`in_progress`/`submitted_evidence`/`verified_closed`/`reopened`). | P0 |
| **FR-AEP-13** | Verifikasi Penutupan CAPA | Penutupan CAPA wajib bukti verifikasi & persetujuan independen (*SoD*: pemilik ≠ verifikator) untuk memastikan kelemahan diperbaiki sebelum latihan berikutnya (selaras semangat ICAO Annex 14 9.1.13). | P0 |
| **FR-AEP-14** | Audit Trail Wajib | Setiap mutasi skenario AI, persetujuan, perubahan MSEL, inject TTX, skor evaluasi, pengesahan AAR, dan status CAPA wajib dicatat di `auditService` (`mandatory: true` pada transisi kritis). | P0 |
| **FR-AEP-15** | Ekspor Terkendali | Ekspor laporan MSEL, Log TTX, Evaluasi, AAR, dan CAPA (CSV/JSON terstruktur, proteksi CSV formula injection mengikuti `exerciseService.ts:27-31`). | P1 |
| **FR-AEP-16** | Feedback Loop AEP | Menampilkan daftar revisi AEP/SOP yang disarankan dari CAPA tertutup sebagai *input review* manual ke Regulatory/SOP Library (tanpa mutasi otomatis dokumen resmi!). | P1 |

---

## 4. Arsitektur Modul & Alur Integrasi End-to-End

```text
[Regulatory / SOP Library (CR-002F — Read-Only Eligible Sources)]
                        │ (only CLEAN, APPROVED, non-restricted per role)
                        ▼
[1. Skenario AEP (Existing aep_scenarios + Version/Source Binding)]
        ▲                               │
        │ (Human Review + SoD Approval) │
[2. AI Scenario Generator Adapter]      ▼
  (Unconfigured/Synthetic Default)  [3. Jadwal Latihan (Existing exercises)]
                                        │
                 ┌──────────────────────┼──────────────────────┐
                 ▼                      ▼                      ▼
       [4. MSEL Builder]      [5. Tabletop Sim (TTX)]  [6. Kehadiran Existing]
        (Inject Timeline)      (Turn/Decision Log)      (Role Mapping)
                 └──────────────────────┼──────────────────────┘
                                        ▼
                            [7. Evaluasi & Observasi]
                          (Rubric: met/partial/not_met)
                                        │
                                        ▼
                            [8. After Action Review]
                          (Draft → Review → Approved Lock)
                                        │
                                        ▼
                          [9. Corrective Action (CAPA)]
                       (Open → Evidence → Independent Verify)
                                        │
                                        ▼
              [10. Feedback Loop ke Review AEP/SOP (Manual Only)]
```

**Prinsip Koeksistensi dengan Baseline Beku:**
- Seluruh layanan baru berada di modul **terisolasi dan aditif** (mis. `server/services/aep/*`, `shared/aepTypes.ts`, `src/pages/exercise/*`), **tidak** mengubah `knowledgeService.ts`, `rbac.ts`, `extractionContract.ts`, `documentLifecycle.ts`, maupun `exerciseService.ts` existing tanpa CR terpisah.
- Mengonsumsi sumber pengetahuan hanya melalui gerbang kelayakan `evaluateKnowledgeSourceEligibility` (fail-closed).

---

## 5. Usulan Data Model (Aditif — Tidak Merusak Skema Existing)

Semua koleksi baru bersifat **aditif** dan terikat `airportCode` (`CGK` default pilot), *soft-delete/no-delete* (`allow delete: if false` di Firestore Rules saat nanti diotorisasi):

1. **`aep_scenario_drafts/{draftId}`** *(AI/Manual Draft Staging)*
   - `draftId`, `airportCode`, `origin` (`manual` | `ai_synthetic_template` | `ai_live_future`), `sourceScenarioId?`, `referencedSourceBindings[]` (`{ documentId, versionId, sha256Checksum, sourceReference }`), `proposedPayload` (`code`, `title`, `category`, `level`, `objective`, `procedures`, `requiredUnits`, `durationMinutes`), `aiDisclosure` (`providerId`, `modelIdentifier`, `promptVersion`, `generatedAt`, `watermark`), `approvalStatus` (`draft` | `in_review` | `approved` | `rejected`), `createdByUid`, `reviewedByUid?`, `reviewComment?`, `createdAt`, `updatedAt`.
2. **`aep_msel_plans/{mselId}`** & **`aep_msel_plans/{mselId}/injects/{injectId}`**
   - `mselId`, `exerciseId`, `scenarioId`, `airportCode`, `version`, `status` (`draft` | `approved` | `active` | `locked`), `approvedByUid?`.
   - Inject: `injectId`, `sequenceNo`, `offsetMinutes` (`T+N`), `phase`, `channel` (`radio`/`telepon`/`verbal`/`tertulis`/`pesan_simulasi`), `fromRole`, `toUnits[]`, `eventSummary`, `expectedAction`, `sourceCitation?` (`documentId`/`versionId`/`locator`), `deliveryStatus` (`planned`/`injected`/`acknowledged`/`skipped`), `injectedAt?`, `injectedByUid?`.
3. **`aep_ttx_sessions/{sessionId}`** & **`.../events/{eventId}`** *(append-only)*
   - `sessionId`, `exerciseId`, `mselId`, `airportCode`, `status` (`ready`/`running`/`paused`/`completed`/`cancelled`), `currentPhase`, `simClockSeconds`, `activeInjectId?`, `facilitatorUid`, `participantMappings[]` (`{ attendanceId, simRole }`).
   - Event: `eventId`, `eventType` (`phase_change`/`inject_sent`/`decision_recorded`/`note`/`pause`/`resume`), `payload`, `recordedByUid`, `recordedAt` (immutable).
4. **`aep_evaluations/{evaluationId}`**
   - `evaluationId`, `exerciseId`, `sessionId?`, `airportCode`, `evaluatorUid`, `objectiveRef`, `injectId?`, `rating` (`met`/`partially_met`/`not_met`/`not_observed`), `observedResponseTimeSec?` (nullable — **hanya diisi dari pengukuran manusia**), `evidenceNote`, `strengths`, `deficiencies`, `status` (`draft`/`submitted`/`reviewed`), `createdAt`, `updatedAt`.
5. **`aep_after_action_reports/{aarId}`**
   - `aarId`, `exerciseId`, `airportCode`, `version`, `executiveSummary`, `attendanceSnapshot`, `evaluationSummary`, `strengths[]`, `deficiencies[]` (`{ deficiencyId, description, sourceRef?, severity }`), `recommendations[]`, `status` (`draft`/`in_review`/`approved_locked`/`superseded`), `preparedByUid`, `approvedByUid?`, `approvedAt?`, `snapshotSha256?`.
6. **`aep_corrective_actions/{capaId}`**
   - `capaId`, `aarId`, `deficiencyId`, `exerciseId`, `airportCode`, `title`, `description`, `ownerUid`, `ownerUnit`, `priority` (`critical`/`high`/`medium`/`low`), `dueDate`, `status` (`open`/`in_progress`/`submitted_evidence`/`verified_closed`/`reopened`), `evidenceSummary`, `evidenceDocRef?`, `verifiedByUid?`, `verifiedAt?`, `aepRevisionSuggested` (`boolean`), `createdAt`, `updatedAt`.

---

## 6. Human Approval, RBAC, Audit Trail, & AI Safeguards

### 6.1 Matriks Persetujuan Manusia (*Human-in-the-Loop* & *Segregation of Duties*)

| Transisi Kritis | Penyusun (*Maker*) | Penyetuju (*Checker*) | Aturan SoD |
| :--- | :--- | :--- | :--- |
| Publikasi Draf Skenario (terutama AI) | `exercise_controller` / `safety_risk_officer` / `arff_supervisor` | `department_head` / `system_administrator` (atau role berwenang yang ditunjuk) | `createdByUid !== approvedByUid` |
| Kunci MSEL untuk Sesi TTX/Latihan | `exercise_controller` | `department_head` / `exercise_controller` senior independen | Wajib status `approved` sebelum TTX `running` |
| Pengesahan AAR (`approved_locked`) | `evaluator` / `exercise_controller` | `department_head` / `safety_risk_officer` | `preparedByUid !== approvedByUid` |
| Penutupan CAPA (`verified_closed`) | `ownerUid` (unit pelaksana) | `safety_risk_officer` / `department_head` / `evaluator` | `ownerUid !== verifiedByUid` |

### 6.2 Pemetaan RBAC (Backward-Compatible dengan Matriks `10 × 18` Beku)
Tanpa mengubah `shared/rbac.ts` saat ini, fitur `CR-AEP-001` **tahap non-produksi awal** dapat dipetakan ke 3 izin existing (`exercises.read`, `exercises.manage`, `exercises.attendance`) ditambah **kebijakan layanan SoD** berbasis `role`:
- `auditor` & `management_viewer`: **read-only** seluruh artefak latihan, MSEL, TTX, evaluasi, AAR, CAPA.
- `operational_officer`: baca + kehadiran + catatan bukti CAPA milik unitnya (tidak dapat approve skenario/AAR/CAPA).
- `evaluator`: baca + kehadiran + input lembar evaluasi & draf AAR (tidak dapat memodifikasi MSEL aktif saat sesi berjalan atau approve AAR sendiri).
- `exercise_controller`: kelola skenario draf, jadwal, MSEL, jalankan sesi TTX (tidak dapat approve skenario/AAR buatannya sendiri).
- `safety_risk_officer`: tinjau risiko, verifikasi bukti & penutupan CAPA, tinjau AAR.
- `arff_supervisor`: kelola draf skenario & jadwal operasional unit, catat bukti CAPA.
- `department_head` / `system_administrator`: persetujuan akhir skenario, MSEL, AAR, dan pengawasan lintas unit (tetap tunduk pada SoD).
- **Usulan CR RBAC masa depan (jika disetujui Project Owner):** penambahan izin granular `exercises.approve`, `exercises.evaluate`, `exercises.capa_verify` melalui Change Request terpisah agar `AUTH-FREEZE V1.0` tidak tersentuh tanpa otorisasi.

### 6.3 Mandatory Audit Trail Events (Usulan)
`aep.draft_create`, `aep.ai_draft_generate`, `aep.draft_review`, `aep.draft_approve`, `aep.draft_reject`, `aep.msel_create`, `aep.msel_approve`, `aep.msel_inject_dispatch`, `aep.ttx_start`, `aep.ttx_decision_record`, `aep.ttx_complete`, `aep.evaluation_submit`, `aep.aar_submit`, `aep.aar_approve_lock`, `aep.capa_create`, `aep.capa_evidence_submit`, `aep.capa_verify_close`, `aep.capa_reopen` — seluruhnya wajib mencatat `actorUid`, `actorRole`, `airportCode`, `correlationId`, `beforeSnapshot`/`afterSnapshot`, dan `mandatory: true` pada transisi status.

### 6.4 AI Safeguards (Wajib Berlaku)
1. **Training Aid Only:** Watermark permanen pada UI & ekspor: **`SIMULASI / ALAT BANTU LATIHAN — BUKAN KEPUTUSAN OPERASIONAL DARURAT`**.
2. **No Live LLM Without Approval:** Menggunakan `UnconfiguredAiProvider` (`BLOCKED_NO_APPROVED_PROVIDER`) dan generator template sintetis deterministik sampai ada CR aktivasi penyedia AI & anggaran resmi.
3. **Strict Grounding & Zero Fabrication:** Setiap referensi standar/SOP dalam draf AI wajib bertaut pada `documentId` + `versionId` + `sha256Checksum` yang lolos `evaluateKnowledgeSourceEligibility`; dilarang mengarang angka response time, nomor pasal, armada, atau personel CGK.
4. **Prompt Injection Isolation:** Teks sumber dari repositori dan input bebas pengguna diperlakukan sebagai data pasif (mengikuti pola `hasPromptInjection` di `knowledgeService.ts`).
5. **Confidentiality & Scope Isolation:** Generator AI tidak boleh menarik dokumen `L3`/`L4`/`isRestricted` di luar hak akses aktor maupun dokumen di luar `airportScope`.
6. **Mandatory Human Gate:** Output AI **tidak pernah** langsung menjadi `aktif` atau diterbitkan ke jadwal/AEP tanpa tinjauan dan persetujuan manusia (SoD).
