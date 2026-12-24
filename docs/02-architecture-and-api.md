# 02 — Architecture & API Documentation

## 1. Arsitektur Modular Monolith

```
Frontend (React + TypeScript + Vite)
  ├── src/api/client.ts       (Typed fetch client, Bearer token di memori JS)
  ├── src/context/            (AuthContext, ToastContext)
  ├── src/components/         (AppShell, ConfirmDialog, StatusText, dll.)
  └── src/pages/              (Login, Dashboard, Users, Audit, Documents, Settings, Operational)

Shared Contract (shared/)
  ├── types.ts                (Domain types, API response contracts)
  └── rbac.ts                 (10 roles, 15 granular permissions, helpers)

Backend (Node.js + Express, port 3000)
  ├── server/middleware/      (requestContext, authenticate, authorize)
  ├── server/security/        (password scrypt, HMAC tokens, fileValidation, sanitize)
  ├── server/services/        (auth, user, audit, document, config, notification)
  ├── server/routes/          (auth, user, rbac, audit, document, system)
  └── server/store/           (memoryStore — siap diganti adapter Firebase Admin)
```

## 2. Alur Autentikasi (10 Langkah SRS 4.2)

1. Pengguna mengirim `email` dan `password` ke `POST /api/auth/login`.
2. Backend mencari pengguna di indeks email -> `uid` dan memverifikasi hash `scrypt` secara *timing-safe*.
3. Pesan galat generik dikembalikan untuk email tidak terdaftar maupun kata sandi salah (mencegah enumerasi akun).
4. Middleware `authenticate` memverifikasi token Bearer HMAC-SHA256 pada setiap permintaan terlindungi.
5. Backend memeriksa `emailVerified === true`.
6. Backend memeriksa `allowlisted === true`.
7. Backend memeriksa `accountStatus === 'active'` (menolak `suspended` dan `pending`).
8. Backend mengambil `role` dan `permissions` langsung dari sumber tepercaya di server (bukan dari body request).
9. Backend memvalidasi `airportScope` memuat `CGK` dan menolak manipulasi `airportCode` lewat header/query/body.
10. Backend menerbitkan sesi revocable, mencatat event `auth.login`, dan mengembalikan principal.

## 3. Daftar Endpoint API

### Authentication (`/api/auth`)
- `GET /api/auth/status` — Status bootstrap dan identitas bandara pilot.
- `POST /api/auth/bootstrap` — Klaim satu kali System Administrator awal (terkunci setelah selesai atau jika `ARFF_ADMIN_PASSWORD` disetel).
- `POST /api/auth/login` — Login email/password, mengembalikan `{ token, expiresAt, user }`.
- `POST /api/auth/logout` — Mencabut sesi aktif di server dan mencatat audit.
- `GET /api/auth/me` — Mengembalikan profil & permission terbaru dari server.
- `POST /api/auth/password-reset-request` — Mencatat permintaan reset kata sandi (tanpa enumerasi akun).

### User Management (`/api/users`) — Memerlukan Bearer Token
- `GET /api/users` (`users.read`) — Daftar pengguna dengan filter `search`, `role`, `status`, `allowlisted`.
- `GET /api/users/:uid` (`users.read`) — Detail pengguna + jumlah referensi aktivitas audit.
- `POST /api/users` (`users.create`) — Otorisasi pengguna baru pada scope CGK.
- `PATCH /api/users/:uid` (`users.update`) — Ubah profil & allowlist (mengabaikan `role`/`permissions`/`uid` di body).
- `PATCH /api/users/:uid/role` (`roles.assign`) — Ubah role pengguna lain (menolak ubah role sendiri; mencabut sesi aktif target).
- `PATCH /api/users/:uid/status` (`users.suspend`) — Aktifkan atau tangguhkan (`suspended`) akun lain.
- `POST /api/users/:uid/reset-password` (`users.update`) — Reset kata sandi pengguna oleh administrator.

### RBAC (`/api/rbac`)
- `GET /api/rbac/roles` (`roles.read`) — Daftar 10 role dan 15 permission.

### Audit Trail (`/api/audit`)
- `GET /api/audit` (`audit.read`) — Daftar terpaginasi dengan filter `dateFrom`, `dateTo`, `actorUid`, `action`, `resourceType`, `result`, `search`.
- `GET /api/audit/export` (`audit.export`) — Ekspor CSV (dengan netralisasi formula spreadsheet).
- `GET /api/audit/:eventId` (`audit.read`) — Detail satu entri audit (termasuk before/after snapshot).
- `PUT/PATCH/DELETE /api/audit/:eventId` — Selalu ditolak dengan `403 AUDIT_IMMUTABLE` dan dicatat.

### Document Management (`/api/documents`)
- `GET /api/documents` (`documents.read`) — Daftar dokumen dengan filter `search`, `documentType`, `moduleCode`, `status`.
- `POST /api/documents` (`documents.upload`) — Unggah `multipart/form-data` (validasi ekstensi, MIME, ukuran, magic bytes, rollback atomik).
- `GET /api/documents/:documentId` (`documents.read`) — Detail metadata dokumen.
- `PATCH /api/documents/:documentId` (`documents.update`) — Ubah metadata dokumen.
- `GET /api/documents/:documentId/download` (`documents.read`) — Unduh/pratinjau (`?inline=true`) terotorisasi.
- `POST /api/documents/:documentId/deletion-request` (`documents.delete`) — Ajukan permintaan penghapusan (tidak menghapus file historis secara langsung).

### System (`/api/system`)
- `GET /api/system/health` — Pemeriksaan kesehatan layanan.
- `GET /api/system/dashboard` (`dashboard.read`) — Ringkasan dashboard nyata berbasis permission.
- `GET /api/system/config` (`settings.read`) — Konfigurasi pilot CGK & status modul.
- `PATCH /api/system/config` (`settings.update`) — Ubah kebijakan unggahan/sesi/verifikasi.
