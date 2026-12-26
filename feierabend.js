"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 10.16: Feierabend in einem Durchgang: Zeit buchen und die Fotos von heute zuordnen. Es wird nichts an Gewerke oder Kunden gesendet. */
(function(){
  if(typeof ztLive!=="function"||typeof savePhoto!=="function"||!window.jtUndo) return;
  var sel={}, selPr="", stoppen=true, last="", tick=0;
  var box=document.createElement("div"); box.id="jtFa"; box.hidden=true; box.setAttribute("role","dialog"); box.setAttribute("aria-label","Feierabend"); document.body.appendChild(box);
  var css=document.createElement("style");
  css.textContent='#jtFa{position:fixed;inset:0;z-index:60;background:var(--bg,#f1f5f9);display:flex;flex-direction:column}#jtFa[hidden]{display:none}'
    +'#jtFa .faT{display:flex;gap:10px;align-items:center;padding:calc(8px + env(safe-area-inset-top)) 12px 8px}body:has(#stDot) #jtFa .faT{padding-right:56px}#jtFa h2{margin:0;font-size:23px;flex:1}#jtFa h3{margin:14px 0 6px;font-size:19px}'
    +'#jtFa .faM{flex:1;overflow-y:auto;padding:0 12px 90px;-webkit-overflow-scrolling:touch}#jtFa .faM>*{max-width:760px;margin-left:auto;margin-right:auto}'
    +'#jtFa button{min-height:52px;font-size:17px;border-radius:12px}'
    +'#jtFa .faK{background:var(--surface,#fff);border:2px solid var(--line,#cbd5e1);border-radius:14px;padding:12px;margin-bottom:10px}'
    +'#jtFa .faH{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin-top:8px}#jtFa .faH button{padding:0;font-weight:800}'
    +'#jtFa .faZ{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:6px}#jtFa .faZ button{min-width:52px}'
    +'#jtFa label{display:flex;gap:12px;align-items:center;min-height:52px;font-weight:700}#jtFa label input{width:28px;height:28px;flex:none}'
    +'#jtFa .faG{display:grid;grid-template-columns:repeat(auto-fill,minmax(98px,1fr));gap:8px}#jtFa .faF{padding:0;border:3px solid transparent;background:var(--surface,#fff);overflow:hidden;position:relative;display:block;color:inherit}#jtFa .faF img{display:block;width:100%;aspect-ratio:1;object-fit:cover}#jtFa .faF span{display:block;font-size:13px;padding:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
    +'#jtFa .faF[aria-pressed=true]{border-color:#0b4fd6}#jtFa .faF[aria-pressed=true]::after{content:"✓";position:absolute;top:4px;right:4px;width:30px;height:30px;border-radius:15px;background:#0b4fd6;color:#fff;font-weight:800;line-height:30px}'
    +'#jtFa .faR{position:sticky;bottom:0;background:var(--surface,#fff);border:3px solid #0b4fd6;border-radius:14px;padding:10px;margin-top:8px;max-height:38vh;overflow-y:auto}#jtFa .faR div{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}#jtFa .faR button{padding:0 14px}'
    +'#jtFa .faB{padding:8px 12px calc(8px + env(safe-area-inset-bottom))}#jtFa .faB button{display:block;width:100%;max-width:760px;margin:0 auto;min-height:60px;background:#0b4fd6;color:#fff;border:0;font-size:20px;font-weight:800}';
  document.head.appendChild(css);
  function kurz(pr){ return String(pr).replace("/Projekt "," · ") }
  function heute(){ return isoToday() }
  function fotos(){ return (S.photos||[]).filter(function(p){ return p&&!p.deleted&&!p.fail&&p.time&&shDay(p.time)===heute() }).sort(function(a,b){ return a.time-b.time }) }
  function zeiten(){ return ztLive().filter(function(x){ return shDay(x.s)===heute() }).sort(function(a,b){ return a.s-b.s }) }
  /* Projekte, an denen heute gearbeitet wurde: Fotos, Zeit, fertige Räume. Sonst das aktuelle. */
  function projekte(){
    var a=[]; function add(x){ if(x&&a.indexOf(x)<0) a.push(x) }
    var r=ztRun(); if(r) add(r.pr);
    zeiten().forEach(function(x){ add(x.pr) }); fotos().forEach(function(p){ add(p.project) });
    if(window.s3api) s3api.projects().forEach(function(pr){ if(pjLive(pjGet(pr),"rm").some(function(x){ return x.fertig===heute() })) add(pr) });
    if(!a.length) add(S.project); return a;
  }
  function orte(pr){ var out=rmLocs(pr); DEFAULT_LOCS.concat(S.custom).forEach(function(l){ if(out.indexOf(l)<0) out.push(l) }); return out }
  function offen(){ return fotos().length }
  function html(){
    var r=ztRun(), Z=zeiten(), F=fotos(), P=projekte(), h='<h3>1 · Zeit buchen</h3>';
    var summe=Z.reduce(function(s,x){ return s+ztDur(x) },0);
    if(r) h+='<div class="faK"><b>Läuft gerade: '+ztHm(Date.now()-r.s)+' h</b><br>'+esc(r.act)+' · '+esc(kurz(r.pr))+'<label><input type="checkbox" id="faStop"'+(stoppen?" checked":"")+'> Beim Abschließen stoppen und buchen</label></div>';
    P.forEach(function(pr){
      h+='<div class="faK"><b>'+esc(kurz(pr))+'</b>';
      var l=Z.filter(function(x){ return x.pr===pr });
      h+=l.map(function(x){ return '<div class="faZ"><span>✓ '+ztHm(ztDur(x))+' h · '+esc(x.act)+' · '+ztTime(x.s)+'–'+ztTime(x.e)+'</span><button type="button" data-fa="weg" data-id="'+x.id+'" aria-label="Buchung entfernen">✕</button></div>' }).join("");
      if(!l.length&&!(r&&r.pr===pr)) h+='<div style="margin-top:4px;color:#b45309;font-weight:700">Heute noch keine Zeit gebucht</div>';
      h+='<div class="faH">'+[[0.5,"+½ h"],[1,"+1 h"],[2,"+2 h"],[4,"+4 h"],[8,"+8 h"]].map(function(o){ return '<button type="button" data-fa="h" data-h="'+o[0]+'" data-pr="'+esc(pr)+'">'+o[1]+'</button>' }).join("")+'</div></div>';
    });
    if(summe) h+='<p style="margin:0"><b>Heute gebucht: '+ztHm(summe)+' h</b></p>';
    h+='<h3>2 · Fotos von heute ('+F.length+')</h3>';
    if(!F.length) return h+'<p>Heute wurden keine Fotos aufgenommen.</p>';
    h+='<p style="margin-top:0">Liegt eines im falschen Raum: antippen, dann den richtigen Raum wählen.</p>';
    P.forEach(function(pr){
      var l=F.filter(function(p){ return p.project===pr }); if(!l.length) return;
      if(P.length>1) h+='<p style="margin:8px 0 4px"><b>'+esc(kurz(pr))+'</b></p>';
      h+='<div class="faG">'+l.map(function(p){ return '<button type="button" class="faF" data-fa="foto" data-id="'+p.id+'" aria-pressed="'+!!sel[p.id]+'"><img alt="Foto '+esc(p.loc||"")+'" src="'+(p.thumbAnn||p.thumb||"")+'"><span>'+esc(p.loc||"ohne Raum")+'</span></button>' }).join("")+'</div>';
    });
    var n=Object.keys(sel).length;
    if(n) h+='<div class="faR"><b>'+n+(n===1?" Foto":" Fotos")+' verschieben nach</b><div>'+orte(selPr).map(function(o){ return '<button type="button" data-fa="ort" data-o="'+esc(o)+'">'+esc(o)+'</button>' }).join("")+'</div></div>';
    return h;
  }
  function paint(){
    if(box.hidden) return; var h=html(), m=box.querySelector(".faM"); if(h===last) return;
    var y=m.scrollTop; m.innerHTML=h; m.scrollTop=y; last=h;
  }
  function open(){
    sel={}; selPr=""; stoppen=true; last="";
    box.innerHTML='<div class="faT"><h2>Feierabend</h2><button type="button" data-fa="zu">Schließen</button></div><div class="faM"></div><div class="faB"><button type="button" data-fa="fertig">✓ Feierabend</button></div>';
    box.hidden=false; paint(); clearInterval(tick); tick=setInterval(paint,5000);
  }
  function close(){ box.hidden=true; clearInterval(tick) }
  function setzeOrt(p,nl){ if(typeof fmMove==="function") fmMove(p,nl); p.loc=nl; p.up={jpg:false,ann:false,json:false}; p.vk={}; p.vchk=false; p.fail=null; return savePhoto(p) }
  function nachher(){ try{ renderStatus(); renderList(); pump() }catch(e){} paint() }
  box.addEventListener("change",function(e){ if(e.target.id==="faStop"){ stoppen=e.target.checked; last="" } });
  box.addEventListener("click",function(e){
    var b=e.target.closest("button[data-fa]"); if(!b) return; var a=b.getAttribute("data-fa");
    if(a==="zu"){ close(); return }
    if(a==="h"){
      var pr=b.getAttribute("data-pr"), ms=+b.getAttribute("data-h")*36e5, Z=zeiten();
      var s=Z.length?Math.max.apply(null,Z.map(function(x){ return x.e })):new Date(heute()+"T07:00:00").getTime();
      var acts=ztActs(), act=acts.filter(function(x){ return /montage/i.test(x) })[0]||acts[0];
      var x=ztSave({id:ztId(),pr:pr,act:act,s:s,e:s+ms,nt:"",tk:"",tt:""});
      jtUndo(ztHm(ms)+" h gebucht",function(){ ztDel(x.id); paint() });
    }
    else if(a==="weg"){
      var id=b.getAttribute("data-id"), alt=zeiten().filter(function(x){ return x.id===id })[0]; if(!alt) return; var kopie=Object.assign({},alt);
      ztDel(id); jtUndo("Buchung entfernt",function(){ ztSave(Object.assign({},kopie,{del:undefined})); paint() });
    }
    else if(a==="foto"){
      var fid=b.getAttribute("data-id"), p=fotos().filter(function(x){ return String(x.id)===fid })[0]; if(!p) return;
      if(selPr!==p.project){ sel={}; selPr=p.project }
      if(sel[p.id]) delete sel[p.id]; else sel[p.id]=1;
    }
    else if(a==="ort"){
      var nl=b.getAttribute("data-o"), ps=fotos().filter(function(p){ return sel[p.id]&&p.loc!==nl }), vor=ps.map(function(p){ return {p:p,loc:p.loc} });
      sel={};
      Promise.all(ps.map(function(p){ return setzeOrt(p,nl) })).then(nachher);
      if(ps.length) jtUndo(ps.length+(ps.length===1?" Foto":" Fotos")+" → "+nl,function(){ Promise.all(vor.map(function(o){ return setzeOrt(o.p,o.loc) })).then(nachher) });
    }
    else if(a==="fertig"){
      var r=ztRun(), out=null; if(r&&stoppen) out=ztStop(true);
      var sum=zeiten().reduce(function(s,x){ return s+ztDur(x) },0), n=offen();
      close();
      jtUndo("Feierabend · "+ztHm(sum)+" h gebucht · "+n+(n===1?" Foto":" Fotos"),function(){ if(r&&stoppen){ if(out) ztDel(out.id); store.set("bf_ztrun",r); ztChip() } open() });
      return;
    }
    paint();
  });
  window.feierabend=open;
})();
