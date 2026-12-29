# Uji rilis 2.2.5 — Urutan kepengurusan publik

Tanggal 29 Desember 2026. Seluruh pengujian lokal menggunakan data fiktif; tidak ada perubahan pada database produksi.

## Hasil uji
- PASS `npm run test:identity`: semua 12 bidang, Koordinator di atas Wakil Koordinator (jika tercatat) dan Anggota, pengelompokan per unit, label tanpa klasifikasi setelahnya, urutan sesama jabatan stabil, sumber data tidak dimutasi. Nomor urut KTA dari kecil ke besar dalam jabatan setara, KTA aktif saja, tautan hilang atau keanggotaan nonaktif berada di akhir sesuai nama.
- PASS `node tests/identity-render-test.mjs`: HTML diagram menempatkan Koordinator sebelum Anggota pada seluruh 12 bidang walau susunan data input terbalik; jabatan nonaktif tidak ditampilkan; ID kartu dan panel admin tetap dirender.
- PASS `npm run test:v225`: migrasi diterapkan dua kali; public_feed mengikuti nomor urut KTA dan fallback nama. Sebelum dan sesudah, isi setiap record publik sama (hanya urutan berubah); record nonpublik dan pengurus nonaktif tidak ditampilkan. Nomor KTA, ID anggota, token, kontak atau catatan privat tidak dikirimkan. Anonim tetap tidak dapat membaca records. Pengujian migrasi lama hingga 2.2.4 juga lulus.
- PASS `npm run test:card-model`: fungsi ID card, relasi jabatan, crop dan kolektif tetap berjalan.
- PASS `npm run build`: pemeriksaan panduan, TypeScript, Functions dan Vite. Peringatan ukuran bundle bukan kegagalan build.
- PASS `npm run test:pwa-update`: release 2.2.5, lifecycle cache, offline dan guard reload tetap.
- Panduan Admin/Publik, tata kelola, penjelasan diagram, README dan riwayat rilis diperbarui. Materi sosialisasi dan ID card versi 2.2.4 tetap relevan.
- Pengujian browser interaktif belum dapat dilakukan di lingkungan lokal karena executable Chromium tidak tersedia. HTML dirender dan diuji; deployment Cloudflare dan database produksi belum diuji.

## Verifikasi produksi setelah push
1. Cadangkan database. Pastikan versi 2.2.4 sudah aktif, jalankan hanya migration_2_2_5.sql; ekstrak ZIP, commit/push, cek deployment.
2. Portal publik → Profil → Struktur kepengurusan. Periksa tiap bidang: Koordinator tampil pertama, Wakil Koordinator (jika tercatat), Anggota setelahnya.
3. Cocokkan dua atau lebih Anggota dalam satu bidang dengan data KTA Admin: nomor urut terkecil tampil dahulu, meskipun namanya abjad terakhir. Koordinator tetap di atas walau nomor KTA-nya lebih besar.
4. Periksa Diagram/Daftar, unit lain, pengurus tanpa KTA aktif dan pengurus yang tidak diizinkan tampil publik. Nomor KTA tidak tampak dalam portal atau hasil public_feed. Jika pengurus belum memiliki tautan KTA aktif, hubungkan melalui data Kepengurusan sesuai identitas yang benar.
5. Periksa berita, kegiatan, profil, PWA, login Bala dan ID card versi sebelumnya. Tidak perlu ubah nomor, tautan yang sudah benar, data anggota, foto atau akun.

Catatan: fungsi public_feed tetap memiliki batas 500 record publik terbaru seperti versi sebelumnya. Pengurutan tidak mengubah filter atau menambahkan data privat.
