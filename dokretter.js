"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Gelöschte Dokumente wiederherstellen.
   Beim Löschen eines Dokuments wird der Eintrag nur als gelöscht markiert (del, wie bei allen Projektlisten). Die Datei in Teams und die
   Seitenbilder auf dem Gerät werden dabei nicht entfernt. Dieses Modul zeigt die gelöschten Einträge in „Dokumente“ und im Projektbereich
   „Dokumente“ an und holt sie mit einem Tipp zurück. Die Wiederherstellung wird wie jede Änderung mit den anderen Geräten abgeglichen.
   Nichts wird endgültig gelöscht. Fehlen die Seitenbilder auf diesem Gerät, lädt „Für offline laden“ im Dokument sie aus Teams. */
(function(){
  if(typeof pjGet!=="function"||typeof dkRender!=="function") return;
  function dels(pr){ try{ return pjGet(pr).dc.l.filter(function(x){ return x&&x.del&&!x.sup }).sort(function(a,b){ return (b.m||0)-(a.m||0) }) }catch(e){ return [] } }
  function when(t){ if(!t) return ""; var d=new Date(t); return pad(d.getDate())+"."+pad(d.getMonth()+1)+"."+d.getFullYear()+" "+pad(d.getHours())+":"+pad(d.getMinutes()) }
  function html(pr){
    var l=dels(pr); if(!l.length) return "";
    return '<details class="drbin" style="margin:12px 0;border:1px solid var(--line);border-radius:12px;padding:8px 10px;background:var(--surface)"><summary style="cursor:pointer;font-weight:600">Gelöschte Dokumente ('+l.length+')</summary>'
      +'<div class="help" style="margin:6px 0">Gelöscht wird nur der Eintrag in der Liste. Die Datei in Teams bleibt erhalten. Mit „Wiederherstellen“ erscheint das Dokument wieder, auch auf deinen anderen Geräten.</div>'
      +l.map(function(x){ return '<div class="row" style="align-items:center;gap:8px;margin:4px 0"><div style="flex:1;min-width:0"><div style="font-weight:600;overflow-wrap:anywhere">'+esc(x.n||"Dokument ohne Namen")+'</div><div class="help">'+esc([x.k,x.hk,x.gw].filter(Boolean).join(" · "))+(x.tf?' · in Teams: '+esc(x.tf.o):'')+' · gelöscht '+when(x.m)+'</div></div><button type="button" class="small primary" data-dr="'+esc(x.id)+'">Wiederherstellen</button></div>' }).join("")
      +'</details>';
  }
  /* Bereich „Dokumente“ (Kacheln) */
  var odr=window.dkRender;
  window.dkRender=function(){
    var r=odr.apply(this,arguments);
    try{
      if($("doks").hidden) return r; var old=document.getElementById("drBin1"); if(old) old.remove();
      var h=html(S.project); if(!h) return r; var g=$("dkGrid"), d=document.createElement("div"); d.id="drBin1"; d.innerHTML=h; g.parentNode.insertBefore(d,g.nextSibling);
    }catch(e){}
    return r;
  };
  /* Projektbereich „Dokumente“ (Liste) */
  var ol=window.rmList;
  if(typeof ol==="function") window.rmList=function(pr,k){
    var h=ol.apply(this,arguments); if(k!=="dc") return h;
    try{ return h+html(pr) }catch(e){ return h }
  };
  /* Hinweis nach dem Löschen */
  var orm=window.pjRemove;
  if(typeof orm==="function") window.pjRemove=function(pr,k,id){
    var r=orm.apply(this,arguments);
    if(k==="dc") toast("Dokument gelöscht. Du findest es unter „Gelöschte Dokumente“ und kannst es zurückholen.");
    return r;
  };
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("[data-dr]"); if(!b||!S.project) return;
    var pr=S.project, id=b.getAttribute("data-dr"), it=dels(pr).filter(function(x){return x.id===id})[0]; if(!it) return;
    e.preventDefault(); e.stopPropagation();
    var c=JSON.parse(JSON.stringify(it)); delete c.del; pjSet(pr,"dc",c);
    toast("„"+(c.n||"Dokument")+"“ ist wieder da.");
    try{ dkRender() }catch(x){} try{ if(typeof pjRender==="function") pjRender() }catch(x2){}
    if(typeof sySync==="function") setTimeout(function(){ sySync(true) },300);
  },true);
})();
