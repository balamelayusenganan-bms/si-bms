"""Mock UI: run with VITE_SUPABASE_URL=https://mock.supabase.co VITE_SUPABASE_ANON_KEY=mock npm run dev -- --host 127.0.0.1 --port 5175."""
from playwright.sync_api import sync_playwright
import os,json
data={"receipts":[],"dues":[],"notices":[{"id":"n","title":"Informasi Uji","body":"Rapat organisasi","status":"Terbit","read":False,"read_count":0,"created_at":"2026-12-28T00:00:00Z"}],"events":[{"id":"e","title":"Kegiatan Uji","date":"2026-12-30","location":"Sekretariat","open":True,"enabled":True,"status":"Terjadwal"}],"attendance":[],"proposals":[],"library":[],"members":[{"id":"m","title":"Bala Uji","number":"BMS-TEST"}]}
calls=[]
def route(r):
 req=r.request
 if req.method=="OPTIONS":
  return r.fulfill(status=200,headers={"access-control-allow-origin":"*","access-control-allow-methods":"POST,GET,OPTIONS","access-control-allow-headers":"*"})
 name=req.url.split("/")[-1]
 if name=="bms_eng_action_v220":
  q=req.post_data_json; a=q["p_action"]; p=q["p_payload"]; calls.append(a)
  if a=="dues_submit":
   data["dues"].append(dict(id="d",member_id="m",title="Bala Uji",number="BMS-TEST",amount=int(p["amount"]),paid_on=p["date"],method=p["method"],reference=p["reference"],note=p["body"],status="Menunggu verifikasi",response=""))
  elif a=="notice_read": data["notices"][0]["read"]=True
  elif a=="rsvp": data["events"][0]["rsvp"]=p["status"]
  elif a=="proposal_submit": data["proposals"].append(dict(id="p",title=p["title"],body=p["body"],status="Menunggu",response="",member_title="Bala Uji",number="BMS-TEST"))
  elif a=="dues_review":
   data["dues"][0]["status"]=p["status"]
   data["receipts"].append(dict(id="mock-id",member_id="m",title="Bala Uji",number="BMS-TEST",amount="25000",date="2026-01-01",method="Tunai",reference="REF-UJI"))
  elif a=="library_draft":data["library"].append(dict(id="doc",title=p["title"],category=p["category"],body=p["body"],status="Draf",has_pdf=False))
  else: return r.fulfill(status=400,headers={"access-control-allow-origin":"*"},json={"message":"Simulasi kegagalan dari server"})
  return r.fulfill(status=200,headers={"access-control-allow-origin":"*"},json="mock-id")
 return r.fulfill(status=200,headers={"access-control-allow-origin":"*"},json=data)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv("BMS_CHROME","/usr/bin/chromium"),headless=True,args=["--no-sandbox"])
 p=b.new_page(viewport={"width":1100,"height":900})
 p.route("https://mock.supabase.co/**",route)
 errors=[];p.on("pageerror",lambda e:errors.append(str(e)));p.on("dialog",lambda d:d.accept())
 p.goto("http://127.0.0.1:5175/tests/engagement-harness.html")
 p.get_by_label("Nominal (Rp)").fill("25000")
 p.get_by_label("Tanggal pembayaran").fill("2026-01-01");p.get_by_label("Nomor bukti / referensi").fill("REF-UJI")
 p.get_by_role("button",name="Kirim konfirmasi",exact=True).click();p.get_by_text("Konfirmasi dikirim. Menunggu verifikasi pengelola.",exact=True).wait_for();p.get_by_role("button",name="Tutup pesan").click()
 p.get_by_role("button",name="notices",exact=True).click();p.get_by_role("button",name="Tandai sudah dibaca").click();p.get_by_text("Informasi ditandai dibaca.",exact=True).wait_for();p.get_by_role("button",name="Tutup pesan").click()
 p.get_by_role("button",name="participation",exact=True).click();p.get_by_role("button",name="Hadir",exact=True).click();p.get_by_text("Konfirmasi kehadiran disimpan.",exact=True).wait_for();p.get_by_role("button",name="Tutup pesan").click()
 p.get_by_role("button",name="proposals",exact=True).click();p.get_by_label("Judul usulan").fill("Usul uji");p.get_by_label("Uraian, tujuan dan manfaat").fill("Manfaat uji");p.get_by_role("button",name="Kirim usulan").click();p.get_by_text("Usulan berhasil dikirim.",exact=True).wait_for()
 p.get_by_role("button",name="Admin uji").click();p.get_by_role("button",name="Simpan hasil verifikasi").click();p.get_by_text("Konfirmasi disetujui dan penerimaan tercatat.",exact=True).wait_for();p.get_by_role("button",name="Tutup pesan").click()
 with p.expect_popup() as pp: p.get_by_role("button",name="Cetak / PDF").click()
 receipt=pp.value;receipt.get_by_text("BMS-IUR-MOCK-ID").wait_for();receipt.close()
 p.get_by_role("button",name="Perpustakaan",exact=True).click();p.get_by_label("Judul dokumen").fill("AD ART Uji");p.get_by_role("button",name="Buat draf").click();p.get_by_text("Draf dibuat. Tambahkan PDF jika diperlukan, lalu terbitkan.",exact=True).wait_for();p.get_by_role("button",name="Tutup pesan").click()
 p.get_by_role("button",name="Terbitkan draf tersimpan").click();p.get_by_text("Simulasi kegagalan dari server",exact=True).wait_for();p.get_by_role("button",name="Tutup pesan").click()
 p.set_viewport_size({"width":390,"height":844});p.screenshot(path="/tmp/bms220-admin-mobile.png",full_page=True);assert p.evaluate("document.documentElement.scrollWidth <= window.innerWidth+2")
 p.get_by_role("button",name="Akun Bala uji").click();p.get_by_role("button",name="dues",exact=True).click();p.get_by_text("Penerimaan tercatat",exact=True).wait_for();p.screenshot(path="/tmp/bms220-member-mobile.png",full_page=True);assert p.evaluate("document.documentElement.scrollWidth <= window.innerWidth+2")
 assert not errors,errors
 assert calls==["dues_submit","notice_read","rsvp","proposal_submit","dues_review","library_draft","library_publish"],calls
 b.close()
 print("PASS browser mock: dues submission and approval, receipt print, notice read, RSVP, proposal, library draft, error feedback, mobile.")
