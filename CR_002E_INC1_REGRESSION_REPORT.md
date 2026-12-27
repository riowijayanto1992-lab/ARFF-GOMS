# ARFF CORE — `CR-002E` Increment 1 Regression Report

**Tanggal Verifikasi:** 26 Desember 2026  
**Hasil Akhir (`NODE_ENV=test npm test -- --test-concurrency=1`):** **`236 / 236 PASS`** (`0 fail`, `0 cancelled`, `0 skipped`, durasi **`26.91 s`**, **`14` file uji**)  
**TypeScript (`tsc --noEmit`):** **`PASS` (`0 error`)**  
**Production Build (`vite build`):** **`PASS`** (`Build succeeded` — *tidak berarti siap produksi / deployed*)

## Rekonsiliasi Suite (Tanpa Tumpang Tindih)
- Baseline `CR-002D Increment 1–2` (`AUTH-FREEZE V1.0` + `CR-002A/B/C/D`): **`206`** blok uji (`13` file uji).
- Tambahan `CR-002E Increment 1` (`tests/cr002e.extractionContract.test.ts`): **`30`** blok uji (`EXTC-001..030`).
- **Total unik terverifikasi:** `206 + 30 =` **`236 / 236 PASS`**.

## Transparansi Pengujian
- Pada mode paralel default (`2 vCPU`), uji pra-eksisting `PERSIST-019` mengalami *timing flake* (`235/236`). Ketika dijalankan dengan `--test-concurrency=1`, seluruh **`236 / 236 PASS`**. Tidak ada file baseline autentikasi/persistensi yang diubah.
- Parser biner PDF, DOCX, dan PPTX **belum** diimplementasikan maupun diuji (`DEFERRED` / `NOT TESTED`).
