# 05 — Administrator Manual (Stage 1)

## 1. Aktivasi Awal System Administrator

1. **Melalui Antarmuka (First-Run Claim):** Jika variabel lingkungan `ARFF_ADMIN_PASSWORD` tidak disetel, buka halaman login ARFF-GOMS CGK. Isi nama lengkap, email korporat, jabatan, dan kata sandi (minimal 8 karakter), lalu klik **Aktifkan System Administrator & Masuk**. Formulir ini otomatis dikunci setelah administrator pertama dibuat.
2. **Melalui Variabel Lingkungan Server:** Setel `ARFF_ADMIN_EMAIL` dan `ARFF_ADMIN_PASSWORD` pada konfigurasi secrets server sebelum menjalankan aplikasi. Nilai `ARFF_ADMIN_PASSWORD` selalu mengesampingkan klaim awal.

## 2. Otorisasi & Pengelolaan Pengguna

- Buka menu **User Management** -> klik **Otorisasi Pengguna**.
- Isi data identitas, pilih role awal (dari 10 role rancangan), tetapkan kata sandi awal, dan pastikan opsi **Email terverifikasi** serta **Allowlist aktif** sesuai kebutuhan.
- Klik **Kelola** pada baris pengguna untuk:
  - Memperbarui profil, status verifikasi email, atau mencabut allowlist.
  - Menetapkan role baru (otomatis mencabut sesi aktif pengguna tersebut).
  - Menetapkan ulang kata sandi (sampaikan kata sandi baru melalui kanal internal aman).
  - Menangguhkan (`Suspend`) atau mengaktifkan kembali akun dengan alasan yang tercatat di audit log.

## 3. Audit Trail

- Buka **Audit Trail** untuk menyaring aktivitas berdasarkan tanggal, UID/email aktor, aksi, tipe resource, atau hasil (`SUCCESS`, `DENIED`, `FAILURE`).
- Klik **Inspeksi** untuk melihat `correlationId`, metadata, serta *before/after snapshot*.
- Klik **Ekspor CSV** (memerlukan izin `audit.export`) untuk mengunduh laporan audit.

## 4. Document Management

- Buka **Document Management** untuk mengunggah, mencari, mempratinjau (PDF/gambar/teks), mengunduh, atau mengubah metadata dokumen.
- Gunakan ikon hapus untuk mengajukan **Deletion Request** beserta alasan. File historis tidak dihapus permanen secara otomatis.
