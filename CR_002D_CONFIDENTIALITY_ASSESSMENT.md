# ARFF CORE — `CR-002D` Confidentiality & Data Protection Assessment

**Klasifikasi Baseline Teknis:** `L1_PUBLIC`, `L2_INTERNAL`, `L3_RESTRICTED`, `L4_CONFIDENTIAL` (*Draft — Pending Corporate Policy Validation*)  
**Organisasi:** PT Angkasa Pura Indonesia — Bandara Internasional Soekarno-Hatta (`CGK / WIII`)

---

## 1. Larangan Mutlak Pemrosesan Dokumen
- **Dilarang keras** mengirim dokumen `L2_INTERNAL`, `L3_RESTRICTED`, maupun `L4_CONFIDENTIAL` (termasuk dokumen *Belum Diklasifikasikan*) ke layanan pemindaian malware publik di internet (mis. portal pemindaian publik pihak ketiga).
- **Dilarang** menggunakan dokumen operasional perusahaan aktual selama pengujian pengembangan non-production; seluruh pengujian wajib memakai **data sintetis**.

## 2. Evaluasi Aspek Perlindungan Data

| Aspek | Persyaratan Desain `CR-002D` | Status / Gap Saat Ini |
| --- | --- | --- |
| **Data Residency** | Seluruh proses scanning & penyimpanan sementara berada di region yang disetujui organisasi (target `asia-southeast2` atau VPC internal korporat) | Region aktual Firebase/Storage **`PENDING VERIFICATION`** di Console |
| **Scanner Data Retention** | `0` retensi permanen konten dokumen di sisi scanner; scanner hanya menerima stream/bytes sementara untuk inspeksi | Wajib dituangkan dalam kontrak/konfigurasi Opsi A/C/D |
| **Temporary File Handling** | Utamakan pemindaian *in-memory stream*; jika file sementara tak terhindarkan, simpan di direktori privat terisolasi dengan izin ketat dan batas kuota | Belum diuji untuk engine scanner nyata |
| **Secure File Disposal** | Hapus file sementara segera pada blok `finally` (baik `CLEAN`, `INFECTED`, `ERROR`, maupun `TIMEOUT`) | Wajib diverifikasi pada Increment 3 & 5 |
| **Scanner Network Exposure** | Scanner **tidak boleh** terekspos ke internet publik; komunikasi wajib privat (loopback/VPC/mTLS/IAM service-to-service) | Tidak ada scanner aktif saat ini |
| **External Data Transfer** | Egress keluar hanya diizinkan ke server update signature resmi (mis. `freshclam`) melalui allowlist terkontrol — **bukan** pengiriman isi dokumen | Belum berlaku di preview |
| **Audit Logging Privacy** | `audit_logs` & `ScanResult` hanya mencatat metadata keamanan (ID, versi, SHA-256, verdict, versi engine/signature, duration, sanitized error, correlationId) — **tanpa isi file, token, atau kredensial** | Selaras dengan baseline `CR-002C` |
| **Corporate Confidentiality Validation** | Pemetaan resmi siapa yang boleh melihat/memindai dokumen `L3`–`L4` dan retensi file `INFECTED` untuk investigasi forensik SOC | Menunggu validasi Divisi Keamanan Informasi / Legal PT Angkasa Pura Indonesia |

## 3. Kesesuaian Opsi Scanner terhadap Klasifikasi `L1`–`L4`
- **`L1_PUBLIC` / `L2_INTERNAL`:** Opsi A (Corporate) atau Opsi C (Private Dedicated ClamAV); Opsi D hanya jika disetujui InfoSec/Legal.
- **`L3_RESTRICTED` / `L4_CONFIDENTIAL`:** **Hanya** Opsi A (Corporate SOC internal) atau Opsi C (dedicated private VPC tanpa retensi vendor).
