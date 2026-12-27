# ARFF CORE — Development Handover (`AUTH-FREEZE V1.0`)

**Dari:** Tahap **`AUTH-FREEZE V1.0`** (Authentication & Persistence Final Acceptance)  
**Status Autentikasi & Persistensi:** **`FROZEN — NON-PRODUCTION`**  
**Verifikasi Terakhir:** **`176/176 PASS`** (`25.53s`), `tsc --noEmit` **`0 error`**, `vite build` **`PASS`**

---

## 1. Fondasi yang Sudah Stabil & Tidak Perlu Dibangun Ulang
- **Autentikasi & Otorisasi:** Google SSO, `arff_session` (HMAC-SHA256, `HttpOnly`, `Secure`, `SameSite=None`, `Partitioned`), CSRF, RBAC `10 peran × 18 izin`, allowlist, isolasi bandara `CGK`.
- **Persistensi:** Named Cloud Firestore (`ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3`) pada `gen-lang-client-0975147263` (`PERSISTENT_FIRESTORE`).
- **Sentinel & Registry:** `system_bootstrap/CGK` (`locked: true`), `users` (`1`), `admins` (`1`), `audit_logs` (`53`) konsisten dan atomik.
- **Tata Kelola Dokumen yang Sudah Ada di Repositori (`CR-002C`):** Berdasarkan `CR_002C_ACCEPTANCE_REPORT.md` (baseline sebelumnya `124/124 PASS`), modul siklus hidup dokumen 5 dimensi, karantina *fail-closed* (Stage 1 & Stage 2), kontrak `MalwareScannerProvider` (default `UNAVAILABLE`), guard lingkungan, gerbang kelayakan pengetahuan, enforcement `L1`–`L4`, dan draf lokal `storage.rules` **sudah terimplementasi**. Jangan membangun ulang modul yang sudah ada.

## 2. Pekerjaan Berikutnya (Menunggu Otorisasi Tertulis Project Owner)
1. **`CR-002D` — Integrasi Malware Scanner Nyata:** Status **`PENDING AUTHORIZATION`** (tinjau `CR_002D_PROVIDER_DECISION_BRIEF.md`).
2. **Aktivasi & Verifikasi Manual `storage.rules` + Region Bucket (`asia-southeast2`):** Draf lokal sudah diperketat namun **belum dipublikasikan**.
3. **Verifikasi Visual Manual (`320px–1920px`) & Aksesibilitas:** Status **`NOT TESTED`**.
4. **Pengisian Korpus Resmi CGK & Integrasi OCR / AI Provider:** Menunggu persetujuan kebijakan, biaya, dan data resmi (lihat `ARFF_CORE_KNOWN_ISSUES_REGISTER.md`).
5. **Persiapan Produksi:** Lihat `AUTH_FREEZE_V1_PRODUCTION_BLOCKERS.md` (`Production Deployment: NOT AUTHORIZED`).

## 3. Batasan Pengembangan Lanjutan
- Jangan mengubah komponen yang dibekukan pada `ARFF_CORE_AUTHENTICATION_BASELINE_FREEZE.md` tanpa Change Request tertulis.
- Jangan memulai `CR-002D`, OCR, AI Provider, perubahan Security Rules, atau deployment produksi secara otomatis.
- Pastikan seluruh pengembangan baru tetap lulus `tsc --noEmit`, `vite build`, dan suite `npm test` (`176+` test cases).
