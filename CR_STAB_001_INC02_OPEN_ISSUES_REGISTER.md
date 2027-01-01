# ARFF CORE — CR-STAB-001 Increment 02
## Consolidated Open Issues Register

- **Tanggal Pembaruan:** 2026-12-29
- **Acuan Sebelumnya:** `CR_STAB_001_INC01_OPEN_ISSUES_REGISTER.md`
- **Status Kesiapan Produksi:** **`PRODUCTION READINESS — BLOCKED`**
- **Otorisasi Lanjutan:** **`Increment 03 dan Stage 04: NOT AUTHORIZED`**

---

## 1. Item yang Ditutup / Ditingkatkan pada Increment 02

| ID | Status Sebelumnya | Status Inc. 02 | Bukti Aktual |
|---|---|---|---|
| `SEC-BYPASS-01..04` | `CLOSED (VERIFIED)` (Inc. 01) | **`CLOSED (VERIFIED)`** | Tetap lolos seluruh regression (`807/807 PASS`). |
| `SEC-BYPASS-05` | `PARTIAL` (Inc. 01) | **`CLOSED (VERIFIED)`** | `server/security/governancePolicy.ts` memisahkan approve/publish/status-change Regulatory, Comparison, dan SOP dari `documents.delete` tanpa mengubah `shared/rbac.ts` dan tanpa ekspansi privilege (`AUTHZ-001..003`). |
| `SEC-CSP-01` | `OPEN` | **`PARTIAL-CLOSED (API ENFORCED / HTML REPORT-ONLY)`** | `server/middleware/requestContext.ts` menerapkan enforcing CSP pada `/api` & `/api/*` dan `Content-Security-Policy-Report-Only` pada HTML non-API (`AUTHZ-010`). Promosi HTML ke enforcing menunggu verifikasi browser `QA-VIS-01`. |

---

## 2. Daftar Isu Terbuka yang Dipertahankan (TIDAK DITUTUP TANPA BUKTI AKTUAL)

| ID | Kategori | Tingkat | Status | Pemilik / Ketergantungan | Ringkasan Blocker |
|---|---|---|---|---|---|
| `INFRA-MALWARE-01` | Security / Infra | Critical | **BLOCKED** | IT / SOC / Infra | Tidak ada mesin pemindai malware produksi (mis. ClamAV/Cloud AV) terintegrasi; hanya `TestOnlyMalwareScanner` untuk pengujian terisolasi. |
| `INFRA-SANDBOX-01` | Security / Infra | Critical | **BLOCKED** | IT / Infra | Parser dokumen belum berjalan dalam OS sandbox/container terisolasi penuh (seccomp/cgroup/non-root worker). |
| `STG-RULES-01` | Security / Cloud | Critical | **BLOCKED** | Firebase / IAM Owner | `storage.rules` belum dipublikasikan/diverifikasi di lingkungan target; tidak ada publikasi rules yang diizinkan pada Inc. 02. |
| `GOV-DOCPROC-01` | Governance / Audit | Medium | **OPEN** | Project Owner / Compliance | Prosedur operasional tata kelola persetujuan dokumen, SLA karantina, dan audit log khusus middleware `requireGovernanceAction` menunggu keputusan & otorisasi perubahan `server/app.ts`. |
| `QA-VIS-01` | QA / UI | High | **NOT TESTED** | QA / Project Owner | Visual UAT desktop/mobile (termasuk responsivitas, grafik SVG, AAR A4, sapaan dinamis, jam WIB, serta audit pelanggaran CSP Report-Only pada HTML) belum dijalankan di browser aktual. |
| `REG-CGK-01` | Regulatory | High | **BLOCKED** | ARFF CGK / Document Control | Dokumen internal AEP dan SOP aktual CGK masih berstatus `PENDING_INTERNAL_CGK_SOURCE`. |
| `REG-CLAUSE-01` | Regulatory | Medium | **OPEN** | Compliance / SME | Pemetaan tingkat klausul/ayat resmi regulasi nasional & internasional ke SOP internal belum lengkap tanpa sumber primer CGK. |
| `ISS-EXT-003` | External / Infra | Medium | **OPEN** | IT / Vendor | Ketergantungan layanan eksternal (SMTP/notifikasi, OCR/AI produksi) belum diotorisasi dan belum dikonfigurasi. |
| `PERF-BUNDLE-01` | Performance | Medium | **OPEN** | Engineering (Inc. 03+) | Optimasi ukuran bundle & code-splitting frontend belum dijalankan. |
| `BUILD-PREVIEW-01` | Build / Tooling | Low | **OPEN** | Engineering | Validasi build & packaging preview terisolasi lintas lingkungan produksi belum diselesaikan. |
| `OPS-START-01` | Operations | Medium | **OPEN** | DevOps / SRE | Prosedur startup produksi (`node server.ts`), graceful shutdown, dan readiness probe belum diverifikasi di Cloud Run target. |
| `PKG-HYGIENE-01` | Hygiene | Low | **OPEN** | Engineering | Pembersihan dan klasifikasi paket dev vs runtime serta artefak build/arsip belum dieksekusi (`bun.lock` tetap beku). |
| `UX-06` .. `UX-11` | UI / UX | Low–Medium | **OPEN** | Product / Design | Penyempurnaan pengalaman pengguna lanjutan (backlog pasca-freeze `CR-AEP-001` & `CSA-001`). |
| `DOC-COMMENT-01` | Documentation | Low | **OPEN** | Engineering | Sinkronisasi komentar/dokumen teknis kecil pada modul terdahulu agar selaras dengan kebijakan pasca-stabilisasi. |
| `SEC-CSP-01-HTML` | Security / Browser | Medium | **OPEN (RESIDUAL)** | QA / Engineering | Promosi header `Content-Security-Policy-Report-Only` pada route HTML ke `Content-Security-Policy` enforcing menunggu nol temuan pelanggaran saat `QA-VIS-01`. |

---

## 3. Catatan Pengendalian

- Tidak ada blocker di atas yang ditutup secara sepihak.
- Seluruh pekerjaan lanjutan (`Increment 03`, promosi CSP HTML enforcing, optimasi bundle, UAT visual browser, serta `Stage 04`) menunggu keputusan eksplisit Project Owner.
- **Increment 03 dan Stage 04: NOT AUTHORIZED.**
- **PRODUCTION READINESS — BLOCKED.**
- **STOP — WAIT FOR PROJECT OWNER APPROVAL.**
