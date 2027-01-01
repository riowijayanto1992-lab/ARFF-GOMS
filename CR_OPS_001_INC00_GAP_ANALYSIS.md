# ARFF CORE — STAGE 04 (`CR-OPS-001`)
## INCREMENT 00 — READ-ONLY AUDIT & GAP ANALYSIS

| Atribut | Nilai |
|---|---|
| **Stage / Change Request** | **Stage 04 — `CR-OPS-001`** |
| **Increment** | **`Increment 00 — Project Charter & Architecture`** |
| **Metode Audit** | **Read-Only Codebase & Baseline Audit** (`src/`, `shared/`, `server/`, *frozen manifests*) |
| **Tanggal** | `2026-12-30` |
| **Perubahan Kode / DB** | **`0`** |

---

## 1. Inventarisasi Modul Existing (Pencegahan Duplikasi)

### 1.1 Modul Aktif di Aplikasi Utama (`src/App.tsx` & `server/app.ts`)

| Route / API | Komponen / Service Existing | Status Saat Ini | Potensi Reusability untuk `CR-OPS-001` |
|---|---|---|---|
| `/dashboard` · `/api/system/dashboard` | `DashboardPage.tsx`, `DashboardCharts.tsx`, `systemRoutes.ts` | Aktif (`Stage 1–3`) | **REUSE** komponen SVG chart, KPI skeleton, hero/WIB clock & tata letak kartu. Jangan buat shell/header duplikat. |
| `/users` · `/roles` · `/profile` · `/api/users` · `/api/rbac` | `UserManagementPage.tsx`, `RoleManagementPage.tsx`, `userService.ts`, `shared/rbac.ts` | Aktif (`Frozen 10×18`) | **REUSE** identitas `uid`, `email`, `department`, `position`, `airportScope`, dan 10 peran dasar. **JANGAN** menduplikasi tabel akun pengguna; modul personel operasional mereferensikan `linkedUserUid?: string`. |
| `/audit-trail` · `/api/audit` | `AuditTrailPage.tsx`, `auditService.ts` | Aktif (`Immutable`) | **REUSE** pola `AuditEvent` & `correlationId` dengan namespace aksi baru (`ops.*`). |
| `/documents` · `/api/documents` | `DocumentManagementPage.tsx`, `documentService.ts`, `fileValidation.ts` | Aktif (`Fail-Closed`) | **REUSE** penyimpanan bukti foto/sertifikat/manual/inspeksi via `linkedDocumentIds[]` — **jangan** membangun *uploader* terpisah tanpa gate keamanan dokumen. |
| `/modules/regulatory-knowledge` · `/api/regulatory`, `/api/sop`, `/api/knowledge` | `KnowledgePlatformPage.tsx`, `regulatoryService.ts`, `sopService.ts`, `shared/documentTaxonomy.ts` | Aktif (`Stage 2`) | **REUSE** taksonomi `TEC` (*Vehicle Manual, Equipment Manual, Maintenance Manual*), `OPS` (*SOP, Checklist, Formulir*), dan klasifikasi `L1–L4`. |
| `/modules/exercise-management` · `/api/exercises` | `ExerciseManagementPage.tsx`, `exerciseService.ts` | Aktif (`Stage 1`) | **NO DUPLICATION** — jadwal latihan & absensi latihan tetap milik modul ini. `CR-OPS-001` hanya menyediakan kontrak *read-only* status personel/armada saat dibutuhkan. |
| `/settings` · `/api/system/config` | `SystemSettingsPage.tsx`, `configService.ts` | Aktif | **REUSE** identitas `pilotAirport` (`CGK / WIII`) & toggle konfigurasi lingkungan. |

### 1.2 Rute *Placeholder* Existing (`src/App.tsx` → `OperationalModulePage.tsx`)

| Route | Kode Modul | Status di `App.tsx` | Permission Saat Ini | Perlakuan di `CR-OPS-001` |
|---|---|---|---|---|
| `/modules/safety-risk-management` | `KESELAMATAN_RISIKO` | `Planned` | `dashboard.read` | **Tetap di luar ruang lingkup inti `CR-OPS-001`** (HIRA/SMS terpisah); hanya menerima rujukan temuan inspeksi berisiko tinggi via *event contract*. |
| `/modules/budget-planning` | `ANGGARAN_RENCANA` | `In Development` | `dashboard.read` | **ADOPT & ACTIVATE** pada `CR-OPS-001 Inc. 09` (perencanaan anggaran operasional & pemeliharaan PKP-PK) — perketat izin dengan *layered capability*. |
| `/modules/readiness-compliance` | `KESIAPSIAGAAN_AUDIT` | `Planned` | `dashboard.read` | **ADOPT & ACTIVATE** pada `CR-OPS-001 Inc. 10–11` (audit kesiapsiagaan, kepatuhan operasional & dasbor kesiapsiagaan). |

