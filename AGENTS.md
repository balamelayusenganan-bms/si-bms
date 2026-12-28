# Instruksi proyek SI-BMS
- Pertahankan identitas BMS hitam dan kuning emas serta tagline Satu Tanah, Satu Darah, Satu Hati.
- Pengguna mengelola GitHub, Supabase dan Cloudflare Pages sendiri; siapkan ZIP siap push, jangan deploy tanpa permintaan.
- SETIAP perubahan fungsi, menu, label, alur, peran, keamanan atau database wajib sekaligus meninjau/memperbarui Panduan Admin (src/guide.tsx, src/governance.tsx), Panduan Publik (src/public-guide.tsx), instruksi operasional README.md dan panduan kontekstual pada modul terkait. Jika tidak memengaruhi suatu panduan, catat hasil tinjau.
- Perbarui nomor versi package.json dan package-lock.json, src/release.ts (versi, tanggal, ringkasan perubahan panduan), public/sw.js, serta docs/PANDUAN_RILIS.md. Uji build, alur yang berubah, migrasi/otorisasi jika relevan. Jika bahan sosialisasi terpengaruh, perbarui materi yang dibagikan; jangan sertakan data pribadi nyata.
- Tidak boleh mengalokasikan kewenangan pengurus kepada Admin secara otomatis untuk melewati AD/ART. Jangan menyimpan rahasia, daftar nama pribadi, atau kredensial pada Git.

- Pertahankan mekanisme PWA 2.1.10: build menghasilkan version.json dari releaseVersion; jangan paksa reload pada formulir, pengelolaan akun atau portal pribadi Bala. Periksa update, cache offline dan guard reload dengan npm run test:pwa-update setelah build.
