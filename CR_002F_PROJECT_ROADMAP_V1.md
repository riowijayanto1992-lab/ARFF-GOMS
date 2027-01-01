# ARFF CORE — Project Roadmap V1.0 (Post CR-002F Baseline Freeze)

- **Organisasi:** PT Angkasa Pura Indonesia — Soekarno-Hatta International Airport (`CGK / WIII`)
- **Status Saat Ini:** **`CR-002F BASELINE V1.0 — FROZEN WITH CONDITIONS`**
- **Production Readiness:** **`BLOCKED`**
- **Anggaran Tambahan:** **`USD 0`**

---

## 1. Milestone yang Telah Selesai & Dibekukan

| Milestone | Status | Baseline Tes | Catatan |
| :--- | :---: | :---: | :--- |
| AUTH-FREEZE V1.0 (Google SSO, Firestore, RBAC 10×18, Audit Trail) | FROZEN | `176/176 PASS` | Tidak boleh dimodifikasi tanpa CR baru. |
| CR-002D (Malware Scanner Contract & Foundation) | FROZEN | `206/206 PASS` | Real scanner masih `PENDING IT/SOC`. |
| CR-002E Baseline V1.0 (PDF/DOCX/PPTX Adapters, Isolation, Security Gate, Citations, Hybrid Persistence, OCR/Indexing Handover) | FROZEN | `462/462 PASS` | 30/30 checksum terverifikasi. |
| CR-002F Phase 0–3 + UX-01..UX-05 | **FROZEN WITH CONDITIONS** | **`522/522 PASS`** | 20/20 checksum identik (`CR_002F_BASELINE_FREEZE_V1_MANIFEST.json`). |

---

## 2. Tahapan Berikutnya (Seluruhnya Menunggu Keputusan Project Owner)

| Urutan | Tahap / Paket Kerja | Status | Prasyarat Gerbang (Gate) |
| :---: | :--- | :---: | :--- |
| **1** | **Pre-Phase 4 Security Hardening (`SEC-BYPASS-01/02/03`)** | Belum diotorisasi | Persetujuan Project Owner untuk patch terarah non-prod bypass, metadata audit wajib, dan perbaikan cap `CLEAN` laten saat `malwareScanningEnabled=true`. |
| **2** | **Manual Visual QA Desktop & Mobile (`QA-VIS-01`)** | `NOT TESTED` | Lingkungan QA dengan browser Chromium/Playwright untuk verifikasi piksel `UX-01..UX-05`. |
| **3** | **Deferred UX Backlog (`UX-06..UX-11`) & `SEC-BYPASS-04/05`** | `DEFERRED` | Otorisasi backlog P2–P3 dan peninjauan skema kerahasiaan `SopDocument`. |
| **4** | **IT/SOC Infrastructure Readiness (`INFRA-MALWARE-01`, `INFRA-SANDBOX-01`)** | `PENDING IT/SOC` | Konfirmasi corporate malware scanner & Production OS Sandbox + penutupan `ISS-EXT-003`. |
| **5** | **CR-002F Phase 4** | **`ON HOLD / NOT AUTHORIZED`** | Persetujuan tertulis Project Owner setelah Gate 1–2 terpenuhi. |
| **6** | **OCR Nyata, AI Generatif/Vector Indexing, `CR-AEP-001`, Publikasi Storage Rules, & Production Deployment** | **`NOT AUTHORIZED`** | Review terpisah, persetujuan keamanan, dan anggaran resmi bila diperlukan. |
