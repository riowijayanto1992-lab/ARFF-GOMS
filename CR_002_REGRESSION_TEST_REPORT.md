# ARFF CORE — CR-002 REGRESSION TEST REPORT
**Organisasi:** PT Angkasa Pura Indonesia — Bandara Internasional Soekarno-Hatta (`CGK / WIII`)  
**Cakupan:** Baseline CR-001 + CR-002A + CR-002B  
**Lingkungan:** Non-Production (Node Test Runner via `tsx`)  

---

## 1. Ringkasan Eksekusi Pengujian
| Kategori | Jumlah | Lulus | Gagal | Dilewati |
|---|---:|---:|---:|---:|
| Baseline Eksisting (Stage 1, Stage 2, Remediation, Wave A, CR-001) | 84 | 84 | 0 | 0 |
| Tambahan **CR-002A** (`tests/cr002a.alignment.test.ts`) | 5 | 5 | 0 | 0 |
| Tambahan **CR-002B** (`tests/cr002b.taxonomy.test.ts`) | 7 | 7 | 0 | 0 |
| **TOTAL** | **96** | **96** | **0** | **0** |

## 2. Hasil Build & Pemeriksaan Tipe
| Perintah / Pemeriksaan | Hasil | Catatan |
|---|---|---|
| `vite build` (`compile_applet`) | **PASS** | Build berhasil tanpa error |
| `tsc --noEmit` (`lint_applet`) | **PASS** | 0 error TypeScript |
| `npm test -- --test-reporter=spec` | **PASS** | `96/96` lulus (`exit code 0`, durasi `25.3s`) |

## 3. Cakupan Uji Baru CR-002A & CR-002B
- `CR002A-01`: Konsistensi ukuran unggahan `50 x 1024 x 1024` bytes (`server/config.ts`, `dataService.ts`, `storage.rules` lokal, `firestore.rules`).
- `CR002A-02`: Normalisasi `moduleCode` UPPERCASE sesuai regex aturan.
- `CR002A-03`: Path kanonik 6 segmen & sanitasi path traversal.
- `CR002A-04`: Kompatibilitas unduhan dokumen historis 5 segmen.
- `CR002A-05`: Matriks kapabilitas 5 status & penguncian `.pptx` non-unggah.
- `CR002B-01`: 7 kelompok resmi, 41 subkategori, dan cakupan penuh 12 kategori lama.
- `CR002B-02`: Draf kerahasiaan `L1`–`L4` dengan notice resmi & `null` tetap `Belum Diklasifikasikan`.
- `CR002B-03`: Registrasi metadata lengkap CR-002B, penolakan mismatch grup/subkategori (`400 INVALID_SUBCATEGORY`), dan pencatatan audit `afterSnapshot`.
- `CR002B-04`: Dokumen lama tetap terbaca, berstatus `UNCLASSIFIED` (bukan `L1_PUBLIC`), dan terfilter via grup turunan.
- `CR002B-05`: `L3_RESTRICTED` / `L4_CONFIDENTIAL` memaksa pembatasan akses (`403`) bagi peran tanpa `documents.update` tanpa melebarkan akses.
- `CR002B-06`: Filter gabungan (`group`, `subCategory`, `issuingAuthority`, `year`, `status`, `version`, `confidentiality`, `language`) & keutuhan riwayat versi.
- `CR002B-07`: Verifikasi kabel UI `RegisterRegulatoryModal.tsx` (8 bagian + disclaimer) dan `KnowledgePlatformPage.tsx` (semua parameter filter + badge kerahasiaan).

## 4. Uji yang Belum Dilaksanakan
- **Live Browser Test** (desktop, tablet, mobile, 9 viewport): **`NOT TESTED / PENDING MANUAL VERIFICATION`**.
- **Accessibility `axe-core` / screen reader**: **`NOT TESTED`**.
- **Rules Playground & unggahan Firebase Storage aktual**: menunggu aktivasi manual `storage.rules`.
