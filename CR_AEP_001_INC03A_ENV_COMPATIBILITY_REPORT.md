# ARFF CORE — CR-AEP-001 Increment 03A
## Environment Compatibility Verification Report (Read-Only)

- **Program:** `CR-AEP-001` — AI Emergency Exercise Planning, Simulation & Evaluation System
- **Organisasi / Lokasi:** PT Angkasa Pura Indonesia — Soekarno-Hatta International Airport (`CGK / WIII`)
- **Stage / Mode:** Stage 2 — **NON-PRODUCTION SYNTHETIC ONLY**
- **Status Keputusan:** Increment 03 (`CONDITIONAL ACCEPTANCE`) · Increment 03A (`APPROVED — READ-ONLY VERIFICATION`) · Increment 04 (`ON HOLD`)
- **Anggaran Tambahan:** **`USD 0`**
- **Tanggal Verifikasi:** `2026-12-28`
- **Mutasi Kode / Test / Dependency / DB / Cloud / Billing / Deploy:** **TIDAK ADA (`0` mutasi — murni read-only)**
- **Production Readiness:** **`BLOCKED`**

---

## 1. Ringkasan Eksekutif

Verifikasi *read-only* terhadap kegagalan `ISO-026` dan `ISO-027` pada berkas pengujian beku `tests/cr002e.parserIsolation.test.ts` (yang muncul saat regresi penuh Increment 03: **`582 / 584 PASS, 2 FAIL`**) membuktikan bahwa:

1. **Bukan Regresi Fungsional:** Seluruh modul `CR-AEP-001` Increment 01–03 terisolasi/aditif dan tidak mengubah `server/services/parserIsolationService.ts`, `tests/cr002e.parserIsolation.test.ts`, maupun `19 / 20` berkas `CR-002F Baseline V1.0`.
2. **Akar Masalah (False Positive Probe):** `probeRuntimeIsolationCapabilities()` hanya memeriksa apakah direktori `/sys/fs/cgroup` tidak kosong (`fs.readdirSync('/sys/fs/cgroup').length > 0`), **bukan** apakah proses aplikasi (`uid=1000(appuser)`) memiliki izin tulis atau delegasi untuk membuat child cgroup dan menegakkan batas CPU/memori *per-parser*.
3. **Pemicu Lingkungan (Kernel Shift):** Lingkungan host container berpindah dari `Linux 4.19.0-gvisor` (dengan `/sys/fs/cgroup` kosong) ke **`Linux 6.18.62`** (dengan mount cgroup v1 dan cgroup v2 `unified` yang terisi).
4. **Cgroup Tidak Dapat Digunakan untuk Isolasi Per-Parser:** Seluruh direktori controller cgroup v1/v2 dan file batas (`cpu.cfs_quota_us`, `memory.limit_in_bytes`, `cgroup.subtree_control`) dimiliki `root:root` dan bersifat **`READONLY` (`W_OK=false`)** terhadap `uid=1000(appuser)`. Nilai yang terbaca adalah batas statis level-container dari host runtime, **bukan** *delegated OS cgroup enforcement* per proses parser.
5. **Production OS Sandbox Tetap NOT READY:** Tidak ada binary sandbox khusus (`bwrap`, `bubblewrap`, `firejail`, `nsjail`, `docker`, `podman` seluruhnya `MISSING`), `networkNamespaceRoot` = **`BLOCKED`**, `mountNamespace` = **`BLOCKED`**, dan `productionSandboxReady` = **`false`**.

---

## 2. Akar Kegagalan `ISO-026` dan `ISO-027`

### 2.1 Logika Probe (`server/services/parserIsolationService.ts:68-75, 100-101`)

```ts
const hasCgroups = (() => {
  try {
    const entries = fs.readdirSync('/sys/fs/cgroup');
    return entries.length > 0 ? 'SUPPORTED' : 'UNSUPPORTED';
  } catch {
    return 'UNSUPPORTED';
  }
})();
...
osCgroupCpuQuota: hasCgroups,
osCgroupMemoryLimit: hasCgroups,
```

### 2.2 Asersi Pengujian Beku (`tests/cr002e.parserIsolation.test.ts:430-442`)

