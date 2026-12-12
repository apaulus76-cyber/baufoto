import asyncio, functools, sys, base64, io
from tlib import *
async def setup(pg):
    await pg.goto("http://localhost:8000/index.html"); await pg.wait_for_selector("#chips .chip")
    await pg.click("#settingsBtn"); await pg.fill("#cfgUrl","http://127.0.0.1:8001/flow"); await pg.fill("#cfgListUrl","http://127.0.0.1:8001/list"); await pg.fill("#cfgKey",KEY); await pg.click("#cfgSave"); await pg.wait_for_timeout(600)
    await pg.keyboard.press("Escape")
    await pg.click("#projBtn"); await pg.click('#projList button[data-p="Testprojekt"]'); await pg.wait_for_timeout(700)
DOC="""(function(){var c=document.createElement('canvas'); c.width=40; c.height=30; var x=c.getContext('2d'); x.fillStyle='#c33'; x.fillRect(0,0,40,30); return {u:c.toDataURL('image/jpeg',0.8),w:40,h:30}})()"""
from PIL import Image
def mkjpg(path,col):
    Image.new("RGB",(300,420),col).save(path,"JPEG")
async def main():
    serve(functools.partial(Quiet,directory=APP),8000); serve(Flow,8001)
    mkjpg("/tmp/lieferschein_küche.jpg",(200,60,60))
    ok=True
    async with async_playwright() as p:
        b,ctx,pg,errs=await launch(p,1100,900); await setup(pg)
        b2,ctx2,pg2,errs2=await launch(p,390,844); await setup(pg2)
        # Gerät A: Dokumente öffnen und hochladen
        await pg.click("#dokBtn"); await pg.wait_for_selector("#doks:not([hidden])")
        ok&=check("Übersicht offen, Knopf markiert",await pg.evaluate("document.querySelector('#rail [aria-current=page]').id")=="dokBtn")
        await pg.set_input_files("#dkFile","/tmp/lieferschein_küche.jpg"); await pg.wait_for_timeout(2500)
        n=await pg.locator("#dkGrid .dkt[data-dk=dc]").count()
        ok&=check("Hochgeladenes Dokument als Kachel mit Vorschau",n==1 and await pg.locator("#dkGrid .dkt[data-dk=dc] img").count()==1,n)
        ok&=check("Name mit Umlauten übernommen",(await pg.text_content("#dkGrid .dkt[data-dk=dc] .dkn"))=="lieferschein küche")
        await pg.fill("#dkQ","küche"); await pg.wait_for_timeout(300)
        ok&=check("Suche findet es",await pg.locator("#dkGrid .dkt").count()==1)
        await pg.fill("#dkQ","xyz"); await pg.wait_for_timeout(300)
        ok&=check("Suche ohne Treffer",await pg.locator("#dkGrid .dkt").count()==0)
        await pg.fill("#dkQ",""); await pg.click('[data-dkf=plan]'); await pg.wait_for_timeout(200)
        ok&=check("Filter Pläne blendet Dokument aus",await pg.locator("#dkGrid .dkt[data-dk=dc]").count()==0)
        await pg.click('[data-dkf=all]'); await pg.click("#dkGrid .dkt[data-dk=dc]"); await pg.wait_for_selector("#dkView:not([hidden])"); await pg.wait_for_timeout(500)
        ok&=check("Antippen zeigt die Seite",await pg.locator("#dkvBody img.dkpage").count()==1)
        await pg.keyboard.press("Escape"); await pg.wait_for_timeout(200)
        ok&=check("Esc schließt Ansicht, Übersicht bleibt",await pg.evaluate("document.getElementById('dkView').hidden && !document.getElementById('doks').hidden"))
        for i in range(20):
            await pg.wait_for_timeout(1000)
            if any(k[3].startswith("Anhang_d__dc") for k in FILES): break
        ok&=check("Sofort in Teams gesichert",any(k[3].startswith("Anhang_d__dc") for k in FILES))
        # Gerät B (Handy): über „Mehr“ erreichbar, Dokument erscheint
        ok&=check("Handy: Dokumente im Menü Mehr",await pg2.evaluate("V6_MORE.some(function(m){return m[0]==='dokBtn'})"))
        await pg2.evaluate("dkOpen()")
        seen=None
        for i in range(90):
            await pg2.wait_for_timeout(1000)
            seen=await pg2.evaluate("(function(){ var t=document.querySelector('#dkGrid .dkt[data-dk=dc]'); return t?{n:t.querySelector('.dkn').textContent,img:!!t.querySelector('img')}:null })()")
            if seen and seen["img"]: break
        ok&=check("Zweites Gerät: Dokument mit Vorschau in der Übersicht",seen and seen["img"] and seen["n"]=="lieferschein küche",seen)
        ok&=check("Keine Seitenfehler",not errs and not errs2,(errs,errs2))
        await b.close(); await b2.close()
    print("GESAMT:", "OK" if ok else "FEHLER"); sys.exit(0 if ok else 1)
asyncio.run(main())
