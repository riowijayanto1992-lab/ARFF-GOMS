# CR_002_BASELINE_STATUS.md
## Konfirmasi Baseline Aktual Pra-CR-002 (Phase Zero)

| Atribut | Nilai |
| --- | --- |
| Change Request | **CR-002 — Secure Document Storage & Processing Foundation** |
| Fase | **Phase Zero — Planning Only** (tanpa perubahan kode, DB, rules, atau billing) |
| Organisasi | PT Angkasa Pura Indonesia — Bandara Internasional Soekarno-Hatta (`CGK / WIII`) |
| Tanggal Konfirmasi | 24 Desember 2026 |
| Status Git Container | `NO_GIT_REPO` (direktori `.git` tidak tersedia; rollback dilakukan per berkas) |

---

## 1. Status Aktual Pasca-CR-001 (Fakta Terverifikasi)

| Dimensi | Bukti / Rujukan | Status Aktual |
| --- | --- | --- |
| Penyelesaian CR-001 | `CR_001_IMPLEMENTATION_REPORT.md` & `CR_001_CHANGE_LOG.md` | **SELESAI** untuk `CR001-01` s.d. `CR001-08` (dengan `/roles` bersifat *read-only*; CRUD definisi peran penuh tetap tidak tersedia) |
| Automated Test Suite | `npm test -- --test-reporter=spec` (pasca-CR-001) | **`84 / 84 PASS`**, `0 fail`, `0 skipped`, durasi `19,983.56 ms` (`76` baseline + `8` CR-001) |
| TypeScript Check (`tsc --noEmit`) | `lint_applet` | **PASS** (`0` error) |
| Production Build (`vite build`) | `compile_applet` | **PASS** — CSS `71,776 B`, JS `2,649,172 B`, hero WebP `70,194 B`, total `dist/` `6.3 MB` |
| Live Browser Responsive Test (`320px–1920px`) | `CR_001_REGRESSION_TEST_REPORT.md` / `ISS-VER-01` | **`NOT TESTED`** (menunggu tinjauan manual Project Owner di URL Preview) |
| Stage 1 Functional Status | `ARFF_CORE_STAGE_1_FUNCTIONAL_STATUS.md` | **14 / 15 `COMPLETED`**, **1 / 15 `PARTIALLY COMPLETED`** (#9 Document Management) — **belum production-complete** |
| Stage 2 Functional Status | `ARFF_CORE_STAGE_2_FUNCTIONAL_STATUS.md` | **4 `PARTIALLY COMPLETED`** (2.1, 2.2, 2.4, 2.5), **1 `BLOCKED`** (2.3 AI Knowledge Assistant generatif) |
| Metadata Aplikasi (`metadata.json`) | `metadata.json` | `"name": "ARFF CORE"` (cek manual nama eksternal workspace Google AI Studio bila ter-cache) |
| Tambahan Dependensi CR-001 | `package.json` | **0** dependensi baru |

---

## 2. Status Firebase Storage, Document Processing & Dependensi Eksternal

| Komponen | Fakta Aktual di Repositori | Status | Referensi Issue |
| --- | --- | :---: | --- |
| **Firebase Storage Bucket** | `gen-lang-client-0975147263.firebasestorage.app` (di `firebase-applet-config.json`), diinisialisasi via `getStorage(app)` di `src/firebase/config.ts:12` | Tersedia (region aktual perlu cek Console) | `ISS-INT-04` |
| **Firebase Storage Rules** | Draft `storage.rules` (`77` baris) tersedia di root repo, **belum diaktivasi manual di Firebase Console** | **`BLOCKED`** (`MANUAL_CONSOLE_ACTIVATION_REQUIRED`) | `ISS-INT-04` |
| **Cloud Firestore Named DB** | `ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3` | Aktif (rules terpisah; tidak diubah) | — |
| **Automated Malware Scanner** | `malwareScanningEnabled: false`; default job pemrosesan Stage 2 masuk `QUARANTINED`; bypass produksi dimatikan (`IND-04`) | **`BLOCKED`** (`BLOCKED_NOT_INTEGRATED`) | `ISS-INT-02` |
| **OCR Engine** | Belum ada binary/API OCR; tidak ada library OCR di `package.json`; Gate 2 mengembalikan `OCR_REQUIRED` bila teks `< 15` karakter | **`BLOCKED`** (`BLOCKED_NOT_INSTALLED`) | `ISS-INT-03` |
| **Binary Document Parsers** | Tidak ada parser PDF/DOCX/XLSX/PPTX di `package.json`; Stage 2 memproses field teks (`contentText`) | Belum tersedia | — |
| **Generative AI Provider** | `UnconfiguredAiProvider` aktif; `@google/genai` terpasang tetapi tidak disambungkan ke produksi | **`BLOCKED`** (`BLOCKED_PROVIDER_APPROVAL_REQUIRED`) | `ISS-INT-01` |
| **Embedding / Vector Search** | Belum ada provider embedding maupun vector store | **`NOT STARTED`** | `ISS-INT-05` |
| **SMTP Email Delivery** | `smtpDeliveryEnabled: false` (`manual_admin_only`) | **`NOT STARTED`** | `ISS-INT-06` |

---

## 3. Ringkasan Outstanding Issues Register (Pra-CR-002)
- **`P0`**: `ISS-INT-02` (Malware Scanner), `ISS-INT-04` (Aktivasi manual `storage.rules`).
- **`P1`**: `ISS-INT-01` (AI Provider), `ISS-INT-03` (OCR), `ISS-DOC-01` (`.git` repo), `ISS-DOC-02` (Pengesahan matriks RBAC 10×18), `ISS-VER-01` (Live browser test), `ISS-VER-03` (Korpus data resmi CGK).
- **`P2`**: `ISS-PERF-01` (Bundel JS `2.65 MB`), `ISS-INT-05` (Embedding), `ISS-INT-06` (SMTP), `ISS-VER-02` (`axe-core`/aksesibilitas), cek manual nama workspace eksternal (`ISS-VIS-02`).
- **`P3`**: `ISS-FUNC-04` (Grafik tren historis dashboard), `ISS-PERF-03` (Konversi opsional foto stasiun login ke WebP).

> **Catatan Kejujuran:** Seluruh klaim di atas bersumber dari berkas aktual repositori dan hasil eksekusi pengujian otomatis CR-001. Pengujian visual browser fisik (`ISS-VER-01`) dan aktivasi Firebase Console belum dilakukan.
