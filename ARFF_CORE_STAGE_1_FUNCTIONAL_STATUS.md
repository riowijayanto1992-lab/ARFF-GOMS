# ARFF_CORE_STAGE_1_FUNCTIONAL_STATUS.md
## Status Integritas Fungsional Stage 1 — ARFF CORE

| Atribut | Nilai |
| --- | --- |
| Cakupan | Fondasi Sistem, Autentikasi, RBAC, Dokumen, Audit Trail, dan Modul Latihan |
| Basis Verifikasi | `tests/stage1.acceptance.test.ts` (51 tests), `tests/remediation.security.test.ts` (4 tests), `tests/waveA.security.test.ts` (13 tests) |
| Tanggal Verifikasi | 24 Desember 2026 |
| Perubahan Kode Stage 1 pada Increment 0–6 | **Tidak ada** (kecuali penyesuaian visual/teks presentasi UI) |

---

## Matriks Status 15 Fungsi Stage 1

| No | Fungsi Stage 1 | UI Availability | Backend / Service | Security / RBAC | Test Result | Status Aktual | Catatan |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Firebase Authentication (Google SSO) | COMPLETED | `/api/auth/firebase-session` | Token verification via Firebase Admin | PASS (unit/mocked seam & static) | **COMPLETED** | Pesan error allowlist di `authService.ts` masih menyebut `ARFF-GOMS CGK` (`ISS-VIS-01`) |
| 2 | Local Authentication (Email & Password) | COMPLETED | `/api/auth/login` | Break-glass disabled by default di produksi + CSRF (`G2-REV-04`) | PASS | **COMPLETED** | Aktif untuk dev/break-glass terotorisasi |
| 3 | Session Management | COMPLETED | HttpOnly cookie + `server_sessions` | `SESSION_SECRET` 256-bit fail-fast di prod (`G2-REV-02`) | PASS | **COMPLETED** | Revokasi sesi saat ubah peran/status terverifikasi |
| 4 | User Management | COMPLETED | `/api/users` (`userService.ts`) | `users.read`, `users.create`, `users.update` | PASS | **COMPLETED** | Form admin tetap menyediakan input UID Firebase Auth |
| 5 | UID-based User Identity | COMPLETED | `uid` primary key di Firestore & `MemoryStore` | Allowlist + isolasi akun | PASS | **COMPLETED** | Tidak diubah pada Increment 0–6 |
| 6 | Role-Based Access Control (RBAC) | COMPLETED | `shared/rbac.ts` (10 peran × 18 izin) | Validasi server-side & Firestore rules | PASS | **COMPLETED** | Pengesahan resmi matriks peran oleh manajemen masih menunggu persetujuan |
| 7 | Permission-Based Navigation | COMPLETED | Filter `can(...)` pada `AppShell.tsx` & `App.tsx` | Route guard backend + frontend | PASS | **PARTIALLY COMPLETED** | Tautan akses cepat `settings` di `DashboardPage.tsx` tampil `allowed: true`, sementara `App.tsx` membatasi `/settings` dengan `can('settings.read')` (`ISS-FUNC-02`) |
| 8 | Airport Scope Isolation | COMPLETED | `ACTIVE_AIRPORT_CODES = ['CGK']` | Middleware `authenticate.ts` & rules | PASS | **COMPLETED** | Multi-bandara siap secara arsitektur, saat ini aktif hanya `CGK / WIII` |
| 9 | Document Management | COMPLETED | `/api/documents` (`documentService.ts`) | `documents.read/upload/update/delete` | PASS (`DOC-T01..T11`) | **PARTIALLY COMPLETED** | Upload ke Firebase Storage di produksi menunggu aktivasi manual `storage.rules` (`ISS-INT-04`) |
| 10 | Document Version History | COMPLETED | Multi-versi di `documentService.ts` | Versi awal tetap tersimpan & dapat diunduh | PASS (`DOC-T09`) | **COMPLETED** | Teruji di non-production |
| 11 | Document Deletion Approval | COMPLETED | Workflow `deletion_requested` → `archived` / restore | Tanpa penghapusan permanen file historis | PASS (`DOC-T07`, `DOC-T10`, `DOC-T11`) | **COMPLETED** | Tercatat pada audit trail |
| 12 | Audit Trail | COMPLETED | `/api/audit` (`auditService.ts`), immutable | `audit.read`, ekspor CSV | PASS | **COMPLETED** | Nama file ekspor CSV masih `arff-goms-cgk-audit-*.csv` (`ISS-VIS-03`) |
| 13 | User Profile | COMPLETED (Dropdown) | Informasi akun dari `/api/auth/me` / Firebase user | Tidak ada halaman terpisah | PASS | **PARTIALLY COMPLETED** | Tidak ada rute `/profile` mandiri; informasi tampil di menu akun header (`ISS-FUNC-03`) |
| 14 | Logout | COMPLETED | `/api/auth/logout` + `signOut` | Pembersihan sesi server & state Stage 2 | PASS | **COMPLETED** | Terverifikasi pada `AppShell.tsx` & `DashboardPage.tsx` |
| 15 | Existing Navigation | COMPLETED | State router `src/App.tsx` | Gating per izin | PASS | **PARTIALLY COMPLETED** | Tautan akses cepat `/roles` di `DashboardPage.tsx` belum memiliki rute terpisah di `src/App.tsx` (redirect ke dasbor; matriks RBAC ada di `/settings`, `ISS-FUNC-01`) |

---

## Ringkasan Integritas Stage 1
- Seluruh suite keamanan & penerimaan Stage 1 (`51` test Stage 1 + `4` remediation + `13` Wave A = **`68` test**) **PASS** dengan `0 fail`.
- Tidak ditemukan regresi fungsional akibat penyempurnaan visual Increment 0–5.
- Kesiapan operasional penuh tetap menunggu: aktivasi manual `storage.rules`, SMTP email delivery (belum tersedia), pemindaian malware otomatis, dan pengesahan formal matriks RBAC.
