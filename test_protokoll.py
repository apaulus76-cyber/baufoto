import asyncio, functools, json, base64, zipfile, io, subprocess
from tlib import *
import sys
JS=json.dumps({"projekt":"Testprojekt","art":"Baustellenbesuch","datum":"25.11.2026","uhrzeit":"09:30","anlass":"Wöchentliche Besprechung","strasse":"Musterstr. 1","plz_ort":"94032 Passau","bauabschnitt":"BA 1","ansprechpartner":"Herr Test","status":"Entwurf",
 "bautenstand":"Die Montage der Tragschienen ist abgeschlossen.\nRaum 4 wartet auf Material.",
 "teilnehmer":[{"name":"Paulus","firma":"Henry Schein","funktion":"Montageleiter"},{"name":"Meier","firma":"Bau & Co <GmbH>","funktion":"Bauleitung"}],
 "punkte":[{"thema":"Material Raum 4","status":"offen","inhalt":"Material fehlt, Lieferung angefragt.","verantwortlich":"Paulus","bis":"02.12.2026","abb":"1"},{"thema":"Tragschienen","status":"erledigt","inhalt":"Montage abgeschlossen.","verantwortlich":"","bis":"","abb":"1,2"}],
 "aufgaben":[{"was":"Lieferung klären","wer":"Paulus","bis":"02.12.2026","status":"offen"}],
 "bilder":[{"text":"Raum 4 Wand"}],"naechster_termin":"02.12.2026","verteiler":["a@b.de"]},ensure_ascii=False)
async def main():
    serve(functools.partial(Quiet,directory=APP),8000); serve(Flow,8001)
    # vorhandene Protokolle im Team
    FILES[("Testprojekt","Protokolle","","P001_Baubesprechung_2026-11-10.docx")]="UEsDxx"
    FILES[("Testprojekt","Protokolle","","P004_Baubesprechung_2026-11-24.docx")]="UEsDxx"
    ok=True
    async with async_playwright() as p:
        b,ctx,pg,errs=await launch(p)
        await pg.goto("http://localhost:8000/index.html"); await pg.wait_for_selector("#chips .chip")
        await pg.click("#settingsBtn"); await pg.fill("#cfgUrl","http://127.0.0.1:8001/flow"); await pg.fill("#cfgListUrl","http://127.0.0.1:8001/list"); await pg.fill("#cfgKey",KEY); await pg.click("#cfgSave"); await pg.wait_for_timeout(500); await pg.click("#cfgClose")
        await pg.click("#projBtn"); await pg.click('#projList button[data-p="Testprojekt"]')
        await pg.set_input_files("#lib",IMG2); await pg.wait_for_selector(".ph"); await pg.wait_for_timeout(1500)
        await pg.click("#protBtn"); await pg.wait_for_selector("#protModal:not([hidden])")
        await pg.fill("#protJson","Hier ist das Ergebnis:\n```json\n"+JS+"\n```")
        await pg.click("#protCheck"); await pg.wait_for_timeout(1200)
        ok&=check("Nummer 005 erkannt",await pg.input_value("#protNr")=="005",await pg.input_value("#protNr"))
        ok&=check("Hinweis Abb. 2 ohne Foto" , "Abb. 2" in await pg.inner_text("#protMsg"), await pg.inner_text("#protMsg"))
        await pg.click("#protPhotos .rt"); 
        await pg.click("#protCheck"); await pg.wait_for_timeout(1000)
        async with pg.expect_download() as dl: await pg.click("#protDl")
        d=await dl.value; path=TMP+"/prot_out.docx"; await d.save_as(path)
        ok&=check("Dateiname",d.suggested_filename=="P005_Baubesprechung_2026-11-25.docx",d.suggested_filename)
        z=zipfile.ZipFile(path); ok&=check("docx enthält Bild",any(n.startswith("word/media/") for n in z.namelist()),z.namelist())
        try:
            import docx
            dd=docx.Document(path); txt="\n".join(p_.text for p_ in dd.paragraphs)+"\n".join(c.text for t in dd.tables for r in t.rows for c in r.cells)
            ok&=check("python-docx liest Inhalt","Tragschienen" in txt and "Bau & Co <GmbH>" in txt,txt[:200])
        except ImportError:
            print("SKIP python-docx nicht installiert (pip install python-docx)")
        try: subprocess.run(["soffice","--headless","--convert-to","pdf","--outdir",TMP,path],capture_output=True,timeout=120)
        except Exception: print("SKIP LibreOffice nicht gefunden (keine PDF-Vorschau)")
        try: subprocess.run(["pdftoppm","-r","60","-png",TMP+"/prot_out.pdf",TMP+"/prot_pg"])
        except Exception: pass
        await pg.click("#protUp"); await pg.wait_for_timeout(1500)
        k=[k for k in FILES if k[1]=="Protokolle" and k[3].startswith("P005")]
        ok&=check("Upload in Protokolle",len(k)==1,[x for x in FILES if x[1]=="Protokolle"])
        ok&=check("Nummer danach 006",await pg.input_value("#protNr")=="006",await pg.input_value("#protNr"))
        # 409: gleiche Nummer erneut
        await pg.fill("#protNr","005"); await pg.click("#protUp"); await pg.wait_for_timeout(1200)
        ok&=check("Dup erkannt","schon" in await pg.inner_text("#protMsg"),await pg.inner_text("#protMsg"))
        # kaputtes JSON
        await pg.fill("#protJson","{ nope }"); await pg.click("#protCheck"); await pg.wait_for_timeout(300)
        ok&=check("JSON-Fehler gemeldet","fehlerhaft" in await pg.inner_text("#protMsg"),await pg.inner_text("#protMsg"))
        ok&=check("keine JS-Fehler",not errs,errs)
        await b.close()
    print("GESAMT:","OK" if ok else "FEHLER")
asyncio.run(main())
