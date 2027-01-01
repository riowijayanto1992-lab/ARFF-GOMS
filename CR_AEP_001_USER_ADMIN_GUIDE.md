# ARFF CORE — CR-AEP-001 User & Administrator Guide

**Program:** ARFF CORE — Emergency Exercise Management (`CR-AEP-001`)  
**Scope:** Increment 01–12 (`NON-PRODUCTION SYNTHETIC ONLY`)  
**Peringatan:** Panduan ini berlaku **khusus untuk lingkungan pratinjau non-produksi**. Modul sintetis `CR-AEP-001` **dilarang** diaktifkan pada operasi bandara nyata, dispatch, atau pelaporan kepatuhan aktual.

---

## 1. Panduan Pengguna (User Guide)

### 1.1 Akses Workspace Terpadu
- Buka halaman pratinjau terpadu: **`/aep-workspace-preview.html`** (hanya tersedia di mode non-production).
- Header menampilkan sapaan dinamis waktu `Asia/Jakarta` (WIB) dan jam digital real-time `HH:mm:ss WIB`:
  - **Pagi:** `04.00–10.59 WIB`
  - **Siang:** `11.00–14.59 WIB`
  - **Sore:** `15.00–17.59 WIB`
  - **Malam:** `18.00–03.59 WIB`
- Navigasi desktop menggunakan **sidebar kiri**; pada layar mobile gunakan tombol **menu drawer**.

### 1.2 Alur Kerja End-to-End Latihan Sintetis
1. **Modul Eksisting (Tetap Aktif & Tidak Diubah):**
   - `Jadwal Latihan PKP-PK`
   - `Skenario AEP`
   - `Kehadiran Personel`
2. **Alur Latihan `CR-AEP-001` (Inc. 01–11):**
   - **Inc. 01–03 (Master Data, Scenario Builder, Deterministic Generator):** Susun skenario sintetis tanpa AI/LLM aktif.
   - **Inc. 04–05 (MSEL & Tabletop Simulation):** Rancang suntikan skenario dan jalankan simulasi meja.
   - **Inc. 06 (Resource & Agency Coordination):** Petakan struktur komando, matriks komunikasi, dan gap sumber daya sintetis.
   - **Inc. 07 (Exercise Evaluation):** Catat bukti dan evaluasi berbasis penilai manusia.
   - **Inc. 08 (After Action Report / AAR):** Susun AAR dan pratinjau cetak `A4`.
   - **Inc. 09 (CAPA):** Lacak akar masalah, PIC, target waktu, bukti selesai, dan verifikasi efektivitas independen.
   - **Inc. 10 (Regulatory Compliance Mapping):** Pemetaan referensi regulasi sumber primer terverifikasi. `PM 83/2017` ditandai dicabut; AEP/SOP internal CGK tetap `PENDING_INTERNAL_CGK_SOURCE`.
   - **Inc. 11 (Exercise Intelligence Dashboard):** Pantau ringkasan read-only. Metrik tanpa sumber atau denominator resmi wajib ditampilkan sebagai **`NO DATA`**.

### 1.3 Pratinjau Modul Terisolasi
- `/aep-scenario-builder-preview.html`
- `/aep-scenario-generator-preview.html`
- `/aep-msel-builder-preview.html`
- `/aep-tabletop-sim-preview.html`
- `/aep-coordination-preview.html`
- `/aep-evaluation-preview.html`
- `/aep-aar-preview.html`
- `/aep-capa-preview.html`
- `/aep-compliance-preview.html`
- `/aep-intelligence-preview.html`

### 1.4 Ekspor CSV Aman
Seluruh endpoint ekspor CSV (CAPA, Compliance, Intelligence) menyertakan proteksi header `X-Content-Type-Options: nosniff` dan hanya mengekspor data yang lolos filter RBAC, kerahasiaan, dan `airportScope`.

---

## 2. Panduan Administrator (Administrator Guide)

### 2.1 Kontrol Akses, SoD & Kerahasiaan
- **Autentikasi wajib:** Request tanpa autentikasi ditolak dengan `401`.
- **Isolasi Bandara (`airportScope`):** Akses lintas bandara ditolak dengan `403`.
- **Klasifikasi Kerahasiaan (`L3_RESTRICTED`):** Disaring untuk role non-privileged di seluruh modul.
- **Segregation of Duties (SoD):**
  - Penyusun/pelaksana tindakan **tidak dapat** menyetujui atau memverifikasi pekerjaannya sendiri (CAPA verification, Compliance review, AAR approval).
  - Persetujuan akhir rekaman `L3_RESTRICTED` wajib melewati **executive approval gate**.
- **Audit Trail:** Setiap aksi `SUCCESS` dan `DENIED` dicatat pada audit logger dengan identitas aktor, aksi, resource, dan timestamp.

### 2.2 Fail-Closed Production Guard
Router `server/routes/aepWorkspaceRoutes.ts`:
- Secara default **tidak di-mount** pada `server/app.ts`.
- Menolak seluruh request dengan `403 SYNTHETIC_MODULE_BLOCKED_IN_PRODUCTION` saat `NODE_ENV === 'production'`.
- **Jangan** memasang `createAepWorkspaceRoutes` ke `server/app.ts` sebelum seluruh blocker produksi pada `CR_AEP_001_PRODUCTION_READINESS_ASSESSMENT.md` diselesaikan dan mendapat persetujuan tertulis Project Owner.

### 2.3 Perintah Verifikasi Standar
```bash
# Uji khusus Increment 12
NODE_ENV=test npx tsx --test tests/crAep001.inc12.integrationUat.test.ts

# Regresi penuh sequential (target: 790/790 PASS)
NODE_ENV=test npm test -- --test-concurrency=1

# TypeScript check
npx tsc --noEmit

# Audit dependensi
bun audit --json
```

### 2.4 Prosedur Rollback ke Pra-Increment 12
Snapshot tersimpan di `docs/archive/pre-cr-aep-001-inc12-snapshot/` (`6` berkas `.bak` + `SNAPSHOT_SHA256.txt`):
1. Verifikasi checksum pada `SNAPSHOT_SHA256.txt`.
2. Pulihkan `package.json.bak` ke `package.json` jika diperlukan membatalkan registrasi uji Inc. 12.
3. Hapus hanya 5 berkas baru Increment 12 (`server/routes/aepWorkspaceRoutes.ts`, `aep-workspace-preview.html`, `src/pages/aep/workspacePreviewMain.tsx`, `src/pages/aep/AepWorkspacePreview.tsx`, `tests/crAep001.inc12.integrationUat.test.ts`) bila ingin kembali penuh ke Increment 11 (`774/774 PASS`).
4. Jalankan ulang `NODE_ENV=test npm test -- --test-concurrency=1` untuk memastikan baseline pulih.

---

## 3. Batasan Operasional
- Tidak ada koneksi ke dispatch nyata, radio komunikasi, kendaraan ARFF, atau sistem operasional CGK.
- Tidak ada dependency baru, tidak ada pemrosesan dokumen live (masih `BLOCKED`), dan tidak ada AI/LLM aktif.
