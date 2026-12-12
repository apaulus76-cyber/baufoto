import asyncio, functools, json
from tlib import *
async def main():
    serve(functools.partial(Quiet,directory=APP),8000)
    ok=True
    async with async_playwright() as p:
        b,ctx,pg,errs=await launch(p,1200,900)
        await pg.goto("http://localhost:8000/index.html"); await pg.wait_for_selector("#chips .chip")
        await pg.evaluate("S.project='Testprojekt'")
        await pg.click("#floorBtn"); await pg.click("#flNew"); await pg.wait_for_timeout(300)
        await pg.evaluate("""(function(){var a=fvAddNode({x:0,y:0}),b=fvAddNode({x:6000,y:0}),c=fvAddNode({x:6000,y:4000}),d=fvAddNode({x:0,y:4000});
          var ws=[[a,b],[b,c],[c,d],[d,a]].map(function(e){var w=fvAddWall(e[0].id,e[1].id);w.t=240;return w});
          var f=fv.f;f.objs.push({id:f.oid++,type:'window',wall:ws[0].id,pos:500,w:5000,h:1400,sill:900,d:0,lock:false});
          fvTouch();fvFit();fvSelect(null,null,f.objs[0].id);fvDraw()})()""")
        await pg.wait_for_timeout(500)
        await pg.click("#fnN") if False else None
        await pg.fill("#fnN","5"); await pg.click("[data-a=fnSplit]"); await pg.wait_for_timeout(200)
        # 1. echter Ausloeser: Wert tippen (ohne change-Ereignis), dann Panel neu aufbauen -> natives change beim Entfernen des Feldes
        await pg.fill("#fnW0","1300"); n0=len(errs)
        await pg.evaluate("fvRenderPanel(); 0"); await pg.wait_for_timeout(300)
        ok&=check("Neuaufbau mit fokussiertem, geaendertem Feld: kein JS-Fehler",len(errs)==n0,errs[n0:])
        ok&=check("eingegebener Wert wurde uebernommen (1300)",await pg.evaluate("fv.f.objs[0].seg[0].w===1300"))
        ok&=check("Panel steht wieder (Segment-Felder da)",await pg.evaluate("!!document.getElementById('fnW0')"))
        # 2. verschachtelter Aufruf: wird einmal nachgeholt
        await pg.evaluate("window.HC=0; var _ph=fvPanelHtml; fvPanelHtml=function(){ HC++; if(HC===1) fvRenderPanel(); return _ph.apply(this,arguments) }; fvRenderPanel(); 0")
        hc=await pg.evaluate("HC"); await pg.evaluate("fvPanelHtml=_ph; 0")
        ok&=check("verschachtelter Aufruf wird einmal nachgeholt (2 Aufbauten)",hc==2,hc)
        # 3. Schalter aus: alter Ablauf (verschachtelt wird sofort ausgefuehrt)
        await pg.evaluate("store.set('bf_panelguardoff',true); window.HC=0; var _ph2=fvPanelHtml; fvPanelHtml=function(){ HC++; if(HC===1) fvRenderPanel(); return _ph2.apply(this,arguments) }; fvRenderPanel(); fvPanelHtml=_ph2; store.set('bf_panelguardoff',false); 0")
        ok&=check("Schalter bf_panelguardoff: kein Nachholen (alter Ablauf)",await pg.evaluate("HC")==2)
        ok&=check("keine JS-Fehler",not errs,errs)
        await b.close()
    print("GESAMT:","OK" if ok else "FEHLER")
asyncio.run(main())
