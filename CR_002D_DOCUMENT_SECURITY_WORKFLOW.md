# ARFF CORE — `CR-002D` Document Security Workflow

**Status:** Rancangan Alur (`Increment 0` — belum mengubah kode)

---

## 1. Alur Konseptual End-to-End

```text
[UPLOAD]
   │
   ▼
[FILE VALIDATION] ── gagal ──► HTTP 400 + Audit (Ditolak, tidak disimpan)
   │  (ukuran ≤ 50 MB, ekstensi allowlist, tanpa .pptx, MIME match, magic bytes)
   ▼
[CHECKSUM GENERATION (SHA-256)]
   │
   ▼
[QUARANTINE]  (status='quarantined', fileSecurityStatus='QUARANTINED', scanRecord=null)
   │           (prefix target masa depan: airports/CGK/quarantine/...)
   ▼
[MALWARE SCANNING]  (lock aktif, fileSecurityStatus='SCANNING')
   │
   ├──► CLEAN (+ valid docId/versionId/SHA-256 + audit wajib sukses)
   │       └──► fileSecurityStatus='CLEAN'
   │            └──► ELIGIBLE FOR CONTROLLED PROCESSING
   │                 (Extraction / OCR / Approval / Validity / Publication tetap terpisah!)
   │
   ├──► INFECTED
   │       └──► SECURITY HOLD (fileSecurityStatus='INFECTED' -> opsional 'BLOCKED')
   │            (Blokir total download, preview, ekstraksi, index, AI; eskalasi audit)
   │
   ├──► UNSCANNABLE (terenkripsi / password / korup / bomb)
   │       └──► REMAIN IN QUARANTINE / BLOCKED
   │
   └──► SCAN_FAILED / TIMEOUT / SCANNER_UNAVAILABLE
           └──► REMAIN IN QUARANTINE / SCAN_FAILED
                (Tanpa bypass; boleh retry terkontrol bila akar masalah selesai)
```

## 2. Sequence Diagram

```text
User          API/DocumentService       QuarantineStorage       ScanOrchestrator       ScannerAdapter       Audit/Firestore
 │                     │                        │                       │                    │                     │
 ├── POST upload ─────►│                        │                       │                    │                     │
 │                     ├─ validate file ───────►│                       │                    │                     │
 │                     ├─ compute SHA-256       │                       │                    │                     │
 │                     ├─ write object ────────►│                       │                    │                     │
 │                     ├─ set QUARANTINED + mandatory audit ──────────────────────────────────────────────────────►│
 │◄── 201 Quarantined ─┤                        │                       │                    │                     │
 │                     │                        │                       │                    │                     │
 ├── POST /scan ──────►├─ lock + verify RBAC    │                       │                    │                     │
 │  (documents.update) ├─ read + pre-SHA-256 ──►│                       │                    │                     │
 │                     ├─ execute scan ────────────────────────────────►├─ healthCheck() ───►│                     │
 │                     │                        │                       ├─ scanFile(buf) ───►│                     │
 │                     │                        │                       │◄── ScanResult ─────┤                     │
 │                     │◄─ outcome + verdict ───────────────────────────┤                    │                     │
 │                     ├─ post-SHA-256 verify ─►│                       │                    │                     │
 │                     ├─ update verdict + mandatory audit ───────────────────────────────────────────────────────►│
 │◄── scan outcome ────┤                        │                       │                    │                     │
```

## 3. Matriks Transisi Keamanan (`FileSecurityStatus` Kanonik `CR-002C`)

| Status Awal | Event / Trigger | Status Tujuan | Syarat Pengaman |
| --- | --- | --- | --- |
| *(Baru)* | Upload sukses | `QUARANTINED` | Validasi dasar & SHA-256 lulus; audit `document.upload` + `document.quarantine_assign` |
| `QUARANTINED` | Permintaan scan sah | `SCANNING` | Izin `documents.update`, cakupan `CGK`, lock aktif, SHA-256 cocok |
| `SCANNING` | Verdict `CLEAN` sah | `CLEAN` | `docId`, `versionId`, pre/post `SHA-256`, signature segar, audit wajib berhasil |
| `SCANNING` | Verdict `INFECTED` | `INFECTED` | Blokir penuh; eskalasi audit `document.scan_failed` |
| `SCANNING` | `TIMEOUT` / `SCAN_FAILED` / invalid response | `SCAN_FAILED` | Tetap terblokir; tidak pernah menjadi `CLEAN` |
| `SCANNING` | `SCANNER_UNAVAILABLE` / `UNSCANNABLE` | `QUARANTINED` | Tetap terblokir di karantina |
| `CLEAN` | Versi baru / `CHECKSUM_MISMATCH` / temuan retroaktif | `QUARANTINED` | Hapus `scanRecord`, audit `document.checksum_mismatch` / `document.quarantine_assign` |
| `INFECTED` / `QUARANTINED` / `SCAN_FAILED` | Keputusan blokir permanen | `BLOCKED` | Status terminal; tidak ada transisi keluar |

## 4. Kebijakan Larangan Akses Sebelum `CLEAN`
Seluruh operasi berikut **wajib ditolak (`HTTP 403 DOCUMENT_QUARANTINED` + audit `document.quarantine_blocked`)** selama status keamanan ≠ `CLEAN` atau checksum/scanRecord tidak valid:
- Download oleh pengguna biasa.
- Preview dokumen.
- Ekstraksi teks & OCR.
- Pengindeksan teks & publikasi pengetahuan.
- Ingesti AI, *RAG retrieval*, sitasi, dan perbandingan regulasi.
