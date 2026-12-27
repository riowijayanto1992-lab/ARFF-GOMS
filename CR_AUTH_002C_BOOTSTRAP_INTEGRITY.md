# CR-AUTH-002C — Bootstrap Sentinel Integrity (Increment 1)

**Status Eksekusi Live DB:** `PENDING APPROVAL` (tidak ada penulisan `system_bootstrap/CGK` ke Firestore aktif).  
**Status Pengujian Sintetis:** `PASS` (`HARDEN-001` sampai `HARDEN-005`).

---

## 1. Kondisi Aktual
- Dokumen `system_bootstrap/CGK` **belum tersedia** di Firestore `ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3`.
- Akun `system_administrator` aktif **sudah ada** di `users` (`1` dokumen) dan `admins` (`1` dokumen), dengan `airportScope: ['CGK']`, `accountStatus: 'active'`, `allowlisted: true`.
- `GET /api/auth/status` mengembalikan **`bootstrapRequired: false`** karena `AuthService.isBootstrapRequired()` menolak *bootstrap* ulang bila `store.hasAnyAdmin() === true` (atau `store.bootstrapLock?.locked === true`, atau `store.persistenceHydrationFailed === true`).

## 2. Evaluasi Risiko Ketiadaan Sentinel

| Risiko | Tingkat | Penilaian Teknis Aktual |
|---|---|---|
| Duplicate administrator provisioning | **Rendah** | Terblokir selama akun `system_administrator` ada dalam batas hidrasi `maxUsers: 500` (`HARDEN-001`). Namun jika akun admin satu-satunya terhapus atau melampaui batas hidrasi, gerbang dapat terbuka lagi bila `INITIAL_ADMIN_UID` masih terpasang. |
| Bootstrap race condition | **Rendah** | Terlindungi `bootstrapMutex` + transaksi `claimBootstrapLockAtomic` (`HARDEN-003`). |
| Unauthorized administrator creation | **Sangat Rendah** | Tetap wajib `decoded.uid === INITIAL_ADMIN_UID` dan `email_verified === true`; pengguna acak selalu ditolak `403 BOOTSTRAP_FORBIDDEN` (`HARDEN-006`). |
| Bootstrap reactivation | **Rendah–Sedang** | Bila admin tunggal suatu saat dihapus sementara sentinel tidak ada, *reactivation* dimungkinkan bagi pemegang `INITIAL_ADMIN_UID`. |
| Inconsistent administrator registry | **Sedang (observasi)** | Akun admin saat ini ada di `users` **dan** `admins` (keduanya `1` dokumen, selaras). Namun jalur `authService.bootstrapWithFirebaseToken()` menulis ke `users` & `system_bootstrap/CGK`, belum ke `admins`. |
| Inconsistent audit records | **Rendah** | Peristiwa historis `auth.bootstrap` (`1`) **sudah ada** dan tidak boleh diduplikasi/dibuat ulang. |
| Recovery failure | **Rendah** | Saat database tidak terbaca, `persistenceHydrationFailed = true` membuat `isBootstrapRequired()` selalu `false` (*fail-closed*). |

## 3. Rancangan Rekonsiliasi Sentinel (Dormant & Terverifikasi Sintetis)
Fungsi **`Stage2FirestoreSync.reconcileBootstrapSentinel(...)`** telah ditambahkan dalam keadaan **tidak aktif / tidak dipanggil otomatis** oleh startup maupun endpoint API:

- **Transactional:** Wajib menggunakan `runTransaction` Firestore (*fail-closed* `PersistenceWriteError` bila transaksi tidak tersedia — `HARDEN-004`).
- **Idempotent:** Jika `system_bootstrap/CGK` sudah ada (`locked: true`), mengembalikan `{ status: 'already_locked' }` tanpa mengubah data atau menambah audit log (`HARDEN-002`).
- **Validasi ketepatan admin:** Memeriksa langsung `users/{existingAdminUid}` di dalam transaksi (`role === 'system_administrator'`, `accountStatus === 'active'`, `allowlisted === true`, `airportScope` mencakup `'CGK'`).
- **Validasi jalur dokumen:** `airportCode` dibatasi pola `/^[A-Z0-9_-]{2,16}$/` (`HARDEN-005`).
- **Tidak membuat/mengubah akun atau peran:** Hanya menulis `system_bootstrap/CGK` (`lockReason: 'reconciled_existing_admin'`).
- **Tidak memalsukan sejarah:** Tidak menulis `auth.bootstrap` fiktif; mencatat audit ke depan `admin.action` dengan `metadata.historicalBootstrapFabricated: false` dan timestamp eksekusi aktual.

## 4. Kesimpulan & Rekomendasi
Meskipun risiko langsung rendah karena `store.hasAnyAdmin() === true`, **pembuatan sentinel `system_bootstrap/CGK` melalui prosedur rekonsiliasi terkontrol direkomendasikan** sebelum tahap produksi agar kunci atomik lintas-instans lengkap dan *bootstrap reactivation* tertutup permanen. **Menunggu persetujuan eksplisit Project Owner** sebelum dijalankan pada database aktif.
