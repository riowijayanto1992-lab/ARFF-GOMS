# ARFF CORE — CR-002B METADATA DATA DICTIONARY
**Organisasi:** PT Angkasa Pura Indonesia — Bandara Internasional Soekarno-Hatta (`CGK / WIII`)  
**Target Entitas:** `RegulatoryDocument` (`/shared/knowledgeTypes.ts`)  
**Catatan Kompatibilitas:** Seluruh 11 bidang baru bersifat **opsional (`nullable`)**.

---

## Bidang Tambahan CR-002B
| Nama Field | Tipe | Wajib? | Default Legacy | Validasi / Aturan | Bagian Form |
|---|---|---|---|---|---|
| `documentGroup` | `DocumentGroupCode \| null` | Opsional | `null` (turunan via `LEGACY_CATEGORY_TO_GROUP`) | Salah satu dari `INT`, `NAT`, `COR`, `APT`, `OPS`, `TEC`, `TRN` | 2. Klasifikasi |
| `subCategory` | `string \| null` | Opsional | `null` | Wajib cocok dengan `documentGroup` (`400 INVALID_SUBCATEGORY`) | 2. Klasifikasi |
| `jurisdiction` | `string \| null` | Opsional | `null` | Teks bebas (maks. sesuai skema Zod) | 3. Penerbitan |
| `enactmentDate` | `string \| null` | Opsional | `null` | Format tanggal `YYYY-MM-DD` | 3. Penerbitan |
| `revisionNumber` | `string \| null` | Opsional | `null` | Teks singkat (mis. `Rev. 01`) | 4. Versi & Keberlakuan |
| `amendmentNumber` | `string \| null` | Opsional | `null` | Teks singkat (mis. `Amdt. 18`) | 4. Versi & Keberlakuan |
| `confidentialityLevel` | `ConfidentialityLevel \| null` | Opsional | `null` (`Belum Diklasifikasikan`) | Draf `L1_PUBLIC`, `L2_INTERNAL`, `L3_RESTRICTED`, `L4_CONFIDENTIAL`. `L3`/`L4` memaksa `isRestricted = true` | 5. Kerahasiaan |
| `documentOwner` | `string \| null` | Opsional | `null` | Nama/jabatan pemilik dokumen | 5. Kerahasiaan |
| `accountableUnit` | `string \| null` | Opsional | `null` | Unit organisasi akuntabel | 5. Kerahasiaan |
| `parentRegulationRef` | `string \| null` | Opsional | `null` | Nomor/judul regulasi induk | 6. Hubungan Dokumen |
| `pageCount` | `number \| null` | Opsional | `null` | Bilangan bulat positif (`>= 1`) | 4. Versi & Keberlakuan |

## Jejak Audit (`regulatory.register`)
Field baru pada `afterSnapshot`:
- `documentGroup`
- `subCategory`
- `confidentialityLevel`

## Penyimpanan Firestore
`stage2FirestoreSync.ts` menyimpan objek `RegulatoryDocument` secara utuh, dan `firestore.rules` tidak membatasi `hasOnly` pada koleksi `regulatory_documents`, sehingga penambahan 11 bidang opsional kompatibel tanpa migrasi skema.
