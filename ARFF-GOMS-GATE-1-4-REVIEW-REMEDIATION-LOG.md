# LOG REMEDIASI REVIEW DOKUMENTASI GATE 1–4 — ARFF-GOMS CGK
## 21 Temuan Lengkap (15 Review Awal + 6 Review Independen), Bukti Silang & Status

- **Organisasi:** PT Angkasa Pura Indonesia — Divisi ARFF / PKP-PK
- **Bandar Udara:** Bandar Udara Internasional Soekarno-Hatta (`CGK/WIII`)
- **Sistem:** ARFF Governance & Operational Management System (`ARFF-GOMS CGK`)
- **Tanggal Pembaruan:** 23 Desember 2026 *(Sinkronisasi pasca-`ARFF-GOMS-INDEPENDENT-REVIEW-GATE-1-4.md`)*
- **Kepatuhan Strict Change Control:** **0 perubahan** pada kode sumber, `shared/rbac.ts`, `firestore.rules`, `storage.rules`, IAM, secret, database, billing, layanan eksternal, maupun deployment.
- **Status Gate 5 & Tahap 3 (*Safety & Risk Management*):** **BELUM DIMULAI**

> **Catatan Kejujuran Status:** Label **`DOCUMENTED`** hanya menyatakan bahwa *rancangan/spesifikasi pendukung* benar-benar tertulis di dokumen Gate terkait (terverifikasi silang). Label **`OPEN` / `BLOCKED`** menegaskan bahwa **belum ada satu pun perubahan kode, rules, IAM, secret, atau uji live yang dieksekusi**.

---

## 1. Gate 1 — Firestore Live Activation (`ARFF-GOMS-FIRESTORE-LIVE-ACTIVATION-REPORT.md`)

| Finding ID | Severity | Lokasi Pendukung di Dokumen Gate 1 | Referensi Source Code / Resmi | Ringkasan Risiko & Desain Perbaikan | Acceptance Criteria | Status |
|---|---|---|---|---|---|---|
| **G1-REV-01** | **HIGH** | Bagian 2.1, 2.2, 2.3, 2.4 | `server/store/stage2FirestoreSync.ts`; metadata `ais-sandbox@...`; GCP IAM Docs | Koreksi klaim `roles/datastore.user` (cakupan lintas-DB); prioritaskan proyek GCP terpisah, Custom Role minimal, & IAM Condition; IAM per-koleksi tidak didukung Firestore. | Evaluasi ulang *least privilege* & batasan IAM terdokumentasi; belum ada IAM di-grant. | **`OPEN` / `DOCUMENTED`** |
| **G1-REV-02** | **HIGH** | Bagian 4.1, 4.2, 4.3, 4.4 | `server/app.ts:87-129`; `stage2FirestoreSync.ts:203-209,424-434`; `server.ts:16-30` | Desain ***write-before-commit*** (commit atomik domain + `audit_logs` sebelum ubah `MemoryStore`); tolak fallback diam-diam produksi (`503 PERSISTENCE_UNAVAILABLE`); bungkus `/api/auth`. | Desain siap diimplementasikan pada gate persetujuan; belum diterapkan di kode. | **`OPEN` / `DOCUMENTED`** |
| **G1-REV-03** | **MEDIUM** | Bagian 5 (`ATOM-01..06`), Bagian 6 (`FS-LIVE-01..08`) | `DB-001..010` (`FakeFirestoreDb` bukan live) | Definisi 6 uji atomisitas transaksi/audit & 8 uji Firestore live terisolasi (`test_gate1_*`). | Seluruh `ATOM-01..06` dan `FS-LIVE-01..08` siap dijalankan pasca-IAM. | **`OPEN` / `DOCUMENTED`** |
| **IND-05** | **MEDIUM** | Bagian 2.3 (Daftar Izin Resmi + Tabel Opsi 2, 3, 5) | Dokumentasi resmi GCP `roles/datastore.user` & IAM Conditions | Cantumkan bundle resmi `roles/datastore.user`, ekspresi resmi `resource.name == "projects/<PROJECT_ID>/databases/<DATABASE_ID>"`, kandidat Custom Role (termasuk `getMetadata` & `allocateIds`), dan syarat uji di SDK/IAM Simulator. | Daftar izin Custom Role & catatan uji kondisi IAM tercantum akurat. | **`OPEN` / `DOCUMENTED`** |
| **IND-06a** | **LOW** | Bagian 1.1 (*Pemisahan Jalur SDK*) & Bagian 2.3 Opsi 5 | `src/firebase/dataService.ts`; `server/store/stage2FirestoreSync.ts` | Klarifikasi Tahap 1/Latihan = **Client SDK** (`firestore.rules`), Tahap 2/`server_sessions` = **Admin SDK**, serta kebutuhan IAM Storage minimal (`objectCreator` + `objectViewer`) untuk proxy backend (`IND-01`). | Jalur SDK dan dependensi IAM Storage proxy terpetakan jelas. | **`OPEN` / `DOCUMENTED`** |

