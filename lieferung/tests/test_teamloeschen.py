import asyncio, functools, json, base64
from tlib import *
async def main():
    serve(functools.partial(Quiet,directory=APP),8000); ok=True
    async with async_playwright() as p:
        b,ctx,pg,errs=await launch(p,1200,900)
        H={"Access-Control-Allow-Origin":"*"}
        team={"Flur":["2026-12-01_100000_001.jpg","2026-12-01_100000_001.json","2026-12-01_100000_002.jpg"]}
        dels=[]
        async def lst(route):
            d=json.loads(route.request.post_data)
            if d["action"]=="files":
                if d["location"] in team: await route.fulfill(status=200,body=json.dumps({"files":[{"name":n,"size":10} for n in team[d["location"]]]}),headers=H)
                else: await route.fulfill(status=404,body="{}",headers=H)
            elif d["action"]=="delete":
                dels.append(d["filename"]); team[d["location"]].remove(d["filename"]); await route.fulfill(status=200,body="{}",headers=H)
        await pg.route("**/flowlist",lst)
        await pg.goto("http://localhost:8000/index.html"); await pg.wait_for_selector("#chips .chip")
        await pg.evaluate("""store.set('bf_url','http://localhost:8000/flowup'); store.set('bf_key','k'); store.set('bf_lurl','http://localhost:8000/flowlist'); S.plist=['T']; S.project='T'; S.custom=['Flur'];
          [1,2].forEach(function(n){ S.photos.push({id:'p'+n,project:'T',loc:'Flur',base:'2026-12-01_100000_00'+n,time:1,up:{jpg:true,json:true},vk:{jpg:true},rev:1,blob:new Blob(['x'],{type:'image/jpeg'}),thumb:'data:image/gif;base64,R0lGODlhAQABAAAAACw='}) })""")
        # Foto 1 wird in Teams gelöscht -> Foto 2 bleibt
        await pg.evaluate("openModal(S.photos[0])"); await pg.wait_for_timeout(300)
        vis=await pg.evaluate("!$('mDelTeam').hidden"); ok&=check("Knopf sichtbar bei Foto in Teams",vis,vis)
        await pg.click("#mDelTeam"); await pg.click("#mDelTeam")
        for _ in range(30):
            if len(dels)>=2: break
            await pg.wait_for_timeout(200)
        ok&=check("jpg und json gelöscht",sorted(dels)==["2026-12-01_100000_001.jpg","2026-12-01_100000_001.json"],dels)
        n=await pg.evaluate("S.photos.length"); ok&=check("lokal entfernt, 1 übrig",n==1,n)
        # anderes Gerät: Foto 2 wird in Teams gelöscht -> beim Abgleich entfernt
        team["Flur"].clear()
        await pg.evaluate("tp.last=0; tp.full=0; tpSync(true)"); await pg.wait_for_timeout(2500)
        n=await pg.evaluate("S.photos.length"); ok&=check("Abgleich entfernt Foto, das in Teams fehlt",n==0,n)
        # Sicherung: Projektordner nicht gefunden (404) -> nichts löschen
        await pg.evaluate("S.photos.push({id:'p9',project:'T',loc:'Labor',base:'2026-12-01_100000_009',time:1,up:{jpg:true,json:true},vk:{jpg:true},rev:1,thumb:'x'}); tp.last=0; tp.full=0; tpSync(true)"); await pg.wait_for_timeout(2500)
        n=await pg.evaluate("S.photos.length"); ok&=check("bei 404 wird nichts gelöscht",n==1,n)
        ok&=check("keine JS-Fehler",not errs,errs); await b.close()
    print("GESAMT:","OK" if ok else "FEHLER")
asyncio.run(main())
