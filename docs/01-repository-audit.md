# 01 — Repository Audit & Compatibility Report

**Sistem:** ARFF-GOMS CGK (Stage 1 — System Foundation & Security)  
**Organisasi:** PT Angkasa Pura Indonesia — ARFF Division — Soekarno-Hatta International Airport (CGK / WIII)  
**Acuan:** ARFF-GOMS-SRS-FRS-001 — Version 1.0 — Stage 1

## 1. Existing Project Inventory (Sebelum Implementasi)

Saat audit awal dilakukan, workspace hanya berisi template starter `react-example` (React 19 + Vite 8 + TypeScript 7 + Express 4 + Tailwind CSS v4):

| File / Direktori | Status Awal | Keterangan |
| :--- | :--- | :--- |
| `package.json` | Ada (template) | `name: "react-example"`, React, Vite, Express, Lucide |
| `tsconfig.json` | Ada (template) | ES2022, `moduleResolution: "bundler"`, `noEmit: true` |
| `vite.config.ts` | Ada (template) | React plugin, Tailwind v4 plugin, asset copy hook |
| `index.html` | Ada (template) | Placeholder title/meta |
| `metadata.json` | Ada (template) | `name: ""`, `description: ""` |
| `src/App.tsx` | Ada (template) | `export default function App() { return <div></div>; }` |
| `src/main.tsx` | Ada (template) | Entry point React standard |
| `src/index.css` | Ada (template) | `@import "tailwindcss";` |
| `firebase.json` | Tidak ada | Tidak ada konfigurasi Firebase eksisting |
| `.firebaserc` | Tidak ada | Tidak ada project Firebase tertaut |
| `firestore.rules` | Tidak ada | Tidak ada production rules |
| `storage.rules` | Tidak ada | Tidak ada storage rules |
| Backend / API eksisting | Tidak ada | Tidak ada `server.ts` atau endpoint WHMS |
| Existing Tests | Tidak ada | Tidak ada test suite |

## 2. Catatan Kondisi Stop & Pengambilan Keputusan Otonom

Workspace **tidak** berisi repository WHMS/ARFF-GOMS eksisting maupun template Android Kotlin, melainkan template web kosong React/Vite/Express. Karena sesi ini berjalan dalam mode implementasi otonom tanpa pengguna interaktif maupun proyek Firebase eksternal:

1. Tidak ada data produksi yang disentuh atau dihapus.
2. Tidak ada proyek Firebase eksternal yang dibuat atau di-deploy secara otomatis.
3. Implementasi Tahap 1 dibangun sebagai Modular Monolith (React + TypeScript + Vite + Express) menggunakan **adapter persistensi in-memory** (`server/store/memoryStore.ts`) yang mencerminkan kontrak koleksi Firestore dan Firebase Storage.
4. Draft security rules disimpan terpisah sebagai file `.draft` di direktori `firebase/` untuk ditinjau sebelum diuji pada Firebase Emulator dan di-deploy.
5. Status akhir Tahap 1 ditetapkan secara jujur sebagai **PARTIALLY COMPLETED** hingga integrasi Firebase produksi, pemindai malware, layanan SMTP, dan persetujuan Project Owner selesai.

## 3. Database Compatibility Matrix

Karena belum ada koleksi produksi eksisting, skema berikut disiapkan agar mudah dipetakan ke koleksi Firestore saat migrasi:

| Koleksi Target | Primary Key | Implementasi Tahap 1 (Adapter) | Catatan |
| :--- | :--- | :--- | :--- |
| `users` | `uid` (string) | `MemoryStore.users` + `emailIndex` | Email tidak pernah menjadi satu-satunya primary key |
| `documents` | `documentId` | `MemoryStore.documents` | Metadata terpisah dari binary object |
| Storage Objects | `storagePath` | `MemoryStore.storageBlobs` | Jalur terbatas `airports/CGK/documents/{module}/{id}.{ext}` |
| `audit_logs` | `eventId` | `MemoryStore.auditEvents` | Append-only, immutable, tanpa API update/delete |
| `system_config` | `airportCode` | `MemoryStore.config` | Pilot aktif hanya `CGK` |
