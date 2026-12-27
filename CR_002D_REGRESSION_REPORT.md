# ARFF CORE — `CR-002D` Increment 1–2 Regression Report

**Tanggal Verifikasi:** 26 Desember 2026  
**Perintah Uji:** `NODE_ENV=test npm test -- --test-reporter=tap`  
**Hasil Akhir Suite Penuh:** **`206 / 206 PASS`** (`0 fail`, `0 cancelled`, `0 skipped`, durasi **`26.86 s`** / `26855.56 ms`, **`13` file uji**)  
**TypeScript (`tsc --noEmit`):** **`PASS` (`0 error`)**  
**Production Build (`vite build`):** **`PASS`** (`Build succeeded`)

---

## 1. Rekonsiliasi Pengujian (Tanpa Penggabungan Ganda)
- Baseline sebelumnya (`AUTH-FREEZE V1.0`): **`176`** blok `test(...)` (`12` file uji — sudah mencakup seluruh uji `CR-002C`).
- Tambahan `CR-002D` Increment 1–2: **`30`** blok `test(...)` baru (`tests/cr002d.malwareFoundation.test.ts`, `MAL-001` s.d. `MAL-030`).
- **Total unik terverifikasi:** `176 + 30 =` **`206 / 206 PASS`**.

## 2. Transparansi Pengujian Antara
- Pada dua eksekusi menengah saat beban CPU paralel tinggi (bersamaan dengan `tsc`/`vite build`), uji pra-eksisting **`PERSIST-019`** (`tests/crAuth002b.persistence.test.ts`) mengalami *intermittent timing flake*.
- Pengujian ulang `tests/crAuth002b.persistence.test.ts` secara mandiri lulus **`20/20 PASS`** (`18.45 ms`), dan eksekusi penuh `npm test` final lulus **`206/206 PASS`**.
- **Tidak ada** file baseline autentikasi yang diubah.

## 3. Pengujian yang Belum Dijalankan / Terbatas
- Real malware scanner & *harmless antivirus test artifact*: **`DEFERRED`** (Increment 3, menunggu keputusan penyedia).
- Live Firestore / Storage mutation test: **`NOT TESTED`** (sengaja dilarang pada Increment 1–2).
- Firestore Emulator: **`BLOCKED`** (Java runtime tidak tersedia).
- Firebase Storage Rules terpublikasi: **`BLOCKED`** (draf lokal belum dipublikasikan).
- Cloud Run produksi: **`NOT TESTED`** (`Production Deployment: NOT AUTHORIZED`).
