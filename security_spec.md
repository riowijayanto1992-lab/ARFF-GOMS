# Security Specification — ARFF-GOMS CGK Firestore Rules

## 1. Data Invariants

1. **Identitas Utama Berbasis UID:** Dokumen `/users/{uid}` wajib memiliki `uid == documentId`. Pengguna non-admin tidak boleh mengubah `role`, `airportScope`, `allowlisted`, `accountStatus`, `emailVerified`, `createdAt`, atau `createdBy`.
2. **Isolasi Pilot Bandara CGK:** Semua dokumen operasional (`/documents`), riwayat versi (`/documents/{docId}/versions`), audit log (`/audit_logs`), dan konfigurasi (`/system_config`) dibatasi secara ketat pada `airportCode == 'CGK'`.
3. **Immutability Audit Log:** Koleksi `/audit_logs/{eventId}` bersifat *append-only*. Operasi `update` dan `delete` selalu ditolak (`if false`) bahkan untuk System Administrator.
4. **Immutability Riwayat Versi:** Subkoleksi `/documents/{docId}/versions/{versionId}` bersifat *append-only*. Operasi `update` dan `delete` selalu ditolak (`if false`).
5. **Larangan Hapus Permanen Dokumen:** Penghapusan permanen `/documents/{docId}` selalu ditolak (`if false`). Dokumen hanya dapat beralih `active -> deletion_requested -> archived | active`.
6. **Integritas Temporal & Referensi:** Setiap `createdAt`/`timestamp` pada create dan `updatedAt` pada update wajib sama dengan `request.time`.

## 2. "Dirty Dozen" Attack Payloads

1. **Self-Role Escalation:** `UPDATE /users/{self}` dengan `{ role: "system_administrator" }` oleh `operational_officer` -> `PERMISSION_DENIED`.
2. **Shadow Field Injection:** `CREATE /documents/{id}` dengan tambahan field `isApproved: true` -> `PERMISSION_DENIED` (`hasOnly`).
3. **ID Poisoning:** `CREATE /documents/{1500_char_id}` -> `PERMISSION_DENIED` (`isValidId`).
4. **Identity Spoofing:** `CREATE /documents/{id}` dengan `ownerUid: "other_uid"` -> `PERMISSION_DENIED`.
5. **Airport Scope Escape:** `CREATE /documents/{id}` dengan `airportCode: "DPS"` -> `PERMISSION_DENIED`.
6. **Audit Tampering:** `UPDATE /audit_logs/{id}` oleh `system_administrator` -> `PERMISSION_DENIED`.
7. **Audit Deletion:** `DELETE /audit_logs/{id}` oleh `system_administrator` -> `PERMISSION_DENIED`.
8. **Version Tampering:** `UPDATE /documents/{docId}/versions/{vId}` -> `PERMISSION_DENIED`.
9. **Hard Document Delete:** `DELETE /documents/{docId}` oleh `system_administrator` -> `PERMISSION_DENIED`.
10. **State Shortcutting:** `UPDATE /documents/{docId}` langsung dari `active` ke `archived` tanpa `deletion_requested` oleh non-admin -> `PERMISSION_DENIED`.
11. **Unverified Email Admin Spoof:** `GET /users` dengan `email: "riowijayanto1992@gmail.com"` tetapi `email_verified: false` -> `PERMISSION_DENIED`.
12. **Client Timestamp Forgery:** `CREATE /audit_logs/{id}` dengan `timestamp` masa lalu -> `PERMISSION_DENIED` (`request.time`).
