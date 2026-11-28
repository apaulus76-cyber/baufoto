import asyncio, functools, json, base64, os
from tlib import *
PDF=os.path.join(HERE,"plan.pdf")
async def setup(pg):
    await pg.goto("http://localhost:8000/index.html"); await pg.wait_for_selector("#chips .chip")
    await pg.click("#settingsBtn"); await pg.fill("#cfgUrl","http://127.0.0.1:8001/flow"); await pg.fill("#cfgListUrl","http://127.0.0.1:8001/list"); await pg.fill("#cfgKey",KEY); await pg.click("#cfgSave"); await pg.wait_for_timeout(600); await pg.click("#cfgClose")
    await pg.click("#projBtn"); await pg.click('#projList button[data-p="Testprojekt"]')
async def until(pg,expr,sec=30):
    for _ in range(sec*4):
        if await pg.evaluate(expr): return True
        await pg.wait_for_timeout(250)
    return False
def plaene(): return {k[3]:v for k,v in FILES.items() if k[1]=="Plaene"}
async def pinstate(pg):
    return await pg.evaluate("(function(){var p=pv.plan;return {s:pv.s,tx:pv.tx,ty:pv.ty,w:p.w,h:p.h,pins:pinsOf(p).map(function(x){return {id:x.id,label:x.label,x:x.x,y:x.y,loc:x.loc,n:plCountPhotos(p,x)}})}})()")
