# ARFF CORE — CR-STAB-001 Regulatory Gap Resolution Plan

**Status Saat Ini:** **`PENDING_INTERNAL_CGK_SOURCE`** & **`PENDING_VERIFICATION`**  
**Kategori:** **Eksternal / Sumber Internal CGK & Legal (USD 0 internal; di luar kendali kode lokal)**.

---

## 1. Status Referensi Primer Saat Ini (Terverifikasi di `CR-AEP-001` Inc. 10)

| Regulasi / Standar | Versi / Status Terverifikasi | Gap yang Tersisa | Pemilik |
|---|---|---|---|
| **ICAO Annex 14 Vol I** | `9th Ed., Amdt 17 & 18` (`in_force`) | Pemetaan klausul operasional terhadap AEP CGK aktual. | ARFF CGK / Compliance |
| **ICAO Doc 9137 Part 7** | `2nd Ed. 1991` (`in_force`) | Pemetaan skenario & evaluasi aktual terhadap SOP lokal CGK. | ARFF CGK / Compliance |
| **UU No. 1 Tahun 2009** | `in_force_amended` (diubah `UU 6/2023` & `UU 21/2025`) | Verifikasi teks klausul rinci (`PENDING_VERIFICATION`). | Legal / Compliance |
| **PM 95 Tahun 2021** | Berlaku efektif 28 Des 2021 (`in_force`) | Verifikasi teks klausul rinci (`PENDING_VERIFICATION`). | Legal / Compliance |
| **PM 83 Tahun 2017** | **`revoked`** (digantikan `PM 95/2021`) | Dipertahankan **hanya** sebagai catatan historis; diblokir untuk klaim kepatuhan aktif. | Legal / Compliance |
| **KP 172 Tahun 2017** | `in_force_amended` (catatan `KP 321/2018`) | Verifikasi teks klausul rinci (`PENDING_VERIFICATION`). | Legal / Compliance |
| **AEP Bandara Soekarno-Hatta (CGK)** | **`PENDING_INTERNAL_CGK_SOURCE`** | Dokumen resmi terkini belum diserahkan ke sistem. | Document Control CGK |
| **SOP ARFF / PKP-PK Internal CGK** | **`PENDING_INTERNAL_CGK_SOURCE`** | Dokumen resmi terkini belum diserahkan ke sistem. | Document Control CGK |

## 2. Langkah Penutupan Gap
1. **Pengumpulan Sumber Primer Internal (`REG-CGK-01`):** Document Control CGK menyediakan salinan sah terkendali (nomor dokumen, revisi, tanggal berlaku, tingkat kerahasiaan `L1–L4`) untuk AEP & SOP CGK — **dilarang mengunggah sebelum scanner & sandbox siap (`INFRA-MALWARE-01`/`02`) atau menggunakan mekanisme persetujuan khusus**.
2. **Tinjauan Hukum Klausul Rinci (`REG-CLAUSE-01`):** Tim Legal memverifikasi teks klausul spesifik dari `UU 1/2009` (pasca `UU 6/2023` & `UU 21/2025`), `PM 95/2021`, dan `KP 172/2017` (`KP 321/2018`).
3. **Pembaruan Terkendali Register:** Perbarui `regulatoryMapping` melalui alur review manusia & SoD (bukan otomatis/AI).
4. **Larangan Keras Tetap Berlaku:** Selama `REG-CGK-01` dan `REG-CLAUSE-01` belum selesai, sistem **dilarang** menampilkan persentase kepatuhan aktual CGK atau standar respons/armada resmi CGK (tetap `NO DATA` / `SYNTHETIC — EXERCISE ONLY`).

## 3. Bukti Penutupan
- Nomor kontrol dokumen & tanda tangan pengesahan Document Control ARFF CGK.
- Berita acara verifikasi klausul dari Legal/Compliance.
- Tidak ada pemakaian `PM 83/2017` sebagai acuan kepatuhan aktif.
