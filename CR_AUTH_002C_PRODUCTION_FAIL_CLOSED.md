# CR-AUTH-002C — Production Fail-Closed Verification (Increment 4)

**Kebijakan:** `PRODUCTION MUST NEVER FALL BACK TO DEVELOPMENT_MEMORY.`  
**Metode Uji:** Pengujian terisolasi menggunakan `NODE_ENV=production` dan adapter uji (tanpa mencabut IAM aktif).

---

## 1. Matriks Perilaku Fail-Closed

| Kondisi Kegagalan | Perilaku Aktual | Status |
|---|---|---|
| Firestore tidak tersedia / gagal konek | `resolvePersistenceState()` → `PERSISTENCE_UNAVAILABLE`; mutasi auth & domain bisnis mengembalikan HTTP `503 PERSISTENCE_UNAVAILABLE` | `PASS` (`HARDEN-013`, `G1-REV-02`) |
| `ALLOW_IN_MEMORY_ADAPTER=true` di produksi | Diabaikan secara mutlak dengan log peringatan (`WA-REV-02`) | `PASS` (`HARDEN-013`, `WA-REV-02`) |
| `IAM permission denied` saat runtime | `handleWriteOrReadError()` menonaktifkan adapter (`active = false`), menetapkan `PERSISTENCE_UNAVAILABLE`, dan mengembalikan pesan aman Bahasa Indonesia (`503`) | `PASS` |
| Kegagalan baca domain kritis saat startup | `persistenceHydrationFailed = true`; `isBootstrapRequired()` selalu `false` sehingga DB tidak terbaca tidak pernah diperlakukan sebagai DB kosong | `PASS` (`CR-AUTH-002B`) |
| `SESSION_SECRET` tidak valid / kosong di produksi | Endpoint login/`bootstrap` mengembalikan HTTP `503 SESSION_SECRET_NOT_CONFIGURED`; jika `STRICT_SECRET_FAIL_FAST=true`, startup dihentikan | `PASS` (`HARDEN-013`, `G2-REV-02`) |
| Transaksi `runTransaction` tidak tersedia di produksi | `claimBootstrapLockAtomic` & `reconcileBootstrapSentinel` melempar `PersistenceWriteError` (menolak fallback non-transaksional) | `PASS` (`HARDEN-004`, `WA-REV-07`) |
| Kegagalan penulisan batch Firestore | `ScopedDeltaTracker` me-rollback perubahan in-memory agar tidak terjadi *split-brain* | `PASS` (`WA-REV-01`) |
| Fallback admin / bypass RBAC | Tidak ada mekanisme fallback admin atau bypass RBAC di seluruh jalur produksi | `PASS` |

## 2. Catatan
- Pesan error yang dikirim ke pengguna untuk kondisi fail-closed diseragamkan dalam Bahasa Indonesia tanpa mengungkap path database, status IAM, nama variabel lingkungan, atau stack trace.
