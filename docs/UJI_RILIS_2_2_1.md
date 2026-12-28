# Catatan pengujian SI-BMS 2.2.1

## Lulus di lingkungan pengembangan
- `npm run build`: kompilasi TypeScript UI/fungsi dan build Vite; panduan sinkron. Peringatan ukuran bundle JS >500 kB, bukan kegagalan build.
- `npm run test:v221`: simulasi PostgreSQL lokal (PGlite), migrasi lama dan 2.2.1 dapat dijalankan ulang; admin-only, perlindungan data arsip, pemulihan, audit, KTA aktif tidak berubah, proyeksi publik.
- `npm run test:identity`: pencocokan calon duplikat, kelayakan, klasifikasi jabatan dan pengelompokan per unit.
- `node tests/identity-render-test.mjs`: render komponen HTML sisi server, struktur publik, kartu dan panel arsip, ukuran cetak.
- `npm run test:pwa-update`: metadata versi, cache dan kebijakan update.
- `npm run test:bala-account`, `npm run test:bala-bulk`, `npm run test:submit`: regresi API/mock dan alur bulk lulus.

## Belum diuji di produksi
Browser interaktif, hasil cetak fisik, scan QR dari hasil cetak, dan koneksi Supabase/Cloudflare produksi perlu diuji setelah deployment. PDF pratinjau adalah contoh desain terpisah dengan data fiktif, bukan tangkapan layar aplikasi. Logo di aplikasi mengikuti profil resmi; foto opsional lokal tanpa penyimpanan server.

## Uji penerimaan
1. Cadangkan data dan jalankan migration_2_2_1.sql satu kali (prasyarat 2.2.0 telah diterapkan).
2. Push source 2.2.1, periksa deploy dan versi PWA.
3. Admin: pilih calon duplikat belum bernomor, bandingkan dengan Bala aktif, arsipkan dengan alasan. Pastikan KTA/akun aktif tetap, arsip tidak ada pada antrean. Uji pulihkan bila salah.
4. Cetak ID Bala dan ID Pengurus dari anggota/pengurus yang sah. Cetak PDF skala 100%, cek dimensi 54 × 86 mm dan scan QR. Uji cetak dari akun Bala. Foto hanya bila disetujui.
5. Portal publik: periksa izin publikasi, jabatan, unit, diagram dan daftar pada desktop/ponsel. Cocokkan dengan SK.
6. Uji fungsi lama, login Bala, KTA, layanan, iuran, dan laporan; periksa Panduan Admin/Publik.
