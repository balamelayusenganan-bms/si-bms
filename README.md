# SI-BMS 2.2.7 — Sistem Informasi Manajemen Organisasi Bala Melayu Senganan Terintegrasi Berbasis AD/ART

Rilis 2.2.7 | User & Access Management — Admin Utama membuat dan mengelola akun pengurus langsung melalui SI-BMS.

## PENTING — upgrade 2.2.6 → 2.2.7
1. Cadangkan database dan catat commit lama. Pastikan 2.2.6 telah diterapkan. Jalankan hanya **supabase/migration_2_2_7.sql** pada Supabase SQL Editor. Migrasi transaksi, tidak menghapus akun Auth, keanggotaan, KTA, QR, identitas atau data keuangan. Migrasi menggunakan auth.sessions untuk membatasi sesi lama; hentikan jika SQL error. Jangan jalankan schema.sql ulang.
2. Segera ekstrak ZIP ke root repo, timpa source, commit/push ke GitHub, tunggu Cloudflare Pages berhasil. Endpoint baru /api/staff-account menggunakan Secret server dan konfigurasi yang sama dengan layanan akun Bala. Tidak perlu secret atau proyek baru jika sebelumnya sudah berfungsi.
3. Login Admin Utama. Sidebar → **Manajemen Akun Pengurus** (atau Pusat tata kelola → Hak akses akun → Buka Manajemen Akun Pengurus). Akun lama yang sudah memiliki peran muncul otomatis. Admin Utama dilindungi. Jalur pemberian peran UUID lama dinonaktifkan dan digantikan menu ini; jangan mengubah app_users secara manual untuk operasional rutin.
4. Buat akun pengurus → isi nama, email login, password awal unik minimal 12 karakter (huruf besar/kecil, angka, simbol, maksimal 72 byte), konfirmasi password, peran, bidang jika Koordinator, dan relasi Bala opsional. Simpan. Email yang tidak memiliki kotak surat dapat dipakai sebagai identitas login jika valid/unik; tidak akan menerima email reset/OTP. Jangan gunakan domain pemerintah atau milik pihak lain tanpa izin.
5. Akun Auth yang dibuat manual namun belum punya peran: **Tautkan akun Auth lama** menggunakan email tepat. Akun masuk nonaktif, kemudian Reset password dan Aktifkan. Akun lama yang sudah memiliki peran tidak perlu dibuat ulang. Email login tidak diubah melalui aplikasi; untuk pergantian pemegang jabatan, buat akun baru dan nonaktifkan yang lama.
6. Ubah: perubahan peran/bidang mengharuskan login ulang. Nonaktifkan: akses SI-BMS dicabut tanpa menghapus akun Auth atau data. Aktifkan: login ulang. Reset password: tidak melihat password lama, gunakan password baru; jika reset gagal, akses terkunci dan perlu reset ulang. Jika operasi belum terkonfirmasi, muat ulang dan jangan membuat duplikat; pending dapat diulang setelah lima menit. Status nonaktif bukan larangan login Auth proyek lain; RLS SI-BMS menolak akses dan sesi lama tidak dapat kembali hanya dengan refresh.
7. Pengurus dapat mengganti password sendiri melalui **Keamanan akun** dengan password lama. Setelah berhasil login ulang. Reset dan perubahan peran tercatat di Riwayat aktivitas Admin. Akun pribadi Bala tetap melalui menu Akun & layanan Bala; relasi referensi tidak mengganti nomor/akun Bala. Admin Utama dilindungi dari reset/perubahan peran via menu pengurus; pemulihan Admin tetap melalui Supabase. Tidak ada pemberian jabatan resmi otomatis, tetap berdasarkan keputusan organisasi.
8. Uji satu akun terlebih dahulu: login, menu sesuai peran, coba ganti password, nonaktifkan, pastikan sesi lama akses ditolak, aktifkan dan login ulang. Jangan menggunakan akun Admin/kredensial nyata sebagai akun uji. PWA tidak otomatis memuat ulang formulir akun. Lihat docs/PANDUAN_OPERASIONAL_2_2_7.md dan docs/UJI_RILIS_2_2_7.md.

Riwayat 2.2.6 | Sekretariat, Keuangan dan Pimpinan — Admin Utama tetap memegang akses operasional.

## Riwayat — upgrade 2.2.5 → 2.2.6
1. Cadangkan database. Jalankan hanya **supabase/migration_2_2_6.sql** pada proyek Supabase yang sudah menjalankan 2.2.5; jangan jalankan schema.sql ulang. Tidak diperlukan Secret atau proyek baru.
2. Ekstrak ZIP, timpa source di root repo, commit/push GitHub dan pastikan Cloudflare Pages selesai build. Login ulang atau buka kembali PWA bila masih versi lama.
3. Admin → Profil website: tetapkan batas nominal pengeluaran berikut referensi keputusan sesuai kebijakan organisasi yang sah. Jangan mengarang angka batas.
4. Supabase → Authentication → Users: buat akun khusus masing-masing pengurus dengan email login dan password berbeda, konfirmasi akun sesuai mekanisme yang digunakan, salin UUID. Admin → Pusat tata kelola → Hak akses akun: tetapkan Sekretaris, Bendahara, Ketua Umum dengan UUID yang sesuai. Akun pengurus terpisah dari akun pribadi Bala; jangan mengubah role akun Admin Utama. Uji logout/login untuk setiap peran.
5. Sekretaris → Register & cetak identitas. Periksa anggota aktif, foto dan tautan pengurus; cetak satuan atau kolektif. Status register Siap cetak → Dicetak → Diserahkan hanya dicatat setelah tindakan nyata. Cetak ulang dengan alasan. Uji satu lembar printer/PDF ukuran aktual sebelum mencetak seluruh anggota.
6. Bendahara → Buku kas & bank: tetapkan sekali saldo awal organisasi (satu kas tunai, satu rekening bank), tanggal awal dan bukti. Saldo awal adalah saldo sebelum transaksi tanggal mulai; transaksi sebelum tanggal itu tidak masuk perhitungan. Penerimaan/pengeluaran dan iuran ditarik dari Keuangan dengan status Tercatat; jangan input kembali transaksi yang sama. Transfer internal dan pembalikannya bukan pendapatan/belanja. Rekonsiliasi mencatat saldo rekening koran dan saldo buku saat disimpan, tanpa koreksi otomatis. Simpan bukti transaksi/rekening koran di arsip atau dokumen transaksi yang terkait; jangan memasukkan PIN atau password perbankan.
7. Ketua → Antrean persetujuan. Periksa transaksi, kerja sama, laporan dan bukti. LPJ tahunan harus diperiksa Dewan Pakar lebih dahulu; pengeluaran melebihi batas perlu keputusan Rapat Pengurus. Admin dapat mencatat keputusan sah yang sudah dibuat di luar sistem, dengan nama pejabat, tanggal dan referensi dokumen. Admin tidak memberikan keputusan atas nama sendiri. Pengaduan rahasia tetap hanya penerima dan pelapor.
8. Buka **Panduan operasional kerja** pada setiap akun; Admin dapat membaca ketiganya. Lihat docs/PANDUAN_OPERASIONAL_2_2_6.md dan docs/UJI_RILIS_2_2_6.md. Uji produksi sebelum sosialisasi. Pengelolaan Koordinator Bidang tidak diaktifkan sebagai tahap baru.

Riwayat 2.2.5 | Perbaikan urutan kepengurusan publik — Koordinator di atas Anggota setiap bidang; jabatan setara mengikuti nomor urut KTA. Editor foto privat, ID card satuan dan kolektif. Identitas hitam–kuning emas, PWA, layanan publik, dan data 2.0 tetap dipertahankan.

## Riwayat — upgrade 2.2.4 → 2.2.5
1. Pastikan migration_2_2_4.sql sudah diterapkan, cadangkan database. Jalankan **hanya supabase/migration_2_2_5.sql** di SQL Editor. Migrasi mengganti urutan hasil fungsi public_feed dan tetap memakai daftar kolom publik yang sama; tidak mengubah data, nomor KTA, token atau hak akses.
2. Ekstrak ZIP ke root repository, timpa file, commit/push, tunggu deploy Cloudflare berhasil. Buka ulang aplikasi/PWA, pastikan versi 2.2.5.
3. Portal publik → Profil → Struktur kepengurusan. Pilih unit, cek Diagram dan Daftar. Di setiap bidang, Koordinator tampil dahulu, Wakil Koordinator jika tercatat, lalu Anggota; label lainnya setelahnya. Dalam jabatan yang sama, nomor urut KTA aktif terkecil tampil dahulu. Pengurus tanpa tautan KTA aktif atau format nomor valid ditempatkan setelah yang bernomor, diurutkan berdasarkan nama. Nomor KTA, ID anggota dan token tidak dikirimkan ke portal publik. Pemisahan unit dan 12 bidang tetap; nama/jabatan dan status publikasi tidak diubah.
4. Jika jabatan belum benar, admin hanya perlu memperiksa label jabatan dan kode bidang sesuai dokumen resmi. Tidak perlu mengimpor ulang atau mengubah urutan data di database.
5. Lihat docs/UJI_RILIS_2_2_5.md untuk hasil uji dan verifikasi produksi.

## Riwayat — upgrade 2.2.3 → 2.2.4
1. Pastikan migrasi 2.2.2 sudah diterapkan (2.2.3 tidak memiliki SQL). Cadangkan database. Jalankan **hanya supabase/migration_2_2_4.sql** melalui Supabase SQL Editor. Fungsi baca privat menampilkan jabatan milik akun sendiri; tidak mengubah data, jenis Bala, nomor, akun, foto atau QR.
2. Ekstrak ZIP ke root repository, timpa file, commit/push, tunggu deploy Cloudflare sukses. Buka ulang aplikasi/PWA, pastikan versi 2.2.4.
3. Admin → Kepengurusan → edit pengurus: pastikan Bala terkait sudah tertaut, status Aktif, jabatan, bidang, unit dan masa bakti benar. ID card Bala kini menampilkan jabatan dan nama bidang dari data tersebut. Tanpa jabatan aktif: Anggota. Jabatan kosong/tidak tertaut/belum mulai/kedaluwarsa tidak diterapkan ke kartu Bala. Jenis Bala tetap tersimpan di data keanggotaan, bukan pada kartu.
4. Admin → Keanggotaan → ikon ID; Bala → Profil → Atur foto / ID card atau KTA & ID card → Atur foto / cetak ID card. Bila ada beberapa jabatan aktif, pilih dari daftar; default dan cetak kolektif memakai jabatan di unit anggota dahulu, tanggal mulai terbaru, lalu ID stabil. Menu Kepengurusan tetap dapat mencetak kartu pengurus untuk jabatan tertentu. Jika data belum dapat dimuat, muat ulang atau hubungi admin; tombol cetak/unduh dinonaktifkan.
5. Siapkan ulang kartu kolektif atau buka ulang kartu satuan. Cetak/unduh ulang; file lama tidak berubah. Ukuran 54 × 86 mm dan nama satu baris tetap. QR hanya memeriksa keanggotaan; kartu tidak menetapkan jabatan baru. Lihat docs/UJI_RILIS_2_2_4.md.

## Riwayat — upgrade 2.2.2 → 2.2.3
1. Tidak perlu SQL baru, migrasi, Secret, ataupun upload ulang foto. Pastikan 2.2.2 sebelumnya sudah berfungsi.
2. Ekstrak ZIP ke root repo, timpa source lama, commit/push, tunggu Cloudflare berhasil. Buka kembali aplikasi dan periksa versi 2.2.3.
3. Buka atau siapkan ulang ID card (satuan dan kolektif). Nama lengkap dan gelar otomatis mengecil berdasarkan lebar teks aktual, tetap satu baris utuh, tanpa titik-titik atau pemotongan. Nama sangat panjang memakai huruf lebih kecil. QR, ukuran fisik, foto, jabatan, data dan nomor KTA tidak diubah.
4. Unduh ulang PNG atau cetak/simpan PDF; file lama yang sudah diunduh tidak berubah.