---

## 2. Gate 2 — Runtime Secret Configuration (`ARFF-GOMS-RUNTIME-SECRET-CONFIGURATION-REPORT.md`)

| Finding ID | Severity | Lokasi Pendukung di Dokumen Gate 2 | Referensi Source Code | Ringkasan Risiko & Desain Perbaikan | Acceptance Criteria | Status |
|---|---|---|---|---|---|---|
| **G2-REV-01** | **MEDIUM** | Bagian 1.2 (Tabel Konstanta Identitas Admin) | `server/firebase/admin.ts:17`; `src/firebase/config.ts:84`; `firestore.rules:28-30,421,675` | `BOOTSTRAPPED_ADMIN_EMAIL` hardcoded di 3 file; rencana sentralisasi backend env + penghentian ketergantungan hardcoded frontend/rules. | Sumber nilai, 3 lokasi, risiko, dan rencana pengelolaan tercatat lengkap. | **`OPEN` / `DOCUMENTED`** |
| **G2-REV-02** | **HIGH** | Bagian 2.1, 2.2, 6, 7 | `server/security/tokens.ts:5-14` | Ubah kebijakan `NODE_ENV=production` menjadi **FAIL-FAST** saat `SESSION_SECRET` tidak tersedia/tidak valid; siapkan di Secret Manager sebelum kode diaktifkan. | Fail-fast terdefinisi jelas dan lulus uji negatif saat implementasi. | **`OPEN` / `DOCUMENTED`** |
| **G2-REV-03** | **HIGH** | Bagian 3.1, 3.2 | `server/services/authService.ts:219-339` | Penguncian bootstrap permanen dengan sentinel Firestore server-only `system_bootstrap/CGK` + `db.runTransaction` atomik + mutex lokal. | Tepat 1 request paralel sukses, sisanya `409 BOOTSTRAP_LOCKED`. | **`OPEN` / `DOCUMENTED`** |
| **G2-REV-04** | **MEDIUM** | Bagian 4 & Bagian 5 | `server/routes/authRoutes.ts:137-157`; `server/services/authService.ts:88-130` | `BREAK_GLASS_ENABLED=false` default (`403 BREAK_GLASS_DISABLED`), CSRF wajib di `/login`, Google SSO utama, reset password `manual_admin_only` tanpa SMTP. | Kebijakan default-nonaktif break-glass & daftar pengecualian publik `/api/auth` lengkap. | **`OPEN` / `DOCUMENTED`** |
| **IND-02** | **HIGH** | Bagian 1.2, 3.1 (poin 2 & 3), 3.2 (poin 3), 7 (poin 4) | `server/services/authService.ts:658-682`; `firestore.rules:421` | Perluas penguncian `system_bootstrap/CGK` agar menutup **dua jalur auto-provisioning lain**: `loginWithFirebaseIdToken()` dan aturan `create` `firestore.rules:421`. | Ketiga jalur terkunci terhadap `system_bootstrap/CGK`. | **`OPEN` / `DOCUMENTED`** |
| **IND-03** | **MEDIUM** | Bagian 2.2, 7 (poin 1 & 2) | `server/security/tokens.ts:6` | Koreksi presisi **256-bit entropi**: **`>= 43` karakter base64/base64url** **atau** **`>= 64` karakter hex** (bukan 32 karakter hex yang hanya 128-bit). | Ambang validasi 256-bit terukur secara kriptografis. | **`OPEN` / `DOCUMENTED`** |

