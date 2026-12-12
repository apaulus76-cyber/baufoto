import asyncio, functools, json
from tlib import *
# M10 (V1): Zwei Geraete aendern die Aufgabenliste gleichzeitig; beide laden dieselbe Revision hoch -> der Flow antwortet 409.
# Erwartung: am Ende stehen auf beiden Geraeten UND in der hoechsten Revision in Teams beide Aenderungen.
async def until(pg,expr,sec=20):
    for _ in range(sec*4):
        if await pg.evaluate(expr): return True
        await pg.wait_for_timeout(250)
    return False
async def setup(pg):
    await pg.goto("http://localhost:8000/index.html"); await pg.wait_for_selector("#chips .chip")
    await pg.click("#settingsBtn"); await pg.fill("#cfgUrl","http://127.0.0.1:8001/flow"); await pg.fill("#cfgListUrl","http://127.0.0.1:8001/list"); await pg.fill("#cfgKey",KEY); await pg.click("#cfgSave"); await pg.wait_for_timeout(600); await pg.click("#cfgClose")
    await pg.click("#projBtn"); await pg.click('#projList button[data-p="Testprojekt"]'); await pg.wait_for_timeout(600)
    await pg.evaluate("store.set('bf_tkdelay',0); 0")
def revs(): return sorted(int(k[3][len("Aufgaben_r"):-5]) for k in FILES if k[3].startswith("Aufgaben_r") and k[3].endswith(".json"))
def newest_tasks():
    r=revs()
    if not r: return []
    import base64
    d=json.loads(base64.b64decode(FILES[[k for k in FILES if k[3]=="Aufgaben_r%d.json"%r[-1]][0]]).decode())
    return [t["was"] for t in d["tasks"] if not t.get("del")]
async def names(pg): return await pg.evaluate("tkList('Testprojekt').map(function(t){return t.was}).sort()")
async def main():
    serve(functools.partial(Quiet,directory=APP),8000); serve(Flow,8001)
    ok=True
    async with async_playwright() as p:
        a,ca,pa,ea=await launch(p,1000,900); b,cb,pb,eb=await launch(p,1100,900)
        await setup(pa); await setup(pb)
        # Ausgangsstand: gemeinsame Aufgabe "Basis", beide kennen Revision 1
        await pa.evaluate("tkAdd('Testprojekt',{was:'Basis'}); 0"); await pa.evaluate("pump(); 0")
        ok&=check("A: Basis-Revision in Teams",await until(pa,"(tkData('Testprojekt').upVer||0)>=(tkData('Testprojekt').ver||0)") and len(revs())>=1,revs())
        await pb.evaluate("tkSync(true); 0"); ok&=check("B holt die Basis",await until(pb,"tkList('Testprojekt').length===1"))
        # beide aendern gleichzeitig, ohne dazwischen abzugleichen (Auto-Abgleich anhalten)
        for pg in (pa,pb): await pg.evaluate("window.tkSync=function(){return Promise.resolve()}; 0")
        await pa.evaluate("tkAdd('Testprojekt',{was:'Nur A'}); 0"); await pb.evaluate("tkAdd('Testprojekt',{was:'Nur B'}); 0")
        r0=len(revs())
        # beide laden jetzt gleichzeitig hoch -> dieselbe Revision, einer bekommt 409
        await asyncio.gather(pa.evaluate("pump(); 0"),pb.evaluate("pump(); 0"))
        await pa.wait_for_timeout(4000)
        print("Revisionen nach gleichzeitigem Upload:",revs(),"A.rev",await pa.evaluate("tkData('Testprojekt').rev"),"B.rev",await pb.evaluate("tkData('Testprojekt').rev"))
        # Abgleich wieder einschalten und mehrere Runden laufen lassen
        for pg in (pa,pb): await pg.evaluate("location.reload()"); await pg.wait_for_selector("#chips .chip"); await pg.wait_for_timeout(800)
        for _ in range(4):
            for pg in (pa,pb):
                await pg.evaluate("tkSync(true); 0"); await pg.wait_for_timeout(1500); await pg.evaluate("pump(); 0"); await pg.wait_for_timeout(1500)
        na,nb=await names(pa),await names(pb); nt=sorted(newest_tasks())
        print("A:",na,"B:",nb,"Teams (hoechste Revision):",nt,"Revisionen:",revs())
        ok&=check("Gerät A hat beide Aufgaben",set(["Basis","Nur A","Nur B"])<=set(na),na)
        ok&=check("Gerät B hat beide Aufgaben",set(["Basis","Nur A","Nur B"])<=set(nb),nb)
        ok&=check("hoechste Revision in Teams enthaelt alle drei",set(["Basis","Nur A","Nur B"])<=set(nt),nt)
        ok&=check("keine JS-Fehler A/B",not ea and not eb,(ea,eb))
        await a.close(); await b.close()
    print("GESAMT:","OK" if ok else "FEHLER")
asyncio.run(main())
