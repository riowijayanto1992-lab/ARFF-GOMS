# CR-AUTH-002C — Baseline Report (Increment 0)

**Organisasi:** PT Angkasa Pura Indonesia  
**Bandar Udara:** Bandara Internasional Soekarno-Hatta (`CGK / WIII`)  
**Aplikasi:** ARFF CORE  
**Change Request:** `CR-AUTH-002C` — Authentication & Persistence Final Hardening  
**Lingkungan:** Non-Produksi (`NODE_ENV=development` dengan persistensi cloud aktif)  
**Produksi:** `NOT AUTHORIZED`  

---

## 1. Status Baseline Live (Read-Only, Tanpa Restart)

| Komponen | Nilai / Kondisi Aktual | Status |
|---|---|---|
| Firebase Project ID | `gen-lang-client-0975147263` | `PASS` |
| Named Firestore Database | `ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3` | `PASS` |
| `GET /api/system/health` → `persistenceState` | `PERSISTENT_FIRESTORE` | `PASS` |
| `GET /api/system/health` → `persistenceStatus` | `firebase` | `PASS` |
| `GET /api/system/health` → `sessionSecretConfigured` | `true` | `PASS` |
| `GET /api/auth/status` → `authMethod` | `google_sso` | `PASS` |
| `GET /api/auth/status` → `bootstrapRequired` | `false` | `PASS` |
| `GET /api/auth/status` → `initialAdminProvisioningConfigured` | `true` | `PASS` |
| `GET /api/auth/status` → `persistenceMode` | `firebase` | `PASS` |
| `system_config/CGK` | Ada (`requireAllowlist: true`, `requireEmailVerification: true`, `sessionTtlMinutes: 480`, `multiAirportEnabled: false`) | `PASS` |
| `users` | `1` dokumen (`system_administrator`, `active`, `allowlisted: true`, `airportScope: ['CGK']`, `0` duplikat email) | `PASS` |
| `admins` registry | `1` dokumen (seluruhnya cocok dengan `users`) | `PASS` |
| `audit_logs` | `51` dokumen aktual (`auth.bootstrap: 1`, `auth.login: 41`, `auth.access_denied: 6`, `auth.logout: 3`) | `PASS` |
| `system_bootstrap/CGK` | Belum tersedia (`exists: false`, `locked: false`) | `PENDING APPROVAL` |
| Centralized RBAC | `10` peran × `18` izin (utuh, tidak diubah) | `PASS` |
| Automated Test Baseline (sebelum edit) | `161/161 PASS` (10 file test) | `PASS` |

## 2. Snapshot Rollback
- **Lokasi:** `docs/archive/pre-cr-auth-002c-snapshot/`
- **Berkas dicadangkan (SHA-256 terverifikasi di `MANIFEST.json`):**
  1. `server__store__stage2FirestoreSync.ts.bak` (`server/store/stage2FirestoreSync.ts`)
  2. `src__context__AuthContext.tsx.bak` (`src/context/AuthContext.tsx`)
  3. `package.json.bak` (`package.json`)
- **Berkas baru yang dihapus jika rollback:** `shared/authErrors.ts`, `tests/crAuth002c.hardening.test.ts`.
- Tanpa secret, token, maupun data operasional Firestore.

## 3. Kepatuhan Kontrol Eksekusi
- Tidak melakukan restart server otomatis.
- Tidak menghapus atau mengubah data Cloud Firestore aktif.
- Tidak menampilkan nilai `SESSION_SECRET`, `INITIAL_ADMIN_UID`, token, maupun kredensial.
