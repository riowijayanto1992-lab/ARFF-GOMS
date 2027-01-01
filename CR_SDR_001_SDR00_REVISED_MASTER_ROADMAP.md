# ARFF CORE — CR-SDR-001
## DELIVERABLE 6: REVISED MASTER ROADMAP (`SDR-00` – `SDR-14`)

> **Status Eksekusi Saat Ini:** Hanya **`SDR-00`** yang disetujui (perencanaan & audit read-only).  
> **`SDR-01` s.d. `SDR-14`:** `NOT AUTHORIZED` — menunggu keputusan Project Owner.  
> **`CR-OPS-001 Inc. 09–11`:** **`ON HOLD`** (tidak dihapus, ditunda hingga prioritas pengetahuan & dokumen selesai).

---

## Peta Jalan Bertahap (`SDR-00` – `SDR-14`)

| Fase | Nama Milestone | Cakupan Utama & Reuse Existing | Kelayakan `USD 0` | Dependency / Gate |
| --- | --- | --- | --- | --- |
| **`SDR-00`** | **Strategic Direction Realignment** | Audit read-only, klasifikasi modul, target architecture, feasibility, roadmap & OD register (**SELESAI**). | Ya (`USD 0`) | Gate persetujuan Owner menuju `SDR-01`. |
| **`SDR-01`** | **Foundation Alignment & Shared Contracts** | Kontrak kanonis *Knowledge Feed*, *Regulatory Source Registry*, *Studio Draft JSON*, & port pasif ekosistem (tanpa ubah frozen baseline). | Ya (`USD 0`) | Persetujuan `OD-SDR-01..08`. |
| **`SDR-02`** | **Regulatory Knowledge Center V2** | Konsolidasi tampilan berjenjang `INT → NAT → COR → APT → OPS → TEC → TRN`, status 5 dimensi, grafik relasi & halaman detail pasal. | Ya (`USD 0`) | Reuse `RegulatoryService` & `documentTaxonomy`. |
| **`SDR-03`** | **Regulatory Update Center (Passive-First)** | Katalog sumber resmi manual, intake perubahan, diff/impact analysis (`ComparisonService`), maker-checker & antrean feed. | Ya (`USD 0`) | Menyusun fondasi penyelesaian `REG-SYNC-01`. |
| **`SDR-04`** | **Daily Knowledge Feed (Mobile-First)** | UI kartu vertikal scrollable (360–430 px), estimasi baca, filter topik, bookmark pribadi, & pintasan *Tanya AI* / *Studio*. | Ya (`USD 0`) | Output `SDR-02/03`, lazy-loaded di atas `KnowledgeChunk`. |
| **`SDR-05`** | **Verified RAG Search Enhancement** | Pencarian hibrida leksikal + kamus sinonim ARFF (ID/EN), ranking terpisah dari otoritas hukum, zero leakage `L1–L4`. | Ya (`USD 0`) | Opsional: embedding provider bila disetujui. |
| **`SDR-06`** | **AI Knowledge Assistant V2 (Mobile Chat + Citations)** | Antarmuka diskusi kontekstual terikat ke kartu feed/pasal, extractive QA USD 0 (`KETENTUAN_SUMBER` vs `BELUM_TERVERIFIKASI`), tombol kirim ke Studio. | Ya (`USD 0` extractive) | LLM live opsional (gate `OD-SDR-04`). |
| **`SDR-07`** | **Central AI Intelligence Engine (Adapter Layer)** | Orkestrator tunggal lintas modul (*Assistant*, *Exercise*, *Safety*, *Planning*) dengan `AiProvider` pluggable, quota guard, & audit prompt/citation. | Ya (`USD 0` adapter) | Prasyarat aktivasi LLM terkendali di masa depan. |
| **`SDR-08`** | **AI Document Studio Core + Native PDF** | Editor outline draf kanonis (*Document Studio*), template korporat navy/turquoise, halaman sitasi otomatis & ekspor cetak **PDF native browser**. | Ya (`USD 0`, 0 dep) | Kontrak `Studio Draft JSON` (`SDR-01`). |
| **`SDR-09`** | **Editable `DOCX` & `PPTX` Export** | Generator editable `.docx` (kajian/telaahan staf) dan `.pptx` (briefing/paparan) secara *lazy-loaded* dengan verifikasi keamanan XML. | Ya (OSS; perlu izin dep baru) | Persetujuan dependency `OD-SDR-05`. |
| **`SDR-10`** | **Editable `XLSX` Export & Matrix Templates** | Generator matriks regulasi, MSEL, risiko, & ringkasan RKA `.xlsx` dengan *formula-injection protection*. | Ya (OSS; perlu izin dep baru) | Persetujuan dependency `OD-SDR-05`. |
| **`SDR-11`** | **Emergency Exercise Intelligence Integration** | Menyatukan `CR-AEP-001 Inc. 01–12` di balik input skenario terpadu → paket dokumen latihan, MSEL, risk assessment, evaluasi & AAR/CAPA via Studio. | Ya (`USD 0`) | Reuse penuh `CR-AEP-001` (tanpa duplikasi). |
| **`SDR-12`** | **Safety & Risk Intelligence** | Agregasi analisis risiko berbasis regulasi, temuan AAR/CAPA, deviasi (`Inc. 07`) & defek (`Inc. 03–05`) read-only → laporan kajian risiko via Studio. | Ya (`USD 0`) | Read-only `CR-AEP-001` + `CR-OPS-001`. |
| **`SDR-13`** | **Planning & Compliance Intelligence** | Agregasi *gap analysis* (`aepCompliance`), kesiapan (`Inc. 06`), pelaporan (`Inc. 07`) & anggaran non-transaksi (`Inc. 08`) → bahan kajian & paparan RKA. | Ya (`USD 0`) | `REG-SYNC-01` untuk status kepatuhan aktual. |
| **`SDR-14`** | **Integrated Dashboard Consolidation, Visual UAT & Go/No-Go** | Penyatuan 5 domain dashboard aktif, evaluasi pemensiunan 19 preview terisolasi (*archive candidate*), Visual UAT mobile/desktop (`QA-VIS-01`), & review kesiapan produksi. | Ya (`USD 0`) | Seluruh blocker produksi (`INFRA-MALWARE-01`, `STORAGE-RULES-01`, `DEP-AUDIT-01`, `SEC-CSP-01/02`) wajib dinilai ulang. |

---

## Posisi Isu Terbuka & Modul `ON HOLD`

- **`CR-OPS-001 Inc. 09–11`:** Ditahan (`ON HOLD`), dapat dievaluasi kembali pasca `SDR-13` bila integrasi operasional lanjutan masih dibutuhkan dan tidak menduplikasi `AVIS`/`WHMS`/`ACADEMY`.
- **Open Blockers yang Wajib Tetap Dipertahankan:** `INFRA-MALWARE-01`, `INFRA-SANDBOX-01`, `STORAGE-RULES-01`, `AEP-ACCESS-01`, `REG-GAP-01..09`, `REG-SYNC-01`, `QA-VIS-01`, `SEC-CSP-01/02`, `DEP-AUDIT-01` (`3 moderate` pada 2 paket dev-tooling), `PERF-ENV-01`, `UX-AAR-01/02`, dan `OPS-INC01..INC08`.
- **Target Performa Berkelanjutan:** Eager JS+CSS wajib tetap **`< 500 kB`** di setiap milestone `SDR-01..14` melalui *dynamic import* dan *code-splitting*.