---

## 3. Gate 3 — RBAC Formal Approval (`ARFF-GOMS-RBAC-FORMAL-APPROVAL-PACKAGE.md`)

| Finding ID | Severity | Lokasi Pendukung di Dokumen Gate 3 | Referensi Source Code | Ringkasan Risiko & Desain Perbaikan | Acceptance Criteria | Status |
|---|---|---|---|---|---|---|
| **G3-REV-01** | **HIGH** | Bagian 5.1 | `server/services/documentService.ts:562-591`; `firestore.rules:496-519` | Larang *self-approval* penghapusan dokumen (`deletionRequestedBy !== actor.uid` → `403 SELF_APPROVAL_FORBIDDEN`) di backend & `firestore.rules` tanpa mengubah 10 role/18 izin. | Bukti baris kode & desain penutupan tercatat lengkap. | **`OPEN` / `DOCUMENTED`** |
| **G3-REV-02** | **MEDIUM** | Bagian 5.2 | `server/services/exerciseService.ts:444-455`; `firestore.rules:598-609` | Evaluasi residual **`INC2-002`**: rancang alur *four-eyes* untuk transisi `berlangsung → selesai` & keterkaitan `INC2-003` (AAR). | Desain persetujuan non-self terpetakan untuk backend & rules. | **`OPEN` / `DOCUMENTED`** |
| **G3-REV-03** | **HIGH** | Bagian 3, 5.3, 6, 8 | `shared/rbac.ts:29-54` | Rancangan *dual control* untuk `system_administrator` (auditor independen, audit sink eksternal, *last-admin guard*, *two-person rule*, tinjauan triwulanan). Tanda tangan & pemilik kewenangan tetap kosong; `isDraftGovernance: true` utuh. | Seluruh kontrol pengawasan independen & lembar kosong tersedia. | **`OPEN` / `DOCUMENTED`** |

---

## 4. Gate 4 — External Components (`ARFF-GOMS-EXTERNAL-COMPONENT-ACTIVATION-PLAN.md`)

