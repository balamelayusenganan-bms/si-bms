from playwright.sync_api import sync_playwright
from pathlib import Path
import sys, os, tempfile
url=Path(sys.argv[1] if len(sys.argv)>1 else Path(__file__).resolve().parents[1]/"SI_BMS_Pratinjau.html").resolve().as_uri()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('BMS_CHROME'),headless=True,args=['--no-sandbox'])
 page=b.new_page(viewport={'width':1440,'height':900},accept_downloads=True)
 page.set_default_timeout(8000)
 errors=[]; page.on('pageerror',lambda e:errors.append(str(e)))
 def go(path): page.goto(url+'#'+path); page.wait_for_timeout(150)
 def button(name): return page.get_by_role('button',name=name,exact=True)
 def label(name): return page.get_by_label(name,exact=True)
 def save(): button('Simpan data').click();page.locator('.modal').wait_for(state='hidden')
 page.goto(url);page.get_by_role('heading',name='Bala Melayu Senganan.').wait_for()
 assert page.locator('.footer .bms-tagline span').all_text_contents()==['Satu Tanah','Satu Darah','Satu Hati']
 page.locator('.public-header').get_by_role('button',name='Panduan & layanan',exact=True).click()
 page.get_by_role('heading',name='Panduan & Layanan Masyarakat').wait_for()
 assert page.locator('.public-service-card').count()==5
 page.get_by_role('heading',name='Pasang SI-BMS di perangkat').wait_for()
 page.screenshot(path=str(Path(tempfile.gettempdir())/'bms-public-guide.png'),full_page=False)
 button('Ajukan bantuan').click();page.get_by_role('heading',name='Layanan masyarakat').wait_for()
 assert page.locator('select[name=service]').input_value()=='bantuan'
 label('Judul pengajuan').fill('Permohonan simulasi');page.locator('input[name=contact]').fill('0851234567');label('Uraian pengajuan').fill('Bantuan simulasi untuk pengujian.')
 page.get_by_role('checkbox').check();button('Kirim pengajuan').click();page.get_by_text('Pengajuan diterima dan menunggu tindak lanjut pengurus.',exact=True).wait_for()
 receipt_number=label('Nomor pengajuan').input_value();receipt_code=label('Kode akses rahasia').input_value()
 assert receipt_number.startswith('BMS-LAY-') and len(receipt_code)==36
 with page.expect_download() as receipt_download: button('Unduh bukti').click()
 assert receipt_download.value.suggested_filename==receipt_number+'.txt'
 page.get_by_role('button',name='Lacak pengajuan',exact=True).first.click()
 label('Nomor pengajuan').fill(receipt_number);label('Kode akses rahasia').fill('00000000-0000-4000-8000-000000000099');button('Periksa status').click()
 page.get_by_text('Nomor atau kode akses tidak cocok.',exact=False).wait_for()
 label('Kode akses rahasia').fill(receipt_code);button('Periksa status').click();page.get_by_role('heading',name='Diterima',exact=True).wait_for()
 assert page.get_by_text('Bantuan simulasi untuk pengujian.',exact=True).count()==0
 go('home')
 button('Pendaftaran anggota').click()
 label('Nama lengkap').fill('Anggota Simulasi');label('Kontak').fill('085000000');label('Domisili').fill('Wilayah uji')
 page.get_by_role('checkbox').check();button('Kirim pengajuan').click();page.get_by_text('Pengajuan diterima dan menunggu tindak lanjut pengurus.',exact=True).wait_for()
 button('Pengurus').click();button('Masuk sebagai admin demo').click();page.get_by_role('heading',name='Selamat datang, Admin utama.').wait_for()
 assert page.locator('.admin-footer .bms-tagline span').all_text_contents()==['Satu Tanah','Satu Darah','Satu Hati']
 button('Kepengurusan').click();button('Tambah pengurus').click();label('Nama / judul').fill('Koordinator Simulasi');label('Jabatan').fill('Koordinator');save()
 button('Aspirasi masyarakat').click()
 page.get_by_text('[Permohonan bantuan] Permohonan simulasi',exact=True).wait_for()
 page.get_by_text(receipt_number,exact=True).wait_for()
 page.get_by_title('Tindak lanjut layanan',exact=True).click()
 label('Status layanan').select_option('Diproses')
 label('Penanggung jawab').select_option(label='Koordinator Simulasi — Koordinator')
 label('Catatan tindak lanjut baru').fill('RAHASIA CATATAN UJI PERTAMA')
 button('Simpan tindak lanjut').click();page.get_by_text('Tindak lanjut berhasil disimpan.',exact=True).wait_for()
 page.get_by_text('RAHASIA CATATAN UJI PERTAMA',exact=True).wait_for()
 label('Status layanan').select_option('Ditindaklanjuti');label('Catatan tindak lanjut baru').fill('RAHASIA CATATAN UJI KEDUA')
 button('Simpan tindak lanjut').click();page.get_by_text('RAHASIA CATATAN UJI KEDUA',exact=True).wait_for()
 assert page.get_by_text('RAHASIA CATATAN UJI PERTAMA',exact=True).count()==1
 button('Tampilkan bukti privat').click();assert label('Kode akses rahasia').input_value()==receipt_code
 page.locator('.service-case-modal footer').get_by_role('button',name='Tutup',exact=True).click()
 with page.expect_download() as report_download: button('Rekap layanan (CSV)').click()
 assert report_download.value.suggested_filename=='Rekap_Layanan_BMS.csv'
 go('track');label('Nomor pengajuan').fill(receipt_number);label('Kode akses rahasia').fill(receipt_code);button('Periksa status').click()
 page.get_by_role('heading',name='Ditindaklanjuti',exact=True).wait_for()
 assert page.get_by_text('RAHASIA CATATAN UJI PERTAMA',exact=True).count()==0
 assert page.get_by_text('Koordinator Simulasi',exact=True).count()==0
 page.screenshot(path=str(Path(tempfile.gettempdir())/'bms-tracking-v130.png'),full_page=False)
 go('admin/aspiration');page.get_by_text('[Permohonan bantuan] Permohonan simulasi',exact=True).wait_for()
 page.screenshot(path=str(Path(tempfile.gettempdir())/'bms-monitor-v130.png'),full_page=False)
 page.get_by_label('Filter jenis layanan').select_option('pengaduan')
 assert page.get_by_text('[Permohonan bantuan] Permohonan simulasi',exact=True).count()==0
 page.get_by_label('Filter jenis layanan').select_option('bantuan')
 page.get_by_text('[Permohonan bantuan] Permohonan simulasi',exact=True).wait_for()
 button('Tambah aspirasi').click();page.get_by_label('Jenis layanan',exact=True).select_option('pendampingan');label('Nama / judul').fill('Input dibantu');label('Isi aspirasi').fill('Simulasi pendampingan');save()
 page.get_by_label('Filter jenis layanan').select_option('pendampingan')
 page.get_by_text('[Permohonan pendampingan] Input dibantu',exact=True).wait_for()
 page.get_by_title('Edit',exact=True).click()
 assert page.get_by_label('Jenis layanan',exact=True).input_value()=='pendampingan'
 assert label('Nama / judul').input_value()=='Input dibantu'
 button('Batal').click()
 button('Panduan Admin').click();page.get_by_role('heading',name='Panduan Admin SI-BMS').wait_for()
 assert page.locator('.guide-topic').count()==16
 page.get_by_label('Cari panduan').fill('Turnstile');assert page.locator('.guide-topic').count()>=1
 page.get_by_label('Cari panduan').fill('zzzzxx');assert page.locator('.guide-topic').count()==0
 page.get_by_label('Cari panduan').clear()
 page.locator('.guide-tabs').get_by_role('button',name='Keanggotaan',exact=True).click()
 assert page.locator('.guide-topic').count()==3
 page.get_by_role('button',name='Antrean verifikasi (1)',exact=True).click()
 assert page.get_by_label('Filter status').input_value()=='Menunggu verifikasi'
 button('Tambah anggota').click();label('Nama / judul').fill('Calon Simulasi Ganda');label('Nomor HP / kontak').fill('+6285000000')
 page.get_by_text('Kemungkinan data ganda.',exact=True).wait_for();button('Batal').click()
 page.get_by_label('Cari anggota').fill('085000000');page.get_by_text('Anggota Simulasi',exact=True).wait_for()
 button('Semua anggota').click();assert page.get_by_label('Filter status').input_value()==''
 button('Unit organisasi').click();button('Tambah unit').click();label('Nama / judul').fill('Cabang Uji');label('Tingkat / jenis unit').fill('Cabang');save()
 button('Keanggotaan').click();page.get_by_text('Anggota Simulasi',exact=True).wait_for()
 page.get_by_title('Edit',exact=True).click();label('Status').select_option('Aktif');label('Unit organisasi').select_option(label='Cabang Uji');save()
 page.get_by_title('Cetak KTA',exact=True).click();page.get_by_alt_text('QR verifikasi KTA').wait_for();None
 number=page.locator('.kta-body strong').inner_text();assert number.startswith('BMS-')
 with page.expect_popup() as popup: page.get_by_role('button',name='Uji halaman verifikasi').click()
 verify=popup.value;verify.get_by_role('heading',name='Keanggotaan aktif').wait_for();verify_url=verify.url;verify.close()
 page.emulate_media(media='print');page.pdf(path=str(Path(tempfile.gettempdir())/'bms4-kta-test.pdf'),format='A4',print_background=True);page.emulate_media(media='screen')
 button('Tutup').first.click();page.once('dialog',lambda d:d.accept());page.get_by_title('Buat dokumen otomatis').click();page.get_by_role('heading',name='Pratinjau dokumen').wait_for();page.locator('.letter-paper').get_by_text('Anggota Simulasi',exact=True).wait_for();page.emulate_media(media='print');page.pdf(path=str(Path(tempfile.gettempdir())/'bms4-doc-test.pdf'),format='A4',print_background=True);page.emulate_media(media='screen');button('Tutup').first.click()
 page.get_by_title('Lampiran',exact=True).click();page.locator('input[type=file]').set_input_files({'name':'uji.pdf','mimeType':'application/pdf','buffer':b'%PDF-1.4\n%test'})
 button('Unggah lampiran').click();page.get_by_text('uji.pdf',exact=True).wait_for();button('Tutup').first.click()
 button('Dokumen otomatis').click();button('Buka').click();page.get_by_text(number,exact=True).first.wait_for();button('Tutup').first.click()
 button('Keanggotaan').click();page.get_by_title('Edit',exact=True).click();label('Status').select_option('Nonaktif');save()
 page.goto(verify_url);page.get_by_role('heading',name='Kartu tidak valid atau sudah nonaktif').wait_for()
 go('admin/program');button('Tambah program').click();label('Nama / judul').fill('Program Uji');label('Tahun').fill('2026');label('Target / indikator').fill('Target Uji');label('Rencana anggaran (Rp)').fill('1000000');save()
 button('Kegiatan').click();button('Tambah kegiatan').click();label('Nama / judul').fill('Kegiatan Uji');label('Status').select_option('Selesai');label('Program kerja terkait').select_option(label='Program Uji');label('Kategori').select_option('Sosial');label('Tampilkan di portal publik').select_option('Ya');label('Hasil / capaian kegiatan').fill('Capaian uji');save()
 button('Keuangan').click();button('Tambah transaksi').click();label('Nama / judul').fill('Biaya Uji');label('Status').select_option('Tercatat');label('Jenis transaksi').select_option('Pengeluaran');label('Jumlah (Rp)').fill('50000');label('Program kerja terkait').select_option(label='Program Uji');save()
 button('Program kerja').click();page.once('dialog',lambda d:d.accept());page.get_by_title('Buat dokumen otomatis').click();page.locator('.letter-paper').get_by_text('Capaian uji',exact=True).wait_for();page.locator('.letter-paper').get_by_text('Biaya Uji',exact=True).wait_for();None;button('Tutup').first.click()
 button('Lihat website').click();page.get_by_role('heading',name='Kegiatan Uji').wait_for()
 button('Dashboard').click();None
 button('Keluar').click();button('Pengurus').click();label('Peran demo').select_option('bendahara');button('Masuk sebagai admin demo').click()
 page.get_by_role('heading',name='Selamat datang, Bendahara.').wait_for();assert page.get_by_role('button',name='Keanggotaan',exact=True).count()==0
 go('admin/member');page.get_by_role('heading',name='Menu tidak tersedia').wait_for()
 mob=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=1);mob.goto(url);mob.get_by_role('heading',name='Bala Melayu Senganan.').wait_for()
 assert mob.evaluate('document.documentElement.scrollWidth<=window.innerWidth')
 mob.goto(url+'#guide');mob.get_by_role('heading',name='Panduan & Layanan Masyarakat').wait_for()
 assert mob.evaluate('document.documentElement.scrollWidth<=window.innerWidth')
 mob.screenshot(path=str(Path(tempfile.gettempdir())/'bms-public-mobile.png'),full_page=False)
 mob.get_by_role('button',name='Pengurus',exact=True).click();mob.get_by_role('button',name='Masuk sebagai admin demo').click()
 mob.goto(url+'#admin/guide');mob.get_by_role('heading',name='Panduan Admin SI-BMS').wait_for()
 assert mob.evaluate('document.documentElement.scrollWidth<=window.innerWidth')
 mob.screenshot(path=str(Path(tempfile.gettempdir())/'bms-guide-mobile.png'),full_page=False)
 go('admin/guide');page.get_by_role('heading',name='Menu tidak tersedia').wait_for()
 assert not errors,errors
 b.close();print('PASS UI: private receipt, wrong code rejected, private tracking, assignment, append-only notes, CSV report, public guide, footer tagline, service submission, categorized service filter, admin guide, topic search, pending queue, duplicate warning, guide access control, registration, unit, member activation, KTA QR, verification, document snapshot, evidence, revocation, program/activity/finance LPJ, public feed, role routing, mobile.')
