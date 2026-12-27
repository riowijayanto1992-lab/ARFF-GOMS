# CR-AUTH-002C — Regression & Security Test Report (Increment 7)

**Tanggal Eksekusi:** 26 Desember 2026  
**Hasil Akhir:** **`PASS` — `171 / 171` lulus (`0 fail`, `0 cancelled`, `0 skipped`, `25,54s`)**

---

## 1. Ringkasan Pemeriksaan

| Pemeriksaan | Perintah / Cakupan | Status |
|---|---|---|
| TypeScript Type Check | `tsc --noEmit` (`lint_applet`) | **`PASS`** (`0 error`) |
| Production Build | `vite build` (`compile_applet`) | **`PASS`** |
| Full Automated Test Suite | `NODE_ENV=test npm test -- --test-reporter=spec` (11 file test) | **`PASS`** (`171/171`) |
| Live Restart & Cloud Persistence Check | Baseline pasca IAM `roles/datastore.user` (`PERSISTENT_FIRESTORE`) | **`PASS`** |
| Live Firestore Integrity Check (Read-Only) | `users`, `admins`, `audit_logs`, `system_config/CGK` | **`PASS`** |
| Firestore Emulator (Java lokal) | Java runtime tidak tersedia & konfigurasi emulator belum ada | **`BLOCKED`** |
| Live `system_bootstrap/CGK` Reconciliation | Menunggu persetujuan Project Owner (tidak ditulis ke DB aktif) | **`PENDING APPROVAL`** |
| Live `firebase-admin/auth` `getUser`/`listUsers` | `identitytoolkit.googleapis.com` belum aktif di proyek runtime `1035726574869` | **`BLOCKED`** |
| Live Production Cloud Run Fail-Closed | Tidak ada deployment produksi (tidak diotorisasi) | **`NOT TESTED`** |

## 2. Cakupan Pengujian Baru (`tests/crAuth002c.hardening.test.ts` — `HARDEN-001` s.d. `HARDEN-014`)
1. `HARDEN-001`: Pencegahan *duplicate bootstrap* saat admin aktif sudah ada tanpa sentinel `system_bootstrap/CGK` (`409 BOOTSTRAP_LOCKED`).
2. `HARDEN-002`: `reconcileBootstrapSentinel` bersifat idempoten, transaksional, menolak admin tidak ada/non-admin, tidak mengubah `users`, dan tidak memalsukan `auth.bootstrap` (mencatat `admin.action` dengan `historicalBootstrapFabricated: false`).
3. `HARDEN-003`: Perlindungan *concurrent bootstrap* — hanya tepat 1 pemenang (`[201, 409, 409]`).
4. `HARDEN-004` & `HARDEN-005`: Rekonsiliasi *fail-closed* tanpa `runTransaction` dan menolak `airportCode` tidak valid.
5. `HARDEN-006`: Penolakan pembuatan admin tanpa kewenangan (baik pada `/api/auth/bootstrap` maupun RBAC `users.create`).
6. `HARDEN-007`–`HARDEN-009`: Penolakan token kosong/invalid, kedaluwarsa sesi, revokasi langsung, *logout*, dan atribut cookie (`HttpOnly; Secure; SameSite=None; Partitioned`).
7. `HARDEN-010` & `HARDEN-011`: Penolakan akun `suspended` dan isolasi lintas-bandara (`SUB`/`DPS` via scope, header `x-airport-code`, dan query `airportCode`).
8. `HARDEN-012`: Integritas hidrasi berulang tanpa duplikasi + RBAC `10 × 18` utuh.
9. `HARDEN-013`: *Production fail-closed* menolak *in-memory fallback* (`ALLOW_IN_MEMORY_ADAPTER=true` diabaikan) dan `SESSION_SECRET` tidak valid (`503`).
10. `HARDEN-014`: Pesan error autentikasi formal Bahasa Indonesia, *anti-enumeration*, dan bebas kebocoran path/SA/secret/stack trace.
