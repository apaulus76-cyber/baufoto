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
    FILES[("Testprojekt","Protokolle","","P004_Baubesprechung_2026-11-24.docx")]="UEsDxx"
    ok=True
    async with async_playwright() as p:
        b,ctx,pg,errs=await launch(p,900,1000)
        await pg.goto("http://localhost:8000/index.html"); await pg.wait_for_selector("#chips .chip")
        await pg.click("#settingsBtn"); await pg.fill("#cfgUrl","http://127.0.0.1:8001/flow"); await pg.fill("#cfgListUrl","http://127.0.0.1:8001/list"); await pg.fill("#cfgKey",KEY); await pg.click("#cfgSave"); await pg.wait_for_timeout(500); await pg.click("#cfgClose")
        await pg.click("#projBtn"); await pg.click('#projList button[data-p="Testprojekt"]')
        await pg.set_input_files("#lib",IMG2); await pg.wait_for_selector(".ph"); await pg.wait_for_timeout(1500)
        await pg.click("#protBtn"); await pg.wait_for_selector("#protModal:not([hidden])")
        ok&=check("Vorschau vor Prüfung gesperrt",await pg.is_disabled("#protPrevBtn"))
        await pg.evaluate("document.getElementById('protCopD').open=true"); await pg.fill("#protJson",JS); await pg.click("#protCheck"); await pg.wait_for_timeout(1200)
        await pg.click("#protPhotos .rt")
        ok&=check("Teams-Ablegen vor Vorschau gesperrt, Hinweis sichtbar",await pg.is_visible("#protUpHint"))
        await pg.click("#protPrevBtn"); await pg.wait_for_selector("#protPrev:not([hidden])")
        t=await pg.inner_text("#protPrevBody")
        ok&=check("Vorschau zeigt Kopf, Punkte, Aufgaben, Bautenstand","besprechungsprotokoll" in t.lower() and "Material Raum 4" in t and "Lieferung klären" in t and "Tragschienen" in t and "005" in t,t[:300])
        ok&=check("Aufgabe aus dem Protokoll steht schon nach der Vorschau in der Aufgabenliste",await pg.evaluate("tkList(S.project).some(function(t){return /Lieferung kl/.test(t.was)})"))
        ok&=check("Sonderzeichen werden nicht als HTML gelesen","Bau & Co <GmbH>" in t)
        ok&=check("Foto mit Bildunterschrift","Abb. 1: Raum 4 Wand" in t and await pg.locator("#protPrevBody .pvimgs img").count()==1)
        ok&=check("Nichts in Teams abgelegt",not [k for k in FILES if k[1]=="Protokolle" and k[3].startswith("P005")])
        await pg.screenshot(path=TMP+"/protokoll_vorschau.png")
        await pg.keyboard.press("Escape")
        ok&=check("Escape schließt nur die Vorschau",await pg.is_hidden("#protPrev") and await pg.is_visible("#protModal"))
        ok&=check("Ablegen jetzt freigegeben",not await pg.is_disabled("#protUp") and await pg.is_hidden("#protUpHint"))
        await pg.wait_for_timeout(500)   # nicht als Doppeltipp lesen (besprechung.js: 380 ms)
        await pg.click("#protPhotos .rt")   # Foto abwählen -> Vorschau ungültig
        ok&=check("Änderung macht Vorschau wieder nötig",await pg.is_visible("#protUpHint"))
        await pg.fill("#protNr","005")
        await pg.click("#protPrevBtn"); await pg.click("#protPrevUp"); await pg.wait_for_timeout(1500)
        k=[k for k in FILES if k[1]=="Protokolle" and k[3].startswith("P005")]
        ok&=check("Ablegen aus der Vorschau funktioniert",len(k)==1,[x for x in FILES if x[1]=="Protokolle"])
        # Formular geändert, dann Copilot-JSON per Zwischenablage: JSON gewinnt und füllt das Formular
        await pg.fill("#pfBS","von Hand getippt"); await pg.fill("#pfAnlass","Handanlass")
        J2=json.dumps({"datum":"03.12.2026","anlass":"Aus Copilot","bautenstand":"Copilot-Stand","punkte":[{"thema":"P1","status":"offen","inhalt":"x"}]})
        await pg.evaluate("t=>{navigator.clipboard.readText=()=>Promise.resolve(t)}",J2)
        await pg.click("#protCopD summary"); await pg.click("#protPaste"); await pg.wait_for_timeout(1500)
        ok&=check("Eingefügtes JSON füllt das Formular (nicht umgekehrt)",await pg.input_value("#pfAnlass")=="Aus Copilot" and await pg.input_value("#pfBS")=="Copilot-Stand" and await pg.locator("#pfPunkte .pfrow").count()==1,(await pg.input_value("#pfAnlass")))
        # Formular ändern nach dem Einfügen: Prüfen nimmt jetzt das Formular
        await pg.fill("#pfBS","Nachbearbeitet"); await pg.click("#protCheck"); await pg.wait_for_timeout(1200)
        ok&=check("Danach zählt wieder das Formular","Nachbearbeitet" in await pg.input_value("#protJson"))
        ok&=check("Keine JS-Fehler",not errs,errs)
        await b.close()
    print("GESAMT:","OK" if ok else "FEHLER")
asyncio.run(main())
