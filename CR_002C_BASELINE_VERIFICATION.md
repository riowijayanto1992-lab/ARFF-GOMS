# CR_002C_BASELINE_VERIFICATION.md
## Verifikasi Baseline Sebelum Implementasi CR-002C

| Atribut | Nilai |
| --- | --- |
| Aplikasi | **ARFF CORE** — PT Angkasa Pura Indonesia (`CGK / WIII`) |
| Lingkungan | Non-Production (`NO_GIT_REPO` — snapshot lokal aktif) |
| Baseline Acuan | Post CR-002A & CR-002B (`CONDITIONALLY ACCEPTED`) |
| Hasil Test Awal | `npm test -- --test-reporter=spec`: **96 / 96 PASS** (durasi `29.58s`) |
| Snapshot Rollback | `docs/archive/pre-cr002c-snapshot/*.bak` (`15` berkas cadangan) |

### 1. Celah Keamanan Baseline yang Ditemukan
1. `server/services/documentService.ts` menetapkan `status: 'active'` secara langsung saat unggah tanpa karantina, tanpa SHA-256 checksum, dan mengizinkan unduh/pratinjau tanpa verifikasi keamanan.
2. `storage.rules` sebelumnya mengizinkan `allow read` bagi pengguna CGK terotorisasi tanpa memeriksa `fileSecurityStatus == 'CLEAN'`.
3. `server/services/knowledgeService.ts` dan `server/services/comparisonService.ts` masih memakai boolean `isRestricted` tanpa memeriksa `isConfidentialRestricted(confidentialityLevel)` (`L3_RESTRICTED` / `L4_CONFIDENTIAL`).
4. `server/services/regulatoryService.ts` dan `server/services/sopService.ts` sebelumnya memungkinkan transisi ke `PUBLISHED` tanpa `scanRecord` `CLEAN` terverifikasi.

### 2. Pengamanan Sebelum Perubahan
- Karena `.git` tidak tersedia pada lingkungan kerja, seluruh berkas terdampak dicadangkan ke `docs/archive/pre-cr002c-snapshot/` berekstensi `.bak` agar tidak mengganggu `tsc --noEmit`.
- Tidak ada fitur `CR-002D..F`, aktivasi billing, publikasi Storage Rules, maupun layanan eksternal yang dijalankan.
