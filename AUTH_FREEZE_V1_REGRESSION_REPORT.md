# ARFF CORE — `AUTH-FREEZE V1.0` Regression Report

**Tanggal Verifikasi:** 26 Desember 2026  
**Perintah Uji:** `NODE_ENV=test npm test -- --test-reporter=tap`  
**Hasil Akhir:** **`176 / 176 PASS`** (`0 fail`, `0 cancelled`, `0 skipped`, `0 todo`, durasi **`25.53 s`** / `25526.60 ms`)  
**TypeScript (`tsc --noEmit`):** **`PASS` (`0 error`)**  
**Production Build (`vite build`):** **`PASS`** (`Build succeeded`)

---

## 1. Rekonsiliasi Jumlah Test Case (Transparansi Baseline)
- **Baseline `CR-AUTH-002C`:** **`171`** `node:test` test cases (`11` file uji).
- **Tambahan `AUTH-FREEZE V1.0`:** **`5`** `node:test` test cases (`1` file uji baru: `tests/authFreezeV1.acceptance.test.ts`).
- **Total Aktual `AUTH-FREEZE V1.0`:** **`176`** `node:test` test cases (**`12` file uji**).

### Pemetaan ID Logis → Blok `test(...)`
1. **`tests/crAuth002c.hardening.test.ts` (`HARDEN-001..014` → `10` blok `test(...)`):**
   - Blok tunggal (`7` blok): `HARDEN-001`, `HARDEN-002`, `HARDEN-003`, `HARDEN-006`, `HARDEN-012`, `HARDEN-013`, `HARDEN-014`.
   - Blok gabungan (`3` blok): `HARDEN-004 & HARDEN-005`, `HARDEN-007 & HARDEN-008 & HARDEN-009`, `HARDEN-010 & HARDEN-011`.
2. **`tests/authFreezeV1.acceptance.test.ts` (`FREEZE-001..007` → `5` blok `test(...)`):**
   - `FREEZE-001`: Atomic write `system_bootstrap/CGK` + `users` + marker `admins` (tepat 3 field) + `audit_logs` (**`PASS`**).
   - `FREEZE-002`: Kegagalan tulis `audit_logs` membatalkan transaksi secara penuh tanpa *partial write* (**`PASS`**).
   - `FREEZE-003 & FREEZE-004`: Penolakan marker `admins` hilang/tidak cocok, `airportScope` bukan `CGK`, status `suspended`, dan `airportCode` tidak valid (**`PASS`**).
   - `FREEZE-005 & FREEZE-006`: Konkurensi 3 pemanggilan `reconcileBootstrapSentinel` menghasilkan tepat `1 reconciled` + `2 already_locked` (`NO-OP`) + `1` audit event (`historicalBootstrapFabricated: false`) (**`PASS`**).
   - `FREEZE-007`: Mode `NODE_ENV=production` menolak fallback non-transaksional & mengabaikan `ALLOW_IN_MEMORY_ADAPTER=true` (**`PASS`**).

## 2. Daftar Lengkap 12 File Uji
1. `tests/stage1.acceptance.test.ts`
2. `tests/stage2.acceptance.test.ts`
3. `tests/remediation.security.test.ts`
4. `tests/waveA.security.test.ts`
5. `tests/cr001.acceptance.test.ts`
6. `tests/cr002a.alignment.test.ts`
7. `tests/cr002b.taxonomy.test.ts`
8. `tests/cr002c.lifecycle.test.ts`
9. `tests/crAuth001.sso.test.ts`
10. `tests/crAuth002b.persistence.test.ts`
11. `tests/crAuth002c.hardening.test.ts`
12. `tests/authFreezeV1.acceptance.test.ts` *(baru pada `AUTH-FREEZE V1.0`)*

## 3. Catatan Koreksi Sebelum Pass Final
Pada eksekusi awal `AUTH-FREEZE V1.0`, `tsc --noEmit` mendeteksi properti wajib `metadata` yang belum diisi pada helper `makeAudit` di file uji baru `tests/authFreezeV1.acceptance.test.ts`. Properti `metadata: {}` ditambahkan, kemudian `tsc --noEmit` lulus `0 error` dan seluruh `176/176` pengujian lulus.

## 4. Pengujian yang Tidak Dijalankan / Terbatas (Dilaporkan Jujur)
| Area | Status | Alasan |
| --- | --- | --- |
| Firestore Emulator | **`BLOCKED`** | Java runtime tidak tersedia di container |
| Firebase Admin Auth API (`getUser`/`listUsers`) | **`BLOCKED`** | `identitytoolkit.googleapis.com` belum aktif di proyek runtime *preview* |
| Uji Cloud Run Produksi & Secret Manager | **`NOT TESTED`** | Proyek/lingkungan produksi terpisah belum tersedia |
| Verifikasi `STRICT_SECRET_FAIL_FAST` eksternal | **`NOT TESTED`** | Nilai env server runtime tidak diekspos keluar |
| Live Browser Testing (`320px–1920px`) | **`NOT TESTED`** | Di luar cakupan `AUTH-FREEZE V1.0` |
