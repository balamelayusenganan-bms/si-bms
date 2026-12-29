# Rilis SI-BMS 2.2.3 — nama ID card satu baris

- Perubahan terfokus pada rendering nama: ukur lebar aktual glyph dengan Canvas, sesuaikan ukuran font otomatis, pertahankan satu panggilan gambar nama tanpa wrap atau elipsis. Ukuran maksimum sama dengan 2.2.2. Nama sangat panjang akan tampil lebih kecil.
- Berlaku untuk ID card Bala/pengurus, pratinjau, PNG depan, serta cetak/PDF satuan/kolektif. Kartu belakang, foto, nomor KTA, data, QR, ukuran fisik, dan akses tidak diubah. Tidak ada migrasi SQL baru.
- Uji Canvas aktual memakai data fiktif: nama pendek tetap 13 unit, nama bergelar lebih panjang mengecil sesuai pengukuran, nama ekstrem juga tetap satu baris. Uji kedua jenis kartu, bandingkan PNG belakang identik, verifikasi 638 × 1016.
- Build, PWA, model crop/seleksi dan render HTML dijalankan. Uji produksi: buka ulang ID card nama panjang, cek tampilan, unduh PNG baru, cetak/PDF ulang; siapkan ulang batch kolektif. File yang sudah diunduh tidak berubah otomatis.
- Bahan sosialisasi 2.2.2 tetap berlaku karena langkah kerja serta hak akses tidak berubah. Panduan aplikasi dan README disinkronkan ke versi 2.2.3.
