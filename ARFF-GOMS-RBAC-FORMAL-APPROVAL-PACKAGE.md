# PAKET PENGESAHAN FORMAL MATRIKS RBAC — ARFF-GOMS CGK
## Gate 3 (Revisi Review): Penguatan Evaluasi SoD Penghapusan Dokumen, `INC2-002` & Dual Control Admin

- **Organisasi:** PT Angkasa Pura Indonesia — Divisi ARFF / PKP-PK
- **Bandar Udara:** Bandar Udara Internasional Soekarno-Hatta (`CGK/WIII`)
- **Sistem:** ARFF Governance & Operational Management System (`ARFF-GOMS CGK`)
- **Acuan Sumber Aktual:** `shared/rbac.ts` (baris 1–194), `shared/types.ts` (baris 99), `server/services/documentService.ts:506-620`, `server/services/exerciseService.ts:444-455`, `firestore.rules:69-79,487-519,598-609`
- **Status Tata Kelola Saat Ini:** **`isDraftGovernance: true`** pada seluruh 10 role (belum disahkan)
- **Tanggal Revisi Review:** 23 Desember 2026
- **Kepatuhan Gate 3:** **0 perubahan** dilakukan pada `shared/rbac.ts`, `firestore.rules`, `storage.rules`, daftar role/permission, maupun nilai `isDraftGovernance`.

---

## 1. Tujuan Pengesahan

Dokumen ini menjadi paket pengesahan formal bagi **10 peran (*role*)** dan **18 kode izin (*permission*)** yang saat ini berjalan pada `ARFF-GOMS CGK`, dilengkapi evaluasi mendalam atas celah *separation of duties* (SoD) pada penghapusan dokumen, penyelesaian latihan (`INC2-002`), serta pengawasan independen terhadap `system_administrator`.

---

## 2. Daftar 18 Kode Izin Aktual (`ALL_PERMISSIONS`)

*(Tidak diubah dari `shared/rbac.ts`.)*

| No | Kode Izin | Label | Grup Modul |
|---:|---|---|---|
| 1 | `dashboard.read` | Akses Dasbor | Dasbor Utama |
| 2 | `users.read` | Lihat Pengguna | Manajemen Pengguna |
| 3 | `users.create` | Otorisasi Pengguna Baru | Manajemen Pengguna |
| 4 | `users.update` | Ubah Profil & Allowlist | Manajemen Pengguna |
| 5 | `users.suspend` | Aktifkan / Tangguhkan Akun | Manajemen Pengguna |
| 6 | `roles.read` | Lihat Matriks Peran | RBAC |
| 7 | `roles.assign` | Tetapkan Peran Pengguna | RBAC |
| 8 | `audit.read` | Lihat Jejak Audit | Jejak Audit |
| 9 | `audit.export` | Ekspor Jejak Audit | Jejak Audit |
| 10 | `documents.read` | Lihat & Unduh Dokumen | Manajemen Dokumen |
| 11 | `documents.upload` | Unggah Dokumen & Versi Baru | Manajemen Dokumen |
| 12 | `documents.update` | Ubah Metadata Dokumen | Manajemen Dokumen |
| 13 | `documents.delete` | Ajukan & Putuskan Penghapusan | Manajemen Dokumen |
| 14 | `settings.read` | Lihat Pengaturan Sistem | Pengaturan Sistem |
| 15 | `settings.update` | Ubah Pengaturan Sistem | Pengaturan Sistem |
| 16 | `exercises.read` | Lihat Skenario, Jadwal & Kehadiran | Latihan Darurat |
| 17 | `exercises.manage` | Kelola Skenario AEP & Jadwal Latihan | Latihan Darurat |
| 18 | `exercises.attendance` | Catat Kehadiran Personel | Latihan Darurat |

---

## 3. Daftar 10 Peran Aktual & Pemilik Kewenangan

*(Seluruh kolom Pemilik Kewenangan dibiarkan kosong sampai pejabat berwenang menetapkan dan menandatangani.)*