## Riwayat — upgrade 2.2.1 → 2.2.2
1. Cadangkan database dan catat commit. Pastikan migration_2_2_1.sql sudah diterapkan. Jalankan **hanya supabase/migration_2_2_2.sql** di SQL Editor. Bucket private bms-identity-photos dibuat otomatis (JPEG maksimal 1 MB). Jangan ubah menjadi public. Tidak perlu menambah secret atau mengulang migrasi sebelumnya.
2. Ekstrak ZIP ke root repo, commit/push, tunggu deploy sukses. PWA memeriksa versi secara otomatis; simpan pekerjaan sebelum update.
3. Admin → Keanggotaan → ikon ID pada Bala aktif; Kepengurusan → ikon ID pada pengurus aktif tertaut. Bala → Profil → Atur foto / ID card atau KTA & ID card → Atur foto / cetak ID card.
4. Pilih JPG/PNG/WebP maksimal 5 MB (maksimum 40 megapiksel). Seret foto ke posisi pas, zoom 1–3×, slider horizontal/vertikal, putar 90° atau Reset posisi. Simpan foto. Hanya hasil crop JPEG 570 × 660 px disimpan di bucket privat; file asli tidak disimpan. Pilih ulang file asli bila perlu bagian yang sudah terpotong. Tanpa foto, kartu berisi inisial; foto lama 2.2.1 memang belum tersimpan. Hapus atau ganti foto melalui editor. Foto yang sama digunakan pada profil, ID Bala dan ID pengurus.
5. Akses foto hanya Admin Utama dan akun pribadi Bala bersangkutan yang aktif, bernomor dan memiliki QR. Pengurus lain, akses sosial, publik dan Bala lain ditolak. Foto tidak ditampilkan di portal publik, QR atau KTA lama. Hindari password bersama untuk akun privat. Perbarui kebijakan privasi organisasi dengan tujuan foto, akses, retensi, hak penggantian/penghapusan dan kontak pengelola; foto tersimpan anggota nonaktif tidak lagi dapat dibaca dari aplikasi. Penghapusan data nonaktif dilakukan oleh pengelola database sesuai kebijakan retensi melalui Storage.
6. Cetak / Simpan PDF atau PNG depan dan belakang. ID card 54 × 86 mm. PNG 638 × 1016 px (sekitar 300 dpi pada ukuran fisik); PDF melalui dialog cetak browser. Logo resmi dipakai jika dapat dimuat; bila gagal, ada pemberitahuan dan tanda BMS sementara. QR hanya verifikasi keanggotaan; jabatan mengikuti SK.
7. Admin → Keanggotaan/Kepengurusan → Cetak ID card kolektif. Filter nama, unit, bidang pengurus; pilih baris atau semua hasil filter. Klik Siapkan kartu; foto dimuat satu per satu; kegagalan dicatat, tidak diam-diam dicetak. Setelah hasil siap, Cetak kolektif / Simpan PDF (A4, skala 100%, header/footer OFF). 3 pasang kartu per A4; potong/pasangkan manual, uji satu kartu dulu. Kartu hasil batch adalah snapshot; siapkan ulang bila identitas atau foto berubah.
8. Uji di akun admin dan dua Bala yang berwenang. Foto disimpan, tutup/muat ulang, pastikan tampil sama di profil serta ID pengurus; cek tidak bisa membaca foto akun lain, cetak satuan/PNG/PDF dan 4 anggota kolektif, scan QR. Uji PWA dan KTA lama. Lihat docs/UJI_RILIS_2_2_2.md.

## RIWAYAT — upgrade 2.2.0 → 2.2.1
1. Cadangkan database. Pastikan migration_2_2_0.sql sudah diterapkan. **Jalankan hanya supabase/migration_2_2_1.sql** di SQL Editor Supabase. Tidak perlu menjalankan schema.sql, migrasi lama, reset database, atau mengubah secret. Migrasi membuat arsip duplikat, riwayat dan pengaman status; transaksi/akun/KTA lama tidak berubah.
2. Ekstrak ZIP ke root repository lama, commit dan push. Tunggu deploy Cloudflare. Buka ulang PWA versi 2.2.1, tanpa instal ulang; simpan pekerjaan sebelum menerima update.
3. Admin → Keanggotaan → Manajemen duplikasi anggota → Kelola duplikasi. Periksa indikasi nama, HP dan email. Pilih pengajuan belum pernah bernomor (Menunggu verifikasi atau Ditolak), pilih Bala aktif utama, cocokkan identitas, isi alasan, Arsipkan duplikat. Pengajuan menjadi Ditolak dan terhubung ke data utama tanpa penghapusan atau penggabungan. Akun/nomor/riwayat utama tetap. Kesamaan nama/kontak bukan bukti identitas; anggota berbeda dapat melanjutkan verifikasi setelah konfirmasi. Dua anggota yang sama-sama aktif perlu pemeriksaan manual, fitur ini tidak menggabungkan keduanya.
4. Arsip duplikat → Pulihkan pengajuan jika penandaan salah, isi alasan; status kembali Menunggu verifikasi. Riwayat arsip/pemulihan tersimpan. Arsip tidak dapat diaktifkan lewat edit biasa. Pengajuan yang terkait akun/rekaman lain harus ditinjau lebih dahulu.
5. ID card Bala: Keanggotaan → anggota aktif → ikon ID (Cetak ID card Bala). Pengurus: Kepengurusan → ikon ID; pengurus aktif harus tertaut pada Bala aktif, dan masa bakti tidak boleh sudah berakhir/belum mulai jika tanggal diisi. Bala: login pribadi → KTA digital → Lihat / cetak ID card. ID card dua sisi ukuran 54 × 86 mm, hitam-emas, logo organisasi, nama, nomor KTA, unit, jenis Bala/jabatan, QR dan semboyan. Foto opsional dipilih lokal, tidak diunggah/tersimpan/server dan tidak diverifikasi oleh QR. QR hanya memeriksa keanggotaan; jabatan mengikuti SK. KTA lama tidak berubah. Cetak/Simpan PDF pada skala 100%, nonaktifkan header/footer browser dan pilih cetak latar belakang bila perlu. Uji ukuran dengan penggaris sebelum cetak massal; sesuaikan cara cetak dua sisi/bolak-balik dengan percetakan.
6. Profil website publik → Struktur kepengurusan: diagram per unit dengan kelompok Dewan, Ketua, Wakil/Sekretariat/Bendahara, 12 bidang serta jabatan lainnya. Hanya data pengurus aktif yang diizinkan publik ditampilkan; pilihan unit dan daftar. Kode bidang harus diisi benar; jabatan tidak dikenali masuk Jabatan lainnya. Diagram bukan perubahan kewenangan AD/ART. Keakuratan tampilan bergantung pada data jabatan resmi.
7. Uji dua data fiktif (aktif dan pending), arsip/pulihkan, nomor/QR utama tetap, cetak ID card Bala dan pengurus, cek tampilan publik desktop/ponsel. Tinjau kembali panduan dan kebijakan privasi sebelum sosialisasi.

## RIWAYAT — upgrade 2.1.10 → 2.2.0
1. Cadangkan database Supabase dan catat commit terakhir. Pastikan migration_2_1_8.sql sudah pernah dijalankan. Jalankan **hanya supabase/migration_2_2_0.sql** melalui SQL Editor → New query → Run. Migrasi menambah tabel dan RPC serta bucket privat bms-member-library (PDF maksimal 10 MB). Tidak perlu menjalankan schema.sql, reset database, atau migrasi lama.
2. Ekstrak ZIP ke root repository SI-BMS (timpa file lama), commit dan push ke GitHub. Tunggu Cloudflare Pages build/deploy sukses. Tidak ada variabel/secret baru. Buka ulang PWA; mekanisme 2.1.10 tetap memeriksa pembaruan. Jika sedang mengisi data, simpan dahulu, baru pilih Perbarui sekarang.
3. Login Admin Utama → **Partisipasi & layanan Bala**. Tab Konfirmasi iuran: periksa bukti pembayaran nyata, cocokkan nominal, tanggal, metode dan referensi. Pilih Hubungkan transaksi lama yang sesuai atau Catat penerimaan baru jika belum tercatat; persetujuan membuat tepat satu transaksi Tercatat pada Keuangan. Jangan input ganda. Tolak dengan alasan. Bala dapat mencetak bukti digital transaksi yang tercatat saja. Iuran sukarela, tanpa tagihan/tunggakan atau gateway pembayaran. Konfirmasi memakai nomor bukti/keterangan; bukti asli diperiksa di luar sistem.
4. Informasi Bala → terbitkan judul dan isi, pantau jumlah dibaca, arsipkan jika tidak relevan. Notifikasi hanya di dalam aplikasi (buka/muat ulang saat online), bukan push HP/WhatsApp.
5. Kehadiran → buat Kegiatan terjadwal terlebih dahulu, buka konfirmasi, anggota memilih Hadir/Tidak hadir/Belum pasti. Tutup konfirmasi dan catat kehadiran aktual per Bala setelah pemeriksaan. Rencana berbeda dari aktual.
6. Usulan program → tinjau, teruskan ke forum/bidang berwenang atau tolak dengan catatan. Tidak otomatis menjadi program kerja resmi.
7. Perpustakaan → Buat draf, isi teks/ringkasan atau unggah PDF, Simpan draf/unggah PDF, Terbitkan draf tersimpan. Terbitkan hanya dokumen resmi yang diizinkan untuk seluruh Bala aktif. Arsipkan untuk menarik akses baca baru; salinan yang telah diunduh tidak dapat ditarik kembali.
8. Login dengan akun pribadi Bala aktif untuk memakai menu Iuran & bukti, Notifikasi, Partisipasi, Usulan program dan Perpustakaan. Menu lama dan akun tetap. Akses sosialisasi lama tidak membuka layanan pribadi. Password awal seragam tetap pilihan lama; penggunaan password sama antarakun berisiko, dianjurkan mengganti secara pribadi. Uji dua akun berbeda dan satu Admin sebelum sosialisasi. Tinjau kebijakan privasi organisasi agar mencakup referensi iuran, konfirmasi/kehadiran, usulan, penanda baca dan akses perpustakaan; jangan publikasikan data pribadi yang tidak diperlukan. Cek versi 2.2.0 dan popup/pesan hasil tindakan.
9. Uji lokal: npm ci; npm run build; npm run test:v220; npm run test:pwa-update. SQL diuji menggunakan PGlite; pengujian final Supabase/Cloudflare dan perangkat PWA tetap dilakukan setelah deploy.

## RIWAYAT — upgrade 2.1.9 → 2.1.10 (PWA Auto Update)
1. Tidak perlu menjalankan SQL atau mengubah secret Cloudflare jika 2.1.9 sudah berjalan. Push ZIP 2.1.10 dan tunggu build/deploy Cloudflare Pages sukses. Ikon PWA yang sudah dipasang tidak perlu dihapus/ditambah ulang. Pengguna versi lama mungkin perlu tutup/buka ulang atau refresh **sekali** untuk mendapatkan mekanisme baru.
2. Build Vite menghasilkan /version.json otomatis dari releaseVersion. package.json, lockfile, panduan, releaseVersion dan versi SW disinkronkan sebelum build. /version.json dan /sw.js dicegah memakai respons lama melalui aturan _headers dan fetch no-store/updateViaCache none. Jangan ubah manifest id, scope, start URL atau domain tanpa rencana migrasi.
3. Saat aplikasi aktif dan online, cek versi saat awal, fokus/kembali aktif, pageshow, online dan setiap 3 menit (throttle pemeriksaan otomatis 15 detik). SW versi baru segera menjadi aktif setelah aset offline tersedia; tidak cache HTML app/JS/API atau data pribadi. Tidak perlu background push.
4. Jika versi server berbeda, halaman baca aman (beranda, profil publik, panduan, berita, kegiatan, galeri, kontak, privasi, dashboard/guide non-Bala) mencoba muat ulang otomatis. Halaman login, formulir publik, portal pribadi Bala, semua editor, akun & layanan Bala dan aktivasi password tidak dimuat ulang otomatis. Selesaikan pekerjaan, pilih Perbarui sekarang atau kembali ke halaman baca aman. Tombol Nanti menunda untuk halaman tersebut. Guard sessionStorage mencegah reload berulang untuk pasangan versi sama saat deploy/CDN belum konsisten; bila penyimpanan tidak tersedia, gunakan tombol manual.
5. Tombol Periksa pembaruan tersedia pada Panduan Admin, header Ruang Bala dan panel Pasang SI-BMS di Panduan Publik. Pemeriksaan offline gagal secara jelas; update tidak dijanjikan saat aplikasi ditutup/dihentikan OS atau perangkat offline. Buka kembali saat online. Tidak ada penghapusan localStorage/sesi Supabase, data pengurus atau data keanggotaan; autentikasi tetap mengikuti masa berlaku sesi.
6. Uji produksi dua perangkat: (a) buka aplikasi versi lama, push versi secara lengkap, buka ulang saat online dan periksa versi Panduan; (b) versi berikutnya saat monitor sudah aktif, cek pemberitahuan di halaman kerja dan reload otomatis di beranda; (c) pastikan pengisian aktif tidak terhapus, offline hanya informasi koneksi, login dan data tetap berfungsi. Browser menentukan kapan aplikasi latar belakang dapat berjalan.

## RIWAYAT — upgrade ke 2.1.9 (password awal seragam)
1. Jika SI-BMS 2.1.8 sudah berjalan dan migration_2_1_8.sql telah diterapkan, **tidak perlu SQL baru**. Jika masih 2.1.7, cadangkan data lalu jalankan hanya supabase/migration_2_1_8.sql terlebih dahulu. Setelah itu push ZIP 2.1.9, tunggu Cloudflare Pages sukses dan refresh. Konfigurasi server tidak berubah.
2. Admin → Akun & layanan Bala → Buat & kelola akun Bala → Pengaturan password awal. Pilihan awal **Satu password awal seragam (pilihan admin)**. Isi satu password sesuai kebijakan yang sudah ada: min 12 karakter, max 72 byte, huruf besar/kecil, angka, simbol. Atau klik Buat acak. Jangan menggunakan password sosialisasi lama. Password unik otomatis tiap anggota tetap tersedia.
3. Pilih seluruh anggota aktif bernomor yang belum punya akun atau centang nama. Klik Buat N akun pribadi sekaligus, konfirmasi. Semua anggota berhasil dalam satu batch seragam menerima password awal yang sama; tidak ada reset akun pribadi yang sudah terhubung. Uji dua anggota dahulu sebelum memilih seluruh daftar.
4. Popup hasil dan antrean pembagian privat tetap sama. Bagikan nama/nomor KTA kolektif di grup yang diizinkan; kirim password melalui WA pribadi (salin & buka chat, tempel, kirim). Tandai tiap pesan setelah benar-benar terkirim. Hasil/password tidak disimpan untuk dilihat ulang; reset satuan jika lupa atau hasil sudah ditutup.
5. Login Bala menggunakan KTA masing-masing dan password awal yang diterima; tidak ada tautan khusus, email, OTP atau wajib ganti password. Akses pribadi sesuai hak yang sudah ada. Anggota boleh mengganti password kapan saja. Password seragam secara teknis memungkinkan orang yang mengetahui nomor KTA dan password mengakses akun Bala lain; organisasi memilih model ini dengan mengandalkan integritas anggota. Jangan membuka akun selain milik sendiri. Gunakan password unik atau ubah pribadi bila memerlukan isolasi kredensial. Laporan/pengaduan hanya sesuai kewenangan.
6. Password lama anggota yang sudah menggantinya tidak dapat dilihat admin. Reset pribadi menghasilkan password unik baru; tidak ada reset massal. Jangan mengulang aktivasi akun yang sudah terhubung. Tidak ada password dalam daftar kolektif, URL WA, log atau file publik.
7. Uji produksi: dua akun baru berizin login dengan password seragam dan nomor KTA masing-masing; uji perubahan sukarela pada salah satunya, reset satuan, status, popup, dan pastikan akun lama serta KTA tetap. Uji lokal tidak menyentuh database produksi.