### 1.3 Modul Terisolasi `CR-AEP-001` (11 Preview HTML — *NOT Mounted* di `server/app.ts`)

| Berkas Shared `CR-AEP-001` | Entitas / Konsep Terkait | Batas Non-Duplikasi |
|---|---|---|
| `shared/aepMasterData.ts` | 10 domain master (`exercise_type`, `emergency_category`, `aircraft_reference`, `exercise_location`, `agency`, `exercise_role`, `exercise_resource`, `training_objective`, `evaluation_criteria`, `scenario_classification`) | **REUSE pola arsitektur** (`dataOrigin`, `isOfficialCgkData`, `snapshotSha256`, `hasAepCapability()`), **tetapi pisahkan domain** — `exercise_resource` bersifat placeholder latihan, sedangkan `CR-OPS-001` mengelola registri aset operasional nyata/sintetis harian. |
| `shared/aepCoordination.ts` | Simulasi alokasi instansi & sumber daya saat latihan | Konsumsi *read-only snapshot* kesiapan armada/kru dari `CR-OPS-001` (tanpa mutasi balik). |
| `shared/aepCompliance.ts` | Register regulasi latihan (`PM 83/2017` revoked, `PR-DJPU 06/2026` **belum tersinkron — `REG-SYNC-01`**) | **REUSE** struktur validator anti-regulasi-dicabut & larangan `compliant_actual` di mode sintetis; wajib selesaikan `REG-SYNC-01` sebelum `Inc. 10`. |
| `shared/aepCapa.ts` / `shared/aepIntelligence.ts` | Pelacakan CAPA latihan & SVG chart ketat `NO DATA` | **REUSE** pola SVG chart & `NO DATA`; CAPA latihan tetap terpisah dari *Work Order Maintenance* harian (hanya boleh saling menautkan ID referensi). |

### 1.4 Temuan Penting Hasil Audit *Read-Only*

1. **Zero Existing Implementation** untuk: *Personnel Ops Profile*, *Shift/Roster*, *Fleet/Vehicle Registry*, *Equipment Registry*, *Extinguishing Agents Stock*, *Daily/Periodic Inspections*, *CMMS/Maintenance*, *RFF Category Calculator*, *Operational Reporting*, *Live Budget Lines*, dan *Readiness Dashboard*.
2. **Zero Existing References** di `src/`, `shared/`, `server/` terhadap **`WHMS`**, **`AVIS`**, maupun **`ARFF ACADEMY`** (dikonfirmasi via `grep`).
3. **Catatan RBAC Existing:** `shared/rbac.ts` (10 × 18 *frozen*) belum memiliki *permission* spesifik seperti `ops.read`, `fleet.manage`, `roster.manage`, `maintenance.approve`, atau `budget.approve`. Tiga rute *placeholder* masih memakai `dashboard.read`.
4. **Catatan Aset Duplikat (Existing):** `PKG-HYGIENE-01` dan referensi `.jpg`/`.webp` hero di `DashboardPage.tsx` dicatat sebagai *existing hygiene issue* (tidak disentuh pada `Inc. 00`).
5. **Catatan `REG-SYNC-01`:** `shared/aepCompliance.ts` masih belum memuat `PR-DJPU 06/2026` (`in_force`), `PR 30/2022` (`revoked`), `PR 21/2023` (`in_force`), dan `ICAO Doc 9137 Part 1 & Part 3`.

---

## 2. Matriks Gap Analysis (`CR-OPS-001`)

