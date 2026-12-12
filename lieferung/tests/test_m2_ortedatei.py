import asyncio, functools, json, base64
from tlib import *
# M2: fotoabgleich.js (fmRooms) laedt die Orte-Datei nur neu, wenn sie sich geaendert hat (Groesse/Datum), spaetestens nach 10 Minuten
async def main():
    serve(functools.partial(Quiet,directory=APP),8000); ok=True
    async with async_playwright() as p:
        b,ctx,pg,errs=await launch(p,1200,900)
        H={"Access-Control-Allow-Origin":"*"}
        st={"orte":{"v":1,"custom":["Keller"],"m":1},"lm":"2026-12-12T08:00:00Z","uploads":0}
        calls=[]
        def body(): return json.dumps(st["orte"])
        async def lst(route):
            d=json.loads(route.request.post_data); calls.append((d["action"],d.get("filename","")))
            if d["action"]=="files":
                if d.get("area")=="03 Notizen" and d.get("location")=="_sync":
                    raw=body(); await route.fulfill(status=200,body=json.dumps({"files":[{"name":"Orte.json","size":len(raw),"lastModified":st["lm"]}]}),headers=H)
                else: await route.fulfill(status=404,body="{}",headers=H)
            elif d["action"]=="file":
                await route.fulfill(status=200,body=json.dumps({"data":base64.b64encode(body().encode()).decode()}),headers=H)
            else: await route.fulfill(status=200,body="{}",headers=H)
        async def up(route):
            d=json.loads(route.request.post_data)
            if d["filename"]=="Orte.json":
                st["uploads"]+=1; st["orte"]=json.loads(base64.b64decode(d["data"]).decode()); st["lm"]="2026-12-12T09:%02d:00Z"%st["uploads"]
            await route.fulfill(status=200,body="{}",headers=H)
        await pg.route("**/flowlist",lst); await pg.route("**/flowup",up)
        await pg.goto("http://localhost:8000/index.html"); await pg.wait_for_selector("#chips .chip")
        await pg.evaluate("""store.set('bf_url','http://localhost:8000/flowup'); store.set('bf_key','k'); store.set('bf_lurl','http://localhost:8000/flowlist'); S.plist=['T']; S.project='T'; 0""")
        def nfile(): return len([c for c in calls if c[0]=="file" and c[1]=="Orte.json"])
        async def run():
            await pg.evaluate("remInval(); fm.rb=false; fmRooms('T'); 0")
            for _ in range(40):
                if not await pg.evaluate("fm.rb"): break
                await pg.wait_for_timeout(100)
            await pg.wait_for_timeout(200)
        await run()
        ok&=check("1. Lauf laedt die Orte-Datei",nfile()==1,calls)
        ok&=check("Ort aus Teams uebernommen",await pg.evaluate("S.custom.indexOf('Keller')>=0"))
        calls.clear(); await run(); await run()
        ok&=check("unveraenderte Datei: 2 weitere Laeufe laden sie NICHT erneut",nfile()==0,calls)
        # andere Geraet aendert die Datei (Groesse und Datum aendern sich)
        st["orte"]={"v":1,"custom":["Keller","Dachboden"],"m":2}; st["lm"]="2026-12-12T08:30:00Z"
        calls.clear(); await run()
        ok&=check("geaenderte Datei wird neu geladen",nfile()==1,calls)
        ok&=check("neuer Ort uebernommen",await pg.evaluate("S.custom.indexOf('Dachboden')>=0"))
        # gleiche Groesse, gleiches Datum (nicht erkennbar): spaetestens nach 10 Minuten
        st["orte"]={"v":1,"custom":["Keller","Dachboden"],"m":3}
        calls.clear(); await run()
        ok&=check("nicht erkennbare Aenderung: vorerst nicht geladen",nfile()==0,calls)
        await pg.evaluate("Object.keys(fm.ortC).forEach(function(k){ fm.ortC[k].t=Date.now()-601000 }); 0")
        calls.clear(); await run()
        ok&=check("nach 10 Minuten wird trotzdem neu geladen",nfile()==1,calls)
        # lokal neuer Ort -> wird hochgeladen, danach beim naechsten Lauf wieder geladen
        await pg.evaluate("S.photos.push({id:'x1',project:'T',loc:'Garage',base:'2026-12-12_080000_001',time:1,deleted:false,up:{jpg:true,json:true},vk:{jpg:true},rev:1,thumb:'data:image/gif;base64,R0lGODlhAQABAAAAACw='}); 0")
        calls.clear(); u0=st["uploads"]; await run()
        ok&=check("lokaler neuer Ort wird nach Teams geschrieben",st["uploads"]==u0+1 and "Garage" in st["orte"]["custom"],st)
        calls.clear(); await run()
        ok&=check("nach eigenem Upload wird die Datei einmal neu geladen",nfile()==1,calls)
        calls.clear(); await run()
        ok&=check("danach wieder nicht",nfile()==0,calls)
        # Schalter
        await pg.evaluate("store.set('bf_ortsigoff',true); 0"); calls.clear(); await run(); await run()
        ok&=check("Schalter bf_ortsigoff: laedt jedes Mal",nfile()==2,calls)
        ok&=check("keine JS-Fehler",not errs,errs)
        await b.close()
    print("GESAMT:","OK" if ok else "FEHLER")
asyncio.run(main())
