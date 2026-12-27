# ARFF CORE — `AUTH-FREEZE V1.0` Rollback Plan

**Snapshot Lokasi:** `docs/archive/pre-auth-freeze-v1-snapshot/`  
**Manifest:** `docs/archive/pre-auth-freeze-v1-snapshot/MANIFEST.json` (`2026-12-26T11:11:40.348Z`)  
**Catatan Kepatuhan:** Snapshot **tidak memuat** kredensial, secret, maupun data aktual pengguna.

---

## 1. Berkas Tersimpan untuk Rollback Kode
| Berkas Target | Backup `.bak` | Bytes | SHA-256 (Awal) |
| --- | --- | --- | --- |
| `server/store/stage2FirestoreSync.ts` | `server__store__stage2FirestoreSync.ts.bak` | `84581` | `a023a72a5b691a978906c4527878e4da6f800d269da91be1dec1ce8d61a33af1` |
| `package.json` | `package.json.bak` | `1468` | `531176536d4f38636e1e38ab86a812000650867556ccc91431675f1ea02bb490` |
| `ARFF_CORE_AUTHENTICATION_BASELINE_FREEZE.md` | `ARFF_CORE_AUTHENTICATION_BASELINE_FREEZE.md.bak` | `2674` | `56fe321fafeecdaafbb3b55ac97703ca8f487a4bba4ea4cdf6d0ec19220a6aae` |
| `ARFF_CORE_KNOWN_ISSUES_REGISTER.md` | `ARFF_CORE_KNOWN_ISSUES_REGISTER.md.bak` | `11560` | `3c1742e9a153f173cd9d6fa08cef3cdc208d192459d34c2e73fcd2c3c5e8a96e` |

File baru yang dihapus saat rollback penuh kode:
- `tests/authFreezeV1.acceptance.test.ts`

*(Opsional: jika mengembalikan `stage2FirestoreSync.ts`, selaraskan kembali `HARDEN-002` di `tests/crAuth002c.hardening.test.ts` atau biarkan marker sintetisnya yang tetap kompatibel.)*

## 2. Langkah Rollback Kode (Non-Destructive)
1. Pastikan mendapat persetujuan tertulis Project Owner.
2. Salin keempat file `.bak` di atas kembali ke path target dan verifikasi checksum SHA-256 sesuai `MANIFEST.json`.
3. Hapus `tests/authFreezeV1.acceptance.test.ts` (serta file dokumentasi `AUTH_FREEZE_V1_*.md` jika rollback total diminta).
4. Jalankan verifikasi `tsc --noEmit`, `vite build`, dan `NODE_ENV=test npm test`.
5. Lakukan restart server terkendali **hanya** atas persetujuan Project Owner.

## 3. Kebijakan Rollback Data Cloud Firestore
- Dokumen `system_bootstrap/CGK` (`locked: true`, `reconciled_existing_admin`) dan event `audit_logs` rekonsiliasi (`cor_auth_freeze_v1_reconcile_cgk`) **dipertahankan secara sengaja** meskipun kode di-rollback, karena keduanya sah secara teknis, bersifat historis/audit, dan mencegah bootstrap ulang tanpa sengaja.
- Rollback kode **tidak** boleh menghapus atau mengubah dokumen `users`, `admins`, maupun jejak audit historis.
- Penghapusan `system_bootstrap/CGK` hanya diperbolehkan dengan perintah tertulis khusus Project Owner.

## 4. Snapshot Baseline Sebelumnya
Rollback lebih jauh ke pra-`CR-AUTH-002C` tetap tersedia di `docs/archive/pre-cr-auth-002c-snapshot/`.
