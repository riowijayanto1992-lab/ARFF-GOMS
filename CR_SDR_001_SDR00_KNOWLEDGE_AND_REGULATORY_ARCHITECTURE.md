# ARFF CORE — CR-SDR-001
## DELIVERABLE 4: KNOWLEDGE & REGULATORY ARCHITECTURE (`SDR-00`)

---

## 1. Hierarki Regulasi Berjenjang (Memperluas `DOCUMENT_GROUPS` Existing)

Tanpa mengubah kontrak frozen `shared/documentTaxonomy.ts` pada tahap `SDR-00`, target hierarki memanfaatkan 7 grup kanonis existing dengan urutan otoritas hukum yang eksplisit:

| Tingkat | Kode Grup | Cakupan Regulasi & Dokumen | Contoh Sub-Kategori (`shared/documentTaxonomy.ts`) | Peran dalam RAG & Feed |
| --- | --- | --- | --- | --- |
| 1 | `INT` | Regulasi & Panduan Internasional | `icao_annex`, `icao_document`, `international_standard`, `international_guidance_material` | Acuan dasar & pembanding harmonisasi (dipisahkan dari regulasi nasional mengikat). |
| 2 | `NAT` | Regulasi Nasional | `undang_undang`, `peraturan_pemerintah`, `peraturan_menteri_perhubungan`, `keputusan_menteri_perhubungan`, `keputusan_direktur_jenderal`, `peraturan_direktur_jenderal`, `surat_edaran`, `casr`, `manual_of_standard` | Otoritas hukum utama yang mengikat operasional bandar udara di Indonesia. |
| 3 | `COR` | Peraturan Korporat | Kebijakan, SK Direksi, Pedoman Korporat (*InJourney Airports / PT API*) | Penjabaran mandat korporat & tata kelola keselamatan/anggaran. |
| 4 | `APT` | Dokumen Bandar Udara (`CGK/WIII`) | AEP resmi, Aerodrome Manual, Surat Keputusan Lokal | Spesifik bandara (wajib filter `airportScope` & klasifikasi `L2–L4`). |
| 5 | `OPS` | Prosedur Operasional | SOP Internal, Instruksi Kerja, Prosedur Darurat | Panduan eksekusi langsung bagi regu PKP-PK. |
| 6 | `TEC` | Teknis & Pemeliharaan | Technical Manual, Technical Guidance, OEM Bulletin | Rujukan teknis peralatan, armada, dan bahan pemadam. |
| 7 | `TRN` | Pembelajaran & Referensi | Materi Edukasi Non-LMS, *Safety Bulletin*, Studi Kasus | Sumber utama kartu *Daily Knowledge Feed* (**bukan** sertifikasi `ARFF ACADEMY`). |

---

## 2. Status Keberlakuan 5 Dimensi & Grafik Relasi

Tetap mempertahankan `shared/documentLifecycle.ts` (tanpa duplikasi enum baru):
1. **Keamanan File (`fileSecurityStatus`):** `UPLOADED` → `QUARANTINED` → `CLEAN` / `INFECTED` / `BLOCKED`.
2. **Pemrosesan (`processingStatus`):** `NOT_STARTED` → `EXTRACTING` / `OCR_REQUIRED` → `PROCESSED`.
3. **Persetujuan (`approvalStatus5d`):** `DRAFT` → `SUBMITTED` → `UNDER_REVIEW` → `APPROVED` / `REJECTED`.
4. **Keberlakuan Regulasi (`validityStatus`):** `NOT_VERIFIED` · `NOT_YET_EFFECTIVE` · `ACTIVE` · `SUPERSEDED` · `REVOKED` · `EXPIRED` · `ARCHIVED`.
5. **Publikasi Pengetahuan (`publicationStatus`):** `NOT_PUBLISHED` → `READY_FOR_PUBLICATION` → `PUBLISHED` / `SUSPENDED` / `WITHDRAWN`.

