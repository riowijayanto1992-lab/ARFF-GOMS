# ARFF CORE — CSA-001 Prioritized Owner Decision Register

**Audit Date:** `2026-12-29` | **Status:** **Menunggu Keputusan Project Owner (`STOP — WAIT FOR PROJECT OWNER APPROVAL`)**

| No | Decision ID | Prioritas | Pertanyaan Keputusan | Opsi yang Disarankan | Dampak jika Ditunda |
|---|---|---|---|---|---|
| 1 | `DEC-CSA-01` | **P0** | Apakah menyetujui **Change Request Patch Keamanan** untuk menutup `SEC-BYPASS-01..05` dan `SEC-CSP-01` (tanpa membuka Stage 04 penuh)? | Otorisasi patch keamanan terisolasi (estimasi USD 0). | Blocker keamanan pre-prod tetap terbuka; produksi tetap `BLOCKED`. |
| 2 | `DEC-CSA-02` | **P0** | Kapan **IT/SOC** akan menyediakan corporate malware scanner nyata & OS sandbox produksi (`INFRA-MALWARE-01`, `INFRA-SANDBOX-01`)? | Tetapkan jadwal, arsitektur, dan pemilik teknis IT/SOC. | Pemrosesan dokumen korporat aktual tetap `BLOCKED` dan `.pptx` tetap `DISABLED`. |
| 3 | `DEC-CSA-03` | **P0** | Siapa yang memverifikasi & memublikasikan `storage.rules` di Firebase Console Rules Playground (`STG-RULES-01`)? | Jadwalkan uji lintas-layanan `firestore.get()` untuk named DB ID sebelum aktivasi. | Kontrol unduh/unggah Firebase Storage tetap tidak aktif di produksi. |
| 4 | `DEC-CSA-04` | **P1** | Kapan dokumen primer internal **AEP & SOP CGK** dapat disediakan secara resmi (`REG-CGK-01`) beserta tinjauan hukum klausul `UU 1/2009`, `PM 95/2021`, `KP 172/2017`? | Tetapkan PIC Document Control ARFF CGK & Legal. | Klaim kepatuhan aktual CGK tetap dilarang. |
| 5 | `DEC-CSA-05` | **P1** | Siapa dan kapan melaksanakan **Visual UAT manual** di browser desktop & mobile nyata (`QA-VIS-01`)? | Laksanakan checklist manual `CR_AEP_001_UAT_ACCEPTANCE_REPORT.md`. | Visual UAT tetap `NOT TESTED`. |
| 6 | `DEC-CSA-06` | **P1** | Apakah mengotorisasi **Stage 04** (persistensi nyata `CR-AEP-001`, modularisasi UI, code-splitting `<500 kB`, URL sync routing) beserta alokasi anggarannya? | Tunggu `DEC-CSA-01` & `DEC-CSA-05` selesai; saat ini tetap **`NOT AUTHORIZED`**. | `CR-AEP-001` tetap `NON-PRODUCTION ONLY` (in-memory sintetis). |
| 7 | `DEC-CSA-07` | **P2** | Apakah `11` halaman `aep-*-preview.html` perlu tetap disajikan khusus via dev/preview atau didaftarkan sebagai multi-page build di `vite.config.ts`? | Biarkan dev/preview only sampai Stage 04 memutuskan integrasi SPA penuh. | Tidak tersedia pada folder static `dist/`. |
| 8 | `DEC-CSA-08` | **P2** | Apakah merapikan `dependencies` vs `devDependencies` serta memvalidasi runtime `start` script (`node server.ts` vs build JS) pada Stage 04? | Masukkan ke paket pemeliharaan Stage 04. | Image/instalasi produksi sedikit lebih besar & perlu cek kompatibilitas Node target. |
| 9 | `DEC-CSA-09` | **P3** | Apakah tetap mempertahankan `AI API`, `actual CGK data`, `billing`, dan `production deployment` dalam status **`NOT AUTHORIZED`**? | **Ya — pertahankan `NOT AUTHORIZED`** sampai seluruh gate `P0/P1` tertutup. | Menjaga kepatuhan biaya `USD 0` & risiko operasional nol. |

---

**`STAGE 04: NOT AUTHORIZED.`**  
**`PRODUCTION READINESS — BLOCKED.`**  
**`STOP — WAIT FOR PROJECT OWNER APPROVAL.`**
