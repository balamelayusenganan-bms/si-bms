from playwright.sync_api import sync_playwright
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
import threading,os,tempfile
dist=Path(__file__).resolve().parents[1]/"dist"
class H(SimpleHTTPRequestHandler):
 def __init__(self,*a,**kw):super().__init__(*a,directory=str(dist),**kw)
 def log_message(self,*a):pass
server=ThreadingHTTPServer(("127.0.0.1",0),H);threading.Thread(target=server.serve_forever,daemon=True).start()
url=f"http://127.0.0.1:{server.server_port}/"
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get("BMS_CHROME","/usr/bin/chromium"),headless=True,args=["--no-sandbox"])
 page=b.new_page(viewport={"width":1440,"height":900})
 errors=[];page.on("pageerror",lambda e:errors.append(str(e)));page.set_default_timeout(8000)
 def go(h):page.goto(url+"#"+h);page.wait_for_timeout(100)
 def btn(n):return page.get_by_role("button",name=n,exact=True)
 def label(n):return page.locator(".modal").get_by_label(n,exact=True)
 def save():
  btn("Simpan data").click();page.locator(".modal").wait_for(state="hidden")
 def login(role):
  page.evaluate("localStorage.setItem('bms_v1_role',JSON.stringify("+repr(role)+"))");page.reload();page.get_by_role("heading",name="Selamat datang,",exact=False).wait_for()
 go("admin/dashboard");page.evaluate("localStorage.setItem('bms_v1_role',JSON.stringify('admin'))");page.reload();page.get_by_text("Tata kelola AD/ART",exact=True).wait_for()
 go("admin/governance");page.get_by_role("heading",name="Master 12 bidang").wait_for();assert page.get_by_text("B12 · Teknologi dan Informasi",exact=False).count()>=1
 page.locator('input[type=file]').set_input_files({"name":"uji.csv","mimeType":"text/csv","buffer":b"nama,jabatan,bidang\nNama Simulasi,Koordinator,B01\n"})
 btn("Impor data terpilih").click();page.get_by_text("1 pengurus berhasil diimpor.",exact=False).wait_for()
 go("admin/board");page.get_by_text("Nama Simulasi",exact=True).wait_for()
 go("admin/settings");btn("Muat draf AD/ART ke kolom kosong").click();assert "Jl. Sentosa" in page.get_by_label("Alamat sekretariat",exact=True).input_value()
 # create member through actual public form, then verify via admin
 go("register");page.get_by_label("Nama lengkap").fill("Bala Simulasi");page.get_by_label("Kontak",exact=True).fill("08500000");page.get_by_label("Domisili",exact=True).fill("Uji"); 
 for cb in page.locator('input[type=checkbox]').all():cb.check()
 btn("Kirim pengajuan").click();page.get_by_role("heading",name="Pengajuan diterima").wait_for()
 go("admin/member");page.get_by_text("Bala Simulasi",exact=True).wait_for();page.get_by_title("Edit",exact=True).click()
 label("Status").select_option("Aktif");label("Dasar persetujuan / keputusan / verifikasi pengurus").fill("Keputusan simulasi");save()
 page.get_by_title("Cetak KTA",exact=True).wait_for()
 # finance approval flow
 page.evaluate("""()=>{const p=JSON.parse(localStorage.getItem('bms_v1_profile')||'{}');p.expenseThreshold='10000';p.expenseThresholdRef='UJI';localStorage.setItem('bms_v1_profile',JSON.stringify(p))}""")
 go("admin/finance");btn("Tambah transaksi").click();label("Nama / judul").fill("Belanja Simulasi");label("Status").select_option("Menunggu persetujuan");label("Jenis transaksi").select_option("Pengeluaran");label("Jumlah (Rp)").fill("1000");label("Tanggal").fill("2026-12-23");label("Kas / rekening").select_option("Tunai");label("Nomor bukti").fill("BUKTI-UJI");save()
 go("admin/dashboard");login("ketua");go("admin/finance");page.get_by_text("Belanja Simulasi",exact=True).wait_for()
 page.once("dialog",lambda d:d.accept());btn("Setujui").click();page.get_by_text("Disetujui",exact=True).wait_for()
 go("admin/dashboard");login("bendahara");go("admin/finance");page.get_by_title("Edit",exact=True).click();label("Status").select_option("Tercatat");save();page.get_by_text("Tercatat",exact=True).wait_for()
 go("admin/dashboard");login("bala");go("admin/internal_complaint");btn("Tambah pengaduan internal").click();label("Nama / judul").fill("Pengaduan rahasia simulasi");label("Penerima berwenang").select_option("pakar");label("Uraian dan fakta pendukung").fill("Fakta uji");save()
 page.get_by_text("Pengaduan rahasia simulasi",exact=True).wait_for()
 go("admin/dashboard");login("pakar");go("admin/internal_complaint");page.get_by_text("Pengaduan rahasia simulasi",exact=True).wait_for();page.get_by_title("Edit",exact=True).click();label("Status").select_option("Selesai");label("Hasil yang disampaikan kepada pelapor").fill("Tanggapan uji");save()
 go("admin/dashboard");login("admin");go("admin/internal_complaint");page.get_by_role("heading",name="Menu tidak tersedia").wait_for()
 go("admin/governance");page.screenshot(path=str(Path(tempfile.gettempdir())/"bms2-governance.png"),full_page=False)
 page.set_viewport_size({"width":390,"height":844});page.screenshot(path=str(Path(tempfile.gettempdir())/"bms2-mobile.png"),full_page=False)
 assert not errors,errors
 b.close()
 print("PASS UI governance: master, import preview, profile draft, public registration, KTA, expense approval, confidential complaint, responsive navigation.")
server.shutdown()
