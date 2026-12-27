# CR-AUTH-002B — Test Report

- **Target:** Minimum `141` existing tests + `20` skenario baru = `161` automated tests (`0 fail`, `0 skipped`).
- **Hasil Aktual:** **`161 / 161 PASS`** (`0 fail`, `0 cancelled`, `0 skipped`, durasi `22.26s`).
- **TypeScript (`tsc --noEmit`):** **`PASS` (`0 error`)**.
- **Production Build (`vite build`):** **`PASS`**.

---

## 1. Klasifikasi Jenis Pengujian

| Kategori Pengujian | Status | Keterangan Faktual |
| :--- | :--- | :--- |
| **Unit Testing** | `VERIFIED` | RBAC `10 × 18`, validasi token, sanitasi error, logika `isBootstrapRequired`, deteksi `PersistenceState`. |
| **Mock Persistence Testing** | `VERIFIED` | `161 / 161 PASS` menggunakan adapter Firestore-kompatibel terisolasi (`MockFirestoreAdapter` & `TransactionalFakeFirestoreDb`) dengan dukungan `orderBy`, `limit`, `batch`, `runTransaction`, dan *fault injection*. |
| **Emulator Integration Testing** | `BLOCKED` | Firebase CLI `15.39.0` terpasang, namun **Java runtime (JDK/JRE) tidak tersedia** di lingkungan container (`NO_JAVA`) dan belum ada `firebase.json` lokal. |
| **Actual Cloud Integration Testing** | `NOT TESTED` | Tidak diotorisasi dalam `CR-AUTH-002B`; izin IAM `roles/datastore.user` belum aktif pada akun layanan pratinjau. |
| **Actual Server Restart Testing (Cloud)** | `NOT TESTED` | Pemulihan lintas *restart* telah diuji pada *fresh `MemoryStore`* di atas mock adapter (`PERSIST-001` s.d. `PERSIST-011`). Restart Cloud Run dengan Firestore aktual belum diuji. |

> **Pernyataan Kejujuran Pengujian:** Keberhasilan *mock persistence testing* memvalidasi kontrak kode, keamanan *fail-closed*, *bounded hydration*, dan konsistensi *rollback* konkuren, namun **tidak** menggantikan bukti integrasi Cloud Firestore aktual.

---

## 2. Daftar 20 Skenario Baru (`tests/crAuth002b.persistence.test.ts`)

| ID | Deskripsi | Jenis | Hasil |
| :--- | :--- | :--- | :--- |
| `PERSIST-001` | Registrasi pengguna tersimpan dan pulih setelah restart | Mock Persistence | `VERIFIED` (PASS) |
| `PERSIST-002` | Administrator awal persisten setelah restart tanpa reprovisioning | Mock Persistence | `VERIFIED` (PASS) |
| `PERSIST-003` | Matriks RBAC `10 × 18` & perubahan role pulih setelah restart | Mock Persistence | `VERIFIED` (PASS) |
| `PERSIST-004` | Status akun (`suspended`) persisten setelah restart & memblokir login | Mock Persistence | `VERIFIED` (PASS) |
| `PERSIST-005` | Kunci `system_bootstrap/CGK` tetap terkunci setelah restart | Mock Persistence | `VERIFIED` (PASS) |
| `PERSIST-006` | `system_config/CGK` memulihkan nilai tersimpan setelah restart | Mock Persistence | `VERIFIED` (PASS) |
| `PERSIST-007` | Metadata `documents` pulih dengan *bounded query* (`orderBy` + `limit`) | Mock Persistence | `VERIFIED` (PASS) |
| `PERSIST-008` | Versi dokumen persisten & mendukung lazy reader `fetchDocumentVersions()` | Mock Persistence | `VERIFIED` (PASS) |
| `PERSIST-009` | `audit_logs` dihidrasi terbatas, deduplikasi, & mendukung lazy `fetchAuditEventById()` | Mock Persistence | `VERIFIED` (PASS) |
| `PERSIST-010` | Skenario AEP (`aep_scenarios`) pulih setelah restart | Mock Persistence | `VERIFIED` (PASS) |
| `PERSIST-011` | Jadwal latihan (`exercises`) & absensi (`attendance`) pulih setelah restart | Mock Persistence | `VERIFIED` (PASS) |
| `PERSIST-012` | `server_sessions` hanya memulihkan sesi aktif, unrevoked, belum kedaluwarsa | Mock Persistence | `VERIFIED` (PASS) |
| `PERSIST-013` | Pencegahan inisialisasi ganda & duplikasi entri audit | Mock Persistence | `VERIFIED` (PASS) |
| `PERSIST-014` | Kegagalan baca domain kritis (`system_bootstrap`) fail-closed & tidak membuka bootstrap | Mock Persistence | `VERIFIED` (PASS) |
| `PERSIST-015` | Kegagalan baca parsial non-kritis mempertahankan domain lain & melapor `partial` | Mock Persistence | `VERIFIED` (PASS) |
| `PERSIST-016` | Mode produksi menolak fallback memori meski `ALLOW_IN_MEMORY_ADAPTER=true` & menampilkan pesan aman Bahasa Indonesia | Mock Persistence | `VERIFIED` (PASS) |
| `PERSIST-017` | Inisialisasi default tidak menimpa konfigurasi persisten eksisting | Mock Persistence | `VERIFIED` (PASS) |
| `PERSIST-018` | Hidrasi *startup* idempoten setelah dijalankan 3× berturut-turut | Mock Persistence | `VERIFIED` (PASS) |
| `PERSIST-019` | Kegagalan commit batch konkuren hanya membatalkan scope gagal tanpa menimpa data sukses | Mock Persistence | `VERIFIED` (PASS) |
| `PERSIST-020` | Koleksi Stage 2 tetap terhidrasi utuh bersama domain Stage 1 | Mock Persistence | `VERIFIED` (PASS) |

---

## 3. Regresi Pengujian Eksisting (`141 / 141 PASS`)

Seluruh 9 berkas pengujian eksisting tetap utuh dan lulus:
- `tests/stage1.acceptance.test.ts` — PASS
- `tests/stage2.acceptance.test.ts` — PASS
- `tests/remediation.security.test.ts` — PASS
- `tests/waveA.security.test.ts` — PASS *(termasuk `G2-REV-03 & IND-02` setelah perbaikan pembatasan email-to-UID binding ke prefix `usr_*`)*
- `tests/cr001.acceptance.test.ts` — PASS
- `tests/cr002a.alignment.test.ts` — PASS
- `tests/cr002b.taxonomy.test.ts` — PASS
- `tests/cr002c.lifecycle.test.ts` — PASS
- `tests/crAuth001.sso.test.ts` — PASS
