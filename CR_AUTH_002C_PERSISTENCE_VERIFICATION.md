# CR-AUTH-002C — Persistence Integrity Verification (Increment 3)

**Firebase Project:** `gen-lang-client-0975147263`  
**Named Firestore Database:** `ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3`  
**Status Live:** `PASS` (pemeriksaan baca-saja, tanpa mutasi database aktif)

---

## 1. Integritas Koleksi & Dokumen Eksisting (Live Read-Only)

| Koleksi / Dokumen | Jumlah Aktual | Pemeriksaan Integritas | Status |
|---|---|---|---|
| `users` | `1` dokumen | `0` duplikat email; `1` `system_administrator` aktif (`allowlisted: true`, `airportScope: ['CGK']`) | `PASS` |
| `admins` | `1` dokumen | Seluruh ID di `admins` cocok dengan dokumen valid di `users` (`allMatchUserDocs: true`) | `PASS` |
| `audit_logs` | `51` dokumen | Tidak terpotong batas 200; berisi `auth.bootstrap` (`1`), `auth.login` (`41`), `auth.access_denied` (`6`), `auth.logout` (`3`) | `PASS` |
| `system_config/CGK` | `1` dokumen | Ada; `requireAllowlist: true`, `requireEmailVerification: true`, `sessionTtlMinutes: 480`, `multiAirportEnabled: false` | `PASS` |
| `system_bootstrap/CGK` | `0` dokumen | Belum tersedia; `bootstrapRequired` tetap `false` karena admin aktif ada di `users` | `PENDING APPROVAL` |

## 2. Verifikasi Persistensi Lintas Restart
- **Baseline Restart Cloud Aktual (pasca IAM `roles/datastore.user`):** `PASS` — setelah server direstart dari kondisi kosong, backend terhubung ke Firestore (`persistenceState: PERSISTENT_FIRESTORE`, `persistenceMode: firebase`), menghidrasi akun administrator, dan mempertahankan `bootstrapRequired: false`.
- **Uji Hidrasi Terisolasi Ulang (`HARDEN-012`):** `PASS` — dua kali hidrasi pada `MemoryStore` baru menghasilkan `1` user unik, `1` event audit tanpa duplikasi, dan RBAC `10 × 18` utuh.

## 3. Catatan Pengamatan
- Seluruh pengujian mutasi tambahan dijalankan exclusively pada adapter mock terisolasi; tidak ada perubahan, penghapusan, atau reset terhadap data aktif di Cloud Firestore.
- `users` dan `admins` saat ini konsisten (`1:1`), namun jalur *bootstrap* backend ke depan perlu diputuskan apakah juga wajib menulis dokumen pasangan ke `admins` jika `firestore.rules` tetap merujuk koleksi `admins`.
