/* BauLog: Bereichsauswahl im Grundriss. Rechteck aufziehen, Inhalt kopieren (auch in einen anderen Grundriss) und an beliebiger Stelle einfügen. */
(function(){
  "use strict";
  var A={on:false,rect:null,drag:null,sel:null,clip:null,paste:false,at:null};
  try{ var sv=localStorage.getItem("bf_fvclip"); if(sv) A.clip=JSON.parse(sv) }catch(e){}
  function inR(r,x,y){ return x>=r.x0&&x<=r.x1&&y>=r.y0&&y<=r.y1 }
  function pick(r){
    var f=fv.f,s={n:[],w:[],o:[],s:[],t:[],p:[]},ni={};
    f.nodes.forEach(function(n){ if(inR(r,n.x,n.y)){ s.n.push(n.id); ni[n.id]=1 } });
    f.walls.forEach(function(w){ if(ni[w.a]&&ni[w.b]) s.w.push(w.id) });
    var wi={}; s.w.forEach(function(i){ wi[i]=1 });
    (f.objs||[]).forEach(function(o){ if(o.wall!=null){ if(wi[o.wall]) s.o.push(o.id) } else if(inR(r,o.x,o.y)) s.o.push(o.id) });
    (f.shapes||[]).forEach(function(sh){ if(sh.pts.length&&sh.pts.every(function(p){ return inR(r,p.x,p.y) })) s.s.push(sh.id) });
    (f.texts||[]).forEach(function(t){ if(inR(r,t.x,t.y)) s.t.push(t.id) });
    (f.pipes||[]).forEach(function(q){ if(q.pts.every(function(v){ return inR(r,v.x,v.y) })) s.p.push(q.id) });
    return s;
  }
  function cnt(s){ return s?s.n.length+s.w.length+s.o.length+s.s.length+s.t.length+s.p.length:0 }
  function has(a,id){ return a.indexOf(id)>=0 }
  function build(s){
    var f=fv.f,c={nodes:[],walls:[],objs:[],shapes:[],texts:[],pipes:[],rooms:{}},x0=1e12,y0=1e12,x1=-1e12,y1=-1e12;
    function bb(x,y){ x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y) }
    f.nodes.forEach(function(n){ if(has(s.n,n.id)){ c.nodes.push(JSON.parse(JSON.stringify(n))); bb(n.x,n.y) } });
    f.walls.forEach(function(w){ if(has(s.w,w.id)) c.walls.push(JSON.parse(JSON.stringify(w))) });
    (f.objs||[]).forEach(function(o){ if(has(s.o,o.id)){ c.objs.push(JSON.parse(JSON.stringify(o))); if(o.wall==null) bb(o.x,o.y) } });
    (f.shapes||[]).forEach(function(sh){ if(has(s.s,sh.id)){ c.shapes.push(JSON.parse(JSON.stringify(sh))); sh.pts.forEach(function(p){ bb(p.x,p.y) }) } });
    (f.texts||[]).forEach(function(t){ if(has(s.t,t.id)){ c.texts.push(JSON.parse(JSON.stringify(t))); bb(t.x,t.y) } });
    (f.pipes||[]).forEach(function(q){ if(has(s.p,q.id)){ c.pipes.push(JSON.parse(JSON.stringify(q))); q.pts.forEach(function(v){ bb(v.x,v.y) }) } });
    try{ fvRooms().forEach(function(r){ if(r.nodes.every(function(k){ return has(s.n,k) })&&f.rooms[r.key]) c.rooms[r.key]=JSON.parse(JSON.stringify(f.rooms[r.key])) }) }catch(e){}
    c.cx=(x0+x1)/2; c.cy=(y0+y1)/2; c.w=x1-x0; c.h=y1-y0; return c;
  }
  function doPaste(p){
    var c=A.clip; if(!c||!fv.f) return 0; var f=fv.f,dx=Math.round((p.x-c.cx)/10)*10,dy=Math.round((p.y-c.cy)/10)*10,nm={},wm={};
    fvPush();
    c.nodes.slice().sort(function(a,b){ return a.id-b.id }).forEach(function(n){ var q=fvAddNode({x:n.x+dx,y:n.y+dy}); nm[n.id]=q.id });
    c.walls.forEach(function(w0){ var w=JSON.parse(JSON.stringify(w0)); w.id=f.wid++; w.a=nm[w0.a]; w.b=nm[w0.b]; wm[w0.id]=w.id; f.walls.push(w) });
    c.objs.forEach(function(o0){ var o=JSON.parse(JSON.stringify(o0)); delete o.refs; o.id=f.oid++; if(o.wall!=null){ if(wm[o.wall]==null) return; o.wall=wm[o.wall] } else { o.x+=dx; o.y+=dy } f.objs.push(o) });
    f.shapes=f.shapes||[]; f.shid=f.shid||1; c.shapes.forEach(function(s0){ var s=JSON.parse(JSON.stringify(s0)); s.id=f.shid++; s.pts.forEach(function(q){ q.x+=dx; q.y+=dy }); f.shapes.push(s) });
    f.texts=f.texts||[]; f.zid=f.zid||1; c.texts.forEach(function(t0){ var t=JSON.parse(JSON.stringify(t0)); t.id=f.zid++; t.x+=dx; t.y+=dy; f.texts.push(t) });
    f.pipes=f.pipes||[]; var pm={}; (c.pipes||[]).forEach(function(q0){ var q=JSON.parse(JSON.stringify(q0)); f.pipid=f.pipid||1; q.id=f.pipid++; pm[q0.id]=q.id; q.pts.forEach(function(v){ v.x+=dx; v.y+=dy }); f.pipes.push(q) });
    f.pipes.forEach(function(q){ ["from","to"].forEach(function(kk){ var j=q[kk]; if(!j) return; var isNew=Object.keys(pm).some(function(o){ return pm[o]===q.id }); if(!isNew) return; if(pm[j.p]!=null){ j.p=pm[j.p]; j.x+=dx; j.y+=dy } else delete q[kk] }) });
    Object.keys(c.rooms).forEach(function(k){ if(nm[k]!=null) f.rooms[String(nm[k])]=JSON.parse(JSON.stringify(c.rooms[k])) });
    fvTouch(); return c.nodes.length+c.objs.length+c.shapes.length+c.texts.length+(c.pipes||[]).length;
  }
  function setOn(v){ A.on=v; A.rect=null; A.drag=null; A.sel=null; A.paste=false; var b=document.getElementById("fvAreaB"); if(b) b.setAttribute("aria-pressed",v?"true":"false"); if(v&&fv.mode!=="sel") fvMode("sel"); fvRenderPanel(); fvDraw() }
  (function(){ var s=document.getElementById("fvSel"); if(!s||document.getElementById("fvAreaB")) return; var b=document.createElement("button"); b.id="fvAreaB"; b.type="button"; b.className="tool"; b.setAttribute("aria-pressed","false"); b.textContent="Auswahl"; s.parentNode.insertBefore(b,s.nextSibling); b.addEventListener("click",function(){ setOn(!A.on) }) })();
  document.addEventListener("click",function(e){ var b=e.target.closest&&e.target.closest("#fvToolbar button,.edtools button,#fvTools button"); if(b&&b.id!=="fvAreaB"&&A.on&&/^fv(DrawB|RoomB|ObjB|MeasB|Sel|CalB)$/.test(b.id)) { A.on=false; A.rect=null; A.sel=null; A.paste=false; var ab=document.getElementById("fvAreaB"); if(ab) ab.setAttribute("aria-pressed","false") } },true);
  var cv=document.getElementById("fvCan");
  function pos(e){ var r=cv.getBoundingClientRect(); return fvWorld(e.clientX-r.left,e.clientY-r.top) }
  cv.addEventListener("pointerdown",function(e){
    if(!A.on||!fv.f||fv.mode!=="sel") return;
    if(A.drag){ A.drag=null; A.rect=null; fvDraw(); return }  /* zweiter Finger: abbrechen, Zoomen bleibt möglich */
    if(A.paste){ e.stopImmediatePropagation(); e.preventDefault(); A.at=pos(e); return }
    e.stopImmediatePropagation(); e.preventDefault(); try{ cv.setPointerCapture(e.pointerId) }catch(x){}
    var w=pos(e); A.drag={id:e.pointerId,x:w.x,y:w.y}; A.rect={x0:w.x,y0:w.y,x1:w.x,y1:w.y}; A.sel=null; fvDraw();
  },true);
  cv.addEventListener("pointermove",function(e){
    if(!A.on) return;
    if(A.paste){ if(e.buttons||e.pointerType==="mouse"||A.at){ A.at=pos(e); fvDraw() } return }
    if(!A.drag||A.drag.id!==e.pointerId) return; e.stopImmediatePropagation(); var w=pos(e); A.rect={x0:Math.min(A.drag.x,w.x),y0:Math.min(A.drag.y,w.y),x1:Math.max(A.drag.x,w.x),y1:Math.max(A.drag.y,w.y)}; fvDraw();
  },true);
  cv.addEventListener("pointerup",function(e){
    if(!A.on) return;
    if(A.paste){ if(A.at){ e.stopImmediatePropagation(); var n=doPaste(pos(e)); fvDraw(); fvRenderPanel(); fvMsg(n?"Eingefügt. Tippe an eine weitere Stelle für eine zweite Kopie oder auf „Fertig“.":"Nichts eingefügt.",n?"ok":"warn") } return }
    if(!A.drag||A.drag.id!==e.pointerId) return; e.stopImmediatePropagation(); var r=A.rect; A.drag=null;
    if(r&&(r.x1-r.x0)*fv.s>8&&(r.y1-r.y0)*fv.s>8){ A.sel=pick(r) } else { A.rect=null; A.sel=null }
    fvRenderPanel(); fvDraw();
  },true);
  cv.addEventListener("pointercancel",function(){ if(A.drag){ A.drag=null; A.rect=null; fvDraw() } },true);
  /* ---------- Zeichnen ---------- */
  var _pp=window.fvPaintPlan;
  window.fvPaintPlan=function(x,view,W,H,o){
    _pp.apply(this,arguments); if(!A.on||!fv.f) return; var s=view.s,P=function(p){ return {x:p.x*s+view.tx,y:p.y*s+view.ty} };
    if(A.sel){ x.save(); var f=fv.f; x.strokeStyle="#ff8f00"; x.fillStyle="#ff8f00"; x.lineWidth=4; x.globalAlpha=.8;
      f.walls.forEach(function(w){ if(has(A.sel.w,w.id)){ var a=P(fvN(w.a)),b=P(fvN(w.b)); x.beginPath(); x.moveTo(a.x,a.y); x.lineTo(b.x,b.y); x.stroke() } });
      f.nodes.forEach(function(n){ if(has(A.sel.n,n.id)){ var q=P(n); x.beginPath(); x.arc(q.x,q.y,5,0,7); x.fill() } });
      (f.objs||[]).forEach(function(ob){ if(has(A.sel.o,ob.id)&&ob.wall==null){ var q=P(ob); x.beginPath(); x.arc(q.x,q.y,11,0,7); x.stroke() } });
      (f.shapes||[]).forEach(function(sh){ if(has(A.sel.s,sh.id)){ x.beginPath(); sh.pts.forEach(function(p,i){ var q=P(p); if(i) x.lineTo(q.x,q.y); else x.moveTo(q.x,q.y) }); x.stroke() } });
      (f.pipes||[]).forEach(function(q){ if(has(A.sel.p,q.id)){ x.beginPath(); q.pts.forEach(function(v,i){ var z=P(v); if(i) x.lineTo(z.x,z.y); else x.moveTo(z.x,z.y) }); x.stroke() } });
      (f.texts||[]).forEach(function(t){ if(has(A.sel.t,t.id)){ var q=P(t); x.strokeRect(q.x-12,q.y-12,24,24) } }); x.restore() }
    if(A.rect){ var a=P({x:A.rect.x0,y:A.rect.y0}),b=P({x:A.rect.x1,y:A.rect.y1}); x.save(); x.fillStyle="rgba(33,118,255,.10)"; x.strokeStyle="#2176ff"; x.lineWidth=1.6; x.setLineDash([7,5]); x.fillRect(a.x,a.y,b.x-a.x,b.y-a.y); x.strokeRect(a.x,a.y,b.x-a.x,b.y-a.y); x.restore() }
    if(A.paste&&A.clip&&A.at){ var c=A.clip,dx=Math.round((A.at.x-c.cx)/10)*10,dy=Math.round((A.at.y-c.cy)/10)*10,nd={}; x.save(); x.globalAlpha=.7; x.strokeStyle="#2e7d32"; x.fillStyle="#2e7d32"; x.lineWidth=3;
      c.nodes.forEach(function(n){ nd[n.id]=n }); c.walls.forEach(function(w){ var a=nd[w.a],b=nd[w.b]; if(!a||!b) return; var p1=P({x:a.x+dx,y:a.y+dy}),p2=P({x:b.x+dx,y:b.y+dy}); x.beginPath(); x.moveTo(p1.x,p1.y); x.lineTo(p2.x,p2.y); x.stroke() });
      c.objs.forEach(function(ob){ if(ob.wall!=null) return; var q=P({x:ob.x+dx,y:ob.y+dy}); x.beginPath(); x.arc(q.x,q.y,7,0,7); x.fill() });
      c.shapes.forEach(function(sh){ x.beginPath(); sh.pts.forEach(function(p,i){ var q=P({x:p.x+dx,y:p.y+dy}); if(i) x.lineTo(q.x,q.y); else x.moveTo(q.x,q.y) }); x.stroke() });
      x.setLineDash([6,4]); var r1=P({x:c.cx+dx-c.w/2,y:c.cy+dy-c.h/2}); x.strokeRect(r1.x,r1.y,c.w*s,c.h*s); x.restore() }
  };
  /* ---------- Bedienfeld ---------- */
  var _ph=window.fvPanelHtml;
  window.fvPanelHtml=function(){
    var h=_ph.apply(this,arguments); if(!A.on||!window.fv||!fv.f||fv.mode!=="sel") return h;
    var n=cnt(A.sel),ex='<div class="edhelp"><b>Auswahl</b> · '+(A.paste?'Tippe an die Stelle, an der der Inhalt eingefügt werden soll (grüne Vorschau).':'Ziehe mit dem Finger ein Rechteck. Erfasst wird, was ganz im Rechteck liegt. Zum Zoomen oder Verschieben des Plans vorher „Auswahl“ ausschalten.')+'</div>';
    if(A.sel&&!A.paste) ex+='<div class="help" style="margin:0">Markiert: '+A.sel.n.length+' Punkte, '+A.sel.w.length+' Wände, '+A.sel.o.length+' Objekte, '+A.sel.s.length+' Formen, '+A.sel.t.length+' Texte, '+A.sel.p.length+' Rohrleitungen.</div>';
    ex+='<div class="row">';
    if(!A.paste){ ex+='<button type="button" class="primary" data-a="arCopy"'+(n?'':' disabled')+'>Kopieren</button><button type="button" data-a="arPaste"'+(A.clip?'':' disabled')+'>Einfügen</button><button type="button" data-a="arMove"'+(n?'':' disabled')+'>Ausschneiden</button><button type="button" data-a="arDel"'+(n?'':' disabled')+'>Löschen</button><button type="button" data-a="arEnd">Auswahl beenden</button>' }
    else ex+='<button type="button" class="primary" data-a="arDone">Fertig</button>';
    ex+='</div>'; if(A.clip&&!A.paste) ex+='<div class="help" style="margin:0">Zwischenablage: '+A.clip.nodes.length+' Punkte, '+A.clip.walls.length+' Wände, '+A.clip.objs.length+' Objekte, '+A.clip.shapes.length+' Formen, '+A.clip.texts.length+' Texte (bleibt beim Wechsel in einen anderen Grundriss erhalten).</div>';
    return ex+'<div class="help" id="fvMsg" style="margin:0"></div>';
  };
  function save(){ try{ localStorage.setItem("bf_fvclip",JSON.stringify(A.clip)) }catch(e){} }
  function del(s){
    var f=fv.f; fvPush(); var wi={}; s.w.forEach(function(i){ wi[i]=1 });
    f.objs=(f.objs||[]).filter(function(o){ return !has(s.o,o.id) }); f.walls=f.walls.filter(function(w){ return !wi[w.id] });
    f.shapes=(f.shapes||[]).filter(function(q){ return !has(s.s,q.id) }); f.texts=(f.texts||[]).filter(function(q){ return !has(s.t,q.id) }); f.pipes=(f.pipes||[]).filter(function(q){ return !has(s.p,q.id) });
    try{ fvCleanNodes() }catch(e){} fvTouch();
  }
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("#fvPanel [data-a^=ar]"); if(!b||!fv.f) return; var a=b.getAttribute("data-a");
    if(a==="arCopy"&&A.sel){ A.clip=build(A.sel); save(); fvRenderPanel(); fvMsg("Kopiert. Jetzt „Einfügen“ wählen.","ok") }
    else if(a==="arMove"&&A.sel){ A.clip=build(A.sel); save(); var s=A.sel; del(s); A.sel=null; A.rect=null; fvRenderPanel(); fvDraw(); fvMsg("Ausgeschnitten. Jetzt „Einfügen“ wählen.","ok") }
    else if(a==="arDel"&&A.sel){ del(A.sel); A.sel=null; A.rect=null; fvRenderPanel(); fvDraw() }
    else if(a==="arPaste"&&A.clip){ A.paste=true; A.sel=null; A.rect=null; A.at=null; fvRenderPanel(); fvDraw() }
    else if(a==="arDone"){ A.paste=false; A.at=null; fvRenderPanel(); fvDraw() }
    else if(a==="arEnd"){ setOn(false) }
  });
  window.kopA=A; window.kopPick=pick; window.kopBuild=build; window.kopPaste=doPaste;
})();
