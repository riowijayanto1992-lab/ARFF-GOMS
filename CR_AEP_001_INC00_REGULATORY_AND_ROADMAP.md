# ARFF CORE — CR-AEP-001 (Increment 00)
## Pemetaan Regulasi Terverifikasi, Regulatory Gaps, Risiko, Roadmap Increment 01–12, & Keputusan Project Owner

- **Program:** `CR-AEP-001` — AI Emergency Exercise Planning, Simulation & Evaluation System
- **Tahap:** Increment 00 — **PLANNING & ARCHITECTURE ONLY**
- **Anggaran Tambahan:** **`USD 0`**
- **Catatan Kejujuran Sumber:** Hanya referensi yang telah diverifikasi melalui sumber resmi/publik yang dicantumkan. Ketentuan spesifik internal Bandara Soekarno-Hatta (`CGK/WIII`) yang tidak tersedia di repositori **tidak dikarang** dan diberi status **`PENDING VERIFIED INTERNAL SOURCE`**.

---

## 1. Pemetaan Regulasi Terverifikasi

| Sumber Regulasi | Klausul / Pokok Ketentuan | Status Verifikasi | Relevansi ke `CR-AEP-001` |
| :--- | :--- | :---: | :--- |
| **ICAO Annex 14, Volume I** *(Aerodromes — Chapter 9, Section 9.1)* | **Standard 9.1.13:** Pengujian *Aerodrome Emergency Plan* (AEP) melalui **(a)** *full-scale exercise* pada interval maks. **2 tahun** + *partial emergency exercises* pada tahun sela untuk memastikan perbaikan *deficiencies*, **atau (b)** rangkaian uji modular yang ditutup *full-scale exercise* pada interval maks. **3 tahun**. AEP ditinjau & diperbarui setelah latihan atau kejadian darurat nyata. | **VERIFIED** *(ICAO Annex 14 Vol I, Chapter 9.1.13)* | Menjadi dasar **pelacakan siklus latihan** (Full-Scale/Partial/Modular), **penautan deficiencies ke CAPA**, dan **feedback loop tinjauan AEP** (FR-AEP-03, FR-AEP-12, FR-AEP-13, FR-AEP-16). |
| **ICAO Annex 14, Volume I** *(Chapter 9, Section 9.2)* | **Recommendation 9.2.27 & 9.2.28:** Sasaran operasional waktu tanggap RFF — tidak melebihi **2 menit** ke setiap titik landasan operasional (*operational runway*) dan **3 menit** ke bagian lain area pergerakan (*movement area*) dalam kondisi visibilitas & permukaan optimum (diukur sejak panggilan awal hingga kendaraan pertama menerapkan busa ≥50% laju pancaran yang ditentukan). | **VERIFIED** *(ICAO Annex 14 Vol I, 9.2.27–9.2.28)* | Menjadi acuan opsional *benchmark* **hanya** sebagai label referensi pada lembar evaluasi waktu respons yang diukur manusia (FR-AEP-09) — **bukan** target otomatis tanpa penyesuaian kondisi lapangan/SOP CGK. |
| **ICAO Doc 9137, Part 7** *(Airport Services Manual — Airport Emergency Planning)* | Menguraikan pendekatan progresif pengujian AEP: **Tabletop Exercise** (simulasi berbasis diskusi koordinasi, struktur komando, & alur komunikasi tanpa mobilisasi fisik penuh), **Partial Exercise** (pengujian unit/fungsi tertentu seperti RFFS, EOC, atau triase medis), dan **Full-Scale Exercise**. | **VERIFIED** *(ICAO Doc 9137 Part 7)* | Menjadi dasar klasifikasi level latihan existing (`full_scale`, `partial`, `tabletop`, `drill_rutin`) dan alur **MSEL + Tabletop Simulation** (FR-AEP-06, FR-AEP-07). |
| **PM Perhubungan No. PM 95 Tahun 2021** *(CASR Part 139 tentang Aerodrome)* | Ditetapkan 24 Des 2021, diundangkan 28 Des 2021; **status: Berlaku** (JDIH BPK). Menggantikan dan mencabut **PM 83 Tahun 2017**. Mewajibkan penyelenggara bandar udara menyusun, memberlakukan, dan mengevaluasi program penanggulangan keadaan darurat (*Airport Emergency Plan* / AEP) serta pengujian berkala. | **VERIFIED** *(JDIH BPK / Kemenhub)* | Menjadi dasar regulasi nasional utama bagi manajemen skenario AEP, jadwal pengujian berkala, dan dokumentasi evaluasi. |
| **Dokumen AEP Bandara Soekarno-Hatta (`CGK/WIII`)** | Versi/edisi aktif, struktur komando lokal, nomor kontak instansi eksternal, grid map, *staging area*, dan prosedur aktivasi EOC CGK. | **`PENDING VERIFIED INTERNAL SOURCE`** | **Tidak ada di repositori.** Wajib diunggah & disetujui melalui alur `CR-002F` (setelah scanner & gerbang dokumen resmi aktif) sebelum dipakai sebagai dasar grounding AI. |
| **SOP PKP-PK / ARFF CGK** | Prosedur taktis lokal, spesifikasi armada/kategori RFF CGK, jumlah personel per shift, rute akses darurat, dan kriteria evaluasi internal. | **`PENDING VERIFIED INTERNAL SOURCE`** | **Tidak ada di repositori.** Dilarang mengarang angka armada/personel/kategori dalam template latihan atau output AI. |
| **Turunan Teknis DJPU (MOS Part 139 / PR / KP terkait PKP-PK & AEP)** | Nomor keputusan Dirjen Hubud terbaru, amandemen spesifik, serta pedoman teknis penyusunan & penilaian latihan PKD di Indonesia. | **`PENDING VERIFIED INTERNAL SOURCE`** | Wajib diverifikasi langsung terhadap database JDIH Kemenhub/DJPU oleh fungsi Safety/Compliance PT Angkasa Pura Indonesia sebelum dikunci sebagai referensi baku di sistem. |

