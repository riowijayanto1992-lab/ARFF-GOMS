# CR-AUTH-002B — Implementation Report
## Persistent Database Foundation & Backend Startup Hydration

- **Organisasi:** PT Angkasa Pura Indonesia
- **Bandar Udara:** Bandar Internasional Soekarno-Hatta (`CGK / WIII`)
- **Aplikasi:** ARFF CORE
- **Change Request:** `CR-AUTH-002B`
- **Baseline Sebelumnya:** `POST CR-AUTH-002A` (`141 / 141 PASS`)
- **Lingkungan:** `NON-PRODUCTION ONLY`
- **Arsitektur Target:** `OPTION A` (Server-side persistent Firestore + centralized backend authorization + Google SSO + RBAC 10×18 + least-privilege IAM)
- **Status Proyek Firebase Aktual:** `UNVERIFIED` (tidak mengasumsikan Starter Tier maupun proyek organisasi tanpa bukti)
- **Status Produksi:** `NOT READY` / `PRODUCTION DEPLOYMENT NOT AUTHORIZED`

---

## 1. Executive Summary

`CR-AUTH-002B` telah **diimplementasikan secara lokal (non-production)** untuk menutup seluruh celah *write-through persistence*, *bounded startup hydration*, *partial/critical hydration failure handling*, *explicit persistence state separation*, serta pembersihan artefak *legacy* `server/security/password.ts`.

- **Hasil Pengujian Otomatis:** **`161 / 161 PASS`** (`141` *existing regression tests* + `20` skenario baru `PERSIST-001` s.d. `PERSIST-020`), `0 fail`, `0 skipped`, `0 cancelled` (`22,26 detik`).
- **TypeScript (`tsc --noEmit`):** **`PASS` (`0 error`)**.
- **Production Build (`vite build`):** **`PASS`**.
- **Temuan Keamanan Tambahan yang Langsung Diperbaiki:** Saat *hydration* penuh tabel `users` diaktifkan pada *restart*, pengujian regresi `G2-REV-03 & IND-02` menangkap risiko *email-to-UID re-binding* pada akun yang sudah terikat ke Firebase UID nyata. Perbaikan diterapkan pada `server/services/authService.ts` sehingga *email-to-UID binding* hanya diizinkan untuk catatan pra-registrasi berawalan placeholder `usr_*`.
- **Pembersihan Legacy:** `server/security/password.ts` (terverifikasi `0` referensi aktif di kode runtime maupun pengujian) telah dihapus dengan cadangan lengkap di snapshot rollback.
- **Batasan Penting:** Tidak ada perubahan pada Firebase Console, IAM, *billing*, Firestore/Storage Rules, maupun *deployment* produksi. Pengujian berbasis *mock adapter* **tidak** membuktikan keberhasilan persistensi Cloud Firestore aktual.

---

## 2. Baseline Verification

Sebelum perubahan kode dilakukan, seluruh pemeriksaan *baseline* dijalankan dan lulus:
- `NODE_ENV=test npm test`: **`141 / 141 PASS`** (`20,57 detik`) — `VERIFIED`
- `npx tsc --noEmit` (`npm run lint`): **`PASS` (`0 error`)** — `VERIFIED`
- `npm run build` (`vite build`): **`PASS` (`1,45 detik`)** — `VERIFIED`
- Referensi `server/security/password.ts`: **`0` referensi impor aktif** di runtime maupun pengujian — `VERIFIED`
- Snapshot rollback pra-perubahan: **`14 / 14` file tersalin & terverifikasi SHA-256** di `docs/archive/pre-cr-auth-002b-snapshot/` — `VERIFIED`

---

## 3. Files Created, Modified, and Deleted

