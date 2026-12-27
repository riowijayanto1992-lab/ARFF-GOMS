# ARFF CORE — `CR-002D` Scanner Architecture & Abstraction Layer

**Status:** Rancangan Teknis (`Increment 0` — belum diimplementasikan)  
**Prinsip:** *Vendor-Neutral*, *Secure by Design*, *Fail-Closed*, *Backward-Compatible* terhadap `server/services/malwareScanner.ts`.

---

## 1. Perluasan Kontrak Netral-Vendor (`MalwareScannerAdapter`)

Rancangan ini **memperluas** (bukan mengganti secara destruktif) kontrak `MalwareScannerProvider` eksisting pada `server/services/malwareScanner.ts` agar tetap kompatibel dengan `CR-002C` dan seluruh `176` test yang sudah lulus.

### Operasi yang Diusulkan
| Operasi | Tujuan | Perilaku *Fail-Closed* |
| --- | --- | --- |
| `healthCheck(): Promise<ScannerHealth>` | Memeriksa kesiapan proses/service scanner & konektivitas | Return `UNAVAILABLE` / `DEGRADED` pada timeout/error (jangan melempar exception mentah) |
| `scanFile(request: ScanRequest): Promise<ScanResult>` | Memindai konten biner yang terikat ke `documentId`, `versionId`, dan `sha256Checksum` | Tidak pernah mengembalikan `CLEAN` bila engine gagal, timeout, checksum tidak cocok, atau signature kedaluwarsa |
| `getScannerStatus(): ScannerOperationalStatus` | Status operasional (`READY`, `DEGRADED`, `UNAVAILABLE`, `STALE_SIGNATURE`, `TEST_ONLY`) | Dipakai untuk monitoring & gerbang pra-scan |
| `getScannerVersion(): string` | Versi engine/adaptor (mis. `clamd 1.x` atau `corp-api-v1`) | Tercatat di `ScanResult` & audit |
| `getSignatureVersion(): string \| null` | Versi/tanggal basis data signature | Jika melebihi batas usia kebijakan (*stale*), scanner dianggap tidak memenuhi syarat (`SCANNER_UNAVAILABLE` / `DEGRADED`) |

*(Catatan kompatibilitas: `scan(request)` pada `MalwareScannerProvider` dapat tetap menjadi wrapper/alias menuju `scanFile(request)` selama masa transisi.)*

## 2. Struktur `ScanResult` yang Diusulkan

Seluruh bidang berikut **bebas isi dokumen, bebas kredensial, dan bebas raw PII**:

| Bidang | Tipe | Wajib | Keterangan |
| --- | --- | --- | --- |
| `scanId` | `string` | Ya | ID unik hasil pemindaian (`scan_<uuid>`) |
| `documentId` | `string` | Ya | Terikat ketat ke dokumen |
| `versionId` | `string` | Ya | Terikat ketat ke versi dokumen tertentu |
| `sha256Checksum` | `string` | Ya | Hash SHA-256 hex lowercase berkas yang dipindai |
| `verdict` | `ScannerVerdict` | Ya | Lihat `CR_002D_SECURITY_VERDICT_MODEL.md` |
| `scannerId` | `string` | Ya | Identitas adaptor/penyedia (bukan kredensial/endpoint rahasia) |
| `scannerVersion` | `string` | Ya | Versi engine scanner |
| `signatureVersion` | `string \| null` | Ya | Versi & tanggal signature DB |
| `scanStartedAt` | `string` (ISO-8601) | Ya | Waktu mulai pemindaian |
| `scanCompletedAt` | `string` (ISO-8601) | Ya | Waktu selesai pemindaian |
| `processingDurationMs` | `number` | Ya | Durasi pemrosesan dalam milidetik |
| `sanitizedErrorCode` | `string \| null` | Ya | Kode error tersanitasi (tanpa stack trace / isi file) |
| `auditCorrelationId` | `string` | Ya | Menghubungkan langsung ke event `audit_logs` |

## 3. Arsitektur Adaptor Berlapis

```text
DocumentService / RegulatoryService / SopService
        │
        ▼
  ScanOrchestrator (Fail-Closed Runner)
   ├─ assertScannerSafeForEnvironment()
   ├─ Pre-scan SHA-256 check & lock
   ├─ Signature freshness & healthCheck()
   ├─ Timeout guard + bounded concurrency
   ├─ Post-scan SHA-256 re-verification
   └─ Mandatory audit write (rollback jika gagal)
        │
        ▼
  MalwareScannerAdapter (Vendor-Neutral Interface)
   ├─ UnconfiguredScannerAdapter  (Default Non-Prod & Prod tanpa scanner nyata)
   ├─ CorporateSecurityAdapter    (Opsi A — jika disetujui & tersedia)
   ├─ ClamAvServiceAdapter        (Opsi B/C — worker/service privat terpisah)
   ├─ ManagedScannerAdapter       (Opsi D — hanya bila billing & legal disetujui)
   └─ SyntheticTestAdapter        (Opsi E — isTestOnly=true, diblokir di luar test)
```

## 4. Guardrail Keamanan Utama
- Tidak ada log yang mencatat `buffer`, potongan teks dokumen, API key, token, atau URL bertanda tangan.
- Timeout per file wajib dapat dikonfigurasi (default saat ini `5000 ms`; untuk file hingga `50 MB` perlu penyesuaian terukur saat *real scanner* dipilih).
- `UnconfiguredScannerAdapter` selalu gagal tertutup (`QUARANTINED`, `SCANNER_UNAVAILABLE`) dan tidak pernah memalsukan `CLEAN`.
