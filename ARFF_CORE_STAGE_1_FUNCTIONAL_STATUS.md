# ARFF_CORE_STAGE_1_FUNCTIONAL_STATUS.md
## Status Integritas Fungsional Stage 1 — ARFF CORE (Post CR-001)

| Atribut | Nilai |
| --- | --- |
| Cakupan | Fondasi Sistem, Autentikasi, RBAC, Dokumen, Audit Trail, dan Modul Latihan |
| Basis Verifikasi | `tests/stage1.acceptance.test.ts` (51), `tests/remediation.security.test.ts` (4), `tests/waveA.security.test.ts` (13), `tests/cr001.acceptance.test.ts` (8) — **76 test Stage 1/keamanan/CR-001** (+ 8 Stage 2 = **84/84 PASS**) |
| Tanggal Verifikasi | 24 Desember 2026 |
| Perubahan pada CR-001 | `/roles` baca-saja, `/profile` baca-saja, penyelarasan `settings.read` pada akses cepat dasbor, konsistensi branding `ARFF CORE` pada error allowlist & CSV audit, optimasi aset |
| Status Stage 1 Secara Keseluruhan | **NOT YET PRODUCTION COMPLETE** (1 modul masih menunggu aktivasi produksi `storage.rules` & scanner malware) |

---

## Matriks Status 15 Fungsi Stage 1

| No | Fungsi Stage 1 | UI Availability | Backend / Service | Security / RBAC | Test Result | Status Aktual | Catatan |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Firebase Authentication (Google SSO) | COMPLETED | `/api/auth/firebase-session` | Token verification via Firebase Admin | PASS (unit/mocked seam & CR-001) | **COMPLETED** | Pesan error allowlist kini konsisten `ARFF CORE.` (`ISS-VIS-01` **RESOLVED**) |
| 2 | Local Authentication (Email & Password) | COMPLETED | `/api/auth/login` | Break-glass disabled by default di produksi + CSRF (`G2-REV-04`) | PASS | **COMPLETED** | Pesan error allowlist kini konsisten `ARFF CORE.` (`ISS-VIS-01` **RESOLVED**) |
| 3 | Session Management | COMPLETED | HttpOnly cookie + `server_sessions` | `SESSION_SECRET` 256-bit fail-fast di prod (`G2-REV-02`) | PASS | **COMPLETED** | Revokasi sesi saat ubah peran/status terverifikasi |
| 4 | User Management | COMPLETED | `/api/users` (`userService.ts`) | `users.read`, `users.create`, `users.update` | PASS | **COMPLETED** | Form admin tetap menyediakan input UID Firebase Auth |
| 5 | UID-based User Identity | COMPLETED | `uid` primary key di Firestore & `MemoryStore` | Allowlist + isolasi akun | PASS | **COMPLETED** | Tidak diubah pada CR-001 |
| 6 | Role-Based Access Control (RBAC) | COMPLETED | `shared/rbac.ts` (**10 peran × 18 izin**) | Validasi server-side & Firestore rules | PASS | **COMPLETED** | Draf resmi `ARFF_CORE_ROLE_PERMISSION_MATRIX.md` siap ditinjau PO (`ISS-DOC-02` **IN REVIEW**) |
| 7 | Permission-Based Navigation | COMPLETED | Filter `can(...)` pada `AppShell.tsx`, `App.tsx`, & `DashboardPage.tsx` | Route guard backend + frontend | PASS (CR-001) | **COMPLETED** | Akses cepat `settings` kini memakai `can('settings.read')` (`ISS-FUNC-02` **RESOLVED**) |
| 8 | Airport Scope Isolation | COMPLETED | `ACTIVE_AIRPORT_CODES = ['CGK']` | Middleware `authenticate.ts` & rules | PASS | **COMPLETED** | Multi-bandara siap secara arsitektur, saat ini aktif hanya `CGK / WIII` |
| 9 | Document Management | COMPLETED | `/api/documents` (`documentService.ts`) | `documents.read/upload/update/delete` | PASS (`DOC-T01..T11`) | **PARTIALLY COMPLETED** | Upload ke Firebase Storage di produksi menunggu aktivasi manual `storage.rules` (`ISS-INT-04`) & malware scanner (`ISS-INT-02`) |
| 10 | Document Version History | COMPLETED | Multi-versi di `documentService.ts` | Versi awal tetap tersimpan & dapat diunduh | PASS (`DOC-T09`) | **COMPLETED** | Teruji di non-production |
| 11 | Document Deletion Approval | COMPLETED | Workflow `deletion_requested` → `archived` / restore | Tanpa penghapusan permanen file historis | PASS (`DOC-T07`, `DOC-T10`, `DOC-T11`) | **COMPLETED** | Tercatat pada audit trail |
| 12 | Audit Trail | COMPLETED | `/api/audit` (`auditService.ts`), immutable | `audit.read`, ekspor CSV | PASS (CR-001) | **COMPLETED** | Nama file ekspor CSV kini `arff-core-cgk-audit-YYYY-MM-DD.csv` (`ISS-VIS-03` **RESOLVED**) |
| 13 | User Profile | COMPLETED (`/profile` Read-Only) | Data dari `AuthenticatedPrincipal` (`/api/auth/me`) | Terautentikasi; baca-saja | PASS (CR-001) | **COMPLETED** | Halaman `/profile` terhubung dari dropdown akun header (`ISS-FUNC-03` **RESOLVED**) |
| 14 | Logout | COMPLETED | `/api/auth/logout` + `signOut` | Pembersihan sesi server & state Stage 2 | PASS | **COMPLETED** | Terverifikasi pada `AppShell.tsx` & `DashboardPage.tsx` |
| 15 | Existing Navigation | COMPLETED | State router `src/App.tsx` | Gating per izin (`/roles`: `roles.read`) | PASS (CR-001) | **COMPLETED** | Rute `/roles` kini mengarah ke `RoleManagementPage` baca-saja (`ISS-FUNC-01` **RESOLVED** untuk navigasi; CRUD peran penuh tetap `BLOCKED`/di luar cakupan) |

---

## Ringkasan Integritas Stage 1 (Post CR-001)
- **Fungsi COMPLETED**: **14 / 15** *(naik dari 11 / 15 pada Increment 6)*.
- **Fungsi PARTIALLY COMPLETED**: **1 / 15** (#9 Document Management — menunggu aktivasi manual `storage.rules` & malware scanner).
- **Suite Otomatis**: **84 / 84 PASS**, `0 fail` (`76` baseline + `8` CR-001).
- **Verifikasi Manual Browser (`320px–1920px`)**: **`NOT TESTED`** (`ISS-VER-01`).
- **Catatan Penting**: Stage 1 **belum dinyatakan selesai penuh untuk produksi** selama `ISS-INT-04`, `ISS-INT-02`, `ISS-DOC-01`, `ISS-DOC-02`, dan `ISS-VER-01` masih terbuka.
