import { useMemo, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  ExternalLink,
  FileText,
  Globe,
  Link2,
  Search,
  Settings,
  ShieldCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { captchaSiteKey, demo } from "./api";
import { releaseVersion, guideUpdated, guideChanges } from "./release";
import { requestPwaUpdateCheck } from "./pwa-update";
import type { Entry, Profile } from "./model";

type Group =
  | "Persiapan"
  | "Keanggotaan"
  | "Akun Bala"
  | "Operasional"
  | "Laporan & keamanan";
type Topic = {
  group: Group;
  title: string;
  menu: string;
  route: string;
  summary: string;
  steps: string[];
  result: string;
  caution?: string;
};
const topics: Topic[] = [
  {
    group: "Persiapan",
    title: "Pembaruan versi aplikasi PWA",
    menu: "Panduan Admin / Panduan & layanan",
    route: "admin/guide",
    summary: "PWA mengikuti versi yang sudah berhasil dideploy ke Cloudflare Pages tanpa pemasangan ulang.",
    steps: [
      "Buka SI-BMS dengan internet. Aplikasi memeriksa versi saat awal, kembali aktif, tersambung internet, atau setiap tiga menit selama halaman aktif.",
      "Versi baru pada halaman baca yang aman dimuat ulang otomatis. Jika sedang mengelola data, akun, password, login atau formulir, aplikasi menampilkan pemberitahuan pembaruan tanpa memaksa muat ulang.",
      "Simpan dan selesaikan pekerjaan, termasuk pembagian password yang belum selesai. Klik Perbarui sekarang atau kembali ke halaman baca yang aman.",
      "Gunakan Periksa pembaruan pada panduan atau header Ruang Bala untuk cek manual. Jika versi masih lama, pastikan deploy sukses dan tunggu sebentar; tutup lalu buka kembali ikon aplikasi jika diperlukan.",
    ],
    result: "Ikon dan instalasi PWA lama tetap digunakan. Data dan sesi tidak dihapus oleh mekanisme pembaruan; akses tetap memerlukan internet.",
    caution: "Saat perangkat offline atau aplikasi ditutup, tidak dijamin mengunduh pembaruan di latar belakang. Pada versi sebelum 2.1.10, muat ulang/tutup lalu buka kembali satu kali agar mekanisme baru aktif.",
  },
  {
    group: "Persiapan",
    title: "Lengkapi identitas resmi",
    menu: "Profil website",
    route: "admin/settings",
    summary: "Atur informasi resmi dan identitas visual portal BMS.",
    steps: [
      "Buka Profil website, isi slogan, sejarah, visi, misi, alamat sekretariat, kontak, dan legalitas.",
      "Unggah logo resmi atau isi URL logo; atur warna utama dan warna aksen.",
      "Masukkan ringkasan AD/ART yang boleh dibaca publik. Simpan dokumen lengkap yang bersifat internal di Arsip digital.",
      "Isi nama dan jabatan penandatangan serta tempat penerbitan dokumen internal. Klik Simpan profil, lalu periksa Lihat website.",
    ],
    result:
      "Identitas portal diperbarui; identitas penandatangan digunakan pada draf dokumen selanjutnya.",
    caution:
      "Pastikan data resmi telah disetujui. Logo/foto publik dapat diakses sejak diunggah.",
  },
  {
    group: "Persiapan",
    title: "Susun unit dan wilayah",
    menu: "Unit organisasi",
    route: "admin/unit",
    summary:
      "Buat satu master unit agar anggota, pengurus dan program menggunakan referensi yang sama.",
    steps: [
      "Klik Tambah unit, isi nama unit, tingkat/jenis dan kode jika tersedia.",
      "Buat unit induk terlebih dahulu (misalnya pusat); untuk cabang pilih Unit induk yang benar.",
      "Pilih status Aktif dan simpan. Gunakan status Nonaktif ketika unit tidak lagi dipakai.",
    ],
    result:
      "Unit tersedia sebagai pilihan pada modul terkait; tidak perlu mengetik nama unit berulang.",
    caution:
      "Unit organisasi opsional. Jika hanya satu kepengurusan, kosongkan master atau buat satu unit Pusat tanpa unit induk. Pilih unit induk hanya untuk cabang/wilayah yang benar-benar ada sesuai keputusan organisasi.",
  },
  {
    group: "Persiapan",
    title: "Tetapkan kepengurusan",
    menu: "Kepengurusan",
    route: "admin/board",
    summary: "Catat pengurus, jabatan, unit dan masa bakti.",
    steps: [
      "Klik Tambah pengurus, isi nama, jabatan, unit dan masa bakti berdasarkan SK.",
      "Pilih status Aktif. Pilih Ya pada Tampilkan nama & jabatan di portal publik hanya jika boleh dipublikasikan.",
      "Simpan, lalu gunakan Lampiran jika perlu mengarsipkan bukti SK. Periksa halaman Profil website.",
    ],
    result:
      "Struktur pengurus tercatat; nama dan jabatan yang dipilih dapat tampil di portal.",
  },
  {
    group: "Persiapan",
    title: "Impor susunan pengurus dari CSV",
    menu: "Pusat tata kelola",
    route: "admin/governance",
    summary:
      "Impor data jabatan sekaligus tanpa mengetik ulang nama satu per satu.",
    steps: [
      "Pada Pusat tata kelola, gulir ke Impor susunan pengurus. Pilih CSV kepengurusan UTF-8 dengan kolom nama,jabatan,bidang. Kode bidang diisi sesuai master jika relevan.",
      "Tinjau pratinjau, termasuk baris yang cocok dengan data lama (Lewati). Klik Impor data terpilih.",
      "Di menu Kepengurusan, sesuaikan nama, jabatan, masa bakti dan dasar pengangkatan dengan dokumen sah. Data impor berstatus Nonaktif dan tidak dipublikasikan.",
      "Buka Akun & layanan Bala untuk menghubungkan data jabatan dengan anggota; aktivasi jabatan dan aktivasi keanggotaan merupakan keputusan terpisah.",
    ],
    result:
      "Register jabatan tersedia untuk verifikasi, penautan anggota, dan penetapan pengurus.",
    caution:
      "Jumlah jabatan bukan jumlah orang unik. Jangan mengimpor daftar pribadi ke GitHub atau mengaktifkan jabatan tanpa pemeriksaan.",
  },
  {
    group: "Keanggotaan",
    title: "Hubungkan pengurus hasil impor dengan data Bala",
    menu: "Akun & layanan Bala",
    route: "admin/accounts",
    summary:
      "Satu orang dapat memiliki beberapa jabatan, tetapi satu data keanggotaan.",
    steps: [
      "Buka bagian 1. Hubungkan pengurus hasil impor. Pilih Nama pengurus / jabatan yang belum terhubung.",
      "Pada Tautkan ke data Bala, pilih anggota yang sama jika sudah ada. Pastikan identitas, bukan sekadar kemiripan nama.",
      "Jika belum ada, pilih Buat calon Bala dari nama pengurus. Isi Kontak, Domisili dan Email kontak (opsional), setelah mendapat persetujuan penggunaan data.",
      "Klik Simpan tautan pengurus dan konfirmasi. Jika ada peringatan kemungkinan duplikasi, periksa data yang sudah ada terlebih dahulu.",
      "Buka Keanggotaan untuk memverifikasi calon yang baru dibuat. Untuk jabatan rangkap, pilih keanggotaan yang sama.",
    ],
    result:
      "Jabatan terhubung ke data Bala yang sudah ada atau calon Bala berstatus Menunggu verifikasi.",
    caution:
      "Impor dan penautan tidak otomatis mengaktifkan anggota, menetapkan jenis Bala, menerbitkan KTA, atau membuat akun login.",
  },
  {
    group: "Keanggotaan",
    title: "Aktifkan pendaftaran mandiri",
    menu: "Profil website",
    route: "admin/settings",
    summary:
      "Calon anggota mengisi sendiri, admin memverifikasi satu daftar terpusat.",
    steps: [
      "Selesaikan kebijakan privasi pengajuan dan pengaturan Cloudflare Turnstile terlebih dahulu. Panduan pengaturan server ada pada topik Keamanan formulir publik.",
      "Buka Profil website; isi kebijakan privasi, ubah Buka formulir pendaftaran atau Buka formulir pengaduan & layanan menjadi Ya sesuai kebutuhan, lalu klik Simpan profil. Periksa popup hasil penyimpanan.",
      "Uji formulir publik dengan data simulasi. Pastikan pengajuan muncul sebagai Menunggu verifikasi.",
      "Bagikan URL formulir melalui WhatsApp, QR tautan atau kanal resmi BMS setelah uji berhasil.",
    ],
    result:
      "Pengajuan langsung masuk Keanggotaan; calon anggota tidak perlu akun pengurus.",
    caution:
      "Jangan membuka formulir sebelum keamanan dan kebijakan privasi diselesaikan. Jangan membagikan data pendaftar.",
  },
  {
    group: "Keanggotaan",
    title: "Bantu calon anggota yang tidak bisa mengisi sendiri",
    menu: "Keanggotaan",
    route: "admin/member",
    summary:
      "Pendaftaran dibantu tetap masuk database yang sama; tidak perlu daftar Excel terpisah.",
    steps: [
      "Konfirmasi persetujuan calon anggota atas penggunaan datanya.",
      "Cari nama dan nomor kontak terlebih dahulu untuk menghindari input ganda.",
      "Klik Tambah anggota, isi nama lengkap, kontak, email bila ada, domisili dan unit bila telah diketahui.",
      "Simpan dengan status Menunggu verifikasi. Admin/Verifikator memeriksa dan mengaktifkan melalui alur yang sama.",
    ],
    result:
      "Calon anggota tercatat tanpa harus memiliki HP atau mengisi formulir sendiri.",
  },
  {
    group: "Keanggotaan",
    title: "Verifikasi dan terbitkan KTA",
    menu: "Keanggotaan",
    route: "admin/member/pending",
    summary: "Tinjau satu antrean untuk pengajuan mandiri maupun yang dibantu.",
    steps: [
      "Buka antrean Menunggu verifikasi, lalu klik ikon Edit pada calon anggota.",
      "Cocokkan nama, kontak, domisili serta syarat Pasal 13 AD/ART. Isi Jenis Bala, pernyataan persyaratan yang benar dan Dasar persetujuan / keputusan / verifikasi pengurus. Unit opsional.",
      "Jika belum lengkap, biarkan Menunggu verifikasi. Pilih Ditolak apabila tidak memenuhi syarat menurut ketentuan organisasi. Catat alasan internal pada uraian.",
      "Jika memenuhi syarat, pilih Aktif dan simpan. Nomor anggota serta token QR diterbitkan otomatis setelah aktivasi berhasil; akun login tidak diperlukan untuk penerbitan KTA. Gagal simpan tidak menghabiskan nomor.",
      "Pada baris anggota aktif, klik ikon printer Cetak KTA. Pilih Cetak / PDF. KTA versi terbaru menampilkan semboyan Satu Tanah, Satu Darah, Satu Hati di bawah judul kartu. Cetak ulang bila diperlukan tanpa mengubah nomor dan QR. Uji pindai QR melalui perangkat lain; hasil verifikasi harus menunjukkan status aktif.",
    ],
    result:
      "KTA digital bernomor unik; nomor tetap saat edit atau nonaktif lalu aktif kembali. QR memeriksa status aktif; QR lama dicabut pada saat nonaktif, QR baru terbit ketika aktif kembali.",
    caution:
      "Persetujuan akhir dilakukan petugas. Jangan mereset penomoran atau menghapus anggota untuk merapikan nomor. Koreksi nomor yang terlanjur keliru hanya melalui migrasi terkontrol oleh administrator teknis, setelah pemeriksaan riwayat dan dokumen. Cetak ulang kartu jika nomor dikoreksi.",
  },
  {
    group: "Akun Bala",
    title: "Siapkan login nomor anggota",
    menu: "Akun & layanan Bala",
    route: "admin/accounts",
    summary:
      "SI-BMS 2.1.9 memberi pilihan password awal seragam atau password unik untuk akun layanan pribadi Bala, tanpa wajib mengganti pada login pertama. Akses sosialisasi lama hanya untuk transisi.",
    steps: [
      "Cadangkan database. Jika sudah versi 2.1.8, tidak perlu SQL baru; jika masih versi 2.1.7, jalankan hanya supabase/migration_2_1_8.sql dahulu. Push ZIP terbaru ke GitHub, tunggu Cloudflare Pages berhasil, lalu muat ulang.",
      "Pertahankan URL, public key runtime, SUPABASE_SERVER_KEY dan Turnstile. Supabase Auth: Allow new users to sign up OFF, Email Provider enabled. Tidak ada secret baru.",
      "Buka Akun & layanan Bala → 2. Buat & kelola akun Bala. Klik Pilih semua yang belum punya akun, atau pilih anggota sesuai filter.",
    ],
    result:
      "Satu akun layanan pribadi per Bala. Password sosialisasi lama tetap terbatas dan otomatis dicabut untuk anggota yang berhasil dialihkan ke akun pribadi baru atau selesai reset/ubah password.",
    caution:
      "Jangan gunakan password sosialisasi lama atau bagikan password pribadi secara massal. Hanya akun pribadi yang memberi hak akses data anggota.",
  },
  {
    group: "Akun Bala",
    title: "Uji aktivasi akun pribadi dan KTA digital",
    menu: "Akun & layanan Bala",
    route: "admin/accounts",
    summary:
      "Aktifkan akun layanan pribadi Bala agar dapat menggunakan KTA digital, profil, koreksi, iuran, laporan dan layanan privat sesuai kewenangan.",
    steps: [
      "Periksa identitas penerima melalui kontak yang terverifikasi. Pilih Aktifkan pribadi atau pilih beberapa anggota dan Buat N akun pribadi sekaligus; pilih password awal seragam buatan admin atau password unik otomatis.",
      "Kirim pesan privat hanya kepada Bala yang benar. Password tidak dapat dilihat ulang setelah halaman ditutup. Jangan bagikan password pribadi ke grup.",
      "Masuk melalui nomor KTA dan password pribadi awal. Selesaikan Turnstile; layanan pribadi dapat dibuka tanpa wajib mengganti password. Anggota dapat memilih Ubah kata sandi kapan saja.",
      "Akun pribadi lama yang masih terbatas dapat memakai ruang sosialisasi atau memilih perubahan password secara sukarela; admin juga dapat melakukan Reset pribadi setelah verifikasi.",
      "Periksa Ringkasan dan pintasan Profil & koreksi, KTA digital (PDF/PNG), Riwayat iuran, Kegiatan, Laporan internal dan Pengaduan & layanan. Reset pribadi mengganti password lama dan menolak sesi lama; masuk ulang dengan password baru.",
    ],
    result:
      "Hanya akun pribadi membuka data sendiri. Akun sosialisasi tidak mempunyai akses RLS atau token Auth pribadi.",
    caution:
      "Jangan menyamakan password pribadi dengan password sosialisasi. Admin tidak mengetahui password pribadi setelah anggota menggantinya.",
  },
  {
    group: "Akun Bala",
    title: "Aktivasi akun Bala kolektif",
    menu: "Akun & layanan Bala",
    route: "admin/accounts",
    summary:
      "Buat akun layanan pribadi untuk seluruh Bala aktif bernomor yang belum memiliki akun; admin dapat menentukan satu password awal seragam atau memilih password unik otomatis.",
    steps: [
      "Klik Pilih semua yang belum punya akun (N), atau gunakan pencarian/filter lalu pilih sejumlah Bala. Periksa identitas penerima terlebih dahulu; akun terhubung dan konflik peran tidak dipilih.",
      "Pilih Pengaturan password awal → Satu password awal seragam (pilihan admin). Isi satu password baru sesuai syarat atau klik Buat acak. Alternatif: Password unik otomatis tiap anggota. Klik Buat N akun pribadi sekaligus dan konfirmasi. Popup muncul jika pilihan/password belum valid.",
      "Pantau kemajuan. Popup akhir memuat jumlah berhasil, gagal/belum terkonfirmasi, dilewati dan tersisa. Klik Lihat hasil; daftar dimuat ulang otomatis. Jeda/lanjut antrean bila perlu. Baris gagal tidak diulang otomatis; cek status dulu.",
      "Antrean pengiriman password pribadi: klik Kirim anggota berikutnya atau pilih baris. Salin & buka WhatsApp, pastikan penerima benar, tempel dan kirim sendiri. Bila chat tidak terbuka, gunakan Buka chat pribadi setelah pesan disalin. Nomor ganda, berubah atau tidak valid harus dikirim manual melalui kontak terverifikasi.",
      "Setelah benar-benar mengirim, klik Tandai sudah dikirim & hapus password; pesan anggota tersebut hilang dari hasil. Jika seragam, anggota lain yang belum dikirim masih menampilkan password sama. Filter/penghitung hanya selama sesi, bukan bukti dari WhatsApp. Jika password hilang, Reset pribadi satuan setelah verifikasi.",
      "Bagikan nama dan nomor KTA ke grup melalui bagian 3. Anggota login memakai nomor KTA dan password pribadi yang diterima privat; tidak perlu email, OTP atau wajib ganti password.",
      "Akses sosialisasi lama dicabut otomatis saat akun pribadi baru berhasil dibuat atau reset/ubah password pribadi berhasil; admin juga dapat Cabut sosialisasi per anggota. Akun aktif lama tidak dibuat ulang. Gunakan Lihat akun lama terbatas untuk penanganan satuan.",
    ],
    result:
      "Satu akun pribadi per Bala, dan pengiriman password terkontrol; layanan anggota tersedia sesuai kewenangan.",
    caution:
      "Jangan membagikan password di grup. Password awal seragam memungkinkan login ke akun anggota lain jika nomor KTA diketahui; pilihan ini bergantung pada integritas anggota. Password unik tetap tersedia. Tidak ada pengiriman WhatsApp otomatis, penyimpanan plaintext atau reset massal.",
  },
  {
    group: "Akun Bala",
    title: "Bagikan daftar nomor KTA kolektif",
    menu: "Akun & layanan Bala",
    route: "admin/accounts",
    summary:
      "Satu kali bagikan nama dan nomor KTA anggota aktif agar Bala mengetahui username.",
    steps: [
      "Buka 3. Bagikan daftar nomor KTA. Periksa jumlah dan versi daftar pada pratinjau. Anggota aktif bernomor tercakup meskipun akun belum dibuat.",
      "Klik Bagikan ke WhatsApp untuk membuka pilihan berbagi perangkat atau menyalin teks jika berbagi tidak tersedia. Pilih grup internal BMS yang sesuai; periksa izin dan penerima sebelum mengirim.",
      "Alternatif: Salin daftar lalu tempel sekali di grup WhatsApp, atau Unduh TXT.",
    ],
    result:
      "Daftar nama dan nomor KTA tersusun menurut nomor; bukan daftar password, kontak atau QR.",
    caution:
      "Pastikan persetujuan organisasi dan anggota untuk membagikan nama dan nomor. Jangan bagikan daftar ke publik, atau pesan kredensial pribadi ke grup.",
  },
  {
    group: "Akun Bala",
    title: "Setujui koreksi profil dan pemulihan akses",
    menu: "Akun & layanan Bala",
    route: "admin/accounts",
    summary:
      "Bala dapat mengajukan koreksi tanpa mengubah data terverifikasi sendiri.",
    steps: [
      "Pada portal Bala, buka Profil & koreksi, lengkapi koreksi nama, kontak, domisili atau email kontak dan alasannya; klik Ajukan koreksi.",
      "Admin membuka bagian 4. Koreksi profil Bala, bandingkan data lama dan data baru. Setujui atau Tolak dengan alasan jika identitas belum sesuai.",
      "Untuk lupa kata sandi pribadi: verifikasi identitas, pilih Reset pribadi dan kirim secara privat. Anggota dapat masuk tanpa wajib mengganti. Untuk akun sosialisasi lama yang belum beralih, buat akun pribadi baru; jangan menerbitkan password bersama lagi.",
      "Jika Bala tidak lagi aktif, ubah status keanggotaan sesuai keputusan yang sah. Uji bahwa akses privat dan validasi KTA aktif tidak tersedia.",
    ],
    result:
      "Data profil tetap berasal dari master keanggotaan; nomor, status dan akun login tidak berubah melalui koreksi profil biasa.",
    caution:
      "Koreksi email kontak tidak mengubah username nomor anggota. Jangan meminta kata sandi anggota.",
  },
  {
    group: "Operasional",
    title: "Rencanakan program kerja",
    menu: "Program kerja",
    route: "admin/program",
    summary: "Program menjadi induk bagi kegiatan, transaksi, arsip dan LPJ.",
    steps: [
      "Klik Tambah program, isi tahun, penanggung jawab, target/indikator, anggaran dan unit.",
      "Simpan sebagai Rencana. Ubah status sesuai perkembangan: Berjalan, Selesai atau Ditunda.",
      "Saat menginput kegiatan, transaksi dan arsip, pilih Program kerja terkait yang sama.",
    ],
    result:
      "Data program terhubung, dan draf LPJ dapat menarik kegiatan serta transaksi terkait.",
  },
  {
    group: "Operasional",
    title: "Catat kegiatan dan agenda",
    menu: "Kegiatan",
    route: "admin/activity",
    summary:
      "Kelola agenda, pelaksanaan dan capaian tanpa mencatat ulang di portal.",
    steps: [
      "Klik Tambah kegiatan, pilih Program kerja terkait, kategori, tanggal, lokasi, penanggung jawab dan uraian.",
      "Isi hasil/capaian ketika kegiatan selesai dan perbarui status.",
      "Unggah foto publik jika diizinkan; pilih Tampilkan di portal publik = Ya untuk status Terjadwal/Selesai, atau pilih Dipublikasikan.",
      "Simpan, lalu cek agenda/galeri. Arsipkan bukti privat dengan ikon Lampiran.",
    ],
    result:
      "Data kegiatan masuk monitoring, publikasi sesuai pengaturan, dan draf laporan kegiatan.",
  },
  {
    group: "Operasional",
    title: "Terbitkan berita, adat dan budaya",
    menu: "Publikasi",
    route: "admin/article",
    summary: "Satu pengisian artikel untuk berita dan kanal budaya.",
    steps: [
      "Klik Tambah artikel, isi judul, kategori (Berita, Adat dan budaya, atau Pengumuman), tanggal dan isi.",
      "Tambahkan foto yang memang boleh dipublikasikan.",
      "Simpan Draf untuk penelaahan; setelah disetujui ubah status menjadi Dipublikasikan.",
      "Periksa portal publik. Kembalikan ke Draf jika perlu perbaikan.",
    ],
    result: "Artikel muncul pada kanal publik yang sesuai.",
  },
  {
    group: "Operasional",
    title: "Tangani aspirasi masyarakat",
    menu: "Aspirasi masyarakat",
    route: "admin/aspiration",
    summary:
      "Satu register penerimaan dan tindak lanjut bantuan, pendampingan, pengaduan dan aspirasi.",
    steps: [
      "Buka pengajuan dengan status Diterima; gunakan Filter jenis layanan untuk membedakan bantuan, pendampingan, pengaduan dan aspirasi. Apabila diterima secara langsung, gunakan Tambah aspirasi dan pilih Jenis layanan.",
      "Nomor register terbit otomatis. Buka ikon Tindak lanjut layanan; pilih status dan penanggung jawab dari master Kepengurusan (opsional), tambahkan catatan baru lalu simpan. Bukti pendampingan disimpan melalui Lampiran privat.",
      "Bagikan bukti nomor dan kode hanya ke pemohon yang sudah diverifikasi. Pemohon memantau status melalui Lacak pengajuan; salin pemberitahuan untuk pengiriman pesan manual. Gunakan Rekap layanan untuk CSV/cetak; tutup pengajuan alih-alih menghapus riwayat.",
    ],
    result:
      "Satu register bernomor, histori status dan catatan internal, penanggung jawab, bukti privat, dan rekap otomatis. Portal pelacakan hanya menampilkan status melalui nomor dan kode rahasia.",
  },
  {
    group: "Operasional",
    title: "Kelola surat dan notulen rapat",
    menu: "Surat-menyurat",
    route: "admin/letter",
    summary: "Catat register surat masuk/keluar dan hasil rapat.",
    steps: [
      "Di Surat-menyurat, pilih Tambah surat; isi jenis, nomor resmi sesuai tata naskah, tanggal, asal/tujuan dan uraian.",
      "Simpan sebagai Draf atau Tercatat. Unggah scan/bukti melalui Lampiran jika diperlukan.",
      "Di Rapat, pilih Tambah rapat; isi tanggal, tempat, daftar peserta dan notulen/keputusan. Ubah status sesuai pelaksanaan.",
      "Klik ikon Buat dokumen otomatis pada rekaman terkait jika memerlukan draf atau lembar administrasi.",
    ],
    result: "Surat dan rapat terarsip; draf dokumen dapat dicetak.",
    caution:
      "Nomor register internal bukan nomor surat resmi. Draf harus diverifikasi dan disahkan pihak berwenang.",
  },
  {
    group: "Operasional",
    title: "Catat pemasukan dan pengeluaran",
    menu: "Keuangan",
    route: "admin/finance",
    summary: "Hubungkan transaksi dengan program agar rekap dan LPJ konsisten.",
    steps: [
      "Klik Tambah transaksi, pilih Penerimaan atau Pengeluaran; isi jumlah Rupiah, tanggal dan nomor bukti.",
      "Pilih Program kerja terkait jika transaksi berkaitan dengan program.",
      "Penerimaan dapat dicatat sesuai bukti; pengeluaran mengikuti pengajuan, persetujuan Ketua, kemudian pencatatan Bendahara. Di atas batas nominal wajib referensi keputusan Rapat Pengurus. Simpan bukti privat.",
      "Cek rekap pemasukan, pengeluaran dan saldo tercatat pada menu Laporan.",
    ],
    result:
      "Rekap dihitung dari transaksi tercatat. Data transaksi terkait dipakai pada draf LPJ program.",
    caution:
      "Pada tahap hanya Admin Utama, persetujuan yang mensyaratkan peran Ketua/Bendahara tidak dapat dilewati. Iuran sukarela, bukan tunggakan wajib. Transaksi tercatat dikunci; lakukan rekonsiliasi berkala.",
  },
  {
    group: "Operasional",
    title: "Inventaris dan arsip digital",
    menu: "Arsip digital",
    route: "admin/document",
    summary:
      "Simpan register aset serta dokumen dan bukti yang dapat ditelusuri.",
    steps: [
      "Di Inventaris, isi kode aset, jumlah, lokasi, penanggung jawab dan kondisi; perbarui status ketika kondisi berubah.",
      "Di Arsip digital, pilih Tambah arsip, jenis dokumen, nomor, tanggal, program terkait dan uraian.",
      "Simpan rekaman dahulu, lalu gunakan ikon Lampiran untuk unggah PDF/foto/Office yang diizinkan.",
      "Gunakan status Diarsipkan apabila dokumen sudah tidak aktif. Lampiran privat tidak ditampilkan di portal.",
    ],
    result: "Bukti dan register administrasi tersimpan pada rekaman sumber.",
  },
  {
    group: "Laporan & keamanan",
    title: "Buat dokumen otomatis dan LPJ",
    menu: "Dokumen otomatis",
    route: "admin/outputs",
    summary:
      "Gunakan data yang sudah diinput; tidak perlu mengulang isi laporan.",
    steps: [
      "Buka modul sumber (anggota aktif, surat, rapat, kegiatan, keuangan atau program).",
      "Klik ikon printer Buat dokumen otomatis. Konfirmasi pembuatan draf baru.",
      "Periksa data, identitas penandatangan dan nomor register. Cetak/PDF setelah ditinjau.",
      "Buka Dokumen otomatis untuk melihat draf tersimpan. Bila sumber berubah, buat draf baru karena draf lama adalah snapshot.",
    ],
    result:
      "Draf surat keterangan anggota, lembar administrasi surat, notulen, laporan kegiatan, bukti transaksi dan LPJ program.",
    caution:
      "Akses draf mengikuti hak peran. Dokumen otomatis belum sah sampai diperiksa dan disahkan. Laporan tahunan mengikuti pemeriksaan Dewan Pakar dan persetujuan Ketua sebelum dibagikan.",
  },
  {
    group: "Laporan & keamanan",
    title: "Laporan, audit dan pemeliharaan",
    menu: "Laporan",
    route: "admin/report",
    summary: "Gunakan rekap dan jejak aktivitas untuk monitoring organisasi.",
    steps: [
      "Buka Laporan; pilih tahun jika diperlukan, lalu cek total per modul dan rekap kas tercatat.",
      "Klik Ekspor rekap untuk mengunduh CSV sesuai filter. Jangan sebarkan file yang berisi data pribadi.",
      "Buka Riwayat aktivitas untuk melihat jejak operasi rekaman dan pembuatan draf.",
      "Lakukan backup database dan penyimpanan secara berkala; periksa akses akun pengurus dan cabut yang tidak lagi bertugas.",
    ],
    result:
      "Rekap dan bukti aktivitas tersedia untuk pengawasan internal, dengan batas audit sesuai versi sistem.",
  },
  {
    group: "Laporan & keamanan",
    title: "Keamanan formulir publik",
    menu: "Profil website",
    route: "admin/settings",
    summary: "Atur layanan CAPTCHA sebelum membuka pendaftaran dan aspirasi.",
    steps: [
      "Di dashboard Cloudflare, buat widget Turnstile untuk hostname website SI-BMS yang aktif.",
      "Pada Pages > Settings > Variables and Secrets, isi VITE_TURNSTILE_SITE_KEY, SUPABASE_URL, SUPABASE_SERVER_KEY (secret server), TURNSTILE_SECRET_KEY (secret), dan TURNSTILE_HOSTNAME (hostname tanpa https://). Gunakan nilai dari akun organisasi.",
      "Deploy ulang Production agar konfigurasi baru digunakan. Buka Profil website → Formulir publik → Kesiapan server pengajuan untuk memeriksa konfigurasi. Pastikan kebijakan privasi sudah diisi.",
      "Nyalakan masing-masing formulir sesuai kebutuhan, lakukan uji pengajuan dengan data simulasi, lalu periksa daftar internal.",
      "Jika uji gagal, tutup kembali formulir dan periksa log Pages Functions. Jangan menghapus database atau menjalankan schema ulang.",
    ],
    result:
      "Formulir hanya menerima pengajuan setelah CAPTCHA server, persetujuan, validasi dan aturan pembatasan database terpenuhi.",
    caution:
      "Jangan memasukkan secret server pada variabel VITE_, source code, GitHub, atau chat. Kelola hak akses melalui Manajemen Akun Pengurus. Secret server tetap di Cloudflare.",
  },
];
const groups = [
  "Semua",
  "Persiapan",
  "Keanggotaan",
  "Akun Bala",
  "Operasional",
  "Laporan & keamanan",
] as const;
type GroupFilter = (typeof groups)[number];

export function RegistrationShare({
  profile,
  go,
  compact = false,
}: {
  profile: Profile;
  go: (path: string) => void;
  compact?: boolean;
}) {
  const [copyStatus, setCopyStatus] = useState("");
  const url =
    typeof window !== "undefined"
      ? window.location.origin + window.location.pathname + "#register"
      : "";
  const open =
    profile.registrationOpen === "Ya" && (demo || !!profile.privacy.trim());
  const configured = demo || !!captchaSiteKey;
  async function copy() {
    if (demo) {
      setCopyStatus(
        "Pratinjau lokal: tautan ini belum dapat dibagikan kepada masyarakat.",
      );
      return;
    }
    try {
      if (!navigator.clipboard) throw new Error("clipboard unavailable");
      await navigator.clipboard.writeText(url);
      setCopyStatus(
        "Tautan disalin. Uji formulir terlebih dahulu sebelum membagikannya.",
      );
    } catch {
      setCopyStatus(
        "Tidak dapat menyalin otomatis. Salin alamat formulir dari kolom di atas secara manual.",
      );
    }
  }
  return (
    <div className={"guide-share" + (compact ? " compact" : "")}>
      <div className="guide-share-top">
        <div>
          <strong>
            <Link2 size={17} /> Tautan pendaftaran anggota
          </strong>
          <p>
            {!open
              ? "Formulir ditutup melalui pengaturan atau kebijakan privasi belum diisi."
              : !configured
                ? "Formulir diatur terbuka, tetapi site key Turnstile belum tersedia."
                : "Formulir diatur terbuka. Uji pengajuan sebelum membagikan tautan."}
          </p>
        </div>
        <span
          className={
            "guide-status " + (open && configured ? "ready" : "closed")
          }
        >
          {open ? "Diatur terbuka" : "Ditutup"}
        </span>
      </div>
      {!demo && (
        <input
          className="guide-link-input"
          aria-label="Alamat formulir pendaftaran"
          value={url}
          readOnly
          onFocus={(e) => e.currentTarget.select()}
        />
      )}
      <div className="guide-actions">
        {!demo && (
          <button className="btn secondary" onClick={copy}>
            <Copy size={16} /> Salin tautan
          </button>
        )}
        <button className="btn secondary" onClick={() => go("register")}>
          <ExternalLink size={16} /> Buka formulir
        </button>
      </div>
      {copyStatus && (
        <p className="guide-copy-status" role="status">
          {copyStatus}
        </p>
      )}
    </div>
  );
}

export function AdminGuide({
  profile,
  records,
  go,
}: {
  profile: Profile;
  records: Entry[];
  go: (path: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<GroupFilter>("Semua");
  const pending = records.filter(
    (e) => e.kind === "member" && e.status === "Menunggu verifikasi",
  ).length;
  const filtered = useMemo(
    () =>
      topics.filter(
        (t) =>
          (group === "Semua" || t.group === group) &&
          (!query.trim() ||
            [t.title, t.menu, t.summary, t.result, t.caution || "", ...t.steps]
              .join(" ")
              .toLocaleLowerCase("id")
              .includes(query.trim().toLocaleLowerCase("id"))),
      ),
    [group, query],
  );
  return (
    <div className="admin-guide">
      <section className="panel"><h2>Manajemen Akun Pengurus</h2><ol><li>Masuk Admin Utama → Manajemen Akun Pengurus → Buat akun pengurus. Isi email unik, nama, password awal, peran, bidang jika Koordinator, dan relasi Bala bila ada.</li><li>Bagikan email dan password awal secara pribadi. Pengurus login memakai email; nomor KTA tetap untuk akun Bala.</li><li>Akun pengurus yang dahulu sudah dibuat dan diberi peran otomatis tampil. Bila pernah dibuat di Auth tetapi belum diberi peran: Tautkan akun Auth lama → Reset password → Aktifkan.</li><li>Ubah peran hanya berdasarkan penugasan resmi. Ubah peran/bidang, reset, atau nonaktifkan/aktifkan kembali mewajibkan login ulang. Reset gagal mengunci akses; ulangi reset dengan benar. Password lama tidak bisa dilihat.</li><li>Akun Admin Utama dan pribadi Bala tidak diubah melalui halaman ini. Untuk Bala gunakan Akun &amp; layanan Bala. Pengurus mengganti password sendiri melalui Keamanan akun.</li></ol><button className="btn primary" onClick={()=>go("admin/staff-accounts")}>Buka Manajemen Akun Pengurus</button></section>
      <section className="panel"><h2>Operasional pengurus 2.2.7</h2><p>Admin Utama tetap mengelola seluruh operasi. Sekretaris menangani sekretariat serta register dan cetak KTA/ID card; Bendahara mencatat transaksi, saldo awal, kas, bank dan rekonsiliasi; Ketua Umum memeriksa dan memberikan persetujuan sesuai AD/ART. Buat akun terpisah langsung melalui Manajemen Akun Pengurus; pilih peran dan relasi Bala opsional. Akun lama otomatis tersedia. Admin dapat mencatat keputusan eksternal yang sah dengan bukti, bukan menyetujui atas nama sendiri. Pengaduan rahasia tetap hanya pelapor dan penerima.</p><div className="guide-actions"><button className="btn primary" onClick={()=>go("admin/staff-accounts")}>Manajemen Akun Pengurus</button><button className="btn secondary" onClick={()=>go("admin/role-guide")}>Panduan operasional ketiga peran</button><button className="btn secondary" onClick={()=>go("admin/cards")}>Register kartu</button><button className="btn secondary" onClick={()=>go("admin/cash")}>Buku kas & bank</button><button className="btn secondary" onClick={()=>go("admin/approvals")}>Antrean persetujuan</button></div></section>
      <div className="guide-hero">
        <div>
          <span className="kicker">
            <BookOpen size={17} /> Pusat bantuan pengurus
          </span>
          <h1>Panduan Admin SI-BMS {releaseVersion}</h1>
          <small>
            Diperbarui {guideUpdated}. {guideChanges}
          </small>
          <p>
            Pelajari urutan pengelolaan organisasi, dari identitas dan
            keanggotaan sampai laporan dan bukti digital.
          </p>
        </div>
        <button className="btn secondary" onClick={() => go("admin/dashboard")}>
          Kembali ke dashboard <ArrowRight size={16} />
        </button>
      </div>
      {!demo && <section className="panel mp-stack"><h2>Pembaruan aplikasi</h2><p>Versi {releaseVersion}. Pembaruan otomatis tidak memutus pengisian formulir atau aktivasi akun. Simpan pekerjaan sebelum memuat ulang.</p><div className="mp-actions"><button type="button" className="btn secondary" onClick={requestPwaUpdateCheck}>Periksa pembaruan</button></div></section>}
      <section className="panel mp-stack">
        <h2>Identitas Bala & pengelolaan kartu (2.2.6)</h2>
        <ol>
          <li>Keanggotaan → Manajemen duplikasi anggota → Kelola duplikasi. Cocokkan nama, HP dan email; kesamaan bukan bukti identitas. Pilih pengajuan belum bernomor dan Bala aktif utama, tulis alasan lalu Arsipkan duplikat. Status pengajuan Ditolak, data utama tetap. Jika salah, Pulihkan pengajuan dengan alasan; riwayat tercatat.</li>
          <li>Keanggotaan → ikon ID pada Bala aktif. Pilih foto JPG/PNG/WebP maksimal 5 MB, seret atau geser slider, perbesar dan putar 90°, lalu Simpan foto. Foto hasil crop JPEG disimpan privat per Bala, tidak tampil publik. Admin Utama dan Sekretaris dapat mengganti atau menghapus foto atas izin Bala; Bala dapat mengatur foto sendiri. Foto opsional; tanpa foto tampil inisial. QR memeriksa status keanggotaan, bukan foto.</li>
          <li>Kepengurusan → edit pengurus: tautkan Bala aktif, pastikan jabatan, bidang, unit dan masa bakti benar. Kartu Bala memakai jabatan dan bidang aktif tertaut (bukan jenis Bala); tanpa jabatan aktif tampil Anggota. Jika beberapa jabatan aktif, pilih pada kartu satuan. Cetak kolektif memakai jabatan dalam unit anggota dahulu, lalu tanggal mulai terbaru. Jika data jabatan gagal dimuat, coba muat ulang sebelum mencetak.</li>
          <li>Kepengurusan → ikon ID pengurus aktif tertaut ke Bala aktif. Periksa masa bakti dan SK. ID card pengurus menampilkan jabatan yang tercatat; bukan penetapan jabatan baru. Nama lengkap beserta gelar otomatis menyesuaikan ukuran huruf agar satu baris pada kartu Bala dan pengurus. Unduh PNG depan/belakang atau Cetak / Simpan PDF skala 100%, tanpa header/footer.</li>
          <li>Keanggotaan atau Kepengurusan → Cetak ID card kolektif. Filter unit dan bidang, centang atau pilih semua hasil filter, klik Siapkan kartu. Tinjau hasil dan kegagalan; ulangi bila perlu. Cetak kolektif / Simpan PDF A4, 3 pasang per lembar, potong/pasangkan secara manual, bukan duplex otomatis.</li>
          <li>Jaga akses akun dan foto; gunakan password pribadi yang berbeda, jangan bagikan foto di grup. Jika perlu mengatur bagian di luar crop tersimpan, pilih file foto asli kembali.</li>
          <li>Profil publik → Struktur kepengurusan. Diagram dikelompokkan per unit, Dewan, Ketua, pengurus harian dan 12 bidang. Dalam setiap bidang, Koordinator tampil sebelum Wakil Koordinator (jika tercatat) dan Anggota pada Diagram maupun Daftar. Pada jabatan yang sama, urutan mengikuti nomor KTA aktif dari kecil ke besar (tanpa menampilkan nomor). Pengurus belum tertaut atau tanpa KTA aktif berada di akhir kelompok jabatannya, menurut nama. Tidak perlu mengubah urutan impor. Isi jabatan dan kode bidang, aktifkan dan pilih Ya untuk publikasi nama/jabatan yang boleh tampil. Jabatan tidak dikenali masuk Jabatan lainnya. KTA asli dan nomor tidak berubah.</li>
        </ol>
        <div className="mp-actions"><button className="btn primary" onClick={()=>go("admin/member")}>Kelola keanggotaan</button><button className="btn secondary" onClick={()=>go("admin/board")}>Kelola kepengurusan</button></div>
      </section>
      <section className="panel mp-stack">
        <h2>Partisipasi & layanan Bala (2.2.0)</h2>
        <ol>
          <li>Konfirmasi iuran: periksa bukti pembayaran sebenarnya. Hubungkan transaksi Tercatat yang sama bila sudah ada, atau catat penerimaan baru setelah verifikasi. Tolak dengan alasan. Bukti digital dapat dicetak dari transaksi Tercatat. Iuran sukarela, bukan tagihan.</li>
          <li>Informasi Bala: isi judul dan informasi, terbitkan, pantau jumlah dibaca dan arsipkan. Notifikasi tersedia di aplikasi saat dibuka/muat ulang, bukan pesan WA atau push HP.</li>
          <li>Kehadiran: buat kegiatan terjadwal dari menu Kegiatan. Buka konfirmasi, tutup bila selesai, lalu pilih Bala dan catat kehadiran aktual. Rencana hadir tidak sama dengan hadir aktual.</li>
          <li>Usulan program: tinjau, teruskan atau tolak dengan catatan. Pembahasan dan pengesahan program tetap mengikuti AD/ART.</li>
          <li>Perpustakaan: buat draf, isi teks/ringkasan atau unggah PDF privat maksimal 10 MB, simpan draf lalu terbitkan. Dokumen terbit tersedia bagi Bala aktif; arsip menarik akses baca baru.</li>
          <li>Periksa pesan berhasil/gagal di bagian atas modul dan klik Muat ulang bila data belum tampil. Akun lama dan PWA tetap berlaku; tidak perlu instal ulang.</li>
        </ol>
        <button className="btn primary" onClick={()=>go("admin/engagement")}>Buka Partisipasi & layanan Bala</button>
      </section>
      <section className="guide-start">
        <h2>Mulai dari sini</h2>
        <div className="guide-start-grid">
          <button onClick={() => go("admin/settings")}>
            <span className="guide-icon">
              <Settings size={22} />
            </span>
            <span>
              <strong>Lengkapi profil resmi</strong>
              <small>Logo, AD/ART, kontak dan identitas</small>
            </span>
            <ArrowRight size={18} />
          </button>
          <button onClick={() => go("admin/governance")}>
            <span className="guide-icon">
              <Users size={22} />
            </span>
            <span>
              <strong>Impor susunan pengurus</strong>
              <small>Pusat tata kelola</small>
            </span>
            <ArrowRight size={18} />
          </button>
          <button onClick={() => go("admin/accounts")}>
            <span className="guide-icon">
              <Link2 size={22} />
            </span>
            <span>
              <strong>Tautkan pengurus & uji akun Bala</strong>
              <small>Penautan, akun, daftar KTA, koreksi profil</small>
            </span>
            <ArrowRight size={18} />
          </button>
          <button onClick={() => go("admin/unit")}>
            <span className="guide-icon">
              <Users size={22} />
            </span>
            <span>
              <strong>Atur unit organisasi</strong>
              <small>Master pusat, cabang dan wilayah</small>
            </span>
            <ArrowRight size={18} />
          </button>
          <button onClick={() => go("admin/member/pending")}>
            <span className="guide-icon">
              <ClipboardCheck size={22} />
            </span>
            <span>
              <strong>Verifikasi calon anggota</strong>
              <small>{pending} menunggu verifikasi</small>
            </span>
            <ArrowRight size={18} />
          </button>
        </div>
      </section>
      <section className="panel guide-membership">
        <div className="guide-section-heading">
          <div>
            <span className="kicker">Keanggotaan</span>
            <h2>Satu daftar keanggotaan</h2>
            <p>
              Pendaftaran mandiri, pendataan dibantu dan penautan pengurus hasil
              impor masuk ke master Bala yang sama.
            </p>
          </div>
        </div>
        <div className="guide-flow">
          <div className="guide-flow-in">
            <div>
              <UserPlus size={19} />
              <strong>Mandiri</strong>
              <small>Calon anggota mengisi melalui portal.</small>
            </div>
            <div>
              <Users size={19} />
              <strong>Dibantu pengurus</strong>
              <small>Admin mengisi atas persetujuan calon anggota.</small>
            </div>
          </div>
          <span className="guide-flow-arrow">
            <ArrowRight size={20} />
          </span>
          <div className="guide-flow-step">
            <ClipboardCheck size={21} />
            <strong>Menunggu verifikasi</strong>
            <small>Periksa syarat dan duplikasi.</small>
          </div>
          <span className="guide-flow-arrow">
            <ArrowRight size={20} />
          </span>
          <div className="guide-flow-step active">
            <CheckCircle2 size={21} />
            <strong>Aktif · KTA</strong>
            <small>Nomor dan QR terbit otomatis.</small>
          </div>
        </div>
        <div className="guide-actions">
          <button
            className="btn primary"
            onClick={() => go("admin/member/pending")}
          >
            <ClipboardCheck size={17} /> Antrean verifikasi ({pending})
          </button>
          <button className="btn secondary" onClick={() => go("admin/member")}>
            Input anggota dibantu <ArrowRight size={16} />
          </button>
          <button
            className="btn secondary"
            onClick={() => go("admin/accounts")}
          >
            Hubungkan pengurus / aktivasi akun <ArrowRight size={16} />
          </button>
        </div>
        <RegistrationShare profile={profile} go={go} />
      </section>
      <section className="guide-topics">
        <div className="heading-row">
          <div>
            <h2>Petunjuk per modul</h2>
            <p>Cari topik atau pilih tahapan kerja.</p>
          </div>
        </div>
        <label className="search guide-search">
          <Search size={18} />
          <input
            aria-label="Cari panduan"
            placeholder="Cari: KTA, arsip, LPJ, profil…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <div className="guide-tabs" role="group" aria-label="Kategori panduan">
          {groups.map((g) => (
            <button
              type="button"
              key={g}
              aria-pressed={group === g}
              className={group === g ? "selected" : ""}
              onClick={() => setGroup(g)}
            >
              {g}
            </button>
          ))}
        </div>
        <p className="guide-count" aria-live="polite">
          {filtered.length} topik
        </p>
        {filtered.length ? (
          <div className="guide-topic-grid">
            {filtered.map((t) => (
              <article className="panel guide-topic" key={t.title}>
                <div className="guide-topic-meta">
                  <span>{t.group}</span>
                  <span className="guide-menu-label">{t.menu}</span>
                </div>
                <h3>{t.title}</h3>
                <p>{t.summary}</p>
                <ol>
                  {t.steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
                <div className="guide-result">
                  <CheckCircle2 size={18} />
                  <div>
                    <strong>Hasil</strong>
                    <p>{t.result}</p>
                  </div>
                </div>
                {t.caution && (
                  <div className="guide-caution">
                    <ShieldCheck size={17} />
                    <span>{t.caution}</span>
                  </div>
                )}
                <button
                  className="btn secondary guide-topic-button"
                  onClick={() => go(t.route)}
                >
                  Buka {t.menu} <ArrowRight size={16} />
                </button>
              </article>
            ))}
          </div>
        ) : (
          <div className="empty">
            Tidak ada topik yang cocok. Ubah kata kunci atau pilih Semua.
          </div>
        )}
      </section>
    </div>
  );
}
