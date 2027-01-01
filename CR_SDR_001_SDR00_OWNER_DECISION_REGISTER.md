# ARFF CORE — CR-SDR-001
## DELIVERABLE 7: OWNER DECISION REGISTER (`SDR-00`)

> **STOP — WAIT FOR PROJECT OWNER APPROVAL.**  
> Tidak ada perubahan kode, dependency, AI API, database, atau deployment sebelum Project Owner menetapkan keputusan pada daftar di bawah.

---

| ID | Pokok Keputusan | Opsi Tersedia | Rekomendasi Terbaik & Alasan | Risiko & Dampak | Biaya | Urutan |
| --- | --- | --- | --- | --- | --- | --- |
| **`OD-SDR-01`** | **Pengesahan Visi Baru & Status `CR-OPS-001 Inc. 09–11`** | (A) Sahkan `CR-SDR-001` & tahan `Inc. 09–11`; (B) Jalankan paralel keduanya; (C) Kembali ke `CR-OPS-001`. | **(A)** Fokus tunggal mencegah duplikasi `AVIS`/`WHMS`/`ACADEMY` dan mempercepat nilai nyata bagi personel PKP-PK. | Menunda ekspansi fitur operasional transaksional; tetap aman karena `Inc. 01–08` utuh read-only. | `USD 0` | 1 (`SDR-01`) |
| **`OD-SDR-02`** | **Strategi Navigasi & 5 Domain Dashboard** | (A) Pertahankan 5 domain & identitas visual, tambah *Feed* di beranda & *Regulasi & Pustaka*; (B) Desain ulang total navigasi. | **(A)** Nol kurva belajar ulang, zero regresi visual, dan hemat biaya pengembangan. | Perlu penataan ruang mobile yang disiplin agar layar 360–430 px tidak padat. | `USD 0` | 1 (`SDR-01/04`) |
| **`OD-SDR-03`** | **Mekanisme Monitoring Sumber Regulasi Resmi** | (A) *Passive-first* (katalog URL + kurasi/verifikasi manusia SoD); (B) *Web scraping* otomatis terjadwal. | **(A)** Patuh hukum/ToS situs regulator, bebas biaya infrastruktur crawler, & mencegah data belum terverifikasi masuk RAG. | Pembaruan membutuhkan input petugas regulasi; akurasi justru lebih tinggi & teraudit. | `USD 0` | 2 (`SDR-03`) |
| **`OD-SDR-04`** | **Strategi Aktivasi AI (`@google/genai`)** | (A) Extractive RAG + template deterministik `USD 0` dahulu (adapter siap LLM); (B) Aktifkan Gemini API segera dengan kuota & proxy server. | **(A)** Memenuhi batasan `USD 0`, bebas risiko kebocoran data `L3/L4`, & menghilangkan halusinasi di awal. Opsi (B) dievaluasi via CR terpisah pasca `SDR-07` & kebijakan privasi data. | Kualitas jawaban naratif tahap awal bersifat kutipan terstruktur, belum bebas-bahasa penuh. | `USD 0` *(opsi B berbiaya sesuai kuota)* | 3 (`SDR-06/07`) |
| **`OD-SDR-05`** | **Kebijakan Dependency Generator `DOCX`/`PPTX`/`XLSX`/`PDF`** | (A) Tahap awal PDF native browser (`0` dep), lalu izin dependency OSS terkurasi (`docx`, `pptxgenjs`, `exceljs`) via lazy-load di `SDR-09/10`; (B) Bangun OOXML manual tanpa library. | **(A)** Jauh lebih stabil, mudah dirawat, kompatibel penuh di Microsoft Office/Google Docs, & tetap `< 500 kB` eager bundle via dynamic import. | Memerlukan audit keamanan (`bun audit`) & pembaruan *frozen manifest* `package.json` saat `SDR-09/10`. | `USD 0` *(OSS MIT/Apache)* | 4 (`SDR-08..10`) |
| **`OD-SDR-06`** | **Batas Konten *Daily Knowledge Feed* vs `ARFF ACADEMY`** | (A) Informal *micro-learning* & literasi regulasi tanpa skor kelulusan/sertifikat; (B) Tambahkan kuis & sertifikat internal. | **(A)** Mencegah duplikasi langsung dengan `ARFF ACADEMY` sebagai LMS resmi. | Personel tetap diarahkan ke `ARFF ACADEMY` untuk ujian/sertifikasi formal. | `USD 0` | 2 (`SDR-04`) |
| **`OD-SDR-07`** | **Penggunaan Dokumen Internal `CGK` & Kebijakan Klasifikasi `L1–L4`** | (A) Tetap `SYNTHETIC` / dokumen publik resmi sampai kebijakan `L1–L4` & `STORAGE-RULES-01` disahkan; (B) Impor dokumen internal CGK segera. | **(A)** Menjaga kepatuhan keamanan & mencegah paparan dokumen sensitif di lingkungan non-produksi. | Contoh pada *Knowledge Feed* awal bersifat sintetis/referensi publik yang terverifikasi. | `USD 0` | 1 (`SDR-01`) |
| **`OD-SDR-08`** | **Status 19 Standalone Preview HTML (`*-preview.html`)** | (A) Pertahankan sementara sebagai arsip audit & *ARCHIVE CANDIDATE* sampai konsolidasi `SDR-14`; (B) Hapus sekarang. | **(A)** Menjamin seluruh frozen manifest & 892/892 baseline test tetap 100% utuh tanpa risiko regresi. | Ukuran repo sedikit lebih besar hingga konsolidasi akhir di `SDR-14`. | `USD 0` | 5 (`SDR-14`) |

---

## Ringkasan Persetujuan yang Diminta dari Project Owner

Mohon konfirmasi keputusan atas **`OD-SDR-01` s.d. `OD-SDR-08`** (`APPROVED` / `APPROVED WITH CONDITIONS` / `DEFERRED` / `REJECTED`) serta otorisasi eksplisit apakah **`SDR-01`** disetujui untuk dimulai pada giliran berikutnya.
