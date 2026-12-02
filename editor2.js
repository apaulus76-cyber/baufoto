"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog Grundriss-Editor 2: Drehgriff direkt am Objekt (auch für Symbole), Einrasten an Wänden und Objekten,
   Mehrfachauswahl, Gruppen, Wandpunkte automatisch verbinden, Wände teilen und lösen. */
(function(){
  var ed={ms:[],msOn:false,rot:null,mv:null,guides:[],nd:null};
  window.e2=ed;
  function free(o){ if(!o) return false; var t=fvT(o.type); return o.wall==null&&!t.wall }
  function ext(o){ var t=fvT(o.type), small=t.sym&&!t.w; return small?{hw:0,hd:0}:{hw:(o.w||t.w||0)/2,hd:(o.d||o.w||t.d||0)/2} }
  function box(o){ var e=ext(o), r=(((o.rot||0)%180)+180)%180; if(Math.abs(r-90)<0.6){ return {hw:e.hd,hd:e.hw} } if(r<0.6||r>179.4) return e; return null }
  function nrm(a){ return ((a%360)+360)%360 }
  function objs(ids){ return ids.map(function(i){ return fvO(i) }).filter(function(o){ return o&&free(o)&&!o.lock }) }
  function group(o){ if(o.grp==null) return [o.id]; return fv.f.objs.filter(function(q){ return q.grp===o.grp&&free(q) }).map(function(q){ return q.id }) }
  function cur(){ if(ed.ms.length>=2) return ed.ms.slice(); return fv.selO!=null?[fv.selO]:[] }
  function wallAngles(){ var a=[]; fv.f.walls.forEach(function(w){ if(w.kind) return; var p=fvN(w.a),q=fvN(w.b); a.push(Math.atan2(q.y-p.y,q.x-p.x)*180/Math.PI) }); return a }

  /* ---------- Drehgriff ---------- */
  function handle(){
    if(!fv.f||fv.mode!=="sel") return null;
    var os=objs(cur()); if(!os.length) return null;
    if(os.length===1){
      var o=os[0], C=fvScr(o), e=ext(o), h=Math.max(e.hd,e.hw)*fv.s+30, r=(o.rot||0)*Math.PI/180;
      return {C:C,H:{x:C.x+h*Math.sin(r),y:C.y-h*Math.cos(r)},objs:os,single:o,wc:{x:o.x,y:o.y}};
    }
    var cx=0,cy=0; os.forEach(function(o){ cx+=o.x; cy+=o.y }); cx/=os.length; cy/=os.length;
    var C2=fvScr({x:cx,y:cy}), R=0; os.forEach(function(o){ var p=fvScr(o); R=Math.max(R,Math.hypot(p.x-C2.x,p.y-C2.y)) });
    return {C:C2,H:{x:C2.x,y:C2.y-R-34},objs:os,wc:{x:cx,y:cy}};
  }
  function rotStart(e,hd){
    var p=fvPos(e);
    ed.rot={id:e.pointerId,snap:fvSnapshot(),moved:false,hd:hd,a0:Math.atan2(p.x-hd.C.x,-(p.y-hd.C.y))*180/Math.PI,base:hd.objs.map(function(o){ return {o:o,x:o.x,y:o.y,rot:o.rot||0} })};
  }
  function rotMove(e){
    var r=ed.rot,p=fvPos(e),hd=r.hd, a=Math.atan2(p.x-hd.C.x,-(p.y-hd.C.y))*180/Math.PI;
    if(hd.single){
      var v=nrm(a), best=null, bd=3.5, k;
      for(k=0;k<24;k++){ var t=k*15, d=Math.abs(((v-t+540)%360)-180); if(d<bd){ bd=d; best=t } }
      var wa=wallAngles(), i, j; bd=Math.min(bd,4);
      for(i=0;i<wa.length;i++) for(j=0;j<4;j++){ var t2=nrm(wa[i]+90*j), d2=Math.abs(((v-t2+540)%360)-180); if(d2<=bd){ bd=d2; best=t2 } }
      if(best!=null) v=best;
      hd.single.rot=Math.round(v*10)/10; if(Math.abs(v-r.base[0].rot)>1) r.moved=true; fvMsg("Drehung: "+Math.round(v)+"°"+(best!=null?" (eingerastet)":""));
    }else{
      var dl=a-r.a0, ds=Math.round(dl/15)*15; if(Math.abs(dl-ds)<4) dl=ds; var c=Math.cos(dl*Math.PI/180), s=Math.sin(dl*Math.PI/180);
      r.base.forEach(function(b){ var dx=b.x-hd.wc.x, dy=b.y-hd.wc.y; b.o.x=hd.wc.x+dx*c-dy*s; b.o.y=hd.wc.y+dx*s+dy*c; b.o.rot=Math.round(nrm(b.rot+dl)*10)/10 });
      if(Math.abs(dl)>1) r.moved=true; fvMsg("Gruppe gedreht um "+Math.round(dl)+"°");
    }
    fvDraw();
  }
  function rotEnd(){
    var r=ed.rot; ed.rot=null; if(!r) return;
    if(r.moved){ fv.undo.push(r.snap); fv.redo=[]; if(fv.undo.length>60) fv.undo.shift(); fvTouch(); fvRenderPanel() }
    fvDraw();
  }
  function rotBy(deg){
    var os=objs(cur()); if(!os.length) return; fvPush();
    if(os.length===1){ os[0].rot=nrm((os[0].rot||0)+deg) } else {
      var cx=0,cy=0; os.forEach(function(o){ cx+=o.x; cy+=o.y }); cx/=os.length; cy/=os.length; var c=Math.cos(deg*Math.PI/180), s=Math.sin(deg*Math.PI/180);
      os.forEach(function(o){ var dx=o.x-cx, dy=o.y-cy; o.x=cx+dx*c-dy*s; o.y=cy+dx*s+dy*c; o.rot=nrm((o.rot||0)+deg) });
    }
    fvTouch(); fvRenderPanel(); fvDraw();
  }

  /* ---------- Mehrfachauswahl, Gruppen ---------- */
  function msToggle(o){
    var i=ed.ms.indexOf(o.id), ids=group(o);
    if(!ed.ms.length&&fv.selO!=null&&fv.selO!==o.id){ var s0=fvO(fv.selO); if(s0&&free(s0)) group(s0).forEach(function(k){ if(ed.ms.indexOf(k)<0) ed.ms.push(k) }) }
    if(i>=0) ed.ms=ed.ms.filter(function(k){ return ids.indexOf(k)<0 });
    else ids.forEach(function(k){ if(ed.ms.indexOf(k)<0) ed.ms.push(k) });
  }
  function doGroup(){
    var os=objs(ed.ms); if(os.length<2){ fvMsg("Bitte mindestens zwei Objekte wählen.","bad"); return }
    fvPush(); var f=fv.f; f.grid=f.grid||1; var g=f.grid++; os.forEach(function(o){ o.grp=g }); fvTouch(); fvRenderPanel(); fvDraw(); fvMsg(os.length+" Objekte zu einer Gruppe verbunden. Ziehen und Drehen wirkt jetzt auf alle.","ok");
  }
  function doUngroup(){
    var ids=cur(), gs={}; ids.forEach(function(i){ var o=fvO(i); if(o&&o.grp!=null) gs[o.grp]=1 });
    var os=fv.f.objs.filter(function(o){ return o.grp!=null&&gs[o.grp] }); if(!os.length){ fvMsg("Keine Gruppe gewählt.","bad"); return }
    fvPush(); os.forEach(function(o){ delete o.grp }); fvTouch(); fvRenderPanel(); fvDraw(); fvMsg("Gruppe aufgelöst.","ok");
  }

  /* ---------- Einrasten beim Verschieben eines Objekts ---------- */
  function snapObj(o){
    if(fv.snap===false||!free(o)) return;
    var thr=10/fv.s, t=fvT(o.type), f=fv.f; ed.guides=[];
    /* Wandsymbole (Steckdose, Schalter): an die nächste Wand setzen, Blickrichtung zum Raum */
    if(t.sym&&t.mount==="wall"){
      var sc=fvScr(o), hw=fvWallAt(sc.x,sc.y,22,true);
      if(hw){ var a=fvN(hw.w.a),b=fvN(hw.w.b),L=fvLen(hw.w),ux=(b.x-a.x)/L,uy=(b.y-a.y)/L,nx=-uy,ny=ux,isg=fvWallInner(hw.w)||1,mx=nx*isg,my=ny*isg,tt=hw.w.t||0,fo=tt?(((hw.w.ref||"i")==="i"?0:hw.w.ref==="o"?isg*tt:isg*tt/2)):0,q={x:a.x+ux*hw.t*L,y:a.y+uy*hw.t*L};
        o.x=q.x+nx*fo; o.y=q.y+ny*fo; o.rot=Math.round(Math.atan2(-mx,my)*1800/Math.PI)/10; ed.guides.push({w:hw.w.id}); return }
    }
    var e=ext(o); if(e.hw&&e.hd){
      /* flächige Objekte (Möbel, Geräte): bündig an die Wand, bei kleiner Abweichung parallel gedreht */
      var best=null, bd=thr;
      f.walls.forEach(function(w){
        if(w.kind||w.arc) return; var a=fvN(w.a),b=fvN(w.b),L=fvLen(w); if(L<1) return;
        var ux=(b.x-a.x)/L,uy=(b.y-a.y)/L,nx=-uy,ny=ux,u=(o.x-a.x)*ux+(o.y-a.y)*uy; if(u<-e.hw||u>L+e.hw) return;
        var sd=(o.x-a.x)*nx+(o.y-a.y)*ny, side=sd>=0?1:-1, isg=fvWallInner(w)||1, tt=w.t||0, rf=w.ref||"i", inner=(side===isg);
        var off=tt?(inner?(rf==="i"?0:rf==="o"?tt:tt/2):(rf==="i"?tt:rf==="o"?0:tt/2)):0;
        var th=Math.atan2(uy,ux)*180/Math.PI, k, rr=nrm(o.rot||0), cand=null, cd=20;
        for(k=0;k<4;k++){ var tr=nrm(th+90*k), dd=Math.abs(((rr-tr+540)%360)-180); if(dd<cd){ cd=dd; cand=tr } }
        if(cand==null) return; var par=(Math.round(((cand-th)/90))%2+2)%2===0, half=par?e.hd:e.hw, want=off+half, dist=Math.abs(sd)-want;
        if(Math.abs(dist)<bd){ bd=Math.abs(dist); best={w:w,nx:nx*side,ny:ny*side,dist:dist,rot:cand} }
      });
      if(best){ o.x-=best.nx*best.dist; o.y-=best.ny*best.dist; o.rot=Math.round(best.rot*10)/10; ed.guides.push({w:best.w.id}) }
    }
    /* an anderen Objekten ausrichten: Mitte auf Mitte, Kante an Kante, Kante bündig */
    var bx=box(o), cx=null, cy=null, dx=thr, dy=thr;
    f.objs.forEach(function(q){
      if(q===o||!free(q)||(o.grp!=null&&q.grp===o.grp)) return; var bq=box(q), cs;
      cs=[q.x]; if(bx&&bq){ cs.push(q.x+bq.hw+bx.hw,q.x-bq.hw-bx.hw,q.x+bq.hw-bx.hw,q.x-bq.hw+bx.hw) }
      cs.forEach(function(c){ if(Math.abs(o.x-c)<dx){ dx=Math.abs(o.x-c); cx=c } });
      cs=[q.y]; if(bx&&bq){ cs.push(q.y+bq.hd+bx.hd,q.y-bq.hd-bx.hd,q.y+bq.hd-bx.hd,q.y-bq.hd+bx.hd) }
      cs.forEach(function(c){ if(Math.abs(o.y-c)<dy){ dy=Math.abs(o.y-c); cy=c } });
    });
    if(cx!=null){ o.x=cx; ed.guides.push({x:cx}) } if(cy!=null){ o.y=cy; ed.guides.push({y:cy}) }
  }

  /* ---------- Wandpunkte automatisch verbinden ---------- */
  function mergeNode(n){
    var f=fv.f, thr=FV_SNAP_PX/fv.s, m=null, bd=thr;
    var mine=f.walls.filter(function(w){ return w.a===n.id||w.b===n.id });
    if(!mine.length) return false;
    f.nodes.forEach(function(k){ if(k.id===n.id) return; var d=Math.hypot(k.x-n.x,k.y-n.y); if(d<bd){ bd=d; m=k } });
    if(!m){ /* auf eine Wand gezogen: T-Anschluss */
      var sc=fvScr(n), hw=null, hd=FV_SNAP_PX;
      f.walls.forEach(function(w){
        if(w.kind||w.arc||w.lock||w.a===n.id||w.b===n.id) return;
        var a=fvScr(fvN(w.a)),b=fvScr(fvN(w.b)),dx=b.x-a.x,dy=b.y-a.y,l2=dx*dx+dy*dy||1e-9,t=Math.max(0,Math.min(1,((sc.x-a.x)*dx+(sc.y-a.y)*dy)/l2)),d=Math.hypot(sc.x-(a.x+t*dx),sc.y-(a.y+t*dy));
        if(d<hd&&t>0.02&&t<0.98){ hd=d; hw={w:w,t:t} }
      });
      if(hw){ fvPush(); m=fvSplit(hw.w,hw.t); return join(n,m,true) }
      return false;
    }
    return join(n,m,false);
  }
  function join(n,m,pushed){
    var f=fv.f, mine=f.walls.filter(function(w){ return w.a===n.id||w.b===n.id });
    if(mine.some(function(w){ return w.lock||w.alock })){ fvMsg("Am Punkt hängt eine gesperrte Wand. Erst entsperren, dann verbinden.","bad"); return false }
    if(!pushed) fvPush();
    mine.forEach(function(w){ if(w.a===n.id) w.a=m.id; if(w.b===n.id) w.b=m.id });
    var seen={}; f.walls=f.walls.filter(function(w){ if(w.a===w.b) return false; var k=Math.min(w.a,w.b)+"-"+Math.max(w.a,w.b)+(w.kind||""); if(seen[k]) return false; seen[k]=1; return true });
    f.nodes=f.nodes.filter(function(k){ return k.id!==n.id });
    fv.selN=m.id; fvTouch(); fvRenderPanel(); fvDraw(); fvMsg("Wandpunkte verbunden.","ok"); return true;
  }

  /* ---------- Wände teilen, lösen ---------- */
  function wallSplit(){
    var w=fvW(fv.sel); if(!w) return; if(w.lock){ fvMsg("Gesperrte Wand wird nicht geteilt. Erst entsperren.","bad"); return }
    fvPush(); fvSplit(w,0.5); fvTouch(); fvSelect(w.id,null); fvMsg("Wand in der Mitte geteilt. Der neue Punkt lässt sich verschieben.","ok");
  }
  function wallLoose(){
    var w=fvW(fv.sel), f=fv.f; if(!w) return; fvPush();
    ["a","b"].forEach(function(k){ var id=w[k], shared=f.walls.some(function(x){ return x!==w&&(x.a===id||x.b===id) }); if(shared){ var p=fvN(id), c=fvAddNode({x:p.x,y:p.y}); w[k]=c.id } });
    fvTouch(); fvSelect(w.id,null); fvMsg("Wand gelöst: sie hat jetzt eigene Endpunkte und lässt sich einzeln verschieben.","ok");
  }
  function nodeSplit(){
    var n=fvN(fv.selN), f=fv.f; if(!n) return; var ws=f.walls.filter(function(w){ return w.a===n.id||w.b===n.id }); if(ws.length<2){ fvMsg("Am Punkt hängt nur eine Wand.","bad"); return }
    fvPush(); ws.slice(1).forEach(function(w){ var c=fvAddNode({x:n.x,y:n.y}); if(w.a===n.id) w.a=c.id; else w.b=c.id });
    fvTouch(); fvSelect(null,n.id); fvMsg("Wände am Punkt getrennt.","ok");
  }

  /* ---------- Bedienfeld ---------- */
  var _rp=window.fvRenderPanel;
  window.fvRenderPanel=function(){
    _rp.apply(this,arguments); try{ e2Panel() }catch(er){}
  };
  function e2Panel(){
    var p=$("fvPanel"); if(!p||!fv.f) return; var old=$("e2box"); if(old) old.remove();
    if(fv.mode!=="sel") return; var h="", ids=cur(), os=objs(ids), grpd=false;
    ids.forEach(function(i){ var o=fvO(i); if(o&&o.grp!=null) grpd=true });
    if(ed.ms.length>=2||(ed.msOn&&ed.ms.length)){
      h='<b>Auswahl: '+ed.ms.length+' Objekte</b> <button type="button" class="small" data-e2="group">Gruppieren</button>'+(grpd?' <button type="button" class="small" data-e2="ungroup">Gruppe auflösen</button>':'')+' <button type="button" class="small" data-e2="l90">↺ 90°</button> <button type="button" class="small" data-e2="r90">↻ 90°</button> <button type="button" class="small" data-e2="clear">Auswahl aufheben</button>';
    }else if(os.length===1){
      var o=os[0]; h='<b>Drehen:</b> Griff am Objekt ziehen · <button type="button" class="small" data-e2="l90">↺ 90°</button> <button type="button" class="small" data-e2="r90">↻ 90°</button> <span class="help" style="display:inline">'+Math.round(o.rot||0)+'°</span>'+(grpd?' · Teil einer Gruppe <button type="button" class="small" data-e2="ungroup">Gruppe auflösen</button>':'');
    }else if(fv.sel!=null&&fvW(fv.sel)){
      h='<b>Wand:</b> <button type="button" class="small" data-e2="wsplit">In der Mitte teilen</button> <button type="button" class="small" data-e2="wloose">Wand lösen (eigene Punkte)</button>';
    }else if(fv.selN!=null&&fvN(fv.selN)){
      var nn=fvN(fv.selN), cnt=fv.f.walls.filter(function(w){ return w.a===nn.id||w.b===nn.id }).length;
      h='<b>Punkt:</b> Auf einen anderen Punkt oder eine Wand ziehen verbindet automatisch.'+(cnt>=2?' <button type="button" class="small" data-e2="nsplit">Wände am Punkt trennen</button>':'');
    }
    if(!h) return; var d=document.createElement("div"); d.id="e2box"; d.className="edhelp"; d.innerHTML=h; p.insertBefore(d,p.firstChild);
  }
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("[data-e2]"); if(!b) return; var a=b.getAttribute("data-e2");
    if(a==="group") doGroup(); else if(a==="ungroup") doUngroup(); else if(a==="l90") rotBy(-90); else if(a==="r90") rotBy(90);
    else if(a==="clear"){ ed.ms=[]; fvRenderPanel(); fvDraw() } else if(a==="wsplit") wallSplit(); else if(a==="wloose") wallLoose(); else if(a==="nsplit") nodeSplit();
  });
  (function(){
    var s=document.getElementById("fvSel"); if(!s||document.getElementById("fvMultiB")) return;
    var b=document.createElement("button"); b.id="fvMultiB"; b.type="button"; b.className="tool"; b.setAttribute("aria-pressed","false"); b.textContent="Mehrfach";
    b.title="Mehrere Objekte antippen, dann gruppieren, drehen oder gemeinsam verschieben";
    s.parentNode.insertBefore(b,s.nextSibling);
    b.addEventListener("click",function(){ ed.msOn=!ed.msOn; b.setAttribute("aria-pressed",ed.msOn?"true":"false"); if(ed.msOn){ if(fv.mode!=="sel") fvMode("sel"); fvMsg("Mehrfachauswahl: Objekte antippen (nochmal tippen hebt auf).") } else { ed.ms=[]; fvMsg("") } fvRenderPanel(); fvDraw() });
  })();

  /* ---------- Zeigerereignisse ---------- */
  var cv=document.getElementById("fvCan");
  cv.addEventListener("pointerdown",function(e){
    if(!fv.f||fv.mode!=="sel") return;
    if(ed.rot||ed.mv){ if(ed.rot) rotEnd(); if(ed.mv) mvEnd(); return }
    if(e.button===1||e.button===2||Object.keys(fv.ptr).length) return;
    var p=fvPos(e), hd=handle();
    if(hd&&Math.hypot(p.x-hd.H.x,p.y-hd.H.y)<=24){ e.stopImmediatePropagation(); e.preventDefault(); try{ cv.setPointerCapture(e.pointerId) }catch(x){} rotStart(e,hd); return }
    var ho=fvObjAt(p.x,p.y), multi=e.shiftKey||e.ctrlKey||e.metaKey||ed.msOn;
    if(ho&&free(ho)&&!ho.lock){
      if(multi){ msToggle(ho) }
      else if(ho.grp!=null){ ed.ms=group(ho); fv.selO=ho.id }
      else if(ed.ms.indexOf(ho.id)<0){ if(ed.ms.length){ ed.ms=[]; fvRenderPanel() } return }
      if(ed.ms.indexOf(ho.id)<0){ fvRenderPanel(); fvDraw(); e.stopImmediatePropagation(); e.preventDefault(); return }
      e.stopImmediatePropagation(); e.preventDefault(); try{ cv.setPointerCapture(e.pointerId) }catch(x){}
      var w=fvWorld(p.x,p.y); ed.mv={id:e.pointerId,x:p.x,y:p.y,wx:w.x,wy:w.y,moved:false,snap:fvSnapshot()}; fvRenderPanel(); fvDraw(); return;
    }
    if(!multi&&ed.ms.length){ ed.ms=[]; fvRenderPanel(); fvDraw() }
  },true);
  cv.addEventListener("pointermove",function(e){
    if(ed.rot&&ed.rot.id===e.pointerId){ e.stopImmediatePropagation(); rotMove(e); return }
    if(ed.mv&&ed.mv.id===e.pointerId){
      e.stopImmediatePropagation(); var p=fvPos(e), m=ed.mv;
      if(!m.moved){ if(Math.hypot(p.x-m.x,p.y-m.y)<5) return; m.moved=true }
      var w=fvWorld(p.x,p.y), dx=w.x-m.wx, dy=w.y-m.wy; m.wx=w.x; m.wy=w.y;
      objs(ed.ms).forEach(function(o){ o.x+=dx; o.y+=dy }); fvDraw();
    }
  },true);
  function mvEnd(){
    var m=ed.mv; ed.mv=null; if(!m) return;
    if(m.moved){ fv.undo.push(m.snap); fv.redo=[]; if(fv.undo.length>60) fv.undo.shift(); fvTouch(); fvRenderPanel() }
    fvDraw();
  }
  /* nach der eigenen Verarbeitung von grund.js: Einrasten und Verbinden */
  cv.addEventListener("pointermove",function(e){
    if(!fv.f||!fv.drag||!fv.drag.moved) return;
    if(fv.drag.obj!=null){ var o=fvO(fv.drag.obj); if(o){ snapObj(o); fvDraw() } }
    else if(fv.drag.id!=null&&!fv.drag.zx&&!fv.drag.sheet&&fv.drag.stamp==null&&fv.drag.shape==null&&fv.drag.pin==null) ed.nd=fv.drag.id;
  });
  cv.addEventListener("pointerup",function(e){
    if(ed.rot&&ed.rot.id===e.pointerId){ rotEnd(); return }
    if(ed.mv&&ed.mv.id===e.pointerId){ mvEnd(); return }
    ed.guides=[]; var nid=ed.nd; ed.nd=null;
    if(nid!=null&&fv.f){ var n=fvN(nid); if(n){ try{ mergeNode(n) }catch(er){} } }
    fvDraw();
  });
  cv.addEventListener("pointercancel",function(){ if(ed.rot) rotEnd(); if(ed.mv) mvEnd(); ed.guides=[]; ed.nd=null });
  cv.addEventListener("pointerup",function(e){ if(!fv.f) return; /* Objektauswahl über Gruppen anzeigen */ },false);

  /* ---------- Zeichnen ---------- */
  var _pp=window.fvPaintPlan;
  window.fvPaintPlan=function(x,view,W,H,o){
    _pp.apply(this,arguments); if(!o||o.grid!==true||!fv.f||fv.mode!=="sel") return;
    var s=view.s, P=function(p){ return {x:p.x*s+view.tx,y:p.y*s+view.ty} };
    x.save();
    if(ed.guides.length){ x.strokeStyle="#d81b60"; x.lineWidth=1; x.setLineDash([6,4]);
      ed.guides.forEach(function(g){ x.beginPath(); if(g.x!=null){ var q=P({x:g.x,y:0}); x.moveTo(q.x,0); x.lineTo(q.x,H) } else if(g.y!=null){ var q2=P({x:0,y:g.y}); x.moveTo(0,q2.y); x.lineTo(W,q2.y) } else return; x.stroke() }); x.setLineDash([]) }
    if(ed.ms.length){ x.strokeStyle="#ff8f00"; x.lineWidth=3;
      objs(ed.ms.concat(fv.selO!=null&&ed.ms.length?[]:[])).forEach(function(ob){ var q=P(ob), e=ext(ob), r=Math.max(e.hw,e.hd)*s+8; x.beginPath(); x.arc(q.x,q.y,Math.max(14,r),0,7); x.stroke() }) }
    var hd=handle();
    if(hd){ x.strokeStyle="#1565c0"; x.fillStyle="#fff"; x.lineWidth=2; x.beginPath(); x.moveTo(hd.C.x,hd.C.y); x.lineTo(hd.H.x,hd.H.y); x.stroke();
      x.beginPath(); x.arc(hd.H.x,hd.H.y,13,0,7); x.fill(); x.stroke();
      x.fillStyle="#1565c0"; x.font="700 16px system-ui,Arial,sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.fillText("↻",hd.H.x,hd.H.y+1) }
    x.restore();
  };
  window.e2Api={snapObj:snapObj,mergeNode:mergeNode,doGroup:doGroup,rotBy:rotBy,handle:handle};
})();