- **`ISO-026` (line 432):** mengharapkan `caps.osCgroupMemoryLimit === 'UNSUPPORTED'`, menerima **`'SUPPORTED'`** (`AssertionError: ERR_ASSERTION`). Tetap memverifikasi `maxOldSpaceSizeMb === 512` dan `productionSandboxReady === false`.
- **`ISO-027` (line 439):** mengharapkan `caps.osCgroupCpuQuota === 'UNSUPPORTED'`, menerima **`'SUPPORTED'`** (`AssertionError: ERR_ASSERTION`). Tetap memverifikasi `prlimitBinary === 'SUPPORTED'` dan `productionSandboxReady === false`.

### 2.3 Output Aktual `NODE_ENV=test npx tsx --test tests/cr002e.parserIsolation.test.ts`

- **Total:** `40` test (`1` suite) · **`38 PASS`** · **`2 FAIL`** · `0` cancelled · `0` skipped · `0` todo · durasi `42133.52 ms`.
- Test keamanan kritis lainnya tetap **`PASS`**:
  - `ISO-028` (in-worker `fetch` block & `networkNamespaceRoot === 'BLOCKED'`): **`PASS`**
  - `ISO-029` (filesystem isolation gap: tmpdir ≠ OS mount sandbox): **`PASS`**
  - `ISO-039` (synthetic execution tidak dapat mengotorisasi dokumen aktual atau PPTX): **`PASS`**
  - `ISO-040` (melarang fallback in-process tidak aman): **`PASS`**

---

## 3. Perbandingan Lingkungan Kernel Lama vs Baru

| Parameter | Lingkungan Sebelumnya (`CR-002D` s/d `CR-002F`) | Lingkungan Saat Ini (`Inc. 03A`, `2026-12-28`) | Sumber Bukti |
| :--- | :--- | :--- | :--- |
| **Kernel** | `Linux localhost 4.19.0-gvisor x86_64` | `Linux localhost 6.18.62 #1 SMP Thu Dec 17 18:16:16 UTC 2026 x86_64 GNU/Linux` | `CR_002D_EXISTING_BASELINE_AUDIT.md`, `CR_002E_FINAL_REGRESSION_REPORT.md` vs `uname -a` |
| **Runtime Node.js** | `v22.24.0` | `v22.24.0` | `node -v` |
| **CPU Host Terbaca** | `2 vCPU` | `5` logical CPU (`cpu.cfs_quota_us=161300 / 100000` ≈ `1.613` vCPU container quota) | `nproc`, `/sys/fs/cgroup/cpu,cpuacct/*` |
| **RAM** | `4096 MB` | `3923 MB` (`memory.limit_in_bytes=4294967296` = `4096 MiB`) | `free -m`, `/sys/fs/cgroup/memory/*` |
| **User Proses** | non-root sandbox | `uid=1000(appuser) gid=1000(appuser) groups=1000(appuser)` | `id` |
| **Kondisi `/sys/fs/cgroup`** | Kosong (gVisor preview) | Terisi mount cgroup v1 (`blkio`, `cpu,cpuacct`, `cpuset`, `devices`, `freezer`, `memory`, `net_cls,net_prio`, `perf_event`, `pids`) + cgroup v2 (`unified`) | `CR_002E_INC4A_RUNTIME_CAPABILITY_ASSESSMENT.md` vs `ls -la /sys/fs/cgroup` |
| **`osCgroupCpuQuota`** | `UNSUPPORTED` | `SUPPORTED` *(false positive — direktori `READONLY`)* | `probeRuntimeIsolationCapabilities()` |
| **`osCgroupMemoryLimit`** | `UNSUPPORTED` | `SUPPORTED` *(false positive — direktori `READONLY`)* | `probeRuntimeIsolationCapabilities()` |
| **`productionSandboxReady`** | `false` | **`false`** | `probeRuntimeIsolationCapabilities()` |

---

## 4. Verifikasi Ketersediaan, Permission & Enforcement Cgroup (Read-Only)

### 4.1 Mount & `/proc/self/cgroup`

