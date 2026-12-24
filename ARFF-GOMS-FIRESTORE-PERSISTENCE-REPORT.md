# LAPORAN PERSISTENSI FIRESTORE — ARFF-GOMS CGK (POST STAGE 2)

**Proyek Firebase:** `gen-lang-client-0975147263`  
**Database ID:** `ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3`  
**Service Account Runtime Preview:** `ais-sandbox@ais-asia-northeast1-cbcb7ed92a.iam.gserviceaccount.com`  
**Tanggal Laporan:** 2026-12-23

---

## 1. Status Faktual Persistensi Saat Ini

| Lingkungan / Mode | Status | Bukti |
| :--- | :--- | :--- |
| **Kode Adaptor Server-Side (`Stage2FirestoreSync`)** | **SIAP & TERUJI** | Uji `DB-001..010` menggunakan `FakeFirestoreDb` lulus 100% (tulis, hidrasi lintas restart, sesi aktif, HTTP 503 saat gagal tulis). |
| **Koneksi Live Cloud Firestore Admin SDK** | **BLOCKED (IAM)** | `GET /api/auth/status` mengembalikan `persistenceMode: "in-memory-local-adapter"` karena peran `roles/datastore.user` belum dikonfirmasi aktif untuk `ais-sandbox@ais-asia-northeast1-cbcb7ed92a.iam.gserviceaccount.com`. |
| **Modul Tahap 1 & Latihan Darurat (Client Firebase SDK)** | **TERHUBUNG** | Menggunakan koleksi Firestore yang sudah ada; mutasi latihan & kehadiran kini menulis `audit_logs` secara atomik (`writeBatch` / `runTransaction` — `INC2-005`). |

---

## 2. Koleksi Firestore Tahap 2 & Sesi Server

Seluruh koleksi berikut dikonfigurasi sebagai **server-only via Firebase Admin SDK** (akses klien langsung ditolak oleh `firestore.rules`) dan tercatat di `firebase-blueprint.json`:

1. `/regulatory_documents/{documentId}`
2. `/regulatory_documents/{documentId}/versions/{versionId}`
3. `/regulatory_relationships/{relationshipId}`
4. `/sop_documents/{sopId}`
5. `/sop_documents/{sopId}/versions/{versionId}`
6. `/sop_documents/{sopId}/approvals/{approvalId}`
7. `/processing_jobs/{jobId}`
8. `/knowledge_chunks/{chunkId}`
9. `/knowledge_publications/{publicationId}`
10. `/ai_conversations/{conversationId}`
11. `/ai_conversations/{conversationId}/messages/{messageId}`
12. `/ai_citations/{citationId}`
13. `/regulatory_analyses/{analysisId}`
14. `/regulatory_analyses/{analysisId}/change_items/{changeId}`
15. `/knowledge_feedback/{feedbackId}`
16. `/audit_logs/{eventId}` *(append-only)*
17. `/server_sessions/{tokenHash}` *(baru — menyimpan sesi backend `HttpOnly` agar bertahan saat server restart; sesi kedaluwarsa/revoked dilewati saat hidrasi)*

---

## 3. Penjaminan Konsistensi & Penanganan Kegagalan

- **Awaited Write pada Mutasi Tahap 2:** Middleware `flushStage2Writes` di `server/app.ts` menunggu seluruh penulisan Firestore (`flushPendingWrites()`) selesai sebelum mengirim respons HTTP `200/201` pada metode `POST/PUT/PATCH/DELETE` di `/api/regulatory`, `/api/sop`, dan `/api/knowledge`.
- **Error Eksplisit (Anti-Silent Failure):** Bila penulisan ke Firestore gagal saat mode `firebase` aktif, server mengembalikan **HTTP `503 PERSISTENCE_WRITE_FAILED`** (terverifikasi pada uji `DB-001..010` menggunakan injeksi kegagalan `fakeDb.failNextWrite = true`).
- **Idempotensi:** Penulisan dokumen menggunakan ID deterministik melalui `.doc(id).set(...)` sehingga pengulangan tidak menimbulkan duplikasi record.
- **Pemulihan Lintas Restart:** Uji `DB-001..010` membuat instance `MemoryStore` dan Express baru di atas `FakeFirestoreDb` yang sama dan memverifikasi bahwa dokumen regulasi, versi, SOP, persetujuan SOP, job pemrosesan, chunk pencarian, dan **cookie sesi aktif** tetap utuh setelah restart.
- **Atomisitas Audit Latihan (`INC2-005`):** `src/firebase/dataService.ts` sekarang menyertakan penulisan `audit_logs` dalam `writeBatch` (untuk `createExercise` & `updateExercise`) dan `runTransaction` (untuk `recordAttendance` & `updateAttendance`).

---

## 4. Langkah yang Diperlukan dari Project Owner untuk Membuka Blokir Live

Agar mode server beralih otomatis dari `in-memory-local-adapter` ke `firebase` pada restart server berikutnya:

1. Buka Google Cloud Console -> IAM pada proyek **`gen-lang-client-0975147263`**.
2. Berikan peran **`roles/datastore.user`** (*Cloud Datastore User*) kepada service account:  
   `ais-sandbox@ais-asia-northeast1-cbcb7ed92a.iam.gserviceaccount.com`
3. Restart server aplikasi, lalu periksa `GET /api/system/persistence-status` (dengan akun admin) untuk memastikan `firestoreConnected: true` dan `mode: "firebase"`.

---

## 5. Item yang Masih Diantrekan

- **`INC2-003`:** Entitas evaluasi pasca-latihan / After-Action Review (AAR) pada modul Manajemen Latihan Darurat tetap berada di luar cakupan remediasi P0/P1 dan akan dijadwalkan terpisah.
