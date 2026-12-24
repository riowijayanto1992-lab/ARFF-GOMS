# RENCANA AKTIVASI EMPAT KOMPONEN EKSTERNAL — ARFF-GOMS CGK
## Gate 4 (Revisi Review): Penutupan `isRestricted` Storage Rules, Matriks Uji, Ambang OCR, Anggaran AI & EICAR

- **Organisasi:** PT Angkasa Pura Indonesia — Divisi ARFF / PKP-PK
- **Bandar Udara:** Bandar Udara Internasional Soekarno-Hatta (`CGK/WIII`)
- **Sistem:** ARFF Governance & Operational Management System (`ARFF-GOMS CGK`)
- **Tanggal Revisi Review:** 23 Desember 2026 *(Pembaruan pasca-Review Independen: `IND-01`, `IND-04`, `IND-06b`, `IND-06c`)*
- **Status Seluruh 4 Komponen:** **TETAP `BLOCKED`** (0 perubahan kode, 0 perubahan rules, 0 aktivasi billing/layanan eksternal, 0 deployment)
- **Status Tahap 3 (*Safety & Risk Management*):** **BELUM DIMULAI**

---

## Ringkasan Status

| No | Komponen | Status | Kontrol Sementara Aman |
|---:|---|---|---|
| 1 | **AI Provider (RAG Generatif)** | **`BLOCKED`** | `UnconfiguredAiProvider` (`BLOCKED_PROVIDER_APPROVAL_REQUIRED`), mode kutipan deterministik, 0 biaya API. |
| 2 | **Malware Scanner (Antivirus)** | **`BLOCKED`** | `malwareScanningEnabled: false`; unggahan default dikarantina (`QUARANTINED`, `PENDING_INTEGRATION`). **Gap terdeteksi (`IND-04`):** endpoint HTTP `knowledgeRoutes.ts:63-66` masih mengekspos flag `allowQuarantineBypassForVerifiedText` bagi pemegang `documents.delete` (`SKIPPED_TEST_TEXT`) — **wajib dinonaktifkan di produksi**. |
| 3 | **OCR Engine (Dokumen Pindai)** | **`BLOCKED`** | `ocrEngineStatus: 'BLOCKED_NOT_INSTALLED'`, status jujur `OCR_REQUIRED` tanpa ekstraksi palsu. |
| 4 | **Firebase Storage Rules** | **`BLOCKED`** | Draf lokal `/storage.rules` (77 baris) **belum dideploy** dan **`firestore.get()` tidak mendukung named DB (`IND-01`)** — desain target diubah ke **default-deny + proxy backend Express**. |

---

## Komponen 1 — AI Provider (RAG Generatif)

- **Bukti aktual:** `UnconfiguredAiProvider` (`server/services/aiProvider.ts:30-50`, `server/app.ts:67`, `knowledgeService.ts:158`). `GEMINI_API_KEY` ada di platform tetapi **tidak dihubungkan**; `@google/genai` (`package.json:17`) tidak dipakai.
- **Tujuan:** Menjawab pertanyaan berbasis kutipan terverifikasi (*grounded RAG*) atas regulasi & SOP ARFF CGK.
- **Kebutuhan Teknis:** Adapter server-side `AiProvider` (API key hanya di Secret Manager backend); *citation verification gate*; pemfilteran `isRestricted` & `airportScope` sebelum pembuatan prompt; sanitasi anti *prompt injection*; kebijakan *zero data retention / non-training*.

### Batas Anggaran & Kuota Wajib (Harus Disetujui Sebelum Aktivasi — `G4-REV-04`)

> **Angka di bawah adalah batas rancangan usulan untuk persetujuan tertulis Project Owner & Keuangan — bukan aktivasi billing.**

