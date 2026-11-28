import asyncio, functools, json, base64, io
from tlib import *
import sys
from PIL import Image
async def main():
    serve(functools.partial(Quiet,directory=APP),8000); serve(Flow,8001)
    ok=True
    async with async_playwright() as p:
        b,ctx,pg,errs=await launch(p)
        await pg.goto("http://localhost:8000/index.html"); await pg.wait_for_selector("#chips .chip")
        await pg.click("#settingsBtn"); await pg.fill("#cfgUrl","http://127.0.0.1:8001/flow"); await pg.fill("#cfgListUrl","http://127.0.0.1:8001/list"); await pg.fill("#cfgKey",KEY); await pg.click("#cfgSave"); await pg.wait_for_timeout(500); await pg.click("#cfgClose")
        await pg.click("#projBtn"); await pg.click('#projList button[data-p="Testprojekt"]')
        await pg.set_input_files("#lib",IMG2); await pg.wait_for_selector(".ph"); await pg.wait_for_timeout(800)
        await pg.click(".ph"); await pg.click("#mDims"); await pg.wait_for_selector("#editor:not([hidden])")
        await pg.click("#toolLoupe")
        bx=await pg.locator("#edCanvas").bounding_box()
        X=lambda f:bx["x"]+bx["width"]*f; Y=lambda f:bx["y"]+bx["height"]*f
        await pg.mouse.move(X(.42),Y(.38)); await pg.mouse.down(); await pg.mouse.move(X(.58),Y(.55),steps=6); await pg.mouse.up()
        ok&=check("Lupe angelegt (Knoepfe aktiv)",not await pg.is_disabled("#edDelLoupe"))
        await pg.screenshot(path=TMP+"/loupe_ed.png")
        # Ausschnitt verschieben: Ausschnitt liegt bei px=.28 (Quelle rechts von Mitte? cx=.5 -> px .28)
        await pg.mouse.move(X(.28),Y(.72)); await pg.mouse.down(); await pg.mouse.move(X(.2),Y(.6),steps=5); await pg.mouse.up()
        await pg.select_option("#edLoupeScale","4")
        await pg.click("#edDone"); await pg.wait_for_timeout(2500)
        ann=[k for k in FILES if k[3].endswith("_bemasst.jpg") or "_bemasst_r" in k[3]]
        js=sorted(k for k in FILES if k[3].endswith(".json") and "_r" in k[3])
        m=json.loads(base64.b64decode(FILES[js[-1]])) if js else {}
        ok&=check("bemaßtes Foto hochgeladen",len(ann)>=1,sorted(k[3] for k in FILES))
        ok&=check("Lupe in JSON",len(m.get("loupes",[]))==1 and m["loupes"][0]["zoom"]>=3.5,m.get("loupes"))
        if ann:
            im=Image.open(io.BytesIO(base64.b64decode(FILES[sorted(ann)[-1]]))).convert("RGB"); print(im.size)
            im.save(TMP+"/loupe_out.png")
        await pg.click("#mDims") if False else None
        # Drehen: Lupe dreht mit
        await pg.click("#mRotR"); await pg.wait_for_timeout(2500)
        ok&=check("keine JS-Fehler",not errs,errs)
        await b.close()
    print("GESAMT:","OK" if ok else "FEHLER")
asyncio.run(main())
