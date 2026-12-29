# SI-BMS 2.2.6 — Panduan Operasional Pengurus
**Bala Melayu Senganan** · 29 Desember 2026  
**Satu Tanah • Satu Darah • Satu Hati**

Akses: https://si-bms.pages.dev — masuk menggunakan halaman login yang sama. Akun pengurus menggunakan email terdaftar dan kata sandi pribadi; akun Bala dengan nomor KTA tetap terpisah.

## 1. Admin Utama — Penyiapan
- Cadangkan database; jalankan migration_2_2_6.sql setelah 2.2.5, push GitHub, tunggu Cloudflare Pages sukses dan cek versi.
- Supabase → Authentication → Users → buat akun email khusus tiap pengurus. Gunakan password berbeda, salin UUID masing-masing.
- SI-BMS → Pusat tata kelola → Hak akses akun: masukkan UUID, pilih Sekretaris/Bendahara/Ketua Umum, simpan. Jangan mengganti peran akun Admin Utama atau akun pribadi Bala yang sudah digunakan.
- Uji akun satu per satu. Admin tetap dapat mengakses dan menjalankan pengelolaan operasional Sekretaris dan Bendahara maupun pemantauan pimpinan. Hak keputusan formal tetap mengikuti AD/ART. Admin dapat mencatat bukti keputusan eksternal yang sah melalui Antrean persetujuan.
- Profil website: tetapkan batas nominal pengeluaran sesuai keputusan yang sah, beserta referensinya. Jangan menetapkan angka tanpa dasar.
- Panduan operasional kerja: baca petunjuk semua peran. Akun koordinasi bidang ditunda untuk tahap berikutnya.

## 2. Sekretaris — sasaran awal: cetak kartu pengurus
1. **Keanggotaan:** periksa anggota aktif, nomor KTA, nama dan unit. Jangan menggandakan data. Jika menemukan pengajuan ganda, koordinasikan pengarsipan dengan Admin.
2. **Kepengurusan:** pastikan pengurus tertaut dengan anggota aktif; jabatan, bidang dan masa bakti sesuai dokumen resmi. Tidak perlu mendaftar ulang.
3. **Foto dan kartu:** Keanggotaan atau Kepengurusan → ikon ID → pilih/atur foto dengan persetujuan pemilik → Simpan foto. QR KTA memeriksa keaktifan anggota, bukan validitas jabatan. Foto tidak tampil publik.
4. **Register & cetak identitas:** gunakan filter/pencarian. Pilih anggota, pilih KTA/ID, catat Siap cetak. Cetak KTA kolektif: pilih hasil filter → Siapkan kartu → Cetak/PDF. ID card: pilih jenis kolektif Bala atau pengurus, siapkan kartu, periksa depan dan belakang, cetak. Uji QR dan ukuran maksimum satu batch awal, skala aktual 100%, latar grafis aktif. Untuk ID gunakan ukuran 54 × 86 mm. KTA kolektif dicetak 85,6 × 54 mm.
5. **Register fisik:** catat Dicetak setelah benar-benar dicetak, Diserahkan setelah benar-benar dibagikan. Jika cetak ulang, pilih alasan, kemudian catat Dicetak dan Diserahkan. Register ID mencatat per Bala, bukan per jabatan berbeda.
6. **Surat/rapat/arsip:** kelola nomor, dokumen, daftar hadir, keputusan dan publikasi yang telah disetujui. Simpan bukti dan referensi resmi. Siapkan draf laporan kegiatan.

