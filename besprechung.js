"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Notiz, Gespräch und Protokoll an einem Ort.
   1. Im Protokoll: Knöpfe „Notiz / Gespräch“ (Schreiben, Kritzeln, Live-Protokoll) und „Foto aufnehmen“ (kommt direkt als Abbildung ins Protokoll;
      Doppeltipp auf ein Foto = Zusatzangaben wie im Foto-Bereich; danach bist du wieder genau dort im Protokoll).
   2. In der Notiz: Knopf „Protokoll“ und eine Wischleiste Schreiben ⇄ Kritzeln (nach links/rechts wischen oder antippen).
   3. Gespräch als eigener Menüpunkt entfällt (Design „BauLog 06“): es steckt im Protokoll. */
var bs={scroll:0,pid:null};
function bsLoc(){
  var n="Protokoll"; if(typeof allLocs==="function"&&allLocs().indexOf(n)<0){ S.custom.push(n); store.set("bf_custom",S.custom); try{ renderChips() }catch(e){} }
  return n;
}
function bsProtSel(id){
  if(prot.sel.indexOf(id)<0) prot.sel.push(id);
  store.set("bf_protsel|"+S.project,JSON.stringify(prot.sel));
  protRenderPhotos(); protRenderInfo(); protChanged();
}
function bsOpenPhoto(p){
  var sh=$("protModal").querySelector(".sheet"); bs.scroll=sh?sh.scrollTop:0; bs.pid=p.id;
  $("modal").style.zIndex=45; openModal(p);
}
function bsTake(files){
  var arr=Array.prototype.slice.call(files||[]); if(!arr.length||!S.project) return;
  var loc=bsLoc(), last=null;
  arr.reduce(function(ch,f){ return ch.then(function(){ return addBlob(f,"",{loc:loc}) }).catch(function(){ toast("Ein Foto konnte nicht gelesen werden.") }) },Promise.resolve()).then(function(){
    var ps=S.photos.filter(function(p){ return p.project===S.project&&p.loc===loc&&!p.deleted }).sort(function(a,b){ return b.time-a.time });
    ps.slice(0,arr.length).reverse().forEach(function(p){ bsProtSel(p.id); last=p });
    if(last) bsOpenPhoto(last);
  });
}
(function(){
  var pm=$("protModal"); if(!pm) return;
  /* --- Knopfzeile im Protokoll --- */
  var anchor=$("protProj"); anchor=anchor&&anchor.parentNode; if(!anchor) return;
  var row=document.createElement("div"); row.className="row"; row.id="bsRow"; row.style.cssText="margin:8px 0;flex-wrap:wrap;gap:8px";
  row.innerHTML='<button type="button" class="small primary" id="bsNote">Notiz / Gespräch (Schreiben, Kritzeln)</button><button type="button" class="small primary" id="bsFoto">Foto aufnehmen</button><input type="file" id="bsCam" accept="image/*" capture="environment" hidden>';
  anchor.parentNode.insertBefore(row,anchor.nextSibling);
  $("bsNote").addEventListener("click",function(){ pm.hidden=true; var b=$("notesBtn"); if(b) b.click() });
  $("bsFoto").addEventListener("click",function(){ $("bsCam").click() });
  $("bsCam").addEventListener("change",function(e){ var f=e.target.files; bsTake(f); e.target.value="" });
  /* Doppeltipp auf ein Foto im Protokoll: Zusatzangaben (Anmerkung, Ort, Maße) */
  var t0=0, tid=null;
  $("protPhotos").addEventListener("pointerup",function(e){
    var b=e.target.closest&&e.target.closest("button[data-id]"); if(!b) return;
    var id=b.getAttribute("data-id"), now=Date.now();
    if(tid===id&&now-t0<380){ tid=null; var p=photoById(id); if(p){ e.preventDefault(); setTimeout(function(){ bsOpenPhoto(p) },0) } return }
    tid=id; t0=now;
  });
  /* Foto-Fenster zu: im Protokoll zurück an die alte Stelle */
  new MutationObserver(function(){
    var m=$("modal"); if(!m.hidden||!bs.pid) return;
    m.style.zIndex=""; bs.pid=null;
    if(!pm.hidden){ protRenderPhotos(); protRenderInfo(); var sh=pm.querySelector(".sheet"); if(sh) setTimeout(function(){ sh.scrollTop=bs.scroll },30) }
  }).observe($("modal"),{attributes:true,attributeFilter:["hidden"]});
  /* Notiz bekommt „automatisch“ ein Protokoll: Anlass und Datum aus der Notiz, falls noch leer */
  if(typeof newNote==="function"){
    var nn0=newNote;
    window.newNote=function(){
      var r=nn0.apply(this,arguments);
      setTimeout(function(){ try{
        if(!S.project) return; var raw=store.get("bf_protform|"+S.project,""), f=null; try{ f=raw?JSON.parse(raw):null }catch(e){}
        f=f||pfDefaults(); var ch=false;
        if(!f.datum){ var d=new Date(); f.datum=pad(d.getDate())+"."+pad(d.getMonth()+1)+"."+d.getFullYear(); ch=true }
        if(!f.anlass&&nt&&nt.n&&nt.n.title){ f.anlass=nt.n.title; ch=true }
        if(ch) store.set("bf_protform|"+S.project,JSON.stringify(f));
      }catch(e){} },400);
      return r;
    };
  }
  /* --- In der Notiz: Knopf Protokoll + Wischleiste --- */
  var top=document.querySelector("#noteEd .edtop"), done=$("ntDone");
  if(top&&done){ var pb=document.createElement("button"); pb.type="button"; pb.id="bsProt"; pb.className="small"; pb.textContent="Protokoll"; pb.title="Zum Protokoll dieses Projekts (Formular, Fotos, Word)"; 
    pb.addEventListener("click",function(){ if(typeof openProt==="function"){ openProt() } }); }
  if(top&&done){ var kb=document.createElement("button"); kb.type="button"; kb.id="bsKi"; kb.className="small"; kb.textContent="Mit KI auswerten"; kb.title="Notiztext von der Firmen-KI ins Protokoll übertragen"; 
    kb.addEventListener("click",function(){ if(typeof kiNote==="function") kiNote() }); }
  var stage=$("ntStage");
  if(stage){
    var bar=document.createElement("div"); bar.id="bsMode"; bar.setAttribute("role","group"); bar.setAttribute("aria-label","Schreiben oder Kritzeln");
    bar.innerHTML='<button type="button" data-bsm="tx">◀ Schreiben</button><span class="bshint">wischen</span><button type="button" data-bsm="pen">Kritzeln ▶</button>';
    $("noteEd").appendChild(bar);
    var tl=document.querySelector("#noteEd .edtools"); if(tl){ if(pb) tl.appendChild(pb); if(typeof kb!=="undefined"&&kb) tl.appendChild(kb) }
    function sync(){ var tx=$("ntTx")&&$("ntTx").getAttribute("aria-pressed")==="true"; bar.querySelector('[data-bsm="tx"]').setAttribute("aria-pressed",tx); bar.querySelector('[data-bsm="pen"]').setAttribute("aria-pressed",!tx) }
    function set(m){ var b=$(m==="tx"?"ntTx":"ntPen"); if(b) b.click(); setTimeout(sync,50) }
    bar.addEventListener("click",function(e){ var b=e.target.closest("[data-bsm]"); if(b) set(b.getAttribute("data-bsm")) });
    var sx=0, sy=0, on=false;
    bar.addEventListener("touchstart",function(e){ if(e.touches.length===1){ on=true; sx=e.touches[0].clientX; sy=e.touches[0].clientY } },{passive:true});
    bar.addEventListener("touchend",function(e){ if(!on) return; on=false; var t=e.changedTouches[0], dx=t.clientX-sx, dy=t.clientY-sy; if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.5) set(dx<0?"pen":"tx") },{passive:true});
    /* M3: Umschalter nur nachführen, solange der Notiz-Editor offen ist (statt dauernd alle 700 ms) */
    var ne=$("noteEd"), bsT=0, bsOff=false; try{ bsOff=store.get("bf_bstickoff",false)===true }catch(e){}
    function bsRun(){ if(ne.hidden){ clearInterval(bsT); bsT=0 } else { sync(); if(!bsT) bsT=setInterval(function(){ if(ne.hidden){ clearInterval(bsT); bsT=0 } else sync() },700) } }
    if(bsOff) setInterval(function(){ if(!ne.hidden) sync() },700); else { new MutationObserver(bsRun).observe(ne,{attributes:true,attributeFilter:["hidden"]}); bsRun() }
    sync();
  }
})();
