"""Complement ui-test.py with remaining public pages and admin modules in local demo."""
from playwright.sync_api import sync_playwright
from pathlib import Path
from base64 import b64decode
import os
url=Path(__file__).resolve().parents[1].joinpath("SI_BMS_Pratinjau.html").as_uri()
png=b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l1sAAAAASUVORK5CYII=")
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get("BMS_CHROME"),headless=True,args=["--no-sandbox"])
 page=b.new_page(viewport={"width":1440,"height":900},accept_downloads=True)
 errors=[];page.on("pageerror",lambda e: errors.append(str(e)))
 page.set_default_timeout(9000)
 def go(route):
  page.goto(url+"#"+route)
 def btn(name): return page.get_by_role("button",name=name,exact=True)
 def lab(name): return page.get_by_label(name,exact=True)
 def create(menu,single,title,values=(),status=None):
  btn(menu).click();btn("Tambah "+single).click();lab("Nama / judul").fill(title)
  if status: lab("Status").select_option(status)
  for name,value,select in values:
   (lab(name).select_option(value) if select else lab(name).fill(value))
  return page.locator(".modal")
 def save():
  btn("Simpan data").click();page.locator(".modal").wait_for(state="hidden")
 def row(title): return page.get_by_role("row").filter(has_text=title)
 def output(title):
  page.once("dialog",lambda d:d.accept());row(title).get_by_title("Buat dokumen otomatis").click()
  page.get_by_role("heading",name="Pratinjau dokumen").wait_for()
  page.locator(".letter-paper").get_by_text(title,exact=False).first.wait_for()
  btn("Tutup").first.click()
 page.goto(url);page.get_by_role("heading",name="Bala Melayu Senganan.").wait_for()
 btn("Pengurus").click();btn("Masuk sebagai admin demo").click()
 page.get_by_role("heading",name="Selamat datang, Admin utama.").wait_for()
 btn("Profil website").click()
 lab("Slogan").fill("Slogan organisasi uji");lab("Profil / sejarah organisasi").fill("Sejarah simulasi")
 lab("Visi").fill("Visi simulasi");lab("Misi").fill("Misi simulasi");lab("Alamat sekretariat").fill("Sekretariat simulasi")
 lab("Kontak resmi").fill("kontak@example.test");lab("Kebijakan privasi dan pengelolaan data").fill("Kebijakan simulasi, bukan data asli.")
 page.get_by_label("Unggah logo resmi").set_input_files({"name":"logo.png","mimeType":"image/png","buffer":png})
 page.wait_for_function("document.querySelector('.settings input[value^=\"data:image/png;base64,\"]') !== null")
 btn("Simpan profil").click();page.get_by_role("heading",name="Profil berhasil diperbarui").wait_for();page.locator("dialog[open]").get_by_role("button",name="OK").click()
 create("Kepengurusan","pengurus","Pengurus publik uji",[("Jabatan","Ketua",False),("Tampilkan nama & jabatan di portal publik","Ya",True)],"Aktif");save()
 create("Kepengurusan","pengurus","Pengurus privat uji",[("Jabatan","Sekretaris",False)],"Aktif");save()
 create("Publikasi","artikel","Berita publik uji",[("Kategori","Berita",True),("Isi artikel","Isi berita simulasi",False)],"Dipublikasikan")
 page.get_by_label("Unggah foto publik").set_input_files({"name":"foto.png","mimeType":"image/png","buffer":png})
 page.wait_for_function("document.querySelector('.modal input[value^=\"data:image/png;base64,\"]') !== null");save()
 create("Publikasi","artikel","Budaya publik uji",[("Kategori","Adat dan budaya",True),("Isi artikel","Isi budaya simulasi",False)],"Dipublikasikan");save()
 create("Publikasi","artikel","Draf privat uji",[("Kategori","Berita",True),("Isi artikel","Isi rahasia draf",False)],"Draf");save()
 create("Surat-menyurat","surat","Surat simulasi",[("Jenis surat","Masuk",True),("Nomor surat","S-01",False)],"Tercatat");save();output("Surat simulasi")
 create("Rapat","rapat","Rapat simulasi",[("Notulen dan keputusan","Keputusan simulasi",False)],"Selesai");save();output("Rapat simulasi")
 create("Inventaris","aset","Aset uji",[("Jumlah","4",False)],"Baik");save()
 row("Aset uji").get_by_title("Edit",exact=True).click();lab("Status").select_option("Rusak");save()
 assert "Rusak" in row("Aset uji").inner_text()
 lab("Filter status").select_option("Baik");assert row("Aset uji").count()==0;lab("Filter status").select_option("")
 with page.expect_download() as download: btn("CSV").click()
 assert download.value.suggested_filename.endswith(".csv")
 page.once("dialog",lambda d:d.accept());row("Aset uji").get_by_title("Hapus").click();row("Aset uji").wait_for(state="hidden")
 create("Arsip digital","arsip","Arsip simulasi",[("Jenis arsip","AD/ART",True),("Nomor dokumen","A-1",False)],"Aktif");save()
 row("Arsip simulasi").get_by_title("Lampiran").click()
 page.locator(".modal input[type=file]").set_input_files({"name":"bukti.pdf","mimeType":"application/pdf","buffer":b"%PDF-1.4\n%simulasi"})
 btn("Unggah lampiran").click();page.get_by_text("bukti.pdf",exact=True).wait_for()
 btn("Tutup").first.click()
 create("Kegiatan","kegiatan","Agenda simulasi",[("Kategori","Sosial",True),("Tampilkan di portal publik","Ya",True)],"Terjadwal");save();output("Agenda simulasi")
 create("Keuangan","transaksi","Penerimaan simulasi",[("Jenis transaksi","Penerimaan",True),("Jumlah (Rp)","200000",False)],"Tercatat");save();output("Penerimaan simulasi")
 btn("Laporan").click();page.get_by_role("heading",name="Laporan organisasi").wait_for();assert "200.000" in page.locator(".metric-grid").inner_text()
 with page.expect_download() as download: btn("Ekspor rekap").click()
 assert download.value.suggested_filename.endswith(".csv")
 btn("Riwayat aktivitas").click();page.get_by_role("heading",name="Riwayat aktivitas").wait_for();page.locator("tbody tr").first.wait_for()
 btn("Lihat website").click();page.get_by_text("Slogan organisasi uji",exact=True).wait_for();page.get_by_alt_text("Logo resmi BMS").wait_for()
 go("profile");page.get_by_text("Sejarah simulasi",exact=True).wait_for();page.get_by_text("Pengurus publik uji",exact=True).wait_for();assert page.get_by_text("Pengurus privat uji",exact=True).count()==0
 go("culture");page.get_by_role("heading",name="Budaya publik uji").wait_for();assert page.get_by_role("heading",name="Berita publik uji").count()==0
 go("news");page.get_by_role("heading",name="Berita publik uji").wait_for();assert page.get_by_role("heading",name="Draf privat uji").count()==0
 page.locator(".story").filter(has_text="Berita publik uji").click();page.get_by_role("heading",name="Berita publik uji").wait_for();page.get_by_text("Isi berita simulasi",exact=True).wait_for()
 go("gallery");page.get_by_role("heading",name="Berita publik uji").wait_for();assert page.locator(".story img").count()==1
 go("agenda");page.get_by_role("heading",name="Agenda simulasi").wait_for()
 go("contact");page.get_by_text("Sekretariat simulasi",exact=True).wait_for();page.get_by_text("kontak@example.test",exact=True).wait_for()
 go("privacy");page.get_by_text("Kebijakan simulasi, bukan data asli.",exact=True).wait_for()
 for service in ["bantuan","pendampingan","pengaduan","aspirasi","lainnya"]:
  go("aspiration/"+service);page.get_by_role("heading",name="Layanan masyarakat").wait_for()
  assert page.locator("select[name=service]").input_value()==service
  lab("Judul pengajuan").fill("Simulasi "+service);page.locator("input[name=contact]").fill("0850000000");lab("Uraian pengajuan").fill("Uraian uji "+service)
  page.get_by_role("checkbox").check();btn("Kirim pengajuan").click();page.get_by_role("heading",name="Pengajuan diterima").wait_for()
  assert lab("Nomor pengajuan").input_value().startswith("BMS-LAY-")
 go("admin/aspiration");page.get_by_text("[Layanan lainnya] Simulasi lainnya",exact=True).wait_for()
 assert page.locator(".service-register tbody tr").count()==5, page.locator(".service-register tbody tr").all_inner_texts()
 btn("Keluar").click()
 for role,allowed,not_allowed in [("editor","Publikasi","Keanggotaan"),("reviewer","Keanggotaan","Publikasi"),("bendahara","Keuangan","Publikasi")]:
  btn("Pengurus").click();lab("Peran demo").select_option(role);btn("Masuk sebagai admin demo").click()
  page.locator(".side").get_by_role("button",name=allowed,exact=True).wait_for()
  assert page.locator(".side").get_by_role("button",name=not_allowed,exact=True).count()==0
  assert page.locator(".side").get_by_role("button",name="Profil website",exact=True).count()==0
  btn("Keluar").click()
 assert not errors,errors
 b.close()
 print("PASS remaining modules: profile, logo, public/private board, publications/news/culture/detail/gallery, letters & meetings, assets CRUD/filter/CSV, archive upload, activity/finance output, report/audit, agenda/contact/privacy, all five service categories, editor/reviewer/bendahara permissions.")
