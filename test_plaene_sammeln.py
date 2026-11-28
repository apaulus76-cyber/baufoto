import asyncio, functools, json, base64
from tlib import *
async def until(pg,expr,sec=30):
    for _ in range(sec*4):
        if await pg.evaluate(expr): return True
        await pg.wait_for_timeout(250)
    return False
def revs(): return sorted(k[3] for k in FILES if k[1]=="Plaene" and "_pins_r" in k[3])
async def main():
    serve(functools.partial(Quiet,directory=APP),8000); serve(Flow,8001)
    ok=True
    async with async_playwright() as p:
        b,ctx,pg,errs=await launch(p,900,1000)
        await pg.goto("http://localhost:8000/index.html"); await pg.wait_for_selector("#chips .chip")
        await pg.click("#settingsBtn"); await pg.fill("#cfgUrl","http://127.0.0.1:8001/flow"); await pg.fill("#cfgListUrl","http://127.0.0.1:8001/list"); await pg.fill("#cfgKey",KEY); await pg.click("#cfgSave"); await pg.wait_for_timeout(600); await pg.click("#cfgClose")
        await pg.click("#projBtn"); await pg.click('#projList button[data-p="Testprojekt"]')
        await pg.evaluate("localStorage.setItem('bf_pindelay','4000')")
        await ctx.set_offline(True); await pg.evaluate("window.dispatchEvent(new Event('offline'))")
        await pg.click("#plansBtn"); await pg.set_input_files("#plFile",IMG1)
        await until(pg,"document.querySelectorAll('#plList .nitem').length===1",15)
        ok&=check("Plan offline angelegt, wartet",await pg.evaluate("plPending().length===1")); 
        await pg.click("#plList .nitem"); await pg.wait_for_selector("#planView:not([hidden])"); await pg.wait_for_timeout(300)
        r=await pg.evaluate("(function(){var r=document.getElementById('pvStage').getBoundingClientRect();return [r.left,r.top,r.width,r.height]})()")
        await pg.click("#pvAdd"); await pg.mouse.click(r[0]+r[2]*0.5,r[1]+r[3]*0.5); await pg.wait_for_selector("#pinModal:not([hidden])")
        for f in (IMG1,IMG2,IMG1): await pg.set_input_files("#pnLib",f); await pg.wait_for_timeout(150)
        ok&=check("3 Fotos am Pin offline",await until(pg,"document.querySelectorAll('#pnPhotos .ph').length===3",20))
        ok&=check("Offline wurde nichts hochgeladen",not any(k[1]=="Plaene" for k in FILES))
        await pg.click("#pnClose")
        await ctx.set_offline(False); await pg.evaluate("window.dispatchEvent(new Event('online'))")
        ok&=check("Nach Verbindung: Planbild im Team",await until(pg,"S.plans[0].up.img",30))
        ok&=check("Alles hochgeladen",await until(pg,"plPending().length===0&&unsynced().n===0",40),await pg.evaluate("unsynced().n"))
        await pg.wait_for_timeout(1500)
        ok&=check("Änderungen wurden gesammelt: höchstens 2 Pins-Dateien",1<=len(revs())<=2,revs())
        last=json.loads(base64.b64decode(FILES[[k for k in FILES if k[3]==revs()[-1]][0]]))
        ok&=check("Letzte Datei enthält Pin mit 3 Fotos",len(last["pins"])==1 and len(last["pins"][0]["photos"])==3,last)
        ok&=check("Keine JS-Fehler",not errs,errs)
        await b.close()
    print("GESAMT:","OK" if ok else "FEHLER")
asyncio.run(main())