| Parameter Kontrol Biaya / Kuota | Usulan Batas Tahap Uji Internal | Usulan Batas Operasional Awal | Aksi Otomatis Saat Tercapai |
|---|---|---|---|
| **Pagu Anggaran Bulanan Maksimal (*Hard Cap*)** | **Ditetapkan tertulis** (usulan awal konservatif, mis. `<= USD 25/bulan` atau setara Rupiah sesuai kurs & persetujuan) | Wajib SK anggaran bulanan Divisi ARFF + persetujuan Keuangan | *Auto-kill switch* ditegakkan oleh ***app-side atomic ledger*** di Firestore (lihat catatan `IND-06c` di bawah) → kembalikan HTTP jujur `BLOCKED_BUDGET_EXCEEDED`. |
| **Ambang Peringatan Biaya (*Budget Alerts*)** | `50%`, `80%`, `100%` | `50%`, `80%`, `95%`, `100%` | Notifikasi otomatis ke Project Owner & Admin Sistem. |
| **Batas Kuota Token Harian (Global)** | Maks. `500.000` token input+output/hari | Disesuaikan hasil uji beban tertulis | Tolak permintaan generatif baru hari itu; mode kutipan deterministik tetap hidup. |
| **Batas Token per Permintaan** | Maks. `8.000` input / `1.024` output | Maks. `12.000` input / `1.500` output | Potong konteks atau tolak `400 PAYLOAD_TOO_LARGE`. |
| **Rate Limit per Pengguna** | Maks. `10` kueri / menit & `50` kueri / hari | Maks. `20` kueri / menit & `150` kueri / hari | HTTP `429 RATE_LIMITED`. |
| **Timeout & Circuit Breaker** | `15 detik`, gagal `3×` berturut-turut → *open* `5 menit` | `20 detik`, gagal `5×` berturut-turut → *open* `5 menit` | Fallback jujur ke status layanan AI tidak tersedia (tanpa halusinasi). |

> **Klarifikasi Teknis *Hard Cap* (`IND-06c`):** **Google Cloud Billing Budget Alerts bukan *hard cap real-time*** karena terdapat jeda pelaporan billing (menit hingga beberapa jam). Oleh karena itu, **enforcement *hard cap* wajib dilakukan di sisi aplikasi** menggunakan **transaksi atomik Firestore (*app-side token & cost ledger*)** yang memeriksa dan mengurangi kuota harian/bulanan *sebelum* memanggil API AI, disertai prinsip *fail-closed* bila ledger tidak dapat diupdate. Budget Alerts GCP tetap dipasang sebagai lapisan pengawasan sekunder.

- **Risiko:** Kebocoran dokumen terbatas ke cloud eksternal, halusinasi kutipan keselamatan penerbangan, lonjakan biaya token.
- **Kriteria Penerimaan:** Kontrak & residensi data disetujui; batas anggaran/kuota ditandatangani; lulus 100% `AI-001..010` (anti-halusinasi, *prompt injection*, `isRestricted`, *graceful degradation*); uji *auto-kill switch* **app-side ledger** lulus (request ke-(N+1) saat kuota habis langsung ditolak `BLOCKED_BUDGET_EXCEEDED`).
- **Persetujuan:** Project Owner, Legal/Kepatuhan Data, InfoSec, dan Keuangan (anggaran/billing).
- **Rollback:** Kembalikan injeksi ke `UnconfiguredAiProvider`, cabut API key dari revisi Cloud Run, konfirmasi status `BLOCKED_PROVIDER_APPROVAL_REQUIRED`.

---

## Komponen 2 — Malware Scanner (Antivirus)

- **Bukti aktual:** `malwareScanningEnabled: false` (`server/store/memoryStore.ts:74`); `knowledgeService.ts:159,248-286` melaporkan `BLOCKED_NOT_INTEGRATED` dan mengarantina unggahan. **Temuan Kritis Bypass (`IND-04`):** `server/routes/knowledgeRoutes.ts:63-66`, `server/services/knowledgeService.ts:248,300`, dan `src/api/knowledgeClient.ts:232,238` saat ini mengekspos flag **`allowQuarantineBypassForVerifiedText`** melalui HTTP API kepada pemegang `documents.delete` (`system_administrator`, `department_head`), sehingga karantina dapat dilewati dengan status `SKIPPED_TEST_TEXT`.
- **Prinsip Wajib: *Fail-Closed* (`G4-REV-05`, `IND-04`):**
  - Setiap file yang belum dipindai, gagal dipindai, *timeout*, atau engine pemindai tidak terjangkau **wajib tetap berstatus `QUARANTINED`** dan **tidak pernah** dianggap aman (`CLEAN`), tidak masuk indeks Knowledge Base, dan tidak dapat diunduh pengguna operasional.
  - **Syarat wajib sebelum produksi (`IND-04`):** Parameter HTTP `allowQuarantineBypassForVerifiedText` **wajib dinonaktifkan sepenuhnya pada `NODE_ENV=production`** (diblokir di server dan hanya diizinkan pada unit test terisolasi).
