# ARFF CORE — CSA-001 Security Remediation Roadmap

**Audit Date:** `2026-12-29` | **Target:** Menutup seluruh blocker keamanan sebelum otorisasi produksi apa pun.  
**Catatan:** Roadmap ini adalah **rencana rekomendasi read-only**; belum ada modifikasi kode atau konfigurasi yang dilakukan pada `CSA-001`.

---

## Fase R1 — Pre-Production Security Patch (P0/P1 Kode — Estimasi Usaha Rendah–Sedang)
1. **`SEC-BYPASS-01`:** Hapus atau kunci total jalur `allowQuarantineBypassForVerifiedText=true` melalui feature flag server eksplisit yang terpisah dan nonaktif secara default.
2. **`SEC-BYPASS-02`:** Catat metadata terstruktur (`bypassReason`, `bypassActorUid`, `bypassMode`, `previousStatus`) pada setiap event `knowledge.publish` khusus non-prod.
3. **`SEC-BYPASS-03`:** Perbaiki `server/services/knowledgeService.ts:566` agar `malwareScanStatus` **hanya** menjadi `'CLEAN'` bila `versionCleanVerified === true` dengan `scanRecord` terverifikasi (bukan berdasarkan flag config `malwareScanningEnabled`).
4. **`SEC-CSP-01`:** Tambahkan header `Content-Security-Policy` ketat bertahap (`Report-Only` → `Enforce`) di `server/middleware/requestContext.ts`.
5. **`ISS-EXT-003`:** Lakukan rekonsiliasi formal dan tutup secara terdokumentasi bila tidak ada temuan tersisa (`bun audit --json` = `{}`).

## Fase R2 — Least-Privilege RBAC & Defense-in-Depth (P2)
1. **`SEC-BYPASS-04`:** Tambahkan atribut `confidentialityLevel` / `isRestricted` pada skema backend `SopDocument` beserta filter API & Firestore rules.
2. **`SEC-BYPASS-05`:** Ganti izin proxy `documents.delete` dengan izin khusus `documents.security_override` (atau hapus override bila `SEC-BYPASS-01` ditutup penuh).
3. **`STG-RULES-01`:** Uji `storage.rules` (termasuk `firestore.get()` lintas-layanan ke named DB ID `ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3`) di Firebase Rules Playground sebelum publikasi manual.

## Fase R3 — Corporate Infrastructure & IT/SOC Gates (P0 Produksi)
1. **`INFRA-MALWARE-01`:** Integrasikan corporate malware scanner (API/sidecar/queue) dengan verifikasi signature freshness & fail-closed timeout.
2. **`INFRA-SANDBOX-01`:** Terapkan OS/container sandbox (seccomp/unprivileged/read-only FS/no network egress) untuk worker ekstraksi PDF/DOCX (`productionSandboxReady = true`).
3. **`GOV-DOCPROC-01`:** Tetap blokir `.pptx` sampai pengujian parser & sandbox lulus uji penetrasi independen.
4. **Independent Security Assessment:** Penetration testing & verifikasi ulang independen atas seluruh item Fase R1–R3.

---

## Gate Keluar (Exit Criteria)
- Seluruh `SEC-BYPASS-01..05`, `ISS-EXT-003`, `INFRA-MALWARE-01`, `INFRA-SANDBOX-01`, `STG-RULES-01` berstatus **`CLOSED (VERIFIED)`**.
- Regresi penuh (`≥790` uji + uji keamanan baru) **`100% PASS`**.
- Audit dependensi tetap **`0` temuan**.
- Persetujuan tertulis **IT/SOC** dan **Project Owner**.
