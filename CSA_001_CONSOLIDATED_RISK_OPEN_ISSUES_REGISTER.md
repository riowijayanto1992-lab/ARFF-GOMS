# ARFF CORE — CSA-001 Consolidated Risk & Open Issues Register

**Audit Date:** `2026-12-29` | **Mode:** `READ-ONLY AUDIT` | **Production Readiness:** **`BLOCKED`**

| Risk / Issue ID | Prioritas | Status | Domain | Deskripsi Berbasis Bukti | Dampak |
|---|---|---|---|---|---|
| `SEC-BYPASS-01` | **P0** | `OPEN (CONDITION)` | Security | API `allowQuarantineBypassForVerifiedText=true` pada non-prod melewati dialog `UX-01` dan menerbitkan dokumen `QUARANTINED`. | Tinggi (risiko bypass alur keamanan jika terekspos). |
| `SEC-BYPASS-02` | **P0** | `OPEN (CONDITION)` | Audit | Event `knowledge.publish` saat bypass non-prod tidak mencatat metadata bypass (`metadata: {}`). | Tinggi (celah jejak forensik). |
| `INFRA-MALWARE-01` | **P0** | `PENDING IT/SOC` | Infra/Security | Corporate malware scanner nyata belum terhubung. | Kritis (memblokir upload/pemrosesan file produksi). |
| `INFRA-SANDBOX-01` | **P0** | `PENDING IT/SOC` | Infra/Security | OS sandbox isolasi parser belum tersedia (`productionSandboxReady = false`). | Kritis (risiko exploit parser dokumen). |
| `GOV-DOCPROC-01` | **P0** | `BLOCKED` | Governance | Pemrosesan dokumen aktual tetap diblokir; `.pptx` tetap `DISABLED`. | Kritis (gate go-live dokumen). |
| `STG-RULES-01` | **P0** | `BLOCKED` | Persistence | `storage.rules` belum dipublikasikan; `firestore.get()` lintas-layanan pada named DB ID belum diverifikasi di Rules Playground. | Kritis (kontrol akses file produksi belum aktif). |
| `SEC-BYPASS-03` | **P1** | `OPEN (CONDITION)` | Security | `server/services/knowledgeService.ts:566` menandai `malwareScanStatus: 'CLEAN'` jika `malwareScanningEnabled` aktif tanpa mengecek `scanRecord` nyata. | Tinggi (false-CLEAN saat scanner diaktifkan). |
| `ISS-EXT-003` | **P1** | `OPEN` | Security/Ext | Isu terbuka baseline `CR-002E` (meski `bun audit --json` = `{}`). | Sedang–Tinggi (perlu rekonsiliasi formal). |
| `REG-CGK-01` | **P1** | `PENDING_INTERNAL_CGK_SOURCE` | Compliance | Dokumen AEP & SOP internal CGK belum tersedia sebagai sumber primer. | Tinggi (tidak boleh mengklaim kepatuhan CGK aktual). |
| `REG-CLAUSE-01` | **P1** | `PENDING_VERIFICATION` | Compliance | Verifikasi teks klausul rinci `UU 1/2009`, `PM 95/2021`, dan `KP 172/2017` belum tuntas. | Sedang–Tinggi (risiko sitasi tidak presisi). |
| `AEP-PERSIST-01` | **P1** | `BLOCKED (NON-PROD)` | Persistence | Modul `CR-AEP-001` Inc. 01–12 masih in-memory sintetis tanpa skema Firestore/rules produksi. | Tinggi (data hilang saat restart, non-prod only). |
| `SEC-CSP-01` | **P2** | `OPEN (NEW)` | Security | Tidak ditemukan header `Content-Security-Policy` global pada `server/middleware/requestContext.ts`. | Sedang (penguatan pertahanan XSS berlapis). |
| `SEC-BYPASS-04` | **P2** | `OPEN` | Data/RBAC | Skema `SopDocument` belum memiliki `confidentialityLevel`/`isRestricted` (UI fail-closed). | Sedang (defense-in-depth backend). |
| `SEC-BYPASS-05` | **P2** | `OPEN` | RBAC | Otoritas bypass non-prod memakai izin proxy `documents.delete`. | Sedang (prinsip least privilege). |
| `QA-VIS-01` | **P2** | `NOT TESTED` | UI/UX | Verifikasi visual desktop/mobile, pure SVG charts, cetak `A4` AAR, dan Hero Banner WIB (`#00C8C8`) belum diuji di browser nyata. | Sedang (wajib sebelum sign-off visual). |
| `PERF-BUNDLE-01` | **P2** | `OPEN (NEW)` | Performance | Bundle utama `dist/assets/index-CiT5nYuB.js` = `1,559.26 kB` (`gzip 413.38 kB`), melampaui peringatan 500 kB Vite. | Sedang (kecepatan muat awal pada jaringan bandara/mobile). |
| `BUILD-PREVIEW-01` | **P2** | `OPEN (NEW)` | Architecture | `vite.config.ts` hanya mem-bundle `index.html`; `11` berkas `aep-*-preview.html` tidak menjadi output `dist/`. | Sedang (hanya relevan jika pratinjau ingin disajikan secara statis). |
| `OPS-START-01` | **P2** | `NOT VERIFIED` | Deployment | `package.json` `"start": "node server.ts"` belum diverifikasi pada container runtime produksi target. | Sedang (risiko kegagalan start container prod). |
| `PKG-HYGIENE-01` | **P3** | `OPEN (NEW)` | Dependencies | `vite`, `eslint`, `@types/multer`, `@tailwindcss/vite`, `@vitejs/plugin-react`, `@firebase/eslint-plugin-security-rules`, dan `@google/genai` berada di `dependencies`. | Rendah (ukuran instalasi produksi lebih besar dari perlu). |
| `UX-06..11` | **P2–P3** | `DEFERRED` | UI/UX | Responsivitas modal, ARIA/Escape, skeleton tab, URL sync routing, modularisasi halaman monolitik (`KnowledgePlatformPage.tsx` `2,143` baris). | Rendah–Sedang (maintainability & aksesibilitas). |
| `DOC-COMMENT-01` | **P3** | `OPEN (NEW)` | Tech Debt | Komentar usang di `server/services/factualQualityEvaluator.ts:8` masih menyebut `ISS-EXT-002` terbuka. | Rendah (kerapian dokumentasi kode). |