---

## 2. Regulatory Gaps Utama

1. **Gap Dokumen Primer CGK:** Edisi resmi **AEP CGK/WIII** dan **SOP PKP-PK CGK** belum tersedia di repositori sebagai dokumen terverifikasi.
2. **Gap Nomor Amandemen Teknis DJPU:** Nomor dan status keberlakuan terbaru *Manual of Standards* (MOS) Part 139 / Keputusan Dirjen Hubud / Peraturan Dirjen Hubud terkait PKP-PK & pedoman evaluasi latihan PKD belum terverifikasi di repositori.
3. **Gap Konfigurasi Kategori RFF CGK:** Kategori aerodrome fire fighting, komposisi armada, dan jumlah personel shift aktual **belum** dimasukkan dan tidak boleh difabrikasi.
4. **Gap Kebijakan Retensi & Kerahasiaan AEP:** Beberapa bagian AEP (seperti grid map, kontak darurat kritis, atau skenario keamanan penerbangan) dapat berklasifikasi `L3_RESTRICTED` / `L4_CONFIDENTIAL`, sehingga pemetaan `confidentialityLevel` pada `AepScenario` & `SopDocument` (`SEC-BYPASS-04`) harus disahkan terlebih dahulu.

---

## 3. Risk Register (`R-AEP-01` s/d `R-AEP-08`)

