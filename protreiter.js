"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Das Protokoll ist die Hauptansicht. Oben Reiter: Formular | Schreiben | Kritzeln | Gespräch.
   Jedes Protokoll hat genau eine zugehörige Notiz (bf_protnote|<Projekt>), die automatisch angelegt wird.
   Schreiben/Kritzeln/Gespräch öffnen diese Notiz; beim Schließen bist du wieder im Protokoll. */
var prt={back:false};
function prtNote(){ var id=store.get("bf_protnote|"+S.project,""); return id?(S.notes.filter(function(x){return x.id===id&&!x.deleted&&x.project===S.project})[0]||null):null }
function prtAnlass(){ var raw=store.get("bf_protform|"+S.project,""), f=null; try{ f=raw?JSON.parse(raw):null }catch(e){} return (f&&f.anlass)||"" }
function prtOpen(mode){
  if(!S.project){ toast("Bitte zuerst ein Projekt wählen."); return }
  var n=prtNote(); prt.back=true; $("protModal").hidden=true;
  if(!n){
    newNote("","","");   /* öffnet den Editor mit einer neuen Notiz */
    n=nt.n; if(!n){ prt.back=false; return }
    var an=prtAnlass(); n.title="Protokoll "+(an?an+" ":"")+new Date(n.time).toLocaleDateString("de-DE"); n.protLink=1;
    $("ntTitle").value=n.title; store.set("bf_protnote|"+S.project,n.id); saveNote(n);
  } else openNote(n);
  setTimeout(function(){ var b=$(mode==="pen"?"ntPen":"ntTx"); if(b) b.click() },80);
}
function prtRender(){
  var pm=$("protModal"); if(!pm) return;
  var bar=$("prtTabs");
  if(!bar){
    var h2=pm.querySelector("h2"); if(!h2) return;
    bar=document.createElement("div"); bar.id="prtTabs"; bar.setAttribute("role","tablist");
    bar.innerHTML='<button type="button" role="tab" data-prt="form" aria-selected="true">Formular</button><button type="button" role="tab" data-prt="tx">Schreiben</button><button type="button" role="tab" data-prt="pen">Kritzeln</button><button type="button" role="tab" data-prt="talk">Gespräch</button>';
    h2.parentNode.insertBefore(bar,h2.nextSibling);
    var nl=document.createElement("div"); nl.id="prtNote"; nl.className="help"; bar.parentNode.insertBefore(nl,bar.nextSibling);
    bar.addEventListener("click",function(e){
      var b=e.target.closest("[data-prt]"); if(!b) return; var k=b.getAttribute("data-prt");
      if(k==="form"){ var sh=pm.querySelector(".sheet"); if(sh) sh.scrollTop=0; return }
      prtOpen(k==="pen"?"pen":"tx");
    });
  }
  var n=prtNote(), nl2=$("prtNote");
  if(nl2) nl2.textContent=n?("Notiz zu diesem Protokoll: "+(n.title||"")+" · "+n.pages.length+" Seite"+(n.pages.length>1?"n":"")+(n.ready?(noteAllUp(n)?" · im Team":" · wartet auf Upload"):" · Entwurf")):"Zu diesem Protokoll gibt es noch keine Notiz. „Schreiben“, „Kritzeln“ oder „Gespräch“ legt sie automatisch an.";
}
(function(){
  var pm=$("protModal"), ed=$("noteEd"); if(!pm||!ed) return;
  new MutationObserver(function(){ if(!pm.hidden) prtRender() }).observe(pm,{attributes:true,attributeFilter:["hidden"]});
  /* Notiz zu: zurück ins Protokoll an die alte Stelle */
  var sc=0;
  new MutationObserver(function(){
    if(!ed.hidden||!prt.back) return; prt.back=false;
    try{ openProt() }catch(e){ pm.hidden=false }
    prtRender();
  }).observe(ed,{attributes:true,attributeFilter:["hidden"]});
  /* aus dem Protokoll auf „Alle Notizen“: alte Notizen bleiben erreichbar */
  var b=$("bsNote"); if(b) b.textContent="Alle Notizen und Gespräche";
  prtRender();
})();
