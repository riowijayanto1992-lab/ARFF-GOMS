# ARFF CORE — CR-002A MANUAL CONFIGURATION GUIDE
**Organisasi:** PT Angkasa Pura Indonesia — Bandara Internasional Soekarno-Hatta (`CGK / WIII`)  
**Status:** ACTION REQUIRED BY PROJECT OWNER / INFRASTRUCTURE ADMIN  
**Peringatan:** Jangan melakukan perubahan produksi sebelum persetujuan resmi manajemen TI & keamanan.

---

## 1. Daftar Konfigurasi Manual yang Diperlukan
| No | Konfigurasi | Lokasi | Status Saat Ini | Dampak Jika Belum Dilakukan |
|---|---|---|---|---|
| 1 | Verifikasi region aktual bucket `gen-lang-client-0975147263.firebasestorage.app` | Firebase Console → Storage | Belum diverifikasi | Estimasi latensi, residensi data, dan biaya belum final |
| 2 | Publikasi draf `storage.rules` (50 MB, 6 segmen UPPERCASE, tanpa `.pptx`) | Firebase Console → Storage → Rules | `MANUAL_CONSOLE_ACTIVATION_REQUIRED` | Unggahan biner Firebase Storage tetap mengikuti aturan lama / non-aktif |
| 3 | Pemisahan proyek/environment Dev vs Prod | Firebase / GCP Project | Belum terpisah di infrastruktur | Risiko campur data uji & operasional saat go-live |
| 4 | Evaluasi aktivasi billing Blaze & budget alert | GCP Billing Console | `NOT AUTHORIZED` | Fitur Storage produksi & beberapa layanan cloud terblokir |
| 5 | Konfigurasi pemindai malware (SOC korporat / ClamAV / Managed) | Infrastruktur / CR-002D | Belum terintegrasi | Berkas pemrosesan selalu berstatus `QUARANTINED` |
| 6 | Repositori Git resmi privat perusahaan | GitLab / GitHub Enterprise internal | `NO_GIT_REPO` (snapshot lokal `.bak`) | Riwayat perubahan & kolaborasi belum tersentralisasi |

## 2. Langkah Aman Publikasi `storage.rules` *(Hanya Setelah Otorisasi)*
1. Pastikan lingkungan target adalah **Non-Production / Staging**.
2. Buka `/storage.rules` lokal dan verifikasi:
   - Ukuran maksimum `50 * 1024 * 1024` bytes.
   - Pola path 6 segmen dengan `{moduleCode}` UPPERCASE (`^[A-Z0-9_]{2,32}$`).
   - Tidak ada MIME `.pptx` (`presentationml.presentation`).
3. Uji aturan menggunakan Firebase Rules Playground sebelum publikasi.
4. Catat tanggal, pelaksana, dan nomor persetujuan perubahan.
5. Setelah diuji manual pada browser live, ubah konstanta `STORAGE_RULES_STATUS` sesuai persetujuan rilis berikutnya.
