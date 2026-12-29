# Uji rilis SI-BMS 2.2.7
Tanggal 29 Desember 2026

- npm run build: TypeScript frontend dan Pages Function, Vite, metadata versi/guide, lulus. Peringatan ukuran chunk bukan error.
- npm run test:v227: seluruh rangkaian migrasi sampai 2.2.7 melalui PGlite; migrasi ulang, akun lama, role gate, relasi Bala terpisah, penolakan akses sesi lama menggunakan session_id, disable/enable, reset fail-closed/retry, adopt nonaktif, admin/Bala dilindungi, riwayat terbatas.
- npm run test:staff-account: mock HTTP server; origin, verifikasi bearer/role, password kuat, preflight, create/adopt, edit, disable/enable, reset gagal, perubahan sendiri dengan password lama, stale session, tanpa password pada respons.
- npm run test:bala-account: regresi alur akun pribadi Bala.
- npm run test:pwa-update: cache dan guard halaman pengelolaan akun dan Keamanan akun.
- Render komponen staf dan panduan melalui SSR (data sintetis). Tidak menguji browser/printer/live Auth produksi.
- Batasan: aplikasi mengelola hak SI-BMS, tidak memblokir seluruh layanan Supabase Auth secara global; sesi lama ditolak oleh RLS berdasarkan session_id/waktu pembuatan sesi, termasuk refresh. Data yang telah ditampilkan/disalin tidak dapat dikembalikan. Pengurus yang sedang membuka aplikasi diperiksa pada fokus dan tiap 30 detik ketika terlihat.
- Admin Utama tidak dibuat, direset, diedit atau dinonaktifkan dari menu pengurus. Email login tidak dapat diubah melalui menu. Akun pribadi Bala terpisah. Hak keputusan sesuai AD/ART tetap.
- Layanan Auth dan Pages Functions diuji mock, belum mengakses production BMS. Uji login baru, reset, role, sesi lama dan reaktivasi melalui akun uji setelah deploy. SQL mengandalkan skema Supabase auth.sessions dan claim session_id yang resmi didokumentasikan. Jangan jalankan migrasi lama ulang. Jika gagal, berhenti dan laporkan pesan error tanpa secret.
