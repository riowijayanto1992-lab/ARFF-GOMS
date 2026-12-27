# ARFF_CORE_ROLE_PERMISSION_MATRIX.md
## Matriks Peran & Hak Akses RBAC — ARFF CORE (CGK / WIII)

| Atribut | Nilai |
| --- | --- |
| Organisasi | PT Angkasa Pura Indonesia |
| Bandar Udara | Bandara Internasional Soekarno-Hatta (`CGK / WIII`) |
| Aplikasi | **ARFF CORE** (*Integrated Governance & Operational Management Platform*) |
| Sumber Kebenaran Kode | `shared/rbac.ts` (`ALL_PERMISSIONS` × `ROLE_DEFINITIONS`) |
| Dimensi Aktual Matriks | **10 Peran × 18 Izin** *(koreksi atas referensi dokumen lama yang sempat menyebut 15 izin)* |
| Status Tata Kelola | **`DRAFT — PENDING PROJECT OWNER REVIEW`** |
| Catatan Penting | Seluruh peran memiliki penanda `isDraftGovernance: true` dan **belum disahkan secara formal** untuk penggunaan produksi |

---

## 1. Daftar 10 Peran Sistem

| No | Kode Peran (`RoleCode`) | Nama Peran | Jumlah Izin | Ringkasan Tanggung Jawab |
| --- | --- | --- | :---: | --- |
| 1 | `system_administrator` | Administrator Sistem | **18 / 18** | Pengelola fondasi sistem, otorisasi pengguna, peran, konfigurasi, dan pengawasan audit. |
| 2 | `department_head` | Kepala Departemen | **13 / 18** | Pimpinan divisi ARFF dengan akses tinjauan pengguna, dokumen, audit, dan keputusan penghapusan. |
| 3 | `arff_supervisor` | Penyelia ARFF | **10 / 18** | Penyelia operasional lapangan dengan pengelolaan dokumen operasional dan tinjauan personel. |
| 4 | `operational_officer` | Petugas Operasional | **5 / 18** | Petugas operasional ARFF dengan akses dasbor serta baca/unggah dokumen kerja. |
| 5 | `safety_risk_officer` | Petugas Keselamatan & Risiko | **7 / 18** | Petugas keselamatan dan manajemen risiko dengan akses dokumen, audit baca, dan dasbor. |
| 6 | `exercise_controller` | Pengendali Latihan | **7 / 18** | Pengendali latihan darurat bandara dengan akses pengelolaan dokumen latihan. |
| 7 | `evaluator` | Evaluator | **5 / 18** | Evaluator latihan dan kesiapsiagaan dengan akses dokumen baca dan unggah bukti. |
| 8 | `planning_budget_officer` | Petugas Perencanaan & Anggaran | **5 / 18** | Petugas perencanaan dan anggaran dengan pengelolaan dokumen perencanaan. |
| 9 | `auditor` | Auditor | **8 / 18** | Auditor internal/eksternal dengan akses baca-saja ke pengguna, peran, jejak audit, dan dokumen. |
| 10 | `management_viewer` | Peninjau Manajemen | **3 / 18** | Akses baca-saja terbatas ke ringkasan dasbor dan dokumen referensi. |

---

## 2. Matriks Lengkap 10 Peran × 18 Izin

Keterangan kolom:
- **SA** = `system_administrator` · **DH** = `department_head` · **AS** = `arff_supervisor` · **OO** = `operational_officer` · **SR** = `safety_risk_officer`
- **EC** = `exercise_controller` · **EV** = `evaluator` · **PB** = `planning_budget_officer` · **AU** = `auditor` · **MV** = `management_viewer`
- `YA` = izin diberikan · `—` = izin tidak diberikan

