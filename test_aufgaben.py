import asyncio, functools, json, base64, zipfile, io, os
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
def tkfiles(): return sorted([(int(k[3][10:-5]),json.loads(base64.b64decode(v))) for k,v in FILES.items() if k[1]=="Aufgaben"],key=lambda x:x[0])
async def add(pg,was,wer,bis):
    await pg.fill("#tkWas",was); await pg.fill("#tkWer",wer); await pg.fill("#tkBis",bis); await pg.click("#tkAdd")
JS=json.dumps({"projekt":"Testprojekt","art":"Baustellenbesuch","datum":"25.11.2026","uhrzeit":"09:30","anlass":"Besprechung","strasse":"Musterstr. 1","plz_ort":"94032 Passau","bauabschnitt":"BA 1","ansprechpartner":"Herr Test","status":"Entwurf","bautenstand":"Stand ok.",
 "teilnehmer":[{"name":"Paulus","firma":"Henry Schein","funktion":"Montageleiter"}],"punkte":[{"thema":"Material","status":"offen","inhalt":"fehlt","verantwortlich":"Paulus","bis":"02.12.2026","abb":""}],
 "aufgaben":[{"was":"Neue Aufgabe aus dem Protokoll","wer":"Schmidt","bis":"20.12.2026","status":"offen"},{"was":"Brandschutzklappe prüfen","wer":"Müller","bis":"15.12.2026","status":"erledigt"}],
 "bilder":[],"naechster_termin":"02.12.2026","verteiler":[]},ensure_ascii=False)
