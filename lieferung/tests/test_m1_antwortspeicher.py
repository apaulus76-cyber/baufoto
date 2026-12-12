import asyncio, functools, json
from tlib import *
# M1: Antwort-Speicher fuer "files" in remote.js (remCall)
async def main():
    serve(functools.partial(Quiet,directory=APP),8000); ok=True
    async with async_playwright() as p:
        b,ctx,pg,errs=await launch(p,1200,900)
        H={"Access-Control-Allow-Origin":"*"}
        calls=[]; state={"files":["a.json"],"mode":"ok"}
        async def lst(route):
            d=json.loads(route.request.post_data)
            calls.append((d["action"],d.get("area",""),d.get("location","")))
            if d["action"]=="files":
                if state["mode"]=="500": await route.fulfill(status=500,body="{}",headers=H)
                elif state["mode"]=="404": await route.fulfill(status=404,body="{}",headers=H)
                else: await route.fulfill(status=200,body=json.dumps({"files":[{"name":n,"size":10} for n in state["files"]]}),headers=H)
            elif d["action"]=="delete":
                if d["filename"] in state["files"]: state["files"].remove(d["filename"])
                await route.fulfill(status=200,body="{}",headers=H)
            else: await route.fulfill(status=200,body="{}",headers=H)
        async def up(route):
            d=json.loads(route.request.post_data); state["files"].append(d["filename"])
            await route.fulfill(status=200,body="{}",headers=H)
        await pg.route("**/flowlist",lst); await pg.route("**/flowup",up)
        await pg.goto("http://localhost:8000/index.html"); await pg.wait_for_selector("#chips .chip")
        await pg.evaluate("""store.set('bf_url','http://localhost:8000/flowup'); store.set('bf_key','k'); store.set('bf_lurl','http://localhost:8000/flowlist'); S.plist=['T']; S.project='T'; 0""")
        def n(): return len([c for c in calls if c[0]=="files"])
        F="remCall({action:'files',project:'T',location:'Flur'})"
        # 1. drei gleiche Anfragen (gleichzeitig und nacheinander) -> 1 Flow-Aufruf
        r=await pg.evaluate("Promise.all(["+F+","+F+"]).then(function(a){return a.map(function(x){return x.files.length})})")
        r2=await pg.evaluate(F+".then(function(x){return x.files.length})")
        ok&=check("3 gleiche Anfragen -> 1 Flow-Aufruf",n()==1 and r==[1,1] and r2==1,(n(),r,r2))
        # Antwort darf von aussen nicht den Speicher veraendern
        await pg.evaluate(F+".then(function(x){ x.files.push({name:'boese'}) })")
        r3=await pg.evaluate(F+".then(function(x){return x.files.length})")
        ok&=check("Speicher liefert Kopien (Aenderung am Ergebnis wirkt nicht)",r3==1,r3)
        # 2. beide Pfadformen -> gleicher Schluessel
        calls.clear()
        await pg.evaluate("remCall({action:'files',project:'T',location:'_sync',area:'03 Notizen'})")
        await pg.evaluate("remCall({action:'files',project:'T',location:'',area:'03 Notizen/_sync'})")
        ok&=check("Pfadformen '03 Notizen'+'_sync' und '03 Notizen/_sync' -> 1 Aufruf",n()==1,calls)
        # anderer Ort -> eigener Aufruf
        calls.clear(); await pg.evaluate("remCall({action:'files',project:'T',location:'Bad'})")
        ok&=check("anderer Ort wird extra abgefragt",n()==1,calls)
        # 3. nach eigenem Upload frische Liste
        calls.clear()
        st=await pg.evaluate("sendFile(getCfg(),{project:'T',location:'Flur',filename:'neu.json',data:'e30='},5000).then(function(r){return r})")
        calls.clear()
        r=await pg.evaluate(F+".then(function(x){return x.files.map(function(f){return f.name})})")
        ok&=check("nach eigenem Upload frische Liste mit neuer Datei",'neu.json' in r and n()==1,(st,r,calls))
        # Upload eines anderen Ortes macht auch die Liste dieses Projekts ungueltig (sicherer Weg)
        # 4. nach Loeschen frische Liste
        await pg.evaluate(F)  # fuellt Speicher
        calls.clear(); await pg.evaluate("remCall({action:'delete',project:'T',location:'Flur',filename:'neu.json'})")
        r=await pg.evaluate(F+".then(function(x){return x.files.map(function(f){return f.name})})")
        ok&=check("nach Loeschen frische Liste ohne die Datei",'neu.json' not in r,r)
        # 5. Fehler und 404 werden nicht gespeichert
        state["mode"]="500"; calls.clear()
        e1=await pg.evaluate("remCall({action:'files',project:'T',location:'Fehler'}).then(function(){return 'ok'},function(e){return 'err'})")
        state["mode"]="ok"
        r=await pg.evaluate("remCall({action:'files',project:'T',location:'Fehler'}).then(function(x){return 'ok'+x.files.length},function(e){return 'err'})")
        ok&=check("Fehler (500) wird nicht gespeichert: naechste Anfrage geht an den Flow",e1=="err" and r.startswith("ok") and n()==2,(e1,r,calls))
        state["mode"]="404"; calls.clear()
        e1=await pg.evaluate("remCall({action:'files',project:'T',location:'Leer'}).then(function(){return 'ok'},function(e){return e.code})")
        state["mode"]="ok"
        r=await pg.evaluate("remCall({action:'files',project:'T',location:'Leer'}).then(function(x){return 'ok'},function(e){return e.code})")
        ok&=check("404 wird nicht gespeichert",e1==404 and r=="ok" and n()==2,(e1,r,calls))
        # 6. Ablauf nach 15 s
        await pg.evaluate("remC.d[Object.keys(remC.d)[0]].t=Date.now()-4000; 0")
        # alle Eintraege alt machen
        await pg.evaluate("Object.keys(remC.d).forEach(function(k){ remC.d[k].t=Date.now()-4000 }); 0")
        calls.clear(); await pg.evaluate(F)
        ok&=check("nach 3 s wird neu abgefragt",n()==1,calls)
        # 7. Nachweis nach Upload (vrList) umgeht den Speicher
        await pg.evaluate(F); calls.clear()
        await pg.evaluate("vrList('T','Flur','')")
        ok&=check("vrList (Nachweis) fragt immer frisch",n()==1,calls)
        # 8. Schalter
        await pg.evaluate("store.set('bf_remcacheoff',true); 0"); calls.clear()
        for _ in range(3): await pg.evaluate(F)
        ok&=check("Schalter bf_remcacheoff: 3 Anfragen -> 3 Flow-Aufrufe",n()==3,calls)
        await pg.evaluate("store.set('bf_remcacheoff',false); 0")
        # 8b. ausdruecklich angestossener Abgleich leert den Speicher (Huelle um *Sync(true))
        await pg.evaluate(F); k1=await pg.evaluate("Object.keys(remC.d).length")
        await pg.evaluate("ksSync(true); 0"); k2=await pg.evaluate("Object.keys(remC.d).length")
        await pg.evaluate(F); await pg.evaluate("ksSync(false); 0"); k3=await pg.evaluate("Object.keys(remC.d).length")
        ok&=check("ksSync(true) leert den Speicher, ksSync(false) nicht",k1>0 and k2==0 and k3>0,(k1,k2,k3))
        # 9. anderes Projekt teilt keinen Schluessel
        calls.clear(); await pg.evaluate("remCall({action:'files',project:'T2',location:'Flur'})")
        ok&=check("anderes Projekt: eigener Aufruf",n()==1,calls)
        ok&=check("keine JS-Fehler",not errs,errs)
        await b.close()
    print("GESAMT:","OK" if ok else "FEHLER")
asyncio.run(main())