async def main():
    serve(functools.partial(Quiet,directory=APP),8000); serve(Flow,8001)
    ok=True
    async with async_playwright() as p:
        b,ctx,pg,errs=await launch(p,900,1000)
        await pg.add_init_script("localStorage.setItem('bf_pindelay','0');localStorage.setItem('bf_tkdelay','0')")
        await setup(pg)
        # --- Import: PDF (2 Seiten) und Bild
        await pg.click("#plansBtn"); await pg.wait_for_selector("#plans:not([hidden])")
        await pg.set_input_files("#plFile",PDF)
        ok&=check("PDF mit 2 Seiten wird zu 2 Plänen",await until(pg,"document.querySelectorAll('#plList .nitem').length===2",40),await pg.inner_text("#plInfo"))
        names=await pg.evaluate("S.plans.map(function(p){return p.name}).sort()")
        ok&=check("Plannamen aus dem PDF",names==["plan S.1","plan S.2"],names)
        dim=await pg.evaluate("S.plans.map(function(p){return [p.w,p.h]})")
        ok&=check("Planbild hat brauchbare Größe",all(w>2000 and h>1500 for w,h in dim),dim)
        # Text im PDF wurde gezeichnet (nicht nur weißes Blatt): Anteil dunkler Pixel
        dark=await pg.evaluate("""(async function(){var p=S.plans[0];var im=await blobToImage(p.blob);var c=scaledCanvas(im,400);var d=c.getContext('2d').getImageData(0,0,c.width,c.height).data,n=0;for(var i=0;i<d.length;i+=4){if(d[i]<100)n++}return n/(c.width*c.height)})()""")
        ok&=check("PDF-Seite enthält Linien und Schrift",dark>0.003,dark)
        await pg.set_input_files("#plFile",IMG1)
        ok&=check("Bild wird dritter Plan",await until(pg,"document.querySelectorAll('#plList .nitem').length===3",20))
        ok&=check("Pläne und Pins im Team",await until(pg,"plPending().length===0",30) and len([n for n in plaene() if n.endswith(".jpg")])==3 and len([n for n in plaene() if "_pins_r1.json" in n])==3,list(plaene()))
        ok&=check("Plan-JPEG gültig",all(v.startswith("/9j/") for n,v in plaene().items() if n.endswith(".jpg")))
        # --- Planansicht, Pin per Knopf
        await pg.click('#plList .nitem:has-text("plan S.1")'); await pg.wait_for_selector("#planView:not([hidden])")
        await pg.wait_for_timeout(300)
        r=await pg.evaluate("(function(){var r=document.getElementById('pvStage').getBoundingClientRect();return [r.left,r.top,r.width,r.height]})()")
        cx,cy=r[0]+r[2]*0.4,r[1]+r[3]*0.4
        await pg.click("#pvAdd"); await pg.mouse.click(cx,cy); await pg.wait_for_selector("#pinModal:not([hidden])")
        st=await pinstate(pg)
        ex=((cx-r[0])-st["tx"])/st["s"]/st["w"]; ey=((cy-r[1])-st["ty"])/st["s"]/st["h"]
        ok&=check("Pin liegt dort, wo getippt wurde",len(st["pins"])==1 and abs(st["pins"][0]["x"]-ex)<0.002 and abs(st["pins"][0]["y"]-ey)<0.002,(st["pins"],ex,ey))
        await pg.fill("#pnName","Behandlung 2 Wand Nord"); await pg.dispatch_event("#pnName","change")
        await pg.select_option("#pnLoc","Behandlung 2"); await pg.fill("#pnNote","Riss in der Wand")
        await pg.set_input_files("#pnCam",IMG1)
        ok&=check("Foto erscheint am Pin",await until(pg,"document.querySelectorAll('#pnPhotos .ph').length===1",20))
        ph=await pg.evaluate("(function(){var p=S.photos[0];return {loc:p.loc,note:p.note,pin:p.pin}})()")
        ok&=check("Foto kennt Plan, Pin, Ort und Kommentar",ph["loc"]=="Behandlung 2" and ph["note"]=="Riss in der Wand" and ph["pin"]["label"]=="Behandlung 2 Wand Nord" and ph["pin"]["planName"]=="plan S.1",ph)
        await pg.set_input_files("#pnLib",[IMG2])
        ok&=check("Zweites Foto am selben Pin",await until(pg,"document.querySelectorAll('#pnPhotos .ph').length===2",20))
        await pg.click("#pnClose")
        ok&=check("Pin zeigt Fotozahl 2",(await pg.inner_text(".pin b"))=="2")
        # --- Zoomen, Verschieben ohne Pin, langes Tippen setzt Pin
        for _ in range(3): await pg.click("#pvPlus")
        s0=await pinstate(pg)
        await pg.mouse.move(r[0]+r[2]*0.8,r[1]+r[3]*0.8); await pg.mouse.down(); await pg.mouse.move(r[0]+r[2]*0.8-120,r[1]+r[3]*0.8-90,steps=6); await pg.mouse.up()
        s1=await pinstate(pg)
        ok&=check("Ziehen verschiebt den Plan und setzt keinen Pin",len(s1["pins"])==1 and abs(s1["tx"]-s0["tx"])>50,(s0["tx"],s1["tx"]))
        pin_=await pg.evaluate("""(function(){var st=document.getElementById('pvStage'),r=st.getBoundingClientRect();
          function ev(t,id,x,y){st.dispatchEvent(new PointerEvent(t,{pointerId:id,pointerType:'touch',clientX:x,clientY:y,bubbles:true,isPrimary:id===1}))}
          var cx=r.left+r.width/2, cy=r.top+r.height/2, b=plToPlan(cx,cy), s0=pv.s;
          ev('pointerdown',1,cx-40,cy); ev('pointerdown',2,cx+40,cy); ev('pointermove',1,cx-120,cy); ev('pointermove',2,cx+120,cy);
          var m=plToPlan(cx,cy), s1=pv.s; ev('pointerup',1,cx-120,cy); ev('pointerup',2,cx+120,cy);
          return {s0:s0,s1:s1,dx:Math.abs(m.x-b.x),dy:Math.abs(m.y-b.y),pins:pinsOf(pv.plan).length}})()""")
        await pg.wait_for_timeout(800)
        ok&=check("Zwei-Finger-Zoom vergrößert, hält die Mitte fest, setzt keinen Pin",pin_["s1"]>pin_["s0"]*2 and pin_["dx"]<0.002 and pin_["dy"]<0.002 and pin_["pins"]==1 and (await pinstate(pg))["pins"].__len__()==1,pin_)
        px,py=r[0]+r[2]*0.7,r[1]+r[3]*0.3
        s2=await pinstate(pg)
        await pg.mouse.move(px,py); await pg.mouse.down(); await pg.wait_for_timeout(800); await pg.mouse.up()
        ok&=check("Langes Tippen setzt Pin und öffnet ihn",await until(pg,"!document.getElementById('pinModal').hidden",5))
        s3=await pinstate(pg)
        ex=((px-r[0])-s2["tx"])/s2["s"]/s2["w"]; ey=((py-r[1])-s2["ty"])/s2["s"]/s2["h"]
        ok&=check("Pin nach Zoom richtig platziert",len(s3["pins"])==2 and abs(s3["pins"][1]["x"]-ex)<0.002 and abs(s3["pins"][1]["y"]-ey)<0.002,(s3["pins"],ex,ey))
        await pg.fill("#pnName","Aufzug Schacht"); await pg.dispatch_event("#pnName","change"); await pg.click("#pnClose")
        # --- Pin verschieben
        await pg.click("#pvFit"); await pg.wait_for_timeout(200)
        await pg.click(".pin >> nth=0"); await pg.wait_for_selector("#pinModal:not([hidden])"); await pg.click("#pnMove")
        await pg.wait_for_timeout(200); before=(await pinstate(pg))["pins"][0]
        await pg.mouse.click(r[0]+r[2]*0.3,r[1]+r[3]*0.6); await pg.wait_for_selector("#pinModal:not([hidden])")
        after=(await pinstate(pg))["pins"][0]
        ok&=check("Pin verschoben, Fotos bleiben dran",(abs(after["x"]-before["x"])>0.01 or abs(after["y"]-before["y"])>0.01) and after["n"]==2 and after["id"]==before["id"],(before,after))
        # --- Foto-Dialog und zurück zum Pin
        await pg.click("#pnPhotos .ph >> nth=0"); await pg.wait_for_selector("#modal:not([hidden])")
        ok&=check("Foto-Dialog zeigt Plan und Pin",("Plan „plan S.1“" in await pg.inner_text("#mMeta")) and "Behandlung 2 Wand Nord" in await pg.inner_text("#mMeta"),await pg.inner_text("#mMeta"))
        await pg.click("#mCancel"); 
        ok&=check("Danach wieder im Pin",await until(pg,"!document.getElementById('pinModal').hidden&&!document.getElementById('planView').hidden",5))
        # --- Pin löschen (zweiter Pin)
        await pg.click("#pnClose"); await pg.click(".pin >> nth=1"); await pg.click("#pnDel"); await pg.click("#pnDel"); await pg.wait_for_timeout(300)
        ok&=check("Pin gelöscht",len((await pinstate(pg))["pins"])==1)
        ok&=check("Alles hochgeladen",await until(pg,"plPending().length===0&&unsynced().n===0",40))
        pj=sorted([n for n in plaene() if "_pins_r" in n and "S.1" in n],key=lambda n:int(n.split("_pins_r")[1].split(".")[0]))
        last=json.loads(base64.b64decode(plaene()[pj[-1]]))
        live=[x for x in last["pins"] if not x.get("del")]
        ok&=check("Pins-Datei: 1 aktiver Pin, 1 gelöschter, 2 Fotos",len(live)==1 and len(last["pins"])==2 and len(live[0]["photos"])==2 and live[0]["label"]=="Behandlung 2 Wand Nord",last)
        pfs=[json.loads(base64.b64decode(v)) for k,v in FILES.items() if k[3].endswith(".json") and k[1]!="Plaene" and k[1]!="03 Notizen" and k[1]!="Protokolle"]
        ok&=check("Foto-JSON enthält den Pin",any(j.get("pin") and j["pin"]["pin"]=="Behandlung 2 Wand Nord" and len(j["pin"]["position"])==2 for j in pfs),pfs)
        ok&=check("Fotos liegen im gewählten Ort",any(k[2]=="Behandlung 2" and k[3].endswith(".jpg") for k in FILES))
        # --- Suche findet Pin und Plan
        await pg.click("#pvBack"); await pg.click("#plClose")
        await pg.click("#searchBtn"); await pg.fill("#srQ","wand nord"); 
        ok&=check("Suche findet Pin",await pg.locator("#srList .nitem:has-text('Pin')").count()>=1,await pg.inner_text("#srList"))
        await pg.fill("#srQ","riss"); ok&=check("Suche findet Foto-Kommentar",await pg.locator("#srList .nitem:has-text('Foto')").count()>=1)
        await pg.click("#srList .nitem >> nth=0"); await pg.wait_for_selector("#modal:not([hidden])"); await pg.click("#mCancel")
        # --- Neu laden: bleibt erhalten
        await pg.reload(); await pg.wait_for_selector("#chips .chip"); await pg.wait_for_timeout(600)
        ok&=check("Nach Neustart: 3 Pläne, Pin da",await pg.evaluate("S.plans.length===3&&pinsOf(S.plans.filter(function(p){return p.name==='plan S.1'})[0]).length===1"))
        # --- Zweites Gerät
        b2,ctx2,pg2,errs2=await launch(p,900,1000)
        await pg2.add_init_script("localStorage.setItem('bf_pindelay','0');localStorage.setItem('bf_tkdelay','0')")
        await setup(pg2)
        await pg2.click("#plansBtn")
        ok&=check("Gerät B holt 3 Pläne aus Teams",await until(pg2,"document.querySelectorAll('#plList .nitem').length===3",40),await pg2.inner_text("#plInfo"))
        await pg2.click('#plList .nitem:has-text("plan S.1")'); await pg2.wait_for_selector("#planView:not([hidden])"); await pg2.wait_for_timeout(300)
        st2=await pinstate(pg2)
        ok&=check("Gerät B sieht den Pin an derselben Stelle mit 2 Fotos",len(st2["pins"])==1 and st2["pins"][0]["label"]=="Behandlung 2 Wand Nord" and abs(st2["pins"][0]["x"]-after["x"])<1e-6 and st2["pins"][0]["n"]==2,st2["pins"])
        ok&=check("Gelöschter Pin bleibt auf B gelöscht",await pg2.evaluate("pv.plan.pins.length===2&&pinsOf(pv.plan).length===1"))
        await pg2.click(".pin"); await pg2.wait_for_selector("#pinModal:not([hidden])")
        ok&=check("Fotos von A als Teams-Fotos gelistet",await pg2.locator("#pnPhotos .rt").count()==2)
        await pg2.click("#pnPhotos .rt >> nth=0"); await pg2.wait_for_selector("#remView:not([hidden])"); await pg2.wait_for_timeout(1000)
        ok&=check("Teams-Foto lässt sich laden und zeigen",await pg2.evaluate("document.getElementById('remImg').naturalWidth")>100)
        await pg2.click("#remViewClose"); await pg2.wait_for_timeout(300)
        ok&=check("Danach mit Vorschau gemerkt",await pg2.locator("#pnPhotos .rt img").count()>=1)
        # B benennt um und setzt neuen Pin, nimmt Foto auf
        await pg2.fill("#pnName","Behandlung 2 Wand Nord NEU"); await pg2.dispatch_event("#pnName","change")
        await pg2.set_input_files("#pnCam",IMG2); await until(pg2,"document.querySelectorAll('#pnPhotos .ph').length===1",20)
        await pg2.click("#pnClose")
        r2=await pg2.evaluate("(function(){var r=document.getElementById('pvStage').getBoundingClientRect();return [r.left,r.top,r.width,r.height]})()")
        await pg2.click("#pvAdd"); await pg2.mouse.click(r2[0]+r2[2]*0.6,r2[1]+r2[3]*0.6); await pg2.wait_for_selector("#pinModal:not([hidden])")
        await pg2.fill("#pnName","Parksituation Süd"); await pg2.dispatch_event("#pnName","change"); await pg2.click("#pnClose")
        ok&=check("B lädt Änderungen hoch",await until(pg2,"plPending().length===0",30))
        # A gleicht ab
        await pg.click("#plansBtn"); await pg.click("#plSync")
        ok&=check("A bekommt Umbenennung, neuen Pin und das Foto von B",await until(pg,"(function(){var p=S.plans.filter(function(x){return x.name==='plan S.1'})[0];var ps=pinsOf(p);return ps.length===2&&ps.some(function(x){return x.label==='Behandlung 2 Wand Nord NEU'&&plCountPhotos(p,x)===3})})()",30),await pg.evaluate("JSON.stringify(S.plans.filter(function(x){return x.name==='plan S.1'})[0].pins)"))
        ok&=check("Keine JS-Fehler A",not errs,errs); ok&=check("Keine JS-Fehler B",not errs2,errs2)
        await b.close(); await b2.close()
    print("GESAMT:","OK" if ok else "FEHLER")
asyncio.run(main())
