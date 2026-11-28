import asyncio, functools
from tlib import *
async def ids(pg): return await pg.eval_on_selector_all("#list .ph:not(.ghost)","els=>els.map(e=>e.dataset.id)")
async def main():
    serve(functools.partial(Quiet,directory=APP),8000); serve(Flow,8001)
    ok=True
    async with async_playwright() as p:
        b,ctx,pg,errs=await launch(p)
        await pg.goto("http://localhost:8000/index.html"); await pg.wait_for_selector("#chips .chip")
        await pg.click("#settingsBtn"); await pg.fill("#cfgUrl","http://127.0.0.1:8001/flow"); await pg.fill("#cfgListUrl","http://127.0.0.1:8001/list"); await pg.fill("#cfgKey",KEY); await pg.click("#cfgSave"); await pg.wait_for_timeout(600); await pg.click("#cfgClose")
        await pg.click("#projBtn"); await pg.click('#projList button[data-p="Testprojekt"]')
        for i in range(3):
            await pg.set_input_files("#lib",IMG1); await pg.wait_for_timeout(300)
        await pg.wait_for_timeout(1500)
        a=await ids(pg); ok&=check("3 Fotos",len(a)==3,a)
        # einfacher Klick darf keinen Zieh-Geist hinterlassen
        await pg.locator("#list .ph").first.click(); await pg.wait_for_selector("#modal:not([hidden])"); await pg.click("#mCancel")
        ok&=check("kein Geist nach Klick",await pg.locator(".ghost").count()==0)
        # Ziehen: erstes Foto auf drittes
        bx0=await pg.locator("#list .ph").nth(0).bounding_box(); bx2=await pg.locator("#list .ph").nth(2).bounding_box()
        await pg.mouse.move(bx0["x"]+20,bx0["y"]+20); await pg.mouse.down(); await pg.mouse.move(bx0["x"]+40,bx0["y"]+40,steps=4)
        await pg.mouse.move(bx2["x"]+30,bx2["y"]+30,steps=8); await pg.mouse.up(); await pg.wait_for_timeout(600)
        c=await ids(pg)
        ok&=check("Reihenfolge durch Ziehen geaendert",c!=a and sorted(c)==sorted(a) and c[2]==a[0],(a,c))
        ok&=check("Geist entfernt",await pg.locator(".ghost").count()==0)
        await pg.reload(); await pg.wait_for_timeout(1000)
        ok&=check("Reihenfolge bleibt nach Neustart",await ids(pg)==c)
        ok&=check("keine JS-Fehler",not errs,errs)
        await b.close()
    print("GESAMT:","OK" if ok else "FEHLER")
asyncio.run(main())
