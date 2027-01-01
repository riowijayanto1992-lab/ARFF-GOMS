# ARFF CORE — CR-AEP-001 Increment 03B
## Environment Probe Remediation Report

- **Program:** `CR-AEP-001` — AI Emergency Exercise Planning, Simulation & Evaluation System
- **Organisasi / Lokasi:** PT Angkasa Pura Indonesia — Soekarno-Hatta International Airport (`CGK / WIII`)
- **Keputusan Project Owner:** Inc. 03A (`ACCEPTED`) · Inc. 03B (`APPROVED — CONTROLLED PATCH ONLY`) · Inc. 04 (`ON HOLD`)
- **Mode:** Non-Production Synthetic Only · **Additional Budget:** **`USD 0`**
- **Tanggal:** `2026-12-28`
- **Production Readiness:** **`BLOCKED`**

---

## 1. Ringkasan Perubahan Terkendali

1. **Probe diperbaiki secara *fail-closed* (`server/services/parserIsolationService.ts`):**
   - Menambahkan `assessCgroupCapabilities()` murni dan *read-only* yang membedakan secara terpisah:
     - **Presence:** `mountPresent`, `layout` (`NONE | V1 | V2 | HYBRID | UNKNOWN`)
     - **Controller availability:** `controllerAvailable`, `controlFile`
     - **Permission:** `ABSENT | READ_ONLY | WRITABLE | UNKNOWN`
     - **Delegation:** `ABSENT | NOT_DELEGATED | DELEGATED | UNKNOWN`
     - **Enforcement capability:** `UNSUPPORTED | BLOCKED | UNVERIFIED | VERIFIED`, `enforcementVerified`, `capabilityStatus`
   - **Fail-closed:** apabila tidak ada mount, controller tidak tersedia, permission *read-only*, belum didelegasikan, terjadi error/layout *unknown*, atau delegasi belum terverifikasi (`verifiedEnforcement` tidak disetel oleh verifier berwenang), `capabilityStatus` mengembalikan **`'UNSUPPORTED'`** dan `failClosed === true`. Flag `verifiedEnforcement` **diabaikan** jika kondisi aktual *absent*, *read-only*, atau *unknown*.
   - Menolak path traversal (`..` / `.`) saat membaca `/proc/self/cgroup`.
   - `probeRuntimeIsolationCapabilities()` tetap mengembalikan tipe `ParserIsolationCapabilities` yang kompatibel penuh dan **`productionSandboxReady: false` tanpa syarat**.
2. **Pengujian beku `ISO-026` / `ISO-027` tidak diubah:** `tests/cr002e.parserIsolation.test.ts` identik bit-per-bit dengan snapshot (`6ebf816bf731409acaf82b3fc675a03dc3894d8086412165b20c7ced211906c3`).
3. **Compatibility tests pendamping (`tests/crAep001.inc03b.envProbeCompatibility.test.ts`):** `ENV-001` s/d `ENV-012` mencakup skenario `absent` (`ENOENT` & direktori kosong), `read-only` (hybrid v1+v2 `Linux 6.18.62`, v2 read-only, v2 dir writable tanpa `subtree_control`), `delegated` (v2/v1 *unverified fail-closed* & *verified*), *attestation-spoof guard*, `unknown` (`EACCES`, layout tidak dikenal, `EIO`), *traversal guard*, dan *live host check*.
4. **Controlled deviation `package.json`:** hanya menambahkan `tests/crAep001.inc03b.envProbeCompatibility.test.ts` pada baris `scripts.test` (line 13). `dependencies` (`19`), `devDependencies` (`9`), dan `bun.lock` **tidak berubah**.

---

## 2. Hasil Verifikasi Aktual

- **Full Regression (`NODE_ENV=test npm test -- --test-concurrency=1`):** **`596 / 596 PASS`** (`14` suites, **`0 fail`**, `0 cancelled`, `0 skipped`, `0 todo`, `83589.53 ms`) — terdiri dari **`584 / 584`** existing tests (termasuk **`ISO-026` & `ISO-027` PASS** tanpa modifikasi) dan **`12 / 12`** compatibility tests baru (`ENV-001..ENV-012`).
- **TypeScript Check (`tsc --noEmit`):** **`PASS`**.
- **Production Build (`vite build`):** **`PASS`**.
- **Dependency Audit (`bun audit --json`):** **`{}`** (`0` kerentanan, **`0` dependency baru**).
- **Output Live Host Probe (`Linux 6.18.62`):**
  - `layout`: `HYBRID`, `mountPresent`: `true`, `failClosed`: `true`
  - `cpu`: `controllerAvailable=true`, `permission=READ_ONLY`, `delegation=NOT_DELEGATED`, `enforcement=BLOCKED`, `enforcementVerified=false`, `capabilityStatus=UNSUPPORTED` (`/sys/fs/cgroup/cpu,cpuacct/cpu.cfs_quota_us`)
  - `memory`: `controllerAvailable=true`, `permission=READ_ONLY`, `delegation=NOT_DELEGATED`, `enforcement=BLOCKED`, `enforcementVerified=false`, `capabilityStatus=UNSUPPORTED` (`/sys/fs/cgroup/memory/memory.limit_in_bytes`)
  - `osCgroupCpuQuota`: **`UNSUPPORTED`**, `osCgroupMemoryLimit`: **`UNSUPPORTED`**, `productionSandboxReady`: **`false`**

