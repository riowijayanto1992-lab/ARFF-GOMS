# ARFF CORE — CR-002F PHASE 2 CHANGE LOG & ROLLBACK

**Environment:** `NON-PRODUCTION SYNTHETIC ONLY`  
**Additional Budget:** `USD 0`  
**New npm Dependencies:** `0` (`deps: 19`, `devDeps: 9`)

---

## 1. Summary of Changes

| Action | Path | Purpose | SHA-256 |
|---|---|---|---|
| Added | `server/services/documentIntelligenceIntegration.ts` | Coordinator dan 3 adapter sintetis terisolasi (`DocumentManagementIntelligenceAdapter`, `RegulatoryLibraryIntelligenceAdapter`, `SopKnowledgeIntelligenceAdapter`) | `3d0bbdfb999251dda845f34af323cc4c6467c8e2816f089e74302a520faa6c4c` |
| Added | `tests/cr002f.phase2.integration.test.ts` | 20 pengujian integrasi sintetis (`DI-P2-001`–`DI-P2-020`) | `3550a81f1da71d349b9295c8356941cf86d5247493bd87a8a552702042d341fd` |
| Modified | `package.json` | Menambahkan `tests/cr002f.phase2.integration.test.ts` pada script `"test"` saja (tanpa mengubah dependencies) | `623dc5af293223cc9a42b10656e5a4d816657d273c0478a5fdcefaf54df75285` |
| Added | `docs/archive/pre-cr-002f-phase2-snapshot/package.json.bak` | Rollback backup `package.json` pra-Phase 2 | `36e2994ca6bd6c03de6ebf66abf1215f667fb67c890b249bde9feac2e47ef021` |
| Added | `docs/archive/pre-cr-002f-phase2-snapshot/bun.lock.bak` | Rollback backup `bun.lock` pra-Phase 2 | `569707cb46ef15676a24ed38990ab8993e2e0fa9fa53830a07da726d923e0290` |
| Added | `docs/archive/pre-cr-002f-phase2-snapshot/MANIFEST.json` | Manifest SHA-256 snapshot dan verifikasi baseline | — |
| Added | `CR_002F_PHASE2_REPORT.md` | Laporan hasil Phase 2 | — |
| Added | `CR_002F_PHASE2_CHANGE_LOG.md` | Log perubahan dan prosedur rollback | — |
| Added | `CR_002F_PHASE3_READINESS.md` | Penilaian kesiapan dan prasyarat menuju Phase 3 | — |

---

## 2. Files Explicitly NOT Modified

Seluruh file berikut diverifikasi **identik** melalui SHA-256:

- `bun.lock` (`569707cb46ef15676a24ed38990ab8993e2e0fa9fa53830a07da726d923e0290`)
- `shared/knowledgeTypes.ts` (`94ee3968b35677b8ac7f38141d2bca61a2dccf2d3e01b7833b7ec5ab5a960154`)
- `shared/storagePolicy.ts` (`93f1875036bd210777777f79b8d54426c3047467edaf52ecbdebb5343d5572a6`)
- `shared/extractionContract.ts` (`6fbfc384087ea4516d0982f9c7bfe6e518df4c30bc3bd8965d2756d5b12f220f`)
- `shared/rbac.ts` (`217bec49974f713b42149b475c503dbfe36d9a4b5033013ca229c40efed9827d`)
- `server/services/knowledgeService.ts` (`213cad120f0b53e644667094b34f90b2c628eb211f3464e9c5d241feabc15132`)
- `server/services/factualQualityEvaluator.ts` (`6bc855cce95923b0bb629c97e6425132d13427672983c7ea942f452b32991ce3`)
- `tests/crAuth002b.persistence.test.ts` (`01e86a0618be5ae561073e20a4a210b97179881b3d6c71dadec5eff55ecfe9e0`)
- `tests/cr002e.persistenceOcr.test.ts` (`9ed94f3d1a4c4182ab247b5894df782b3fa80bfdfc10c138099f38252be37138`)
- `tests/cr002f.phase1.e2e.test.ts` (`5db945e4f1fc264de73f8bf77c9c2b5c315ec95f39081975c58d612fe0be53a3`)
- UI/UX components, `documentService.ts`, `regulatoryService.ts`, `sopService.ts`, `firestore.rules`, dan konfigurasi cloud/IAM.

---

## 3. Rollback Procedure

Jika Project Owner membatalkan CR-002F Phase 2 dan ingin kembali tepat ke baseline akhir CR-002F Phase 1 (`472/472 PASS`):

1. Pulihkan `package.json`:
   ```bash
   cp docs/archive/pre-cr-002f-phase2-snapshot/package.json.bak package.json
   ```
2. Hapus dua berkas baru Phase 2:
   ```bash
   rm -f server/services/documentIntelligenceIntegration.ts tests/cr002f.phase2.integration.test.ts
   ```
3. Verifikasi SHA-256 `package.json` kembali ke `36e2994ca6bd6c03de6ebf66abf1215f667fb67c890b249bde9feac2e47ef021` dan `bun.lock` tetap `569707cb46ef15676a24ed38990ab8993e2e0fa9fa53830a07da726d923e0290`.
4. Jalankan verifikasi ulang:
   ```bash
   NODE_ENV=test npm test -- --test-concurrency=1
   npx tsc --noEmit && npm run build
   ```
   Hasil yang diharapkan pasca-rollback: **`472/472 PASS`** (`21` files).

---

## 4. Verification Snapshot

- `tests/cr002f.phase2.integration.test.ts`: `20/20 PASS`
- Full sequential regression (`22` files): `492/492 PASS`, `8 suites`, `0 fail`, `0 cancelled`, `0 skipped`, `0 todo`, `94897.79 ms`
- `tsc --noEmit`: `PASS`
- `vite build`: `PASS`
- `bun audit --json`: `{}`

---

**STOP — WAIT FOR PROJECT OWNER DECISION.**