- `/proc/self/cgroup`: seluruh hierarki v1 (`1:blkio:/` s/d `9:pids:/`) dan v2 (`0::/`) berada pada root namespace `/`.
- `/proc/self/mountinfo`: `/sys/fs/cgroup` bertipe `tmpfs` (`rw,nosuid,nodev,noexec,relatime,uid=1000,gid=1000`); controller v1 (`blkio`, `cpu,cpuacct`, `cpuset`, `devices`, `freezer`, `memory`, `net_cls,net_prio`, `perf_event`, `pids`) dan `unified` (`cgroup2`) dipasang terpisah.

### 4.2 Permission & Nilai Batas Aktual (`uid=1000(appuser)`)

| Path | Mode | Owner | `W_OK` (`appuser`) | Nilai Aktual | Status Enforcement Per-Parser |
| :--- | :---: | :---: | :---: | :--- | :--- |
| `/sys/fs/cgroup` | `1777` | `root:root` | `true` *(sticky tmpfs root)* | Daftar mount v1 + `unified` | Tidak memberi hak ubah controller |
| `/sys/fs/cgroup/cpu,cpuacct` | `755` | `root:root` | **`false`** | Direktori v1 | **`READONLY` — tidak dapat delegasi** |
| `/sys/fs/cgroup/cpu,cpuacct/cpu.cfs_quota_us` | `644` | `root:root` | **`false`** | `161300` | Batas statis container (~`1.613` vCPU) |
| `/sys/fs/cgroup/cpu,cpuacct/cpu.cfs_period_us` | `644` | `root:root` | **`false`** | `100000` | Periode statis container (`100 ms`) |
| `/sys/fs/cgroup/cpu,cpuacct/cpu.shares` | — | — | — | `1024` | Default share |
| `/sys/fs/cgroup/memory` | `755` | `root:root` | **`false`** | Direktori v1 | **`READONLY` — tidak dapat delegasi** |
| `/sys/fs/cgroup/memory/memory.limit_in_bytes` | `644` | `root:root` | **`false`** | `4294967296` (`4 GiB`) | Batas statis container |
| `/sys/fs/cgroup/memory/memory.usage_in_bytes` | — | — | — | `1337159680` (~`1.25 GiB`) | Pemakaian container saat sampling |
| `/sys/fs/cgroup/pids/pids.max` | — | — | — | `max` | Tidak dibatasi |
| `/sys/fs/cgroup/unified` | `555` | `root:root` | **`false`** | Direktori v2 | **`READONLY` — tidak dapat delegasi** |
| `/sys/fs/cgroup/unified/cgroup.controllers` | `444` | `root:root` | **`false`** | `hugetlb` | **Tidak ada controller `cpu`/`memory` v2** |
| `/sys/fs/cgroup/unified/cgroup.subtree_control` | `644` | `root:root` | **`false`** | *(kosong)* | Tidak ada delegasi subtree |

> **Catatan keamanan:** Pengujian dilakukan murni *read-only* (`stat`, `cat`, `fs.accessSync(..., W_OK)`) tanpa percobaan `mkdir` atau modifikasi file cgroup.

### 4.3 Output Aktual `probeRuntimeIsolationCapabilities()` & Binary Sandbox

```json
{
  "nodeVersion": "v22.24.0",
  "platform": "linux",
  "kernelRelease": "6.18.62",
  "arch": "x64",
  "cpuCount": 5,
  "totalMemoryMb": 3924,
  "freeMemoryMb": 2282,
  "childProcessSpawn": "SUPPORTED",
  "workerThreads": "SUPPORTED",
  "processGroupKill": "SUPPORTED",
  "tmpDirWritable": "SUPPORTED",
  "prlimitBinary": "SUPPORTED",
  "osCgroupCpuQuota": "SUPPORTED",
  "osCgroupMemoryLimit": "SUPPORTED",
  "networkNamespaceRoot": "BLOCKED",
  "networkNamespaceUser": "SUPPORTED",
  "mountNamespace": "BLOCKED",
  "dedicatedSandboxBinary": "UNSUPPORTED",
  "productionSandboxReady": false
}
```

Binary sandbox: `bwrap` (`MISSING`), `bubblewrap` (`MISSING`), `firejail` (`MISSING`), `nsjail` (`MISSING`), `docker` (`MISSING`), `podman` (`MISSING`), `prlimit` (`FOUND: /usr/bin/prlimit`), `unshare` (`FOUND: /usr/bin/unshare`).

