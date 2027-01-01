# ARFF CORE — CR-STAB-001 Increment 03
## IT / SOC & Firebase Owner Readiness Checklist

- **Tanggal:** 2026-12-29
- **Status Umum:** **`BLOCKED — MENUNGGU TINDAKAN INFRASTRUKTUR & OTORISASI EKSTERNAL`**
- **Peringatan:** Dokumen ini berisi daftar periksa verifikasi faktual untuk tim IT/SOC, Infra/Platform, dan Firebase/IAM Owner sebelum blocker produksi dapat ditutup. **Tidak ada** item eksternal yang dinyatakan selesai tanpa bukti pengujian nyata.

---

## 1. Status Probe Runtime Aktual (Lingkungan Non-Production)

Diukur langsung melalui `probeRuntimeIsolationCapabilities()`:

| Parameter | Nilai Aktual | Status |
|---|---|---|
| Node.js / Platform / Arch | `v22.24.0` / `linux` / `x64` | Informasi |
| Kernel Release | `4.19.0-gvisor` | Informasi |
| CPU / Memory | `2 vCPU` / `4096 MB` | Informasi |
| `childProcessSpawn` / `workerThreads` / `processGroupKill` | `SUPPORTED` | Tersedia |
| `tmpDirWritable` / `prlimitBinary` / `networkNamespaceUser` | `SUPPORTED` | Tersedia |
| `osCgroupCpuQuota` | **`UNSUPPORTED`** | **Blocker** |
| `osCgroupMemoryLimit` | **`UNSUPPORTED`** | **Blocker** |
| `networkNamespaceRoot` | **`BLOCKED`** | **Blocker** |
| `mountNamespace` | **`BLOCKED`** | **Blocker** |
| `dedicatedSandboxBinary` | **`UNSUPPORTED`** | **Blocker** |
| **`productionSandboxReady`** | **`false`** | **Blocker Kritis** |

---

## 2. Checklist Corporate Malware Scanner (`INFRA-MALWARE-01`)

| # | Kriteria Verifikasi | Bukti Wajib | Status |
|---|---|---|---|
| 1 | Pemilihan & penyediaan mesin pemindai produksi (ClamAV internal / Enterprise EDR / Cloud AV) | Dokumen arsitektur & SLA IT/SOC | `PENDING IT/SOC` |
| 2 | Integrasi adapter produksi implementing `MalwareScannerAdapter` (non-sintetis, `provenance !== 'SYNTHETIC_TEST'`) | Commit terverifikasi & review keamanan | `PENDING IT/SOC` |
| 3 | Pembaruan signature otomatis & penegakan freshness gate (warning >12 jam, blokir `STALE_SIGNATURE` >24 jam) | Log pembaruan & uji signature kedaluwarsa | `PENDING IT/SOC` |
| 4 | Uji negatif timeout, error jaringan, dan scanner unavailable menghasilkan `QUARANTINED` (bukan `CLEAN`) | Log uji staging | `PENDING IT/SOC` |
| 5 | Uji deteksi file standar **EICAR** menghasilkan `INFECTED` dan memblokir unduhan/publikasi | Log & hash audit staging | `PENDING IT/SOC` |
| 6 | Larangan scanner sintetis di produksi tetap aktif (`TEST_SCANNER_FORBIDDEN_IN_PRODUCTION`) | Verifikasi config produksi | `VERIFIED (CODE)` |

---

## 3. Checklist OS Sandbox Isolasi Parser (`INFRA-SANDBOX-01`)

| # | Kriteria Verifikasi | Bukti Wajib | Status |
|---|---|---|---|
| 1 | Proses worker parser berjalan sebagai user non-root dengan `no-new-privileges` | Manifest container / pod security policy | `PENDING IT/SOC` |
| 2 | Isolasi jaringan penuh (egress & ingress diblokir pada namespace/firewall worker) | Hasil uji blokir outbound network | `PENDING IT/SOC` |
| 3 | Penegakan cgroup kuota CPU & batas memori RSS aktual oleh runtime/OS | Bukti `osCgroupCpuQuota`/`MemoryLimit` | `BLOCKED (UNSUPPORTED di env saat ini)` |
| 4 | Root filesystem `read-only` dengan direktori sementara terbatas kuota & dihapus pasca-job | Konfigurasi mount & hasil uji cleanup | `BLOCKED (mountNamespace BLOCKED)` |
| 5 | Profil seccomp/AppArmor/gVisor terverifikasi untuk parser `PDF` dan `DOCX` | Laporan audit keamanan & fuzzing staging | `PENDING IT/SOC` |
| 6 | Format `.pptx` tetap **`DISABLED`** sampai audit parser XML/ZIP & pentest independen lulus | Persetujuan tertulis IT/SOC & PO | `DISABLED (ENFORCED)` |

---

## 4. Checklist Aktivasi Manual Firebase Storage Rules (`STG-RULES-01`)

Target draf lokal: `/storage.rules` (`SHA-256: 29b732bc56cd95e7609b270...` — lihat Manifest Deviasi Inc. 03).  
Target named Firestore DB ID: `ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3`.

| # | Skenario Uji Firebase Rules Playground | Hasil Wajib | Status |
|---|---|---|---|
| 1 | Dukungan lintas-layanan `firestore.get()` terhadap named DB ID di Rules Playground | Sintaks diterima & data terbaca | `PENDING IAM / CONSOLE` |
| 2 | User belum login atau `email_verified == false` pada `/airports/CGK/**` | `DENY` | `PENDING IAM / CONSOLE` |
| 3 | User tidak allowlisted / `accountStatus != 'active'` / role tidak valid / tanpa `'CGK'` | `DENY` | `PENDING IAM / CONSOLE` |
| 4 | Read dokumen dengan `fileSecurityStatus != 'CLEAN'` atau status `quarantined`/`archived`/`deletion_requested` | `DENY` | `PENDING IAM / CONSOLE` |
| 5 | Read dokumen `isRestricted: true` atau `L3_RESTRICTED` / `L4_CONFIDENTIAL` oleh `operational_officer`/`auditor`/`management_viewer` | `DENY` | `PENDING IAM / CONSOLE` |
| 6 | Read dokumen `CLEAN` sesuai level kerahasiaan oleh user CGK berizin | `ALLOW` | `PENDING IAM / CONSOLE` |
| 7 | Read/update/delete pada `/airports/CGK/quarantine/**` | `DENY` (semua client) | `PENDING IAM / CONSOLE` |
| 8 | Create `.pptx`, ekstensi ganda berbahaya (`.exe.pdf`), MIME ilegal, atau file `> 50 MB` | `DENY` | `PENDING IAM / CONSOLE` |
| 9 | Update/delete file historis di `/airports/CGK/documents/**` | `DENY` | `PENDING IAM / CONSOLE` |
| 10 | Backup versi rules sebelumnya sebelum publikasi + rencana rollback | Tersimpan di Console | `NOT AUTHORIZED` |

*Alternatif arsitektur:* Jika Firebase Rules Playground tidak mendukung `firestore.get()` lintas named DB ID di bucket target, alihkan unduhan ke **server-mediated download / signed URL berdurasi pendek** melalui backend Express yang sudah menerapkan seluruh gate `documentService.ts`.

---

## 5. Gate Persetujuan

- **Increment 04 dan Stage 04: NOT AUTHORIZED.**
- **PRODUCTION READINESS — BLOCKED.**
- **STOP — WAIT FOR PROJECT OWNER APPROVAL.**
