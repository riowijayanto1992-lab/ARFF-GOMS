# ARFF CORE — `AUTH-FREEZE V1.0` Change Log

**Lingkungan:** Non-Production  
**Restart Server:** **Tidak dilakukan**

---

## 1. Perubahan Kode & Konfigurasi (Minimal & Terbatas)
| Berkas | Jenis | Ringkasan Perubahan |
| --- | --- | --- |
| `server/store/stage2FirestoreSync.ts` | Modifikasi | (1) `claimBootstrapLockAtomic` kini menulis marker `admins/{uid}` (tepat 3 field: `uid`, `email`, `createdAt`) secara atomik di dalam transaksi bersama `system_bootstrap`, `users`, dan `audit_logs`; (2) `reconcileBootstrapSentinel` kini memvalidasi keberadaan & kecocokan `admins/{uid}` secara read-only di dalam transaksi (gagal tertutup jika tidak cocok) serta menyertakan metadata audit rekonsiliasi (`requestedEventAlias`, `adminRegistryVerified`, `historicalBootstrapFabricated: false`, `schemaVersion: 'auth-freeze-v1.0'`) |
| `tests/crAuth002c.hardening.test.ts` | Modifikasi | Menambahkan marker `admins` sintetis pada test `HARDEN-002` agar selaras dengan validasi integritas `admins` di `reconcileBootstrapSentinel` |
| `tests/authFreezeV1.acceptance.test.ts` | Baru | Menambahkan 5 blok `test(...)` (`FREEZE-001` s.d. `FREEZE-007`) untuk validasi atomisitas, rollback kegagalan audit, validasi `admins` & `airportScope`, konkurensi `NO-OP`, dan penolakan fallback non-transaksional di produksi |
| `package.json` | Modifikasi | Menambahkan `tests/authFreezeV1.acceptance.test.ts` ke skrip `"test"` (total 12 file uji) |

## 2. Mutasi Data Cloud Firestore (Terkendali & Satu Kali)
| Koleksi / Dokumen | Operasi | Keterangan |
| --- | --- | --- |
| `system_bootstrap/CGK` | Create (1×) | Rekonsiliasi sentinel satu kali (`locked: true`, `airportCode: 'CGK'`, `lockReason: 'reconciled_existing_admin'`, `bootstrappedAt: '2026-12-26T11:12:35.891Z'`) |
| `audit_logs/{eventId}` | Create (1×) | 1 event audit aktual (`action: 'admin.action'`, `requestedEventAlias: 'auth.bootstrap_sentinel_reconciled'`, `correlationId: 'cor_auth_freeze_v1_reconcile_cgk'`) |
| `users/*` | **Tidak diubah** | Tetap `1` dokumen |
| `admins/*` | **Tidak diubah** | Tetap `1` dokumen |
| Event historis `auth.bootstrap` | **Tidak diubah** | Tetap `1` dokumen |

## 3. Perubahan yang Sengaja Tidak Dilakukan
Tidak ada perubahan pada: RBAC `10 × 18`, allowlist, akun administrator aktif, IAM, Firestore/Storage Security Rules, UI/UX, fitur dokumen `CR-002C`/`CR-002D`, OCR, AI, maupun aktivasi API/billing.

## 4. Arsip Rollback & Dokumentasi
- Snapshot rollback pra-perubahan: `docs/archive/pre-auth-freeze-v1-snapshot/` (`MANIFEST.json` + 4 file `.bak` dengan checksum SHA-256).
- `10` berkas dokumentasi `AUTH-FREEZE V1.0` dibuat/diperbarui pada root proyek.
