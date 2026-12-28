# Pengendalian panduan SI-BMS

Versi panduan ditinjau: 2.1.7
Tanggal: 25 Desember 2026

## Daftar pemeriksaan sebelum setiap push
- [ ] Cocokkan menu dan label tombol dengan source aktual, termasuk jalur impor dan akun.
- [ ] Perbarui langkah Admin dan publik yang terkena dampak; periksa panduan kontekstual dan cari informasi lama yang bertentangan.
- [ ] Perbarui ketentuan hak akses, status, validasi, notifikasi, data pribadi, dan prasyarat hosting bila berubah.
- [ ] Selaraskan versi/tanggal/ringkasan di src/release.ts, package.json, lockfile, service worker, README.
- [ ] Jika bahan sosialisasi terdampak, buat revisi dengan versi sama dan serahkan terpisah tanpa data nyata.
- [ ] Jalankan npm run check:guides, npm run build dan pengujian relevan. Uji produksi setelah push dengan data yang diizinkan. Catat batasan.

## Riwayat
- 2.1.7 — validasi password sosialisasi terlihat, popup jika belum dapat dimulai, progres dan popup hasil (sukses/gagal/sebagian/jeda), daftar dimuat ulang sebelum popup akhir. Panduan Admin, tata kelola, README, materi sosialisasi ditinjau dan diperbarui; panduan Publik ditinjau (alur login sama). Tidak ada SQL atau perubahan keamanan.
- 2.1.6 — akses sosialisasi kolektif dengan password bersama dan pesan grup, pemisahan tanpa token Auth, monitoring, pencabutan, akun pribadi unik tanpa wajib ganti pada aktivasi/reset terbaru, opsi sukarela bagi akun lama. Panduan Admin/Publik, tata kelola, modul akun, README dan sosialisasi ditinjau; migration_2_1_6.sql baru, secret lama, QR/KTA tidak berubah.
- 2.1.5 — aktivasi akun kolektif, filter unit/status, seleksi, password unik, hasil per anggota, jeda/lanjut, pesan pribadi WhatsApp tanpa password pada URL. Panduan Admin, Publik, tata kelola, portal akun, README dan sosialisasi ditinjau. Tidak ada SQL, secret atau perubahan KTA/login baru.
- 2.1.4 — login nomor anggota, pengelolaan akun dan rotasi kata sandi, kolektif KTA; Admin, Publik, tata kelola, portal Bala, README dan sosialisasi ditinjau. Migrasi tambahan, daftar hanya nama/nomor aktif, password privat, pendaftaran Auth bebas OFF.
- 2.1.3 — semboyan di bawah judul KTA pada tampilan, cetak/PDF, PNG; Panduan Admin, Publik, tata kelola, portal Bala, README dan materi sosialisasi diperbarui. Tidak ada perubahan migrasi, QR, nomor anggota, hak akses atau logika data.
- 2.1.2 — penghitung anggota transaksional serta koreksi awal dengan pemeriksaan kondisi aktual; panduan KTA, admin, publik dan rilis ditinjau serta materi sosialisasi diselaraskan.
- 2.1.1 — panduan rinci admin/publik, navigasi cepat, impor melalui Pusat tata kelola, penautan, KTA, akun, koreksi, layanan. Tidak ada perubahan migrasi, hak akses, atau logika data. Bahan sosialisasi versi 2.1.1 diterbitkan sebagai PDF terpisah.
- 2.1.0 — portal pribadi Bala, undangan privat dan koreksi profil; penautan jabatan; migrasi 2.1.0.
