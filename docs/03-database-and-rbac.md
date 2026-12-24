# 03 — Database Schema & RBAC Permission Matrix

## 1. Skema Data Minimum

### `users` (PK: `uid`)
`uid`, `displayName`, `email`, `department`, `position`, `role`, `airportScope[]`, `accountStatus` (`active` | `suspended` | `pending`), `emailVerified`, `allowlisted`, `passwordHash` (server-only, tidak pernah dikirim ke client), `createdAt`, `updatedAt`, `createdBy`, `updatedBy`, `lastLoginAt`.

### `audit_logs` (PK: `eventId`)
`eventId`, `actorUid`, `actorEmail`, `actorRole`, `airportCode`, `action`, `resourceType`, `resourceId`, `timestamp`, `result` (`SUCCESS` | `DENIED` | `FAILURE`), `correlationId`, `metadata` (tersensor), `beforeSnapshot`, `afterSnapshot`.

### `documents` (PK: `documentId`)
`documentId`, `documentName`, `documentType`, `moduleCode`, `airportCode`, `ownerUid`, `ownerName`, `storagePath`, `originalFileName`, `mimeType`, `fileSize`, `version`, `status` (`active` | `deletion_requested` | `archived`), `description`, `createdAt`, `updatedAt`, `deletionRequestedAt`, `deletionRequestedBy`, `deletionReason`.

## 2. Matriks RBAC (Rancangan Awal — Menunggu Persetujuan Organisasi)

| Role | Dashboard | Users | Roles | Audit | Documents | Settings |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| System Administrator | read | read, create, update, suspend | read, assign | read, export | read, upload, update, delete | read, update |
| Department Head | read | read | read | read, export | read, upload, update, delete | read |
| ARFF Supervisor | read | read | read | — | read, upload, update | read |
| Operational Officer | read | — | — | — | read, upload | — |
| Safety / Risk Officer | read | — | — | read | read, upload, update | — |
| Exercise Controller | read | — | — | — | read, upload, update | — |
| Evaluator | read | — | — | — | read, upload | — |
| Planning / Budget Officer | read | — | — | — | read, upload, update | — |
| Auditor | read | read | read | read, export | read | read |
| Management Viewer | read | — | — | — | read | — |
