import asyncio, functools, json, base64
from tlib import *
async def setup(pg):
    await pg.add_init_script("localStorage.setItem('bf_pindelay','0');localStorage.setItem('bf_tkdelay','0')")
    await pg.goto("http://localhost:8000/index.html"); await pg.wait_for_selector("#chips .chip")
    await pg.click("#settingsBtn"); await pg.fill("#cfgUrl","http://127.0.0.1:8001/flow"); await pg.fill("#cfgListUrl","http://127.0.0.1:8001/list"); await pg.fill("#cfgKey",KEY); await pg.click("#cfgSave"); await pg.wait_for_timeout(600); await pg.click("#cfgClose")
    await pg.click("#projBtn"); await pg.click('#projList button[data-p="Testprojekt"]')
async def until(pg,expr,sec=30):
    for _ in range(sec*4):
        if await pg.evaluate(expr): return True
        await pg.wait_for_timeout(250)
    return False
async def main():
    serve(functools.partial(Quiet,directory=APP),8000); serve(Flow,8001)
    ok=True
    async with async_playwright() as p:
        b,ctx,pg,errs=await launch(p,500,900)
        await pg.add_init_script("""
          window.SpeechRecognition=window.webkitSpeechRecognition=function(){var s=this;this.start=function(){window.__sr=s;setTimeout(function(){s.onresult&&s.onresult({resultIndex:0,results:[Object.assign([{transcript:'Putz abgeplatzt am Sockel'}],{isFinal:true})]})},50)};this.stop=function(){s.onend&&s.onend()}};
        """)
        await setup(pg)
        # Aufgabe vorher anlegen, damit die Besprechungs-Vorlage sie zeigt
        await pg.click("#tasksBtn"); await pg.fill("#tkWas","Estrich Trocknung messen"); await pg.fill("#tkWer","Huber"); await pg.fill("#tkBis","2026-12-12"); await pg.click("#tkAdd"); await pg.click("#tkClose")
        # --- Vorlagen
        await pg.click("#notesBtn"); await pg.click("#noteNew")
        ok&=check("Vorlagenwahl erscheint mit 5 Knöpfen",await pg.locator("#tplModal:not([hidden]) .tpls button").count()==5)
        await pg.click('#tplModal button[data-t="meeting"]'); await pg.wait_for_selector("#noteEd:not([hidden])")
        await pg.wait_for_timeout(300)
        ok&=check("Titel aus Vorlage",(await pg.input_value("#ntTitle")).startswith("Besprechung"))
        ok&=check("Textfeld bleibt zugeklappt, Schreibfläche bleibt groß",not await pg.evaluate("document.getElementById('ntCop').open"))
        await pg.click("#ntCop summary"); txt=await pg.input_value("#ntText"); await pg.click("#ntCop summary")
        ok&=check("Textfeld vorbelegt mit Feldern und offenem Punkt",("Teilnehmer:" in txt) and ("Estrich Trocknung messen" in txt) and ("Huber" in txt),txt)
        dark=await pg.evaluate("""(function(){var c=document.getElementById('ntCv'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data,n=0;for(var i=0;i<d.length;i+=4){if(d[i]<200)n++}return n})()""")
        ok&=check("Felder sind auf die Seite gedruckt",dark>800,dark)
        ok&=check("Vorlage ohne Eingabe gilt als leer",await pg.evaluate("noteEmpty(nt.n)"))
        await pg.click("#ntBack"); await pg.wait_for_timeout(500)
        ok&=check("Unberührte Vorlagen-Notiz wird nicht aufgehoben",await pg.evaluate("S.notes.filter(function(n){return !n.deleted}).length")==0)
        # Vorlage Bautenstand mit Strich
        await pg.click("#noteNew"); await pg.click('#tplModal button[data-t="stand"]'); await pg.wait_for_selector("#noteEd:not([hidden])")
        box=await pg.locator("#ntCv").bounding_box()
        await pg.mouse.move(box["x"]+box["width"]*0.2,box["y"]+box["height"]*0.3); await pg.mouse.down(); await pg.mouse.move(box["x"]+box["width"]*0.6,box["y"]+box["height"]*0.3,steps=8); await pg.mouse.up()
        await pg.wait_for_timeout(300)
        ok&=check("Schreiben in die Vorlage zählt",await pg.evaluate("!noteEmpty(nt.n)"))
        await pg.click("#ntCop summary"); await pg.fill("#ntText","Rohbau Stand 80 Prozent, Elektro 20 Prozent Kellerwand feucht"); await pg.dispatch_event("#ntText","input")
        await pg.click("#ntDone"); await pg.wait_for_timeout(500)
        ok&=check("Vorlage wird hochgeladen",await until(pg,"unsynced().n===0",30) and any(k[1]=="03 Notizen" and k[3]=="Seite-01.jpg" for k in FILES))
        ok&=check("Seite im Upload enthält die Vorlage (Gitter)",await pg.evaluate("""(async function(){var n=S.notes[0];var b=await noteBlob(n,0);var im=await blobToImage(b);var c=scaledCanvas(im,800);var d=c.getContext('2d').getImageData(0,0,c.width,c.height).data,k=0;for(var i=0;i<d.length;i+=4){if(d[i]<200)k++}return k>1500})()"""))
        await pg.click("#notesClose")
        # Foto mit Kommentar + Diktat
        await pg.set_input_files("#lib",IMG1); await pg.wait_for_selector(".ph")
        await pg.click(".ph"); await pg.wait_for_selector("#modal:not([hidden])")
        ok&=check("Diktierknopf im Foto-Dialog sichtbar",await pg.locator("#mDict").is_visible())
        await pg.click("#mDict"); await pg.wait_for_timeout(400)
        ok&=check("Diktat landet im Kommentar",await pg.input_value("#mNote")=="Putz abgeplatzt am Sockel",await pg.input_value("#mNote"))
        await pg.click("#mDict"); await pg.wait_for_timeout(200)
        ok&=check("Diktat lässt sich stoppen",await pg.inner_text("#mDict")=="Diktieren")
        await pg.click("#mSave"); await pg.wait_for_timeout(500)
        # --- Suche
        await pg.click("#searchBtn")
        await pg.fill("#srQ","k"); ok&=check("Ein Zeichen genügt nicht",await pg.locator("#srList .nitem").count()==0)
        await pg.fill("#srQ","kellerwand")
        ok&=check("Suche findet Notiztext",await pg.locator("#srList .nitem:has-text('Notiz')").count()==1,await pg.inner_text("#srList"))
        await pg.fill("#srQ","sockel putz"); ok&=check("Mehrere Wörter in beliebiger Reihenfolge",await pg.locator("#srList .nitem:has-text('Foto')").count()==1)
        await pg.fill("#srQ","estrich huber"); ok&=check("Suche findet Aufgabe",await pg.locator("#srList .nitem:has-text('Aufgabe')").count()==1)
        await pg.fill("#srQ","quatschbegriff"); ok&=check("Keine Treffer wird gesagt",await pg.locator("#srList .nitem").count()==0 and "Keine Treffer" in await pg.inner_text("#srList"))
        await pg.fill("#srQ","kellerwand"); await pg.click("#srList .nitem"); await pg.wait_for_selector("#noteEd:not([hidden])")
        ok&=check("Treffer öffnet die Notiz",(await pg.input_value("#ntText")).find("Kellerwand")>=0)
        await pg.click("#ntBack"); await pg.click("#notesClose")
        ok&=check("Besprechungs-Vorlage wurde nicht doppelt gespeichert",await pg.evaluate("S.notes.filter(function(n){return !n.deleted}).length")==1)
        ok&=check("Keine JS-Fehler",not errs,errs)
        await b.close()
    print("GESAMT:","OK" if ok else "FEHLER")
asyncio.run(main())
