"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Termine bedienen wie gewünscht
   - Balken ziehen oder am Rand die Dauer ändern: Folgetermine bleiben stehen; überschneiden sie sich danach, wird gewarnt (rot), nichts verschiebt sich heimlich.
   - Verknüpfte Aufgaben: Zähler „2/3“ am Balken und in der Liste, der Fortschritt kommt aus den erledigten Aufgaben (ohne Aufgaben weiter von Hand).
   - Liste: am Griff ⠿ ziehen, um die Reihenfolge innerhalb der Ebene zu ändern. */
var t2={lp:null,drag:null,noClick:0};
function t2Succ(s,id){
  var live=schLive(s), out={}, grow=true; out[id]=0;
  while(grow){ grow=false; live.forEach(function(x){ if(out[x.id]!=null) return; if((x.dp||[]).some(function(d){return out[d]!=null})){ out[x.id]=1; grow=true } }) }
  delete out[id]; return Object.keys(out);
}
(function(){
  var _de=schDragEnd;
  schDragEnd=function(e,cancel){
    var d=sc.drag; if(!d||(e&&e.pointerId!==d.pid)||cancel||!d.moved||!d.dx||!sc.C) return _de(e,cancel);
    var pr=S.project, s=schGet(pr), C=sc.C, succ=t2Succ(s,d.id), now=Date.now(), fixed=[];
    succ.forEach(function(sid){ var x=C.by[sid], r=C.res[sid]; if(!x||x.md==="f"||x.ph||!r) return; var it=s.items.filter(function(y){return y.id===sid})[0]; if(!it) return; it.s=sdStr(r.s); it.md="f"; it.m=now; fixed.push(it.n||"(ohne Namen)") });
    if(fixed.length) schPut(pr,s);
    _de(e,cancel);
    var C2=sc.C; if(!C2) return;
    var bad=succ.filter(function(sid){ return C2.res[sid]&&C2.res[sid].conflict }).map(function(sid){ return (C2.by[sid]&&C2.by[sid].n)||"(ohne Namen)" });
    if(bad.length) schMsg("Achtung: "+bad.slice(0,3).join(", ")+(bad.length>3?" und "+(bad.length-3)+" weitere":"")+" beginn"+(bad.length===1?"t":"en")+" jetzt vor dem Ende des Vorgängers (rot markiert). Folgetermine wurden nicht verschoben.","bad");
  };
  /* Aufgabenzähler an Balken und Liste */
  var _sr=schRender;
  schRender=function(){
    _sr.apply(this,arguments);
    var pr=S.project; if(!pr) return; var s=schGet(pr), tm=schTaskMap(pr);
    Array.prototype.forEach.call(document.querySelectorAll("#schL .sc-r"),function(r){ if(r.querySelector(".t2h")) return; var h=document.createElement("span"); h.className="t2h"; h.textContent="⠿"; h.setAttribute("aria-label","Ziehen zum Umsortieren"); h.title="Ziehen zum Umsortieren"; r.insertBefore(h,r.firstChild) });
    schLive(s).forEach(function(x){
      var ids=(x.tk||[]).filter(function(id){return tm[id]}); if(!ids.length) return;
      var done=ids.filter(function(id){return tm[id].status==="erledigt"}).length, lab=done+"/"+ids.length+" Aufgaben";
      var row=document.querySelector('#schL .sc-r[data-id="'+(window.CSS&&CSS.escape?CSS.escape(x.id):x.id)+'"] .sc-m'); if(row&&row.textContent.indexOf("Aufgaben")<0) row.textContent+=" · "+lab;
      var bar=document.querySelector('#schCB .gb.t[data-id="'+(window.CSS&&CSS.escape?CSS.escape(x.id):x.id)+'"]');
      if(bar&&!bar.querySelector(".gbk")){ var k=document.createElement("span"); k.className="gbk"+(done===ids.length?" ok":""); k.textContent=done+"/"+ids.length; bar.appendChild(k); bar.title+=" · "+lab }
    });
  };
})();
/* Reihenfolge in der Liste durch langes Antippen und Ziehen */
(function(){
  var body=$("schBody"); if(!body) return;
  function rowAt(x,y){ var el=document.elementFromPoint(x,y); return el&&el.closest?el.closest("#schL .sc-r"):null }
  body.addEventListener("pointerdown",function(e){
    var n=e.target.closest&&e.target.closest("#schL .sc-r .t2h"); if(!n||(e.pointerType==="mouse"&&e.button!==0)) return;
    var row=n.closest(".sc-r"), id=row.getAttribute("data-id"); e.preventDefault();
    t2.drag={id:id,row:row,pid:e.pointerId,over:null}; row.classList.add("t2drag");
    try{ n.setPointerCapture(e.pointerId) }catch(x){}
  });
  body.addEventListener("pointermove",function(e){
    var l=t2.lp; if(l&&!t2.drag&&e.pointerId===l.pid&&Math.hypot(e.clientX-l.x,e.clientY-l.y)>8){ clearTimeout(l.t); t2.lp=null }
    var d=t2.drag; if(!d||e.pointerId!==d.pid) return; e.preventDefault();
    var r=rowAt(e.clientX,e.clientY); if(d.over&&d.over!==r) d.over.classList.remove("t2over"); if(r&&r!==d.row){ r.classList.add("t2over"); d.over=r } else d.over=null;
  });
  function end(e){
    var l=t2.lp; if(l){ clearTimeout(l.t); t2.lp=null }
    var d=t2.drag; if(!d||(e&&e.pointerId!==d.pid)) return; t2.drag=null; d.row.classList.remove("t2drag"); if(d.over) d.over.classList.remove("t2over");
    t2.noClick=Date.now();
    var tgt=d.over&&d.over.getAttribute("data-id"); if(!tgt||tgt===d.id) return;
    var pr=S.project, s=schGet(pr), C=schCompute(s,sdToday(),schTaskMap(pr)), a=C.by[d.id], b=C.by[tgt]; if(!a||!b) return;
    var pa=(a.p&&C.by[a.p]&&C.by[a.p].ph)?a.p:"", pb=(b.p&&C.by[b.p]&&C.by[b.p].ph)?b.p:"";
    if(pa!==pb){ schMsg("Nur innerhalb derselben Phase verschiebbar. Die Phase änderst du im Termin selbst.","warn"); return }
    var sib=(C.kids[pa]||[]).slice(), i=sib.indexOf(a), j=sib.indexOf(b); if(i<0||j<0) return;
    sib.splice(i,1); sib.splice(j,0,a); var now=Date.now();
    sib.forEach(function(x,k){ var it=s.items.filter(function(y){return y.id===x.id})[0]; if(it&&it.o!==k+1){ it.o=k+1; it.m=now } });
    schPut(pr,s); sc.sel=d.id; schRender(); schMsg("Reihenfolge geändert.","");
  }
  body.addEventListener("pointerup",end); body.addEventListener("pointercancel",end);
  body.addEventListener("click",function(e){ if(Date.now()-t2.noClick<400){ e.stopPropagation(); e.preventDefault() } },true);
})();
