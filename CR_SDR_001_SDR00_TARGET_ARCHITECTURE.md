# ARFF CORE — CR-SDR-001
## DELIVERABLE 3: TARGET ARCHITECTURE (`SDR-00`)

Mengikuti persis dua diagram referensi Project Owner:
- **`public/assets/aistudio/mermaid-diagram_46779c2c.png`** — *Target System Architecture*
- **`public/assets/aistudio/mermaid-diagram__1__38780971.png`** — *Mobile-First User Journey*

---

## 1. Diagram Arsitektur Target (Selaras Referensi Owner)

```text
                        ┌──────────────────────┐
                        │      ARFF CORE       │
                        │ (5 Domain Dashboard) │
                        └──────────┬───────────┘
                                   ▼
                   ┌───────────────────────────────┐
                   │    Verified Knowledge Base    │
                   │ (INT/NAT/COR/APT/OPS/TEC/TRN) │
                   └───────┬───────────────┬───────┘
                           │               │
                           ▼               ▼
         ┌─────────────────────────┐   ┌──────────────────────────┐
         │ Central AI Intelligence │   │ Regulatory Update Center │
         │         Engine          │   │ (Version/Diff/Status)    │
         │ (RAG + Governance Gate) │   └────────────┬─────────────┘
         └──┬─────┬────────┬────┬──┘                ▼
            │     │        │    │      ┌──────────────────────────┐
            │     │        │    │      │   Daily Knowledge Feed   │
            │     │        │    │      │ (Mobile-First Scrollable)│
            │     │        │    │      └────────────┬─────────────┘
            ▼     ▼        ▼    ▼                   │
   ┌────────┐ ┌────────┐ ┌─────────────────┐ ┌────────────────────┐
   │Exercise│ │Safety  │ │  AI Knowledge   │ │Planning & Compliance│
   │ Intell.│ │& Risk  │ │    Assistant    │◄┤    Intelligence    │
   │(AEP)   │ │Intell. │ │ (RAG + Sitasi)  │ │(Inc.06-08 + AEP10) │
   └───┬────┘ └───┬────┘ └────────┬────────┘ └─────────┬──────────┘
       └──────────┴───────────────┴──────────┬─────────┘
                  (termasuk jalur langsung Central AI)
                                             ▼
                             ┌───────────────────────────────┐
                             │      AI Document Studio       │
                             │ (Template + Editable Export)  │
                             └───┬───────┬───────┬───────┬───┘
                                 ▼       ▼       ▼       ▼
                               [PDF]   [XLSX]  [PPTX]  [DOCX]
```

### Prinsip Arsitektur Kunci
1. **Single Verified Source of Truth:** Semua jawaban AI, *Daily Knowledge Feed*, dan dokumen keluaran hanya boleh menarik sumber dari `Verified Knowledge Base` (lolos karantina, validasi 5 dimensi, dan pembatasan `L1–L4` + cakupan bandara).
2. **Zero Silent Hallucination:** Setiap output wajib memisahkan `KETENTUAN_SUMBER` (kutipan terverifikasi), `ANALISIS_AI`, `REKOMENDASI`, dan `BELUM_TERVERIFIKASI` (reuse `InformationTier` di `shared/knowledgeTypes.ts`).
3. **Human-in-the-Loop Governance:** Persetujuan konten regulasi, publikasi *Knowledge Feed*, dan pengesahan dokumen resmi tetap memakai *maker-checker* (SoD) + audit trail.
4. **Adapter-Based AI & Studio:** *Central AI Intelligence Engine* memakai interface `AiProvider` yang dapat berjalan 100% deterministik pada **`USD 0`** (`DeterministicTemplateProvider`) dan siap beralih ke LLM yang disetujui Owner tanpa menulis ulang domain.
5. **Passive Ecosystem Ports:** Kontrak pasif ke `ARFF ACADEMY`, `WHMS`, `AVIS` (dan kelak `NEXUS`/`FORGE` bila spesifikasi tersedia) tetap *offline-by-default* (`networkCallsAllowed: false`).

---

## 2. Mobile-First User Journey (Selaras Diagram 1 Owner)

Dirancang khusus untuk **personel PKP-PK saat jeda dinas (mobile 360–430 px, satu jempol, hemat kuota, zero beban admin)**:

1. **Buka ARFF CORE** → langsung menuju beranda ringkas dengan *Daily Knowledge Feed* & pencarian cepat (tanpa formulir kompleks).
2. **Scroll Knowledge Feed** → kartu vertikal *micro-learning* (label kategori `INT`/`NAT`/`COR`/`SOP`, estimasi baca 1–3 menit, badge status keberlakuan `ACTIVE` / `REVISED` / `SUPERSEDED`).
3. **Temukan Topik Menarik** → ketuk kartu topik (mis. perubahan pasal, *safety bulletin*, ringkasan ICAO/PR-DJPU, studi kasus latihan).
4. **Baca Ringkasan** → *TL;DR* 3 poin, dampak operasional PKP-PK, dan indikator `Terverifikasi` / `Draf`.
5. **Pelajari Regulasi** → buka pasal terkait lengkap dengan hierarki dokumen induk/turunan & riwayat versi/perbandingan.
6. **Diskusi dengan AI** → ketuk *"Tanya AI tentang topik ini"* (konteks otomatis terikat pada sumber yang sedang dibaca + sitasi klik-buka).
7. **Empat Aksi Nilai Tambah (1 Ketukan):**
   - **Simpan Pengetahuan** → bookmark/koleksi pribadi (*offline-friendly*, tanpa mengganggu pustaka resmi).
   - **Buat Presentasi** → kirim konteks ke *AI Document Studio* → draf `.pptx` editable untuk briefing regu.
   - **Buat Kajian** → kirim konteks ke *AI Document Studio* → draf `.docx` editable (telaahan staf/rekomendasi teknis).
   - **Buat Dokumen** → kirim konteks ke *AI Document Studio* → matriks `.xlsx` atau ringkasan cetak `.pdf`.

---

## 3. Lapisan Keamanan, Kepatuhan & Performa

- **RBAC & Airport Scope:** Layered RBAC + filter `airportScope` + kerahasiaan `L1–L4` diterapkan sebelum retrieval chunk (mencegah *data leakage* di prompt RAG maupun *Knowledge Feed*).
- **Prompt Injection Defense:** Pertahankan `PROMPT_INJECTION_PATTERNS` di `knowledgeService.ts` dan sanitasi output sebelum dirender ke preview atau file OOXML/PDF.
- **Disiplin Bundle (`< 500 kB` Eager JS+CSS):** Seluruh fitur berat (*Document Studio*, *AI Assistant*, *Exercise Intelligence*, generator `PPTX`/`DOCX`/`XLSX`/`PDF`) wajib di-*code-split* (`lazy import`) agar waktu muat *mobile* tetap cepat.