async def main():
    serve(functools.partial(Quiet,directory=APP),8000); serve(Flow,8001)
    ok=True
    async with async_playwright() as p:
        b,ctx,pg,errs=await launch(p,500,900); await setup(pg)
        ok&=check("Ohne Aufgaben keine Leiste",await pg.locator("#taskBar").is_hidden())
        await pg.click("#tasksBtn"); await pg.wait_for_selector("#tasks:not([hidden])")
        await add(pg,"Brandschutzklappe prüfen","Müller","2026-12-15")
        await add(pg,"Muster alt","Meier","2020-01-01")
        await add(pg,"Muster alt","Meier","2020-01-01")
        ok&=check("2 Aufgaben, Doppelte werden nicht doppelt angelegt",await pg.locator("#tkList .trow").count()==2,await pg.inner_text("#tkList"))
        ok&=check("Überfällige markiert",await pg.locator("#tkList .trow.late").count()==1 and "überfällig" in await pg.inner_text("#tkList .trow.late"))
        ok&=check("Älteste Frist steht oben",(await pg.inner_text("#tkList .trow >> nth=0")).startswith("Muster alt"))
        await pg.click("#tkClose")
        ok&=check("Aufgaben-Leiste zeigt 2, 1 überfällig",(await pg.locator("#taskBar").is_visible()) and "2" in await pg.inner_text("#taskBar") and "1 überfällig" in await pg.inner_text("#taskBar"),await pg.inner_text("#taskBar"))
        ok&=check("Aufgabenliste im Team",await until(pg,"extraPending().n===0",20) and len(tkfiles())>=1)
        await pg.click("#taskBar"); await pg.select_option("#tkList .trow:has-text('Muster alt') select.tst","erledigt")
        ok&=check("Erledigte verschwinden aus der Liste",await pg.locator("#tkList .trow").count()==1)
        await pg.check("#tkDone"); ok&=check("… und lassen sich einblenden",await pg.locator("#tkList .trow.done").count()==1)
        await pg.uncheck("#tkDone")
        # bearbeiten
        await pg.click("#tkList .ttxt"); ok&=check("Bearbeiten füllt das Formular",await pg.input_value("#tkWas")=="Brandschutzklappe prüfen" and await pg.input_value("#tkBis")=="2026-12-15")
        await pg.fill("#tkWer","Müller GmbH"); await pg.click("#tkAdd")
        ok&=check("Änderung gespeichert",await pg.evaluate("tkList(S.project).filter(function(t){return t.was==='Brandschutzklappe prüfen'})[0].wer")=="Müller GmbH")
        ok&=check("Hochgeladen mit neuer Revision",await until(pg,"extraPending().n===0",20) and tkfiles()[-1][0]>=2)
        last=tkfiles()[-1][1]; ok&=check("Datei enthält beide Aufgaben mit Status",len(last["tasks"])==2 and sorted(t["status"] for t in last["tasks"])==["erledigt","offen"],last)
        # Zweites Gerät
        b2,ctx2,pg2,errs2=await launch(p,500,900); await setup(pg2)
        await pg2.click("#tasksBtn")
        ok&=check("Gerät B holt die Aufgaben",await until(pg2,"tkList(S.project).length===2",20))
        ok&=check("Leiste auf B",await pg2.locator("#taskBar").is_visible() or await pg2.evaluate("!document.getElementById('tasks').hidden"))
        await add(pg2,"Von Gerät B","Schmidt","2026-12-30")
        ok&=check("B lädt hoch",await until(pg2,"extraPending().n===0",20))
        await pg.click("#tkSync"); ok&=check("A bekommt Aufgabe von B",await until(pg,"tkList(S.project).length===3",20))
        # Löschen mit Bestätigung
        await pg.click("#tkList .trow:has-text('Von Gerät B') [data-act=del]"); await pg.wait_for_timeout(200)
        ok&=check("Löschen braucht zweiten Tipp",await pg.locator("#tkList .trow:has-text('Von Gerät B')").count()==1)
        await pg.click("#tkList .trow:has-text('Von Gerät B') [data-act=del]"); await pg.wait_for_timeout(300)
        ok&=check("Aufgabe gelöscht",await pg.locator("#tkList .trow:has-text('Von Gerät B')").count()==0)
        await add(pg,"Nur in der Liste","Huber","2026-12-18")
        await pg.click("#tkClose")
        # Protokoll
        await pg.click("#protBtn"); await pg.wait_for_selector("#protModal:not([hidden])")
        ok&=check("Protokoll zeigt offene Aufgaben der Liste",await pg.inner_text("#protTkN")=="2" and "Brandschutzklappe" in await pg.inner_text("#protTkList"),await pg.inner_text("#protTkList"))
        await pg.evaluate("navigator.clipboard.writeText=function(t){window.__clip=t;return Promise.resolve()}")
        await pg.click("#protPrompt"); await pg.wait_for_timeout(300)
        clip=await pg.evaluate("window.__clip||''")
        ok&=check("Copilot-Anweisung enthält bisherige offene Aufgaben",("BISHERIGE OFFENE AUFGABEN" in clip) and "Brandschutzklappe prüfen" in clip and "Müller GmbH" in clip,clip[-300:])
        await pg.fill("#protJson",JS); await pg.click("#protCheck"); await pg.wait_for_timeout(1200)
        ok&=check("Info zählt Aufgaben inkl. Liste",("2 Aufgaben" in await pg.inner_text("#protInfo")) or ("3 Aufgaben" in await pg.inner_text("#protInfo")),await pg.inner_text("#protInfo"))
        await pg.click("#protUp"); 
        ok&=check("Protokoll abgelegt",await until(pg,"/Abgelegt/.test(document.getElementById('protMsg').textContent)",20),await pg.inner_text("#protMsg"))
        path=TMP+"/prot_tk.docx"; v=[v for k,v in FILES.items() if k[1]=="Protokolle"][0]; open(path,"wb").write(base64.b64decode(v))
        import docx
        dd=docx.Document(path); cells="\n".join(c.text for t in dd.tables for r in t.rows for c in r.cells)
        ok&=check("Word-Datei enthält Aufgaben aus JSON",("Neue Aufgabe aus dem Protokoll" in cells),cells[-400:])
        ok&=check("Offene Aufgabe nur aus der Liste landet im Word-Protokoll",("Nur in der Liste" in cells) and ("Huber" in cells),cells[-500:])
        ok&=check("Aufgabe aus dem Protokoll in der Liste",await pg.evaluate("tkList(S.project).some(function(t){return t.was==='Neue Aufgabe aus dem Protokoll'&&t.wer==='Schmidt'&&t.status==='offen'})"))
        ok&=check("Erledigt aus dem Protokoll setzt den Status",await pg.evaluate("tkList(S.project).filter(function(t){return t.was==='Brandschutzklappe prüfen'})[0].status")=="erledigt")
        ok&=check("Meldung nennt Übernahme",("Aufgabe(n) in die Aufgabenliste" in await pg.inner_text("#protMsg")),await pg.inner_text("#protMsg"))
        # Vorlage Besprechung zeigt offene Punkte
        await pg.click("#protClose")
        ok&=check("Keine JS-Fehler A",not errs,errs); ok&=check("Keine JS-Fehler B",not errs2,errs2)
        await b.close(); await b2.close()
    print("GESAMT:","OK" if ok else "FEHLER")
asyncio.run(main())