## 3. Bendahara — mulai kas dan bank organisasi
1. **Buku kas & bank:** tentukan tanggal awal pembukuan. Isi nama bank, atas nama organisasi, empat digit terakhir opsional, saldo kas dan saldo bank sesaat sebelum transaksi tanggal awal, serta bukti awal. Saldo awal hanya ditetapkan sekali. Jangan masukkan PIN, password akun bank, atau nomor rekening lengkap. Jika terdapat saldo lama, pilih tanggal mulai sehingga dana yang termasuk saldo awal tidak dihitung ulang.
2. **Penerimaan:** Keuangan → Tambah transaksi → Penerimaan; isi nominal, asal, tanggal, Tunai/Bank, nomor bukti; Tercatat jika benar-benar diterima. Lampirkan bukti.
3. **Iuran:** Partisipasi & layanan Bala → periksa pengajuan dan bukti → konfirmasi jika dana masuk. Tidak perlu membuat transaksi kedua; riwayat iuran anggota ditarik dari transaksi yang ditautkan.
4. **Pengeluaran:** buat Draf, masukkan bukti dan nominal, ubah ke Menunggu persetujuan. Ketua menelaah dan menyetujui; setelah pembayaran catat Tercatat. Pengeluaran melampaui batas memerlukan keputusan Rapat Pengurus. Jangan mengubah data transaksi yang sudah dikunci; tindak lanjuti koreksi sesuai prosedur.
5. **Setoran/penarikan uang:** Buku kas & bank → Transfer internal → pilih asal Tunai/Bank, tanggal, nominal, bukti. Jika salah, gunakan pembalikan dengan referensi berbeda dan alasan. Ini bukan pendapatan atau pengeluaran baru.
6. **Rekonsiliasi:** masukkan tanggal rekening koran, saldo rekening koran, nomor bukti. Sistem menghitung saldo buku Bank saat rekonsiliasi, menyimpan dan menunjukkan selisih. Jika ada selisih telusuri bukti. Simpan rekening koran secara privat, jangan di publik.
7. **Laporan:** pilih periode → cek saldo awal periode, penerimaan, pengeluaran, transfer dan saldo akhir → unduh CSV atau pilih jenis laporan dan Buat draf laporan semua kas. Buka Laporan berkala & LPJ untuk memeriksa isi. LPJ tahunan harus melalui Dewan Pakar terlebih dahulu. Laporan hanya dipublikasikan ke Bala bila berstatus Disetujui dan ditetapkan untuk dibagikan.

## 4. Ketua Umum — kendali keputusan
- Dashboard dan Buku kas & bank: lihat informasi yang diizinkan, status pembukuan dan rekonsiliasi.
- Antrean persetujuan: buka modul utama untuk memeriksa seluruh data/bukti transaksi atau kerja sama. Pilih Setujui atau Kembalikan. Pengeluaran memerlukan bukti, batas nominal dan keputusan Rapat Pengurus jika melampaui batas.
- Laporan berkala & LPJ: telaah laporan draf; LPJ tahunan wajib status Diperiksa oleh Dewan Pakar sebelum disetujui. Persetujuan bukan pembayaran.
- Pengaduan internal: khusus pengaduan yang ditujukan kepada Ketua, tindak lanjuti secara rahasia.
- Riwayat aktivitas: periksa catatan keputusan. Jangan berbagi akun atau password.
- Jika keputusan sah telah dibuat di luar sistem, Admin dapat mencatatnya berdasarkan nama pejabat, referensi dan tanggal; bukti harus tersedia. Admin tidak menggantikan kewenangan Ketua/Dewan Pakar.

## 5. Checklist uji sebelum operasional
- [ ] Keempat akun login, menu sesuai peran; Admin tetap dapat membuka semua modul operasional.
- [ ] Sekretaris cetak satu KTA/ID, uji QR, periksa foto, catat tahap fisik pada data yang memang dicetak.
- [ ] Bendahara lihat buku kas. Tetapkan saldo awal hanya jika angka dan bukti resmi telah diverifikasi; jangan gunakan angka dummy di produksi.
- [ ] Uji transaksi nyata yang diizinkan → proses persetujuan Ketua → catat pembayaran → cek saldo buku.
- [ ] Cek rekening koran dan simpan rekonsiliasi.
- [ ] Cek Panduan operasional kerja di setiap akun dan PWA versi 2.2.6.