| Aksi | File | Ringkasan Perubahan |
| :--- | :--- | :--- |
| **CREATED** | `tests/crAuth002b.persistence.test.ts` | 20 pengujian otomatis `PERSIST-001` s.d. `PERSIST-020` (*mock persistence adapter*). |
| **CREATED** | `docs/archive/pre-cr-auth-002b-snapshot/*` | 14 berkas `.bak` + `MANIFEST.json` lengkap dengan hash SHA-256. |
| **CREATED** | `CR_AUTH_002B_IMPLEMENTATION_REPORT.md` | Laporan utama implementasi. |
| **CREATED** | `CR_AUTH_002B_PERSISTENCE_MATRIX.md` | Matriks cakupan koleksi & mekanisme hidrasi/persistensi. |
| **CREATED** | `CR_AUTH_002B_TEST_REPORT.md` | Laporan hasil pengujian terklasifikasi (*unit/mock/emulator/cloud/restart*). |
| **CREATED** | `CR_AUTH_002B_ROLLBACK_PLAN.md` | Prosedur pemulihan & daftar file baru/dihapus. |
| **CREATED** | `CR_AUTH_002B_COST_ASSESSMENT.md` | Estimasi biaya Firestore untuk 10–500 pengguna aktif. |
| **MODIFIED** | `shared/types.ts` | Menambahkan tipe `PersistenceState` (`PERSISTENT_FIRESTORE`, `LOCAL_EMULATOR`, `DEVELOPMENT_MEMORY`, `PERSISTENCE_UNAVAILABLE`). |
| **MODIFIED** | `server/firebase/admin.ts` | Menambahkan deteksi eksplisit `FIRESTORE_EMULATOR_HOST` (`isFirestoreEmulatorConfigured()`) tanpa mengubah konfigurasi cloud. |
| **MODIFIED** | `server/store/memoryStore.ts` | Menambahkan penanda `persistenceHydrationFailed` agar kegagalan baca DB tidak dianggap database kosong. |
| **MODIFIED** | `server/store/stage2FirestoreSync.ts` | *Bounded & idempotent startup hydration* lintas seluruh koleksi Stage 1 & Stage 2, penanganan *critical vs partial failure*, *lazy readers* (`fetchDocumentVersions`, `fetchAuditEventById`), perluasan `ScopedDeltaTracker`/`rollbackScopedDelta`, dan *write hooks* untuk `system_config`, `documents`, `document_versions`, `aep_scenarios`, `exercises`, `exercise_attendance`. |
| **MODIFIED** | `server/services/authService.ts` | `isBootstrapRequired()` mengembalikan `false` saat `persistenceHydrationFailed === true`; persistensi `saveUser` saat login; pembatasan *email-to-UID binding* hanya untuk placeholder `usr_*`. |
| **MODIFIED** | `server/services/userService.ts` | Menambahkan `saveUser` setelah audit wajib pada `create`, `updateProfile`, `assignRole`, dan `setStatus`. |
| **MODIFIED** | `server/services/configService.ts` | Menambahkan `saveSystemConfig` setelah audit wajib pada `updateConfig`. |
| **MODIFIED** | `server/services/documentService.ts` | Menambahkan `saveDocument` dan `saveDocumentVersion` pada seluruh mutasi dokumen & versi. |
| **MODIFIED** | `server/services/exerciseService.ts` | Menambahkan `saveAepScenario`, `saveExercise`, dan `saveExerciseAttendance` pada seluruh mutasi latihan & absensi. |
| **MODIFIED** | `server/app.ts` | Mengangkat `flushStage2Writes` (*atomic WriteBatch + scoped rollback*) ke `/api/users`, `/api/documents`, `/api/exercises`, dan `/api/system`; menyeragamkan pesan gagal Bahasa Indonesia yang aman: `"Sistem sementara belum dapat mengakses data. Silakan coba beberapa saat lagi."` |
| **MODIFIED** | `server/routes/systemRoutes.ts` | Menambahkan `persistenceState` non-sensitif pada `/health` dan fallback `/persistence-status`. |
| **MODIFIED** | `server.ts` | Menyesuaikan log *startup* non-rahasia berdasarkan `persistenceState`. |
| **MODIFIED** | `package.json` | Mendaftarkan `tests/crAuth002b.persistence.test.ts` ke skrip `test`. |
| **DELETED** | `server/security/password.ts` | Artefak *legacy* tanpa referensi aktif (telah dicadangkan di snapshot rollback). |

---

## 4. Persistence Architecture & State Separation

1. **`PERSISTENT_FIRESTORE`** — Terhubung ke Cloud Firestore server-side (proyek standar + izin minimum `roles/datastore.user`).
2. **`LOCAL_EMULATOR`** — Terhubung secara eksplisit melalui `FIRESTORE_EMULATOR_HOST` (hanya non-produksi).
3. **`DEVELOPMENT_MEMORY`** — Mode memori lokal eksplisit untuk pengembangan/pengujian non-produksi.
4. **`PERSISTENCE_UNAVAILABLE`** — Digunakan saat `NODE_ENV=production` tanpa koneksi Firestore aktif atau saat hidrasi domain kritis (`system_bootstrap`, `users`) gagal.

Aturan *fail-closed* yang ditegakkan:
- `ALLOW_IN_MEMORY_ADAPTER=true` tetap diabaikan tanpa syarat pada `NODE_ENV=production`.
- Tidak ada *silent fallback* ke memori lokal pada produksi (`HTTP 503 PERSISTENCE_UNAVAILABLE`).
- Pesan antarmuka pengguna untuk kegagalan persistensi diseragamkan: *"Sistem sementara belum dapat mengakses data. Silakan coba beberapa saat lagi."* tanpa *raw Firebase error* atau *stack trace*.
- Tidak ada redesign UI; logo resmi ARFF, halaman login, latar Fire Station, dasbor, navigasi, dan tipografi tetap utuh.

---

## 5. Administrator Persistence & Provisioning Governance

