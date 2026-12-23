"""Mock browser test: automatic polling remains within admin/reviewer workspace."""
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
import base64,json,os,threading,time
from urllib.parse import urlparse,parse_qs
dist=Path(__file__).resolve().parents[1]/"dist"
class Handler(SimpleHTTPRequestHandler):
 def __init__(self,*a,**kw):super().__init__(*a,directory=str(dist),**kw)
 def log_message(self,*a):pass
server=ThreadingHTTPServer(("127.0.0.1",0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f"http://127.0.0.1:{server.server_port}/"
uid="00000000-0000-4000-8000-000000000011"
def b64(x):return base64.urlsafe_b64encode(json.dumps(x).encode()).decode().rstrip("=")
jwt=b64({"alg":"HS256","typ":"JWT"})+"."+b64({"sub":uid,"exp":int(time.time())+3600,"role":"authenticated","aud":"authenticated"})+".mock"
session={"access_token":jwt,"refresh_token":"mock","expires_at":int(time.time())+3600,"expires_in":3600,"token_type":"bearer","user":{"id":uid,"email":"admin@example.test","aud":"authenticated","role":"authenticated","app_metadata":{},"user_metadata":{}}}
profile={"tagline":"Slogan uji","privacy":"Kebijakan data simulasi.","registrationOpen":"Ya","aspirationOpen":"Ya","primary":"#111111","gold":"#d4af37"}
def row(kind,title,n,status,data):
 return {"id":f"00000000-0000-4000-8000-{n:012d}","kind":kind,"title":title,"status":status,"data":data,"created_at":f"2026-12-23T10:00:{n:02d}+00:00","updated_at":f"2026-12-23T10:00:{n:02d}+00:00"}
rows=[row("program","Program lama",1,"Rencana",{"year":"2026","target":"Uji"})]
polls=[]
fail=False
def backend(route):
 global fail
 req=route.request;u=req.url
 if "public_profile" in u:body=profile
 elif "public_feed" in u:body=[]
 elif "/app_users?" in u:body={"role":"admin"}
 elif "/organization?" in u:body={"data":profile}
 elif "/auth/v1/user" in u:body=session["user"]
 elif "/service_cases?" in u:body=[{"record_id":r["id"],"number":"BMS-LAY-UJI","assignee_id":None,"created_at":r["created_at"],"updated_at":r["updated_at"]} for r in rows if r["kind"]=="aspiration"]
 elif "service_assignees_v130" in u:body=[]
 elif "/records?" in u:
  query=parse_qs(urlparse(u).query)
  if "kind" in query:
   assert req.headers["authorization"]=="Bearer "+jwt
   assert "member" in query["kind"][0] and "aspiration" in query["kind"][0]
   polls.append(time.monotonic())
   if fail:route.fulfill(status=500,content_type="application/json",body='{"message":"Koneksi simulasi gagal"}');return
   body=[r for r in reversed(rows) if r["kind"] in ("member","aspiration")]
  else:body=list(reversed(rows))
 else:body={}
 route.fulfill(status=200,content_type="application/json",body=json.dumps(body))
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ.get("BMS_CHROME"),headless=True,args=["--no-sandbox"])
  c=b.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True,service_workers="block")
  c.add_init_script("localStorage.setItem('sb-mock-si-bms-auth-token', "+json.dumps(json.dumps(session))+")")
  c.route("https://mock-si-bms.supabase.co/**",backend)
  c.route("**/api/submit",lambda r:r.fulfill(status=200,content_type="application/json",body='{"ready":true}'))
  p=c.new_page();p.set_default_timeout(18000)
  p.goto(url+"#admin/dashboard")
  p.get_by_text("Pengajuan diperbarui otomatis setiap 10 detik.",exact=True).wait_for()
  p.get_by_text("Program lama",exact=True).wait_for()
  p.evaluate("window.bmsNoReload=42")
  p.evaluate("location.hash='admin/member'")
  p.get_by_role("heading",name="Keanggotaan",exact=True).wait_for()
  rows.append(row("member","Anggota baru",2,"Menunggu verifikasi",{"contact":"000","domicile":"Uji"}))
  p.get_by_text("Anggota baru",exact=True).wait_for(timeout=16000)
  assert p.evaluate("window.bmsNoReload")==42
  p.get_by_title("Edit",exact=True).first.click()
  p.get_by_label("Nama / judul",exact=True).fill("Perubahan belum disimpan")
  rows.append(row("member","Anggota kedua",3,"Menunggu verifikasi",{"contact":"111","domicile":"Uji"}))
  p.wait_for_timeout(1200);p.evaluate("window.dispatchEvent(new Event('focus'))")
  p.get_by_text("Anggota kedua",exact=True).wait_for(timeout=16000)
  assert p.get_by_label("Nama / judul",exact=True).input_value()=="Perubahan belum disimpan"
  p.locator(".modal").get_by_role("button",name="Tutup").click()
  p.evaluate("location.hash='admin/aspiration'")
  rows.append(row("aspiration","[Pengaduan] Pengaduan baru",4,"Diterima",{"description":"Uji"}))
  p.wait_for_timeout(1200);p.evaluate("window.dispatchEvent(new Event('focus'))")
  p.get_by_text("Pengaduan baru",exact=False).first.wait_for(timeout=16000)
  p.get_by_text("BMS-LAY-UJI",exact=True).wait_for()
  p.evaluate("location.hash='admin/dashboard'")
  p.get_by_text("Program lama",exact=True).wait_for()
  p.get_by_text("Pengaduan baru",exact=False).first.wait_for()
  # Simulate losing connectivity while data is present. Then recover without refresh.
  c.set_offline(True)
  p.get_by_text("Pembaruan otomatis tertunda;",exact=False).wait_for()
  p.get_by_text("Anggota baru",exact=True).wait_for()
  c.set_offline(False)
  p.get_by_text("Pengajuan diperbarui otomatis setiap 10 detik.",exact=True).wait_for(timeout=16000)
  p.evaluate("location.hash='home'")
  p.get_by_role("heading",name="Bala Melayu Senganan.",exact=True).wait_for()
  start=len(polls)
  p.wait_for_timeout(11000)
  assert len(polls)==start, "polling should stop in public portal"
  assert p.evaluate("window.bmsNoReload")==42
  b.close()
  print("PASS auto: background incoming member and complaint, case number, existing data preserved, unsaved edit preserved, offline/reconnect, no poll on public portal, no navigation reload.")
finally:server.shutdown()