| ID Gap | Domain | Kondisi Saat Ini (*As-Is*) | Target (`CR-OPS-001` *To-Be*) | Tingkat | Increment Target |
|---|---|---|---|---|---|
| `OPS-GAP-01` | Master Data Operasional | Hanya ada master latihan (`aepMasterData.ts`). | Master stasiun/pos, tipe kendaraan, kelas peralatan, jenis bahan pemadam, status kelaikan, & *cost center* (`SYNTHETIC` / `PENDING_INTERNAL_CGK_SOURCE`). | **HIGH** | `Inc. 01` |
| `OPS-GAP-02` | Personel & Kesiapan Kru | Hanya akun login (`UserRecord`) & absensi latihan (`AttendanceRecord`). | Profil operasional personel (tautan opsional `linkedUserUid`), grup/regu, posisi operasional, & status tugas/kesiapsiagaan (*read-only license summary* dari kontrak `ARFF ACADEMY`). | **HIGH** | `Inc. 02` |
| `OPS-GAP-03` | Roster / Shift Harian | Belum tersedia. | Jadwal shift, pergantian/swap berotorisasi (SoD), pencatatan kehadiran shift, & *minimum staffing threshold* (tanpa angka fiktif; berbasis konfigurasi terverifikasi). | **HIGH** | `Inc. 03` |
| `OPS-GAP-04` | Armada Kendaraan PKP-PK | Belum tersedia (hanya placeholder teks di `aepMasterData.ts` / `aepCoordination.ts`). | Registri armada, klasifikasi peran (*Foam Tender*, *Command*, *Support*, dll.), status *Serviceable/Limited/Unserviceable*, riwayat jam operasi/odometer, & tautan manual `TEC`. | **CRITICAL** | `Inc. 04` |
| `OPS-GAP-05` | Peralatan & Bahan Pemadam | Belum tersedia. | Inventaris peralatan penyelamatan/pendukung, batch/lot bahan pemadam (air, konsentrat busa, *complementary agent*), tanggal kedaluwarsa, uji mutu, & log pemakaian/pengisian. | **CRITICAL** | `Inc. 05` |
| `OPS-GAP-06` | Inspeksi Harian / Berkala | Belum tersedia (hanya taksonomi `OPS/checklist`). | Template inspeksi dinamis, eksekusi inspeksi shift/mingguan/bulanan, pencatatan defek, lampiran bukti via `documents`, & eskalasi otomatis ke tiket pemeliharaan. | **HIGH** | `Inc. 06` |
| `OPS-GAP-07` | Pemeliharaan (*Maintenance*) | Belum tersedia. | *Preventive Maintenance* (PM) terjadwal & *Corrective Maintenance* (CM) work order, *downtime tracking*, suku cadang ringkas (kontrak pasif ke `WHMS`), verifikasi pasca-perbaikan (`maker !== checker`). | **HIGH** | `Inc. 07` |
| `OPS-GAP-08` | Kategori PKP-PK (*RFF Category*) | Belum tersedia. | Mesin evaluasi deterministik kategori PKP-PK (*remission/downgrade alert*) — **formula & ambang numerik wajib mengacu salinan resmi terverifikasi** (`PR-DJPU 06/2026`, `Annex 14`, `Doc 9137 Part 1`). | **CRITICAL** | `Inc. 08` |
| `OPS-GAP-09` | Pelaporan Operasional | Belum tersedia (hanya laporan latihan AAR). | Laporan harian shift, log kesiapan armada/bahan pemadam, *downtime* & rekap PM/CM; ekspor CSV aman (*formula-injection safe*) & tata letak cetak A4 (*hindari bug `UX-AAR-01/02`*). | **MEDIUM** | `Inc. 09` |
| `OPS-GAP-10` | Anggaran Operasional | Rute *placeholder* `/modules/budget-planning` (`In Development`). | Usulan RKAP/anggaran operasional & pemeliharaan, tautan kebutuhan *sparepart/agent*, pelacakan pagu vs rencana (tanpa integrasi ERP keuangan langsung). | **MEDIUM** | `Inc. 09` |
| `OPS-GAP-11` | Compliance Operasional | `shared/aepCompliance.ts` khusus latihan & belum sinkron (`REG-SYNC-01`). | Ekstensi register operasional + sinkronisasi `PR-DJPU 06/2026` (`in_force`), `PR 30/2022` (`revoked`), `Doc 9137 Part 1`; rute `/modules/readiness-compliance`. | **HIGH** | `Inc. 10` |
| `OPS-GAP-12` | Readiness Dashboard | `DashboardPage.tsx` hanya menampilkan ringkasan dokumen/user/regulasi. | Dasbor Kesiapsiagaan Operasional terintegrasi (strict **`NO DATA`**, pure SVG charts, tanpa angka palsu, *read-only* snapshot lintas `Inc. 01–10`). | **HIGH** | `Inc. 11` |
| `OPS-GAP-13` | Layered RBAC Operasional | `shared/rbac.ts` *frozen* tanpa *permission* operasional granular. | Lapisan **`OPS_GRANULAR_RBAC_MATRIX`** (`hasOpsCapability()`) di atas `10 × 18` *frozen permissions* — *zero mutation* ke `shared/rbac.ts` hingga disetujui Owner. | **HIGH** | `Inc. 01` |
| `OPS-GAP-14` | Kesiapan Infrastruktur & Visual UAT | Blocker `CR-STAB-001` masih terbuka. | `INFRA-MALWARE-01`, `INFRA-SANDBOX-01`, `STORAGE-RULES-01`, `QA-VIS-01`, `SEC-CSP-01/02`, `DEP-AUDIT-01` **tetap terbuka** dan menghalangi produksi. | **CRITICAL** | Lintas-program (IT/SOC/QA) |

---

## 3. Kesimpulan Audit

Arsitektur eksisting **sangat bersih** dan siap mendukung perluasan `CR-OPS-001` secara modular **tanpa menulis ulang** fondasi `Stage 1–3` atau mengganggu `CR-AEP-001`. Tidak ada duplikasi kode untuk domain operasional harian, namun pengaktifan tiga rute *placeholder* serta sinkronisasi regulasi `REG-SYNC-01` wajib direncanakan disiplin di dalam roadmap `Inc. 01–11`.

**Increment 01–11: NOT AUTHORIZED.**  
**PRODUCTION READINESS — BLOCKED.**
