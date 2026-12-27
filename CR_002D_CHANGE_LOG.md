# ARFF CORE — `CR-002D` Increment 1–2 Change Log

**Biaya Tambahan:** `USD 0` · **Dependency npm Baru:** `0` · **Mutasi Live DB/Storage:** `0` · **Restart Server:** Tidak dilakukan

---

## 1. Berkas Baru
| Berkas | Tujuan |
| --- | --- |
| `shared/scannerContract.ts` | Kontrak netral-vendor (`ScannerVerdict`, `ScannerCapabilities`, `ScannerHealthStatus`, `ScannerConfiguration`, `ScanRequest`, `ScanResult`, `ScannerError`), kebijakan freshness `12h`/`24h`, mapping verdict → canonical `FileSecurityStatus`, kebijakan retensi `30`/`365` & *legal hold* |
| `server/services/syntheticMalwareScanner.ts` | `SyntheticMalwareScannerAdapter` terisolasi (`isTestOnly=true`, `provenance='SYNTHETIC_TEST'`, blokir mutlak di produksi, zero network) |
| `tests/cr002d.malwareFoundation.test.ts` | `30` pengujian keamanan otomatis (`MAL-001` s.d. `MAL-030`) |
| `docs/archive/pre-cr-002d-inc1-2-snapshot/` | Snapshot rollback `.bak` + `MANIFEST.json` (SHA-256) |

## 2. Berkas Dimodifikasi (Minimal & Backward-Compatible)
| Berkas | Perubahan |
| --- | --- |
| `shared/documentLifecycle.ts` | Menambahkan `UNSCANNABLE`, `STALE_SIGNATURE`, dan `CHECKSUM_MISMATCH` ke `MalwareScanOutcome` |
| `server/services/malwareScanner.ts` | Menambahkan `MalwareScannerAdapter`, `ScannerProviderRegistry`, `sanitizeScannerErrorCode`, `toLegacyScanRecord`, `executeOrchestratedScan`; memperluas `UnconfiguredMalwareScanner` agar memenuhi `MalwareScannerAdapter`; mempertahankan `executeFailClosedScan` lama |
| `server/services/documentService.ts` | Menambahkan re-verifikasi SHA-256 *post-scan* di `scanVersion()` untuk membatalkan clearance jika blob berubah selama scanning |
| `package.json` | Menambahkan `tests/cr002d.malwareFoundation.test.ts` ke skrip `"test"` (total `13` file uji) |

## 3. Tidak Diubah
`AUTH-FREEZE V1.0`, Google SSO, Persistent Firestore, RBAC `10×18`, `system_bootstrap/CGK`, `admins`, `audit_logs` live, `storage.rules`, `firestore.rules`, IAM, billing, UI/UX, dan `CR-002E`.
