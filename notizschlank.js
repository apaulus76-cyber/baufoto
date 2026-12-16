"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Notizen aufgeräumt (abgespeckte Ansicht). Zeichnen und Text bleiben vorn. Alles rund um Copilot, Kopieren und Weitergabe liegt
   gesammelt unter „Mehr“. Es wird nichts entfernt, alle Knöpfe und Ids bleiben, es sind nur andere Stellen.
   Neu: „Text erkennen“ in der Kopfzeile gibt den Notiztext (Textfelder auf der Seite und „Text zur Seite“) an die Freitext-Erkennung:
   Aufgaben, Anmerkungen für Gewerke, Mängel, Montage-/Demontage-/Anlieferungstermine, eigene Termine, zur Kontrolle vor dem Speichern.
   Schalter: bf_ntslimoff = 1 (dann ist die Notiz wie vorher). */
(function(){
  if(store.get("bf_ntslimoff",0)) return;
  var $=function(i){ return document.getElementById(i) };
  var ed=$("noteEd"), cop=$("ntCop"), top=ed&&ed.querySelector(".edtop"), done=$("ntDone"); if(!ed||!cop||!top||!done||$("nsMore")) return;
  /* 1. Alles zu Copilot, Kopieren und Weitergabe gesammelt unter „Mehr“ */
  var more=document.createElement("details"); more.id="nsMore"; more.className="ntcop"; more.style.marginTop="6px";
  more.innerHTML='<summary>Mehr: Copilot, Kopieren, Protokoll</summary><div class="row" id="nsMoreRow" style="margin-top:6px;flex-wrap:wrap;gap:6px"></div>'+
    '<div class="sub" style="margin-top:6px">Der bisherige Weg über Copilot: Text und Anweisung kopieren, in Copilot einfügen, die Antwort im Reiter Protokoll einfügen. Für Aufgaben und Termine reicht „Text erkennen“ oben.</div>';
  var row=more.querySelector("#nsMoreRow");
  ["ntCopCopy","ntCopyTxt","ntCopyTyped","ntCopyAll","ntCopy","ntCopyPrompt"].forEach(function(i){ var b=$(i); if(b) row.appendChild(b) });
  cop.appendChild(more);   /* innerhalb von „Text zur Seite“: keine zusätzliche Zeile, die Schreibfläche behält ihre Höhe */
  var sm=cop.querySelector("summary"); if(sm) sm.textContent="Text zur Seite und mehr (Diktat, Kopieren, Protokoll)";
  /* 2. „Text erkennen“ in der Kopfzeile, vor „Fertig“ */
  if(!store.get("bf_ftoff",0)){
    var b=document.createElement("button"); b.type="button"; b.id="nsRec"; b.className="small"; b.title="Aus dem Text der Notiz Aufgaben, Termine und Anmerkungen erkennen"; b.textContent="Text erkennen"; top.insertBefore(b,done);
    b.addEventListener("click",function(){
      if(!S.project){ toast("Bitte zuerst ein Projekt wählen."); return }
      var tx=""; try{ tx=typeof ntTextForCopy==="function"?ntTextForCopy():($("ntText").value||"") }catch(e){} tx=String(tx||"").replace(/^\[Seite \d+\]\s*$/gm,"").replace(/\n{3,}/g,"\n\n").trim();   /* Seitenmarken sind keine Punkte */
      if(!tx){ toast("Noch kein Text in der Notiz. Schreibe mit dem Textwerkzeug oder unter „Text zur Seite“."); cop.open=true; var ta=$("ntText"); if(ta) ta.focus(); return }
      if(typeof ftOpen!=="function"){ toast("Die Freitext-Erkennung ist nicht verfügbar."); return }
      ftOpen(tx,false);
    });
  }
})();
