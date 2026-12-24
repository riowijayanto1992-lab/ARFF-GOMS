# 04 — Security & Rules Review

## 1. Kontrol Keamanan yang Diterapkan

- **Hashing Kata Sandi:** `crypto.scrypt` dengan salt acak 16-byte per pengguna dan perbandingan `crypto.timingSafeEqual`.
- **Sesi & Token:** Token Bearer opaque bertanda tangan HMAC-SHA256 menggunakan kunci dari `SESSION_SECRET` (atau fallback acak 32-byte di memori). Token disimpan di memori JS frontend (tidak pernah di `localStorage` atau `sessionStorage`).
- **Propagasi Hak Akses Segera:** Perubahan role, penangguhan akun, pencabutan allowlist, dan reset kata sandi langsung mencabut seluruh sesi aktif pengguna tersebut di server.
- **Perlindungan Privilege Escalation:** Perubahan role sendiri ditolak (`403 SELF_ROLE_CHANGE_FORBIDDEN`). Endpoint `PATCH /api/users/:uid` menggunakan skema Zod ketat yang membuang field `role`, `permissions`, `uid`, dan `airportScope`.
- **Isolasi Bandara (CGK Pilot):** Header `X-Airport-Code`, query `airportCode`, dan field `airportCode` pada body selain `CGK` langsung ditolak (`403 AIRPORT_SCOPE_DENIED`) dan dicatat ke audit log.
- **Audit Trail Immutable:** Tidak ada endpoint ubah/hapus. Permintaan `PUT`/`PATCH`/`DELETE` ditolak dengan `403 AUDIT_IMMUTABLE`. Field sensitif (`password`, `token`, `secret`, `apiKey`, `authorization`, `cookie`, `hash`, `salt`) disensor otomatis menjadi `[REDACTED]`.
- **Validasi File Dokumen:** Memeriksa ekstensi, kesesuaian MIME type, batas ukuran, dan *magic bytes* biner (PDF, PNG, JPEG, ZIP/OOXML, UTF-8 tanpa byte NUL/MZ/ELF). Jalur penyimpanan dibatasi menggunakan `path.posix.resolve` dan pemeriksaan prefix direktori.
- **Rollback Atomik:** Kegagalan penyimpanan blob, metadata, atau penulisan audit wajib saat unggah otomatis membatalkan langkah sebelumnya sehingga tidak ada file atau metadata yatim.

## 2. Tinjauan Draft Rules Firebase

- `firebase/firestore.rules.draft`: Default deny. Penulisan langsung dari client dinonaktifkan (`allow write: if false`) agar semua mutasi wajib melewati backend API untuk audit trail dan validasi bisnis.
- `firebase/storage.rules.draft`: Default deny. Akses langsung dari client dinonaktifkan sehingga unduhan/unggahan selalu melalui verifikasi otorisasi dan scope di backend.
- **Status:** DRAFT — belum diuji di Firebase Emulator dan belum di-deploy ke proyek Firebase mana pun.

## 3. Keterbatasan yang Didokumentasikan

1. **Malware Scanning:** Belum tersedia. Aplikasi tidak mengklaim file yang diunggah bebas malware.
2. **Email Delivery (SMTP):** Belum tersedia. Permintaan reset kata sandi hanya dicatat ke audit log; penetapan ulang dilakukan oleh System Administrator secara manual.
3. **Persistensi:** Adapter in-memory mereset data saat server dimulai ulang hingga dihubungkan ke Firebase Admin SDK / Firestore / Storage produksi.
