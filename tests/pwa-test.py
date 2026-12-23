"""Run after building with mock production settings per README. No real API calls."""
from playwright.sync_api import sync_playwright
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
import os, threading, json
dist=Path(__file__).resolve().parents[1]/"dist"
class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs): super().__init__(*args,directory=str(dist),**kwargs)
    def log_message(self,*args): pass
    def do_POST(self):
        self.send_response(200); self.send_header("Content-Type","application/json"); self.end_headers(); self.wfile.write(b'{"ok":true}')
server=ThreadingHTTPServer(("127.0.0.1",0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f"http://127.0.0.1:{server.server_port}/"
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get("BMS_CHROME"),headless=True,args=["--no-sandbox"])
        context=browser.new_context(service_workers="allow")
        page=context.new_page()
        # Simulated public API only; no real organization data or credentials.
        context.route("https://mock-si-bms.supabase.co/**",lambda r:r.fulfill(status=200,content_type="application/json",body="[]" if "public_feed" in r.request.url else "{}"))
        page.goto(url+"#guide")
        page.get_by_role("heading",name="Panduan & Layanan Masyarakat").wait_for()
        page.evaluate("navigator.serviceWorker.ready")
        page.wait_for_function("!!navigator.serviceWorker.controller")
        manifest=page.request.get(url+"manifest.webmanifest").json()
        assert manifest["display"]=="standalone" and manifest["scope"]=="/"
        assert {"192x192","512x512"}.issubset({x["sizes"] for x in manifest["icons"]})
        for icon in manifest["icons"]:
            assert page.request.get(url+icon["src"].lstrip("/")).ok
        cache_files=page.evaluate("""async()=>{const names=await caches.keys();return (await Promise.all(names.map(async n=>(await (await caches.open(n)).keys()).map(r=>new URL(r.url).pathname)))).flat()}""")
        assert set(cache_files)=={"/offline.html","/icons/bms-192.png"}, cache_files
        # A POST is not intercepted or queued by the worker.
        assert page.evaluate("fetch('/api/submit',{method:'POST',body:'test'}).then(r=>r.json()).then(d=>d.ok)")
        context.set_offline(True)
        page.reload()
        page.get_by_role("heading",name="Koneksi internet diperlukan").wait_for()
        assert not page.get_by_role("heading",name="Panduan & Layanan Masyarakat").count()
        result=page.evaluate("fetch('/api/submit',{method:'POST',body:'test'}).then(()=>false).catch(()=>true)")
        assert result
        context.set_offline(False)
        page.get_by_role("link",name="Buka kembali SI-BMS").click()
        page.get_by_role("heading",name="Bala Melayu Senganan.").wait_for()
        browser.close()
        print("PASS PWA: manifest and icons, worker activation, network-first navigation, static-only cache, no offline API queue, reconnect.")
finally:
    server.shutdown()