**Kesimpulan Enforcement:** Ketersediaan direktori `/sys/fs/cgroup` **tidak** membuktikan bahwa sandbox OS produksi siap (`productionSandboxReady` wajib tetap **`false`**).

---

## 5. Klasifikasi: Environment-Dependent Failure vs Functional Regression

| Indikator | Hasil | Interpretasi |
| :--- | :--- | :--- |
| Berkas `server/services/parserIsolationService.ts` | Tidak berubah (`mtime: 2026-12-28 23:13:03`, SHA-256 `cf419b5e...`) | Kode isolasi tidak tersentuh oleh Inc. 01–03 |
| Berkas `tests/cr002e.parserIsolation.test.ts` | Tidak berubah (`mtime: 2026-12-28 23:13:03`, SHA-256 `6ebf816b...`) | Asersi beku tidak dilemahkan |
| `ISO-001..ISO-025`, `ISO-028..ISO-040` | **`38 / 38 PASS`** | Mekanisme isolasi aplikasi & subprocess tetap berfungsi normal |
| `ISO-026`, `ISO-027` | **`2 FAIL`** (hanya pada nilai `osCgroupMemoryLimit` & `osCgroupCpuQuota`) | **Environment-dependent false positive** akibat perubahan kernel `4.19.0-gvisor` → `6.18.62` |
| Test suite `CR-AEP-001` | Inc. 01 (`20/20`), Inc. 02 (`22/22`), Inc. 03 (`20/20`) | Tidak ada regresi fungsional |

**Verdict:** Kegagalan `ISO-026` dan `ISO-027` adalah **environment-dependent test failure**, **bukan** functional regression.

---

## 6. Rekomendasi Controlled Remediation (Belum Diimplementasikan)

Menunggu otorisasi terpisah dari Project Owner (**tidak** ada perubahan kode pada Inc. 03A):

1. **Opsi A (Direkomendasikan) — Perkuat Akurasi Probe Tanpa Melemahkan Asersi:**
   - Pisahkan sinyal pada `probeRuntimeIsolationCapabilities()` agar jujur membedakan keberadaan mount vs kemampuan *enforcement* per-parser oleh proses aplikasi:
     - `cgroupMountPresent`: `'SUPPORTED'` apabila controller cgroup ter-mount di `/sys/fs/cgroup`.
     - `cgroupCpuQuotaWritableByApp` / `cgroupMemoryLimitWritableByApp`: `'UNSUPPORTED'` (atau `'READ_ONLY_CONTAINER_LIMIT'`) apabila controller dimiliki `root:root` tanpa delegasi tulis untuk UID proses aplikasi.
     - Pertahankan `osCgroupCpuQuota` dan `osCgroupMemoryLimit` bernilai **`'UNSUPPORTED'`** (atau `'BLOCKED'`) kecuali proses aplikasi benar-benar mampu menegakkan child cgroup *per-parser*.
     - Pertahankan `productionSandboxReady: false` tanpa syarat sampai IT/SOC menyerahkan sandbox + scanner terverifikasi.
   - **Keuntungan:** `ISO-026` dan `ISO-027` beku kembali `PASS` secara organik **tanpa** mengubah/menghapus/melemahkan satu pun asersi keamanan.
2. **Opsi B (Pendamping Opsional) — Test Compatibility Addendum:**
   - Tambahkan suite pengujian terpisah (tanpa menyentuh berkas beku `tests/cr002e.parserIsolation.test.ts`) yang memverifikasi bahwa kondisi cgroup *read-only* milik `root:root` tidak pernah diklaim sebagai *per-parser OS sandbox enforcement* dan `productionSandboxReady` selalu `false`.
3. **Pendekatan yang Ditolak Tegas:**
   - Melewati (`skip`), menghapus, atau melemahkan `ISO-026`/`ISO-027` agar menerima `'SUPPORTED'` tanpa delegasi per-parser yang nyata.
   - Mengklaim *Production OS Sandbox* berstatus `READY` hanya karena direktori `/sys/fs/cgroup` terisi.

---

## 7. Verifikasi Integritas Frozen Baseline & Artefak Increment 01–03

### 7.1 `CR_002F_BASELINE_FREEZE_V1_MANIFEST.json` (`frozenChecksumsSha256`)