## RIWAYAT — upgrade 2.1.7 → 2.1.8 (akun layanan anggota)

1. Cadangkan Supabase dan catat commit sebelumnya. Jika versi 2.1.7 telah berfungsi (migration_2_1_6.sql sudah diterapkan), jalankan **hanya supabase/migration_2_1_8.sql** melalui SQL Editor → New query → Run. Migrasi menonaktifkan penerbitan akses bersama baru, menambah pemeriksaan server untuk menolak penggunaan ulang password sosialisasi terakhir milik sendiri dalam alur ubah password SI-BMS, dan mencabut akses bersama setelah reset/perubahan password pribadi berhasil. Tidak menghapus data, akun Auth, status, nomor KTA, QR, iuran, laporan, pengaduan atau verifikasinya. Jangan mengulang schema atau migrasi lama.
2. Ekstrak ZIP ke root repository lama dan push GitHub. Tunggu Cloudflare Pages berhasil. Refresh satu kali. Pertahankan URL, public key runtime, SUPABASE_SERVER_KEY, Turnstile, pengaturan Supabase Auth (signup bebas OFF, Email Provider enabled; anonymous dan manual linking OFF). Tidak perlu variabel/secret baru.
3. Admin → Akun & layanan Bala → 2. Buat & kelola akun Bala. Klik **Pilih semua yang belum punya akun (N)** atau centang anggota aktif bernomor sesuai filter. Pilih 1–2 anggota yang diizinkan dulu untuk uji produksi. Klik **Buat N akun pribadi sekaligus**. Konfirmasi hanya setelah identitas penerima diperiksa; sistem menggunakan password acak 16 karakter unik per batch. Akun terhubung atau konflik peran tidak dibuat ulang. Nomor anggota menjadi username, tidak perlu email atau OTP.
4. Tunggu kemajuan dan popup hasil. Jika ada kegagalan, proses berhenti; cek rincian dan status sebelum mencoba lagi. Lanjutkan yang belum diproses; baris gagal tidak diulang otomatis. Untuk tiap berhasil, akses sosialisasi lama anggota tersebut dicabut otomatis. Akun pribadi lama yang sudah aktif tetap dapat dipakai; akun lama terbatas (must_change) dapat dipulihkan via Reset pribadi atau ubah password sukarela setelah identitas diperiksa. Tidak ada reset massal.
5. Klik **Lihat hasil**. Antrean pengiriman: pilih Kirim anggota berikutnya atau cari baris anggota. Salin & buka WhatsApp menyalin pesan terlebih dahulu; bila popup diblokir, gunakan Buka chat pribadi. Periksa penerima, tempel dan kirim sendiri. Nomor kontak kosong, tidak valid, ganda, berubah atau status akun belum terkonfirmasi tidak membuka chat otomatis; gunakan kontak pribadi yang terverifikasi. Klik **Tandai sudah dikirim & hapus password** hanya setelah benar-benar dikirim. Filter hasil dan penghitung status tersedia selama sesi ini saja, bukan konfirmasi dari WhatsApp. Setelah seluruh pesan dikirim, Tutup hasil & hapus password. Jangan refresh/pindah halaman saat ada password atau antrean; jika hilang, reset satuan, bukan membuat akun ganda.
6. Bagikan daftar nama dan nomor KTA secara kolektif melalui bagian 3 setelah memastikan persetujuan. Password pribadi hanya dikirim privat; tidak ada password dalam daftar kolektif, URL WhatsApp, ekspor atau database plaintext. Jangan memakai password sosialisasi sebagai password pribadi.
7. Bala masuk melalui halaman yang sama dengan nomor KTA dan password pribadi. Selesaikan Turnstile (bukan OTP). Tidak wajib mengganti password awal. Ringkasan menampilkan pintasan Profil & koreksi, KTA digital, Riwayat iuran, Laporan internal, Pengaduan & layanan, Kata sandi. Iuran hanya milik sendiri; laporan hanya yang disetujui untuk Bala; pengaduan internal hanya jika akun penerima berwenang tersedia sesuai AD/ART. Lupa password → Bala — nomor KTA → Hubungi sekretariat; admin memverifikasi identitas, Reset pribadi, kirim password unik baru. Anggota dapat mengubah password sendiri jika masih tahu password lama. Jangan memberi password lama pada admin.
8. Password bersama lama tetap menampilkan ruang pengenalan publik saja hingga akun pribadi baru dibuat/reset/perubahan berhasil atau admin mencabut secara manual. Tidak ada penerbitan password bersama baru. Akses lama tidak memiliki sesi Auth. Jika server key diputar, akses sosialisasi lama tidak dapat digunakan lagi; beralih ke akun pribadi. Admin bisa Cabut sosialisasi per anggota. Akun pengurus tetap login lama.
9. Uji produksi sebelum aktivasi seluruh Bala: cek login pribadi tanpa wajib ganti, profil sendiri, KTA, koreksi, riwayat iuran, laporan yang diizinkan, pengaduan sesuai konfigurasi penerima, reset dan logout/login ulang, serta penolakan akses bersama ke data privat. Uji dua anggota agar memastikan data dan password tidak tertukar. Pengujian lokal bukan akses produksi.

## RIWAYAT — upgrade 2.1.6 → 2.1.7 (validasi dan pemberitahuan hasil aktivasi)

- Dari 2.1.6 yang telah menjalankan migration_2_1_6.sql, **tidak ada SQL baru**. Ekstrak ZIP ke repository, push ke GitHub, tunggu deployment Cloudflare, lalu muat ulang halaman sekali.
- Akun & layanan Bala → Sosialisasi: checklist menunjukkan syarat password yang terpenuhi/belum terpenuhi. Password harus minimal 12 karakter, maksimal 72 byte, huruf besar, kecil, angka dan simbol. Klik Buat acak bila diperlukan; jangan gunakan password pribadi.
- Pilih anggota lalu klik Buat/perbarui. Jika pilihan kosong atau password belum valid, popup menjelaskan penyebab; tidak ada permintaan aktivasi yang dikirim. Jika valid, konfirmasi, kemudian lihat progres di dekat tombol atau klik Lihat kemajuan dan rincian. Biarkan halaman terbuka.
- Setelah proses dan pemuatan ulang daftar selesai, popup menampilkan hasil berhasil, gagal/belum terkonfirmasi, sebagian, dijeda atau selesai dengan catatan, beserta jumlah sukses, gagal, dilewati dan tersisa. Klik Lihat hasil untuk rincian, lanjutkan antrean yang belum diproses, dan siapkan pesan hanya bagi hasil berhasil. Jika daftar gagal dimuat ulang, periksa koneksi dan status aktual sebelum mencoba kembali. Tidak ada pengulangan otomatis pada baris gagal.
- Uji produksi: input password huruf kecil saja, pastikan popup menolak; input password sesuai aturan, pilih 1–2 Bala yang diizinkan, konfirmasi, periksa hasil dan penghitung aktif otomatis. Lanjutkan kelompok lainnya setelah berhasil. Aturan keamanan, database, nomor anggota, Auth dan akun pribadi tidak berubah.

## RIWAYAT — upgrade 2.1.5 → 2.1.6 (akses sosialisasi bersama dan akun pribadi)

1. Cadangkan Supabase/database dan catat commit lama. Pastikan migration_2_1_4.sql pernah diterapkan. **Jalankan hanya supabase/migration_2_1_6.sql** pada SQL Editor → New query → Run. Jangan menjalankan ulang schema atau koreksi nomor. Migrasi menambah registry sosialisasi, fungsi otorisasi dan reset pribadi, tidak menghapus Auth atau data.
2. Pertahankan konfigurasi Cloudflare runtime dan Supabase Auth sebelumnya (signup bebas OFF, Email Provider enabled, anonymous/manual linking OFF). Tidak perlu secret baru. Ekstrak ZIP ke root repository lama, push sekali, tunggu deploy, muat ulang website.
3. Admin → Akun & layanan Bala → 2. Buat & kelola akun Bala. Pilih mode Sosialisasi, isi password bersama min. 12 karakter, huruf besar/kecil, angka, simbol. Jangan gunakan password pribadi. Pilih anggota aktif bernomor tanpa konflik peran; semua anggota aktif termasuk akun pribadi lama dapat memiliki akses sosialisasi terpisah tanpa reset akun pribadi. Buat/perbarui N akses sosialisasi sekaligus.
4. Pantau kemajuan; jeda atau lanjutkan yang belum diproses. Daftar berhasil saja dimasukkan dalam pratinjau pesan sosialisasi kolektif; setelah antrean selesai klik Bagikan ke WhatsApp atau Salin pesan kolektif, tempel sekali di grup internal dengan persetujuan anggota. Password bersama hanya untuk ruang pengenalan (panduan, profil organisasi, berita dan kegiatan publik); tidak mengeluarkan sesi Auth, token, KTA, profil pribadi, iuran, laporan internal atau pengaduan pribadi. Tidak dapat dipakai mengubah password pribadi. Penghitung login terakhir sosialisasi hanya menunjukkan akses dibuat dan penggunaan credential, bukan bukti identitas.
5. Bala masuk melalui halaman yang sama: nomor KTA dan password sosialisasi, selesaikan Turnstile. Tidak ada kewajiban mengganti password. Ruang sosialisasi hanya berisi informasi publik; tampilan dapat tetap terbuka selama tab yang sama, tanpa data pribadi atau token. Jika keluar atau membuka tab baru, login ulang bila diperlukan. Pencabutan mencegah login bersama berikutnya; informasi publik yang sudah dibuka tetap publik. Akun pribadi yang sudah terhubung tetap dapat login dengan password pribadi lama. Jika masih terbatas (must_change dari rilis lama), tampilkan ruang sosialisasi dan opsi ubah password sukarela atau minta Reset pribadi. Tidak ada pembukaan data pribadi otomatis dari kredensial lama yang terbatas.
6. Bila Bala membutuhkan KTA digital/profil/iuran/koreksi, admin memverifikasi identitas penerima lewat jalur pribadi yang telah dikenal. Klik Aktifkan pribadi satuan atau pilih mode Pribadi kolektif (hanya jika seluruh penerima sudah diverifikasi). Password acak unik diberikan privat; akun pribadi baru dapat langsung membuka data sendiri tanpa wajib mengganti password. Setelah promosi, akses sosialisasi lama untuk anggota tersebut dicabut; admin boleh memberikannya lagi jika perlu, tetap tanpa hak pribadi. Password pribadi tidak disimpan plaintext; setelah hasil ditutup, gunakan Reset pribadi untuk pemulihan setelah identitas diperiksa. Perubahan password oleh anggota opsional. Reset mencabut sesi lama dan data pribadi ditahan jika operasi belum terkonfirmasi.
7. Cabut sosialisasi di baris anggota untuk menonaktifkan login bersama tanpa mengubah akun pribadi/KTA. Ganti password bersama dengan memilih ulang anggota terkait dan menerbitkan verifier baru. Verifier HMAC dilindungi kunci server yang sudah ada; jika SUPABASE_SERVER_KEY diputar, terbitkan ulang akses sosialisasi. Tidak ada password yang ditampilkan ulang dari database. Jangan memasukkan password/nomor warga nyata ke Git.
8. Uji produksi dengan dua Bala yang diizinkan: login password bersama tanpa token Auth pribadi, ruang terbatas, password salah ditolak, akun pribadi tetap dapat login dan tidak mengakses data lain, aktivasi pribadi tanpa wajib ganti, reset, pencabutan sosialisasi, dan login admin. Server memakai pembatasan login sebelumnya; bila satu jaringan dipakai banyak anggota dan dibatasi, lakukan bertahap atau menggunakan jaringan sendiri. Pengujian lokal bukan bukti produksi.

## RIWAYAT — upgrade 2.1.4 → 2.1.5 (aktivasi akun kolektif)

