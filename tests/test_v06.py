import asyncio, functools, os
os.environ["BL_DESIGN"]="d"
from tlib import *
SEED="""(async function(){
  S.project='Dentalpraxis';
  function cv(col){ var c=document.createElement('canvas'); c.width=400;c.height=300; var x=c.getContext('2d'); x.fillStyle=col; x.fillRect(0,0,400,300); return c }
  function blob(c){ return new Promise(function(r){ c.toBlob(r,'image/jpeg',.8) }) }
  var now=Date.now(), B=await blob(cv('#8a8'));
  function ph(i,loc,t,n,up){ return {id:'f'+i,project:'Dentalpraxis',loc:loc,time:t,base:'b'+i,note:n||'',thumb:cv('#88a').toDataURL('image/jpeg',.7),blob:B,up:{jpg:up!==false,json:up!==false},dims:[]} }
  S.photos=[ph(1,'Hygiene',now,'Wasseranschluss'),ph(2,'Hygiene',now-1000,'Steri'),ph(3,'Labor',now-2000,'',true),ph(4,'Technik',now-3000,'x',false)];
  var d=tkData('Dentalpraxis'); d.list=[{id:'t1',was:'Netzwerk prüfen',wer:'Elektro Müller',bis:'2026-12-10',status:'offen',m:now},{id:'t2',was:'Elektro abstimmen',wer:'Schmidt',status:'offen',m:now-1},{id:'t3',was:'Boden liefern',wer:'X',status:'erledigt',m:now-3}]; tkWrite('Dentalpraxis',d);
  renderAll(); })()"""
