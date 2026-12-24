# STATUS KETERGANTUNGAN EKSTERNAL — ARFF-GOMS CGK

- **Sistem:** ARFF-GOMS CGK (`CGK/WIII`) — PT Angkasa Pura Indonesia
- **Tanggal Pemeriksaan:** 23 Desember 2026
- **Prinsip:** Tidak ada layanan eksternal berbayar, billing, deployment, maupun aktivasi yang dilakukan selama audit *read-only* ini.

---

## 1. Empat Komponen Eksternal Utama (`BLOCKED`)

| No | Komponen | Status | Kondisi Aktual & Bukti Kode | Prasyarat Pembukaan Blokir | Pemilik Keputusan |
|---:|---|---|---|---|---|
| 1 | **AI Provider (RAG Generatif)** | **BLOCKED** | `UnconfiguredAiProvider` (`server/services/aiProvider.ts:30-50`, `server/app.ts:67`), `isConfigured = false`, mengembalikan `BLOCKED_PROVIDER_APPROVAL_REQUIRED` dengan mode kutipan deterministik aman. Variabel `GEMINI_API_KEY` ada di environment platform namun **tidak dihubungkan**. Paket `@google/genai` terpasang di `package.json:17` namun tidak dipakai. | Persetujuan tertulis residensi data, kontrak enterprise, batas anggaran bulanan, API key server-only, uji benchmark `AI-001..010` & anti-halusinasi sitasi. | Project Owner, Legal & InfoSec |
| 2 | **Malware Scanner (Antivirus)** | **BLOCKED** | `malwareScanningEnabled: false` (`server/store/memoryStore.ts:74`); `knowledgeService.ts:159,248-286` melaporkan `BLOCKED_NOT_INTEGRATED` dan mengarantina otomatis setiap unggahan (`QUARANTINED`, `PENDING_INTEGRATION`) sehingga tidak masuk Knowledge Base aktif. | Pemilihan mesin pemindai (ClamAV / cloud scanner), integrasi Express + Storage, serta lulus uji file standar **EICAR** (status `INFECTED`, karantina, audit trail). | Tim Keamanan Informasi & Infrastruktur |
| 3 | **OCR Engine (Dokumen Pindai)** | **BLOCKED** | `ocrEngineStatus: 'BLOCKED_NOT_INSTALLED'` (`knowledgeService.ts:160`); cabang `OCR_REQUIRED` (`knowledgeService.ts:289-327`) tidak memalsukan teks dan mencatat `audit_logs` dengan `afterSnapshot`. | Pemilihan engine OCR (on-prem / cloud enterprise) untuk PDF pindai Bahasa Indonesia, uji dokumen tajam & buram (`LOW_QUALITY`), dan pencatatan audit. | Project Owner & Divisi ARFF |
| 4 | **Firebase Storage Rules** | **BLOCKED** | Draf lokal `/storage.rules` (77 baris) telah menyelaraskan 8 role `canUploadCgkDocuments()` dengan `shared/rbac.ts` & `firestore.rules:69-79`, batas `10 MB`, regex path/nama file, dan imutabilitas (`update, delete: if false`). **Belum dideploy di Firebase Console** (RPC `DeployRules` hanya men-deploy Firestore rules). **Gap tambahan:** `allow read` (`storage.rules:54-58`) belum memeriksa atribut `isRestricted`. | Penambahan validasi `isRestricted` (bila menyimpan dokumen terbatas di Storage), verifikasi dukungan cross-service `firestore.get()` untuk named DB `ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3` di Rules Playground, publikasi manual di Firebase Console, dan uji matriks akses negatif/positif. | Project Owner & Firebase Admin |

---

## 2. Ketergantungan Operasional & Tata Kelola Lainnya

| No | Komponen / Persyaratan | Status | Bukti Aktual | Tindakan yang Diperlukan |
|---:|---|---|---|---|
| 5 | **Cloud Firestore Server-Side IAM (`roles/datastore.user`)** | **BLOCKED** | Probe live `iam_permission_denied` untuk `ais-sandbox@ais-asia-northeast1-cbcb7ed92a.iam.gserviceaccount.com` pada `gen-lang-client-0975147263`. | Pemberian peran manual di IAM Console (lihat `ARFF-GOMS-LIVE-FIRESTORE-READINESS.md`). |
| 6 | **Token Revocation Check (`roles/firebaseauth.viewer`)** | **BLOCKED** | `verifyFirebaseIdToken()` (`server/firebase/admin.ts:82`) tidak memanggil `checkRevoked=true`. | Berikan `roles/firebaseauth.viewer` bila organisasi mewajibkan deteksi pencabutan token seketika. |
| 7 | **SMTP / Pengiriman Email Reset Password** | **BLOCKED** | `smtpDeliveryEnabled: false`; `SMTP_HOST`/`SMTP_USER`/`SMTP_PASS` berstatus `MISSING`. | Konfigurasi penyedia SMTP resmi atau pertahankan prosedur reset manual via System Administrator. |
| 8 | **Pengesahan Resmi Matriks RBAC** | **BLOCKED** | `isDraftGovernance: true` pada seluruh 10 role di `shared/rbac.ts` (18 izin: 15 dasar + 3 `exercises.*`). | Tinjauan dan tanda tangan pengesahan matriks kewenangan oleh Project Owner / pimpinan ARFF. |
| 9 | **Kontrol Versi Git & Backup/Rollback** | **NOT VERIFIED** | Direktori kerja saat ini bukan repositori Git. | Inisialisasi repositori Git terlindungi (branch protection, CI check) sebelum rilis operasional. |
