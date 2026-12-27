# CR-AUTH-002B — Firestore Cost & Performance Assessment

- **Database Target:** `ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3` (**named database**, *bukan* `(default)`)
- **Region Database:** `UNKNOWN` (belum dapat diverifikasi dari file konfigurasi lokal; wajib dicek manual di Firebase Console)
- **Billing Status:** `NOT AUTHORIZED` (tidak ada aktivasi *billing* pada `CR-AUTH-002B`)

---

## 1. Pemisahan Fakta Harga vs Estimasi vs Belum Diketahui

### `VERIFIED PRICING` (Fakta Umum Resmi)
- **Free tier Firestore Standard/Enterprise umumnya hanya berlaku untuk database `(default)` per proyek** (jangan mengasumsikan *named database* otomatis memperoleh kuota gratis penuh kecuali terkonfirmasi pada edisi & konsol proyek aktual).
- Penagihan Firestore dihitung berdasarkan jumlah **reads**, **writes**, **deletes**, **storage (GiB/bulan)**, dan **network egress**, dengan tarif bervariasi per region (mis. `nam5`, `asia-southeast2`, `asia-northeast1`).
- Catatan khusus edisi: AI Studio memprovisikan database berbasis kuota gratis harian pada ekosistem AI Studio (**50k read units / 40k write units**), namun status proyek `gen-lang-client-0975147263` saat ini masih **`UNVERIFIED`**.

### `UNKNOWN COST`
- Tarif pasti per 100k operasi untuk region aktual database (region belum terverifikasi).
- Kelayakan kuota gratis pada *named database* `ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3` apabila proyek ditingkatkan ke Blaze/standard GCP.
- Biaya *network egress* lintas region apabila Cloud Run dan Firestore tidak berada pada region yang sama.
- Biaya Cloud Storage untuk berkas biner dokumen besar & pemindaian malware pihak ketiga (belum aktif).

### `ESTIMATED COST` (Ilustrasi Operasional Non-Binding)

**Asumsi Penggunaan Per Pengguna Aktif / Hari (22 hari kerja/bulan):**
- Login & validasi sesi: `2` write (`server_sessions`, `users.lastLoginAt`) + `2` audit write + `5` read.
- Aktivitas operasional harian (baca dokumen/regulasi/latihan): `40` read, `5` write, `5` audit write.
- *Cold start hydration* backend (diasumsikan 2×/hari, dibatasi *bounded limits* CR-AUTH-002B): `~450` read per *cold start* (`~900` read/hari total proyek, **tidak** tumbuh linear dengan total histori!).
- Total asumsi/pengguna/hari: **`~45 reads`** dan **`~14 writes`**.
- Ilustrasi tarif referensi *Standard regional* (estimasi kasar konservatif, **bukan tagihan resmi**): `~$0,06 / 100k reads`, `~$0,18 / 100k writes`, storage `<1 GiB` (`~$0,18 / GiB-bulan`).

| Skenario Pengguna Aktif | Est. Reads / Hari | Est. Writes / Hari | Est. Reads / Bulan (22 hari) | Est. Writes / Bulan (22 hari) | Estimasi Biaya Operasi/Bulan (tanpa free tier named DB) | Status |
| ---: | ---: | ---: | ---: | ---: | ---: | :--- |
| **10 pengguna** | ~1.350 | ~140 | ~29.700 | ~3.080 | **~$0,02 – $0,50 / bln** | `ESTIMATED COST` |
| **50 pengguna** | ~3.150 | ~700 | ~69.300 | ~15.400 | **~$0,07 – $1,00 / bln** | `ESTIMATED COST` |
| **100 pengguna** | ~5.400 | ~1.400 | ~118.800 | ~30.800 | **~$0,13 – $2,00 / bln** | `ESTIMATED COST` |
| **250 pengguna** | ~12.150 | ~3.500 | ~267.300 | ~77.000 | **~$0,30 – $5,00 / bln** | `ESTIMATED COST` |
| **500 pengguna** | ~23.400 | ~7.000 | ~514.800 | ~154.000 | **~$0,59 – $10,00 / bln** | `ESTIMATED COST` |

*Rentang atas menyertakan buffer storage metadata, index overhead, lonjakan query pencarian, serta toleransi restart/redeploy ekstra.*

---

## 2. Dampak Positif Optimasi `CR-AUTH-002B`

1. **Bounded Startup Hydration:** Membatasi `audit_logs` (`200`), `documents` (`200`), `versions/doc` (`20`), sehingga biaya *cold start* tetap konstan (**O(1) bounded**) meskipun histori mencapai puluhan ribu entri.
2. **Lazy Historical Loading:** `fetchAuditEventById` dan `fetchDocumentVersions` hanya membaca saat diminta pengguna.
3. **Pengendalian Sesi:** `server_sessions` hanya menghidrasi sesi aktif yang belum dicabut/kedaluwarsa.
4. **Rekomendasi Biaya Selanjutnya:** Samakan region Cloud Run dengan region Firestore, aktifkan *budget alert* (mis. USD 5 / USD 10) sebelum meningkatkan ke *Blaze plan*, dan pertimbangkan TTL policy pada `server_sessions` kedaluwarsa.
