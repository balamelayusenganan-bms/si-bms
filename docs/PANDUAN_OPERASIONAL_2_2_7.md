# SI-BMS 2.2.7 — User & Access Management
Bala Melayu Senganan · 29 Desember 2026  
Satu Tanah • Satu Darah • Satu Hati

## Penyiapan Admin Utama
1. Cadangkan Supabase. Jalankan migration_2_2_7.sql setelah 2.2.6. Push ZIP ke GitHub; tunggu deployment Cloudflare Pages sukses. Tidak perlu membuat proyek baru atau secret baru jika fungsi akun Bala sudah bekerja.
2. Buka https://si-bms.pages.dev, login Admin Utama. Sidebar → **Manajemen Akun Pengurus**. Pusat tata kelola → Hak akses akun juga mengarah ke modul baru.
3. Akun pengurus yang sudah diberi peran pada versi lama tampil otomatis. Jangan membuat ulang. Admin Utama ditandai Dilindungi. Akun pribadi Bala tidak tampil dalam daftar ini.

## Membuat tiga akun operasional
1. Klik **Buat akun pengurus**.
2. Isi nama, email login unik, peran (Ketua Umum / Sekretaris / Bendahara), dan tautan Bala jika tersedia. Koordinator Bidang memerlukan bidang jika kelak diaktifkan; belum perlu membuat akun koordinasi sekarang.
3. Isi password awal unik dan konfirmasi (minimal 12 karakter, huruf besar, kecil, angka dan simbol; maksimum 72 byte). Email internal yang tidak menerima surat dapat dipakai sebagai identitas login jika valid; pemulihan melalui Admin, bukan email. Gunakan alamat yang Anda berwenang gunakan.
4. Klik Buat akun. Pastikan notifikasi berhasil dan daftar menampilkan status Aktif.
5. Sampaikan email dan password awal lewat pesan pribadi; jangan berbagi di grup. Login melalui halaman yang sama dengan pengurus lain, menggunakan email (bukan nomor KTA). Pengurus dapat mengubah password sendiri melalui Keamanan akun.
6. Uji peran: Sekretaris → Register & cetak identitas; Bendahara → Buku kas & bank; Ketua Umum → Antrean persetujuan. Panduan operasional tiap akun tetap tersedia.

## Akun Auth lama
- Akun yang telah diberikan peran: muncul otomatis; klik Ubah untuk isi nama atau relasi Bala.
- Akun yang dahulu hanya dibuat di Supabase Authentication, belum mempunyai peran: klik Tautkan akun Auth lama, masukkan email tepat, pilih peran; akun berstatus perlu reset/nonaktif. Reset password dan Aktifkan. Tidak boleh menautkan akun Admin Utama atau Bala.
- Bila pembuatan belum terkonfirmasi: Muat ulang daftar. Jangan membuat akun ganda. Bila email sudah ada di Auth tetapi tidak tercatat, gunakan alur Tautkan akun Auth lama.

## Perubahan dan keamanan
- **Ubah:** nama, peran, bidang, relasi Bala. Perubahan peran/bidang mencabut hak sesi lama; login ulang. Penautan hanya referensi, bukan penetapan jabatan resmi.
- **Reset password:** isi password baru dan konfirmasi. Password lama tidak bisa dibaca. Jika reset gagal, akses terkunci; lakukan reset ulang. Jika operasi tertunda, tunggu lima menit sebelum mencoba kembali. Reset akun nonaktif tidak otomatis mengaktifkannya.
- **Nonaktifkan:** hak SI-BMS dicabut tanpa menghapus akun Auth, riwayat, data keanggotaan, transaksi atau KTA. Sesi lama tidak bisa mengakses data meskipun token direfresh. Tampilan terbuka dibersihkan saat pemeriksaan akses mendeteksi perubahan; data yang sudah dilihat/disalin tidak dapat ditarik kembali.
- **Aktifkan:** akun yang siap dapat digunakan kembali melalui login baru. Untuk pergantian orang, nonaktifkan akun lama dan buat akun baru, bukan memberikan password lama kepada pengganti.
- **Keamanan akun:** pengurus dapat mengubah password sendiri dengan memasukkan password lama. Jika lupa, hubungi Admin Utama. Admin Utama tetap dilindungi; pemulihannya menggunakan Supabase.
- **Riwayat aktivitas:** Admin dapat melihat aksi pengelolaan akun; bukan password. Pengaduan rahasia tetap hanya pelapor dan penerima.

## Checklist sebelum sosialisasi
- [ ] Migrasi dan deploy sukses, versi 2.2.7 tampil.
- [ ] Admin Utama masih bisa masuk, akun Bala masih bisa masuk.
- [ ] Tiga akun pengurus tampil dan memiliki peran yang benar.
- [ ] Ketiga akun login dan panduan kerja sesuai.
- [ ] Uji reset dan status pada akun uji yang disetujui, bukan akun utama.
- [ ] Pastikan URL pengelolaan pengurus dan API ditolak bagi akun nonadmin.
- [ ] Setelah uji penonaktifan, sesi perangkat lama tidak dapat membuka data. Login ulang setelah aktif.
- [ ] Pastikan PWA dapat menerima versi terbaru.