- Tidak ada *hardcoded administrator email* maupun *password* lokal (file *legacy* `server/security/password.ts` telah dihapus).
- `INITIAL_ADMIN_UID` tetap terkontrol dan tidak otomatis menetapkan pengguna pertama sebagai administrator.
- Kunci `system_bootstrap/CGK` dipulihkan lebih dulu saat *startup* sebagai domain kritis; jika gagal dibaca, `isBootstrapRequired()` mengembalikan `false` sehingga *re-bootstrap* tidak pernah terbuka.
- Transaksi atomik `claimBootstrapLockAtomic()` tetap wajib di produksi.
- Akun administrator disimpan di koleksi `users` dengan `role: 'system_administrator'` (tidak membuat koleksi `administrators` duplikat).
- *Email-to-UID binding* diperketat khusus untuk placeholder `usr_*` agar UID Firebase yang sudah terikat tidak dapat ditimpa.

---

## 6. Startup Hydration & Performance Assessment

- **Bounded Hydration:** `readBoundedDocs()` menerapkan `orderBy` + `limit` di sisi server bila didukung adapter (Admin SDK / Emulator), dengan batas default: `users: 500`, `audit_logs: 200` (terbaru), `documents: 200` (terbaru), `versions/doc: 20`, `aep_scenarios: 200`, `exercises: 200`, `attendance/exercise: 200`, `stage2: 200/koleksi`, `server_sessions: 500` (aktif & belum kedaluwarsa).
- **Lazy Readers:** `fetchDocumentVersions(documentId, max)` dan `fetchAuditEventById(eventId)` disiapkan agar histori lama tidak membebani memori saat *startup*.
- **Partial Failure Resilience:** Kegagalan baca koleksi non-kritis (`exercises`, `audit_logs`, dll.) dicatat dalam `partialHydrationErrors` dengan `hydrationStatus: 'partial'` tanpa menghapus domain lain yang sudah pulih.
- **Idempotency:** Menjalankan `attachAndHydrate()` berulang kali menghasilkan jumlah entitas identik tanpa duplikasi (`PERSIST-013`, `PERSIST-018`).

---

## 7. Status Kepatuhan & Ringkasan Verifikasi

| Area | Status Faktual |
| :--- | :--- |
| Implementasi persistence layer & bounded hydration | `IMPLEMENTED` / `VERIFIED` (mock) |
| Pembersihan legacy `server/security/password.ts` | `VERIFIED` (`0` referensi tersisa) |
| Pengujian otomatis (`161 / 161 PASS`) | `VERIFIED` (unit & mock persistence) |
| TypeScript (`tsc --noEmit`) & Build (`vite build`) | `VERIFIED` |
| Firestore Emulator integration testing | `BLOCKED` (Java JRE/JDK tidak tersedia di container; Firebase CLI `15.39.0` terpasang) |
| Cloud Firestore aktual & IAM `roles/datastore.user` | `BLOCKED` / `NOT TESTED` (belum ada otorisasi cloud & izin IAM) |
| Status proyek Firebase (`Starter Tier` vs organisasi) | `UNVERIFIED` |
| **Production Readiness** | **`NOT READY`** |

---

## 8. Outstanding Risks, Manual Actions & Pending Decisions

### Risiko Tersisa
1. Integrasi Cloud Firestore aktual dan izin IAM belum diverifikasi secara langsung.
2. Pengujian Firebase Emulator belum dapat dijalankan di lingkungan ini karena runtime Java tidak tersedia.
3. Penyelarasan penuh `firestore.rules` dan `storage.rules` serta publikasi aturan berada di luar cakupan (dijadwalkan di `CR-AUTH-002C`).
4. Snapshot historis pra-`CR-AUTH-001` masih memiliki keterbatasan 9 file sebagaimana tercatat sebelumnya (snapshot `CR-AUTH-002B` ini **lengkap 14/14 file** dengan SHA-256).

### Tindakan Manual yang Diperlukan dari Project Owner
1. Konfirmasi kepemilikan proyek Firebase `gen-lang-client-0975147263` (**Starter Tier** atau **proyek GCP/Firebase milik organisasi**).
2. Jika ingin menjalankan *emulator test* lokal, jalankan pada mesin dengan Java JDK 17+ terpasang dan file `firebase.json` lokal.
3. Sebelum masuk ke integrasi cloud: siapkan `SESSION_SECRET` (256-bit acak) dan `INITIAL_ADMIN_UID` langsung di Google AI Studio / Cloud Run Secret Manager (jangan melalui chat).

### Keputusan Project Owner yang Menunggu (`PENDING APPROVAL`)
1. Persetujuan melanjutkan ke **`CR-AUTH-002C`** (penyelarasan penuh & audit `firestore.rules` + `storage.rules` tanpa publikasi otomatis ke produksi).
2. Konfirmasi status proyek Firebase & keputusan aktivasi *billing*/*budget alert* / IAM `roles/datastore.user` bila target adalah integrasi Cloud Firestore aktual.
