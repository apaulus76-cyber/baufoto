import asyncio, functools, json, base64, io
from tlib import *
import sys
import tlib
from PIL import Image
async def setup(pg):
    await pg.goto("http://localhost:8000/index.html"); await pg.wait_for_selector("#chips .chip")
    await pg.click("#settingsBtn"); await pg.fill("#cfgUrl","http://127.0.0.1:8001/flow"); await pg.fill("#cfgListUrl","http://127.0.0.1:8001/list"); await pg.fill("#cfgKey",KEY)
    await pg.click("#cfgSave"); await pg.wait_for_timeout(600); await pg.click("#cfgClose")
    await pg.click("#projBtn"); await pg.click('#projList button[data-p="Testprojekt"]')
async def photo_ids(pg): return await pg.eval_on_selector_all(".ph","els=>els.map(e=>e.dataset.id)")
async def main():
    serve(functools.partial(Quiet,directory=APP),8000); serve(Flow,8001)
    ok=True
    async with async_playwright() as p:
        b,ctx,pg,errs=await launch(p)
        await setup(pg)
        chips=await pg.inner_text("#chips")
        ok&=check("Standard-Orte neu", all(x in chips for x in ["Behandlung 5","Aufzug","Parksituation"]) and "Zimmer" not in chips, chips)
        # --- Loeschen waehrend Upload (Race)
        tlib.DELAY[0]=1.2
        await pg.click('#chips .chip[data-loc="Technik"]')
        await pg.set_input_files("#lib",IMG1); await pg.wait_for_selector(".ph"); await pg.wait_for_timeout(300)
        await pg.evaluate("document.querySelector('.ph').click()"); await pg.wait_for_selector("#modal:not([hidden])")
        await pg.click("#mDel"); t1=await pg.inner_text("#mDel"); await pg.click("#mDel"); await pg.wait_for_timeout(3500)
        n0=await pg.locator(".ph").count(); await pg.reload(); await pg.wait_for_timeout(1200); n1=await pg.locator(".ph").count()
        ok&=check("Foto loeschen mit laufendem Upload bleibt geloescht",n0==0 and n1==0,(n0,n1,t1))
        tlib.DELAY[0]=0
        # --- Reihenfolge
        for i in range(3):
            await pg.set_input_files("#lib",IMG1); await pg.wait_for_timeout(250)
        await pg.wait_for_timeout(1500)
        ids=await photo_ids(pg); ok&=check("3 Fotos",len(ids)==3,ids)
        await pg.locator(".ph").first.click(); await pg.wait_for_selector("#modal:not([hidden])")
        ok&=check("erstes Foto: 'nach vorn' gesperrt",await pg.is_disabled("#mFwd") and not await pg.is_disabled("#mBack"))
        await pg.click("#mBack"); await pg.wait_for_timeout(300)
        ids2=await photo_ids(pg); ok&=check("Reihenfolge geaendert",ids2[1]==ids[0] and ids2[0]==ids[1],(ids,ids2))
        await pg.click("#mCancel")
        await pg.reload(); await pg.wait_for_timeout(1000); ids3=await photo_ids(pg); ok&=check("Reihenfolge bleibt nach Neustart",ids3==ids2,(ids2,ids3))
        # --- Kettenmass: Messpunkt loeschen
        await pg.locator(".ph").first.click(); await pg.click("#mDims"); await pg.wait_for_selector("#editor:not([hidden])")
        bx=await pg.locator("#edCanvas").bounding_box()
        X=lambda f:bx["x"]+bx["width"]*f; Y=bx["y"]+bx["height"]*.5
        await pg.mouse.move(X(.1),Y); await pg.mouse.down(); await pg.mouse.move(X(.9),Y,steps=6); await pg.mouse.up()
        await pg.fill("#edVal","1000")
        await pg.click("#toolChain")
        for f in (.5,.3):
            await pg.mouse.click(X(f),Y); await pg.fill("#edVal","100")
        # Punkte jetzt bei t=0,.25,.5,1
        await pg.mouse.click(X(.5),Y)
        ok&=check("Messpunkt-Knopf aktiv nach Punktwahl",not await pg.is_disabled("#edDelPt"))
        await pg.click("#edDelPt")
        await pg.mouse.click(X(.9),Y); await pg.click("#edDelPt")   # Endpunkt
        await pg.click("#edDone"); await pg.wait_for_timeout(2500)
        js=sorted(k for k in FILES if k[3].endswith(".json") and "_r" in k[3])
        m=json.loads(base64.b64decode(FILES[js[-1]])); pts=m["dimensions"][0]["points"] if m["dimensions"] else []
        ok&=check("Kettenmass hat nach 2x Punkt loeschen 2 Punkte (1 Segment)",len(pts)==2 and abs(pts[0])<1e-9 and abs(pts[-1]-1)<1e-9,pts)
        await pg.click("#mCancel")
        # --- Sitzung loeschen
        await pg.click("#settingsBtn"); n=await pg.locator(".ph").count()
        await pg.click("#wipeBtn"); msg=await pg.inner_text("#wipeResult"); lab=await pg.inner_text("#wipeBtn")
        ok&=check("Rueckfrage beim Loeschen",("Wirklich" in lab) and n>0 and (await pg.locator(".ph").count())==n,(lab,msg))
        await pg.click("#wipeBtn"); await pg.wait_for_timeout(500)
        ok&=check("Sitzung geloescht",(await pg.locator(".ph").count())==0)
        await pg.click("#cfgClose")
        # --- Notizen
        await pg.click("#notesBtn"); await pg.click("#noteNew"); await pg.click('#tplModal button[data-t=""]'); await pg.wait_for_selector("#noteEd:not([hidden])")
        await pg.fill("#ntTitle","Test Rohbau")
        cb=await pg.locator("#ntCv").bounding_box()
        async def stroke(f1,f2,y1,y2):
            await pg.mouse.move(cb["x"]+cb["width"]*f1,cb["y"]+cb["height"]*y1); await pg.mouse.down()
            await pg.mouse.move(cb["x"]+cb["width"]*f2,cb["y"]+cb["height"]*y2,steps=8); await pg.mouse.up()
        await stroke(.1,.8,.1,.12); await stroke(.1,.8,.2,.22)
        await pg.click("#ntHl"); await pg.click('#ntCols .col[data-c="5"]'); await stroke(.1,.6,.3,.3)
        await pg.click("#ntUndo"); await pg.click("#ntRedo")
        await pg.select_option("#ntPaper","lined")
        await pg.click("#ntAdd"); await pg.select_option("#ntPaper","grid"); await pg.click("#ntPen"); await pg.click('#ntCols .col[data-c="0"]'); await stroke(.2,.7,.4,.5)
        await pg.click("#ntEr"); await stroke(.2,.7,.4,.5)   # radiert die Seite-2-Linie
        await pg.click("#ntPrev"); ok&=check("Seitenanzeige",(await pg.inner_text("#ntPg"))=="Seite 1 von 2")
        await pg.click("#ntNext")
        await pg.click("#ntUndo")   # Radieren rueckgaengig
        await pg.click("#ntDone"); await pg.wait_for_timeout(2500)
        nk=sorted(k for k in FILES if k[1]=="03 Notizen" and k[3].endswith(".jpg"))
        print(nk)
        ok&=check("Notiz im Ordner 03 Notizen, 2 Seiten",len(nk)==2 and nk[0][3]=="Seite-01.jpg" and nk[1][3]=="Seite-02.jpg" and nk[0][2].endswith("Test Rohbau"),nk)
        imgs=[Image.open(io.BytesIO(base64.b64decode(FILES[k]))) for k in nk]
        dark=[sum(1 for px in im.convert("L").tobytes() if px<120) for im in imgs]
        ok&=check("Seiten enthalten Handschrift",all(d>20 for d in dark) and imgs[0].size==(1654,2339),(dark,imgs[0].size))
        imgs[0].save(TMP+"/note1.png"); imgs[1].save(TMP+"/note2.png")
        # Persistenz + Bearbeiten
        await pg.reload(); await pg.wait_for_timeout(1000); await pg.click("#notesBtn"); li=await pg.inner_text("#noteList")
        ok&=check("Notiz nach Neustart da, im Team",("Test Rohbau" in li) and ("im Team" in li),li)
        await pg.click(".nitem"); await stroke(.1,.5,.4,.4); await pg.click("#ntDone"); await pg.wait_for_timeout(2500)
        nk2=sorted(k[3] for k in FILES if k[1]=="03 Notizen" and k[3].endswith(".jpg"))
        ok&=check("Bearbeitung -> neue Dateien _r2, nichts ueberschrieben",nk2==["Seite-01.jpg","Seite-01_r2.jpg","Seite-02.jpg","Seite-02_r2.jpg"],nk2)
        # leere Notiz wird nicht aufgehoben
        await pg.click("#noteNew"); await pg.click('#tplModal button[data-t=""]'); await pg.click("#ntBack"); await pg.wait_for_timeout(300)
        ok&=check("leere Notiz verworfen",(await pg.locator(".nitem").count())==1)
        ok&=check("keine JS-Fehler",not errs,errs)
        await b.close()
        # --- Upgrade von DB v1
        b,ctx,pg,errs=await launch(p)
        await pg.goto("http://localhost:8000/style.css")
        await pg.evaluate("""new Promise(r=>{var q=indexedDB.open('baufoto',1);q.onupgradeneeded=()=>q.result.createObjectStore('photos',{keyPath:'id'});
          q.onsuccess=()=>{var t=q.result.transaction('photos','readwrite');t.objectStore('photos').put({id:'old1',project:'Mein Projekt',loc:'Zimmer 1',time:Date.now(),base:'2026-01-01_000000_001',note:'',dims:[],dimScale:1,rev:1,blob:new Blob(['x'],{type:'image/jpeg'}),annBlob:null,thumb:'data:image/gif;base64,R0lGODlhAQABAAAAACw=',thumbAnn:null,up:{jpg:true,ann:false,json:true},fail:null});t.oncomplete=()=>{q.result.close();r()}}})""")
        await pg.goto("http://localhost:8000/index.html"); await pg.wait_for_timeout(1200)
        await pg.click("#notesBtn"); await pg.click("#noteNew"); await pg.click('#tplModal button[data-t=""]'); await pg.wait_for_selector("#noteEd:not([hidden])"); await pg.click("#ntBack"); await pg.click("#notesClose")
        ok&=check("Altes Foto (DB v1) nach Upgrade sichtbar",(await pg.locator(".ph").count())==1 and "Zimmer 1" in await pg.inner_text("#list"))
        ok&=check("keine JS-Fehler (Upgrade)",not errs,errs)
        await b.close()
    print("GESAMT:","OK" if ok else "FEHLER")
asyncio.run(main())
