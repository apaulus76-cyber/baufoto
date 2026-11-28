import asyncio, functools
from tlib import *
import sys
async def setup(pg):
    await pg.goto("http://localhost:8000/index.html"); await pg.wait_for_selector("#chips .chip")
    await pg.click("#settingsBtn"); await pg.fill("#cfgUrl","http://127.0.0.1:8001/flow"); await pg.fill("#cfgListUrl","http://127.0.0.1:8001/list"); await pg.fill("#cfgKey",KEY); await pg.click("#cfgSave"); await pg.wait_for_timeout(500); await pg.click("#cfgClose")
    await pg.click("#projBtn"); await pg.click('#projList button[data-p="Testprojekt"]')
async def main():
    serve(functools.partial(Quiet,directory=APP),8000); serve(Flow,8001)
    ok=True
    async with async_playwright() as p:
        b,ctx,pg,errs=await launch(p)
        await setup(pg)
        await pg.set_input_files("#lib",IMG2); await pg.wait_for_selector(".ph")
        for _ in range(60):
            if any(k[3].endswith(".jpg") for k in FILES): break
            await pg.wait_for_timeout(250)
        ok&=check("Foto im Team",any(k[3].endswith(".jpg") for k in FILES),list(FILES))
        await b.close()
        b,ctx,pg,errs=await launch(p)   # zweites Gerät: leere Datenbank
        await setup(pg)
        await pg.click("#remBtn"); await pg.wait_for_selector("#remGrid .rt",timeout=20000)
        ok&=check("Liste zeigt 1 Foto",await pg.locator("#remGrid .rt").count()==1,await pg.inner_text("#remInfo"))
        await pg.click("#remGrid .rt"); await pg.wait_for_selector("#remView:not([hidden])"); await pg.wait_for_timeout(800)
        ok&=check("Foto wird angezeigt",await pg.evaluate("document.getElementById('remImg').naturalWidth")>100)
        await pg.click("#remViewClose"); await pg.wait_for_timeout(300)
        ok&=check("Vorschau gemerkt",await pg.locator("#remGrid .rt img").count()==1)
        await pg.click("#remClose")
        await ctx.set_offline(True); await pg.evaluate("window.dispatchEvent(new Event('offline'))")
        await pg.click("#remBtn"); await pg.wait_for_timeout(1500)
        ok&=check("offline weiter sichtbar",await pg.locator("#remGrid .rt img").count()==1,await pg.inner_text("#remInfo"))
        ok&=check("keine JS-Fehler",not errs,errs)
        await b.close()
    print("GESAMT:","OK" if ok else "FEHLER")
asyncio.run(main())
