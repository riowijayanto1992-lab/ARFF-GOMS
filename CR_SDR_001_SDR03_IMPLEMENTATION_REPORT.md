# ARFF CORE — CR-SDR-001 · SDR-03
## Implementation Report — Knowledge Feed & Mobile Experience

- **Tanggal:** 2026-12-31
- **Change Request:** `CR-SDR-001` — `SDR-03: Knowledge Feed & Mobile Experience`
- **Keputusan Owner:** `SDR-02: ACCEPTED WITH CONDITIONS` · `SDR-03: APPROVED`
- **Lingkungan:** `LOCAL SYNTHETIC ONLY — USD 0`
- **Status Kesiapan Produksi:** `BLOCKED` (`SDR-04–14: NOT AUTHORIZED`)

---

## 1. Tujuan & Prinsip Desain (`From Scrolling to Learning`)

Modul **Knowledge Feed & Mobile Experience (SDR-03)** dibangun secara terisolasi untuk menjadikan ARFF CORE pusat bacaan harian personel PKP-PK saat standby, tanpa mengubah UI aktif (`src/App.tsx`), router aktif (`server/app.ts`), `shared/rbac.ts`, `package.json`, maupun berkas frozen sebelumnya.

Prinsip utama:
- **Anti-Distraksi / Non-LMS:** Tanpa likes, followers, komentar sosial, infinite scrolling (feed terbatas dengan batas `SDR_FEED_MAX_ITEMS_PER_PAGE = 20` dan penutup daftar bacaan harian), maupun sertifikasi formal.
- **Pelabelan Jujur:** Seluruh konten sintetis berlabel jelas; tidak ada regulasi, fakta, atau referensi resmi yang dikarang.
- **Pelestarian Identitas Visual & 5 Domain Dashboard Existing:** Mempertahankan palet korporat ARFF CORE (`#0B1F3A`, `#102A43`, `#164E78`, `#008B8B`, `#00C8C8`), tipografi (`Plus Jakarta Sans`, `Public Sans`, `IBM Plex Mono`), serta lima domain dashboard existing:
  1. `Regulasi & Pustaka Pengetahuan`
  2. `Manajemen Latihan Darurat`
  3. `Keselamatan & Manajemen Risiko`
  4. `Anggaran & Perencanaan Operasional`
  5. `Audit Kesiapsiagaan & Kepatuhan`

---

## 2. Reuse Read-Only `SDR-01` & `SDR-02`

- `shared/sdrRegulatoryArchitecture.ts` (tier, normative nature, verification status, confidentiality gate).
- `shared/sdrRegulatoryUpdateCenter.ts` (handover terverifikasi & digest SDR-02).
- `server/services/sdr/sdrRegulatoryService.ts` (`sdr01ReusedRecordsCount: 8` read-only).
- `server/services/sdr/sdrUpdateCenterService.ts` (`sdr02HandoverReadyCount: 1` read-only).

---

## 3. Sepuluh Kategori & Aksi Konten

### Sepuluh Kategori
1. `Regulation Update` (`regulation_update`)
2. `Regulation Explained` (`regulation_explained`)
3. `Daily Knowledge` (`daily_knowledge`)
4. `Did You Know?` (`did_you_know`)
5. `Technical Insight` (`technical_insight`)
6. `Aviation Safety` (`aviation_safety`)
7. `Lessons Learned` (`lessons_learned`)
8. `Emergency Scenario` (`emergency_scenario`)
9. `Recommended Reading` (`recommended_reading`)
10. `Weekly Knowledge Digest` (`weekly_knowledge_digest`)

Setiap kartu wajib memiliki: `title`, `summary`, `sourceLabel`/`sourceUrl`, `publishedDate`, `verificationStatus`, `estimatedReadMinutes`, dan `relatedContentIds`.

### Status Aksi
| Aksi | Status | Keterangan |
|---|---|---|
| `Baca Selengkapnya` | `AVAILABLE` | Membuka modal pembaca lengkap beserta daftar bacaan terkait |
| `Simpan` | `AVAILABLE` | Bookmark pribadi per UID pengguna (tanpa likes/followers) |
| `Lihat Referensi` | `AVAILABLE` | Menampilkan jejak sumber `SDR-01`/`SDR-02` dan URL referensi pasif |
| `Tanya AI` | **`COMING SOON`** | Menunggu otorisasi RAG / Generative AI (`SDR-04–14`) |
| `Buat PPTX` | **`COMING SOON`** | Menunggu persetujuan dependency & fase Document Studio (`SDR-04–14`) |

---

## 4. Tata Kelola, Keamanan & Preview Mobile-First

- **Hard Guards:** Blokir `enableLikes`/`enableFollowers` (`403 SOCIAL_FEATURE_FORBIDDEN`), `isFormalCertification` (`403 FORMAL_CERTIFICATION_FORBIDDEN`), dokumen internal CGK (`403 INTERNAL_CGK_DOCUMENT_BLOCKED`), automated scraping (`403 AUTOMATED_SCRAPING_BLOCKED_PASSIVE_ONLY`), dan konten non-sintetis (`400 NON_SYNTHETIC_BLOCKED`).
- **Lifecycle & SoD:** `DRAFT → SUBMITTED → APPROVED → PUBLISHED` (`REJECTED`/`ARCHIVED`), pembuat/pengaju dilarang menyetujui konten sendiri (`403 SOD_VIOLATION`).
- **Layered RBAC:** `hasSdrFeedCapability` tanpa mutasi `shared/rbac.ts` dan tanpa proxy `documents.delete`; cakupan bandara & filter `L1–L4`.
- **Audit & Integritas:** SHA-256 tamper detection, atomic audit rollback saat gagal tulis audit wajib, ekspor CSV aman (`nosniff`).
- **Isolated Mobile-First Preview (`sdr-knowledge-feed-preview.html`):** Vertical feed terbatas, filter kategori horizontal 10 kategori, featured content, pencarian, bookmark (`Tersimpan`), bottom navigation mobile (`Feed`, `Kategori`, `Simpan`, `5 Domain`), **Light/Dark Mode**, serta tata letak responsif 360–430 px, tablet, dan desktop dengan metadata editorial tanpa pill-soup.

---

## 5. Daftar Berkas Baru Terisolasi (9 Berkas)

1. `shared/sdrKnowledgeFeed.ts`
2. `server/services/sdr/sdrKnowledgeFeedSeed.ts`
3. `server/services/sdr/sdrKnowledgeFeedRepository.ts`
4. `server/services/sdr/sdrKnowledgeFeedService.ts`
5. `server/routes/sdrKnowledgeFeedRoutes.ts`
6. `sdr-knowledge-feed-preview.html`
7. `src/pages/sdr/sdrKnowledgeFeedPreviewMain.tsx`
8. `src/pages/sdr/SdrKnowledgeFeedPreview.tsx`
9. `tests/crSdr001.sdr03.knowledgeFeed.test.ts`

Zero mutasi UI aktif · zero dependency baru · zero AI API aktual · zero scraping · zero data internal CGK · zero live DB mutation · zero deployment.
