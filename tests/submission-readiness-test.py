"""Production mock: no real secrets, data or backend. Build with mock site key."""
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
import base64,json,os,threading,time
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
server_ready=False
posts=[]
def backend(route):
    u=route.request.url
    if "public_profile" in u: body=profile
    elif "public_feed" in u or "/records?" in u: body=[]
    elif "/app_users?" in u: body={"role":"admin"}
    elif "/organization?" in u:body={"data":profile}
    elif "/auth/v1/user" in u:body=session["user"]
    else:body={}
    route.fulfill(status=200,content_type="application/json",body=json.dumps(body))
def submit(route):
    req=route.request
    if req.method=="GET":
        body={"ready":server_ready}
        if req.headers.get("authorization"):
            assert req.headers["authorization"]=="Bearer "+jwt
            body["checks"]=[{"name":"SUPABASE_SERVER_KEY","ok":server_ready,"detail":"Terdeteksi." if server_ready else "Belum tersedia; tambahkan sebagai Secret."}]
        route.fulfill(status=200,content_type="application/json",body=json.dumps(body))
    else:
        assert server_ready
        data=req.post_data_json
        assert data["token"]=="mock-captcha"
        assert data["data"]["consent"]=="Ya"
        posts.append(data)
        result={"ok":True}
        if data["kind"]=="aspiration":result["receipt"]={"number":"BMS-LAY-UJI","code":"00000000-0000-4000-8000-000000000099"}
        route.fulfill(status=200,content_type="application/json",body=json.dumps(result))
def context(b,admin=False):
    c=b.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True,service_workers="block")
    if admin:c.add_init_script("localStorage.setItem('sb-mock-si-bms-auth-token', "+json.dumps(json.dumps(session))+")")
    c.add_init_script("window.turnstile={render:(el,o)=>{setTimeout(()=>o.callback('mock-captcha'),10);return 'mock-id'},remove:()=>{}}")
    c.route("https://mock-si-bms.supabase.co/**",backend)
    c.route("**/api/submit",submit)
    return c
try:
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.environ.get("BMS_CHROME"),headless=True,args=["--no-sandbox"])
        a=context(b,True).new_page();a.set_default_timeout(12000)
        a.goto(url+"#admin/settings")
        a.get_by_role("heading",name="Kesiapan server pengajuan").wait_for()
        a.get_by_text("Belum tersedia; tambahkan sebagai Secret.",exact=False).wait_for()
        assert a.evaluate("document.documentElement.scrollWidth<=window.innerWidth")
        page=context(b).new_page();page.set_default_timeout(12000)
        page.goto(url+"#register")
        page.get_by_text("Layanan pengajuan belum siap.",exact=False).wait_for()
        assert page.get_by_label("Nama lengkap").count()==0
        assert not posts
        server_ready=True
        a.get_by_role("button",name="Periksa kesiapan server").click()
        a.get_by_text("Konfigurasi terdeteksi. Belum membuktikan pengiriman berhasil.",exact=True).wait_for()
        page.get_by_role("button",name="Periksa kembali").click()
        page.get_by_label("Nama lengkap").fill("Calon Anggota Uji")
        page.get_by_label("Kontak").fill("000000000")
        page.get_by_label("Domisili").fill("Domisili Uji")
        page.get_by_role("checkbox").check()
        page.get_by_role("button",name="Kirim pengajuan").click()
        page.get_by_text("Pengajuan diterima dan menunggu tindak lanjut pengurus.",exact=True).wait_for()
        assert posts[-1]["kind"]=="member"
        page.goto(url+"#aspiration/pengaduan")
        page.get_by_label("Judul pengajuan").fill("Pengaduan Uji")
        page.get_by_label("Uraian pengajuan").fill("Simulasi")
        page.get_by_role("checkbox").check()
        page.get_by_role("button",name="Kirim pengajuan").click()
        page.get_by_label("Nomor pengajuan").wait_for()
        assert posts[-1]["kind"]=="aspiration"
        assert len(posts)==2
        b.close()
        print("PASS mobile: admin diagnostics and refresh, public gating before PII input, mock member and complaint success.")
finally:server.shutdown()
