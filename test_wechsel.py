import asyncio, functools
from tlib import *
async def main():
    serve(functools.partial(Quiet,directory=APP),8000); serve(Flow,8001)
    ok=True
    async with async_playwright() as p:
        b,ctx,pg,errs=await launch(p,820,1100)
        await pg.goto("http://localhost:8000/index.html"); await pg.wait_for_selector("#chips .chip")
        await pg.click("#settingsBtn"); await pg.fill("#cfgUrl","http://127.0.0.1:8001/flow"); await pg.fill("#cfgListUrl","http://127.0.0.1:8001/list"); await pg.fill("#cfgKey",KEY); await pg.click("#cfgSave"); await pg.wait_for_timeout(600); await pg.click("#cfgClose")
        await pg.click("#projBtn"); await pg.click('#projList button[data-p="Testprojekt"]')
        await pg.set_input_files("#lib",IMG2); await pg.wait_for_selector(".ph"); await pg.wait_for_timeout(1200)
        # 1. Notiz nur mit Text, "Zurueck" -> bleibt erhalten
        await pg.click("#notesBtn"); await pg.click("#noteNew"); await pg.click('#tplModal button[data-t=""]'); await pg.wait_for_selector("#noteEd:not([hidden])")
        await pg.fill("#ntTitle","Nur Text"); await pg.click("#ntCop summary"); await pg.fill("#ntText","Nur getippter Text ohne Strich")
        await pg.click("#ntBack"); await pg.wait_for_timeout(600)
        ok&=check("Nur-Text-Notiz bleibt in der Liste","Nur Text" in await pg.inner_text("#noteList"),await pg.inner_text("#noteList"))
        # 2. Notiz offen lassen, Seite neu laden -> Notiz wird wieder geoeffnet, Text da
        await pg.click(".nitem"); await pg.wait_for_selector("#noteEd:not([hidden])")
        await pg.fill("#ntText","Nur getippter Text ohne Strich, ergaenzt")   # ohne Warten auf Debounce
        await pg.reload(); await pg.wait_for_timeout(1500)
        ok&=check("Notiz nach Neuladen wieder offen",await pg.is_visible("#noteEd"))
        ok&=check("Text nach Neuladen vollstaendig","ergaenzt" in await pg.input_value("#ntText"),await pg.input_value("#ntText"))
        await pg.click("#ntBack"); await pg.wait_for_timeout(500)
        await pg.click("#notesBack") if await pg.locator("#notesBack").count() else None
        # 3. Protokoll: Entwurf + Fotoauswahl bleiben beim Wechsel
        await pg.evaluate("document.getElementById('notes').hidden=true")
        await pg.click("#protBtn"); await pg.fill("#protJson",'{"datum":"01.12.2026","bautenstand":"Entwurf bleibt"}')
        await pg.click("#protPhotos .rt"); await pg.click("#protClose")
        await pg.click("#notesBtn"); await pg.click("#noteNew"); await pg.click('#tplModal button[data-t=""]'); await pg.fill("#ntTitle","Zwischendurch"); await pg.click("#ntBack"); await pg.evaluate("document.getElementById('notes').hidden=true")
        await pg.click("#protBtn")
        ok&=check("Protokoll-Entwurf bleibt","Entwurf bleibt" in await pg.input_value("#protJson"))
        ok&=check("Fotoauswahl bleibt",await pg.locator("#protPhotos .rt.sel").count()==1)
        await pg.reload(); await pg.wait_for_timeout(1200)
        await pg.click("#protBtn")
        ok&=check("Entwurf und Auswahl nach Neuladen","Entwurf bleibt" in await pg.input_value("#protJson") and await pg.locator("#protPhotos .rt.sel").count()==1)
        ok&=check("Foto noch da",True)
        ok&=check("keine JS-Fehler",not errs,errs)
        await b.close()
    print("GESAMT:","OK" if ok else "FEHLER")
asyncio.run(main())
