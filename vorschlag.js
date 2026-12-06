"use strict";
/* BauLog: Automatik mit Bestätigung. Die App schlägt vor, ändert aber nichts ohne dein Tippen.
   „Später“ blendet einen Vorschlag für heute aus. Vorschläge: überfällige Aufgaben (Frist +7 Tage oder erledigt),
   viele Fotos heute (Protokoll starten). */
(function(){
  function today(){ var d=new Date(); return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate()) }
  function dis(){ var m=store.get("bf_vsdis",{})||{}; if(m._d!==today()) m={_d:today()}; return m }
  function plus(iso,n){ var p=iso.split("-"), d=new Date(+p[0],+p[1]-1,+p[2]+n); return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate()) }
  function list(){
    var pr=S.project, out=[], m=dis(); if(!pr) return out;
    try{ tkOpenList(pr).forEach(function(t){
      if(!/^\d{4}-\d{2}-\d{2}$/.test(t.bis||"")||!tkIsoLate(t.bis)||m["t"+t.id]) return;
      out.push({k:"t"+t.id,id:t.id,type:"task",txt:(t.was.length>60?t.was.slice(0,58)+"…":t.was),sub:"seit "+tkDate(t.bis)+" überfällig"+(t.wer?" · "+t.wer:"")});
    }) }catch(e){}
    var d0=new Date(); d0.setHours(0,0,0,0);
    var n=S.photos.filter(function(p){ return p.project===pr&&!p.deleted&&p.time>=d0.getTime() }).length;
    if(n>=5&&!m.prot&&!(store.get("bf_protdraft|"+pr,"")||"")) out.push({k:"prot",type:"prot",txt:n+" Fotos heute: Protokoll erstellen?",sub:"Öffnet das Protokoll, du prüfst alles vor dem Ablegen."});
    return out.slice(0,5);
  }
  window.vsHtml=function(){
    var l=list(); if(!l.length) return "";
    return '<div class="tg-sec"><div class="v6-lbl">Vorschläge (nur mit deiner Bestätigung)</div>'+l.map(function(x){
      var bt=x.type==="task"?'<button type="button" class="small" data-vs="p7" data-id="'+esc(x.id)+'">Frist +7 Tage</button><button type="button" class="small" data-vs="done" data-id="'+esc(x.id)+'">Erledigt</button>':'<button type="button" class="small primary" data-vs="prot">Protokoll öffnen</button>';
      return '<div class="v6-rowi tg-vs"><div><b>'+esc(x.txt)+'</b><span>'+esc(x.sub)+'</span></div><div class="row" style="gap:6px;flex-wrap:wrap">'+bt+'<button type="button" class="small" data-vs="later" data-k="'+esc(x.k)+'">Später</button></div></div>';
    }).join("")+'</div>';
  };
  function refresh(){ try{ v6Start() }catch(e){} }
  document.addEventListener("click",function(e){
    var b=e.target.closest("#tgX [data-vs]"); if(!b) return; e.stopPropagation(); var a=b.getAttribute("data-vs"), pr=S.project, id=b.getAttribute("data-id");
    if(a==="later"){ var m=dis(); m[b.getAttribute("data-k")]=1; store.set("bf_vsdis",m); refresh(); return }
    if(a==="p7"){ var t=tkOpenList(pr).filter(function(x){ return x.id===id })[0]; if(!t) return; var base=tkIsoLate(t.bis)?today():t.bis; tkUpdate(pr,id,{bis:plus(base,7)}); toast("Frist auf "+tkDate(plus(base,7))+" gesetzt."); refresh(); return }
    if(a==="done"){ tkUpdate(pr,id,{status:"erledigt"}); toast("Aufgabe als erledigt markiert."); refresh(); return }
    if(a==="prot"){ var m2=dis(); m2.prot=1; store.set("bf_vsdis",m2); document.getElementById("protBtn").click() }
  },true);
})();