async def vis(pg,sel): return await pg.evaluate("(s)=>{var e=document.querySelector(s); return !!e&&e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden'&&getComputedStyle(e).display!=='none'}",sel)
async def main():
    serve(functools.partial(Quiet,directory=APP),8000); serve(Flow,8001); ok=True
    async with async_playwright() as p:
        # Standard ohne gespeicherte Wahl: Design 06
        b0=await p.chromium.launch(executable_path=CHROME,args=["--no-sandbox"]) if CHROME else await p.chromium.launch(args=["--no-sandbox"])
        c0=await b0.new_context(viewport={"width":1280,"height":800}); g0=await c0.new_page()
        await g0.goto("http://localhost:8000/index.html"); await g0.wait_for_selector("#rail",state="attached")
        ok&=check("Ohne gespeicherte Wahl ist Design 06 aktiv",await g0.evaluate("document.documentElement.getAttribute('data-design')")=="d")
        await b0.close()
        b,ctx,pg,errs=await launch(p,1280,800)
        await pg.goto("http://localhost:8000/index.html"); await pg.wait_for_selector("#chips .chip",state="attached")
        await pg.evaluate(SEED); await pg.wait_for_timeout(300)
        # Leiste
        ids=["navStart","navHome","tasksBtn","protBtn","floorBtn","itBtn","plansBtn","schedBtn","statBtn","projSetBtn","ovBtn","chatBtn","searchBtn","settingsBtn"]
        shown=[i for i in ids if await vis(pg,"#"+i)]
        ok&=check("Leiste zeigt alle 14 Einträge direkt (Notizen-Knopf entfällt in Design 06)",len(shown)==14,shown)
        ok&=check("Mehr-Knopf ist am Tablet/PC nicht nötig",not await vis(pg,"#navMore"))
        w=await pg.evaluate("document.getElementById('rail').getBoundingClientRect().width"); ok&=check("Leiste 84 px breit",abs(w-84)<1,w)
        hh=await pg.evaluate("document.querySelector('header').getBoundingClientRect().height"); ok&=check("Kopfzeile 56 px",abs(hh-56)<1.5,hh)
        # Start
        ok&=check("Start ist die erste Ansicht",await vis(pg,"#startView") and not await vis(pg,"#chips") and not await vis(pg,"#list") and not await vis(pg,".bar"))
        txt=await pg.inner_text("#startView")
        ok&=check("Start zeigt Schnellaktionen",all(s in txt for s in ["Foto aufnehmen","Notiz erstellen","Aufgabe anlegen"]))
        ok&=check("Start zählt offene Aufgaben und Fotos","OFFENE AUFGABEN\n2" in txt.upper().replace("\n\n","\n") or "2\n1 mit Termin" in txt, txt[:300])
        ok&=check("Start zeigt letzte Fotos, Notizen, Aufgaben und Termin",all(s.lower() in txt.lower() for s in ["Letzte Fotos","Letzte Notizen","Letzte Aufgaben","Nächster Termin","Besprechung starten","Wasseranschluss","Netzwerk prüfen"]))
        pills=await pg.inner_text("#v6pills"); ok&=check("Kopfzeile: Status",all(s in pills for s in ["Online","Uploads:","2 offene Aufgaben"]),pills)
        ok&=check("Titel Start",(await pg.inner_text("header h1")).strip()=="Start")
        ok&=check("Start in der Leiste aktiv",await pg.get_attribute("#navStart","aria-current")=="page" and await pg.get_attribute("#navHome","aria-current")!="page")
        # Fotos
        await pg.click("#navHome"); await pg.wait_for_timeout(300)
        ok&=check("Fotos: Raumauswahl sichtbar, Start weg",await vis(pg,"#chips") and not await vis(pg,"#startView") and await vis(pg,".bar"))
        g=await pg.evaluate("Array.from(document.querySelectorAll('#chips .v6grp .gl')).map(e=>e.textContent)")
        ok&=check("Gruppen Behandlung, Technik & Service, Allgemein, Eigene",g==["BEHANDLUNG","TECHNIK & SERVICE","ALLGEMEIN","EIGENE"],g)
        lab=await pg.evaluate("Array.from(document.querySelectorAll('#chips .v6grp.num .chip')).map(e=>e.textContent.trim())")
        ok&=check("Behandlung 1–5 als Zahlen",lab==["1","2","3","4","5"],lab)
        ts=await pg.evaluate("Array.from(document.querySelectorAll('#chips .v6grp')[1].querySelectorAll('.chip')).map(e=>e.getAttribute('data-loc'))")
        ok&=check("Reihenfolge Hygiene, Labor, Technik",ts==["Hygiene","Labor","Technik"],ts)
        await pg.click("#chips .chip[data-loc='Hygiene']"); await pg.wait_for_timeout(200)
        n=await pg.evaluate("document.querySelectorAll('#list button.ph').length"); ok&=check("Dieser Raum: nur 2 Fotos von Hygiene",n==2,n)
        ok&=check("Kachel Foto hinzufügen",await vis(pg,"#list .v6addtile"))
        ok&=check("Kommentarfeld nennt den Raum","Hygiene" in (await pg.get_attribute("#note","placeholder")))
        await pg.click("#list [data-v6a='all']"); await pg.wait_for_timeout(200)
        n=await pg.evaluate("document.querySelectorAll('#list button.ph').length"); ok&=check("Alle Fotos: 4 Fotos",n==4,n)
        await pg.click("#list [data-v6a='room']"); await pg.wait_for_timeout(100)
        await pg.click("#chips .chip[data-loc='Flur']"); await pg.wait_for_timeout(200)
        ok&=check("Raum ohne Foto: Hinweis und Kachel",await vis(pg,"#list .v6addtile") and "Noch kein Foto" in await pg.inner_text("#list"))
        # Mehr
        await pg.click("#schedBtn"); await pg.wait_for_timeout(500)
        ok&=check("Terminplan öffnet, Titel passt, Eintrag markiert",await vis(pg,"#sched") and (await pg.inner_text("header h1")).strip()=="Terminplan" and await pg.get_attribute("#schedBtn","aria-current")=="page")
        await pg.click("#navStart"); await pg.wait_for_timeout(500)
        ok&=check("Start schließt Fenster und zeigt Start",not await vis(pg,"#sched") and await vis(pg,"#startView"))
        # Aufgaben
        await pg.click("#startView [data-v6a='task']"); await pg.wait_for_timeout(500)
        ok&=check("Aufgabe anlegen öffnet Zwei-Spalten-Ansicht mit leerem Formular",await vis(pg,"#v6tk") and await vis(pg,"#v6tkT") and (await pg.input_value("#v6tkT"))=="")
        cols=await pg.evaluate("getComputedStyle(document.getElementById('v6tk')).gridTemplateColumns.split(' ').length"); ok&=check("zwei Spalten",cols==2,cols)
        await pg.fill("#v6tkT","Wasser prüfen"); await pg.wait_for_timeout(900)
        t=await pg.evaluate("tkList('Dentalpraxis').filter(function(t){return t.was==='Wasser prüfen'})[0]")
        ok&=check("Neue Aufgabe wird automatisch angelegt",bool(t),t)
        await pg.fill("#v6tkW","Sanitär Huber"); await pg.fill("#v6tkD","Leitung im Technikraum"); await pg.fill("#v6tkB","2026-12-15"); await pg.wait_for_timeout(900)
        t=await pg.evaluate("tkList('Dentalpraxis').filter(function(t){return t.was==='Wasser prüfen'})[0]")
        ok&=check("Wer, Beschreibung und Termin werden automatisch gespeichert",t and t["wer"]=="Sanitär Huber" and t.get("desc")=="Leitung im Technikraum" and t["bis"]=="2026-12-15",t)
        await pg.click("#v6tkR [data-k='st']:has-text('In Arbeit')"); await pg.wait_for_timeout(200)
        t=await pg.evaluate("tkList('Dentalpraxis').filter(function(t){return t.was==='Wasser prüfen'})[0]")
        ok&=check("Status per Segment",t["status"]=="in Arbeit",t)
        await pg.click("#v6tkR [data-k='addatt']"); await pg.wait_for_timeout(200)
        await pg.click(".v6pick button[data-id='f1']"); await pg.click(".v6pick [data-x='1']"); await pg.wait_for_timeout(300)
        t=await pg.evaluate("tkList('Dentalpraxis').filter(function(t){return t.was==='Wasser prüfen'})[0]")
        ok&=check("Foto als Anhang",t and t.get("att") and t["att"][0]["id"]=="f1",t)
        await pg.click("#v6tkI .it:has-text('Elektro abstimmen')"); await pg.wait_for_timeout(200)
        ok&=check("Aufgabe links wählen zeigt Details rechts",(await pg.input_value("#v6tkT"))=="Elektro abstimmen")
        await pg.fill("#v6tkQ","Netz"); await pg.wait_for_timeout(150)
        n=await pg.evaluate("document.querySelectorAll('#v6tkI .it').length"); ok&=check("Suche filtert die Liste",n==1,n)
        await pg.fill("#v6tkQ",""); await pg.click("#v6tkF [data-f='done']"); await pg.wait_for_timeout(150)
        n=await pg.evaluate("document.querySelectorAll('#v6tkI .it').length"); ok&=check("Filter Erledigt",n==1,n)
        await pg.click("#v6tkF [data-f='all']")
        await pg.click("#v6tkI .it:has-text('Wasser prüfen')"); await pg.click("#v6tkR [data-k='del']"); await pg.click("#v6tkR [data-k='del']"); await pg.wait_for_timeout(200)
        ok&=check("Löschen mit Rückfrage",not await pg.evaluate("tkList('Dentalpraxis').some(function(t){return t.was==='Wasser prüfen'})"))
        await pg.click("#v6tk [data-k='close']"); await pg.wait_for_timeout(300)
        ok&=check("Schließen",not await vis(pg,"#tasks"))
        # Pill öffnet Aufgaben
        await pg.click("#v6pills [data-v6a='tasks']"); await pg.wait_for_timeout(400); ok&=check("Pille „offene Aufgaben“ öffnet die Aufgaben",await vis(pg,"#v6tk")); await pg.click("#v6tk [data-k='close']")
        # Protokoll Live-Vorschau
        await pg.click("#protBtn"); await pg.wait_for_timeout(600)
        ok&=check("Protokoll: A4-Vorschau neben dem Formular",await vis(pg,"#v6pp") and "Besprechungsprotokoll" in await pg.inner_text("#v6pp"))
        await pg.fill("#pfAnlass","Wöchentliche Baubesprechung XY"); await pg.wait_for_timeout(500)
        ok&=check("Vorschau folgt der Eingabe sofort","Wöchentliche Baubesprechung XY" in await pg.inner_text("#v6pp"))
        await pg.click("#navStart"); await pg.wait_for_timeout(400)
        # Gespräch
        await pg.click("#startView [data-v6a='meeting']"); await pg.wait_for_timeout(900)
        ok&=check("Gespräch: Notiz-Editor mit Live-Protokoll rechts",await vis(pg,"#noteEd") and await vis(pg,"#v6lp"))
        await pg.fill("#v6lpTn","Erika Muster"); await pg.click("#v6lp [data-lp='addt']"); await pg.wait_for_timeout(300)
        ok&=check("Teilnehmer erscheint sofort im Live-Protokoll","Erika Muster" in await pg.inner_text("#v6lpP"))
        await pg.click("#v6lp [data-t='task']"); await pg.fill("#v6lpTk","Dosen setzen"); await pg.click("#v6lp [data-lp='addk']"); await pg.wait_for_timeout(300)
        ok&=check("Aufgabe aus dem Gespräch landet in der Aufgabenliste",await pg.evaluate("tkList('Dentalpraxis').some(function(t){return t.was==='Dosen setzen'})") and "Dosen setzen" in await pg.inner_text("#v6lpP"))
        await pg.click("#v6lp [data-t='prot']"); await pg.wait_for_timeout(200)
        ok&=check("Aufgabe steht im Live-Protokoll","Dosen setzen" in await pg.inner_text("#v6lpP"))
        cw=await pg.evaluate("(function(){var c=document.getElementById('ntCv').getBoundingClientRect(), l=document.getElementById('v6lp').getBoundingClientRect(); return c.right<=l.left+1})()")
        ok&=check("Notizseite ragt nicht unter das Live-Protokoll",cw)
        # Grundriss: Leiste und Kopfzeile bleiben
        await pg.evaluate("document.getElementById('ntBack').click()"); await pg.wait_for_timeout(300)
        await pg.evaluate("document.getElementById('notesClose').click()"); await pg.wait_for_timeout(300)
        await pg.click("#floorBtn"); await pg.wait_for_selector("#floors:not([hidden])"); await pg.click("#flNew"); await pg.wait_for_selector("#floorView:not([hidden])"); await pg.wait_for_timeout(500)
        gl=await pg.evaluate("(function(){var c=document.getElementById('fvCan').getBoundingClientRect(),r=document.getElementById('rail').getBoundingClientRect();return [c.left>=r.right-1, r.width, getComputedStyle(document.getElementById('rail')).display]})()")
        ok&=check("Grundriss: Leiste bleibt sichtbar, Zeichenfläche rechts davon",gl[0] and gl[1]==84 and gl[2]!="none",gl)
        dbg=[(await pg.inner_text("header h1")).strip(),await pg.get_attribute("#floorBtn","aria-current"),await pg.get_attribute("#navStart","aria-current")]
        ok&=check("Grundriss: Titel und Markierung",dbg[0]=="Grundriss" and dbg[1]=="page" and dbg[2]!="page",dbg)
        await pg.click("#fvBack"); await pg.wait_for_timeout(300); await pg.click("#navStart"); await pg.wait_for_timeout(300)
        # Design wechseln
        await pg.evaluate("document.getElementById('ntBack').click()"); await pg.wait_for_timeout(300)
        await pg.evaluate("document.getElementById('notesClose').click()"); await pg.wait_for_timeout(300)
        await pg.evaluate("var s=document.getElementById('designSel'); s.value='a'; s.dispatchEvent(new Event('change'))"); await pg.wait_for_timeout(400)
        sh=[i for i in ["plansBtn","schedBtn","statBtn","projSetBtn","ovBtn","searchBtn","settingsBtn"] if await vis(pg,"#"+i)]
        ok&=check("Design a: alle Einträge wieder in der Leiste",len(sh)==7,sh)
        ok&=check("Design a: Startseite verborgen, Fotoliste sichtbar",not await vis(pg,"#startView") and await vis(pg,"#chips"))
        ok&=check("Design a: Beschriftung Foto",(await pg.inner_text("label.shoot")).strip()=="Foto" and (await pg.inner_text("#notesBtn")).strip()=="Notizen")
        await pg.evaluate("var s=document.getElementById('designSel'); s.value='d'; s.dispatchEvent(new Event('change'))"); await pg.wait_for_timeout(400)
        ok&=check("Zurück zu Design 06",await vis(pg,"#navStart") and (await pg.inner_text("label.shoot")).strip()=="Foto aufnehmen")
        ok&=check("keine Seitenfehler",not errs,errs[:3])
        await b.close()
        # Handy
        b,ctx,pg,errs=await launch(p,390,844,True)
        await pg.goto("http://localhost:8000/index.html"); await pg.wait_for_selector("#chips .chip",state="attached")
        await pg.evaluate(SEED); await pg.wait_for_timeout(300)
        ok&=check("Handy: Start sichtbar, kein Überlauf",await vis(pg,"#startView") and await pg.evaluate("document.documentElement.scrollWidth<=window.innerWidth+1"))
        await pg.click("#navHome"); await pg.wait_for_timeout(300)
        ok&=check("Handy: Aufnahmeleiste zeigt Foto aufnehmen",await vis(pg,"label.shoot") and await pg.evaluate("document.querySelector('label.shoot').getBoundingClientRect().width>100"))
        await pg.click("#tasksBtn"); await pg.wait_for_timeout(400)
        ok&=check("Handy: Aufgabenliste einspaltig und Detail nach Antippen",await vis(pg,"#v6tkI") and not await vis(pg,"#v6tkR"))
        await pg.click("#v6tkI .it >> nth=0"); await pg.wait_for_timeout(200)
        ok&=check("Handy: Detail sichtbar, Liste weg",await vis(pg,"#v6tkR") and not await vis(pg,"#v6tkI"))
        await pg.click("#v6tkR [data-k='back']"); await pg.wait_for_timeout(200)
        ok&=check("Handy: Zurück zur Liste",await vis(pg,"#v6tkI"))
        ok&=check("Handy: keine Seitenfehler",not errs,errs[:3])
        await b.close()
    print("GESAMT:","OK" if ok else "FEHLER")
if __name__=="__main__": asyncio.run(main())
