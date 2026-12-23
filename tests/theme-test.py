from playwright.sync_api import sync_playwright
from pathlib import Path
import os,tempfile
url=Path(__file__).resolve().parents[1].joinpath("SI_BMS_Pratinjau.html").as_uri()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get("BMS_CHROME"),headless=True,args=["--no-sandbox"])
 page=b.new_page(viewport={"width":1440,"height":900})
 page.goto(url); page.get_by_role("heading",name="Bala Melayu Senganan.").wait_for()
 # Simulate deployed profile using the former default colors and a preserved slogan.
 page.evaluate("""localStorage.setItem('bms_v1_profile',JSON.stringify({primary:'#164b3c',gold:'#d5b46e',tagline:'Slogan uji tetap'}))""")
 page.reload()
 page.get_by_text("Slogan uji tetap",exact=True).wait_for()
 assert page.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--green').trim().toLowerCase()")=="#111111"
 assert page.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--gold').trim().toLowerCase()")=="#d4af37"
 assert page.locator(".public-header").evaluate("x=>getComputedStyle(x).backgroundColor")=="rgb(17, 17, 17)"
 page.screenshot(path=str(Path(tempfile.gettempdir())/"bms-marwah-home.png"),full_page=False)
 page.get_by_role("button",name="Pengurus",exact=True).click();page.get_by_role("button",name="Masuk sebagai admin demo",exact=True).click()
 page.get_by_role("heading",name="Selamat datang, Admin utama.").wait_for()
 assert page.locator(".side").evaluate("x=>getComputedStyle(x).backgroundColor")=="rgb(17, 17, 17)"
 assert page.locator(".desk-header").evaluate("x=>getComputedStyle(x).backgroundColor")=="rgb(17, 17, 17)"
 assert page.locator(".desk-welcome .primary").evaluate("x=>getComputedStyle(x).backgroundColor")=="rgb(17, 17, 17)"
 page.screenshot(path=str(Path(tempfile.gettempdir())/"bms-marwah-admin.png"),full_page=False)
 page.get_by_role("button",name="Profil website",exact=True).click()
 page.get_by_role("button",name="Gunakan warna BMS",exact=True).wait_for()
 assert page.get_by_label("Warna utama",exact=True).input_value().lower()=="#111111"
 assert page.get_by_label("Warna aksen",exact=True).input_value().lower()=="#d4af37"
 # Preserve custom values until the operator chooses the new preset.
 page.evaluate("""const p=JSON.parse(localStorage.getItem('bms_v1_profile'));p.primary='#333333';p.gold='#dab555';localStorage.setItem('bms_v1_profile',JSON.stringify(p))""")
 page.reload();page.get_by_label("Warna utama",exact=True).wait_for()
 assert page.get_by_label("Warna utama",exact=True).input_value()=="#333333"
 page.get_by_role("button",name="Gunakan warna BMS",exact=True).click()
 page.get_by_label("Kebijakan privasi dan pengelolaan data",exact=True).fill("Kebijakan simulasi, tidak berlaku untuk data nyata.")
 page.get_by_role("button",name="Simpan profil",exact=True).click()
 page.get_by_text("Profil berhasil diperbarui",exact=True).wait_for()
 saved=page.evaluate("JSON.parse(localStorage.getItem('bms_v1_profile'))")
 assert saved["primary"]=="#111111" and saved["gold"]=="#d4af37" and saved["tagline"]=="Slogan uji tetap"
 # Navigation mobile keeps the dark header and readable gold menu.
 mobile=b.new_page(viewport={"width":390,"height":844},is_mobile=True,has_touch=True,device_scale_factor=1)
 mobile.goto(url);mobile.get_by_role("heading",name="Bala Melayu Senganan.").wait_for()
 mobile.get_by_role("button",name="Menu navigasi").click()
 assert mobile.locator(".public-header nav.open").evaluate("x=>getComputedStyle(x).backgroundColor")=="rgb(17, 17, 17)"
 assert mobile.evaluate("document.documentElement.scrollWidth<=window.innerWidth")
 mobile.screenshot(path=str(Path(tempfile.gettempdir())/"bms-marwah-mobile.png"),full_page=False)
 b.close()
 print("PASS theme: legacy profile, dark header/sidebar/primary, custom preservation, preset, data retained, mobile.")
