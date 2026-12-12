import asyncio, functools
from tlib import *
async def main():
    serve(functools.partial(Quiet,directory=APP),8000); ok=True
    async with async_playwright() as p:
        b,ctx,pg,errs=await launch(p,390,844)
        await pg.goto("http://localhost:8000/index.html"); await pg.wait_for_selector("body"); await pg.wait_for_timeout(1500)
        await pg.evaluate("document.documentElement.setAttribute('data-design','d'); S.projects=['P'];S.plist=['P'];S.project='P'; pjSet('P','dc',{id:'d1',n:'Angebot',k:'Angebot'}); try{v6Go('start')}catch(e){}; 0")
        await pg.wait_for_timeout(1500)
        ok&=check("Startseite: Knopf Dokumente",await pg.evaluate("!!document.getElementById('dkStartBtn')"))
        vis=await pg.evaluate("var r=document.getElementById('dkStartBtn').getBoundingClientRect(); [r.width>40,r.height>20]")
        print(await pg.evaluate("[document.getElementById('startView').hidden, JSON.stringify(document.querySelector('[data-v6a=task]').getBoundingClientRect()), document.body.getAttribute('data-v6'), getComputedStyle(document.getElementById('dkStartBtn')).display]"))
        ok&=check("Knopf sichtbar",vis==[True,True],vis)
        ok&=check("Kopfzeile: Pille Dokumente",await pg.evaluate("!!document.getElementById('dkPill')"))
        await pg.evaluate("document.getElementById('dkPill').click(); 0"); await pg.wait_for_timeout(500)
        ok&=check("Pille öffnet Dokumente",not await pg.evaluate("$('doks').hidden"))
        await pg.evaluate("$('doks').hidden=true; 0")
        await pg.evaluate("document.getElementById('dkStartBtn').click(); 0"); await pg.wait_for_timeout(600)
        ok&=check("Dokumente öffnen sich",not await pg.evaluate("$('doks').hidden"))
        ok&=check("Dokument sichtbar",await pg.evaluate("document.querySelectorAll('#dkGrid .dkt').length")==1)
        await pg.evaluate("localStorage.setItem('bf_dkstartoff','true'); v6Start(); 0"); await pg.wait_for_timeout(500)
        ok&=check("Schalter aus: Knopf weg",not await pg.evaluate("!!document.getElementById('dkStartBtn')"))
        ok&=check("Keine JS-Fehler",not errs,errs)
        await b.close()
    print("GESAMT:","OK" if ok else "FEHLER"); raise SystemExit(0 if ok else 1)
asyncio.run(main())
