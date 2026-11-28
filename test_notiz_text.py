import asyncio, functools, struct
from tlib import *
FAKE='''window.SpeechRecognition=window.webkitSpeechRecognition=function(){var t=this;this.start=function(){setTimeout(function(){t.onresult({resultIndex:0,results:[Object.assign([{transcript:'Material kommt Montag'}],{isFinal:true})]})},50)};this.stop=function(){}};
window.HandwritingStroke=function(){this.p=[];this.addPoint=function(q){this.p.push(q)}};
navigator.createHandwritingRecognizer=async function(c){return {startDrawing:function(){var st=[];return {addStroke:function(s){st.push(s)},getPrediction:async function(){return [{text:"Raum 4 fehlt, "+st.length+" Striche"}]},clear:function(){}}},finish:function(){}}};'''
async def main():
    serve(functools.partial(Quiet,directory=APP),8000); serve(Flow,8001)
    ok=True
    async with async_playwright() as p:
        b,ctx,pg,errs=await launch(p,820,1100)
        await ctx.add_init_script(FAKE); await ctx.grant_permissions(["clipboard-read","clipboard-write"])
        await pg.goto("http://localhost:8000/index.html"); await pg.wait_for_selector("#chips .chip")
        await pg.click("#settingsBtn"); await pg.fill("#cfgUrl","http://127.0.0.1:8001/flow"); await pg.fill("#cfgListUrl","http://127.0.0.1:8001/list"); await pg.fill("#cfgKey",KEY); await pg.click("#cfgSave"); await pg.wait_for_timeout(600); await pg.click("#cfgClose")
        await pg.click("#projBtn"); await pg.click('#projList button[data-p="Testprojekt"]')
        await pg.click("#notesBtn"); await pg.click("#noteNew"); await pg.click('#tplModal button[data-t=""]'); await pg.wait_for_selector("#noteEd:not([hidden])")
        async def stroke(y):
            cb=await pg.locator("#ntCv").bounding_box()
            await pg.mouse.move(cb["x"]+cb["width"]*.1,cb["y"]+cb["height"]*y); await pg.mouse.down(); await pg.mouse.move(cb["x"]+cb["width"]*.6,cb["y"]+cb["height"]*y,steps=6); await pg.mouse.up()
        await stroke(.1); await pg.click("#ntAdd"); await stroke(.1)
        await pg.click("#ntCop summary")
        ok&=check("Erkennen-Knopf sichtbar (Browser kann es)",await pg.is_visible("#ntRec"))
        await pg.press("#ntText","End"); await pg.type("#ntText","Tippen geht. ")
        await pg.click("#ntDict"); await pg.wait_for_timeout(300); await pg.click("#ntDict")
        t0=await pg.input_value("#ntText"); ok&=check("Tastatur + Diktat im Feld","Tippen geht." in t0 and "Material kommt Montag" in t0,t0)
        await pg.fill("#ntText","")
        await pg.click("#ntRec"); await pg.wait_for_timeout(500)
        t=await pg.input_value("#ntText"); ok&=check("erkannter Text im Feld","Raum 4 fehlt" in t and t.count("\n")==1,t)
        await pg.fill("#ntText",t+"\nTermin 02.12.")
        await pg.click("#ntCopyTxt"); await pg.wait_for_timeout(300)
        c=await pg.evaluate("navigator.clipboard.readText()")
        ok&=check("Text + Anweisung kopiert","NUR gültiges JSON" in c and "Termin 02.12." in c and "<hier" not in c,c[-80:])
        await pg.click("#ntCopyAll"); await pg.wait_for_timeout(1500)
        r=await pg.evaluate("""navigator.clipboard.read().then(async i=>{const b=await i[0].getType('image/png');const im=await createImageBitmap(b);return [im.width,im.height]})""")
        ok&=check("ganze Notiz = 2 Seiten in einem Bild",r[1]>2*r[0]*1.4 and r[1]<2.1*r[0]*1.42+20,r)
        await pg.click("#ntDone"); await pg.wait_for_timeout(2500)
        import json,base64
        js=[k for k in FILES if k[3].startswith("Verknuepfung")]
        m=json.loads(base64.b64decode(FILES[js[-1]])) if js else {}
        ok&=check("Text in Verknuepfung.json","Termin 02.12." in m.get("text",""),m.get("text"))
        await pg.click("#notesBtn") if False else None
        ok&=check("keine JS-Fehler",not errs,errs)
        await b.close()
    print("GESAMT:","OK" if ok else "FEHLER")
asyncio.run(main())
