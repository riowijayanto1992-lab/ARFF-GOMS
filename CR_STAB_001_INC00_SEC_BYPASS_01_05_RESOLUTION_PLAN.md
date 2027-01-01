# ARFF CORE — CR-STAB-001 SEC-BYPASS-01–05 Resolution Plan

**Basis:** Bukti statis langsung pada `server/routes/knowledgeRoutes.ts`, `server/services/knowledgeService.ts`, `server/routes/regulatoryRoutes.ts`, `server/routes/sopRoutes.ts`, dan `shared/knowledgeTypes.ts`.  
**Kategori Pekerjaan:** **100% Lokal — USD 0** (memerlukan otorisasi `CR-STAB-001` Inc. 01/02 sebelum implementasi; **saat ini belum diubah**).

---

## Ringkasan Lokasi Kode & Rencana Perbaikan

### 1. `SEC-BYPASS-01` (P0 Pre-Prod) — Non-Prod Quarantine Bypass Path
- **Lokasi Terbukti:**
  - `server/routes/knowledgeRoutes.ts:7,64-69` (`allowQuarantineBypassForVerifiedText`)
  - `server/services/knowledgeService.ts:314-323`
- **Masalah:** Pada `NODE_ENV !== 'production'`, pemanggil dengan izin proxy `documents.delete` dapat mengirim `allowQuarantineBypassForVerifiedText: true` dan melewati alur dialog `UX-01`, sehingga dokumen `QUARANTINED` berubah status publikasi menjadi `PUBLISHED`.
- **Rencana Resolusi:**
  - Tambahkan sakelar server eksplisit `ALLOW_NONPROD_QUARANTINE_BYPASS=true` yang **default `false`** (fail-closed bahkan di dev/staging).
  - Tolak request bypass dengan `403 QUARANTINE_BYPASS_DISABLED` jika sakelar tidak diaktifkan eksplisit.
  - Pada mode non-prod saat diizinkan eksplisit, **jangan** memutasi `publicationStatus` menjadi `'PUBLISHED'` untuk dokumen `QUARANTINED`; batasi ke status `'READY_FOR_VALIDATION'` atau sandbox flag terpisah.
- **Bukti Penutupan:** Uji otomatis yang membuktikan bypass ditolak (`403`) secara default di dev/test/prod dan tidak pernah menerbitkan dokumen `QUARANTINED` tanpa `scanRecord` `CLEAN`.

### 2. `SEC-BYPASS-02` (P0 Pre-Prod) — Incomplete Bypass Audit Metadata
- **Lokasi Terbukti:** Jalur audit `knowledge.publish` pada `server/services/knowledgeService.ts`.
- **Masalah:** Saat bypass non-prod terjadi, `metadata` audit tercatat kosong (`{}`).
- **Rencana Resolusi:**
  - Wajibkan pencatatan `metadata: { bypassUsed: true, bypassEnv, previousDocStatus, previousScanStatus, reasonCode, actorUid, approvalRef }` pada setiap kejadian bypass (maupun percobaan bypass yang ditolak dengan `result: 'DENIED'`).
- **Bukti Penutupan:** Uji otomatis memastikan event `SUCCESS` dan `DENIED` selalu memuat field metadata non-kosong yang lengkap.

### 3. `SEC-BYPASS-03` (P1 Latent) — False-`CLEAN` Saat `malwareScanningEnabled=true`
- **Lokasi Terbukti:**
  - `server/services/knowledgeService.ts:167` (`malwareScannerStatus: this.store.config.malwareScanningEnabled ? 'ACTIVE' : 'BLOCKED_NOT_INTEGRATED'`)
  - `server/services/knowledgeService.ts:323` (`if (!versionCleanVerified && !effectiveBypass && !this.store.config.malwareScanningEnabled)`)
  - `server/services/knowledgeService.ts:442` & `:566` (`versionCleanVerified || this.store.config.malwareScanningEnabled ? 'CLEAN' : 'SKIPPED_TEST_TEXT'`)
- **Masalah:** Flag konfigurasi `malwareScanningEnabled` dianggap setara dengan hasil pemindaian `CLEAN`, sehingga dokumen tanpa `scanRecord` terverifikasi dapat lolos Gate 1 dan dicap `'CLEAN'`.
- **Rencana Resolusi:**
  - Hapus seluruh `|| this.store.config.malwareScanningEnabled` pada keputusan status/kelolosan Gate 1 (baris `323`, `442`, `566`).
  - Gate 1 wajib **fail-closed**: hanya `versionCleanVerified === true` (berasal dari `scanRecord` sah dengan verdict `CLEAN`, signature valid, dan hash file cocok) yang boleh menghasilkan `malwareScanStatus: 'CLEAN'`.
  - Baris `167` wajib memeriksa status kesehatan/registrasi provider scanner nyata, bukan sekadar flag boolean.
- **Bukti Penutupan:** Uji otomatis dengan `malwareScanningEnabled=true` + dokumen `QUARANTINED` tanpa `scanRecord` harus **DITOLAK** dan tidak pernah berstatus `'CLEAN'`.

### 4. `SEC-BYPASS-04` (P2) — Confidentiality Fields pada `SopDocument`
- **Lokasi Terbukti:** `server/services/knowledgeService.ts:618-621` (`isRestrictedJob` hanya membaca `RegulatoryDocument`, bukan `SopDocument`); `shared/knowledgeTypes.ts:107,116`.
- **Masalah:** `SopDocument` belum memiliki `confidentialityLevel` dan `isRestricted` di backend.
- **Rencana Resolusi:**
  - Tambahkan `isRestricted?: boolean` (default backward-compatible) dan `confidentialityLevel?: ConfidentialityLevel | null` pada tipe `SopDocument`, validasi Zod `sopRoutes.ts`, service `sopService.ts`, dan pemeriksaan `isRestrictedJob` di `knowledgeService.ts`.
  - Pastikan peran non-privileged tidak dapat membaca/mencari chunk SOP berlabel `L3_RESTRICTED` / `L4`.
  - Selaraskan aturan di `firestore.rules` (tanpa publikasi sebelum uji playground).
- **Bukti Penutupan:** Uji RBAC API membuktikan dokumen/chunk SOP terbatas tersaring `403`/tidak muncul bagi viewer non-privileged.

### 5. `SEC-BYPASS-05` (P2) — Decouple Proxy Permission `documents.delete`
- **Lokasi Terbukti:**
  - `server/routes/knowledgeRoutes.ts:67`
  - `server/routes/regulatoryRoutes.ts:164,270,300`
  - `server/routes/sopRoutes.ts:110,128`
- **Masalah:** Otoritas bypass keamanan & publikasi/persetujuan regulasi/SOP menumpang izin proxy `documents.delete`.
- **Rencana Resolusi:**
  - Definisikan izin granular pada `shared/rbac.ts`: misalnya `knowledge.approve`, `knowledge.publish`, dan (bila bypass dev tetap dipertahankan) `security.quarantine_override` yang **tidak** diberikan ke peran operasional umum.
  - Pastikan migrasi backward-compatible dan perbarui matriks RBAC serta tes `shared/rbac.ts` / `authFreezeV1`.
- **Bukti Penutupan:** Uji RBAC memastikan pemegang `documents.delete` saja tidak otomatis dapat melakukan quarantine override, dan peran tanpa `knowledge.publish` ditolak `403`.

**Catatan:** Seluruh 5 item tetap berstatus **`OPEN`** sampai implementasi diotorisasi dan bukti uji terverifikasi.
