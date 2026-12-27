# ARFF CORE — `CR-002E` Increment 2–4 Dependency Proposal

**Status Seluruh Kandidat:** **`PROPOSED — NOT AUTHORIZED`** (*belum diinstal, belum diaudit registry langsung*).

| Parameter | Kandidat PDF (`pdfjs-dist`) | Kandidat ZIP Streaming (OOXML) | Kandidat Secure XML Parser (OOXML) |
| --- | --- | --- | --- |
| **Package Name** | `pdfjs-dist` | `yauzl` *(atau setara streaming ZIP)* | `fast-xml-parser` *(mode tanpa entity expansion)* |
| **Exact Proposed Version** | **`UNVERIFIED`** *(wajib dipin exact saat approval setelah audit `npm view`)* | **`UNVERIFIED`** *(wajib dipin exact saat approval)* | **`UNVERIFIED`** *(wajib dipin exact saat approval)* |
| **License** | Apache-2.0 | MIT | MIT |
| **Maintenance Status** | Aktif (Mozilla) | Stabil, footprint sangat kecil | Aktif |
| **Known Vulnerabilities** | **`UNVERIFIED`** *(wajib `npm audit` sebelum instalasi; tidak mengarang CVE)* | **`UNVERIFIED`** *(wajib `npm audit`)* | **`UNVERIFIED`** *(wajib `npm audit` & matikan `processEntities`)* |
| **Transitive Dependencies** | Rendah–Sedang *(perlu cek di npm saat install)* | Sangat rendah (`pend`, `buffer-crc32`, dll.) | Sangat rendah (`strnum`, dll.) |
| **Runtime & TS Compatibility** | Node.js legacy build + tipe TS bawaan | Node.js + `@types/yauzl` | Node.js + tipe TS bawaan |
| **Resource Requirements** | Sedang–Tinggi (perlu benchmark di `4 GB RAM / 0 swap`) | Rendah (streaming) | Rendah (terbatas XML depth) |
| **Security Considerations** | Wajib `isEvalSupported: false`, tanpa fetch URL eksternal, worker timeout | Pra-inspeksi ukuran dekompresi, entri, dan rasio ZIP bomb | Tolak `<!DOCTYPE` & `<!ENTITY` (anti-XXE), batas kedalaman node |
| **Rollback Procedure** | Restore `package.json.bak` & `bun.lock`/`node_modules` | Sama | Sama |

**Persyaratan Sebelum Otorisasi Instalasi:** Verifikasi versi exact, `npm audit`, *transitive dependency tree*, dan persetujuan tertulis Project Owner untuk masing-masing increment (**Increment 2 PDF**, **Increment 3 DOCX**, **Increment 4 PPTX**).
