# Hasil pengujian SI-BMS 2.2.0

- `npm run build`: lulus kompilasi TypeScript, Vite, pemeriksaan versi panduan. Peringatan bundle > 500 kB (bukan kegagalan build).
- `npm run test:v220`: lulus PGlite dengan schema dan migrasi 1.3–2.2.0, rerun migrasi, akses anonim/role, akun anggota aktif, isolasi data, penerimaan idempoten, transaksi lama, status informasi, RSVP/aktual, usulan, dan kebijakan Storage PDF.
- `npm run test:pwa-update`: lulus validasi versi, strategi cache, lifecycle, dan perlindungan halaman kerja.
- `npm run test:bala-bulk` dan `npm run test:bala-account`: lulus regresi akun.
- `tests/engagement-ui-test.py`: skenario browser mock disiapkan; eksekusi lokal terhambat karena binary Chromium tidak tersedia. Jalankan dengan Vite mock seperti petunjuk di awal file menggunakan Chromium terpasang. Tidak ada klaim uji browser berhasil.
- Pengujian server Supabase, unggah/unduh PDF Storage, tampilan ponsel, dan deployment Cloudflare produksi dilakukan setelah Admin menjalankan SQL dan push. Gunakan data uji fiktif dan akun yang diizinkan, bukan data anggota aktual.