1. Pastikan versi 2.1.4 sudah berfungsi (SQL migration_2_1_4.sql telah dipasang dan login nomor KTA tersedia). Cadangkan data dan catat commit lama.
2. **Tidak perlu SQL baru atau menjalankan migrasi sebelumnya ulang.** Pengembangan ini memakai API dan otorisasi 2.1.4 yang sama. Pertahankan variabel/secret Cloudflare, Turnstile, dan setelan Supabase Auth: Allow new users to sign up OFF, Email Provider enabled, anonymous dan manual linking OFF; konfigurasi Confirm email lama tidak berubah.
3. Ekstrak ZIP ke root repository yang sama, commit/push sekali, tunggu deploy Cloudflare Pages sukses, muat ulang/login Admin Utama. Tidak mengubah KTA, QR, akun atau nomor lama.
4. Admin → Akun & layanan Bala → 2. Buat & kelola akun Bala. Cari nama/nomor, filter unit dan status akun, pilih nama aktif bernomor tanpa akun atau Pilih semua hasil filter. Pilihan di luar filter tetap dihitung dan disebutkan. Klik Buat N akun sekaligus dan konfirmasi.
5. Antrean berjalan berurutan melalui server yang memeriksa kembali keanggotaan dan hak Admin Utama pada setiap panggilan. Password sementara acak 16 karakter berbeda pada tiap anggota. Hanya operasi create (tidak ada reset massal). Akun lama atau data berubah dilewati atau ditolak. Jeda setelah akun ini menghentikan antrean setelah panggilan berlangsung selesai. Lanjutkan akun tersisa tidak mengulang baris gagal atau berhasil. Kegagalan menghentikan antrean; periksa pesan/status, lalu lanjutkan anggota yang belum diproses. Jika status penautan belum terkonfirmasi, periksa daftar terbaru dan Auth Users sebelum mencoba ulang. Jika terhubung tetapi password hilang, reset satuan setelah verifikasi identitas.
6. Untuk tiap akun berhasil, periksa kontak. Salin & buka WhatsApp membuka chat berdasarkan nomor HP Indonesia yang valid dan menyalin pesan privat; tempel, periksa penerima, kirim sendiri. Jika kontak tidak valid atau clipboard/WhatsApp tidak tersedia, gunakan Salin pesan privat/Lihat pesan privat dan kirim manual. Password tidak ada di URL WhatsApp, ekspor atau daftar KTA kolektif. Setelah disampaikan, Hapus password setelah dikirim. Jangan refresh/pindah halaman ketika masih memproses atau password belum disampaikan. Password hanya berada dalam memori halaman, tidak disimpan di clipboard oleh aplikasi kecuali admin memilih salin; clipboard perangkat harus dirawat. Jika tertutup, gunakan reset satuan, bukan akun baru.
7. Bagikan nama/nomor KTA kolektif lewat bagian 3 seperti sebelumnya. Tidak ada password bersama, ekspor password, WhatsApp otomatis atau pembuatan akun pengurus otomatis. Login pertama wajib ganti password seperti sebelumnya.
8. Uji produksi: pilih 2 anggota aktif bernomor yang belum punya akun, cek password berbeda, pesan privat sesuai kontak, satu login/ganti password, akun lama tidak berubah; uji filter unit, jeda dan duplikat. Jika tidak ada 2 anggota uji yang berwenang, jangan membuat data produksi fiktif. Build dan pengujian lokal bukan pengujian Supabase/WhatsApp produksi.

## RIWAYAT — upgrade 2.1.3 → 2.1.4 (login Bala dengan nomor KTA)
1. Cadangkan Supabase dan catat commit lama. Pastikan saat ini memakai 2.1.3 dan migration_2_1_2.sql sudah terpasang. Tunda pembuatan/undangan akun. **Jalankan hanya supabase/migration_2_1_4.sql** di SQL Editor, New query, Run. Jangan jalankan schema.sql, repair nomor atau migrasi lama ulang. Undangan lama yang belum dipakai dicabut. Akun lama tetap terhubung.
2. Cloudflare Pages → Settings → Variables & Secrets (Production): URL proyek (SUPABASE_URL atau VITE_SUPABASE_URL), VITE_SUPABASE_PUBLISHABLE_KEY atau VITE_SUPABASE_ANON_KEY, SUPABASE_SERVER_KEY, TURNSTILE_SECRET_KEY dan hostname sesuai domain. Gunakan nilai yang sudah digunakan layanan publik. Public key juga harus tersedia saat runtime; jika hanya build, tambahkan sebagai variable runtime. Jangan menambahkan secret dengan awalan VITE_. Tidak ada hosting email/SMTP baru untuk Bala.
3. Ekstrak ZIP ke root repo lama dan push sekali. Tunggu Cloudflare Pages deploy success. Pastikan /api/bala-account ikut terdeploy. Muat ulang SI-BMS dan login admin seperti sebelumnya. Supabase Auth → Sign In / Providers → **Allow new users to sign up OFF** → Save changes. Email provider tetap enabled; anonymous sign-in OFF, manual linking OFF. Confirm email dapat tetap OFF untuk konfigurasi Bapak; server membuat akun internal yang terkonfirmasi dan pendaftaran bebas ditutup. Jangan ubah email/password Admin Utama. Akun email lama tidak dihapus.
4. Admin → Akun & layanan Bala → 2. Buat & kelola akun Bala. Pilih satu anggota aktif bernomor. Tetapkan password kuat (12–72 byte dengan huruf besar, kecil, angka, simbol) atau Buat acak. Kirim pesan sementara sekali secara privat, bukan di grup. Catatan audit menyimpan tindakan, bukan password.
5. Uji di Incognito/perangkat lain: login menggunakan nomor lengkap KTA dan password sementara, selesaikan Turnstile. Wajib ganti password sebelum data privat, lalu login kembali dengan password baru. Uji password lama gagal, reset oleh admin, nonaktif, QR, dan akun admin. Bila ganti password berhasil tetapi sesi lama masih tampil, keluar, tunggu 2 detik, login kembali. Token Auth yang telah terbit dapat bertahan hingga kedaluwarsa; database memblokir data Bala saat reset/rotasi dan token lama setelah rotasi berhasil. Akun Bala lama yang sudah terhubung dapat login nomor KTA/kata sandi lama tanpa perubahan otomatis; email login lama masih didukung untuk kompatibilitas.
6. Bagikan daftar nomor pada bagian 3. Periksa nama dan nomor KTA aktif; klik Bagikan ke WhatsApp (pilih aplikasi dan grup internal, jika tidak tersedia teks disalin), Salin daftar, atau Unduh TXT. Tidak memasukkan password, email, kontak, QR, token atau data lain. Pastikan izin sebelum share. Tidak ada pengiriman WhatsApp otomatis.
7. Jika lupa password, admin memeriksa identitas lalu Reset kata sandi. Akun internal menggunakan alias acak pada domain contoh example.com (bukan email sungguhan); tidak memerlukan inbox. Pemulihan email untuk akun nyata lama saja. Jika penautan tidak terkonfirmasi, segarkan daftar dahulu; cek Auth Users untuk akun internal tanpa peran dan jangan menautkan/mereset akun pengurus lain. Bila operasi kata sandi gagal, data pribadi tetap ditahan demi keamanan; tunggu paling lama 5 menit jika operasi belum selesai, lalu admin reset ulang.
8. Uji produksi diperlukan: Auth, Cloudflare Functions, Turnstile dan email admin lama. Pengujian lokal memakai PGlite dan mock HTTP, bukan proyek BMS produksi.

## RIWAYAT — Pembaruan tampilan KTA 2.1.3

Jika sudah menggunakan 2.1.2, langsung ekstrak ZIP, salin ke root repository, commit/push, tunggu deployment Cloudflare Pages dan muat ulang. Tidak ada SQL, migrasi atau secret baru. Tidak perlu menjalankan ulang koreksi nomor. Semboyan Satu Tanah • Satu Darah • Satu Hati tampil di bawah judul KARTU TANDA ANGGOTA dalam tampilan dan cetak/PDF serta PNG portal Bala. Cetak atau unduh ulang KTA untuk format baru; nomor, QR, status, dan informasi tetap sama. Panduan Admin dan Publik diselaraskan.

## RIWAYAT — pembaruan penomoran anggota 2.1.2 (hanya bila belum diterapkan)

Untuk pengguna SI-BMS 2.1.0/2.1.1 yang sudah menerapkan migration_2_1_0.sql:

1. Cadangkan database/Storage. Tunda aktivasi anggota selama pembaruan. Catat commit/deployment sebelumnya.
2. Supabase → SQL Editor → New query → salin seluruh isi **supabase/migration_2_1_2.sql** → Run. Migrasi menambahkan penghitung transaksional, mempertahankan semua nomor dan QR yang sudah tercatat, serta tidak menggunakan sequence lama lagi. Gagal transaksi dan edit profil tidak menghabiskan nomor.
3. **Koreksi opsional khusus kondisi awal 2026:** apabila hanya satu rekaman bernomor BMS-2026-000003 dan berstatus Aktif, pastikan nomor 000001/000002 tidak pernah diterbitkan secara sah, tidak ada kartu/dokumen lain yang menggunakan nomor tersebut, dan kartu 000003 dapat ditarik/dicetak ulang. Setelah memastikan ini, jalankan seluruh **supabase/repair_first_member_number_2026.sql** sebagai query terpisah. Skrip mengunci perubahan rekaman, memeriksa kondisi aktual, riwayat penghapusan dan dokumen tersimpan, mengubah nomor saja menjadi BMS-2026-000001, mempertahankan QR/ID/relasi dan mencatat koreksi. Jika ada error, hentikan; jangan paksa reset atau menonaktifkan trigger manual. Nomor yang pernah diterbitkan di luar aplikasi tidak dapat diketahui SQL.
4. Pastikan hasil koreksi menampilkan BMS-2026-000001, Aktif. Cetak ulang KTA dan tarik kartu lama; pindai QR untuk mengecek nomor baru. Jika kondisi tidak memenuhi, pertahankan nomor lama dan evaluasi secara manual.
5. Ekstrak ZIP, salin ke root repository lama, commit/push sekali. Tidak perlu menambah secret Cloudflare. Setelah deployment, login dan periksa versi 2.1.2 serta panduan. Aktifkan anggota berikutnya hanya jika persyaratan AD/ART terpenuhi; setelah koreksi berhasil nomor berikutnya 000002. Jangan memakai orang fiktif untuk menghabiskan nomor produksi.
6. Nomor keanggotaan berjalan menerus lintas tahun, tahun pada prefix adalah tahun penerbitan pertama. Jangan mereset setiap tahun. Nomor tetap saat edit/nonaktif/aktif kembali. QR baru diterbitkan ketika status kembali Aktif. Tidak ada fasilitas ubah nomor biasa.

Uji lokal: npm run test:member-number (reproduksi 000003, koreksi, migrasi ulang, gagal transaksi, rollback, upsert, do nothing, perubahan status, QR, batas akses). Uji database produksi tetap dilakukan setelah backup dan migrasi. Pengujian lokal menggunakan PGlite; tidak mensimulasikan beberapa koneksi produksi secara serentak.

## ARSIP — Pembaruan panduan 2.1.1 (23 Desember 2026)

Untuk rilis 2.1.1 saja, jika versi 2.1.0 sudah aktif, **tidak ada migrasi SQL baru**. Rilis 2.1.2 tetap memerlukan migrasi di atas. Cadangkan proyek, salin file paket ke root repository yang sama, lalu commit dan push sekali. Tidak perlu menambah Cloudflare secret atau membuat ulang database. Jika masih 2.0 dan belum menjalankan migrasi 2.1, ikuti petunjuk pada bagian berikut.

- Navigasi cepat pada Dashboard, Kepengurusan, Keanggotaan, Akun & layanan Bala.
- Panduan Admin berisi langkah impor di Pusat tata kelola, penautan, verifikasi AD/ART, KTA, konfigurasi email, aktivasi/pemulihan akun, koreksi profil, hak akses dan layanan.
- Panduan publik mencakup pengurus hasil impor, aktivasi akun, KTA, koreksi dan layanan.
- Setiap rilis yang mengubah fitur/alur harus memperbarui kedua panduan, README dan materi sosialisasi bila relevan. Lihat AGENTS.md dan docs/PANDUAN_RILIS.md. Pemeriksaan build mengecek kesamaan versi panduan/aplikasi, tetapi bukan pengganti tinjauan isi.

## ARSIP — Upgrade dari SI-BMS 2.0 ke 2.1.0 (bukan untuk pengguna 2.1.3)

1. Buat cadangan basis data, Storage, dan catat commit/deployment 2.0. Uji dahulu di proyek terpisah bila memungkinkan.
2. **Supabase SQL Editor → New query → jalankan seluruh isi `supabase/migration_2_1_0.sql`**. Hanya bila versi 2.0 sudah terpasang. Jangan menjalankan schema.sql, jangan hapus data/akun. Migrasi transaksi, tambahan; eksekusi ulang telah diuji secara lokal. Bila SQL error, hentikan dan minta bantuan.
3. Ekstrak paket ke root repository lama, commit dan push sekali. Cloudflare Pages harus memakai konfigurasi sebelumnya (npm run build, dist). Tidak ada environment variable/secret Cloudflare baru; jangan masukkan .env atau data anggota ke Git.
4. Buka si-bms.pages.dev dan hard refresh jika masih melihat versi lama. Login Admin Utama → Akun & layanan Bala. Undangan awalnya dijeda. Data website, pendaftaran dan layanan masyarakat lama serta QR lama tetap ada.
5. Impor CSV kepengurusan dari paket 2.0 melalui Pusat tata kelola → Impor susunan pengurus. Periksa hasilnya di Kepengurusan. CSV terpisah jangan diunggah ke GitHub. Lakukan pratinjau, cek ejaan, jabatan, masa bakti, SK dan kemungkinan rangkap jabatan. Dokumen mencatat 53 jabatan, bukan daftar 69 nama; jangan membuat 69 akun otomatis.
6. Akun & layanan Bala → Hubungkan pengurus hasil impor. Pilih satu data jabatan. Bila sudah terdaftar, pilih data Bala yang sama (tidak membuat anggota baru). Bila belum, isi kontak, domisili, email opsional; buat calon Bala berstatus Menunggu verifikasi. Sistem menolak kemungkinan duplikat nama/kontak/email pada alur ini; periksa identitas dan tautkan yang benar. Untuk nama yang memang sama, gunakan pendataan manual terverifikasi sebagai pengecualian. Beberapa jabatan orang yang sama dapat ditautkan ke satu Bala.
7. Keanggotaan → calon Bala → cek syarat AD/ART, jenis Bala, dasar persetujuan dan unit bila relevan. Ubah ke Aktif hanya setelah memenuhi syarat. Nomor dan QR KTA dibuat oleh database. Hubungan dengan jabatan tidak mengubah status jabatan, tidak mengaktifkan akun, dan tidak dengan sendirinya mempublikasikan profil.
8. Sosialisasikan ke internal. Akun pengurus per bidang, Ketua, Bendahara, dll. belum perlu dibuat. Peran 2.0 tetap tersedia untuk pengembangan selanjutnya; persetujuan oleh pejabat yang diwajibkan AD/ART tidak otomatis dialihkan ke Admin Utama.

