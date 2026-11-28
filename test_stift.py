import asyncio, functools
from tlib import *
EV='''(a)=>{const c=document.getElementById('ntCv');const r=c.getBoundingClientRect();
 const fire=(t,id,type,fx,fy)=>c.dispatchEvent(new PointerEvent(t,{pointerId:id,pointerType:type,isPrimary:true,clientX:r.left+r.width*fx,clientY:r.top+r.height*fy,pressure:type==='pen'?0.6:0.5,buttons:t==='pointerup'?0:1,bubbles:true,cancelable:true}));
 for(const s of a){fire(s[0],s[1],s[2],s[3],s[4])}}'''
async def main():
    serve(functools.partial(Quiet,directory=APP),8000); serve(Flow,8001)
    ok=True
    async with async_playwright() as p:
        b,ctx,pg,errs=await launch(p,820,1100)
        await pg.goto("http://localhost:8000/index.html"); await pg.wait_for_selector("#chips .chip")
        await pg.click("#settingsBtn"); await pg.fill("#cfgUrl","http://127.0.0.1:8001/flow"); await pg.fill("#cfgListUrl","http://127.0.0.1:8001/list"); await pg.fill("#cfgKey",KEY); await pg.click("#cfgSave"); await pg.wait_for_timeout(600); await pg.click("#cfgClose")
        await pg.click("#projBtn"); await pg.click('#projList button[data-p="Testprojekt"]')
        await pg.click("#notesBtn"); await pg.click("#noteNew"); await pg.click('#tplModal button[data-t=""]'); await pg.wait_for_selector("#noteEd:not([hidden])")
        # Strich mit Stift; mitten drin legt sich der Handballen (touch) auf und hebt wieder ab
        seq=[["pointerdown",5,"pen",.2,.2]]
        for i in range(1,6): seq.append(["pointermove",5,"pen",.2+i*.04,.2])
        seq.append(["pointerdown",9,"touch",.7,.7]); seq.append(["pointermove",9,"touch",.7,.6])
        for i in range(6,11): seq.append(["pointermove",5,"pen",.2+i*.04,.2])
        seq.append(["pointerup",9,"touch",.7,.6])
        for i in range(11,13): seq.append(["pointermove",5,"pen",.2+i*.04,.2])
        seq.append(["pointerup",5,"pen",.7,.2])
        await pg.evaluate(EV,seq)
        n=await pg.evaluate("nt.n.pages[0].strokes.length"); pts=await pg.evaluate("nt.n.pages[0].strokes.map(s=>s.pts.length)")
        ok&=check("genau ein Strich trotz Handballen",n==1,pts)
        ok&=check("alle Stiftpunkte vorhanden (13)",pts and pts[0]>=13,pts)
        # Handballen unmittelbar nach dem Abheben: ignoriert
        await pg.evaluate(EV,[["pointerdown",11,"touch",.5,.5],["pointermove",11,"touch",.5,.4],["pointerup",11,"touch",.5,.4]])
        ok&=check("Handballen malt nicht",await pg.evaluate("nt.n.pages[0].strokes.length")==1)
        # zweiter Strich direkt danach funktioniert
        await pg.evaluate(EV,[["pointerdown",6,"pen",.2,.4],["pointermove",6,"pen",.4,.4],["pointermove",6,"pen",.6,.4],["pointerup",6,"pen",.6,.4]])
        ok&=check("zweiter Strich",await pg.evaluate("nt.n.pages[0].strokes.length")==2)
        # haengender Strich (pointerup ging verloren) blockiert nicht
        await pg.evaluate(EV,[["pointerdown",7,"pen",.2,.6],["pointermove",7,"pen",.3,.6],["pointerdown",8,"pen",.2,.8],["pointermove",8,"pen",.4,.8],["pointerup",8,"pen",.4,.8]])
        ok&=check("neuer Stiftkontakt beendet haengenden Strich",await pg.evaluate("nt.n.pages[0].strokes.length")==4,await pg.evaluate("nt.n.pages[0].strokes.length"))
        # Kopieren: Anweisung / Bild
        await ctx.grant_permissions(["clipboard-read","clipboard-write"])
        await pg.click("#ntCop summary"); await pg.click("#ntCopyPrompt"); await pg.wait_for_timeout(300)
        t=await pg.evaluate("navigator.clipboard.readText()")
        ok&=check("Anweisung kopiert","NUR gültiges JSON" in t and "Bild angehängt" in t,t[:80])
        await pg.click("#ntCopy"); await pg.wait_for_timeout(800)
        ty=await pg.evaluate("navigator.clipboard.read().then(i=>i[0].types)")
        ok&=check("Seite als PNG in der Zwischenablage","image/png" in ty,ty)
        ok&=check("keine JS-Fehler",not errs,errs)
        await b.close()
    print("GESAMT:","OK" if ok else "FEHLER")
asyncio.run(main())