- **Kebutuhan Teknis:** ClamAV internal atau pemindai cloud enterprise yang disetujui; bucket/prefix karantina terpisah; pembaruan basis tanda tangan malware otomatis setiap hari (dengan peringatan jika usia signature > `48 jam`); pencatatan hasil di `audit_logs`.
- **Biaya (Jika Diaktifkan):** Biaya komputasi container/VM ClamAV atau tarif per-scan layanan komersial. *Saat ini: **Rp 0**.*
- **Skenario Uji Penerimaan Wajib (Termasuk EICAR):**
  1. **Uji `MAL-01` (EICAR Standar):** Unggah file uji standar **EICAR** → terdeteksi **`INFECTED`**, otomatis dikarantina, diblokir dari unduhan pengguna operasional & indeksasi KB, `audit_logs` tercatat lengkap.
  2. **Uji `MAL-02` (File Bersih):** Unggah PDF/DOCX/TXT bersih → status `CLEAN`, boleh lanjut ke pipeline verifikasi/OCR.
  3. **Uji `MAL-03` (Simulasi Engine Mati / *Fail-Closed*):** Hentikan layanan pemindai → unggahan baru tetap `QUARANTINED` (`SCAN_FAILED`), **tidak** lolos ke indeks aktif.
  4. **Uji `MAL-04` (Timeout / File Arsip Terkompresi / Zip Bomb):** Ditolak aman / dikarantina tanpa menghabiskan CPU/RAM server.
  5. **Uji `MAL-05` (Penolakan Bypass HTTP di Produksi — `IND-04`):** Panggil `POST /api/knowledge/process/...` dengan `allowQuarantineBypassForVerifiedText: true` memakai akun `system_administrator` pada `NODE_ENV=production` → bypass **diabaikan/ditolak** dan dokumen tetap `QUARANTINED`.
- **Persetujuan:** InfoSec, Tim Infrastruktur Cloud, dan Project Owner.
- **Rollback:** Setel `malwareScanningEnabled = false`; seluruh unggahan baru kembali dikarantina otomatis (`QUARANTINED`, `PENDING_INTEGRATION`).

---

## Komponen 3 — OCR Engine (Dokumen Pindai)

- **Bukti aktual:** `ocrEngineStatus: 'BLOCKED_NOT_INSTALLED'` (`knowledgeService.ts:160`); cabang `OCR_REQUIRED` (`knowledgeService.ts:289-327`) tidak membuat teks palsu dan mencatat audit.
- **Kebutuhan Teknis:** Engine OCR Bahasa Indonesia + Inggris (on-prem/internal atau cloud enterprise dengan persetujuan residensi data), dukungan evaluasi kualitas halaman, pemrosesan asinkron dengan batas ukuran & jumlah halaman.

### Ambang Penerimaan OCR yang Dapat Diuji (`G4-REV-03`)

