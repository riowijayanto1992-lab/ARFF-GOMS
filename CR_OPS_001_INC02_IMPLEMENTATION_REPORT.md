# ARFF CORE — STAGE 04 (`CR-OPS-001`)
## INCREMENT 02 — IMPLEMENTATION REPORT (PERSONNEL & SHIFT MANAGEMENT)

| Atribut | Nilai |
|---|---|
| **Stage / Change Request** | **Stage 04 — `CR-OPS-001`** |
| **Increment** | **`Increment 02 — Personnel & Shift Management`** |
| **Keputusan Project Owner** | `Increment 01: ACCEPTED WITH CONDITIONS` · `Increment 02: APPROVED` |
| **Lingkungan** | **`LOCAL SYNTHETIC ONLY`** |
| **Biaya Tambahan / Dependency Baru** | **`USD 0` / `0`** |
| **Tanggal** | `2026-12-30` |
| **Perubahan File Frozen / `shared/aepCompliance.ts`** | **`0`** |
| **Mutasi Live Database / Firestore** | **`0`** |

---

## 1. Hasil Audit Anti-Duplikasi Modul Existing

Sebelum implementasi, dilakukan audit baca-saja terhadap modul personel, autentikasi, kehadiran, dan master data yang telah ada:

| Modul Existing | Cakupan Existing | Keputusan di `CR-OPS-001 Inc. 02` |
|---|---|---|
| `UserService` & `shared/rbac.ts` | Identitas login, peran, izin dasar, `airportScope` | **Tidak diduplikasi.** `OpsPersonnelProfile` hanya menyimpan referensi opsional `linkedUserUid: string \| null`. |
| `exerciseService.ts` / `ExerciseManagementPage.tsx` (`CR-AEP-001`) | Jadwal & kehadiran **latihan/drill** (`exercises.attendance`) | **Tidak diduplikasi.** Kehadiran operasional shift dikelola terpisah pada `ops_attendance` di domain terisolasi. |
| `opsMasterDataService.ts` (`CR-OPS-001 Inc. 01`) | 6 domain master data termasuk `station` (`STA-SYNTH-MAIN`, `STA-SYNTH-CMD`) | **Integrasi read-only.** Validasi stasiun membaca `OpsMasterDataService.list(..., { domain: 'station' })` tanpa mutasi. |
| `ARFF ACADEMY` (`shared/opsMasterData.ts`) | Pelatihan, kurikulum, dan penerbitan sertifikasi/lisensi | **Tidak diduplikasi.** Menggunakan ulang kontrak `QualificationStatusPort` secara pasif (`CONTRACT_DEFINED_NOT_INTEGRATED`). |

---

## 2. Daftar Berkas Baru Terisolasi (ZERO Modifikasi Berkas Lama)

