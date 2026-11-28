import asyncio, functools, io, base64
from tlib import *
from PIL import Image
async def main():
    serve(functools.partial(Quiet,directory=APP),8000); serve(Flow,8001)
    ok=True
    async with async_playwright() as p:
        b,ctx,pg,errs=await launch(p,820,1100)
        await pg.goto("http://localhost:8000/index.html"); await pg.wait_for_selector("#chips .chip")
        await pg.click("#settingsBtn"); await pg.fill("#cfgUrl","http://127.0.0.1:8001/flow"); await pg.fill("#cfgListUrl","http://127.0.0.1:8001/list"); await pg.fill("#cfgKey",KEY); await pg.click("#cfgSave"); await pg.wait_for_timeout(600); await pg.click("#cfgClose")
        await pg.click("#projBtn"); await pg.click('#projList button[data-p="Testprojekt"]')
        await pg.set_input_files("#lib",IMG2); await pg.wait_for_selector(".ph"); await pg.wait_for_timeout(1200)
        await pg.click("#notesBtn"); await pg.click("#noteNew"); await pg.click('#tplModal button[data-t=""]'); await pg.wait_for_selector("#noteEd:not([hidden])")
        async def box(): return await pg.locator("#ntCv").bounding_box()
        async def drag(x0,y0,x1,y1,steps=8):
            cb=await box(); X=lambda f:cb["x"]+cb["width"]*f; Y=lambda f:cb["y"]+cb["width"]*f   # y in Seitenbreiten
            await pg.mouse.move(X(x0),Y(y0)); await pg.mouse.down(); await pg.mouse.move(X(x1),Y(y1),steps=steps); await pg.mouse.up(); await pg.wait_for_timeout(150)
        ev=lambda e: pg.evaluate(e)
        # Text oben schreiben
        await drag(.1,.1,.5,.1)
        # Foto aus Projekt einfügen
        await pg.click("#ntImgBtn"); await pg.click("#ntImgGrid .rt"); await pg.wait_for_timeout(800)
        im=await ev("(()=>{const i=nt.n.pages[0].imgs[0];return i&&{x:i.x,y:i.y,w:i.w,h:i.h}})()")
        ok&=check("Foto eingefuegt",im is not None,im)
        ok&=check("Foto liegt unter dem Text",im and im["y"]>0.1,im)
        # Anmerkung auf dem Foto zeichnen
        await pg.click("#ntPen"); cy=im["y"]+im["h"]/2
        await drag(im["x"]+.1,cy,im["x"]+.3,cy)
        ok&=check("2 Striche",await ev("nt.n.pages[0].strokes.length")==2)
        # Foto verschieben (Auswahl): Anmerkung wandert mit
        await pg.click("#ntSel")
        s0=await ev("nt.n.pages[0].strokes[1].pts[0].slice(0,2)")
        await drag(im["x"]+.3,im["y"]+.05,im["x"]+.3-.05,im["y"]+.05+.08)
        im2=await ev("(()=>{const i=nt.n.pages[0].imgs[0];return {x:i.x,y:i.y}})()"); s1=await ev("nt.n.pages[0].strokes[1].pts[0].slice(0,2)")
        ok&=check("Foto verschoben",abs(im2["x"]-(im["x"]-.05))<.01 and abs(im2["y"]-(im["y"]+.08))<.01,(im,im2))
        ok&=check("Anmerkung wandert mit",abs((s1[0]-s0[0])+.05)<.01 and abs((s1[1]-s0[1])-.08)<.01,(s0,s1))
        t0=await ev("nt.n.pages[0].strokes[0].pts[0].slice(0,2)")
        ok&=check("Text oben bleibt",abs(t0[1]-.1)<.01,t0)
        # Platz einfuegen: ab y=.2 um .15 nach unten
        await pg.click("#ntGap"); await drag(.9,.2,.9,.35)
        im3=await ev("nt.n.pages[0].imgs[0].y"); t1=await ev("nt.n.pages[0].strokes[0].pts[0][1]")
        ok&=check("Platz: Foto rutscht nach unten",abs(im3-(im2["y"]+.15))<.01,(im2,im3))
        ok&=check("Platz: Text darueber bleibt",abs(t1-t0[1])<.001,(t0,t1))
        # Undo Platz, Undo Verschieben
        await pg.click("#ntUndo"); ok&=check("Undo Platz",abs(await ev("nt.n.pages[0].imgs[0].y")-im2["y"])<.01)
        await pg.click("#ntUndo"); ok&=check("Undo Verschieben",abs(await ev("nt.n.pages[0].imgs[0].y")-im["y"])<.01 and abs((await ev("nt.n.pages[0].strokes[1].pts[0][1]"))-s0[1])<.01)
        await pg.click("#ntRedo")
        # Skalieren ueber Ecke
        await pg.click("#ntSel"); await drag(im["x"]-.05+.02,im["y"]+.08+.02,im["x"]-.05+.04,im["y"]+.08+.04)  # Foto antippen -> auswaehlen
        w0=await ev("nt.n.pages[0].imgs[0].w"); i4=await ev("(()=>{const i=nt.n.pages[0].imgs[0];return [i.x+i.w,i.y+i.h]})()")
        await drag(i4[0],i4[1],i4[0]-.15,i4[1]-.1)
        w1=await ev("nt.n.pages[0].imgs[0].w"); ok&=check("Foto verkleinert",w1<w0*0.85,(w0,w1))
        # Auswahl loeschen + Undo
        n0=await ev("nt.n.pages[0].imgs.length"); await pg.click("#ntSelDel"); ok&=check("Foto geloescht",await ev("nt.n.pages[0].imgs.length")==n0-1)
        await pg.click("#ntUndo"); ok&=check("Foto zurueck",await ev("nt.n.pages[0].imgs.length")==n0)
        # Export: Seite enthaelt das Foto (nicht nur weiss)
        await pg.click("#ntDone"); await pg.wait_for_timeout(3000)
        k=sorted(x for x in FILES if x[1]=="03 Notizen" and x[3].endswith(".jpg"))
        imx=Image.open(io.BytesIO(base64.b64decode(FILES[k[0]]))).convert("L")
        dark=sum(1 for v in imx.tobytes() if v<235)
        ok&=check("hochgeladene Seite enthaelt Foto",len(k)>=1 and dark>20000,dark)
        # nach Neustart noch da
        await pg.reload(); await pg.wait_for_timeout(1000); await pg.click("#notesBtn"); await pg.click(".nitem"); await pg.wait_for_timeout(600)
        ok&=check("Foto nach Neustart da",await ev("nt.n.pages[0].imgs.length")==1)
        ok&=check("keine JS-Fehler",not errs,errs)
        await b.close()
    print("GESAMT:","OK" if ok else "FEHLER")
asyncio.run(main())
