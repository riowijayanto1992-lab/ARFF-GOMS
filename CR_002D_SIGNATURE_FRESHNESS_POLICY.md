# ARFF CORE — `CR-002D` Signature Freshness Policy

**Status:** Baseline Teknis Non-Production (`shared/scannerContract.ts`) — *belum menjadi kebijakan resmi organisasi*.

---

## 1. Konstanta Kebijakan Awal (Configurable)
- **`SIGNATURE_WARNING_TTL_HOURS = 12`**
- **`SIGNATURE_MAX_AGE_HOURS = 24`**

## 2. Evaluasi (`evaluateSignatureFreshness`)
| Kondisi Usia Signature | Status | Warning? | Boleh Clearance? | Dampak |
| --- | --- | --- | --- | --- |
| `< 12 jam` | **`FRESH`** | Tidak | Ya | Memenuhi syarat signature |
| `>= 12 jam && < 24 jam` | **`WARNING`** | **Ya** | Ya *(dengan flag warning)* | Dicatat `signatureWarning: true` untuk tindak lanjut update |
| `>= 24 jam` | **`STALE`** | Ya | **Tidak** | Verdict `STALE_SIGNATURE` → tetap `QUARANTINED` |
| `null` / tidak valid / `> 5 menit` masa depan | **`UNKNOWN`** | Ya | **Tidak** | Verdict `STALE_SIGNATURE` → tetap `QUARANTINED` |

## 3. Provider Tanpa Signature Database Tradisional
Untuk provider modern yang tidak memakai file signature tradisional, `executeOrchestratedScan()` mewajibkan `capabilities.supportsSecurityAttestation === true` **dan** `health.attestationVerified === true`. Jika tidak terpenuhi, hasil ditolak *fail-closed* (`SIGNATURE_ATTESTATION_MISSING` → `QUARANTINED`).

## 4. Dampak Apabila Signature Stale / Unknown
Dokumen **tetap `QUARANTINED`**; seluruh operasi *download*, *preview*, ekstraksi, pengindeksan pengetahuan, dan ingesti AI ditolak tanpa pengecualian otomatis.
