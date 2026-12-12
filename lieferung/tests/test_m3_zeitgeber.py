import asyncio, functools
from tlib import *
# M3: schnelle Zeitgeber nur bei Bedarf (core.js bfTick, sitzung.js, besprechung.js, tag.js, v06.js)
async def main():
    serve(functools.partial(Quiet,directory=APP),8000); ok=True
    async with async_playwright() as p:
        b,ctx,pg,errs=await launch(p,1200,900)
        await pg.goto("http://localhost:8000/index.html"); await pg.wait_for_selector("#chips .chip")
        await pg.evaluate("S.plist=['T']; S.project='T'; S.projects=['T']; 0")
        # 1. bfTick: im Leerlauf kaum Aufrufe, bei Bedarf schnell
        r=await pg.evaluate("""new Promise(function(res){ window.N1=0; window.A1=false; bfTick('t1',function(){ N1++ },50,400,function(){ return A1 });
          setTimeout(function(){ var idle=N1; A1=true; setTimeout(function(){ res([idle,N1]) },1500) },1000) })""")
        ok&=check("bfTick: im Leerlauf keine Aufrufe von fn",r[0]==0,r)
        ok&=check("bfTick: nach Bedarf laeuft fn schnell (>=15 Aufrufe in 1,5 s)",r[1]>=15,r)
        # 2. Schalter bringt den alten festen Takt zurueck
        await pg.evaluate("store.set('bf_t2off',true); 0")
        n=await pg.evaluate("new Promise(function(res){ window.N2=0; bfTick('t2',function(){ N2++ },50,400,function(){ return false }); setTimeout(function(){ res(N2) },1000) })")
        ok&=check("Schalter bf_<name>off: fester Takt trotz act()=false",n>=10,n)
        # 3. Besprechung (sitzung.js): mtRender im Leerlauf nicht im Takt, bei laufender Besprechung schon
        await pg.evaluate("window.MR=0; var o=mtRender; mtRender=function(){ MR++; return o.apply(this,arguments) }; 0")
        await pg.wait_for_timeout(4000); idle=await pg.evaluate("MR")
        ok&=check("Besprechung aus: mtRender laeuft nicht im 500-ms-Takt (<=2 in 4 s)",idle<=2,idle)
        await pg.evaluate("mt.on=true; mt.start=Date.now(); 0"); await pg.evaluate("MR=0"); await pg.wait_for_timeout(4000); act=await pg.evaluate("MR")
        ok&=check("Besprechung laeuft: mtRender im Takt (>=5 in 4 s)",act>=5,act)
        await pg.evaluate("mt.on=false; mt.peek=true; 0"); await pg.wait_for_timeout(3800)
        ok&=check("Spickzettel offen ohne Panel: peek wird wieder zurueckgesetzt",await pg.evaluate("mt.peek===false"))
        # 4. Notiz-Editor: Umschalter folgt sofort, sobald der Editor sichtbar wird
        await pg.evaluate("document.getElementById('noteEd').hidden=false; document.getElementById('ntTx').setAttribute('aria-pressed','true'); 0")
        await pg.wait_for_timeout(1000)
        st=await pg.evaluate("(function(){var t=document.querySelector('#noteEd [data-bsm=tx]'); return t?t.getAttribute('aria-pressed'):'keine Leiste'})()")
        ok&=check("Notiz-Editor offen: Umschalter zeigt Text-Modus",st=="true",st)
        await pg.evaluate("document.getElementById('ntTx').setAttribute('aria-pressed','false'); 0"); await pg.wait_for_timeout(1000)
        st=await pg.evaluate("(function(){var t=document.querySelector('#noteEd [data-bsm=tx]'); return t?t.getAttribute('aria-pressed'):'keine Leiste'})()")
        ok&=check("Notiz-Editor offen: Umschalter folgt weiter dem Zustand",st=="false",st)
        await pg.evaluate("document.getElementById('noteEd').hidden=true; 0")
        # 5. tag.js: Schnellzugriff-Kachel verschwindet sofort, wenn ein Dialog aufgeht
        await pg.evaluate("window.TV=null; 0")
        vis0=await pg.evaluate("(function(){var t=document.getElementById('qkTab'); return t?getComputedStyle(t).display:'keine Kachel'})()")
        await pg.evaluate("var m=document.getElementById('csDlg'); if(m) m.hidden=false; 0"); await pg.wait_for_timeout(400)
        vis1=await pg.evaluate("(function(){var t=document.getElementById('qkTab'); return t?getComputedStyle(t).display:'keine Kachel'})()")
        ok&=check("Dialog auf: Kachel ist nach 400 ms weg (vorher %s)"%vis0,vis1=="none" or vis0=="keine Kachel",(vis0,vis1))
        await pg.evaluate("var m=document.getElementById('csDlg'); if(m) m.hidden=true; 0")
        # 6. Zeit-Uhr auf der Startseite: nach "Zeit starten" sofort wach, tickt danach weiter
        await pg.evaluate("localStorage.setItem('baulog_design','d')"); await pg.reload(); await pg.wait_for_selector("#chips .chip",state="attached"); await pg.wait_for_timeout(800)
        await pg.evaluate("$('navStart')&&$('navStart').click()"); await pg.wait_for_timeout(300)
        await pg.click("#startView [data-v6a=ztgo]"); await pg.wait_for_timeout(1500)
        t1=await pg.inner_text("#v6ZtT"); await pg.wait_for_timeout(2500); t2=await pg.inner_text("#v6ZtT")
        ok&=check("Zeitkachel: Uhr tickt direkt nach dem Start (%s -> %s)"%(t1,t2),t1!=t2 and t2>t1,(t1,t2))
        await pg.evaluate("var r=store.get('bf_ztrun'); r.s-=5*60000; store.set('bf_ztrun',r)"); await pg.wait_for_timeout(1500)
        t3=await pg.inner_text("#v6ZtT"); ok&=check("Uhr folgt der Zeit (0:05:..)",t3.startswith("0:05:"),t3)
        await pg.click("#startView [data-v6a=ztstop]")
        ok&=check("keine JS-Fehler",not errs,errs)
        await b.close()
    print("GESAMT:","OK" if ok else "FEHLER")
asyncio.run(main())