| ID | Risiko | Dampak | Prob. | Mitigasi |
| :--- | :--- | :---: | :---: | :--- |
| **R-AEP-01** | Output AI mengarang prosedur, pasal regulasi, atau angka waktu respons operasional. | Tinggi | Tinggi | Gunakan template sintetis deterministik default; tolak sitasi tanpa `documentId+versionId+sha256`; watermark wajib *training aid only*; persetujuan manusia SoD. |
| **R-AEP-02** | Kebingungan antara ruang simulasi latihan dan komando insiden nyata. | Kritis | Sedang | Banner permanen merah/amber **`SIMULASI LATIHAN — BUKAN KEPUTUSAN OPERASIONAL`**; tidak ada integrasi dispatch/notifikasi darurat nyata. |
| **R-AEP-03** | Kebocoran informasi AEP/keamanan sensitif melalui skenario latihan atau ekspor. | Tinggi | Sedang | Terapkan fail-closed confidentiality, RBAC, airport scope, dan larangan penarikan dokumen `L3`/`L4` oleh peran non-berwenang. |
| **R-AEP-04** | Regresi pada baseline beku (`AUTH-FREEZE V1.0`, `CR-002E`, `CR-002F V1.0`). | Tinggi | Sedang | Isolasi modul baru di namespace aditif (`shared/aepTypes.ts`, `server/services/aep/*`, `src/pages/exercise/*`); jaga regresi `522/522+` di setiap increment. |
| **R-AEP-05** | `SEC-BYPASS-01/02/03` terbuka dari `CR-002F` berpotensi mengganggu kepercayaan grounding dokumen sumber. | Tinggi | Sedang | Selesaikan patch `SEC-BYPASS-01/02/03` sebelum mengintegrasikan retrieval dokumen ke AI Scenario Generator lintas modul. |
| **R-AEP-06** | Self-approval (*tanpa SoD*) oleh penyusun skenario/AAR/CAPA. | Sedang | Sedang | Enforce `createdByUid !== approvedByUid` dan `ownerUid !== verifiedByUid` di lapisan service + mandatory audit trail. |
| **R-AEP-07** | Ketiadaan data riil AEP/SOP CGK membuat template awal terlalu generik. | Sedang | Tinggi | Beri label eksplisit **`DATA SINTETIS / PLACEHOLDER`** dan sediakan alur impor/tautan dokumen resmi setelah IT/SOC & Compliance siap. |
| **R-AEP-08** | Pembengkakan biaya akibat aktivasi LLM API eksternal tanpa izin. | Sedang | Rendah | Anggaran `USD 0`; pertahankan `UnconfiguredAiProvider` sampai ada CR aktivasi AI & anggaran resmi. |

---

## 4. Roadmap Increment 01–12 & Acceptance Criteria

*(Seluruh increment di bawah berstatus **`NOT AUTHORIZED`** — wajib persetujuan bertahap Project Owner; seluruhnya **NON-PRODUCTION SYNTHETIC ONLY**, `USD 0`, tanpa dependency baru kecuali disetujui terpisah.)*