**Relasi Berversi (`RelationshipType` di `shared/knowledgeTypes.ts`):**  
`SUPERSEDES` / `SUPERSEDED_BY`, `AMENDS` / `AMENDED_BY`, `REVOKES` / `REVOKED_BY`, `IMPLEMENTS`, `REFERENCES`, `RELATED_TO`.

**Aturan Wajib RAG & Sitasi:**
- Dokumen `SUPERSEDED`/`REVOKED`/`EXPIRED` **tidak boleh** disajikan sebagai ketentuan aktif tanpa penanda historis tegas (`isHistorical: true`).
- Dokumen `NOT_VERIFIED` atau `QUARANTINED` **diblokir** dari *Knowledge Feed* dan *AI Knowledge Assistant*.
- `relevanceScore` pencarian selalu dipisahkan dari otoritas hukum dokumen.

---

## 3. Monitoring Sumber Resmi & Regulatory Update Center

> **Prinsip Kepatuhan & Zero-Risk:** **TIDAK ADA** *automated web scraping* tanpa izin atau pemantauan jaringan langsung pada lingkungan `USD 0`.

### Alur Kerja *Passive-First Regulatory Monitoring* (Berbasis Verifikasi Manusia)
1. **Official Source Registry (Katalog Sumber):** Daftar URL & jadwal pemeriksaan manual resmi (mis. ICAO, JDIH Kemenhub, DJPU/Hubud, portal kebijakan internal) — disimpan sebagai metadata referensi, bukan crawler aktif.
2. **Change Intake & Staging:** Petugas regulasi mendaftarkan indikasi perubahan (nomor, tanggal terbit, tanggal efektif, tautan resmi, file/ringkasan).
3. **Version Diff & Impact Analysis:** Gunakan `ComparisonService` (`ADDED`, `MODIFIED`, `DELETED`, `RETAINED`, `RELOCATED`, `UNCLEAR`) + ringkasan dampak terhadap SOP/latihan/kesiapan.
4. **Maker-Checker Validation (SoD):** Status keberlakuan berubah menjadi `ACTIVE`/`SUPERSEDED`/`REVOKED` hanya setelah verifikasi independen manusia (menyelesaikan isu `REG-SYNC-01` secara bertahap lewat CR resmi).
5. **Auto-Queue ke Knowledge Feed:** Setiap pembaruan yang telah `APPROVED` & `PUBLISHED` menghasilkan *draft card* untuk **Daily Knowledge Feed**.

---

## 4. Rancangan *Daily Knowledge Feed* (Mobile-First, Scrollable)

| Elemen Kartu | Deskripsi & Sumber |
| --- | --- |
| `feedCardId` / `cardType` | `REGULATORY_UPDATE` · `ARTICLE_MICRO_DIGEST` · `SAFETY_INSIGHT` · `EXERCISE_SCENARIO_TIP` · `COMPLIANCE_BRIEF` |
| `hierarchyBadge` | Grup (`INT`/`NAT`/`COR`/`APT`/`OPS`/`TEC`/`TRN`) + nomor dokumen + `validityStatus` |
| `headline` & `tldrPoints` | Judul ringkas (≤ 90 karakter) + maks. 3 poin inti siap baca dalam 60–90 detik |
| `readTimeMinutes` | Estimasi durasi baca (1–5 menit) untuk jeda dinas |
| `sourceTrace` | `documentId`, `versionId`, `chunkIds[]`, `chapter`/`article`/`page`, `sha256Checksum` |
| `contentTier` | Pemisahan tegas `KETENTUAN_SUMBER` vs `ANALISIS_AI` vs `REKOMENDASI` |
| `confidentialityLevel` | `L1_PUBLIC`–`L4_CONFIDENTIAL` (difilter ketat sesuai peran & `airportScope`) |
| `quickActions` | `Simpan` · `Pelajari Sumber` · `Tanya AI` · `Kirim ke Document Studio` |
| `curationStatus` | `DRAFT` → `REVIEWED` → `PUBLISHED` → `ARCHIVED` (wajib SoD untuk konten regulasi) |
| `bookmarkState` | Koleksi pribadi pengguna (dipisahkan dari pustaka resmi korporat) |
