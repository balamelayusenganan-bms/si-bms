"""Run with mock production build, no real backend or credentials. See README."""
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
import base64, json, os, threading, time

dist = Path(__file__).resolve().parents[1] / "dist"
class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(dist), **kwargs)
    def log_message(self, *args):
        pass

server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{server.server_port}/"
uid = "00000000-0000-4000-8000-000000000011"
def token_part(obj):
    return base64.urlsafe_b64encode(json.dumps(obj).encode()).decode().rstrip("=")
jwt = token_part({"alg": "HS256", "typ": "JWT"}) + "." + token_part({"sub": uid, "exp": int(time.time()) + 3600, "role": "authenticated", "aud": "authenticated"}) + ".mock"
session = {"access_token": jwt, "refresh_token": "mock", "expires_at": int(time.time()) + 3600, "expires_in": 3600, "token_type": "bearer", "user": {"id": uid, "email": "admin@example.test", "aud": "authenticated", "role": "authenticated", "app_metadata": {}, "user_metadata": {}}}
profile = {"tagline": "Slogan lama", "privacy": "", "registrationOpen": "Tidak", "aspirationOpen": "Tidak", "primary": "#111111", "gold": "#d4af37", "signatory": "Penandatangan uji"}
requests = []
failure = None
def mock(route):
    global profile
    req = route.request
    def reply(data, status=200):
        route.fulfill(status=status, content_type="application/json", body=json.dumps(data))
    if "public_profile" in req.url:
        reply({k: v for k, v in profile.items() if k != "signatory"})
    elif "public_feed" in req.url or "/records?" in req.url:
        reply([])
    elif "/app_users?" in req.url:
        reply({"role": "admin"})
    elif "/organization?" in req.url and req.method == "GET":
        reply({"data": profile})
    elif "/organization?" in req.url and req.method == "PATCH":
        requests.append(req.post_data_json)
        assert "select=data" in req.url
        if failure == "zero":
            reply([])
        elif failure == "server":
            reply({"code": "42501", "message": "Akses uji ditolak", "details": None, "hint": None}, 403)
        else:
            profile = req.post_data_json["data"]
            # maybeSingle uses object representation for PATCH.
            reply({"data": profile})
    elif "/auth/v1/user" in req.url:
        reply(session["user"])
    else:
        reply({}, 404)

try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get("BMS_CHROME"), headless=True, args=["--no-sandbox"])
        context = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, service_workers="block")
        context.add_init_script("localStorage.setItem('sb-mock-si-bms-auth-token', " + json.dumps(json.dumps(session)) + ")")
        context.route("https://mock-si-bms.supabase.co/**", mock)
        page = context.new_page()
        page.set_default_timeout(10000)
        page.goto(url + "#admin/settings")
        page.get_by_role("heading", name="Profil website", exact=True).wait_for()
        save = page.get_by_role("button", name="Simpan profil", exact=True)
        reg = page.get_by_label("Buka formulir pendaftaran", exact=True)
        asp = page.get_by_label("Buka formulir pengaduan & layanan", exact=True)
        privacy = page.get_by_label("Kebijakan privasi dan pengelolaan data", exact=True)
        dialog = page.locator("dialog[open]")
        reg.select_option("Ya")
        asp.select_option("Ya")
        save.click()
        dialog.get_by_role("heading", name="Profil belum tersimpan").wait_for()
        assert len(requests) == 0
        dialog.get_by_role("button", name="Isi kebijakan privasi").click()
        page.wait_for_function("document.activeElement.tagName==='TEXTAREA' && document.activeElement.getAttribute('aria-label')==='Kebijakan privasi dan pengelolaan data'")
        assert reg.input_value() == asp.input_value() == "Ya"
        privacy.fill("Kebijakan privasi simulasi untuk tes, bukan produksi.")
        failure = "zero"
        save.click()
        dialog.get_by_text("Profil tidak tersimpan.", exact=False).wait_for()
        dialog.get_by_role("button", name="OK").click()
        assert profile["registrationOpen"] == "Tidak"
        failure = "server"
        save.click()
        dialog.get_by_text("Akses uji ditolak", exact=False).wait_for()
        dialog.get_by_role("button", name="OK").click()
        failure = None
        save.click()
        dialog.get_by_role("heading", name="Profil berhasil diperbarui").wait_for()
        assert "Pendaftaran anggota: Dibuka. Pengaduan & layanan masyarakat: Dibuka." in dialog.inner_text()
        assert "Site key Turnstile belum tersedia" in dialog.inner_text()
        assert profile["registrationOpen"] == profile["aspirationOpen"] == "Ya"
        assert profile["tagline"] == "Slogan lama" and profile["signatory"] == "Penandatangan uji"
        page.screenshot(path="/tmp/bms-profile-saved.png")
        dialog.get_by_role("button", name="OK").click()
        page.reload()
        reg.wait_for()
        assert reg.input_value() == asp.input_value() == "Ya"
        page.goto(url + "#guide")
        page.get_by_text("Formulir layanan online belum tersedia.", exact=False).wait_for()
        page.goto(url + "#register")
        page.get_by_text("Formulir online belum tersedia", exact=True).wait_for()
        assert page.get_by_role("button", name="Kirim pengajuan").count() == 0
        page.goto(url + "#admin/settings")
        reg.wait_for()
        # Closing either form remains independent; closing both allows an empty policy.
        reg.select_option("Tidak")
        save.click()
        dialog.get_by_role("heading", name="Profil berhasil diperbarui").wait_for()
        dialog.get_by_role("button", name="OK").click()
        assert profile["registrationOpen"] == "Tidak" and profile["aspirationOpen"] == "Ya"
        asp.select_option("Tidak")
        privacy.fill("")
        save.click()
        dialog.get_by_role("heading", name="Profil berhasil diperbarui").wait_for()
        assert profile["registrationOpen"] == profile["aspirationOpen"] == "Tidak"
        assert page.evaluate("document.documentElement.scrollWidth<=window.innerWidth")
        browser.close()
        print("PASS profile save: privacy guard, focus, zero-row/RLS and server errors, retry, confirmed persistence after refresh, independent flags, close with empty privacy, mobile.")
finally:
    server.shutdown()
