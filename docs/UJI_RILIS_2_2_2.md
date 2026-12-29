# Catatan rilis SI-BMS 2.2.2 — Digital Identity & Card Management

## Pengujian lokal
- Build Vite, TypeScript UI/fungsi dan sinkronisasi panduan berhasil. Peringatan bundle JS >500 kB bukan kegagalan build.
- Simulasi PostgreSQL PGlite: seluruh migrasi s.d. 2.2.2 lulus, migrasi baru dapat dijalankan ulang, bucket privat, path tetap UUID/photo.jpg, admin/akun Bala pemilik aktif, pembatasan role lain dan sesi stale, SELECT/INSERT/UPDATE/DELETE, izin anggota nonaktif diblokir, proyeksi publik tidak memuat foto, nomor/QR lama tidak diubah oleh migrasi.
- Crop: skala cover, batas geser, zoom 1–3×, rotasi, filter/unit/bidang dan pembagian 3 pasang per halaman lulus.
- Render HTML SSR dan engine Canvas (adapter lokal @napi-rs/canvas) lulus: transformasi foto, resolusi PNG 638×1016, contoh depan/belakang Bala dan pengurus, foto kosong.
- PWA, API akun, kolektif akun dan pengajuan publik diuji ulang.
- Browser Chromium lokal tidak dapat dimulai karena executable tidak terpasang; harness interaksi tersedia (tests/card-ui-test.py). Pengujian sentuh, dialog cetak/PDF browser, scan QR fisik dan Storage HTTP produksi belum dilakukan. PDF bahan sosialisasi berisi contoh render nyata pada engine Canvas dengan data fiktif, bukan tangkapan layar website produksi.
- Tidak ada deploy otomatis; produksi tetap milik pengelola.

## Checklist penerimaan di produksi
1. Cadangkan database, jalankan migration_2_2_2.sql setelah 2.2.1. Storage: bms-identity-photos PRIVATE (jangan di-public-kan).
2. Push, tunggu Cloudflare sukses, buka PWA versi 2.2.2.
3. Admin: Keanggotaan, pilih ikon ID anggota aktif bernomor; pilih foto yang diizinkan, drag/slider, zoom, putar, Simpan. Tutup buka ulang; foto tetap. Periksa ID pengurus tertaut.
4. Dua Bala: buka profil dan kartu sendiri; pastikan tidak dapat membaca foto Bala lain. Coba ganti/hapus atas izin anggota uji; jangan memakai data pribadi fiktif di database produksi.
5. Unduh dua PNG, simpan PDF, cek skala 54×86 mm dengan penggaris; scan QR asli yang diizinkan. Coba 4 kartu kolektif (2 halaman A4, 3 dan 1 pasang), filter unit/bidang; cek data yang gagal tidak diam-diam dicetak. Jangan cetak massal sebelum bukti ukuran benar.
6. Uji KTA lama, nomor, akun, arsip duplikasi, diagram, panduan dan PWA. Perbarui kebijakan privasi organisasi: tujuan foto, akses, retensi, penghapusan dan kontak pengelola.
