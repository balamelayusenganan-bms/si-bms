# SI-BMS | Sistem Informasi Terintegrasi Bala Melayu Senganan
**Rilis 1.0 — Chapter 1–4 dalam satu repository.** React + TypeScript + Vite, Supabase Auth/Postgres/Storage, Cloudflare Pages + Pages Functions. Pengguna membuat proyek Supabase, repo GitHub dan Pages secara manual; paket ini bukan layanan yang sudah online.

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

Logo, slogan, warna, lingkup wilayah, nama pengurus, AD/ART dan tata penomoran resmi belum diterima. Monogram BMS/hijau-emas adalah desain sementara. Tidak ada data pengurus atau identitas kelembagaan rekaan. Isikan melalui dashboard setelah instalasi. Untuk AD/ART utuh yang privat: buat rekaman Arsip digital jenis AD/ART, simpan, kemudian klik Lampiran dan unggah PDF. Isikan hanya ringkasan yang ingin diumumkan pada Profil website.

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
- Branch produksi `main`, preset React (Vite), root kosong (root repo), build command **`npm run build:production`**, output directory **`dist`**. Build produksi menolak konfigurasi Supabase yang kosong atau secret key yang jelas digunakan sebagai public key.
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
Schema, frontend, Pages Function, konfigurasi build dan Storage disiapkan, tetapi **tidak ada proyek Supabase/Cloudflare live milik BMS atau akun GitHub yang digunakan**. SQL diuji menggunakan PostgreSQL WASM (PGlite) dengan stub auth/storage; bukan pengujian layanan Supabase aktual. UI diuji di Chromium offline, termasuk PDF print. Akun pengurus dibuat/pemetaan role manual di Supabase, belum ada manajemen akun admin web. Pengaturan kewenangan per unit, autentikasi MFA UI, approval formal/tanda tangan elektronik, nomor surat resmi menurut AD/ART serta migrasi data lama belum dibangun. Dokumen otomatis adalah **draf**, termasuk LPJ: bukan laporan akuntansi resmi atau surat sah. Nomor KTA BMS-TAHUN-URUT dan register BMS/REG/TAHUN/URUT adalah format rancangan, urutan dapat berlubang, konfirmasi sebelum digunakan. Penghapusan record diblokir jika ada referensi FK, draft snapshot, atau attachment; gunakan status nonaktif/arsip bila sesuai. Riwayat audit mencatat operasi record dan pembuatan draf, belum audit penuh perubahan file dan semua aktivitas. Pembatasan pengajuan publik menggunakan Turnstile dan throttle global; tetap perlu pemantauan abuse dan uji keamanan. Data publik maksimal 500 konten terbaru; register dokumen/lampiran memiliki batas list API (1000/100), dapat dikembangkan. Demo tidak dimigrasikan otomatis ke database produksi. Tidak ada klaim sertifikasi keamanan atau legalitas.

### Tes regresi yang dapat diulang
`npm run test:schema` menjalankan SQL pada database PGlite lokal dengan stub role Auth dan Storage serta memeriksa anon/role, siklus unit, FK, token QR, snapshot LPJ dan pembatasan attachment. `npm run build` melakukan TypeScript check untuk frontend dan Pages Function. `python tests/ui-test.py SI_BMS_Pratinjau.html` dapat digunakan setelah memasang Python Playwright dan browser Chromium, serta menjalankan script preview; opsional BMS_CHROME adalah path executable Chromium. Simulasi browser telah lulus rangkaian pendaftaran, verifikasi, lampiran, cetak, LPJ, publikasi, role dan mobile 390px. Guard build produksi lulus uji konfigurasi kosong (ditolak) dan konfigurasi public contoh (kompilasi sukses; bukan koneksi server).
