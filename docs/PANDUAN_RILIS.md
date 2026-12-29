# Pengendalian panduan SI-BMS

Versi panduan ditinjau: 2.2.3
Tanggal: 29 Desember 2026

## Daftar pemeriksaan sebelum setiap push
- [ ] Cocokkan menu dan label tombol dengan source aktual, termasuk jalur impor dan akun.
- [ ] Perbarui langkah Admin dan publik yang terkena dampak; periksa panduan kontekstual dan cari informasi lama yang bertentangan.
- [ ] Perbarui ketentuan hak akses, status, validasi, notifikasi, data pribadi, dan prasyarat hosting bila berubah.
- [ ] Selaraskan versi/tanggal/ringkasan di src/release.ts, package.json, lockfile, service worker, README.
- [ ] Jika bahan sosialisasi terdampak, buat revisi dengan versi sama dan serahkan terpisah tanpa data nyata.
- [ ] Jalankan npm run check:guides, npm run build dan pengujian relevan. Uji produksi setelah push dengan data yang diizinkan. Catat batasan.

## Riwayat
- 2.2.3 — Nama lengkap beserta gelar pada ID card Bala/pengurus otomatis satu baris, ukuran huruf menyesuaikan lebar aktual. Berlaku pada pratinjau, PNG dan cetak/PDF satuan maupun kolektif. Panduan Admin/Publik, tata kelola, konteks kartu, README ditinjau dan diperbarui; bahan sosialisasi 2.2.2 tetap berlaku karena alur, peran dan ukuran cetak tidak berubah. Tanpa SQL baru.
- 2.2.2 — Editor foto identitas, penyimpanan hasil crop JPEG privat per Bala aktif bernomor, profil dan kartu, pengaturan Admin/Bala pemilik, PNG depan/belakang, cetak kolektif A4 tiga pasang per lembar (filter unit/bidang). Migration 2.2.2 menambah bucket privat dan RLS; tidak mengubah nomor, akun, data publik, KTA atau hak pengurus. Panduan Admin/Publik, modul kontekstual, tata kelola, README dan sosialisasi diperbarui.
- 2.2.1 — Arsip duplikasi (indikasi, pilih data utama, penolakan tercatat, pemulihan dan riwayat), ID card tambahan 54 × 86 mm dua sisi tanpa menyimpan foto, diagram kepengurusan per unit dengan klasifikasi jabatan dan 12 bidang. Migration 2.2.1 aditif. KTA, akun, kewenangan, PWA dan data lama tetap. Panduan Admin/Publik, tata kelola, README dan sosialisasi ditinjau/perbarui.
- 2.2.0 — Partisipasi & layanan Bala: konfirmasi iuran sukarela dan bukti penerimaan digital, notifikasi dalam aplikasi, RSVP dan kehadiran aktual, usulan program, perpustakaan teks/PDF privat. Migrasi baru 2.2.0 aditif setelah 2.1.8; tidak mengubah akun, KTA, atau secret. Peran Admin Utama dan Bendahara (konfirmasi iuran saja), program/keputusan tetap sesuai AD/ART. Panduan Admin, Publik, kontekstual dan materi sosialisasi ditinjau; PWA 2.1.10 dipertahankan.
- 2.1.10 — PWA auto-update: version.json dibuat dari releaseVersion saat build, pemeriksaan online saat buka/kembali aktif dan interval 3 menit, service worker updateViaCache none dan aktivasi otomatis, reload hanya halaman baca aman, pemberitahuan/manual pada halaman kerja, pencegah loop, cache hanya aset offline. Tidak ada SQL baru. Panduan Admin/Publik, tata kelola, README dan sosialisasi ditinjau.
- 2.1.9 — pilihan default satu password awal seragam ditentukan admin untuk akun pribadi kolektif (opsi unik tetap ada), tanpa wajib ganti atau tautan khusus. Pesan privat satu per anggota, daftar KTA tidak berisi password. Risiko password sama dijelaskan; akun lama tidak direset. Tidak ada SQL tambahan di atas 2.1.8. Panduan Admin/Publik, tata kelola, README dan materi sosialisasi ditinjau dan diperbarui.
- 2.1.8 — akun layanan pribadi sebagai satu alur aktivasi utama, pilih semua belum berakun, antrean pembagian privat dan penandaan manual selama sesi, pintasan layanan, reset Bala tanpa email. Akses sosialisasi lama tetap terbatas sampai transisi/cabut; tidak ada penerbitan baru. migration_2_1_8.sql menolak penerbitan bersama baru dan memperketat alur password; data dan KTA tidak diubah. Panduan Admin/Publik, tata kelola, README, portal, serta bahan sosialisasi diperbarui.
- 2.1.7 — validasi password sosialisasi terlihat, popup jika belum dapat dimulai, progres dan popup hasil (sukses/gagal/sebagian/jeda), daftar dimuat ulang sebelum popup akhir. Panduan Admin, tata kelola, README, materi sosialisasi ditinjau dan diperbarui; panduan Publik ditinjau (alur login sama). Tidak ada SQL atau perubahan keamanan.
- 2.1.6 — akses sosialisasi kolektif dengan password bersama dan pesan grup, pemisahan tanpa token Auth, monitoring, pencabutan, akun pribadi unik tanpa wajib ganti pada aktivasi/reset terbaru, opsi sukarela bagi akun lama. Panduan Admin/Publik, tata kelola, modul akun, README dan sosialisasi ditinjau; migration_2_1_6.sql baru, secret lama, QR/KTA tidak berubah.
- 2.1.5 — aktivasi akun kolektif, filter unit/status, seleksi, password unik, hasil per anggota, jeda/lanjut, pesan pribadi WhatsApp tanpa password pada URL. Panduan Admin, Publik, tata kelola, portal akun, README dan sosialisasi ditinjau. Tidak ada SQL, secret atau perubahan KTA/login baru.
- 2.1.4 — login nomor anggota, pengelolaan akun dan rotasi kata sandi, kolektif KTA; Admin, Publik, tata kelola, portal Bala, README dan sosialisasi ditinjau. Migrasi tambahan, daftar hanya nama/nomor aktif, password privat, pendaftaran Auth bebas OFF.
- 2.1.3 — semboyan di bawah judul KTA pada tampilan, cetak/PDF, PNG; Panduan Admin, Publik, tata kelola, portal Bala, README dan materi sosialisasi diperbarui. Tidak ada perubahan migrasi, QR, nomor anggota, hak akses atau logika data.
- 2.1.2 — penghitung anggota transaksional serta koreksi awal dengan pemeriksaan kondisi aktual; panduan KTA, admin, publik dan rilis ditinjau serta materi sosialisasi diselaraskan.
- 2.1.1 — panduan rinci admin/publik, navigasi cepat, impor melalui Pusat tata kelola, penautan, KTA, akun, koreksi, layanan. Tidak ada perubahan migrasi, hak akses, atau logika data. Bahan sosialisasi versi 2.1.1 diterbitkan sebagai PDF terpisah.
- 2.1.0 — portal pribadi Bala, undangan privat dan koreksi profil; penautan jabatan; migrasi 2.1.0.
