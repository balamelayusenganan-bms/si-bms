# Uji rilis 2.2.4 — Jabatan dan bidang pada ID card

Tanggal 29 Desember 2026. Pengujian lokal pada data fiktif; tidak menyentuh database produksi.
 
## Hasil
- PASS `npm run build`: pemeriksaan panduan, TypeScript aplikasi dan Functions, Vite; peringatan ukuran bundle yang tidak memblokir build.
- PASS `npm run test:v224`: migrasi 2.2.4 dua kali, akses hanya akun pribadi pemilik yang aktif, penolakan sesi lama, anonim/admin/editor dan akun nonaktif, relasi anggota, status dan masa bakti, projection minimal; seluruh pengujian migrasi lama juga lulus.
- PASS `npm run test:card-model`: jabatan aktif tertaut, bidang, pilihan jabatan, fallback Anggota, filter unit/bidang, crop dan pengelompokan A4.
- PASS `BMS_CARD_OUTPUT=/tmp/bms224-art node tests/card-art-test.mjs`: render canvas nama satu baris, jabatan dan bidang, tidak mencetak jenis Bala; kartu belakang sama, PNG, foto/crop.
- PASS `node tests/identity-render-test.mjs`: render HTML/diagram dan panel identitas.
- PASS `npm run test:pwa-update`: release 2.2.4, lifecycle, offline cache, guard reload.
- Panduan Admin, Publik, tata kelola, konteks kartu, README dan suplemen sosialisasi ditinjau. Materi panduan lama tetap berlaku di luar perubahan ini.
- Browser interaktif, dialog cetak nyata, Storage/RPC jaringan produksi belum diuji di lingkungan ini.

## Uji produksi setelah push
1. Terapkan hanya migration_2_2_4.sql setelah 2.2.2, lalu push dan pastikan 2.2.4.
2. Admin: periksa jabatan, bidang, status aktif, unit, Bala terkait dan masa bakti. Buka satu kartu pengurus melalui Keanggotaan dan Kepengurusan. Cocokkan dengan record resmi.
3. Login pribadi Bala yang sama: buka ID card, pastikan jabatan/bidang sesuai dan foto tetap. Buka Bala tanpa jabatan: Anggota. Jika ada beberapa jabatan aktif, pilih satu dan periksa preview/PNG berubah.
4. Admin: cek filter bidang baik di Keanggotaan maupun Kepengurusan dan cetak kolektif beberapa kartu. Bila data changed, siapkan ulang.
5. Unduh PNG dan cetak PDF 54 x 86 mm skala 100%, uji panjang nama, scan QR. File kartu yang lama tidak berubah; cetak ulang jika perlu.
6. Periksa PWA dan KTA lama. Jika akses baca jabatan gagal, periksa migrasi dan sesi, jangan ubah RLS atau data anggota untuk mengatasi.