| No | Kode Role | Nama Role | Deskripsi Aktual (`shared/rbac.ts`) | Jml Izin | Status Flag | Pemilik Kewenangan |
|---:|---|---|---|---:|---|---|
| 1 | `system_administrator` | Administrator Sistem | Pengelola fondasi sistem, otorisasi pengguna, peran, konfigurasi, dan pengawasan audit. | 18 | `isDraftGovernance: true` | *(Kosong — diisi pejabat)* |
| 2 | `department_head` | Kepala Departemen | Pimpinan divisi ARFF dengan akses tinjauan pengguna, dokumen, audit, dan keputusan penghapusan. | 13 | `isDraftGovernance: true` | *(Kosong — diisi pejabat)* |
| 3 | `arff_supervisor` | Penyelia ARFF | Penyelia operasional lapangan dengan pengelolaan dokumen operasional dan tinjauan personel. | 10 | `isDraftGovernance: true` | *(Kosong — diisi pejabat)* |
| 4 | `operational_officer` | Petugas Operasional | Petugas operasional ARFF dengan akses dasbor serta baca/unggah dokumen kerja. | 5 | `isDraftGovernance: true` | *(Kosong — diisi pejabat)* |
| 5 | `safety_risk_officer` | Petugas Keselamatan & Risiko | Petugas keselamatan dan manajemen risiko dengan akses dokumen, audit baca, dan dasbor. | 7 | `isDraftGovernance: true` | *(Kosong — diisi pejabat)* |
| 6 | `exercise_controller` | Pengendali Latihan | Pengendali latihan darurat bandara dengan akses pengelolaan dokumen latihan. | 7 | `isDraftGovernance: true` | *(Kosong — diisi pejabat)* |
| 7 | `evaluator` | Evaluator | Evaluator latihan dan kesiapsiagaan dengan akses dokumen baca dan unggah bukti. | 5 | `isDraftGovernance: true` | *(Kosong — diisi pejabat)* |
| 8 | `planning_budget_officer` | Petugas Perencanaan & Anggaran | Petugas perencanaan dan anggaran dengan pengelolaan dokumen perencanaan. | 5 | `isDraftGovernance: true` | *(Kosong — diisi pejabat)* |
| 9 | `auditor` | Auditor | Auditor internal/eksternal dengan akses baca-saja ke pengguna, peran, jejak audit, dan dokumen. | 8 | `isDraftGovernance: true` | *(Kosong — diisi pejabat)* |
| 10 | `management_viewer` | Peninjau Manajemen | Akses baca-saja terbatas ke ringkasan dasbor dan dokumen referensi. | 3 | `isDraftGovernance: true` | *(Kosong — diisi pejabat)* |

---

## 4. Matriks Role–Permission Aktual (`shared/rbac.ts`)

Keterangan: **`✓`** = Diberikan · **`—`** = Tidak Diberikan

| Kode Izin | `sys_admin` | `dept_head` | `arff_sup` | `ops_off` | `safety_off` | `ex_ctrl` | `evaluator` | `plan_bud` | `auditor` | `mgmt_view` |
|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| `dashboard.read` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `users.read` | ✓ | ✓ | ✓ | — | — | — | — | — | ✓ | — |
| `users.create` | ✓ | — | — | — | — | — | — | — | — | — |
| `users.update` | ✓ | — | — | — | — | — | — | — | — | — |
| `users.suspend` | ✓ | — | — | — | — | — | — | — | — | — |
| `roles.read` | ✓ | ✓ | ✓ | — | — | — | — | — | ✓ | — |
| `roles.assign` | ✓ | — | — | — | — | — | — | — | — | — |
| `audit.read` | ✓ | ✓ | — | — | ✓ | — | — | — | ✓ | — |
| `audit.export` | ✓ | ✓ | — | — | — | — | — | — | ✓ | — |
| `documents.read` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `documents.upload` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — | — |
| `documents.update` | ✓ | ✓ | ✓ | — | ✓ | ✓ | — | ✓ | — | — |
| `documents.delete` | ✓ | ✓ | — | — | — | — | — | — | — | — |
| `settings.read` | ✓ | ✓ | ✓ | — | — | — | — | — | ✓ | — |
| `settings.update` | ✓ | — | — | — | — | — | — | — | — | — |
| `exercises.read` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `exercises.manage` | ✓ | ✓ | ✓ | — | ✓ | ✓ | — | — | — | — |
| `exercises.attendance` | ✓ | ✓ | ✓ | ✓ | — | ✓ | ✓ | — | — | — |

---

## 5. Evaluasi Mendalam *Separation of Duties* (SoD) — Revisi Review

### 5.1 Pemisahan Pemohon & Pemberi Persetujuan Penghapusan Dokumen (**TEMUAN `G3-REV-01` — HIGH**)
- **Bukti kode aktual:**
  - `server/services/documentService.ts:562-591` (`decideDeletionRequest()`): memvalidasi `status === 'deletion_requested'` dan cakupan bandara, **tetapi TIDAK memeriksa `existing.deletionRequestedBy !== actor.uid`**.
  - `firestore.rules:496-519`: mewajibkan `incoming().deletionDecisionBy == request.auth.uid`, **tetapi TIDAK memeriksa `existing().deletionRequestedBy != request.auth.uid`**.
  - Selain itu, satu kode izin `documents.delete` dipakai baik untuk **mengajukan** maupun **memutuskan** penghapusan (hanya dimiliki `system_administrator` dan `department_head`).