## ARSIP — Pengaktifan portal Bala 2.1.0 (undangan dihentikan di 2.1.4, jangan ikuti)

- Supabase → Authentication: izinkan email/password signup, **Confirm email ON**, minimum kata sandi yang sesuai (UI aktivasi minimal 10 karakter).
- Authentication → URL Configuration: Site URL `https://si-bms.pages.dev`; Redirect URLs tambahkan `https://si-bms.pages.dev/?bms_flow=activate` dan `https://si-bms.pages.dev/?bms_flow=recovery`. Jika domain berbeda, sesuaikan dengan domain produksi. Uji link email pada domain yang sebenarnya. Jangan gunakan wildcard domain lain.
- **Custom SMTP**: layanan SMTP bawaan Supabase terbatas pada email anggota tim proyek dan bukan untuk produksi. Konfigurasikan penyedia email SMTP milik organisasi dan alamat pengirim terverifikasi; uji konfirmasi email dan lupa kata sandi menggunakan alamat uji. Tidak perlu menyimpan SMTP key di GitHub atau Cloudflare.
- Referensi: https://supabase.com/docs/guides/auth/auth-smtp ; https://supabase.com/docs/guides/auth/redirect-urls.
- Setelah pengujian email, Admin → Akun & layanan Bala → Buka undangan. Pilih Bala aktif bernomor, masukkan alamat email miliknya yang sudah dikonfirmasi secara terpisah, buat tautan, salin dan kirim secara pribadi. Jangan kirim di grup umum. Undangan satu kali, berlaku 7 hari, tersimpan dalam database hanya hash; dapat dicabut. Undangan baru menggantikan undangan sebelumnya yang belum dipakai.
- Bala membuka tautan, membuat kata sandi sendiri, mengonfirmasi email, membuka kembali tautan privat, masuk dan menautkan akun. Jika sesi konfirmasi sudah aktif, klik Hubungkan akun Bala. Akun pribadi yang sudah terhubung tidak diundang ulang; gunakan Lupa kata sandi. Pendaftaran Auth tanpa undangan tidak memberikan hak akses organisasi.
- Akun Bala dengan status tidak aktif tidak dapat membuka profil/KTA/fitur privat. Admin teknis Supabase tetap memiliki kewenangan teknis di database, sehingga jaga kerahasiaan akses.
- Bila email belum siap, tetap gunakan admin dan pendataan; tunda pengiriman undangan.
- Pemberitahuan bersifat informasi dalam portal, bukan WhatsApp otomatis/push sistem.

## Portal pribadi Bala

Masuk SI-BMS dengan nomor KTA → Ringkasan, Profil & koreksi, Ubah kata sandi, KTA digital (tampilan/cetak PDF dan unduh PNG), Iuran sukarela tercatat atas relasi anggota sendiri, Kegiatan publik, Ringkasan laporan disetujui dan dibagikan, Layanan masyarakat dan pengaduan internal rahasia. Data KTA dan profil berasal dari sumber yang sama. Koreksi nama/kontak/domisili/email kontak masuk antrean admin, tidak mengubah email akun, nomor/status keanggotaan. KTA PNG menggunakan kartu hitam emas dengan QR dan informasi tekstual; logo resmi tampil pada kartu cetak/PDF. Pembaruan profil/antrean berkala saat tab aktif. Pengaduan internal hanya tersedia jika ada akun penerima sesuai AD/ART; jangan alihkan ke admin umum. Layanan publik menggunakan bukti penerimaan dan kode pelacakan seperti sebelumnya.

## ARSIP — Checklist versi 2.1.0 (gunakan checklist 2.1.4 di atas)

- [ ] Login Admin Utama, cek versi, data sebelumnya dan pengajuan lama.
- [ ] Impor contoh kepengurusan atau data sah, pilih tautkan existing Bala, pastikan tidak duplikat.
- [ ] Buat calon dari jabatan belum terhubung, status Menunggu verifikasi, tidak ada KTA sebelum aktif.
- [ ] Setelah verifikasi, aktifkan; cek QR dan nomor KTA.
- [ ] Setelah SMTP siap, kirim undangan privat ke email uji. Konfirmasi, buka lagi undangan, aktivasi dan login.
- [ ] Verifikasi portal hanya menampilkan data sendiri; cek koreksi profil sampai admin menyetujui/menolak; cek nomor KTA tetap.
- [ ] Uji cetak/PNG KTA, riwayat iuran, kegiatan, laporan yang dibagikan, layanan publik, lacak pengajuan.
- [ ] Uji logout, password recovery, undangan dicabut, akses keanggotaan tidak aktif dan akun admin.
- [ ] Tunda pengaduan internal bila tidak ada akun pihak berwenang; gunakan jalur pribadi. Sosialisasikan tanpa membagikan kata sandi.
- [ ] Uji ponsel (iPhone/Android), PWA, koneksi produksi dan email nyata.

Pengujian lokal paket: `npm run build`, `npm run test:v21`, `npm run test:v2`, `npm run test:submit`. Pengujian PGlite menyimulasikan PostgreSQL/Auth dan bukan bukti email/hosting produksi. Browser lokal tidak tersedia untuk uji visual end-to-end saat rilis ini. Pengujian langsung produksi dilakukan setelah push.

Untuk instalasi baru pada proyek kosong saja: schema.sql → migration_1_3_0.sql → migration_2_0_0.sql → migration_2_1_0.sql → migration_2_1_2.sql. Pengguna 2.0 yang sudah berjalan hanya menjalankan migrasi 2.1.0 kemudian 2.1.2. Jangan jalankan skrip koreksi pada instalasi baru.

---

# Referensi rilis SI-BMS 2.0 — Sistem Informasi Manajemen Organisasi Bala Melayu Senganan Terintegrasi Berbasis AD/ART

Rilis 2.0.0 | React + TypeScript + Vite, Supabase Auth/Postgres/Storage, Cloudflare Pages + Pages Functions. Identitas hitam dan kuning emas dipertahankan.

## Arsip tahap 2.0 — jangan ulangi instruksi migrasi ini jika 2.0 sudah terpasang

**JANGAN menjalankan schema.sql ulang. JANGAN menghapus database, tabel, akun, storage, secret atau proyek.** Migrasi 2.0 bersifat tambahan, mengubah aturan akses dan status, mempertahankan data 1.x. Anda tetap memakai GitHub, Supabase, Cloudflare dan Turnstile yang sama.

1. Buat cadangan database dan Storage serta catat deployment/commit sebelumnya. Jika memungkinkan, uji pada proyek Supabase terpisah dengan data fiktif terlebih dahulu.
2. Ekstrak ZIP. Supabase → SQL Editor → New query. Salin seluruh isi **supabase/migration_2_0_0.sql** dan klik Run. Pastikan hasil Success. Jika register layanan 1.3.0 belum dipasang, jalankan migration_1_3_0.sql terlebih dahulu. Tidak perlu menjalankan schema.sql pada database lama. Migrasi 2.0 teruji dapat dijalankan ulang, tetapi cukup sekali. Transaksi SQL dibungkus BEGIN/COMMIT; jika error, hentikan dan minta bantuan, jangan push dahulu.
3. Salin isi ZIP ke root repo GitHub SI-BMS yang sama. Commit/push **sekali**; biarkan Cloudflare Pages membangun versi baru. Build command npm run build, output dist. Variabel/secret lama tetap digunakan.
4. Buka domain lama, hard refresh sekali atau buka tab baru. Masuk akun Admin utama. Pastikan data anggota, pengaduan, nomor KTA, profil dan publikasi lama masih ada. Verifikasi KTA dan pelacakan lama tetap berjalan.
5. Profil website: muat draf AD/ART ke kolom yang masih kosong bila diperlukan. Periksa teks dan legalitas berdasarkan dokumen sah. Isi batas nominal pengeluaran dan nomor keputusan penetapan bila sudah ditetapkan. Jika belum, kosongkan — persetujuan belanja tidak akan diloloskan. Jangan menebak nilai. Simpan profil.
6. Pusat tata kelola: periksa 12 bidang. Impor CSV kepengurusan dari dokumen sumber (file terpisah, **jangan push CSV nama ke repo GitHub**). Semua 53 baris jabatan calon impor berstatus Nonaktif, tidak publik; cocokkan kemungkinan nama ganda dan keputusan pengangkatan. Jumlah 69 anggota (66 laki-laki, 3 perempuan) dalam dokumen adalah total agregat, bukan daftar nama lengkap. Jangan membuat 69 akun/nomor anggota otomatis.
7. (Riwayat 2.0; sejak 2.2.7 gunakan menu Manajemen Akun Pengurus/Akun & layanan Bala.) Buat akun pengurus/Bala di Supabase Authentication → Users secara manual. Salin UUID pengguna → Pusat tata kelola → Hak akses akun, pilih peran. Koordinator wajib bidang; Bala wajib kaitan anggota aktif. Satu akun satu peran. Akun lama tetap admin/editor/reviewer/bendahara. Admin tidak dapat menurunkan perannya sendiri. Gunakan Auth untuk menonaktifkan akun yang tidak lagi bertugas.
8. Uji dengan akun berbeda: Ketua, Bendahara, Pakar, Koordinator dua bidang, Bala, dan pengaduan ke penerima tertentu. Jangan memakai data pribadi nyata untuk uji awal.
9. Bila masalah deploy, kembali ke commit Cloudflare sebelumnya, namun jangan mereset database. Migrasi mempertahankan fungsi lama tetapi aturan baru (aktivasi anggota, belanja, hak akses) tetap aktif; frontend lama tidak mengetahui field baru. Jika perlu pemulihan database, gunakan backup terverifikasi dan hati-hati agar pengajuan baru tidak hilang.

## Instalasi baru (hanya proyek kosong)

Jalankan supabase/schema.sql, kemudian migration_1_3_0.sql, migration_2_0_0.sql, migration_2_1_0.sql, migration_2_1_2.sql dan migration_2_1_4.sql secara berurutan. Jangan jalankan repair_first_member_number_2026 pada proyek baru. Buat akun Auth Admin dan insert mapping melalui SQL Editor sebagaimana panduan schema awal. Konfigurasi env/secret mengikuti petunjuk 1.x di bagian arsip.

## Empat chapter dalam satu paket

1. **Organisasi dan kebalaan:** master 12 bidang kode B01–B12 (Pasal 19/susunan pengurus); unit wilayah terpisah, impor CSV preview, jenis Bala, persyaratan Pasal 13, dasar persetujuan, status dan riwayat, masa bakti ≤4 tahun, KTA QR aktif, akses role + RLS. Masa awal/akhir, data pendiri, dan dua periode berturut-turut perlu verifikasi keputusan; belum ada otomatisasi pemilihan atau penetapan sanksi.
2. **Tata kelola:** jenis rapat, register kehadiran pilihan (atau angka dari register sah), indikator Pasal 23–27/40–41, keputusan terkait forum selesai, program bidang, kegiatan dan dokumen terkait, kerja sama persetujuan Ketua; komitmen keuangan/jangka panjang harus merujuk keputusan Rapat Pengurus. Kuorum dan voting merupakan alat bantu; pengesahan, penundaan, usulan 1/3 MLB, pemberitahuan 7 hari dan ketentuan khusus diperiksa manual menggunakan berita acara.
3. **Keuangan dan pengawasan:** transaksi masuk/keluar, kas bank/tunai, iuran sukarela tanpa tunggakan, alur persetujuan pengeluaran (semua belanja disetujui Ketua sebagai pengendalian tambahan; di atas batas wajib keputusan Rapat Pengurus), nominal + bukti, buku kas bulanan/tahunan, saldo dihitung dari transaksi tercatat, inventaris/pemeriksaan fisik, pengawasan serta rekomendasi, laporan berkala. LPJ tahunan harus diperiksa Pakar sebelum disetujui Ketua. Data tercatat/disetujui dikunci; koreksi melalui rekaman revisi/penyesuaian terpisah. Rekonsiliasi bank, koreksi saldo awal resmi, tutup buku dan penerimaan LPJ musyawarah tetap kegiatan administratif manual; belum ada penutupan periode otomatis.
4. **Portal dan layanan:** draf identitas AD/ART, publikasi pengurus hanya jika dipilih, pendaftaran umum dengan persyaratan, layanan masyarakat tetap terlindungi Turnstile dan nomor register, portal Bala pribadi, KTA digital, laporan ringkas yang disetujui dan dibagikan, pengaduan internal Pasal 39 langsung ke peran penerima (Ketua/Kehormatan/Pembina/Pakar) dan pelapor Bala aktif. Admin aplikasi tidak membaca pengaduan internal. Akun dengan peran penerima yang sama dapat membaca pengaduan pada peran tersebut; bukan penugasan individu. Pengaduan di luar publikasi/ekspor laporan umum; bukti privat. Estimasi 30 hari kerja Senin–Jumat; penerima mengonfirmasi hari libur dan alasan perpanjangan secara manual. Tidak ada pengiriman WhatsApp/push eksternal. Refresh otomatis saat tab aktif untuk antrean lama dan penerima/pelapor pengaduan internal; PWA dipertahankan.

