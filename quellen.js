"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog M13: Notiz -> Copilot -> Protokoll mit Quellenbezug.
   1) „Text + Anweisung kopieren“ nummeriert die Notizzeilen [Z1], [Z2] … und verlangt von Copilot je Punkt/Aufgabe das Feld "quelle".
   2) Beim Prüfen eines eingefügten Ergebnisses zeigt eine Prüfansicht je Eintrag die Quellzeile. Einträge ohne gültige Quelle sind rot
      und werden nicht übernommen, außer du hakst sie einzeln an. Zahlen/Daten, die nicht in der Quelle stehen, werden orange markiert.
   Schalter: bf_quellenoff=1 (Standard an). Nur Anzeige und Auswahl, es wird nichts gelöscht (die Originalantwort bleibt im Feld erhalten, bis du übernimmst). */
function qzOff(){ try{ return localStorage.getItem("bf_quellenoff")==="1" }catch(e){ return false } }
function qzEsc(t){ return String(t==null?"":t).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]}) }
function qzLines(text){
  return String(text||"").split(/\r?\n/).map(function(x){return x.replace(/\s+$/,"")}).filter(function(x){return x.replace(/\s/g,"")});
}
function qzNumber(text){
  var L=qzLines(text), out=L.map(function(x,i){return "[Z"+(i+1)+"] "+x});
  try{ store.set("bf_qz|"+(S.project||""),{t:Date.now(),lines:L}) }catch(e){}
  return out.join("\n");
}
function qzPrompt(text){
  var n=qzNumber(text), p=PROT_PROMPT;
  var rule=['- QUELLE: Die Notizen sind in Zeilen [Z1], [Z2] … nummeriert. Jeder Eintrag in "punkte" und "aufgaben" bekommt das Feld "quelle" mit den Nummern der Zeilen, aus denen er stammt, z. B. ["Z1","Z3"].',
    '- Gibt es für einen Eintrag keine Zeile in den Notizen, lasse den Eintrag weg. Ergänze nichts, was nicht in den Zeilen steht.',''].join("\n");
  p=p.replace("FORMAT\n",rule+"FORMAT\n");
  p=p.replace('"abb": ""}','"abb": "", "quelle": ["Z1"]}');
  p=p.replace('"status": "offen"} ],\n  "bilder','"status": "offen", "quelle": ["Z1"]} ],\n  "bilder');
  return p.replace("<hier die OneNote-Notizen einfügen>",n);
}
function qzStored(){
  var s=null; try{ s=store.get("bf_qz|"+(S.project||""),null) }catch(e){}
  if(!s||!s.lines||!s.lines.length||Date.now()-(s.t||0)>14*864e5) return null; return s.lines;
}
function qzNorm(t){ return String(t||"").toLowerCase().replace(/[\s.,;:]+/g,"") }
function qzNums(t){ var m=String(t||"").match(/\d+(?:[.,:]\d+)*/g)||[]; return m }
/* Bewertung eines Eintrags: {st:"ok"|"warn"|"bad", refs:[Nr], why:""} */
function qzRate(item,lines,textFields){
  var q=item&&item.quelle, refs=[];
  if(typeof q==="string") q=q.split(/[,;\s]+/);
  if(Array.isArray(q)) q.forEach(function(r){ var m=/(\d+)/.exec(String(r)); if(m){ var k=+m[1]; if(k>=1&&k<=lines.length&&refs.indexOf(k)<0) refs.push(k) } });
  if(!refs.length) return {st:"bad",refs:[],why:"keine gültige Quelle in den Notizzeilen"};
  var src=qzNorm(refs.map(function(k){return lines[k-1]}).join(" ")), miss=[];
  textFields.forEach(function(v){ qzNums(v).forEach(function(n){ if(src.indexOf(qzNorm(n))<0 && miss.indexOf(n)<0) miss.push(n) }) });
  if(miss.length) return {st:"warn",refs:refs,why:"Zahl/Datum "+miss.join(", ")+" steht nicht in der Quellzeile"};
  return {st:"ok",refs:refs,why:""};
}
function qzReview(o,lines){
  var res=[];
  (Array.isArray(o.punkte)?o.punkte:[]).forEach(function(p,i){ p=p||{}; var r=qzRate(p,lines,[p.thema,p.inhalt,p.bis,p.verantwortlich]); r.k="punkte"; r.i=i; r.t=(p.thema||"")+(p.inhalt?": "+p.inhalt:""); res.push(r) });
  (Array.isArray(o.aufgaben)?o.aufgaben:[]).forEach(function(a,i){ a=a||{}; var r=qzRate(a,lines,[a.was,a.wer,a.bis]); r.k="aufgaben"; r.i=i; r.t=(a.was||"")+(a.wer?" ("+a.wer+")":"")+(a.bis?" bis "+a.bis:""); res.push(r) });
  return res;
}
var qzPend=null; // {o,res,lines}
function qzOpen(o,res,lines){
  qzPend={o:o,res:res,lines:lines};
  var m=document.getElementById("qzModal"); if(!m){ m=document.createElement("div"); m.id="qzModal"; m.className="modal"; document.body.appendChild(m) }
  var nb=res.filter(function(r){return r.st==="bad"}).length, nw=res.filter(function(r){return r.st==="warn"}).length;
  var h='<div class="sheet" role="dialog" aria-modal="true" aria-label="Quellen prüfen"><h2 style="margin-top:0">Quellen prüfen</h2>'
    +'<div class="help">'+res.length+' Einträge von Copilot. <b style="color:#1E7A3C">'+(res.length-nb-nw)+' mit Quelle</b>'+(nw?', <b style="color:#8A6D00">'+nw+' mit Hinweis</b>':'')+(nb?', <b style="color:#B3261E">'+nb+' ohne Quelle (werden nicht übernommen, außer du hakst sie an)</b>':'')+'.<br>Bautenstand, Anlass und andere Freitexte werden nicht einzeln geprüft. Prüfe sie in der Vorschau gegen deine Notizen.</div>'
    +'<div style="max-height:52vh;overflow:auto">';
  res.forEach(function(r,j){
    var col=r.st==="ok"?"#1E7A3C":(r.st==="warn"?"#8A6D00":"#B3261E"), ico=r.st==="ok"?"✔":(r.st==="warn"?"!":"✖");
    h+='<div style="padding:6px 0;border-bottom:1px solid var(--line)"><div><b style="color:'+col+'">'+ico+'</b> <span style="opacity:.7">'+(r.k==="punkte"?"Punkt":"Aufgabe")+'</span> · '+qzEsc(r.t||"(leer)")+'</div>';
    if(r.refs.length) h+='<div class="help" style="margin:2px 0 0 18px">Quelle '+r.refs.map(function(k){return "Z"+k+": „"+qzEsc(lines[k-1])+"“"}).join(" · ")+'</div>';
    if(r.why) h+='<div class="help" style="margin:2px 0 0 18px;color:'+col+'">'+qzEsc(r.why)+'</div>';
    if(r.st==="bad") h+='<label class="snap" style="margin:4px 0 0 18px"><input type="checkbox" data-qz="'+j+'"> Trotzdem übernehmen</label>';
    h+='</div>';
  });
  h+='</div><div class="row" style="margin-top:10px"><button type="button" class="primary" id="qzGo">Übernehmen</button><button type="button" id="qzNo">Abbrechen (Feld bleibt unverändert)</button></div></div>';
  m.innerHTML=h; m.hidden=false;
}
var qzRaw=null, qzBusy=false;
function qzGate(){
  if(qzOff()||qzBusy) return false;
  var ta=document.getElementById("protJson"); if(!ta) return false;
  var lines=qzStored(); if(!lines) return false;
  if(typeof pf!=="undefined"&&pf.dirty) return false;          // Eingabe kam aus dem Formular
  var txt=ta.value; if(!txt.trim()) return false;
  var o; try{ o=protParse(txt) }catch(e){ return false }          // Fehler zeigt protCheck selbst
  var has=false; ["punkte","aufgaben"].forEach(function(k){ (Array.isArray(o[k])?o[k]:[]).forEach(function(x){ if(x&&x.quelle!=null) has=true }) });
  if(!has) return false;                                          // Antwort ohne Quellenfeld: wie bisher
  var res=qzReview(o,lines); if(!res.length) return false;
  if(res.every(function(r){return r.st==="ok"})) return false;  // alles grün: ohne Zwischenschritt
  qzOpen(o,res,lines); return true;
}
(function(){
  var orig=window.protCheck; if(typeof orig!=="function") return;
  window.protCheck=function(){ if(qzGate()) return Promise.resolve(); return orig.apply(this,arguments) };
  var b=document.getElementById("protCheck");
  if(b) b.addEventListener("click",function(e){ if(qzOff()) return; e.stopImmediatePropagation(); window.protCheck() },true);
  document.addEventListener("click",function(e){
    var t=e.target; if(!t||!t.id) return;
    if(t.id==="qzNo"){ document.getElementById("qzModal").hidden=true; qzPend=null; return }
    if(t.id==="qzGo"&&qzPend){
      var o=qzPend.o, res=qzPend.res, drop={punkte:[],aufgaben:[]};
      res.forEach(function(r,j){ if(r.st==="bad"){ var cb=document.querySelector('[data-qz="'+j+'"]'); if(!cb||!cb.checked) drop[r.k].push(r.i) } });
      var out={}; Object.keys(o).forEach(function(k){ out[k]=o[k] });
      ["punkte","aufgaben"].forEach(function(k){ out[k]=(Array.isArray(o[k])?o[k]:[]).filter(function(_,i){return drop[k].indexOf(i)<0}) });
      var n=drop.punkte.length+drop.aufgaben.length;
      document.getElementById("protJson").value=JSON.stringify(out,null,1);
      document.getElementById("qzModal").hidden=true; qzPend=null;
      var pr; qzBusy=true; try{ pr=window.protCheck() } finally { qzBusy=false }
      if(n) Promise.resolve(pr).then(function(){ try{ var mm=document.getElementById("protMsg"); mm.innerHTML+="<br>"+n+" Eintrag/Einträge ohne Quelle wurden nicht übernommen."; mm.hidden=false }catch(x){} });
    }
  });
})();
