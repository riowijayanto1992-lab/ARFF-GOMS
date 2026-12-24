# STAGE 2 AI PROVIDER ASSESSMENT — ARFF-GOMS CGK

**Status Persetujuan:** **BLOCKED — PROVIDER APPROVAL REQUIRED**  
**Prinsip Tata Kelola:** Tidak ada langganan berbayar, kunci API produksi, atau pemanggilan LLM eksternal yang diaktifkan tanpa persetujuan tertulis Project Owner.

---

## 1. Status Implementasi Saat Ini
- Dependensi `@google/genai` (`^2.4.0`) sudah ada di `package.json`, namun **belum disetujui dan belum dihubungkan** ke pemanggilan produksi modul Knowledge Assistant.
- Aplikasi mengimplementasikan antarmuka abstraksi `AiProvider` (`server/services/aiProvider.ts`) dengan mode default `UnconfiguredAiProvider`.
- Saat pengguna mengajukan pertanyaan pada `/api/knowledge/query`, sistem tetap menjalankan autentikasi, CSRF, filter scope `CGK`, retrieval terotorisasi dari chunk terverifikasi, deteksi bukti tidak mencukupi, deteksi konflik sumber, dan **verifikasi sitasi**, lalu mengembalikan jawaban terstruktur berbasis kutipan sumber (`KETENTUAN SUMBER`) disertai label eksplisit bahwa **sintesis AI generatif berstatus `BLOCKED — Persetujuan Penyedia AI Diperlukan`**.

---

## 2. Perbandingan Kandidat Penyedia AI & Vector Search

| Kriteria | Opsi A: Google Gemini (Vertex AI / Enterprise) | Opsi B: Azure OpenAI (Region Asia Tenggara) | Opsi C: Model Self-Hosted (vLLM / Open-Weights) |
|---|---|---|---|
| Kemampuan Bahasa Indonesia | Sangat baik untuk regulasi teknis & formal | Sangat baik | Bervariasi (tergantung ukuran model & tuning) |
| Kapasitas Konteks Dokumen | Besar (memadai untuk multi-pasal regulasi) | Besar | Terbatas oleh kapasitas GPU internal |
| Kompatibilitas Embedding | Native (`text-embedding-*`) | Native (`text-embedding-3-*`) | Terbuka (BGE / E5 multilingual) |
| Residensi Data & Kepatuhan | Vertex AI mendukung pemilihan region (mis. `asia-southeast1`/`asia-southeast2` sesuai ketersediaan layanan) | Region Singapura/Indonesia (jika tersedia) | Penuh di infrastruktur internal PT Angkasa Pura Indonesia |
| Kebijakan Data / Retensi | Enterprise terms (data tidak dipakai melatih model) | Enterprise terms | Kontrol penuh internal |
| Kompleksitas Operasional | Rendah–Sedang | Rendah–Sedang | Tinggi (butuh GPU, patching, HA) |
| Estimasi Biaya | Pay-per-token (perlu kuota anggaran & approval) | Pay-per-token (perlu kuota anggaran & approval) | CapEx/OpEx server GPU tetap tinggi |

*Catatan:* Estimasi biaya per kueri dan biaya pengindeksan aktual **belum dicantumkan sebagai angka pasti** karena bergantung pada kontrak enterprise, volume halaman dokumen regulasi CGK, dan tarif resmi penyedia pada saat persetujuan.

---

## 3. Prasyarat Sebelum Aktivasi Live AI Provider
1. Persetujuan tertulis Project Owner & unit Keamanan Informasi / Legal PT Angkasa Pura Indonesia terkait **pemrosesan & residensi data dokumen regulasi**.
2. Penetapan batas anggaran bulanan, rate limit per pengguna, dan logging metadata token (tanpa menyimpan konten sensitif berlebihan).
3. Konfigurasi kunci API **hanya di server environment** (dilarang menggunakan prefix `VITE_*`).
4. Evaluasi benchmark akurasi sitasi pada korpus uji regulasi PKP-PK CGK (minimal `AI-001` sampai `AI-010`).
5. Penyelesaian aktivasi **malware scanning** dan **OCR** agar seluruh dokumen PDF hasil pindai dapat masuk ke Knowledge Base secara aman.
