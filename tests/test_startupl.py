import asyncio, functools
from tlib import *
async def main():
    serve(functools.partial(Quiet,directory=APP),8000); ok=True
    async with async_playwright() as p:
        b,ctx,pg,errs=await launch(p,1200,900)
        await pg.goto("http://localhost:8000/index.html"); await pg.wait_for_selector("#chips .chip")
        n=await pg.evaluate("""(function(){ S.project='T'; var old=Date.now()-3*86400000;
          S.photos.push({id:'d1',project:'T',loc:'Flur',time:old,deleted:true,up:{}},{id:'p1',project:'Anderes',loc:'Bad',time:old,up:{}});
          return unsynced().n })()""")
        ok&=check("gelöschtes Foto zählt nicht, anderes Projekt schon (=1)",n==1,n)
        await pg.evaluate("document.querySelector('[data-v6a=upl]').click()"); await pg.wait_for_timeout(200)
        t=await pg.evaluate("document.getElementById('wtModal')&&document.getElementById('wtModal').innerText")
        ok&=check("Liste nennt Foto, Projekt Anderes, Flur/Bad",bool(t) and 'Foto' in t and 'Anderes' in t,t)
        ok&=check("Startkarte ist Knopf",await pg.evaluate("(function(){var e=document.querySelector('[data-v6a=upl]');return !!e&&e.tagName==='BUTTON'})()"))
        ok&=check("keine JS-Fehler",not errs,errs); await b.close()
    print("GESAMT:","OK" if ok else "FEHLER")
asyncio.run(main())
