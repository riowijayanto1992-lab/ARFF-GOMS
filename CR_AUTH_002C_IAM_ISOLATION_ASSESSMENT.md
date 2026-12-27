# CR-AUTH-002C — Service Account & IAM Isolation Assessment (Increment 5)

**Status:** `PENDING APPROVAL` (evaluasi arsitektur saja — tidak ada perubahan IAM, pembuatan service account, maupun pembuatan key).

---

## 1. Kondisi Saat Ini (Lingkungan Preview Non-Produksi)
- **Identitas runtime preview:** `ais-sandbox@ais-asia-northeast1-cbcb7ed92a.iam.gserviceaccount.com`
- **Project target:** `gen-lang-client-0975147263` (`493811712022`)
- **Named Firestore Database:** `ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3`
- **Peran aktif:** `roles/datastore.user` (*Cloud Datastore User*) pada level proyek.

## 2. Evaluasi Risiko

| Dimensi Evaluasi | Kondisi Saat Ini | Tingkat Risiko (Jika Dipakai Produksi) |
|---|---|---|
| Project-level IAM scope | `roles/datastore.user` mencakup seluruh database Firestore dalam proyek `gen-lang-client-0975147263` | **Sedang–Tinggi** |
| Named database access scope | Belum dibatasi dengan *IAM Condition* khusus ke database `ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3` | **Sedang** |
| Cross-application access risk | Akun layanan `ais-sandbox@...` **dipakai bersama oleh seluruh aplikasi preview AI Studio** milik pengguna | **Tinggi untuk produksi / data korporasi** |
| Development & production isolation | Lingkungan *preview* saat ini terhubung ke database proyek yang sama | **Tinggi** bila kelak data korporasi disimpan di database ini |
| Least-privilege access | Sudah *least-privilege* untuk operasi DB (`roles/datastore.user`, bukan Owner/Editor) | **Rendah** (baik) |
| Corporate data protection | Tidak boleh mencampur data operasional korporasi di lingkungan *preview* bersama | **Tinggi** |

## 3. Rekomendasi Arsitektur IAM Produksi Terisolasi (Untuk Tahap Persetujuan Berikutnya)
1. **Pisahkan proyek GCP / Firebase** untuk **Non-Produksi (Staging/Preview)** dan **Produksi** (milik resmi organisasi PT Angkasa Pura Indonesia).
2. **Gunakan Dedicated Production Service Account** (mis. satu akun layanan khusus runtime Cloud Run ARFF CORE produksi — **tanpa service account key JSON**; gunakan *Workload Identity / attached runtime service account* dan ADC).
3. **Terapkan *least-privilege* + IAM Condition** pada proyek produksi: batasi `roles/datastore.user` hanya ke database produksi ARFF CORE (dan simpan secret seperti `SESSION_SECRET` di **Secret Manager**, bukan `.env`).
4. **Cabut peran *preview* (`ais-sandbox@...`)** di Google Cloud Console → IAM segera setelah pengembangan pratinjau pada proyek tersebut selesai atau sebelum data operasional korporasi masuk.
5. **Auditability:** Aktifkan Cloud Audit Logs (Data Access logs) pada proyek produksi agar setiap akses server-side terpantau terpisah dari identitas pengguna.

## 4. Prosedur Pencabutan IAM (Bila Diperlukan)
1. Buka Google Cloud Console → **IAM & Admin → IAM** pada proyek `gen-lang-client-0975147263`.
2. Cari principal `ais-sandbox@ais-asia-northeast1-cbcb7ed92a.iam.gserviceaccount.com`.
3. Hapus binding peran `Cloud Datastore User` (`roles/datastore.user`) lalu simpan. *(Catatan: setelah dicabut, server preview tidak lagi dapat mengakses Firestore pada proyek tersebut dan akan fail-closed di produksi / jatuh ke `DEVELOPMENT_MEMORY` di non-produksi.)*