| Inc. | Nama Paket Kerja | Deliverable Utama | Acceptance Criteria Ringkas |
| :---: | :--- | :--- | :--- |
| **01** | **Pre-Requisite Security & Domain Contracts** | Patch kondisi `SEC-BYPASS-01/02/03` (bila diotorisasi) + `shared/aepTypes.ts` (aditif: Draft, MSEL, TTX, Eval, AAR, CAPA) + label Bahasa Indonesia. | `tsc`, build, regresi `522/522+`, zero breaking change pada `shared/types.ts` existing. |
| **02** | **Scenario Draft & Human Approval (SoD)** | Service & API draf skenario AEP (`aep_scenario_drafts`), tautan referensi versi dokumen, SoD maker-checker, & mandatory audit. | Self-approval ditolak `409`; skenario `diarsipkan` ditolak; audit wajib tercatat. |
| **03** | **AI Scenario Generator Contract (Deterministic Synthetic)** | Adapter `ScenarioGeneratorProvider` (default `Unconfigured/Synthetic Template` tanpa LLM eksternal), watermark AI, prompt-injection guard, source-grounding validator. | 0 panggilan API AI eksternal; 0 angka/regulasi dikarang; output wajib status `draft` dengan watermark. |
| **04** | **MSEL Builder & Timeline Engine** | CRUD & approval MSEL (`aep_msel_plans` + `injects`), validasi urutan `T+N`, tautan sitasi terverifikasi, ekspor CSV aman. | MSEL tidak dapat aktif sebelum `approved`; CSV tahan formula injection; RBAC & scope terjaga. |
| **05** | **Tabletop Simulation (TTX) Engine** | State machine TTX (`ready/running/paused/completed/cancelled`), *elapsed sim clock*, pengiriman inject MSEL, *append-only* decision log, pemetaan peserta dari kehadiran existing. | Event TTX immutable; transisi invalid ditolak `409`; tidak ada notifikasi darurat nyata terkirim. |
| **06** | **Evaluation & Objective Rubric Module** | Lembar evaluasi per tujuan/inject (`met`/`partially_met`/`not_met`/`not_observed`), pengukuran waktu respons manual (nullable), bukti faktual, ringkasan kekuatan/kelemahan. | Tidak ada skor akurasi/waktu yang difabrikasi; `evaluator` role enforcement & audit aktif. |
| **07** | **After Action Review (AAR) & Approval Lock** | Penyusunan draf AAR otomatis dari snapshot kehadiran + log MSEL/TTX + evaluasi, review & `approved_locked` (SoD) dengan SHA-256 snapshot. | AAR terkunci immutable; self-approval ditolak; hash SHA-256 terverifikasi. |
| **08** | **Corrective Action (CAPA) & Closed-Loop** | Pembuatan CAPA dari `deficiencies` AAR, alur bukti, verifikasi penutupan independen (SoD), deteksi keterlambatan, saran revisi AEP/SOP (manual). | Pemilik tidak dapat menutup CAPA sendiri; audit lengkap; tidak ada mutasi otomatis ke dokumen resmi. |
| **09** | **Modular UI Integration (Synthetic)** | Tab/subkomponen modular di `ExerciseManagementPage` (Draft/AI, MSEL, TTX Console, Evaluasi, AAR, CAPA) dengan banner simulasi permanen & responsif desktop/mobile. | Selaras design system ARFF CORE; zero redesign besar; zero `.pptx` upload; verifikasi browser bila QA tersedia. |
| **10** | **Cross-Module Integration (Synthetic E2E)** | Uji integrasi end-to-end dengan Regulatory/SOP Library (CR-002F), kehadiran existing, siklus ICAO 2 tahun / partial tahunan, & dashboard ringkasan latihan. | Hanya dokumen `CLEAN` & `APPROVED` yang dapat dirujuk; isolasi `L3`/`L4` & bandara terjaga. |
| **11** | **Security, Compliance, & Load Verification** | Pengujian negatif RBAC 10×18, SoD bypass, cross-airport, prompt injection, immutability log TTX/AAR, ekspor CSV, regresi penuh, & dependency audit. | `0` temuan P0/P1; `bun audit` bersih; full regression PASS; SHA-256 manifest lengkap. |
| **12** | **CR-AEP-001 Baseline Freeze V1.0 (Non-Production)** | Baseline manifest, rollback snapshot, Open Issues Register, kesiapan produksi & handover review (live LLM/internal AEP CGK). | Persetujuan tertulis Project Owner; produksi tetap `BLOCKED` hingga prasyarat IT/SOC & dokumen resmi terpenuhi. |

---

## 5. Keputusan yang Diperlukan dari Project Owner

Sebelum melanjutkan ke **Increment 01**, mohon keputusan Project Owner atas 5 poin berikut:

1. **Otorisasi Increment 01:** Apakah Increment 01 (`Domain Contracts` + aditif `aepTypes`) disetujui dalam mode **Non-Production Synthetic Only (`USD 0`)**?
2. **Penanganan `SEC-BYPASS-01/02/03` (`CR-002F`):** Apakah patch pengamanan `SEC-BYPASS-01/02/03` dimasukkan ke awal Increment 01 atau dijadwalkan sebagai patch terpisah?
3. **RBAC Granular:** Apakah tetap menggunakan 3 izin existing (`exercises.read/manage/attendance`) + aturan SoD di layanan (tanpa menyentuh `AUTH-FREEZE V1.0`), atau mengusulkan CR RBAC terpisah (`exercises.approve`, `exercises.evaluate`, `exercises.capa_verify`)?
4. **Penyediaan Sumber Primer CGK:** Kapan tim Safety/Compliance dapat menyediakan referensi resmi **AEP CGK/WIII**, **SOP PKP-PK CGK**, serta nomor amandemen teknis DJPU terbaru agar status `PENDING VERIFIED INTERNAL SOURCE` dapat ditutup?
5. **Mode AI Generator:** Konfirmasi bahwa AI Scenario Generator tetap menggunakan mode **template deterministik sintetis (`UnconfiguredAiProvider`, `USD 0`)** dan **tidak** mengaktifkan LLM eksternal pada Increment 01–12 hingga ada CR anggaran & keamanan terpisah.
