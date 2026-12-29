# Uji rilis SI-BMS 2.2.6
Tanggal: 29 Desember 2026

## Uji lokal
- build TypeScript dan Vite, pemeriksaan versi panduan/lockfile/service worker: lulus.
- test:v226 (PGlite, migrasi schema awal sampai 2.2.6): lulus. Migrasi 2.2.6 dapat dijalankan ulang; akses foto Sekretaris, register tahap kartu dan alasan cetak ulang, penolakan role tidak berwenang, daftar Bala minimal Bendahara, saldo awal terkunci, transfer/pembalikan, rekonsiliasi server, pencatatan persetujuan eksternal Admin (langsung ditolak), pemeriksaan Dewan Pakar sebelum LPJ tahunan, riwayat dan pembatasan anonim/Bala diuji. Regresi migrasi 2.2.5 dan versi sebelumnya lulus.
- test:cash: lulus. Saldo awal, batas tanggal, transfer neto nol, pengecualian draf dan transaksi tanpa data valid, saldo awal periode.
- test:card-model, test:identity, tests/identity-render-test.mjs: lulus. Kartu/QR, ukuran, susunan Koordinator/Anggota dan urutan KTA yang sudah berjalan dipertahankan.
- tests/operations-render-test.mjs: lulus. Panduan dan pintasan sesuai peran, register, meja keputusan, buku kas dan modal kolektif dirender dengan data sintetis.
- test:pwa-update: lulus. Cache statis, update versi, guard halaman formulir dan portal Bala tetap.
- Bundel Vite memberi peringatan ukuran chunk (bukan build error).

## Batasan dan uji produksi wajib
- Tidak mengakses atau mengubah Supabase/GitHub/Cloudflare produksi. SQL diuji melalui PGlite, bukan database organisasi.
- Uji render lokal melalui SSR; belum menguji login live melalui browser atau mencetak fisik pada printer. Uji satu kartu KTA dan ID card di skala 100%, hasil QR serta pemisahan halaman sebelum cetak massal.
- Buku kas mendukung satu kas dan satu rekening bank; tidak terhubung dengan bank, tidak melakukan transfer uang sungguhan. Saldo awal hanya ditetapkan sekali; peristiwa koreksi harus dicatat terpisah sesuai bukti. Register status ID per anggota, bukan per jabatan.
- Admin tidak otomatis menjadi Ketua/Dewan Pakar; pencatatan eksternal mewajibkan nama, referensi dan tanggal keputusan sah. Pengaduan rahasia tetap penerima dan pelapor. Admin dan Sekretaris dapat mengakses foto identitas privat Bala aktif; organisasi perlu meninjau isi kebijakan privasi.
- Uji produksi: buat akun pengurus berbeda, tetapkan peran, login dengan masing-masing akun, pastikan menu benar dan akses URL peran lain ditolak; gunakan data nyata yang diotorisasi untuk transaksi, jangan mengisi saldo awal dummy. Cek PWA pada HP.
