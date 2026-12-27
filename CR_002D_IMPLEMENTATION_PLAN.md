# ARFF CORE — `CR-002D` Proposed Implementation Plan

**Status Otorisasi Saat Ini:** **HANYA `INCREMENT 0` YANG DIOTORISASI.**  
Setiap increment berikutnya memerlukan **persetujuan tertulis terpisah** dari Project Owner setelah acceptance gate sebelumnya terpenuhi.

---

## Tahapan Implementasi Bertahap

| Increment | Fokus | Deliverable Utama | Prasyarat / Gate | Memerlukan Billing? | Status |
| --- | --- | --- | --- | --- | --- |
| **`INCREMENT 0`** | Architecture Assessment & Design Proposal | `10` dokumen `CR_002D_*.md` (baca-saja) | Otorisasi PO CR-002D Inc. 0 | Tidak (`$0`) | **SELESAI** |
| **`INCREMENT 1`** | Scanner Contract & Vendor-Neutral Adapter Foundation | Perluasan interface `MalwareScannerAdapter`, `ScanResult`, `UNSCANNABLE`, `healthCheck()`, `signatureFreshness`, *post-scan* SHA-256 hook, tetap backward-compatible dengan `CR-002C` | Persetujuan PO atas rancangan Inc. 0 | Tidak (`$0`) | **PENDING PO APPROVAL** |
| **`INCREMENT 2`** | Synthetic Scanner & Security Regression Tests | Pengujian `SCAN-T01`, `T03–T07`, `T17` + uji *stale signature* & *UNSCANNABLE* memakai `SyntheticTestAdapter` (`isTestOnly=true`) tanpa menyentuh file nyata | Gate Inc. 1 lulus | Tidak (`$0`) | **PENDING** |
| **`INCREMENT 3`** | Approved Real Scanner Integration | Adaptor nyata sesuai pilihan PO (Opsi A Corporate / Opsi C Dedicated ClamAV / Opsi D Managed) + uji *harmless antivirus test artifact* di lingkungan terisolasi | Keputusan resmi PO atas opsi scanner + (jika perlu) anggaran & akses infra/SOC | **Ya** (untuk Opsi C/D) / Tergantung SOC (Opsi A) | **BLOCKED (Menunggu Keputusan Penyedia)** |
| **`INCREMENT 4`** | Document Lifecycle & Quarantine Integration | Pemisahan fisik prefix `/airports/CGK/quarantine/`, wajib audit (`mandatory: true`) di `scanVersion`, re-verifikasi *post-scan* SHA-256, *distributed lock* multi-instance, deteksi macro/password/zip-bomb | Gate Inc. 2 (dan selaras Inc. 3) | Tidak (kode) / Sesuai Storage (cloud) | **PENDING** |
| **`INCREMENT 5`** | Security Testing & Failure Simulation | Eksekusi penuh `SCAN-T01` s.d. `SCAN-T17`, uji *timeout*, *crash*, *invalid response*, *checksum tampering*, *audit failure rollback*, verifikasi pembersihan file sementara | Gate Inc. 3 & 4 lulus | Sesuai lingkungan staging | **PENDING** |
| **`INCREMENT 6`** | Integration Acceptance & Scanner Readiness | Laporan penerimaan akhir, pembaruan `ARFF_CORE_KNOWN_ISSUES_REGISTER.md` (`ISS-INT-02`), kesiapan untuk `CR-002E` (parser dokumen) & publikasi `storage.rules` | Gate Inc. 5 lulus | — | **PENDING** |

## Dependensi Keputusan Project Owner Sebelum Increment 1–3
1. **Otorisasi Increment 1–2** (murni kode kontrak & uji sintetis, **$0 biaya**, tidak menyentuh dokumen nyata).
2. **Keputusan opsi scanner jangka menengah/produksi** (konfirmasi **Opsi A** ke IT/SOC vs anggaran **Opsi C** vs **Opsi D**).
3. **Konfirmasi batas kesegaran signature DB** (*signature freshness TTL*, mis. maks 24–72 jam) dan kebijakan status untuk `UNSCANNABLE` (`QUARANTINED` vs `BLOCKED`).
4. **Konfirmasi kebijakan retensi file `INFECTED`** untuk investigasi keamanan.
5. **Status publikasi manual `storage.rules` & verifikasi region `asia-southeast2`** sebelum integrasi bucket karantina produksi.
