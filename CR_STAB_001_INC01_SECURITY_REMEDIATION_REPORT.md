# ARFF CORE — CR-STAB-001 Increment 01 Security Remediation Report

**Program:** ARFF CORE — Stabilization (`CR-STAB-001`, Increment 01)  
**Scope:** Remediasi `SEC-BYPASS-01` s.d. `SEC-BYPASS-05`  
**Mode:** `NON-PRODUCTION ONLY` | **Additional Budget:** `USD 0`  
**Rollback Snapshot:** `docs/archive/pre-cr-stab-001-inc01-snapshot/` (`8` berkas `.bak` + `SNAPSHOT_SHA256.txt`)  
**Production Readiness:** **`PRODUCTION READINESS — BLOCKED.`**  
**Next Increments:** **`Increment 02 dan Stage 04: NOT AUTHORIZED.`**

---

## 1. Ringkasan Hasil Verifikasi

| Pemeriksaan | Hasil | Bukti |
|---|---|---|
| **Uji Keamanan Negatif Baru (`STAB-001..007`)** | **`7/7 PASS`** | `tests/crStab001.inc01.secBypass.test.ts` (`242.00 ms`) |
| **Regresi Penuh (Sequential)** | **`797/797 PASS`** | `24 suites`, `0 fail`, `0 cancelled`, `0 skipped`, `122898.24 ms` |
| **TypeScript (`tsc --noEmit`)** | **`PASS`** | Bersih tanpa error |
| **Build (`vite build`)** | **`PASS`** | Sukses tanpa error |
| **Audit Dependensi (`bun audit --json`)** | **`0` temuan** | `{}` (`0` dependency baru, `bun.lock` utuh) |
| **Frozen `CR_002F` Manifest** | **`16/20 MATCH`** | `4` deviasi terkendali terdokumentasi di `CR_STAB_001_INC01_DEVIATION_MANIFEST.json` |
| **Frozen `CR_AEP_001` Manifest** | **`12/12` prior, `8/8` core MATCH** | Tidak diubah / tidak ditimpa |

---

## 2. Rincian Remediasi `SEC-BYPASS-01..05`

| ID | Status Pasca-Inc. 01 | Perubahan yang Diterapkan | Bukti Uji |
|---|---|---|---|
| **`SEC-BYPASS-01`** | **`CLOSED (VERIFIED)`** | Modul kebijakan khusus `server/security/quarantinePolicy.ts`: override karantina non-prod **dinonaktifkan secara default** (`ALLOW_NONPROD_QUARANTINE_BYPASS === 'true'` wajib eksplisit + `NODE_ENV !== 'production'`). Bahkan saat diaktifkan eksplisit, dokumen `QUARANTINED` **tidak pernah** diterbitkan ke Knowledge Base aktif (`canPublishToKb` wajib `versionCleanVerified === true`, `publishedToKb = false`, `publicationStatus !== 'PUBLISHED'`). | `STAB-001`, `STAB-002`, `STAB-007` (`PASS`) |
| **`SEC-BYPASS-02`** | **`CLOSED (VERIFIED)`** | Seluruh event audit `document.quarantine_blocked` (`DENIED`) dan `knowledge.process`/`knowledge.publish` (`SUCCESS`) wajib mencatat metadata terstruktur `quarantineOverrideRequested`, `quarantineOverrideUsed`, `quarantineOverrideEnv`, `quarantineOverrideBasis`, `quarantineOverrideReason`, `fileSecurityStatus`, dan `securityNote` (penamaan `quarantineOverride*` menghindari redaksi otomatis sanitizer `/pass/i` sehingga jejak forensik utuh). | `STAB-003` (`PASS`) |
| **`SEC-BYPASS-03`** | **`CLOSED (VERIFIED)`** | Menghapus seluruh shortcut `|| this.store.config.malwareScanningEnabled` pada `server/services/knowledgeService.ts` (Gate 1, status `OCR_REQUIRED`, dan job final). `malwareScannerStatus` dashboard selalu jujur melaporkan `'BLOCKED_NOT_INTEGRATED'` selama scanner korporat nyata belum terintegrasi. | `STAB-004` (`PASS`) |
| **`SEC-BYPASS-04`** | **`CLOSED (VERIFIED)`** | Menambahkan `isRestricted?: boolean` dan `confidentialityLevel?: ConfidentialityLevel | null` pada `SopDocument` (`shared/knowledgeTypes.ts`), validasi Zod `L1_PUBLIC..L4_CONFIDENTIAL` (`server/routes/sopRoutes.ts`), filtering fail-closed di `SopService` (`list`, `getById`, `create`), penegakan izin proses di `knowledgeService.processDocument`, dukungan SOP di `isRestrictedJob`, dan penerusan field ke `isChunkEligible`. | `STAB-005` (`PASS`) |
| **`SEC-BYPASS-05`** | **`CLOSED FOR QUARANTINE OVERRIDE (PARTIAL)`** | Jalur quarantine override **100% dilepas** dari izin proxy `documents.delete` (`server/routes/knowledgeRoutes.ts` & `quarantinePolicy.ts` hanya menerima peran khusus `system_administrator` tanpa menyentuh `shared/rbac.ts` beku agar kontrak `ALL_PERMISSIONS.length === 18` terjaga). *Catatan residu:* endpoint approve/publish pada `regulatoryRoutes.ts` & `sopRoutes.ts` masih memakai `documents.delete` sampai formalisasi RBAC lanjutan. | `STAB-006` (`PASS`) |

---

## 3. Blocker yang Tetap Dipertahankan

- Corporate malware scanner (`INFRA-MALWARE-01`) — `PENDING IT/SOC`
- OS sandbox isolasi parser (`INFRA-SANDBOX-01`, `productionSandboxReady = false`) — `PENDING IT/SOC`
- Publikasi & uji playground `storage.rules` (`STG-RULES-01`) — `BLOCKED`
- Pemrosesan dokumen korporat aktual (`GOV-DOCPROC-01`) — `BLOCKED`; `.pptx` — `DISABLED`
- Visual UAT (`QA-VIS-01`) — `NOT TESTED — NO LIVE BROWSER TOOL`
- Sumber internal AEP & SOP CGK (`REG-CGK-01`) — `PENDING_INTERNAL_CGK_SOURCE`
- Verifikasi teks klausul rinci (`REG-CLAUSE-01`) — `PENDING_VERIFICATION`
- `SEC-CSP-01`, `ISS-EXT-003`, `UX-06..11` — tetap terbuka sesuai register.

**`PRODUCTION READINESS — BLOCKED.`**  
**`STOP — WAIT FOR PROJECT OWNER APPROVAL.`**
