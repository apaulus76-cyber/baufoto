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
  /* Entfernte Anhänge: Seitenbilder werden vor dem Entfernen als Sicherung b|<Projekt>|<id> auf dem Gerät behalten */
  var bk={pr:"",ids:{}};
  function bkLoad(){ var pr=S.project; if(!pr||typeof dbAllS!=="function") return Promise.resolve(false);
    return dbAllS("docs").then(function(all){ var m={}, n=0, pre="b|"+pr+"|"; all.forEach(function(r){ var k=String(r.id); if(k.indexOf(pre)===0&&r.pages&&r.pages.length){ m[k.slice(pre.length)]=r.pages.length; n++ } });
      var sg=JSON.stringify(m), ch=sg!==JSON.stringify(bk.ids)||bk.pr!==pr; bk.ids=m; bk.pr=pr; return ch }).catch(function(){ return false });
  }
  function bkItems(pr){ if(bk.pr!==pr) return []; try{ return pjLive(pjGet(pr),"dc").filter(function(x){ return !x.at&&bk.ids[x.id] }) }catch(e){ return [] } }
  function bkHtml(pr){
    var l=bkItems(pr); if(!l.length) return "";
    return '<details class="drbin" style="margin:12px 0;border:1px solid var(--line);border-radius:12px;padding:8px 10px;background:var(--surface)"><summary style="cursor:pointer;font-weight:600">Entfernte Anhänge ('+l.length+')</summary>'
      +'<div class="help" style="margin:6px 0">Der Anhang wurde entfernt, ein Exemplar liegt noch auf diesem Gerät. Mit „Anhang zurückholen“ ist er wieder da.</div>'
      +l.map(function(x){ return '<div class="row" style="align-items:center;gap:8px;margin:4px 0"><div style="flex:1;min-width:0"><div style="font-weight:600;overflow-wrap:anywhere">'+esc(x.n||"Dokument ohne Namen")+'</div><div class="help" style="margin:0">'+bk.ids[x.id]+' Seite(n)</div></div><button type="button" class="small" data-dra="'+esc(x.id)+'">Anhang zurückholen</button></div>' }).join("")
      +'</details>';
  }
  function html(pr){
    var l=dels(pr); if(!l.length) return bkHtml(pr);
    return '<details class="drbin" style="margin:12px 0;border:1px solid var(--line);border-radius:12px;padding:8px 10px;background:var(--surface)"><summary style="cursor:pointer;font-weight:600">Gelöschte Dokumente ('+l.length+')</summary>'
      +'<div class="help" style="margin:6px 0">Gelöscht wird nur der Eintrag in der Liste. Die Datei in Teams bleibt erhalten. Mit „Wiederherstellen“ erscheint das Dokument wieder, auch auf deinen anderen Geräten.</div>'
      +l.map(function(x){ return '<div class="row" style="align-items:center;gap:8px;margin:4px 0"><div style="flex:1;min-width:0"><div style="font-weight:600;overflow-wrap:anywhere">'+esc(x.n||"Dokument ohne Namen")+'</div><div class="help">'+esc([x.k,x.hk,x.gw].filter(Boolean).join(" · "))+(x.tf?' · in Teams: '+esc(x.tf.o):'')+' · gelöscht '+when(x.m)+'</div></div><button type="button" class="small primary" data-dr="'+esc(x.id)+'">Wiederherstellen</button></div>' }).join("")
      +'</details>'+bkHtml(pr);
  }
  /* Bereich „Dokumente“ (Kacheln) */
  var odr=window.dkRender;
  window.dkRender=function(){
    var r=odr.apply(this,arguments);
    try{
      if(!$("doks").hidden) bkLoad().then(function(ch){ if(ch&&!$("doks").hidden) window.dkRender() });
      if($("doks").hidden) return r; var old=document.getElementById("drBin1"); if(old) old.remove();
      var h=html(S.project); if(!h) return r; var g=$("dkGrid"), d=document.createElement("div"); d.id="drBin1"; d.innerHTML=h; g.parentNode.insertBefore(d,g.nextSibling);
    }catch(e){}
    return r;
  };
  /* Projektbereich „Dokumente“ (Liste) */
  var ol=window.rmList;
  if(typeof ol==="function") window.rmList=function(pr,k){
    var h=ol.apply(this,arguments); if(k!=="dc") return h;
    try{ if(bk.pr!==pr) bkLoad().then(function(ch){ if(ch) try{ pjRender() }catch(x){} }); return h+html(pr) }catch(e){ return h }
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
  /* „Anhang entfernen“: erst sichern, dann entfernen wie bisher */
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest('[data-r="dcFileDel"]'); if(!b||!S.project) return;
    var card=b.closest(".rmc"), id=card?card.getAttribute("data-id"):""; if(!id) return;
    var pr=S.project, dd=pjLive(pjGet(pr),"dc").filter(function(x){return x.id===id})[0]; if(!dd) return;
    e.preventDefault(); e.stopPropagation();
    rmDocGet("d|"+pr+"|"+id).then(function(r){
      var keep=(r&&r.pages&&r.pages.length)?rmDocPut("b|"+pr+"|"+id,r.pages):Promise.resolve();
      return keep.then(function(){ return rmDocDel("d|"+pr+"|"+id) });
    }).then(function(){
      dd.at=0; pjSet(pr,"dc",dd); pjRender(); toast("Anhang entfernt. Du kannst ihn unter „Entfernte Anhänge“ zurückholen.");
      bkLoad().then(function(){ try{ pjRender() }catch(x){} try{ window.dkRender() }catch(y){} });
    });
  },true);
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("[data-dra]"); if(!b||!S.project) return;
    var pr=S.project, id=b.getAttribute("data-dra"), dd=pjLive(pjGet(pr),"dc").filter(function(x){return x.id===id})[0]; if(!dd) return;
    e.preventDefault(); e.stopPropagation();
    rmDocGet("b|"+pr+"|"+id).then(function(r){
      if(!r||!r.pages||!r.pages.length){ toast("Die Sicherung ist auf diesem Gerät nicht mehr vorhanden."); return }
      return rmDocPut("d|"+pr+"|"+id,r.pages).then(function(){ dd.at=r.pages.length; pjSet(pr,"dc",dd); return rmDocDel("b|"+pr+"|"+id) }).then(function(){
        toast("Anhang von „"+(dd.n||"Dokument")+"“ ist wieder da.");
        return bkLoad().then(function(){ try{ pjRender() }catch(x){} try{ window.dkRender() }catch(y){} if(typeof sySync==="function") setTimeout(function(){ sySync(true) },300) });
      });
    });
  },true);
})();