| Metrik Uji | Ambang Lulus (*Acceptance Threshold*) | Cara Pengukuran & Tindakan Jika Gagal |
|---|---|---|
| **Character Error Rate (CER) — Dokumen Tajam (≥ 300 DPI)** | **`<= 2,0%`** | Bandingkan hasil OCR vs *ground-truth* pada minimal **20 halaman** dokumen regulasi/SOP Bahasa Indonesia & Inggris representatif. |
| **Word Error Rate (WER) — Dokumen Tajam (≥ 300 DPI)** | **`<= 5,0%`** | Diukur terhadap set benchmark *ground-truth* yang disetujui Divisi ARFF. |
| **Akurasi Angka, Satuan, Nomor Pasal & Tanggal Regulasi** | **`>= 99,0%`** *(kritis keselamatan)* | Uji manual/otomatis atas nilai kritis (mis. waktu tanggap PKP-PK, kategori bandara, nomor PM/KP/ICAO, tanggal berlaku). Jika di bawah ambang → **FAIL**. |
| **Confidence Score — Status `PROCESSED` (Perlu Verifikasi Manusia)** | **`>= 0,85` (85%)** rata-rata per dokumen & tidak ada halaman `< 0,75` | Tetap wajib diberi penanda *belum diverifikasi manusia* sampai ditinjau petugas berwenang. |
| **Confidence Score — Status `LOW_QUALITY`** | **`< 0,85`** rata-rata atau halaman kritis `< 0,75` | Sistem **wajib** menandai dokumen sebagai `LOW_QUALITY` dan **menahan** indeksasi otomatis ke Knowledge Base sampai verifikasi manual. |
| **Dokumen Buram / Rusak / Miring Ekstrem** | **100%** terdeteksi `LOW_QUALITY` atau `OCR_REQUIRED` | Tidak boleh menghasilkan teks ngawur/halusinasi yang dianggap terverifikasi. |
| **Batas Halaman & Timeout per Job** | Maks. `150 halaman` atau `10 MB`; *timeout* `120 detik/job` | Lebih dari batas → tolak/antrekan manual dengan pesan jujur & catatan `audit_logs`. |

### Metodologi Pengukuran Benchmark OCR (`IND-06b`)
1. **Normalisasi Teks Sebelum Perhitungan:** Unicode NFC, penyamaan spasi ganda/tab menjadi 1 spasi, penghapusan *trailing whitespace* per baris, dan penyeragaman *line ending* (`\n`). *(Pembedaan huruf besar/kecil dan tanda baca **tetap dihitung** pada akurasi angka, pasal, dan kode regulasi.)*
2. **Formula Pengukuran:**
   - `CER = (S + D + I) / N_char` *(jarak edit Levenshtein tingkat karakter dibagi total karakter ground-truth)*.
   - `WER = (S_w + D_w + I_w) / N_word` *(jarak edit Levenshtein tingkat kata dibagi total kata ground-truth)*.
3. **Komposisi Minimal Set Uji (`>= 20 halaman`):** 8 halaman pindaian bersih (`>= 300 DPI`, teks Bahasa Indonesia), 4 halaman bilingual ID/EN (acuan ICAO/regulasi), 4 halaman berisi tabel/angka teknis/stempel, dan 4 halaman uji negatif (miring/buram/`< 150 DPI` untuk menguji deteksi `LOW_QUALITY`).
4. **Verifikasi Angka Kritis (*Blinded Double-Check*):** Seluruh nilai keselamatan penerbangan (waktu tanggap PKP-PK, kategori bandara, nomor PM/KP/ICAO, tanggal berlaku) diverifikasi silang secara manual oleh **2 petugas Divisi ARFF secara independen** terhadap dokumen asli sebelum menetapkan hasil `PASS/FAIL`.

- **Biaya (Jika Diaktifkan):** Biaya komputasi worker internal atau tarif per halaman cloud OCR. *Saat ini: **Rp 0**.*
- **Kontrol Keamanan:** Dokumen `isRestricted` dilarang dikirim ke OCR cloud eksternal tanpa persetujuan InfoSec/Legal; setiap job OCR dicatat pada `audit_logs`.
- **Persetujuan:** Project Owner, Divisi ARFF (validasi set *ground-truth* & akurasi), serta InfoSec (bila memakai cloud).
- **Rollback:** Kembalikan `ocrEngineStatus` ke `BLOCKED_NOT_INSTALLED`; job OCR baru kembali ke status jujur `OCR_REQUIRED`.

---