---

## 3. Checksum & Integritas Baseline (Manifest Terpisah)

Manifest deviasi terkendali disimpan terpisah pada **`CR_AEP_001_INC03B_DEVIATION_MANIFEST.json`**; `CR_002F_BASELINE_FREEZE_V1_MANIFEST.json` (`9cadcbeb...`) **tidak ditimpa** (`19/20 MATCH`, hanya `package.json` baris `scripts.test`).

| Berkas | SHA-256 Sebelum | SHA-256 Sesudah | Status |
| :--- | :--- | :--- | :--- |
| `server/services/parserIsolationService.ts` | `cf419b5e03b6191f26f9ede4e070bfaa646ff65b8922b02c300e28546a1585cf` | `1bfe142f1bb4b8d16f021e29bd7882c06d7e49bab87dc85d3ceb349e7497f460` | Controlled patch |
| `tests/crAep001.inc03b.envProbeCompatibility.test.ts` | *(baru)* | `9af7e5d2d89b17d69a35d5f4cf1cebdfd3d89fb4b236191aae6c33acdc698f99` | New companion test |
| `package.json` | `83b02af56f4ca04a1594446c1c41202668ed27a6fed7ca85124adbf676c4a72c` | `d404cc0bc785a58f4337943fe374764e4809cb1b1c27feb59245b12e7d6fe1ba` | `scripts.test` line 13 only |
| `tests/cr002e.parserIsolation.test.ts` | `6ebf816bf731409acaf82b3fc675a03dc3894d8086412165b20c7ced211906c3` | `6ebf816bf731409acaf82b3fc675a03dc3894d8086412165b20c7ced211906c3` | **IDENTIK (Frozen)** |
| `server/services/parserIsolationContracts.ts` | `bc3020c0e664425553f0823bedd938f172336ba41a8e8035ee5a4cd1c310167c` | `bc3020c0e664425553f0823bedd938f172336ba41a8e8035ee5a4cd1c310167c` | **IDENTIK** |
| `bun.lock` | `569707cb46ef15676a24ed38990ab8993e2e0fa9fa53830a07da726d923e0290` | `569707cb46ef15676a24ed38990ab8993e2e0fa9fa53830a07da726d923e0290` | **IDENTIK** |

Seluruh artefak `CR-AEP-001` Increment 01–03 (`shared/aepMasterData.ts`, `shared/aepScenarioBuilder.ts`, `server/services/aep/aepScenarioBuilderService.ts`, `shared/aepScenarioGenerator.ts`, `server/services/aep/aepScenarioGeneratorService.ts`, `server/routes/aepScenarioGeneratorRoutes.ts`, `tests/crAep001.inc03.scenarioGenerator.test.ts`) tetap **100% identik**.

---

## 4. Rollback Snapshot

- **Lokasi:** `docs/archive/pre-cr-aep-001-inc3b-snapshot/`
- **Checksum:** `docs/archive/pre-cr-aep-001-inc3b-snapshot/SNAPSHOT_SHA256.txt`
- **Cadangan:** `parserIsolationService.ts.bak`, `parserIsolationContracts.ts.bak`, `cr002e.parserIsolation.test.ts.bak`, `package.json.bak`, `bun.lock.bak`.
- **Prosedur rollback:** pulihkan `parserIsolationService.ts.bak` ke `server/services/parserIsolationService.ts`, `package.json.bak` ke `package.json`, dan hapus `tests/crAep001.inc03b.envProbeCompatibility.test.ts` jika diperlukan.

---

## 5. Remaining Blockers & Open Issues

- **SEC-BYPASS-01 / 02 / 03:** `OPEN`
- **SEC-BYPASS-04 / 05:** `OPEN` (`P2`)
- **ISS-EXT-003:** `OPEN`
- **Corporate Malware Scanner & Production OS Sandbox:** `PENDING IT/SOC` (`productionSandboxReady` tetap `false`)
- **Visual Desktop/Mobile Verification:** `NOT TESTED`
- **Actual Document Processing:** `BLOCKED` · **PPTX Upload:** `DISABLED`
- **UX-06 s/d UX-11:** `DEFERRED`
- **Increment 04, Live AI API, OCR, Vector Indexing, Active DB Mutation, Storage Rules Publication, Cloud/Billing, Deployment:** **`ON HOLD / NOT AUTHORIZED`**

---

**PRODUCTION READINESS — BLOCKED.**

**STOP — WAIT FOR PROJECT OWNER APPROVAL.**
