# ARFF CORE — Authentication Baseline Freeze (`AUTH-FREEZE V1.0`)

**Organisasi:** PT Angkasa Pura Indonesia  
**Bandar Udara:** Bandara Internasional Soekarno-Hatta (`CGK / WIII`)  
**Aplikasi:** ARFF CORE  
**Status Freeze:** **`FROZEN — NON-PRODUCTION`**  
**Baseline Sebelumnya:** `CR-AUTH-002C` (*Accepted With Conditions*, `171/171 PASS`)  
**Tanggal Pembekuan:** 26 Desember 2026  
**Production Readiness:** **`NOT READY`** (*Production Deployment: `NOT AUTHORIZED` · Billing Activation: `NOT AUTHORIZED`*)

---

## 1. Komponen Baseline yang Dibekukan
- **Metode Autentikasi:** Google SSO via Firebase Authentication (login kata sandi lokal dihapus permanen).
- **Otorisasi Terpusat:** RBAC **`10 peran × 18 izin`** (`shared/rbac.ts`, baseline teknis — pengesahan formal manajemen tetap *deferred*), allowlist wajib (`requireAllowlist: true`), verifikasi email wajib (`requireEmailVerification: true`), isolasi bandara **`CGK`**.
- **Provisioning Administrator Awal:** Terkontrol berbasis `INITIAL_ADMIN_UID` dengan kunci atomik **`system_bootstrap/CGK`** (`locked: true`, `lockReason: reconciled_existing_admin`, direkonsiliasi sekali dan terverifikasi **`NO-OP`** saat diulang).
- **Integritas Administrator Registry:** Koleksi `users/{uid}`, marker `admins/{uid}` (tepat 3 field sesuai `firestore.rules`), dan sentinel `system_bootstrap/CGK` konsisten; `claimBootstrapLockAtomic` kini menulis keempat dokumen termasuk `audit_logs` dalam **satu transaksi atomik**.
- **Persistensi Server-Side:** Named Cloud Firestore **`ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3`** pada proyek **`gen-lang-client-0975147263`** (`PERSISTENT_FIRESTORE`, mode `firebase`), *fail-closed* mutlak di `NODE_ENV=production`.
- **Manajemen Sesi:** Cookie `arff_session` (`HttpOnly; Secure; SameSite=None; Partitioned`), tanda tangan HMAC-SHA256 (`SESSION_SECRET` terverifikasi aktif di runtime), TTL `480` menit, CSRF protection, revokasi & logout.
- **UX Pesan Kesalahan:** Formal Bahasa Indonesia, *anti-enumeration*, bebas kebocoran informasi internal (`shared/authErrors.ts`).
- **Jejak Audit:** `audit_logs` persisten (`53` dokumen termasuk `1` event historis `auth.bootstrap` dan `1` event rekonsiliasi sentinel `admin.action` dengan `metadata.requestedEventAlias: "auth.bootstrap_sentinel_reconciled"` dan `historicalBootstrapFabricated: false`).
- **Verifikasi Kualitas Final:** **`176/176 PASS`** (`25.53s`, `12` file uji), `tsc --noEmit` **`0 error`**, `vite build` **`PASS`**.

## 2. Kondisi yang Masih Terbatas (`BLOCKED` / `NOT TESTED` / `DEFERRED`)
1. Firestore Emulator (`BLOCKED` — Java runtime tidak tersedia).
2. Firebase Admin Auth API `getUser`/`listUsers` (`BLOCKED` — Identity Toolkit nonaktif di proyek *preview*).
3. Produksi terpisah, *dedicated production service account*, `STRICT_SECRET_FAIL_FAST`, dan publikasi manual Security Rules (`DEFERRED` / `NOT TESTED` — lihat `AUTH_FREEZE_V1_PRODUCTION_BLOCKERS.md`).
4. Pengesahan formal manajemen atas matriks RBAC `10 × 18` (`DEFERRED`).

## 3. Aturan Perubahan Setelah Freeze
Setiap perubahan terhadap alur Google SSO, pengelolaan sesi, RBAC `10 × 18`, `system_bootstrap/CGK`, koleksi `admins`, atau konfigurasi persistensi wajib melalui **Change Request tertulis dan persetujuan Project Owner**.