## Batasan dan keputusan yang perlu disahkan

- Gunakan nama bidang Pasal 19 (Kepemudaan dan Olahraga, Pendidikan dan Akhlak), bukan variasi Pasal 28, sampai pengurus menegaskan penamaan.
- Dokumen pengurus tidak memuat tanggal awal/akhir tiap jabatan atau daftar anggota pendiri yang lengkap. Impor bersifat draf nonaktif; periksa nama yang mirip, ejaan dan jabatan sebelum publikasi.
- Draf AD/ART tidak otomatis dipublikasikan atau mengklaim legalitas. Pengurus perlu memastikan versi yang disahkan.
- Peran aplikasi merupakan rancangan kontrol digital, bukan pengganti mandat organisasi. Admin teknis tidak diberi akses pengaduan internal di aplikasi; pengelola database Supabase secara teknis tetap dapat mengakses database, sehingga harus terikat kebijakan kerahasiaan.
- Pada 2.1.4 akun Bala diberikan setelah verifikasi dan pembuatan akun oleh Admin Utama; undangan email lama dinonaktifkan. Pendaftaran Auth bebas harus OFF. Koreksi data anggota melalui persetujuan Admin Utama. Pemungutan suara bukan e-voting; tidak ada tanda tangan elektronik resmi.
- Demo hanya simulasi lokal. Pengujian database menggunakan PostgreSQL PGlite, Auth dan Storage disimulasikan. Build dan SQL tidak membuktikan koneksi produksi Anda; uji setelah deploy. Pengujian Playwright disediakan, tetapi pada sesi pembuatan ini Chromium lokal tidak dapat dijalankan karena executable belum tersedia.

## Pengujian
- npm run build (TypeScript, Functions, Vite)
- npm run test:schema (schema lama, regresi)
- npm run test:v2 (SQL migrasi data lama, idempotensi, peran dan isolasi bidang, persetujuan, privasi Bala/pengaduan, publikasi laporan)
- npm run test:submit (Cloudflare Pages Functions dengan mock)
- npm run test:v214 (SQL tambahan, isolasi, login, penggantian password wajib dan migrasi ulang)
- npm run test:bala-account (API akun mock dan daftar KTA kolektif)
- npm run build lalu BMS_CHROME=/path/to/chromium python tests/governance-ui-test.py (uji UI simulasi; browser harus tersedia).
- Uji fitur lama menggunakan checklist manual produksi, jangan menganggap pengujian simulasi sebagai verifikasi server nyata.

---

# Arsip petunjuk rilis 1.x (untuk referensi konfigurasi saja)

**Instruksi migrasi rilis 2.1 di bagian paling atas selalu diutamakan.** Petunjuk yang menyebut tidak ada migrasi baru hanya berlaku pada rilis lama.

# SI-BMS | Sistem Informasi Terintegrasi Bala Melayu Senganan
**Rilis 1.3.4 — Pembaruan otomatis antrean pendaftaran dan layanan (23 Desember 2026).** React + TypeScript + Vite, Supabase Auth/Postgres/Storage, Cloudflare Pages + Pages Functions. Pengguna membuat proyek Supabase, repo GitHub dan Pages secara manual; paket ini bukan layanan yang sudah online.

## Pembaruan 1.3.4 — pengajuan baru tanpa refresh browser
- Dashboard, Keanggotaan dan Aspirasi masyarakat bagi Admin utama/Verifikator memeriksa dua antrean dari database setiap 10 detik selama tab aktif. Kembali ke tab atau koneksi pulih memicu pemeriksaan tambahan.
- Hanya data keanggotaan dan aspirasi diperbarui, menggunakan sesi pengguna serta RLS yang sudah ada. Tidak ada perubahan schema, publikasi Realtime, migrasi, atau konfigurasi Cloudflare/Supabase. Tidak ada secret baru.
- Filter, pencarian, formulir edit, dan data modul lain dipertahankan. Kegagalan jaringan tidak mengosongkan daftar yang sudah dimuat; status pemeriksaan ditampilkan dan dicoba kembali. Tombol muat ulang manual tetap tersedia.
- Polling dihentikan ketika portal publik, logout, tab tersembunyi, atau membuka modul lain. Waktu aktual tergantung koneksi, bukan notifikasi push.
- Jalankan tests/auto-refresh-test.py dengan build produksi mock. Setelah deploy, uji dengan dua tab/perangkat: admin tetap membuka Keanggotaan, kirim satu data contoh dari portal publik, tunggu sekitar 10 detik. Jangan memasukkan data nyata dalam pengujian.
- Perubahan aplikasi 1.3.4 hanya menyelesaikan pembaruan otomatis antrean, belum menerapkan rancangan pengembangan AD/ART.

## Pembaruan 1.3.3 — perbaikan "Layanan pengajuan belum dikonfigurasi"
Pesan lama berasal dari Pages Function (HTTP 503), sebelum data disimpan atau token Turnstile diperiksa di server. Keberhasilan widget Turnstile di browser hanya menandakan site key berfungsi, bukan secret key/server lengkap.

1. Push paket terbaru ke repo SI-BMS yang sama. Tidak ada perubahan schema, RLS atau migrasi database. Jangan menjalankan schema.sql ulang.
2. Cloudflare → Workers & Pages → SI-BMS → Settings → Variables and Secrets → **Production**. Lengkapi konfigurasi sesuai tabel di bawah. Pastikan URL proyek benar dan sama dengan URL frontend. SUPABASE_SERVER_KEY adalah secret Supabase (sb_secret_...), atau legacy service_role, bukan publishable key/anon key. TURNSTILE_SECRET_KEY adalah secret dari widget yang sama dengan VITE_TURNSTILE_SITE_KEY. Masukkan kedua secret sebagai Secret/Encrypt, bukan di GitHub, bukan dengan prefix VITE_.
3. Simpan dan buat deployment Production baru (Retry deployment / push commit). Setting baru berlaku pada deployment berikutnya. Jangan mengubah project Supabase atau data yang sudah ada.
4. Masuk Admin utama → Profil website → Formulir publik → Kesiapan server pengajuan. Klik Periksa kesiapan server. Status membaca binding runtime aktual; pemeriksaan format/presensi **bukan** verifikasi bahwa secret valid dan database dapat menerima data. Detail hanya diberikan melalui sesi Admin utama yang diverifikasi Supabase. Nilai secret tidak pernah dikirim ke browser. Jika detail tidak tersedia, login kembali dan periksa konfigurasi public URL/key runtime.
5. Pastikan pilihan Ya tersimpan dan kebijakan privasi tersedia. Uji sekali dengan data fiktif, pastikan pendaftaran muncul di Keanggotaan berstatus Menunggu verifikasi. Uji pengaduan (nomor dan kode akses, pelacakan, tindak lanjut).
6. Fallback aman: bila SUPABASE_URL belum diset, gunakan VITE_SUPABASE_URL yang sudah tersedia pada runtime Pages; bila keduanya terisi tetapi berbeda, pengajuan ditolak. Bila TURNSTILE_HOSTNAME kosong, hanya si-bms.pages.dev diterima. Domain lain wajib dikonfigurasi eksplisit. Nama alternatif SUPABASE_SECRET_KEY / SUPABASE_SERVICE_ROLE_KEY diterima jika SUPABASE_SERVER_KEY kosong. Secret Supabase dan Turnstile tetap wajib; tidak ada fallback ke kunci publik dan tidak ada bypass CAPTCHA/RLS.
7. GET /api/submit memeriksa kesiapan tanpa menyimpan data; publik hanya menerima status ready. Portal memeriksa kesiapan sebelum menampilkan formulir. POST tetap memverifikasi origin, CAPTCHA, hostname, action dan validasi database. Jangan gunakan secret produksi dalam command/test lokal.

Pengujian: npm run test:submit (preflight, batas akses detail admin, fallback, konfigurasi tidak valid, dua jalur pengajuan, penolakan CAPTCHA/RPC); npm run test:schema (role, migrasi, pelacakan). Build dengan public mock dan jalankan tests/submission-readiness-test.py untuk uji browser simulasi. Tidak mengakses data atau kredensial produksi. Hasil lokal 1.3.3: build produksi mock, SQL, endpoint, uji mobile kesiapan server dan dua pengajuan, simpan profil dan PWA lulus.

## Pembaruan 1.3.2 — Simpan profil dan pembukaan formulir
- Jika salah satu formulir disetel Ya, kebijakan privasi yang telah disetujui organisasi wajib diisi. Petunjuk muncul di dekat pilihan, dan popup kegagalan mengarahkan fokus ke kolom kebijakan. Pilihan yang belum disimpan tetap tersedia untuk diperbaiki.
- Popup sukses hanya tampil setelah database mengembalikan baris profil yang diperbarui; RLS/akses, jaringan dan kegagalan lain menghasilkan popup kesalahan yang dapat ditindaklanjuti. Data profil yang terkonfirmasi langsung ditampilkan tanpa bergantung pada pemuatan ulang modul lain.
- Panel Formulir publik menampilkan status tersimpan pendaftaran, pengaduan, kebijakan privasi, dan keberadaan site key. Pengaturan keamanan server tetap perlu uji kirim. Dua status pembukaan ditampilkan terpisah. Jika site key Turnstile belum tersedia, popup mengingatkan bahwa pengaturan tersimpan tetapi pengiriman belum siap; site key saja tidak membuktikan kesiapan secret/server. Lakukan uji pengiriman sebelum membuka layanan kepada masyarakat.
- Tidak ada perubahan schema, migrasi, RLS atau konfigurasi backend. Jika versi 1.3.0 sudah terpasang, cukup commit/push file paket terbaru ke repo yang sama. Setelah deploy, login Admin utama, lengkapi kebijakan privasi, pilih Ya, simpan, lalu refresh dan cek status kedua formulir.
- Uji lokal produksi simulasi (bukan database langsung): build seperti petunjuk pengujian PWA, kemudian jalankan `BMS_CHROME=/path/to/chromium python tests/profile-save-test.py`.
 
### Hasil pengujian lokal rilis 1.3.2
| Pengujian | Hasil |
|---|---|
| Build TypeScript/Vite demo dan produksi simulasi | Lulus |
| Profil, popup, validasi privasi, kegagalan akses/server, pemeriksaan status setelah refresh, pengaturan terpisah | Lulus |
| 12 modul pengelolaan: keanggotaan, kepengurusan, program, kegiatan, publikasi, layanan, surat, rapat, keuangan, inventaris, unit, arsip | Lulus (alur utama) |
| Portal publik: beranda, profil, budaya, berita, kegiatan, galeri, kontak, kebijakan privasi, panduan, daftar anggota, 5 jenis layanan, pelacakan, verifikasi KTA | Lulus (demo dengan data fiktif) |
| Dokumen otomatis, ekspor CSV, lampiran, audit, pembatasan peran, SQL schema/migrasi dan endpoint pengajuan | Lulus (simulasi lokal) |
| PWA, tampilan desktop/mobile, tema hitam emas dan cache statis offline | Lulus |
 
Jalankan `tests/ui-test.py`, `tests/modules-test.py`, dan `tests/theme-test.py` setelah build demo serta `node scripts/preview.mjs`; jalankan `tests/profile-save-test.py` dan `tests/pwa-test.py` setelah build produksi mock; jalankan `npm run test:schema` serta `npm run test:submit`. Pengujian ini tidak memakai database atau secret produksi. Uji akhir pada deployment aktual tetap diperlukan untuk memverifikasi konfigurasi Turnstile, jaringan, Supabase Auth/Storage, RLS dan penerimaan data publik lintas perangkat. Jangan memasukkan data pribadi nyata untuk uji awal.
 
## Riwayat pembaruan 1.3.1 — Identitas visual Marwah BMS
- Tema utama **Hitam #111111**, aksen **Kuning Emas #D4AF37**, hitam gelap #080808, latar gading #FAF9F5. Header publik/pengelola, sidebar, tombol utama, hero, footer, KTA dan ornamen disesuaikan; teks tetap kontras. Warna hijau status sukses dan merah kesalahan tetap sebagai indikator fungsi, bukan identitas utama.
- Pengaturan profil lama yang masih memakai warna bawaan #164B3C dan #D5B46E otomatis ditampilkan sebagai hitam/emas pada pembacaan profil. Nilai pilihan khusus selain warna bawaan dipertahankan agar pengaturan lain tidak diubah diam-diam. Pada Profil website, tombol **Gunakan warna BMS** mengisi preset; klik Simpan profil untuk menyimpannya ke database.
- Ikon monogram PWA, manifest, tema browser, serta halaman offline diubah menjadi hitam dan emas. Ikon PWA yang sudah dipasang mungkin memerlukan waktu untuk diperbarui oleh browser; tutup/buka kembali atau pasang ulang bila masih memakai ikon lama.
- **Bila rilis 1.3.0 sudah diterapkan, tidak ada migrasi SQL baru.** Ekstrak paket ke repo yang sama, commit/push, tunggu Cloudflare. Jangan jalankan schema atau migrasi ulang. Jika belum pernah menjalankan migrasi 1.3.0, ikuti langkah versi 1.3.0 di bawah. Semua fungsi dan struktur layanan dipertahankan.

