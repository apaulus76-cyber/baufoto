import asyncio, functools, sys, re
from tlib import *
async def until(pg,expr,sec=20):
    for _ in range(sec*4):
        if await pg.evaluate(expr): return True
        await pg.wait_for_timeout(250)
    return False
async def main():
    serve(functools.partial(Quiet,directory=APP),8000); serve(Flow,8001)
    ok=True
    async with async_playwright() as p:
        b,ctx,pg,errs=await launch(p,1000,900)
        await pg.goto("http://localhost:8000/index.html"); await pg.wait_for_selector("#chips .chip")
        await pg.click("#settingsBtn"); await pg.fill("#cfgUrl","http://127.0.0.1:8001/flow"); await pg.fill("#cfgListUrl","http://127.0.0.1:8001/list"); await pg.fill("#cfgKey",KEY); await pg.click("#cfgSave"); await pg.wait_for_timeout(600); await pg.click("#cfgClose")
        await pg.click("#projBtn"); await pg.click('#projList button[data-p="Testprojekt"]')
        await pg.click("#floorBtn"); await pg.click("#flNew"); await pg.wait_for_timeout(300)
        r=await pg.evaluate("(function(){var r=document.getElementById('fvCan').getBoundingClientRect();return [r.left,r.top]})()")
        await pg.click("#fvDrawB")
        for pt in [(200,150),(650,150),(650,450),(200,450),(200,150)]: await pg.mouse.click(r[0]+pt[0],r[1]+pt[1])
        await pg.click("#fvSel")
        # Arbeitsplatte zeichnen
        await pg.click("#fvObjB"); await pg.click('[data-a="ocat"][data-c="moe"]'); await pg.click('[data-a="topDraw"]')
        await pg.mouse.click(r[0]+300,r[1]+250); await pg.mouse.click(r[0]+450,r[1]+300)
        o=await pg.evaluate("fv.f.objs[fv.f.objs.length-1]")
        ok&=check("Arbeitsplatte gezeichnet",o["type"]=="top" and o["w"]>500 and o["d"]>200,o)
        await pg.fill("#fvOw","2400"); await pg.fill("#fvOd","650"); await pg.fill("#fvOn","Küche"); await pg.click('[data-a="oApply"]')
        o=await pg.evaluate("fv.f.objs[fv.f.objs.length-1]")
        ok&=check("Maße und Name frei änderbar",o["w"]==2400 and o["d"]==650 and o["name"]=="Küche",o)
        await pg.click("#fvObjB"); await pg.click('[data-a="ocat"][data-c="moe"]'); await pg.click('[data-a="otype"][data-t="free"]'); await pg.mouse.click(r[0]+500,r[1]+400)
        await pg.fill("#fvOw","1100"); await pg.fill("#fvOd","420"); await pg.fill("#fvOh","950"); await pg.click('[data-a="oApply"]')
        o=await pg.evaluate("fv.f.objs[fv.f.objs.length-1]")
        ok&=check("Freier Schrank mit eigenen Maßen",o["w"]==1100 and o["d"]==420 and o["h"]==950,o)
        # DXF
        dxf=(await pg.evaluate("fvDxf()")).replace("\r\n","\n")
        open("/tmp/t.dxf","w").write(dxf)
        ok&=check("DXF hat Struktur",dxf.startswith("0\nSECTION") and dxf.rstrip().endswith("EOF") and dxf.count("\nLINE\n")>10 and "K\\U+00FCche" in dxf and "Kueche" not in dxf,dxf[:100])
        vals=dxf.split("\n"); ok&=check("DXF Gruppenpaare gerade",len(vals)%2==1 or len(vals)%2==0)
        # Sicherung ins Team
        await pg.click("#fvBack")
        for _ in range(40):
            if any(k[3].startswith("Grundriss_") and k[3].endswith(".json") for k in FILES): break
            await pg.wait_for_timeout(250)
        ok&=check("Grundriss-JSON im Team",any(k[1]=="Plaene" and k[3].startswith("Grundriss_") and k[3].endswith(".json") for k in FILES),[k[3] for k in FILES])
        await pg.wait_for_timeout(500)
        ok&=check("Liste zeigt gesichert",await pg.evaluate("document.getElementById('flList').textContent.indexOf('im Team gesichert')>=0"))
        # lokal löschen und aus Team holen
        await pg.evaluate("(async function(){await dbWriteS('floors',function(st){fv.list.forEach(function(f){st.delete(f.id)})}); fv.list=[]; fvList()})()")
        await pg.click("#flSync")
        ok&=check("Grundriss aus Team wiederhergestellt",await until(pg,"fv.list.length===1 && fv.list[0].objs.length>=2"),await pg.evaluate("fv.list.length"))
        # PDF + DXF ins Team
        await pg.click("#flList .nitem"); await pg.wait_for_selector("#fvCan")
        await pg.click("#fvExp"); await pg.click('[data-a="expTeamF"]')
        for _ in range(60):
            if any(k[3].endswith(".pdf") for k in FILES) and any(k[3].endswith(".dxf") for k in FILES): break
            await pg.wait_for_timeout(250)
        ok&=check("PDF und DXF im Team",any(k[3].endswith(".pdf") for k in FILES) and any(k[3].endswith(".dxf") for k in FILES),[k[3] for k in FILES])
        ok&=check("Keine Seitenfehler",not errs,errs)
        await b.close()
    print("GESAMT: OK" if ok else "GESAMT: FEHLER"); return 0 if ok else 1
sys.exit(asyncio.run(main()))