- **Risiko:** Seorang `system_administrator` atau `department_head` dapat **mengajukan sekaligus menyetujui penghapusan (pengarsipan) dokumen miliknya sendiri**, sehingga meniadakan fungsi *four-eyes principle*.
- **Rekomendasi Kontrol (Belum Diimplementasikan — Tanpa Mengubah 18 Izin Saat Ini):**
  1. **Backend (`documentService.ts`):** Tolak keputusan bila `existing.deletionRequestedBy === actor.uid` dengan HTTP **`403 SELF_APPROVAL_FORBIDDEN`** (berlaku untuk keputusan `approved` maupun `rejected`? Minimal wajib pada `approved`, direkomendasikan pada keduanya).
  2. **Firestore Rules (`firestore.rules:496-519`):** Tambahkan syarat `existing().deletionRequestedBy != request.auth.uid` pada cabang `canRequestDeletion()` maupun `isAdmin()`.
  3. **Tata kelola masa depan (opsional dengan Persetujuan Perubahan RBAC):** Pertimbangkan memisahkan izin `documents.deletion_request` dan `documents.deletion_approve` pada revisi RBAC berikutnya.
  4. **Pengecualian operasional (jika hanya 1 pemegang `documents.delete` sementara):** Wajib memiliki minimal 2 akun berbeda yang memegang `documents.delete` (mis. `system_administrator` dan `department_head`) agar pemisahan pemohon vs. penyetuju selalu dapat berjalan.

### 5.2 Evaluasi Residual `INC2-002` — Persetujuan Penyelesaian Latihan (**TEMUAN `G3-REV-02` — MEDIUM**)
- **Bukti kode aktual:**
  - `server/services/exerciseService.ts:444-455`: `updateExercise()` memeriksa transisi state machine (`terjadwal → berlangsung|dibatalkan`, `berlangsung → selesai|dibatalkan`), **tetapi siapa pun yang memiliki `exercises.manage` dapat memindahkan latihan ke `selesai` termasuk pembuat/pengelola latihan itu sendiri (`createdByUid === actor.uid`)**.
  - `firestore.rules:598-609`: aturan transisi `berlangsung → selesai` juga tidak mensyaratkan field persetujuan terpisah (`approvedByUid != existing().createdByUid`).
- **Risiko:** Pengelola latihan dapat menutup status latihan menjadi `selesai` secara sepihak tanpa verifikasi evaluator, penyelia, atau kepala departemen (serta tanpa bukti *After-Action Report* yang terkait dengan `INC2-003`).
- **Rekomendasi Kontrol (Belum Diimplementasikan):**
  1. **Alur 2 Tahap Opsional (*Four-Eyes*):** Tambahkan status atau field `completionRequestedBy` / `completionApprovedBy` (`!= createdByUid` dan `!= completionRequestedBy`) — sehingga pemindahan `berlangsung → selesai` memerlukan verifikasi pihak independen (mis. `department_head`, `arff_supervisor`, atau `evaluator`/`safety_risk_officer` sesuai keputusan organisasi).
  2. **Prasyarat Dokumen Pasca-Latihan:** Tautkan keputusan penutupan latihan dengan penyelesaian `INC2-003` (log pelaksanaan, kehadiran terkunci, evaluasi/temuan/AAR).
  3. **Sinkronisasi Rules & Backend:** Terapkan syarat yang identik pada `exerciseService.ts` dan `firestore.rules`.

