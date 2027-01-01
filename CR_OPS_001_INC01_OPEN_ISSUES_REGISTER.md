# ARFF CORE — STAGE 04 (`CR-OPS-001`)
## INCREMENT 01 — OPEN ISSUES REGISTER

| Atribut | Nilai |
|---|---|
| **Stage / Change Request** | **Stage 04 — `CR-OPS-001` Increment 01** |
| **Tanggal** | `2026-12-30` |
| **Aturan Penutupan** | Seluruh existing blockers dari `CR-STAB-001` tetap dipertahankan terbuka tanpa penutupan prematur. |
| **Production Readiness** | **`PRODUCTION READINESS — BLOCKED.`** |

---

## 1. Isu Baru Khusus `CR-OPS-001 Inc. 01`

| ID | Domain | Severity | Status | Ringkasan | Tindak Lanjut / Pemilik |
|---|---|---|---|---|---|
| `OPS-INC01-01` | UI Integration | **INFO** | **DEFERRED (`OD-OPS-01`)** | `OpsMasterDataPreview.tsx` & `opsMasterDataRoutes.ts` berjalan terisolasi (belum dipasang di `src/App.tsx` / `server/app.ts`). | Dievaluasi pada `Inc. 11` atau CR integrasi setelah persetujuan Owner. |
| `OPS-INC01-02` | Visual UAT | **MEDIUM** | **`NOT TESTED`** | `ops-master-data-preview.html` belum diuji secara visual di browser aktual (desktop/tablet/mobile). | Tambahkan ke eksekusi Manual Visual UAT (`QA-VIS-01`). |
| `OPS-INC01-03` | Persistence | **INFO** | **DEFERRED** | `InMemoryOpsMasterDataRepository` hanya adaptor lokal non-produksi (belum terhubung ke Firestore). | Rancang adaptor Firestore `ops_*` hanya setelah izin DB & `STORAGE-RULES-01` siap. |
| `OPS-INC01-04` | Build Hygiene | **LOW** | **OPEN** | Tailwind v4 memindai kelas utilitas `OpsMasterDataPreview.tsx` sehingga CSS *boot* naik `983 B` (`65.23 kB → 66.21 kB`, total masih `442.67 kB < 500 kB`). | Pantau anggaran CSS pada `Inc. 02–11`; pisahkan stylesheet preview jika mendekati `500 kB`. |
| `OPS-INC01-05` | Test Script | **LOW** | **OPEN** | `tests/crOps001.inc01.opsMasterData.test.ts` dijalankan terpisah agar tidak mengubah `package.json` beku. | Daftarkan ke `scripts.test` saat jendela pembaruan baseline terotorisasi. |

---

## 2. Existing Open Issues & Blockers (Dipertahankan dari `CR-STAB-001`)

| ID | Severity | Status | Ringkasan |
|---|---|---|---|
| `INFRA-MALWARE-01` | **CRITICAL** | **BLOCKED** | Malware scanner produksi belum aktif (`PENDING IT/SOC`). |
| `INFRA-SANDBOX-01` | **CRITICAL** | **BLOCKED** | OS Sandbox isolasi parser belum tersedia (`productionSandboxReady: false`). |
| `STORAGE-RULES-01` | **CRITICAL** | **BLOCKED** | Draf `storage.rules` lokal belum dipublikasikan ke Cloud. |
| `AEP-ACCESS-01` | **CRITICAL** | **`BLOCKED_SOURCE_ACCESS`** | `CGK-AEP-2025-REV00`: `SOURCE_RECEIVED — PENDING_VALIDATION`, akses isi terblokir. |
| `AEP-TEMP-01` / `AEP-CLASS-01` / `AEP-SIGN-01` | **HIGH** | **OPEN** | Risiko kronologis vs `PR-DJPU 06/2026`, pemisahan `L3/L4`, & verifikasi pengesahan asli AEP CGK. |
| `REG-GAP-01..09` & **`REG-SYNC-01`** | **CRITICAL / HIGH** | **OPEN / BLOCKED** | Klausul penuh regulasi primer `NOT VERIFIED`; **`REG-SYNC-01`** menunggu CR terpisah (tidak diubah di `Inc. 01`). |
| `QA-VIS-01` | **HIGH** | **`NOT TESTED`** | Visual UAT desktop/tablet/mobile, Lighthouse, CWV, & browser load times. |
| `SEC-CSP-01` / `SEC-CSP-02` | **HIGH / MEDIUM** | **OPEN** | HTML CSP masih `Report-Only`; `80+` inline `style={{}}` di kode lama (`0` di kode baru `Inc. 01`). |
| `DEP-AUDIT-01` | **MODERATE** | **OPEN** | `minimatch@11.0.21` (`GHSA-p9q2-3w37-w9wr`, CVSS `5.9`, dev-tooling only via `eslint@10.17.0`). |
| `PERF-ENV-01` | **MEDIUM** | **OPEN** | CI/CD produksi wajib menetapkan `NODE_ENV=production`. |
| `UX-AAR-01` / `UX-AAR-02` / `UX-CLK-01` / `UX-DLG-01` / `UX-ERR-01` / `PKG-HYGIENE-01` / `TS-UNUSED-01` | **MEDIUM / LOW** | **OPEN** | Dipertahankan sesuai `CR_STAB_001_CONSOLIDATED_OPEN_ISSUES_REGISTER.md`. |

**Increment 02–11: NOT AUTHORIZED.**  
**PRODUCTION READINESS — BLOCKED.**