1. `shared/opsPersonnel.ts` — Kontrak domain browser-safe (`OpsPersonnelProfile`, `OpsDutyPosition`, `OpsPletonShiftTemplate`, `OpsRosterEntry`, `OpsAttendanceRecord`, `OpsLicenseStatusSummary`, `OpsStaffingGapRow`, `OpsShiftDashboardSummary`), state machine siklus hidup, utilitas deteksi benturan shift lintas tengah malam (`shiftsOverlap`, `findRosterConflicts`), matriks RBAC berlapis (`OPS_PERSONNEL_RBAC_MATRIX` / `hasOpsPersonnelCapability`), dan adaptor pasif `ARFF_ACADEMY_QUALIFICATION`.
2. `server/services/ops/opsPersonnelSeed.ts` — Seed deterministik **`SYNTHETIC`** tanpa PII (6 profil kode `SYN-PER-001..006`, 4 posisi tugas dengan `requiredPerShift: null`, 3 template shift termasuk lintas tengah malam `SHIFT-MALAM` 22:00–06:00, 6 entri roster, 2 catatan kehadiran, 6 stub lisensi pasif).
3. `server/services/ops/opsPersonnelRepository.ts` — Adaptor penyimpanan in-memory terisolasi dengan `createSnapshot()` dan `restoreSnapshot()` atomik untuk rollback saat kegagalan pencatatan audit.
4. `server/services/ops/opsPersonnelService.ts` — Layanan domain dengan validasi Zod `.strict()`, filter anti-PII (email/NIK/nomor telepon), penjaga `SYNTHETIC`-only, integrasi baca-saja ke stasiun Inc. 01, validasi benturan jadwal, workflow tukar shift dengan SoD (`maker !== checker`), rekaman `approved`/`archived` immutable, revisi `v+1`, rollback non-destruktif `v+1`, hash kanonik SHA-256, audit wajib, ekspor CSV aman, serta kalkulasi kesiapan jujur (`INCOMPLETE_NO_BASELINE`).
5. `server/routes/opsPersonnelRoutes.ts` — Router Express terisolasi (sengaja **tidak** dipasang ke `server/app.ts`) dengan `authenticate` dan header `X-Content-Type-Options: nosniff` pada ekspor CSV.
6. `ops-personnel-preview.html`, `src/pages/ops/opsPersonnelPreviewMain.tsx`, `src/pages/ops/OpsPersonnelPreview.tsx` — Preview responsif terisolasi (sengaja **tidak** dipasang ke `src/App.tsx`) berisi 5 tab: **Dashboard**, **Kalender**, **Personel**, **Kehadiran**, dan **Tata Kelola**, dilengkapi simulator peran/cakupan bandara, validasi benturan langsung, pemisahan akses `L3_RESTRICTED`, dan aksi SoD.
7. `tests/crOps001.inc02.opsPersonnel.test.ts` — Suite pengujian unit, keamanan, integrasi Inc. 01, port pasif `ARFF ACADEMY`, dan HTTP router terisolasi.

---

## 3. Kontrol Keamanan, Privasi & Kejujuran Data

- **Zero PII & Zero Fabricated Standards:** Tidak ada nama asli, NIP, email, nomor telepon, atau alamat. Seluruh posisi tugas mempertahankan `requiredPerShift: null` sehingga evaluasi kesiapan menampilkan **`INCOMPLETE_NO_BASELINE`** (`isActualCompliance: false`) dan tidak pernah mengklaim kepatuhan aktual.
- **Zero `documents.delete` Proxy:** Seluruh kapabilitas pada `OPS_PERSONNEL_RBAC_MATRIX` memakai izin dasar `dashboard.read`, `documents.upload`, `documents.update`, `exercises.manage`, atau `exercises.attendance` bersama validasi ganda izin kanonik peran.
- **Isolasi Bandara & Klasifikasi `L1–L4`:** Akses lintas bandara ditolak (*fail-closed*), dan entitas `L3_RESTRICTED` (`per_synth_06`, `rst_synth_06`) disembunyikan dari peran tanpa `ops.personnel.restricted_read`.
- **Validasi Benturan Jadwal & SoD Tukar Shift:** Mencegah tumpang tindih jam kerja pada hari yang sama maupun lintas tengah malam (`22:00–06:00` terhadap shift dini hari berikutnya), serta memblokir *self-approval* pada persetujuan roster maupun tukar shift (`403 SOD_VIOLATION`).
- **Immutability, SHA-256 & Atomic Rollback:** Hash `snapshotSha256` mengecualikan field pointer volatil (`snapshotSha256`, `updatedAt`, `isLatestVersion`) sehingga hash versi `approved` tetap identik saat revisi/rollback membuat versi `v+1`.
- **Port Eksternal Pasif:** `ARFF_ACADEMY_QUALIFICATION` berstatus **`CONTRACT_DEFINED_NOT_INTEGRATED`** (`networkCallsAllowed: false`), mengembalikan **`STATUS_UNAVAILABLE`** (*fail-closed*).

---

**Increment 03–11: NOT AUTHORIZED.**  
**PRODUCTION READINESS — BLOCKED.**
