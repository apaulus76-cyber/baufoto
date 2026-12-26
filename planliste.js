"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 10.8: Pin-Liste neben dem Plan, Pins mit Symbol und fortlaufender Nummer je Projekt (Farbe = Status), Räume nach Montagestand gefärbt. */
(function(){
  if(typeof plRenderPins!=="function"||typeof pv==="undefined"||!document.getElementById("pvStage")) return;
  var $=function(i){ return document.getElementById(i) };
  var SYM={m:"!",h:"i",a:"✓",f:"▣"}, STC={offen:"#B3261E","in Arbeit":"#E0A100",erledigt:"#2E7D32"};
  var flt={st:"offene",wer:"",loc:""}, openList=false, draw=null;
  function st(x){ return x.st||"offen" }
  function hit(x){ return (flt.st==="alle"||(flt.st==="offene"?st(x)!=="erledigt":st(x)===flt.st))&&(!flt.wer||(x.wer||"")===flt.wer)&&(!flt.loc||(x.loc||"")===flt.loc) }
  function plain(x){ var c=pinCat(x); return c!=="w"&&c!=="x" }

  /* ---------- Nummern ---------- */
  function number(cur){
    var all=S.plans.filter(function(p){ return p.project===cur.project&&!p.deleted }), max=0, dirty=[];
    all.forEach(function(p){ (p.pins||[]).forEach(function(x){ if(+x.nr>max) max=+x.nr }) });
    all.forEach(function(p){ var ch=false; (p.pins||[]).forEach(function(x){ if(!x.del&&plain(x)&&!x.nr){ x.nr=++max; ch=true } }); if(ch) dirty.push(p) });
    dirty.forEach(function(p){ plTouch(p) });
  }

  /* ---------- Aufbau ---------- */
  var view=$("planView"), stage=$("pvStage");
  var row=document.createElement("div"); row.id="pl8row"; stage.parentNode.insertBefore(row,stage); row.appendChild(stage);
  var side=document.createElement("div"); side.id="pl8"; row.appendChild(side);
  var rb=document.createElement("button"); rb.type="button"; rb.id="pvRoom"; rb.textContent="+ Raumfläche"; $("pvAdd").parentNode.insertBefore(rb,$("pvAdd").nextSibling);
  var css=document.createElement("style");
  css.textContent='#planView>#pl8row{grid-column:2;grid-row:2/5}#pl8row{flex:1;display:flex;min-height:0;position:relative}#pl8row>#pvStage{flex:1;min-width:0;height:auto}'
    +'#pl8{width:300px;flex:none;overflow:auto;border-left:1px solid var(--line);background:var(--surface,#fff);padding:8px}'
    +'@media (max-width:699px){#pl8row{flex-direction:column}#pl8{width:auto;border-left:0;border-top:1px solid var(--line);max-height:45%;padding:6px 8px}#pl8:not(.open) .pl8b{display:none}}'
    +'#pl8 .pl8h{width:100%;text-align:left;font-weight:600}@media (min-width:700px){#pl8 .pl8h{pointer-events:none;border:0;background:none;padding:0 0 6px}}'
    +'.pl8c{display:flex;gap:4px;flex-wrap:wrap;margin:6px 0}.pl8c button{font-size:13px;padding:4px 10px;min-height:36px!important}.pl8c button[aria-pressed=true]{background:#1e2a3a;color:#fff}'
    +'#pl8 select{width:100%;margin-bottom:6px}.pl8i{display:flex;gap:8px;align-items:center;width:100%;text-align:left;border:0;border-bottom:1px solid var(--line);border-radius:0;background:none;padding:6px 0;min-height:48px}'
    +'.pl8n{flex:none;min-width:40px;border-radius:14px;color:#fff;font:700 12px system-ui;padding:5px 6px;text-align:center}'
    +'#pvPins .pin.n8{background:var(--pc)!important;color:#fff!important}#pvPins .pin.n8 b{font-size:12px!important;white-space:nowrap}#pvPins .pin.hi{outline:4px solid #2b7bf0;outline-offset:2px}'
    +'#pvRooms .rm8{position:absolute;box-sizing:border-box;border:calc(2px * var(--inv,1)) solid;pointer-events:none}'
    +'#pvRooms button{pointer-events:auto;position:absolute;left:0;top:0;transform:scale(var(--inv,1));transform-origin:0 0;min-height:0!important;padding:3px 7px;font:600 12px system-ui;border:0;border-radius:0 0 8px 0;color:#fff;white-space:nowrap}'
    +'#rm8ed{position:absolute;box-sizing:border-box;border:3px dashed #0B4FD6;background:rgba(11,79,214,.18);cursor:move;touch-action:none}#rm8ed b{position:absolute;width:48px;height:48px;border-radius:24px;background:rgba(255,255,255,.9);border:4px solid #0B4FD6;box-sizing:border-box}#rm8ed [data-h=nw]{left:-24px;top:-24px;cursor:nwse-resize}#rm8ed [data-h=ne]{right:-24px;top:-24px;cursor:nesw-resize}#rm8ed [data-h=sw]{left:-24px;bottom:-24px;cursor:nesw-resize}#rm8ed [data-h=se]{right:-24px;bottom:-24px;cursor:nwse-resize}#rm8bar{position:absolute;left:8px;right:8px;bottom:8px;display:flex;gap:8px;justify-content:center}#rm8bar button{min-height:52px;flex:1;max-width:240px}'
    +'#pl8draw{position:absolute;z-index:5;cursor:crosshair;touch-action:none;background:rgba(43,123,240,.06)}#pl8draw i{position:absolute;border:2px dashed #2b7bf0;background:rgba(43,123,240,.18)}';
  document.head.appendChild(css);

  /* ---------- Räume (im Projekt gespeichert, damit sie mit dem Team abgeglichen werden) ---------- */
  function areas(pr){ var l=(pjGet(pr).lf||{}).pr; return Array.isArray(l)?l.filter(function(a){ return !a.del }):[] }
  function saveAreas(pr,l){ var p=pjGet(pr), o=p.lf||{}, now=Date.now(), id=function(a){ return a.p+"|"+a.r }, old={};
    [].concat(o.pr||[]).forEach(function(a){ old[id(a)]=a });
    l.forEach(function(a){ if(!a.m) a.m=now; old[id(a)]=a });
    var keep={}; l.forEach(function(a){ keep[id(a)]=1 }); Object.keys(old).forEach(function(k){ if(!keep[k]&&!old[k].del){ old[k]={p:old[k].p,r:old[k].r,del:1,m:now} } });
    o.pr=Object.keys(old).map(function(k){ return old[k] }); o.m=Date.now(); p.lf=o; pjPut(pr,p) }
  function roomState(pr,room){
    var s=schGet(pr), t=sdToday(), l=null, m=null; schLive(s).forEach(function(x){ if(x.mr===room){ if(x.mp==="l") l=x; if(x.mp==="m") m=x } });
    if(m&&+m.pr>=100) return {k:"montiert",c:"#2E7D32",m:m};
    var d=l?sdNum(l.s):sdNum(window.lfApi?lfApi.date(pr,room):"");
    return !isNaN(d)&&d<=t?{k:"geliefert",c:"#B97700",m:m}:{k:"offen",c:"#667085",m:m};
  }
  var layer=document.createElement("div"); layer.id="pvRooms"; $("pvWrap").insertBefore(layer,$("pvPins"));
  function rooms(){
    var p=pv.plan; layer.innerHTML=areas(p.project).filter(function(a){ return a.p===p.id }).map(function(a){ var z=roomState(p.project,a.r);
      return '<div class="rm8" style="left:'+(a.x*p.w)+'px;top:'+(a.y*p.h)+'px;width:'+(a.w*p.w)+'px;height:'+(a.h*p.h)+'px;border-color:'+z.c+';background:'+z.c+'30"><button type="button" data-rm8="'+esc(a.r)+'" style="background:'+z.c+'">'+esc(a.r)+' · '+z.k+'</button></div>' }).join("");
  }
  var m=document.createElement("div"); m.className="modal"; m.id="rm8Modal"; m.hidden=true; m.style.zIndex="60"; document.body.appendChild(m);
  function sheet(title,body){ m.innerHTML='<div class="sheet" role="dialog" aria-modal="true" aria-label="'+esc(title)+'"><h3 style="margin:0 0 8px">'+esc(title)+'</h3>'+body+'<div class="acts"><button type="button" data-x>Schließen</button></div></div>'; m.hidden=false }
  layer.addEventListener("pointerdown",function(e){ if(e.target.closest("button")) e.stopPropagation() });
  layer.addEventListener("click",function(e){ var b=e.target.closest("[data-rm8]"); if(!b) return; var r=b.getAttribute("data-rm8"), z=roomState(pv.plan.project,r);
    sheet(r,'<p>Stand: <b>'+z.k+'</b></p>'+(z.m?'<label class="chk"><input type="checkbox" data-mont="'+esc(r)+'"'+(z.k==="montiert"?" checked":"")+'><span>Fertig montiert</span></label>':'<div class="help">Zum Abhaken den Raum zuerst im Montageplan einplanen.</div>')+'<div style="display:flex;flex-direction:column;gap:8px;margin-top:10px"><button type="button" class="primary" data-rmedit="'+esc(r)+'" style="min-height:48px">Fläche verschieben oder Größe ändern</button><button type="button" data-rmname="'+esc(r)+'" style="min-height:48px">Anderer Raum oder eigene Bezeichnung</button><button type="button" class="danger small" data-rmdel="'+esc(r)+'">Fläche entfernen</button></div>') });
  window.mont8=function(pr,room,on){ var s=schGet(pr); s.items.forEach(function(x){ if(!x.del&&x.mp==="m"&&x.mr===room){ x.pr=on?100:0; x.m=Date.now() } }); schPut(pr,s) };
  m.addEventListener("click",function(e){ if(e.target===m||e.target.closest("[data-x]")){ m.hidden=true; return }
    var d=e.target.closest("[data-rmdel]"); if(d){ var r=d.getAttribute("data-rmdel"), pr=pv.plan.project; saveAreas(pr,areas(pr).filter(function(a){ return !(a.p===pv.plan.id&&a.r===r) })); m.hidden=true; rooms(); return }
    var ed=e.target.closest("[data-rmedit]"); if(ed){ m.hidden=true; editMode(ed.getAttribute("data-rmedit")); return }
    var nm=e.target.closest("[data-rmname]"); if(nm){ var alt=nm.getAttribute("data-rmname"); pickRoom("Fläche „"+alt+"“ gehört zu",function(neu){ umbenennen(alt,neu) }); return }
    var c=e.target.closest("[data-pick]"); if(c){ gewaehlt(c.hasAttribute("data-neu")?anlegen(c.getAttribute("data-pick")):c.getAttribute("data-pick")); return }
    if(e.target.closest("[data-own]")){ var n=anlegen($("rm8Name").value); if(!n){ toast("Bitte eine Bezeichnung eintippen."); return } gewaehlt(n) } });
  m.addEventListener("keydown",function(e){ if(e.key==="Enter"&&e.target.id==="rm8Name"){ var n=anlegen(e.target.value); if(n) gewaehlt(n) } });
  m.addEventListener("change",function(e){ var r=e.target.getAttribute("data-mont"); if(!r) return; mont8(pv.plan.project,r,e.target.checked); m.hidden=true; rooms() });

  /* Raumauswahl: vorhandene Räume, der nächste Behandlungsraum oder eine eigene Bezeichnung (wird als Raum im Projekt angelegt) */
  var onPick=null;
  function roomNames(){ var l=allLocs(); if(window.lfApi) lfApi.rooms(pv.plan.project).forEach(function(k){ if(l.indexOf(k)<0) l.push(k) }); return l }
  function pickRoom(title,done){
    onPick=done; var l=roomNames(), max=0; l.forEach(function(k){ var t=/^Behandlung (\d+)$/.exec(k); if(t&&+t[1]>max) max=+t[1] });
    var next="Behandlung "+(max+1);
    sheet(title,'<div style="display:flex;gap:6px;margin-bottom:8px"><input id="rm8Name" maxlength="60" placeholder="Eigene Bezeichnung" aria-label="Eigene Bezeichnung" style="flex:1;min-width:0;min-height:48px"><button type="button" class="primary" data-own style="min-height:48px">Übernehmen</button></div>'
      +'<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:6px">'+l.map(function(k){ return '<button type="button" data-pick="'+esc(k)+'" style="min-height:48px">'+esc(k)+'</button>' }).join("")
      +'<button type="button" data-pick="'+next+'" data-neu style="min-height:48px;border-style:dashed">+ '+next+'</button></div>');
  }
  function anlegen(n){ var pr=pv.plan.project; n=String(n||"").replace(/[.\\\/:*?"<>|#%]+/g,"-").trim().slice(0,60); if(!n) return "";
    var hit=roomNames().filter(function(k){ return k.toLowerCase()===n.toLowerCase() })[0]; if(hit) return hit;
    pjSet(pr,"rm",{id:pjId("rm"),n:n}); try{ renderChips() }catch(e){} return n }
  function gewaehlt(n){ m.hidden=true; var f=onPick; onPick=null; if(f&&n) f(n) }

  /* Fläche nachträglich ändern: verschieben (in der Fläche ziehen) und an den vier Ecken größer oder kleiner ziehen */
  function editMode(room){
    drawMode("");
    var P=pv.plan, ar=areas(P.project).filter(function(a){ return a.p===P.id&&a.r===room })[0]; if(!ar) return;
    var o=document.createElement("div"); o.id="pl8draw"; draw=o;
    o.style.cssText="left:"+stage.offsetLeft+"px;top:"+stage.offsetTop+"px;width:"+stage.offsetWidth+"px;height:"+stage.offsetHeight+"px;cursor:default";
    o.innerHTML='<div id="rm8ed">'+["nw","ne","sw","se"].map(function(k){ return '<b data-h="'+k+'" aria-label="Ecke ziehen"></b>' }).join("")+'</div><div id="rm8bar"><button type="button" data-ed="ab">Abbrechen</button><button type="button" class="primary" data-ed="ok">Fläche speichern</button></div>';
    row.appendChild(o); [].forEach.call(layer.children,function(d){ if(d.firstChild&&d.firstChild.getAttribute("data-rm8")===room) d.style.visibility="hidden" }); $("pvHelp").textContent="„"+room+"“: In der Fläche ziehen zum Verschieben, an den Ecken zum Ändern der Größe.";
    var box=o.firstChild, k={x0:ar.x,y0:ar.y,x1:ar.x+ar.w,y1:ar.y+ar.h}, g=null;
    function zeig(){ box.style.left=(pv.tx+k.x0*P.w*pv.s)+"px"; box.style.top=(pv.ty+k.y0*P.h*pv.s)+"px"; box.style.width=((k.x1-k.x0)*P.w*pv.s)+"px"; box.style.height=((k.y1-k.y0)*P.h*pv.s)+"px" }
    zeig();
    function c(v){ return Math.max(0,Math.min(1,v)) }
    box.addEventListener("pointerdown",function(e){ e.preventDefault(); box.setPointerCapture(e.pointerId); var q=plToPlan(e.clientX,e.clientY); g={h:e.target.getAttribute("data-h")||"",q:q,k:Object.assign({},k)} });
    box.addEventListener("pointermove",function(e){ if(!g) return; var q=plToPlan(e.clientX,e.clientY), dx=q.x-g.q.x, dy=q.y-g.q.y, s=g.k;
      if(!g.h){ var w=s.x1-s.x0, h=s.y1-s.y0; k.x0=Math.max(0,Math.min(1-w,s.x0+dx)); k.y0=Math.max(0,Math.min(1-h,s.y0+dy)); k.x1=k.x0+w; k.y1=k.y0+h }
      else { if(g.h[1]==="w") k.x0=Math.min(c(s.x0+dx),s.x1-.02); else k.x1=Math.max(c(s.x1+dx),s.x0+.02); if(g.h[0]==="n") k.y0=Math.min(c(s.y0+dy),s.y1-.02); else k.y1=Math.max(c(s.y1+dy),s.y0+.02) }
      zeig() });
    box.addEventListener("pointerup",function(){ g=null }); box.addEventListener("pointercancel",function(){ g=null });
    o.lastChild.addEventListener("click",function(e){ var b=e.target.closest("[data-ed]"); if(!b) return;
      if(b.getAttribute("data-ed")==="ok"){ var pr=P.project, l=areas(pr), r4=function(v){ return Math.round(v*10000)/10000 }, alt={x:ar.x,y:ar.y,w:ar.w,h:ar.h};
        l.forEach(function(a){ if(a.p===P.id&&a.r===room){ a.x=r4(k.x0); a.y=r4(k.y0); a.w=r4(k.x1-k.x0); a.h=r4(k.y1-k.y0); a.m=Date.now() } }); saveAreas(pr,l);
        rueck("Fläche geändert",function(){ var z=areas(pr); z.forEach(function(a){ if(a.p===P.id&&a.r===room) Object.assign(a,alt,{m:Date.now()}) }); saveAreas(pr,z) }) }
      drawMode(""); plModeUi(); rooms() });
  }
  function rueck(msg,fn){ if(window.jtUndo) jtUndo(msg,function(){ fn(); if(pv.plan) rooms() }); else toast(msg) }
  function umbenennen(alt,neu){
    var pr=pv.plan.project, id=pv.plan.id; if(neu===alt) return; var l=areas(pr);
    if(l.some(function(a){ return a.p===id&&a.r===neu })){ toast("„"+neu+"“ hat auf diesem Plan schon eine Fläche."); return }
    var a=l.filter(function(z){ return z.p===id&&z.r===alt })[0]; if(!a) return;
    var rest=l.filter(function(z){ return z!==a }); rest.push({p:id,r:neu,x:a.x,y:a.y,w:a.w,h:a.h}); saveAreas(pr,rest); rooms();
    rueck("Fläche heißt jetzt „"+neu+"“",function(){ var z=areas(pr).filter(function(q){ return !(q.p===id&&q.r===neu) }); z.push({p:id,r:alt,x:a.x,y:a.y,w:a.w,h:a.h}); saveAreas(pr,z) });
  }

  function drawMode(room){
    if(draw){ draw.remove(); draw=null }
    if(!room) return;
    var o=document.createElement("div"); o.id="pl8draw"; draw=o; var box=document.createElement("i"); box.hidden=true; o.appendChild(box);
    o.style.cssText="left:"+stage.offsetLeft+"px;top:"+stage.offsetTop+"px;width:"+stage.offsetWidth+"px;height:"+stage.offsetHeight+"px";
    row.appendChild(o); $("pvHelp").textContent="Ziehe ein Rechteck über „"+room+"“.";
    var a=null;
    o.addEventListener("pointerdown",function(e){ e.preventDefault(); o.setPointerCapture(e.pointerId); a={x:e.clientX,y:e.clientY} });
    o.addEventListener("pointermove",function(e){ if(!a) return; var r=o.getBoundingClientRect(); box.hidden=false; box.style.left=(Math.min(a.x,e.clientX)-r.left)+"px"; box.style.top=(Math.min(a.y,e.clientY)-r.top)+"px"; box.style.width=Math.abs(e.clientX-a.x)+"px"; box.style.height=Math.abs(e.clientY-a.y)+"px" });
    o.addEventListener("pointerup",function(e){ if(!a) return;
      var q=plToPlan(Math.min(a.x,e.clientX),Math.min(a.y,e.clientY)), w=plToPlan(Math.max(a.x,e.clientX),Math.max(a.y,e.clientY)); a=null;
      function c(v){ return Math.round(Math.max(0,Math.min(1,v))*10000)/10000 }
      var x=c(q.x), y=c(q.y), W=c(w.x)-x, H=c(w.y)-y;
      if(W<.02||H<.02){ box.hidden=true; toast("Die Fläche ist zu klein."); return }
      var pr=pv.plan.project, l=areas(pr).filter(function(z){ return !(z.p===pv.plan.id&&z.r===room) }); l.push({p:pv.plan.id,r:room,x:x,y:y,w:Math.round(W*10000)/10000,h:Math.round(H*10000)/10000}); saveAreas(pr,l);
      drawMode(""); plModeUi(); rooms() });
  }
  rb.addEventListener("click",function(){ if(draw){ drawMode(""); plModeUi(); rooms(); return }
    pickRoom("Welcher Raum?",drawMode) });
  $("pvBack").addEventListener("click",function(){ drawMode("") });

  /* ---------- Pins und Liste ---------- */
  function list(){
    var p=pv.plan, all=pinsOf(p).filter(plain), l=all.filter(hit).sort(function(a,b){ return (a.nr||0)-(b.nr||0) });
    function uniq(k){ var o=[]; all.forEach(function(x){ if(x[k]&&o.indexOf(x[k])<0) o.push(x[k]) }); return o.sort() }
    function sel(k,label,v){ return '<select data-f="'+k+'" aria-label="'+label+'"><option value="">'+label+': alle</option>'+v.map(function(n){ return '<option'+(flt[k]===n?" selected":"")+'>'+esc(n)+'</option>' }).join("")+'</select>' }
    side.classList.toggle("open",openList);
    side.innerHTML='<button type="button" class="pl8h" data-open aria-expanded="'+openList+'">Pins ('+l.length+' von '+all.length+')</button><div class="pl8b"><div class="pl8c">'
      +[["offene","Offene"],["in Arbeit","In Arbeit"],["erledigt","Erledigt"],["alle","Alle"]].map(function(o){ return '<button type="button" data-st="'+o[0]+'" aria-pressed="'+(flt.st===o[0])+'">'+o[1]+'</button>' }).join("")+'</div>'
      +sel("wer","Gewerk",uniq("wer"))+sel("loc","Raum",uniq("loc"))
      +(l.length?l.map(function(x){ return '<button type="button" class="pl8i" data-go="'+x.id+'"><span class="pl8n" style="background:'+STC[st(x)]+'">'+SYM[pinCat(x)]+' '+x.nr+'</span><span style="min-width:0"><b>'+esc(x.kom||x.label||"Pin")+'</b><br><small>'+esc([x.loc,x.wer,st(x)].filter(Boolean).join(" · "))+'</small></span></button>' }).join(""):'<div class="help">Kein Pin passt zum Filter.</div>')+'</div>';
  }
  function marks(){
    var p=pv.plan, by={}; pinsOf(p).forEach(function(x){ by[x.id]=x });
    [].forEach.call($("pvPins").querySelectorAll(".pin"),function(b){ var x=by[b.getAttribute("data-id")]; if(!x||!plain(x)) return;
      b.classList.add("n8"); b.style.setProperty("--pc",STC[st(x)]||STC.offen); var n=b.querySelector("b"); if(n) n.textContent=SYM[pinCat(x)]+" "+x.nr;
      b.hidden=!hit(x); b.style.display=hit(x)?"":"none" });
  }
  var orig=plRenderPins;
  window.plRenderPins=plRenderPins=function(){ var p=pv.plan; if(!p) return; number(p); orig.apply(this,arguments); marks(); rooms(); list() };
  side.addEventListener("click",function(e){
    var b=e.target.closest("button"); if(!b) return;
    if(b.hasAttribute("data-open")){ openList=!openList; list() }
    else if(b.hasAttribute("data-st")){ flt.st=b.getAttribute("data-st"); plRenderPins() }
    else if(b.hasAttribute("data-go")){ var p=pv.plan, x=pinsOf(p).filter(function(q){ return q.id===b.getAttribute("data-go") })[0]; if(!x) return;
      if(window.innerWidth<700){ openList=false; list() }
      var z=plStageSize(); pv.s=Math.max(pv.s,pv.fit*2.5); pv.tx=z.w/2-x.x*p.w*pv.s; pv.ty=z.h/2-x.y*p.h*pv.s; plClampView(); plApply();
      [].forEach.call($("pvPins").children,function(n){ n.classList.toggle("hi",n.getAttribute("data-id")===x.id) }) }
  });
  side.addEventListener("change",function(e){ var k=e.target.getAttribute("data-f"); if(k){ flt[k]=e.target.value; plRenderPins() } });
})();