- **Total diperiksa:** `20` berkas (`0` hilang)
- **Identik (`MATCH`):** **`19 / 20`** (`bun.lock`, `src/utils/sourceLocator.ts`, `src/components/AppShell.tsx`, `src/components/ConfirmDialog.tsx`, `src/pages/DocumentManagementPage.tsx`, `src/pages/KnowledgePlatformPage.tsx`, `src/pages/knowledge/KnowledgeAssistantTab.tsx`, `tests/cr002f.uxRemediation.test.ts`, `server/routes/knowledgeRoutes.ts`, `server/services/knowledgeService.ts`, `server/services/knowledgeEligibility.ts`, `server/services/unifiedSecurityGate.ts`, `server/services/documentIntelligenceIntegration.ts`, `server/services/advancedSyntheticIntegration.ts`, `shared/knowledgeTypes.ts`, `shared/storagePolicy.ts`, `shared/extractionContract.ts`, `shared/rbac.ts`, `shared/documentLifecycle.ts`).
- **Controlled Deviation (`DIFF`, `1 / 20`):** `package.json` (expected `b6d5194e...`, actual `83b02af5...`). Tercatat resmi pada `CR_AEP_001_PACKAGE_JSON_DEVIATION.md` — hanya menambahkan berkas uji Inc. 01–03 pada `scripts.test` (`dependencies`: `19`, `devDependencies`: `9`, `bun.lock`: `569707cb46ef15676a24ed38990ab8993e2e0fa9fa53830a07da726d923e0290` identik, **`0` dependency baru**).

### 7.2 SHA-256 Artefak `CR-AEP-001` Increment 01–03 (Tidak Berubah)

- `shared/aepMasterData.ts`: `177ef0723d621505543771f81f70c113f8ec0ada1e760297dbd5a03579f3a3d3` (**IDENTIK**)
- `shared/aepScenarioBuilder.ts`: `529802ea884780198f1dceaafa7aecba728095f7bd4b72b325e3545d3fa9c26e` (**IDENTIK**)
- `server/services/aep/aepScenarioBuilderService.ts`: `22874671360235620d2c6fb8031ec8a2a73c662d6fe640f86735705410ceac35` (**IDENTIK**)
- `shared/aepScenarioGenerator.ts`: `12fd00c06ab276ee32fddd5eb4734f10f73dc93e417b9221399bcc0ed2355538` (**IDENTIK**)
- `server/services/aep/aepScenarioGeneratorService.ts`: `141aac097dec3fe61c1c3b81470512204f948973da5d24cb61cf31444017afc5` (**IDENTIK**)
- `server/routes/aepScenarioGeneratorRoutes.ts`: `8ebb7f208b734298ac3e3c38d3a48e87ef566b1f20b6e55d719d3945c633e9d` (**IDENTIK**)
- `tests/crAep001.inc03.scenarioGenerator.test.ts`: `6cdc4afa743eeaa130cd9fb7ab17b486af7611e4d2b11f80af83e5a321c4a476` (**IDENTIK**)

---

## 8. Open Issues & Remaining Blockers

- **Environment Compatibility (`ISO-026`, `ISO-027`):** `OPEN` — menunggu persetujuan Project Owner untuk *controlled remediation* (Opsi A / Opsi B).
- **SEC-BYPASS-01 / 02 / 03:** `OPEN` (dicatat untuk remediasi terpisah).
- **SEC-BYPASS-04 / 05:** `OPEN` (`P2` — `SopDocument` confidentiality schema gap; proxy permission `documents.delete` untuk non-prod bypass).
- **ISS-EXT-003:** `OPEN`.
- **Corporate Malware Scanner & Production OS Sandbox:** `PENDING IT/SOC`.
- **Visual Desktop/Mobile Verification:** `NOT TESTED`.
- **Actual Document Processing:** `BLOCKED` · **PPTX Upload:** `DISABLED`.
- **UX-06 s/d UX-11:** `DEFERRED`.
- **Increment 04, Live AI API, OCR, Vector Indexing, Active DB Mutation, Storage Rules Publication, Cloud/Billing, Deployment:** **`ON HOLD / NOT AUTHORIZED`**.

---

**PRODUCTION READINESS — BLOCKED.**

**STOP — WAIT FOR PROJECT OWNER APPROVAL.**