## Riwayat pembaruan 1.3.0 — WAJIB migrasi tambahan sebelum push
**Untuk pengguna SI-BMS yang telah berhasil online:** backup database (dan lakukan pengujian migrasi pada salinan/staging jika memungkinkan), lalu di Supabase > SQL Editor > New query, tempel seluruh isi `supabase/migration_1_3_0.sql` dan Run. Jangan jalankan ulang `supabase/schema.sql`. Migrasi bersifat transaksional, dapat dijalankan ulang dengan aman, hanya menambahkan register/riwayat layanan serta RPC dan trigger baru. Pengajuan lama diberi nomor dan status saat migrasi, bukan riwayat fiktif; data inti tetap. Setelah transaksi berhasil, ekstrak paket ke repo yang sama dan commit/push. Konfigurasi Supabase/Cloudflare tetap, tanpa secret tambahan. Untuk instalasi baru, jalankan schema.sql lalu migration_1_3_0.sql secara berurutan sebelum membuka formulir.
- Nomor pengajuan server `BMS-LAY-YYYY-000001` unik dan kode akses UUID acak. Pengajuan lama/input dibantu mendapatkan nomor otomatis. Setelah submit publik, simpan/unduh bukti nomor dan kode rahasia.
- **Lacak pengajuan** (`/#track`) memerlukan nomor + kode; hanya menampilkan status dan perubahan status, bukan identitas, isi, penanggung jawab, atau lampiran. Kode tidak dikirim dalam URL dan tidak disimpan halaman pelacakan. Simpan bukti dengan aman.
- Admin utama/verifikator: Aspirasi masyarakat > ikon Tindak lanjut layanan: status, penanggung jawab dari Kepengurusan (opsional), catatan tambahan dengan histori, bukti privat via Lampiran. Riwayat tidak disunting/dihapus dari aplikasi; status Ditutup menggantikan hapus. Penugasan tidak memberikan akses akun tambahan. Isi catatan dan berkas seperlunya.
- Perubahan status otomatis terlihat di halaman pelacakan; status dicek ulang tiap 30 detik selama halaman terbuka. Salin pemberitahuan untuk pengiriman WhatsApp/email manual setelah disimpan. Belum ada push notification, email/WhatsApp otomatis, maupun unggahan bukti dari publik. Jika kode hilang, petugas verifikasi pemohon sebelum memberikan kembali bukti privat. Jangan membagikan kode di kanal publik.
- Rekap layanan/status otomatis mengikuti filter tabel (CSV, cetak); register CSV berisi metadata layanan tanpa isi pengaduan, kontak atau kode akses. Laporan organisasi lama tetap tersedia untuk internal sesuai peran.
- Unit organisasi tetap opsional: organisasi tunggal boleh tidak mengisi master atau membuat satu unit Pusat tanpa unit induk. Cabang/wilayah memilih unit induk sesuai struktur nyata. 
- Uji produksi setelah deploy dengan data fiktif: submit bantuan → simpan bukti → cek status → penugasan dan catatan admin → ubah status → cek lagi → ekspor rekap. Pastikan kode salah ditolak dan catatan internal tidak terlihat. Tidak ada hak akses publik ke tabel register/riwayat.

## Riwayat pembaruan 1.2.0 — Tagline, layanan publik, dan PWA
- Tagline **Satu Tanah · Satu Darah · Satu Hati** ditampilkan di footer publik dan pengelola.
- Menu **Panduan & layanan** (`/#guide`) tersedia tanpa login. Masyarakat mendapatkan panduan pendaftaran, bantuan, pendampingan, pengaduan, aspirasi, layanan lainnya, dan instalasi PWA.
- Pengajuan publik tetap memakai endpoint dan register Aspirasi masyarakat yang sama. Jenis pengajuan disimpan sebagai awalan judul (misalnya `[Permohonan bantuan] Judul`), bukan kolom baru. Admin dapat memilih jenis layanan dalam form internal dan menyaring tabel berdasarkan jenis. Data lama tanpa kategori tetap terbaca.
- Kirim pengajuan hanya ketika formulir yang bersangkutan, konfigurasi Turnstile, dan kebijakan privasi sudah diaktifkan. Layanan tidak menjanjikan waktu respons maupun bantuan. Belum tersedia pelacakan mandiri, unggah bukti publik, atau notifikasi otomatis.
- PWA: manifest, ikon PNG 192/512/maskable dan Apple Touch (monogram sementara **BMS**, belum memakai logo resmi), start URL portal publik, tampilan standalone, shortcut, service worker dengan halaman informasi offline. Pemasangan melalui tombol di Panduan & layanan jika browser menyediakan prompt; iPhone Safari: Bagikan → Tambah ke Layar Utama → Buka sebagai App Web bila tersedia.
- **Privasi PWA:** cache service worker hanya halaman offline statis dan ikon; API, pengajuan, sesi, data pengurus, HTML aplikasi, dan respons Supabase tidak dicache oleh service worker. Tidak ada antrean offline atau push notification. Tetap butuh internet untuk data aktual; login Supabase tetap mengikuti perilaku penyimpanan sesi sebelumnya.
- **Pembaruan:** ekstrak paket ke root repository yang sama lalu commit/push. Tidak ada perubahan schema.sql, RLS, Pages Function atau variabel lingkungan. Tidak perlu menjalankan SQL ulang. Lakukan uji pengaduan dari portal, periksa jenis layanan di dashboard, dan uji pemasangan pada perangkat asli setelah deploy HTTPS. Bila versi lama masih terbuka, tutup dan buka kembali aplikasi.
- Pengujian lokal PWA (port localhost dengan produksi simulasi, bukan data nyata): `CF_PAGES=1 VITE_SUPABASE_URL=https://mock-si-bms.supabase.co VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_mock_local_test npm run build:production`, kemudian jalankan `BMS_CHROME=/path/to/chromium python tests/pwa-test.py`. Gunakan hanya lingkungan lokal; jangan memasukkan konfigurasi simulasi ke Cloudflare. Tes UI demo: build tanpa env Supabase lalu `node scripts/preview.mjs` dan `python tests/ui-test.py` dengan Playwright/Chromium tersedia.

## Riwayat pembaruan 1.1.0 — Panduan Admin dan keanggotaan
- Menu **Panduan Admin** pada kelompok Sistem (Admin utama) berisi 16 topik, pencarian, kategori, langkah per modul, tautan langsung ke menu, dan alur keanggotaan.
- Gunakan dua jalur pendataan: **calon anggota mengisi formulir publik sendiri** atau **admin/verifikator membantu memasukkan data** dengan persetujuan calon anggota. Keduanya berada dalam satu modul; status awal Menunggu verifikasi, kemudian petugas memeriksa dan menentukan status. Nomor anggota/KTA QR terbit menurut alur sebelumnya.
- Antrean verifikasi, tombol muat ulang, pencarian nama/nomor/kontak/email/domisili, peringatan kemiripan kontak/email (tidak memblokir; periksa manual), dan tautan berbagi formulir tersedia pada Keanggotaan.
- Pendaftaran publik tetap memerlukan konfigurasi Turnstile pada server dan kebijakan privasi; lakukan uji sebelum membagikan tautan. Tidak ada akun login tambahan untuk calon anggota, atau pemberitahuan WhatsApp otomatis.
- **Untuk instalasi yang sudah berhasil:** tidak ada migrasi database, perubahan RLS, atau Pages Function. Jangan jalankan schema.sql kembali, jangan membuat ulang proyek Supabase. Ekstrak paket ini dan ganti file perubahan saja pada repo yang sama: `src/guide.tsx` (baru), `src/main.tsx`, `src/styles.css`, `package.json`, `package-lock.json`, `README.md`, dan `tests/ui-test.py`. Commit/push, tunggu deployment, login lalu buka Panduan Admin. Pertahankan konfigurasi Cloudflare yang sudah berhasil.

## Riwayat perbaikan deployment 1.0.1 — untuk referensi
Log 23 Desember 2026 menunjukkan "No build command specified. Skipping build step" dan "Could not resolve @supabase/supabase-js" di functions/api/submit.ts. Ketiadaan wrangler.toml bukan error; konfigurasi Pages melalui dashboard sudah cukup.

**Jika GitHub dan Supabase sudah dibuat, jangan buat ulang.**
1. Ekstrak isi ZIP rilis terbaru dan commit/push ke repository si-bms yang sama. Pastikan package.json, package-lock.json, src/, functions/, public/ dan scripts/ berada di root; jangan upload ZIP sebagai satu file atau folder tambahan.
2. Cloudflare Dashboard > Workers & Pages > si-bms > Settings > Build / Build configurations > Edit.
   - Framework preset: React (Vite).
   - Build command: `npm ci && npm run build:production`
   - Build output directory: `dist` (bukan /, public, atau folder source).
   - Root directory: kosong (root repo).
   - Production branch: main (jika repository menggunakan branch lain, pilih branch aktual).
   - Simpan. Jangan gunakan build command kosong.
3. Settings > Variables and Secrets: tambahkan pada Production (dan Preview bila menguji preview): NODE_VERSION=22; VITE_SUPABASE_URL=https://[ref-project].supabase.co; VITE_SUPABASE_PUBLISHABLE_KEY atau VITE_SUPABASE_ANON_KEY (legacy). Masukkan nilai aktual dari dashboard Supabase, bukan contoh. Secret server bukan variabel VITE_.
4. Deploy ulang commit terbaru. Log yang benar harus menunjukkan npm ci, build:production, TypeScript/Vite menghasilkan dist, dan bundling Functions berhasil. Apabila deployment berhenti di guard konfigurasi, periksa nama variabel; prefix VITE_ dan penggunaan key publikasional wajib.
5. Setup Turnstile/runtime secrets mengikuti bagian 5 hanya apabila formulir publik akan dibuka. Tanpa itu formulir tetap ditutup.

Perubahan kode: Pages Function menggunakan HTTP Data API Supabase langsung dengan fetch, tanpa import SDK di sisi Function. RPC submit_public tetap divalidasi oleh Turnstile, origin, consent, dan role server. Frontend tetap memakai SDK Supabase dan memerlukan npm ci/build. Penambahan guard Cloudflare mencegah website demo ter-publish jika konfigurasi Supabase kosong. Tidak ada perubahan pada UI, alur Chapter 1–4, atau schema database. Jangan menjalankan schema.sql lagi jika sudah terpasang.

File perubahan dari 1.0.0: package.json, package-lock.json, scripts/check-production.mjs, functions/api/submit.ts, README.md, tests/submit-test.mjs. Seluruh file lain dipertahankan. Tidak perlu push ulang file lain jika melakukan update manual file per file.

## 1. Isi dan alur
| Chapter | Hasil |
|---|---|
| 1 | Portal publik, dashboard, anggota, pengurus, program, kegiatan, publikasi, aspirasi, surat, rapat, keuangan, inventaris, arsip, rekap CSV/cetak |
| 2 | Pengaturan profil/visi/misi/legalitas/AD-ART/privasi, logo dan warna, unit berjenjang, struktur pengurus publik pilihan, galeri |
| 3 | Supabase Auth + RLS per peran, nomor anggota server, referensi program dan unit dengan FK, bucket privat/public, audit perubahan rekaman dan draf, Pages Function + Turnstile untuk pengajuan publik |
| 4 | KTA dengan QR yang dapat diverifikasi dan dicabut; register draf dokumen otomatis (surat keterangan anggota, lembar administrasi surat, notulen, laporan kegiatan, bukti transaksi, draf LPJ program), snapshot sumber dan nomor register unik, cetak/PDF |

**Single Input, Multiple Outputs (SIMO)**:
- Pendaftaran publik → verifikasi internal → anggota aktif → nomor anggota dan KTA → verifikasi QR tanpa kontak/domisiIi.
- Pengurus aktif dengan persetujuan publik → struktur kepengurusan; artikel/kegiatan diterbitkan → portal, berita, agenda dan galeri (bila ada foto).
- Program → kegiatan, transaksi, arsip melalui ID yang sama → draf LPJ admin dengan hasil kegiatan dan transaksi tercatat.
- Surat, rapat, kegiatan, transaksi dan anggota aktif → draf otomatis dari data yang sudah dicatat. Sekali buat snapshot, dapat dibuka kembali dari register. Perubahan sumber tidak menimpa snapshot lama.
- Bukti fisik/scan diunggah pada rekaman yang terkait → tersimpan privat, tautan unduh sementara sesuai peran.

Logo, slogan, lingkup wilayah, nama pengurus, AD/ART dan tata penomoran resmi belum diterima. Tema Hitam dan Kuning Emas mengikuti identitas BMS; monogram tetap desain sementara sampai logo resmi diberikan. Tidak ada data pengurus atau identitas kelembagaan rekaan. Isikan melalui dashboard setelah instalasi. Untuk AD/ART utuh yang privat: buat rekaman Arsip digital jenis AD/ART, simpan, kemudian klik Lampiran dan unggah PDF. Isikan hanya ringkasan yang ingin diumumkan pada Profil website.

