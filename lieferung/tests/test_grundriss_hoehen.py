import asyncio, functools, json, sys
from tlib import *
async def setup(pg):
    await pg.goto("http://localhost:8000/index.html"); await pg.wait_for_selector("#chips .chip")

async def clk(pg,x,y):
    r=await pg.evaluate("(function(){var r=document.getElementById('fvCan').getBoundingClientRect();return [r.left,r.top]})()")
    await pg.mouse.click(r[0]+x,r[1]+y)
async def main():
    serve(functools.partial(Quiet,directory=APP),8000)
    ok=True
    async with async_playwright() as p:
        b,ctx,pg,errs=await launch(p,1000,1300)
        await setup(pg)
        await pg.click("#floorBtn"); await pg.click("#flNew"); await pg.wait_for_timeout(300)
        await pg.click("#fvDrawB")
        for pt in [(200,150),(600,150),(600,450),(200,450),(200,150)]: await clk(pg,*pt)
        await pg.click("#fvSel")
        # --- Raum antippen, Höhen eintragen
        await clk(pg,400,300); await pg.wait_for_selector("#fvRh1")
        await pg.fill("#fvRn","Behandlung 1"); await pg.fill("#fvRh1","2600"); await pg.fill("#fvRh2","400")
        tot=await pg.inner_text("#fvRtot")
        ok&=check("Gesamthöhe wird live berechnet (3000 mm)","3000 mm" in tot,tot)
        await pg.click('[data-a="roomOk"]')
        rd=await pg.evaluate("JSON.stringify(Object.values(fv.f.rooms))")
        ok&=check("Raumhöhen gespeichert",'"h1":2600' in rd and '"h2":400' in rd and 'Behandlung 1' in rd,rd)
        ok&=check("Legende erklärt Raumhöhen",await pg.evaluate("fvLegendItems().some(function(i){return i.k==='note'&&/OKFF/.test(i.t)})"))
        await pg.fill("#fvRh1","abc"); await pg.click('[data-a="roomOk"]')
        ok&=check("Ungültige Höhe wird abgelehnt",'2600' in await pg.evaluate("JSON.stringify(Object.values(fv.f.rooms))"))
        # --- 2-m-Linie: Dachschräge, Enden auf den Wänden (T-Anschluss)
        await pg.click("#fvDrawB"); await pg.select_option("#fvKind","slope")
        await clk(pg,200,250); await clk(pg,600,250)
        sl=await pg.evaluate("fv.f.walls.filter(fvIsSlope).map(function(w){return {len:fvLen(w),h:w.h}})")
        ok&=check("2-m-Linie angelegt mit Höhe 2000",len(sl)==1 and sl[0]["h"]==2000,sl)
        ok&=check("Raum bleibt ein Raum (Linie zählt nicht als Wand)",await pg.evaluate("fvRooms().length===1"),await pg.evaluate("fvRooms().length"))
        ok&=check("Seitenwände wurden am T-Anschluss geteilt",await pg.evaluate("fv.f.walls.filter(function(w){return !fvIsSlope(w)}).length===6"),await pg.evaluate("fv.f.walls.length"))
        await pg.click("#fvSel"); await clk(pg,400,250)
        await pg.wait_for_selector("#fvSlH"); await pg.fill("#fvSlH","1000"); await pg.click('[data-a="slH"]')
        await pg.fill("#fvWa","30"); await pg.click('[data-a="wAng"]')
        ok&=check("Richtung der 2-m-Linie änderbar (30°)",abs((await pg.evaluate("fvAng(fvW(fv.sel))"))-30)<0.5 or abs((await pg.evaluate("fvAng(fvW(fv.sel))"))-150)<0.5,await pg.evaluate("fvAng(fvW(fv.sel))"))
        ok&=check("Höhe der Linie änderbar",await pg.evaluate("fvW(fv.sel).h===1000"))
        ok&=check("Legende erklärt die Höhenlinie",await pg.evaluate("fvLegendItems().some(function(i){return i.k==='slope'})"))
        # --- Tür auf Wand setzen
        await pg.click("#fvObjB"); await pg.click('[data-a="otype"][data-t="door"]')
        await clk(pg,400,450)
        await pg.wait_for_selector("#fvOw")
        o=await pg.evaluate("fv.f.objs[0]")
        ok&=check("Tür sitzt auf der unteren Wand mit 900×2100",o["type"]=="door" and o["w"]==900 and o["h"]==2100 and o["wall"]!=None,o)
        await pg.fill("#fvOw","1010"); await pg.fill("#fvOh","2135"); await pg.fill("#fvOp","500"); await pg.click('[data-a="oApply"]')
        o=await pg.evaluate("fv.f.objs[0]")
        ok&=check("Tür: Maße und Abstand übernommen",o["w"]==1010 and o["h"]==2135 and o["pos"]==500,o)
        L=await pg.evaluate("fvLen(fvW(fv.f.objs[0].wall))")
        await pg.fill("#fvOp","500"); await pg.fill("#fvOq","700"); await pg.click('[data-a="oApply"]')
        ok&=check("Abstand zu Ende B eingeben verschiebt die Tür",abs((await pg.evaluate("fv.f.objs[0].pos"))-(L-1010-700))<1,await pg.evaluate("fv.f.objs[0].pos"))
        await pg.fill("#fvOp","500"); await pg.fill("#fvOq",str(int(L-1510))); await pg.click('[data-a="oApply"]')
        await pg.fill("#fvOp","5000"); await pg.click('[data-a="oApply"]')
        ok&=check("Tür passt nicht über die Wandlänge hinaus",(await pg.evaluate("fv.f.objs[0].pos"))==500)
        await pg.click('[data-a="oLock"]')
        ok&=check("Objekt gesperrt: Eingaben aus",await pg.evaluate("fv.f.objs[0].lock===true&&document.getElementById('fvOw').disabled===true"))
        # Ziehen eines gesperrten Objekts ändert nichts
        pos0=await pg.evaluate("fv.f.objs[0].pos")
        c=await pg.evaluate("(function(){var o=fv.f.objs[0],g=fvObjGeo(o),p=fvScr({x:g.a.x+g.ux*(o.pos+o.w/2),y:g.a.y+g.uy*(o.pos+o.w/2)});return [p.x,p.y]})()")
        r=await pg.evaluate("(function(){var r=document.getElementById('fvCan').getBoundingClientRect();return [r.left,r.top]})()")
        await pg.mouse.move(r[0]+c[0],r[1]+c[1]); await pg.mouse.down(); await pg.mouse.move(r[0]+c[0]+80,r[1]+c[1],steps=5); await pg.mouse.up()
        ok&=check("Gesperrtes Objekt bleibt stehen",(await pg.evaluate("fv.f.objs[0].pos"))==pos0)
        await pg.click('[data-a="oLock"]')
        await pg.mouse.move(r[0]+c[0],r[1]+c[1]); await pg.mouse.down(); await pg.mouse.move(r[0]+c[0]-60,r[1]+c[1],steps=5); await pg.mouse.up()
        ok&=check("Entsperrtes Objekt lässt sich entlang der Wand ziehen",(await pg.evaluate("fv.f.objs[0].pos"))>pos0+20,await pg.evaluate("fv.f.objs[0].pos"))
        # --- Fenster und Stütze
        await pg.click("#fvObjB"); await pg.click('[data-a="otype"][data-t="window"]'); await clk(pg,600,300)
        await pg.wait_for_selector("#fvOs"); await pg.fill("#fvOs","950"); await pg.click('[data-a="oApply"]')
        ok&=check("Fenster mit Brüstungshöhe 950",await pg.evaluate("fv.f.objs[1].type==='window'&&fv.f.objs[1].sill===950"))
        await pg.click("#fvObjB"); await pg.click('[data-a="otype"][data-t="column"]'); await clk(pg,300,350)
        await pg.wait_for_selector("#fvOr"); await pg.fill("#fvOd","400"); await pg.fill("#fvOr","30"); await pg.click('[data-a="oApply"]')
        ok&=check("Stütze 300×400 um 30° gedreht",await pg.evaluate("fv.f.objs[2].d===400&&fv.f.objs[2].rot===30"))
        # Wandlänge ändern: Objekt bleibt auf der Wand
        # --- Legende nennt Objekte
        keys=await pg.evaluate("fvLegendItems().map(function(i){return i.k})")
        ok&=check("Legende nennt Tür, Fenster, Stütze",all(k in keys for k in ["door","window","column"]),keys)
        # --- Rückgängig stellt Objekte wieder her
        n=await pg.evaluate("fv.f.objs.length"); await pg.click("#fvUndoB"); await pg.click("#fvUndoB")
        ok&=check("Rückgängig entfernt die Stütze",await pg.evaluate("fv.f.objs.length")==n-1)
        # --- Export zeichnet alles
        cv=await pg.evaluate("(function(){var c=fvRenderExport();return c&&[c.width,c.height]})()")
        ok&=check("Export mit Objekten und Höhen läuft",cv is not None and cv[1]>300,cv)
        # --- Neustart
        before=await pg.evaluate("JSON.stringify([fv.f.objs,fv.f.rooms])")
        await pg.click("#fvBack"); await pg.wait_for_timeout(400); await pg.reload(); await pg.wait_for_selector("#chips .chip"); await pg.wait_for_timeout(400)
        await pg.click("#floorBtn"); await pg.wait_for_selector("#flList .nitem"); await pg.click("#flList .nitem >> nth=0"); await pg.wait_for_selector("#floorView:not([hidden])")
        ok&=check("Nach Neustart: Objekte, Raumhöhen und 2-m-Linie bleiben",before==await pg.evaluate("JSON.stringify([fv.f.objs,fv.f.rooms])") and await pg.evaluate("fv.f.walls.some(fvIsSlope)"))
        ok&=check("Keine Seitenfehler",not errs,errs)
        await b.close()
    print("GESAMT: OK" if ok else "GESAMT: FEHLER"); return 0 if ok else 1
sys.exit(asyncio.run(main()))
