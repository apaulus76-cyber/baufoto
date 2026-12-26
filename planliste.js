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
    sheet(r,'<p>Stand: <b>'+z.k+'</b></p>'+(z.m?'<label class="chk"><input type="checkbox" data-mont="'+esc(r)+'"'+(z.k==="montiert"?" checked":"")+'><span>Fertig montiert</span></label>':'<div class="help">Zum Abhaken den Raum zuerst im Montageplan einplanen.</div>')+'<button type="button" class="danger small" data-rmdel="'+esc(r)+'" style="margin-top:8px">Fläche entfernen</button>') });
  window.mont8=function(pr,room,on){ var s=schGet(pr); s.items.forEach(function(x){ if(!x.del&&x.mp==="m"&&x.mr===room){ x.pr=on?100:0; x.m=Date.now() } }); schPut(pr,s) };
  m.addEventListener("click",function(e){ if(e.target===m||e.target.closest("[data-x]")){ m.hidden=true; return }
    var d=e.target.closest("[data-rmdel]"); if(d){ var r=d.getAttribute("data-rmdel"), pr=pv.plan.project; saveAreas(pr,areas(pr).filter(function(a){ return !(a.p===pv.plan.id&&a.r===r) })); m.hidden=true; rooms(); return }
    var c=e.target.closest("[data-pick]"); if(c){ m.hidden=true; drawMode(c.getAttribute("data-pick")) } });
  m.addEventListener("change",function(e){ var r=e.target.getAttribute("data-mont"); if(!r) return; mont8(pv.plan.project,r,e.target.checked); m.hidden=true; rooms() });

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
  rb.addEventListener("click",function(){ if(draw){ drawMode(""); plModeUi(); return }
    var l=allLocs(); if(window.lfApi) lfApi.rooms(pv.plan.project).forEach(function(k){ if(l.indexOf(k)<0) l.push(k) });
    sheet("Welcher Raum?",'<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:6px">'+l.map(function(k){ return '<button type="button" data-pick="'+esc(k)+'">'+esc(k)+'</button>' }).join("")+'</div>') });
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