## Komponen 4 — Firebase Storage Rules (Revisi Arsitektur `IND-01` — Named DB Incompatible!)

- **Bukti aktual:** Draf lokal `/storage.rules` (77 baris) saat ini menggunakan `firestore.get(/databases/ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3/documents/users/$(request.auth.uid))` (`lines 28-30`) dan `allow read` (`lines 54-58`) belum memeriksa `isRestricted`.
- **TEMUAN KRITIS `IND-01` (Terverifikasi dari Dokumentasi Resmi Firebase):**
  1. **Cloud Storage Security Rules cross-service `firestore.get()` / `firestore.exists()` HANYA mendukung database `(default)`** — **TIDAK mendukung *named database*** (`ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3`)!
  2. Selain itu, Storage Rules membatasi maksimum **2 pembacaan dokumen Firestore unik** per evaluasi (`/users/{uid}` = #1 + dokumen induk `isRestricted` = #2 → tanpa ruang tambahan).
  3. Akibatnya, draf `/storage.rules` saat ini **tidak dapat berfungsi** bila dipublikasikan langsung terhadap *named database*.

### Keputusan Rancangan Pengganti (`IND-01` — Belum Diimplementasikan)

| Opsi Arsitektur | Rekomendasi | Alasan Teknis |
|---|---|---|
| **Opsi A — Default-Deny Storage + Proxy Backend Express (DIREKOMENDASIKAN)** | **UTAMA** | Ubah `/storage.rules` menjadi **`allow read, write: if false;`** (blokir 100% akses klien langsung ke Storage). Seluruh unggah/unduh file melewati endpoint Express terautentikasi yang memakai Admin SDK untuk menegakkan cookie `HttpOnly`, CSRF, RBAC, `isRestricted`, `airportScope`, karantina malware, magic bytes, batas `10 MB`, dan `audit_logs`. Di proyek produksi, berikan IAM Storage minimal (`roles/storage.objectCreator` + `roles/storage.objectViewer` dengan kondisi per bucket — lihat Gate 1 Bagian 2.3). |
| **Opsi B — Mirror Metadata ACL ke Database `(default)`** | *Tidak Direkomendasikan* | Membutuhkan duplikasi `/users` dan `isRestricted` ke DB `(default)` khusus untuk Storage Rules — menambah risiko *drift*, kompleksitas transaksi ganda, dan tetap mentok batas 2 read/evaluasi. |

### Matriks Pengujian Positif & Negatif (`G4-REV-02` — Disesuaikan untuk Opsi A: Proxy Backend + Default-Deny Storage)

> **`STR-01` s.d. `STR-13`** diuji terhadap **endpoint Proxy Backend Express**; **`STR-14` & `STR-15`** diuji terhadap **`storage.rules` (`allow read, write: if false;`) di Firebase Console Rules Playground**.

| ID Uji | Aktor / Kondisi Request | Target & Operasi | Kondisi Dokumen / File | Hasil Wajib | Lapisan Uji |
|---|---|---|---|---|---|
| `STR-01` | `management_viewer` (`active`, `allowlisted`, `CGK`, `email_verified`) | `GET` file dokumen `DOCUMENTS/{docId}` | `isRestricted: false` | **`200 ALLOW`** | Proxy Backend |
| `STR-02` | `management_viewer` (`active`, `allowlisted`, `CGK`) | `GET` file regulasi `REGULATORY/{docId}` | `isRestricted: true` | **`403 DENY`** | Proxy Backend |
| `STR-03` | `operational_officer` (`active`, `allowlisted`, `CGK`) | `GET` file regulasi `REGULATORY/{docId}` | `isRestricted: true` | **`403 DENY`** | Proxy Backend |
| `STR-04` | `safety_risk_officer` (pemegang `documents.update`) | `GET` file regulasi `REGULATORY/{docId}` | `isRestricted: true` | **`200 ALLOW`** | Proxy Backend |
| `STR-05` | `system_administrator` / `department_head` | `GET` file regulasi `REGULATORY/{docId}` | `isRestricted: true` | **`200 ALLOW`** | Proxy Backend |
| `STR-06` | `operational_officer` (`active`, `allowlisted`, `CGK`) | `GET` file `DOCUMENTS/{missingId}` | Metadata induk **tidak ada** (*orphan*) | **`404/403 DENY`** (*fail-closed*) | Proxy Backend |
| `STR-07` | Masing-masing 8 role unggah (`sys_admin`, `dept_head`, `arff_sup`, `ops_off`, `safety_off`, `ex_ctrl`, `evaluator`, `plan_bud`) | `POST` unggah `valid.pdf` | `500 KB`, `application/pdf` (magic-byte valid) | **`201 ALLOW`** *(tetap dikarantina jika Malware Scanner `BLOCKED`)* | Proxy Backend |
| `STR-08` | `auditor` / `management_viewer` (tanpa izin unggah) | `POST` unggah `valid.pdf` | `500 KB`, `application/pdf` | **`403 DENY`** | Proxy Backend |
| `STR-09` | User `active` dengan `airportScope: ['SUB']` (non-CGK) | `GET` / `POST` file CGK | Valid | **`403 DENY`** | Proxy Backend |
| `STR-10` | User `suspended`, `allowlisted: false`, atau `email_verified: false` | `GET` / `POST` file CGK | Valid | **`401/403 DENY`** | Proxy Backend |
| `STR-11` | User terotorisasi (`system_administrator`) | `POST` unggah `big.pdf` | `10.485.761 bytes` (> `10 MB`) | **`400/413 DENY`** | Proxy Backend |
| `STR-12` | User terotorisasi (`system_administrator`) | `POST` unggah `evil.exe` | `application/x-msdownload` / spoof magic byte | **`400 DENY`** | Proxy Backend |
| `STR-13` | User terotorisasi (`system_administrator`) | `POST` / `GET` `../bad.pdf` | Path traversal / nama invalid | **`400 DENY`** | Proxy Backend |
| `STR-14` | User terotorisasi (`system_administrator`) | Akses klien langsung `CREATE` / `UPDATE` / `DELETE` ke Storage | File baru maupun historis | **`DENY`** (*immutable & default deny*) | Storage Rules Playground |
| `STR-15` | User terotorisasi / anonim | Akses klien langsung `READ` ke `/airports/CGK/...` atau `/other/path/...` | Semua path | **`DENY`** (*default deny*) | Storage Rules Playground |

- **Checklist Aktivasi Manual (Untuk Gate Implementasi Mendatang):**
  1. Perbarui `/storage.rules` menjadi *default deny* penuh (`allow read, write: if false;`) dan terapkan proxy upload/download backend (*setelah persetujuan Project Owner*).
  2. Simpan cadangan rules lama (*rollback snapshot*) di Firebase Console.
  3. Jalankan `STR-01..13` pada proxy backend (termasuk verifikasi `audit_logs` unduhan/tolakan) dan `STR-14..15` pada **Storage Rules Playground**.
  4. Publikasikan rules manual hanya setelah 100% lulus dan catat versi rules pada log perubahan.
- **Persetujuan:** Project Owner dan Firebase/Cloud Administrator.
- **Rollback:** Kembalikan rules via *Rules Version History* di Firebase Console (pertahankan `default deny` selama investigasi insiden).

---

## Ringkasan Persetujuan Minimum

| Komponen | Wajib Untuk Uji Internal Terbatas? | Syarat Minimum Saat Tetap `BLOCKED` |
|---|---|---|
| AI Provider | **Tidak** | Mode kutipan deterministik lokal (tanpa RAG generatif & 0 biaya). |
| Malware Scanner | **Tidak** *(dengan kontrol)* | Hanya file uji internal tepercaya; unggahan tetap `QUARANTINED`. |
| OCR Engine | **Tidak** | Hanya dokumen teks digital; dokumen pindai tetap `OCR_REQUIRED`. |
| Firebase Storage Rules | **Wajib sebelum unggah file nyata ke Storage** | Jangan mengunggah file operasional nyata ke Storage sebelum `isRestricted` ditutup dan `STR-01..15` lulus di Console. |