| Kode Izin | Grup | Label Izin | SA | DH | AS | OO | SR | EC | EV | PB | AU | MV |
| --- | --- | --- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `dashboard.read` | Dasbor Utama | Akses Dasbor | YA | YA | YA | YA | YA | YA | YA | YA | YA | YA |
| `users.read` | Manajemen Pengguna | Lihat Pengguna | YA | YA | YA | — | — | — | — | — | YA | — |
| `users.create` | Manajemen Pengguna | Otorisasi Pengguna Baru | YA | — | — | — | — | — | — | — | — | — |
| `users.update` | Manajemen Pengguna | Ubah Profil & Allowlist | YA | — | — | — | — | — | — | — | — | — |
| `users.suspend` | Manajemen Pengguna | Aktifkan / Tangguhkan Akun | YA | — | — | — | — | — | — | — | — | — |
| `roles.read` | RBAC | Lihat Matriks Peran | YA | YA | YA | — | — | — | — | — | YA | — |
| `roles.assign` | RBAC | Tetapkan Peran Pengguna | YA | — | — | — | — | — | — | — | — | — |
| `audit.read` | Jejak Audit | Lihat Jejak Audit | YA | YA | — | — | YA | — | — | — | YA | — |
| `audit.export` | Jejak Audit | Ekspor Jejak Audit | YA | YA | — | — | — | — | — | — | YA | — |
| `documents.read` | Manajemen Dokumen | Lihat & Unduh Dokumen | YA | YA | YA | YA | YA | YA | YA | YA | YA | YA |
| `documents.upload` | Manajemen Dokumen | Unggah Dokumen & Versi Baru | YA | YA | YA | YA | YA | YA | YA | YA | — | — |
| `documents.update` | Manajemen Dokumen | Ubah Metadata Dokumen | YA | YA | YA | — | YA | YA | — | YA | — | — |
| `documents.delete` | Manajemen Dokumen | Ajukan & Putuskan Penghapusan | YA | YA | — | — | — | — | — | — | — | — |
| `settings.read` | Pengaturan Sistem | Lihat Pengaturan Sistem | YA | YA | YA | — | — | — | — | — | YA | — |
| `settings.update` | Pengaturan Sistem | Ubah Pengaturan Sistem | YA | — | — | — | — | — | — | — | — | — |
| `exercises.read` | Latihan Darurat | Lihat Skenario, Jadwal & Kehadiran | YA | YA | YA | YA | YA | YA | YA | YA | YA | YA |
| `exercises.manage` | Latihan Darurat | Kelola Skenario AEP & Jadwal Latihan | YA | YA | YA | — | YA | YA | — | — | — | — |
| `exercises.attendance` | Latihan Darurat | Catat Kehadiran Personel | YA | YA | YA | YA | — | YA | YA | — | — | — |

---

## 3. Catatan Akses Halaman & Keterbatasan Saat Ini
- Halaman **Peran & Hak Akses** (`/roles`) bersifat **baca-saja** (`GET /api/rbac/roles`, izin `roles.read`: SA, DH, AS, AU). Penetapan peran ke pengguna dilakukan melalui `/users` (`roles.assign`: hanya SA).
- **CRUD definisi peran kustom** (buat/ubah/hapus peran) **tidak tersedia** pada arsitektur backend saat ini dan berada di luar ruang lingkup CR-001.
- Akses cepat **Pengaturan Sistem** (`/settings`) diselaraskan dengan izin `settings.read` (SA, DH, AS, AU) pada CR-001 (`CR001-02`).
- Halaman **Profil Saya** (`/profile`) bersifat **baca-saja** dan dapat diakses oleh seluruh pengguna terautentikasi.
- Seluruh penegakan izin tetap dilakukan di sisi server (`server/middleware/authorize.ts`), tidak hanya pada antarmuka klien.

---

## 4. Lembar Pengesahan Formal (Menunggu Tanda Tangan)

> Status: **`DRAFT — PENDING PROJECT OWNER REVIEW`**

| Jabatan | Nama | Tanda Tangan | Tanggal | Keputusan |
| --- | --- | --- | --- | --- |
| Project Owner / ARFF Manager | ____________________ | ______________ | ____/____/2026 | ☐ Setuju ☐ Revisi |
| Airport Operation / Governance Lead | ____________________ | ______________ | ____/____/2026 | ☐ Setuju ☐ Revisi |
| Information Security / Compliance | ____________________ | ______________ | ____/____/2026 | ☐ Setuju ☐ Revisi |