## 2. Uji lokal (opsional, tanpa akun)
- Node.js 22 LTS dan npm. Dari folder yang berisi package.json:
  ```sh
  npm ci
  npm run dev
  ```
- Buka URL localhost pada terminal. Pilih Pengurus, pilih peran demo, masuk tanpa kata sandi. Pratinjau lokal memakai localStorage, **bukan autentikasi maupun penyimpanan produksi**. Gunakan data fiktif untuk uji saja.
- Buat unit, program, kegiatan, transaksi, dan verifikasi anggota. Pada tabel, ikon kartu membuka KTA; ikon printer membuat draf snapshot; ikon penjepit membuka lampiran. Klik Dokumen otomatis untuk membuka snapshot lama.
- Untuk preview HTML tunggal: pastikan tidak ada variabel Supabase di environment, jalankan `npm run build` lalu `node scripts/preview.mjs`, buka SI_BMS_Pratinjau.html menggunakan browser. QR pratinjau hanya valid pada browser/context yang menyimpan data.
- **Jangan unggah hasil demo/dist sebagai website operasional.** Build produksi yang benar memakai variabel Supabase dan Pages Functions.

## 3. Supabase — buat sekali secara manual
1. Buat satu proyek Supabase **baru/kosong**. Chapter 1 sebelumnya berupa prototipe lokal. Schema ini tidak dimaksudkan sebagai migrasi langsung database lama yang telah berisi data; jika Anda sudah punya database produksi, siapkan migrasi tersendiri setelah backup.
2. Pada SQL Editor, buka file `supabase/schema.sql` dari paket, salin seluruh isinya, lalu Run sekali. Schema membuat tabel, relasi, fungsi, policy RLS, dua Storage bucket, dan sequence. Jangan jalankan ulang pada schema yang sudah berhasil terpasang.
3. Pada Authentication > Users, buat akun pengurus (aktifkan/konfirmasi sesuai pengaturan). Matikan pendaftaran akun Auth bebas publik; pendaftaran calon anggota berbeda dari akun pengurus. Jangan beri akun pengurus untuk semua anggota.
4. Salin UUID user Admin utama dari Authentication, lalu jalankan:
  ```sql
  insert into public.app_users(user_id,role)
  values ('GANTI-DENGAN-UUID-AKUN-ADMIN','admin');
  ```
  Untuk akun tambahan lakukan hal sama, pilih salah satu role: admin, editor, reviewer, bendahara. Gunakan UUID asli masing-masing, bukan email. Perubahan peran dapat dilakukan di SQL Editor:
  ```sql
  update public.app_users set role='editor' where user_id='UUID-AKUN';
  ```
  Untuk mencabut akses, hapus baris pemetaan pengguna (jangan menghapus akun admin terakhir). Buat akun terpisah, MFA dan kebijakan kata sandi sesuai kebutuhan organisasi.
5. Salin Project URL dan **publishable key** (atau legacy anon key) dari pengaturan proyek Supabase. Kunci publik ini digunakan frontend; secret key/service_role **tidak** boleh berada di source, browser, variabel VITE_, atau GitHub.
6. Jika uji online lokal, buat .env.local berdasarkan .env.example di root project. Vite dev server tidak menjalankan Pages Function formulir publik; uji fungsi di Pages/staging atau Wrangler dengan pengaturan Turnstile yang benar.

### Matriks hak akses
| Modul | Admin | Editor | Verifikator | Bendahara |
|---|---|---|---|---|
| Profil dan master unit | Kelola | Referensi unit | Referensi unit | Referensi unit |
| Keanggotaan dan aspirasi | Kelola | — | Kelola | — |
| Pengurus, program, kegiatan, berita, surat, rapat, inventaris, arsip | Kelola | Kelola | — | Referensi program |
| Keuangan | Kelola | — | — | Kelola |
| Draf LPJ program | Buat/baca | — | — | — |
| Draf dokumen lain + bukti | Sesuai modul | Sesuai modul | Sesuai modul | Sesuai modul |
| Audit internal | Baca | — | — | — |

Hak akses di database mengikuti role global, **belum dibatasi per wilayah/unit**. Anonim hanya dapat memanggil fungsi public_profile, public_feed, verify_member, bukan SELECT register internal. Fungsi pengajuan database hanya dapat dijalankan oleh server service_role setelah validasi. Data yang boleh publik dipilih per field, tidak mengekspos kontak anggota, isi aspirasi, bukti, penanggung jawab internal, transaksi, maupun token KTA di daftar publik. QR memakai token acak; ketika status dinonaktifkan atau ditolak, token dicabut; reaktivasi membuat token baru, nomor anggota tetap.
 
## 4. GitHub — satu kali push
Buat repository kosong, misalnya `si-bms`. Ekstrak ZIP ke satu folder. Pastikan file package.json, package-lock.json, folder src, supabase, functions, dan public berada **di root repository**. Termasuk file .gitignore, .env.example, .dev.vars.example sebagai contoh tanpa nilai, dan .nvmrc. Jangan masukkan node_modules, dist, .env.local, .dev.vars asli, database ekspor, atau informasi pribadi.
```sh
git init
git add .
git commit -m "SI-BMS chapter 1 sampai 4"
git branch -M main
git remote add origin https://github.com/USERNAME/si-bms.git
git push -u origin main
```
Ganti USERNAME dan nama repo. Jika menggunakan upload web GitHub, unggah seluruh isi root dalam satu commit, termasuk file tersembunyi. Tidak perlu repo terpisah untuk empat chapter.

## 5. Cloudflare Pages — deployment dari repository
- Buat Pages project melalui Workers & Pages, pilih GitHub dan repository tersebut. Gunakan **Pages (bukan hanya static upload)** karena proyek menyertakan folder functions.
- Branch produksi `main`, preset React (Vite), root kosong (root repo), build command **`npm ci && npm run build:production`**, output directory **`dist`**. Build produksi menolak konfigurasi Supabase yang kosong atau secret key yang jelas digunakan sebagai public key.
- Pada Settings / Variables and Secrets untuk Production, set nilai build-time berikut. Preview juga harus diberi konfigurasi terpisah jika dipakai (disarankan proyek Supabase staging tersendiri).

| Nama | Nilai | Jenis |
|---|---|---|
| NODE_VERSION | 22 | Build |
| VITE_SUPABASE_URL | URL standar https://PROJ.supabase.co (tanpa slash akhir) | Build, public |
| VITE_SUPABASE_PUBLISHABLE_KEY | sb_publishable_... atau gunakan VITE_SUPABASE_ANON_KEY untuk legacy anon | Build, public |
| VITE_TURNSTILE_SITE_KEY | site key widget Turnstile bila formulir akan dibuka | Build, public |
| SUPABASE_URL | URL proyek yang sama | Runtime |
| SUPABASE_SERVER_KEY | secret key Supabase atau legacy service_role | **Secret terenkripsi, runtime saja** |
| TURNSTILE_SECRET_KEY | secret widget Turnstile | **Secret terenkripsi, runtime saja** |
| TURNSTILE_HOSTNAME | hostname aktual, contoh si-bms.pages.dev, tanpa skema atau slash | Runtime |

### Formulir publik aman
Buat widget Turnstile pada Cloudflare dengan hostname website (pages.dev/domain yang dipakai). Masukkan site key dan secret di pengaturan Pages; secret Supabase hanya di Pages Function. Fungsi `/api/submit` memeriksa origin, validasi CAPTCHA server-side/action/hostname, isian, lalu menjalankan RPC submit_public. RPC juga memeriksa form open, persetujuan, kebijakan privasi, batas global per menit, dan duplikat singkat. Tanpa konfigurasi CAPTCHA/server, situs profil dan dashboard tetap dapat digunakan; formulir default **ditutup**. Setelah test berhasil dan kebijakan privasi resmi diisi di Profil website, Admin dapat mengaktifkan pendaftaran serta aspirasi. Jangan membuka formulir sebelum pengujian dan persetujuan tata kelola data.
- Untuk berpindah dari pages.dev ke domain sendiri, update hostname widget, TURNSTILE_HOSTNAME, konfigurasi Auth URL, deploy ulang dan cetak ulang KTA bila domain lama tidak dipertahankan. Hanya satu hostname formulir diterima per environment.
- Setelah build/deploy, buka URL Pages. Atur Site URL dan URL redirect yang relevan di Supabase Authentication sesuai domain.
- Build dan environment variables dapat diubah dari dashboard Cloudflare tanpa push ulang source. Cek halaman Functions logs saat pengujian.
- Gunakan HTTPS, kebijakan akses, rotasi secret, backup database dan Storage, review audit, kebijakan retensi & penghapusan data, serta uji keamanan sebelum menerima data asli.

Panduan resmi: [Cloudflare Pages build](https://developers.cloudflare.com/pages/configuration/build-configuration/), [Pages Variables & Secrets](https://developers.cloudflare.com/pages/functions/bindings/), [Turnstile server validation](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/), [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), [API keys](https://supabase.com/docs/guides/getting-started/api-keys), [Storage access control](https://supabase.com/docs/guides/storage/security/access-control).

## 6. Checklist penerimaan sebelum digunakan
- [ ] URL Pages tampil dengan data baru; tidak ada strip mode demo.
- [ ] Login setiap role; coba akses langsung menu dan API dengan peran berbeda.
- [ ] Pendaftaran/aspirasi ditolak tanpa Turnstile, diterima dengan captcha valid, tidak dapat dibaca oleh anonim. Verifikasi status melalui pengurus.
- [ ] Unit/cabang, program dan kegiatan terhubung; penghapusan program yang dirujuk ditolak.
- [ ] Aktifkan anggota, cetak KTA, scan QR di HP lain; nonaktifkan, token lama tidak lagi valid.
- [ ] Input transaksi tercatat; LPJ menampilkan daftar terkait dan nilai yang tepat.
- [ ] Lampiran privat bisa diunduh role yang berhak, bukan anonim/peran lain. Tautan bertanda tangan berlaku 60 detik; jangan bagikan.
- [ ] Publikasi hanya terlihat jika diterbitkan. Logo/foto publik dapat diakses **sejak upload**, sehingga tidak boleh berisi informasi sensitif meskipun artikelnya draf.
- [ ] Print KTA dan dokumen A4 / simpan PDF, cek format nomor yang disahkan organisasi.
- [ ] Uji mobile, backup, pemulihan, audit, privasi, SOP, dan tata kelola akun.

## 7. Batas dan keputusan implementasi
Schema, frontend, Pages Function, konfigurasi build dan Storage disiapkan, tetapi **tidak ada proyek Supabase/Cloudflare live milik BMS atau akun GitHub yang digunakan**. SQL diuji menggunakan PostgreSQL WASM (PGlite) dengan stub auth/storage; bukan pengujian layanan Supabase aktual. UI diuji di Chromium offline, termasuk PDF print. Pada rilis awal akun pengurus dibuat manual; sejak 2.2.7 tersedia Manajemen Akun Pengurus, dengan uji produksi tetap diperlukan. Pengaturan kewenangan per unit, autentikasi MFA UI, approval formal/tanda tangan elektronik, nomor surat resmi menurut AD/ART serta migrasi data lama belum dibangun. Dokumen otomatis adalah **draf**, termasuk LPJ: bukan laporan akuntansi resmi atau surat sah. Nomor KTA BMS-TAHUN-URUT dan register BMS/REG/TAHUN/URUT adalah format rancangan, urutan dapat berlubang, konfirmasi sebelum digunakan. Penghapusan record diblokir jika ada referensi FK, draft snapshot, atau attachment; gunakan status nonaktif/arsip bila sesuai. Riwayat audit mencatat operasi record dan pembuatan draf, belum audit penuh perubahan file dan semua aktivitas. Pembatasan pengajuan publik menggunakan Turnstile dan throttle global; tetap perlu pemantauan abuse dan uji keamanan. Data publik maksimal 500 konten terbaru; register dokumen/lampiran memiliki batas list API (1000/100), dapat dikembangkan. Demo tidak dimigrasikan otomatis ke database produksi. Tidak ada klaim sertifikasi keamanan atau legalitas.

### Tes regresi yang dapat diulang
`npm run test:schema` menjalankan SQL pada database PGlite lokal dengan stub role Auth dan Storage serta memeriksa anon/role, siklus unit, FK, token QR, snapshot LPJ dan pembatasan attachment. `npm run build` melakukan TypeScript check untuk frontend dan Pages Function. `python tests/ui-test.py SI_BMS_Pratinjau.html` dapat digunakan setelah memasang Python Playwright dan browser Chromium, serta menjalankan script preview; opsional BMS_CHROME adalah path executable Chromium. Simulasi browser telah lulus rangkaian pendaftaran, verifikasi, lampiran, cetak, LPJ, publikasi, role dan mobile 390px. Guard build produksi lulus uji konfigurasi kosong (ditolak) dan konfigurasi public contoh (kompilasi sukses; bukan koneksi server).

### Validasi perbaikan deployment 1.0.1
- Clean `npm ci`: lulus.
- Build produksi dengan konfigurasi public contoh: lulus (tidak menghubungi proyek live).
- Build Cloudflare tanpa konfigurasi public: ditolak dengan pesan yang jelas.
- `npm run test:submit`: lulus (mock HTTP untuk CAPTCHA, consent, key server, RPC, dan respons gagal).
- Wrangler 3.114.17 (versi log): kompilasi Functions lulus dari folder tanpa node_modules aplikasi.
- `npm run test:schema`: lulus. Hash/isi schema.sql tidak berubah.
- Belum menguji deployment live maupun koneksi Supabase milik pengguna.