| Finding ID | Severity | Lokasi Pendukung di Dokumen Gate 4 | Referensi Source Code / Resmi | Ringkasan Risiko & Desain Perbaikan | Acceptance Criteria | Status |
|---|---|---|---|---|---|---|
| **G4-REV-01** | **HIGH** | Komponen 4 (*Celah & Opsi Pengganti*) | `/storage.rules:28-30,54-58` | Celah `isRestricted` ditutup melalui **revisi arsitektur `IND-01`** (proxy backend Express menegakkan RBAC + `isRestricted` + `airportScope`, Storage Rules `default deny`). | Desain penutupan `isRestricted` realistis terhadap named DB. | **`BLOCKED` / `DOCUMENTED`** |
| **G4-REV-02** | **MEDIUM** | Komponen 4 (*Matriks `STR-01..15`*) | Draf `/storage.rules` & arsitektur Proxy Backend | `STR-01..13` diuji di Proxy Backend Express; `STR-14..15` diuji di Storage Rules Playground (`allow read, write: if false;`). | 15 uji positif & negatif terdefinisi sesuai lapisan aktual. | **`BLOCKED` / `DOCUMENTED`** |
| **G4-REV-03** | **MEDIUM** | Komponen 3 (*Tabel Ambang OCR*) | `server/services/knowledgeService.ts:160,289-327` | Ambang terukur: CER `<= 2,0%`, WER `<= 5,0%`, akurasi angka/pasal/tanggal `>= 99,0%`, *confidence* `>= 0,85` (halaman `>= 0,75`), maks. `150 hal`/`10 MB`/`120 dtk`. | Ambang kuantitatif siap diuji terhadap benchmark resmi. | **`BLOCKED` / `DOCUMENTED`** |
| **G4-REV-04** | **MEDIUM** | Komponen 1 (*Tabel Anggaran & Kuota AI*) | `server/services/aiProvider.ts:30-50`; `server/app.ts:67` | Pagu bulanan (*hard cap*), alert `50%/80%/95%/100%`, kuota token harian & per request, rate limit, timeout & *circuit breaker*, *auto-kill switch*. | Parameter anggaran & kuota siap dimintakan persetujuan Keuangan/Owner. | **`BLOCKED` / `DOCUMENTED`** |
| **G4-REV-05** | **HIGH** | Komponen 2 (*Fail-Closed & `MAL-01..05`*) | `server/store/memoryStore.ts:74`; `knowledgeService.ts:159,248-286` | Prinsip *fail-closed* + uji wajib **EICAR** (`MAL-01`), bersih (`MAL-02`), engine mati (`MAL-03`), zip bomb (`MAL-04`), dan penolakan bypass HTTP produksi (`MAL-05`). | Seluruh 5 uji Malware Scanner terdefinisi. | **`BLOCKED` / `DOCUMENTED`** |
| **IND-01** | **CRITICAL** | Ringkasan Status #4 + Komponen 4 (*Tabel Opsi A vs B*) | Dokumentasi resmi Firebase Storage Rules + `/storage.rules:28-30` | `firestore.get()` **hanya mendukung `(default)` DB** (bukan named DB) & maks. **2 read/evaluasi**. Dialihkan ke **Opsi A: `allow read, write: if false;` + proxy backend Express**. | Inkompatibilitas named DB terdokumentasi & diganti arsitektur yang benar-benar didukung. | **`BLOCKED` / `DOCUMENTED`** |
| **IND-04** | **HIGH** | Ringkasan Status #2 + Komponen 2 (`MAL-05`) | `server/routes/knowledgeRoutes.ts:63-66`; `knowledgeService.ts:248,300`; `src/api/knowledgeClient.ts:232,238` | Koreksi klaim karantina & wajibkan penonaktifan HTTP flag `allowQuarantineBypassForVerifiedText` pada `NODE_ENV=production`. | Bypass HTTP terungkap, terkoreksi di dokumen, dan masuk kriteria uji `MAL-05`. | **`OPEN` / `BLOCKED` / `DOCUMENTED`** |
| **IND-06b** | **LOW** | Komponen 3 (*Metodologi Pengukuran Benchmark OCR*) | `ARFF-GOMS-EXTERNAL-COMPONENT-ACTIVATION-PLAN.md` Komponen 3 | Normalisasi Unicode NFC/spasi, formula Levenshtein CER & WER, komposisi minimal `>= 20 halaman`, dan *blinded double-check* 2 petugas ARFF atas angka kritis. | Metodologi benchmark dapat direproduksi & diaudit. | **`BLOCKED` / `DOCUMENTED`** |
| **IND-06c** | **LOW** | Komponen 1 (*Klarifikasi Teknis Hard Cap*) | `ARFF-GOMS-EXTERNAL-COMPONENT-ACTIVATION-PLAN.md` Komponen 1 | Cloud Billing Budget Alerts memiliki jeda (bukan real-time hard cap); enforcement wajib via ***app-side atomic token & cost ledger*** di Firestore (`fail-closed`). | Perbedaan billing alert vs. app-side hard cap terdokumentasi jelas. | **`BLOCKED` / `DOCUMENTED`** |

---

## 5. Rekapitulasi Total

- **Total temuan terlacak:** **21 Finding ID induk / 23 baris pelacakan** (Gate 1: `5`, Gate 2: `6`, Gate 3: `3`, Gate 4: `9` karena `IND-06` dipecah menjadi `IND-06a/b/c`) — seluruhnya **23/23 `DOCUMENTED`** *(terverifikasi silang **53/53** penanda isi pada keempat dokumen Gate)*, **0/23 `CLOSED`** (menunggu persetujuan implementasi & bukti pengujian aktual).
- **Perubahan kode, konfigurasi, IAM, secret, RBAC, database, rules, billing, maupun deployment:** **0**.
- **Catatan:** `G4-REV-01` & `G4-REV-02` telah diselaraskan dengan **`IND-01`** sehingga tidak lagi mengasumsikan `firestore.get()` terhadap *named database*.