### 5.3 Rancangan *Dual Control* & Pengawasan Independen untuk `system_administrator` (**TEMUAN `G3-REV-03` — HIGH**)
- **Kondisi aktual:** Peran `system_administrator` memegang seluruh **18/18 izin**, termasuk `users.create`, `users.suspend`, `roles.assign`, `settings.update`, `documents.delete`, dan `audit.export` — tanpa *dual control* bawaan atau akun pengawas independen wajib.
- **Risiko:** Penyalahgunaan wewenang oleh satu akun administrator (*single point of compromise / insider risk*) untuk membuat akun tersembunyi, menaikkan hak akses, mengubah konfigurasi keamanan, atau mengarsipkan dokumen penting.
- **Rancangan Kontrol Berlapis (Belum Diimplementasikan):**
  1. **Pemisahan Pengawasan Audit Independen:** Pastikan peran `auditor` (hanya baca + ekspor audit, tanpa izin ubah user/role/settings/dokumen) dipegang oleh **individu berbeda** dari `system_administrator`.
  2. **Peringatan Otomatis Aksi Berisiko Tinggi (*High-Privilege Alerting*):** Setiap event `roles.assign`, `users.suspend`, `settings.update`, `document.deletion_approve`, dan `auth.bootstrap` memicu salinan log ke *audit sink* eksternal read-only (mis. Cloud Logging / GCS WORM bucket pada proyek produksi) yang **tidak** dapat diubah oleh `system_administrator` aplikasi.
  3. **Larangan *Self-Privilege* & *Last-Admin Guard*:** Pertahankan penolakan mengubah peran sendiri (`RBAC-T03`) serta larangan menangguhkan/menurunkan admin aktif terakhir.
  4. **Prosedur *Dual Control* untuk Perubahan Kritis:**
     - Penetapan/pencabutan peran `system_administrator`, perubahan `settings.update` terkait keamanan, dan persetujuan penghapusan dokumen wajib memerlukan **pemohon + penyetuju berbeda** (*two-person rule*), baik lewat alur persetujuan aplikasi maupun tiket perubahan formal (dengan referensi tiket dicatat pada `metadata` event audit).
  5. **Tinjauan Akses Berkala (*Periodic Access Review*):** Tinjauan triwulanan oleh Kepala Departemen ARFF dan Audit Internal atas daftar akun aktif, riwayat `roles.assign`, dan seluruh ekspor `audit_logs`.

### 5.4 Status Kontrol SoD Lainnya
- Pemberian peran sendiri (`RBAC-T03`): **DITOLAK**.
- Persetujuan SOP (`SOP-001..008`): **DITOLAK self-approval**.
- Imutabilitas `audit_logs` (`append-only`): **DITEGAKKAN** di kode & `firestore.rules:677`.
- Pembatalan sesi saat perubahan role (`RBAC-T08`): **AKTIF**.

---

## 6. Mekanisme Pengesahan `isDraftGovernance` & Riwayat Perubahan

- **Rekomendasi Utama (Belum Diimplementasikan):** Simpan dokumen pengesahan immutable `governance_approvals/{approvalId}` (hash matriks RBAC, nomor surat, UID/peran penyetuju, timestamp server). Status `isDraftGovernance` dihitung otomatis dari kecocokan hash matriks terhadap pengesahan terakhir.
- **Riwayat:** `v1.0-draft` (10 role × 15 izin) → `v1.1-draft` (+3 izin `exercises.*`, total **18 izin**) → Gate 3 Revisi Review (23 Des 2026, **0 perubahan role/permission**).

---

## 7. Risiko Jika Tidak Disahkan

1. Ketidakpatuhan tata kelola dan temuan audit internal/eksternal akibat operasional berjalan di atas matriks draf tanpa pemilik kewenangan tertulis.
2. Risiko *insider threat* / *self-approval* bila `G3-REV-01`, `G3-REV-02`, dan `G3-REV-03` tidak ditutup sebelum produksi.
3. Hambatan dimulainya Tahap 3 (*Safety & Risk Management*) yang membutuhkan batas kewenangan pelapor vs. penilai vs. penyetuju risiko.

---

## 8. Lembar Persetujuan Formal *(Dikosongkan — Wajib Diisi Pejabat Berwenang)*

> Nama pejabat, NIP, jabatan resmi, nomor surat, tanggal, dan tanda tangan **tidak diisi otomatis**.

### A. Persetujuan Project Owner
- **Nama Lengkap:** `____________________________________`
- **NIP / ID Pegawai:** `____________________________________`
- **Jabatan:** `____________________________________`
- **Keputusan:** `[ ] Disetujui` · `[ ] Disetujui dengan Catatan` · `[ ] Ditolak`
- **Catatan / Nomor Referensi:** `____________________________________`
- **Tanggal & Waktu:** `____________________________________`
- **Tanda Tangan / Pengesahan Digital:** `____________________________________`

### B. Persetujuan Pejabat Berwenang (Divisi ARFF / PKP-PK)
- **Nama Lengkap:** `____________________________________`
- **NIP / ID Pegawai:** `____________________________________`
- **Jabatan:** `____________________________________`
- **Keputusan:** `[ ] Disetujui` · `[ ] Disetujui dengan Catatan` · `[ ] Ditolak`
- **Catatan / Nomor Referensi:** `____________________________________`
- **Tanggal & Waktu:** `____________________________________`
- **Tanda Tangan / Pengesahan Digital:** `____________________________________`

### C. Tinjauan Keamanan Informasi / Audit Internal *(Pengawasan Independen)*
- **Nama Lengkap:** `____________________________________`
- **Jabatan / Unit:** `____________________________________`
- **Tanggal & Waktu:** `____________________________________`
- **Tanda Tangan / Pengesahan Digital:** `____________________________________`
