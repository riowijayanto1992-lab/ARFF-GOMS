# ARFF CORE — CR-STAB-001
## INCREMENT 06 — INTERNAL CGK/WIII DOCUMENT REQUIREMENTS

| Atribut | Nilai |
|---|---|
| **Unit Tujuan** | Document Control, Safety & Compliance, ARFF / PKP-PK Bandara Internasional Soekarno-Hatta (`CGK / WIII`) |
| **Status Saat Ini** | **`PENDING_INTERNAL_SOURCE`** |
| **Gerbang Keamanan Upload** | **DILARANG mengunggah dokumen aktual CGK** sebelum Malware Scanner produksi, OS Sandbox parser, dan `storage.rules` produksi aktif & disetujui IT/SOC. |

---

## Daftar Dokumen Internal Wajib (Untuk Menutup `REG-GAP-01..03`, `07`, `08`)

| No | Kode Req | Nama Dokumen Resmi | Informasi Wajib dari Document Control | Rekomendasi Awal Klasifikasi *(konfirmasi resmi wajib)* | Gap Ditutup |
|---:|---|---|---|---|---|
| 1 | `CGK-DOC-01` | **Aerodrome Emergency Plan (AEP) CGK / WIII** edisi terkini beserta lampiran | Nomor dokumen, edisi/revisi, tanggal penetapan & berlaku efektif, SK pengesahan, jadwal tinjauan ulang | `L3_RESTRICTED` / `L4_CONFIDENTIAL` *(untuk grid map & kontak kritis)* | `REG-GAP-01` |
| 2 | `CGK-DOC-02` | **Manual Operasi / SOP PKP-PK (ARFF) CGK** terkini | Nomor dokumen, revisi, tanggal berlaku, pejabat penandatangan, keterkaitan ke `PR-DJPU 06/2026` | `L2_INTERNAL` / `L3_RESTRICTED` | `REG-GAP-02` |
| 3 | `CGK-DOC-03` | **Penetapan Kategori RFF, Daftar Armada & Agen Pemadam CGK** | Kategori aerodrome resmi, daftar unit/kapasitas, status kesiapan standar (tanpa data operasional real-time sensitif) | `L2_INTERNAL` | `REG-GAP-03` |
| 4 | `CGK-DOC-04` | **Formasi Personel & Standar Kompetensi / Lisensi Shift PKP-PK CGK** | Struktur jabatan, rasio personel minimum per shift, matriks lisensi (tanpa PII berlebih) | `L3_RESTRICTED` | `REG-GAP-03` |
| 5 | `CGK-DOC-05` | **Daftar Klaster Penanganan Darurat & Kontak Tim *Salvage* CGK** | MoU/daftar instansi pendukung, titik kumpul (*staging area*), kontak resmi (terkait `PR-DJPU 06/2026`) | `L3_RESTRICTED` / `L4_CONFIDENTIAL` | `REG-GAP-08` |
| 6 | `CGK-DOC-06` | **Matriks Klasifikasi Kerahasiaan (`L1–L4`) & Jadwal Retensi Dokumen** | Aturan akses per peran, masa simpan, mekanisme pemusnahan/arsip, otoritas persetujuan | `L2_INTERNAL` | `REG-GAP-07` |
| 7 | `CGK-DOC-07` | **Salinan PDF Resmi Terverifikasi Regulasi Nasional (JDIH)** | `UU 1/2009` + `UU 6/2023` + `UU 21/2025`, `PM 95/2021`, `PR-DJPU 06/2026`, `PR 21/2023`, `KP 172/2017` + `KP 321/2018` | `L1_PUBLIC` | `REG-GAP-05` |
| 8 | `CGK-DOC-08` | **Salinan Berlisensi Resmi Dokumen ICAO** | `Annex 14 Vol I (9th Ed., Amdt 18)`, `Doc 9137 Part 1 (4th Ed. + Amdt 1)`, `Part 3 (5th Ed.)`, `Part 7 (2nd Ed.)` | Berlisensi terbatas (internal sesuai ketentuan lisensi ICAO) | `REG-GAP-06` |

---

## Protokol Penyerahan & Verifikasi (Maker-Checker / SoD)

1. **Prasyarat Teknis:** Hanya unggah setelah `INFRA-MALWARE-01` (scanner produksi), `INFRA-SANDBOX-01` (OS sandbox parser), dan `storage.rules` produksi dinyatakan `READY` oleh IT/SOC.
2. **Validasi Integritas:** Setiap dokumen wajib disertai nomor kontrol, tanggal berlaku, dan checksum `SHA-256` dari sumber sah.
3. **Persetujuan Dua Tahap (SoD):** Pengunggah (*maker*) tidak boleh menyetujui/menerbitkan (*checker/approver*) dokumen yang sama.
4. **Larangan Keras:** Sebelum proses di atas selesai, seluruh data latihan tetap berlabel **`SYNTHETIC — EXERCISE ONLY`** dan tidak digunakan untuk klaim kepatuhan aktual.
