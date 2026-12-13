"use strict";
/* M25: Notiz („Gespräch“) übersichtlicher. Es wird nichts entfernt, nur geordnet (alle Knöpfe und Funktionen bleiben, die Ids bleiben gleich):
   - Oben in der Leiste ein Knopf „Protokoll vorbereiten“ (kopiert Text + Anweisung und erklärt die nächsten 3 Schritte).
   - Selten gebrauchte Optionen (Papier, Ort, Finger, Formen, Löschen) und weitere Kopierarten sind unter „Mehr“ eingeklappt.
   - Auf der Notizliste eine Kurzanleitung. Schalter: bf_notizeinfachoff=true. */
(function(){
  if(store.get("bf_notizeinfachoff",false)===true) return;
  var $=function(i){ return document.getElementById(i) };
  var ed=$("noteEd"), cop=$("ntCop"), opts=ed&&ed.querySelector(".row.opts"); if(!ed||!cop||!opts) return;
  /* 2. Optionen einklappen */
  var d=document.createElement("details"); d.id="neOpt"; d.className="ntcop"; d.innerHTML='<summary>Mehr: Papier, Ort, Finger, Formen, Notiz löschen</summary>'; opts.parentNode.insertBefore(d,opts); d.appendChild(opts);
  /* 3. Kopierarten ordnen: Hauptknöpfe bleiben, Rest unter „Weitere Kopierarten“ */
  var row=$("ntCopyTxt").parentNode, more=document.createElement("details"); more.id="neMore"; more.style.cssText="margin-top:6px;width:100%"; more.innerHTML='<summary class="sub">Weitere Kopierarten</summary><div class="row" style="margin-top:6px;flex-wrap:wrap;gap:6px"></div>';
  var mr=more.querySelector(".row"); ["ntCopyTyped","ntCopy","ntCopyPrompt"].forEach(function(i){ var b=$(i); if(b) mr.appendChild(b) }); row.appendChild(more);
  var sm=cop.querySelector("summary"); if(sm) sm.textContent="Text, Diktat und Protokoll vorbereiten";
  /* 4. Großer Knopf „Protokoll vorbereiten“ */
  var pb=document.createElement("button"); pb.type="button"; pb.id="nePrep"; pb.className="primary"; pb.textContent="Protokoll vorbereiten"; var dn=$("ntDone"); dn.parentNode.insertBefore(pb,dn);
  function close(){ var x=$("neDlg"); if(x) x.remove() }
  pb.addEventListener("click",function(){
    close(); var el=document.createElement("div"); el.id="neDlg"; el.style.cssText="position:fixed;inset:0;z-index:9300;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:10px";
    el.innerHTML='<div role="dialog" aria-label="Protokoll vorbereiten" style="background:var(--surface,#fff);width:100%;max-width:520px;border-radius:14px;padding:14px"><h2 style="margin:0 0 8px;font-size:18px">Protokoll vorbereiten</h2>'
      +'<ol style="margin:0 0 10px 18px;padding:0;line-height:1.5"><li><b>Text + Anweisung kopieren</b> (Knopf unten)</li><li>In <b>Copilot</b> einfügen und senden</li><li>Antwort kopieren, im Reiter <b>Protokoll</b> einfügen und <b>Prüfen</b>. Die App zeigt, woher jeder Punkt stammt.</li></ol>'
      +'<div class="sub">Gesprächstext aus Teams oder Sprachmemo? Erst <b>Transkript einfügen</b>.</div>'
      +'<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button type="button" class="primary" data-ne="copy" style="min-height:48px">1. Text + Anweisung kopieren</button><button type="button" data-ne="tr" style="min-height:48px">Transkript einfügen</button><button type="button" data-ne="prot" style="min-height:48px">Zum Protokoll</button><button type="button" class="small" data-ne="x">Schließen</button></div></div>'; document.body.appendChild(el);
  });
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("#neDlg [data-ne]"); if(!b) return; var a=b.getAttribute("data-ne");
    if(a==="x") close();
    else if(a==="copy"){ var c=$("ntCopyTxt"); if(c) c.click(); close() }
    else if(a==="tr"){ close(); cop.open=true; var t=$("ntTranskript"); if(t) t.click(); else { var ta=$("ntText"); if(ta) ta.focus() } }
    else if(a==="prot"){ close(); var d=$("ntDone"); if(d) d.click(); setTimeout(function(){ var p=$("protBtn"); if(p) p.click() },500) }
  });
  /* 5. Kurzanleitung auf der Notizliste */
  var list=$("noteList"), nt0=$("notes"); if(list&&nt0&&!$("neListHelp")){ var lh=document.createElement("div"); lh.id="neListHelp"; lh.className="sub"; lh.style.cssText="padding:6px 12px"; lh.innerHTML='<b>+ Neue Notiz</b>: Besprechung mit dem Apple Pencil mitschreiben oder Text tippen/diktieren. Danach in der Notiz <b>Protokoll vorbereiten</b>.'; list.parentNode.insertBefore(lh,list) }
})();
