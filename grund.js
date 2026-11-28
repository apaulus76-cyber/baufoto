"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Grundriss-Editor (Schritt 1): Wände mit freien Winkeln, Maße tippen, Maße sperren, Unterlage mit Maßstab, Kontrolle, Export mit Legende.
   Alle Maße in Millimetern. Gespeichert wird auf dem Gerät (Datenbank "floors"). Export als Planbild geht über die Pläne in den Team-Ordner Plaene. */
var fv={selO:null,selR:null,drawKind:"wall",objType:"door",hadPinch:false,f:null,mode:"sel",sel:null,selN:null,chain:null,ptr:{},s:0.1,tx:0,ty:0,drag:null,pan:null,pinch:null,undo:[],cal:null,legend:true,snap:true,panel:"",mouse:null,moveEnd:"b",imgUrl:null,img:null,list:[],saveT:null,delArm:0};
var FV_OT={
  door:{n:"Tür",c:"T",wall:true,w:900,h:2100,sill:0},
  window:{n:"Fenster",c:"F",wall:true,w:1200,h:1400,sill:900},
  hole:{n:"Durchbruch",c:"DB",wall:true,w:300,h:300,sill:1000},
  niche:{n:"Wandnische",c:"N",wall:true,w:600,h:1500,sill:800,d:150},
  column:{n:"Stütze",c:"St",w:300,d:300,h:2600},
  roundcol:{n:"Rundstütze",c:"RSt",w:300,d:300,h:2600,round:true},
  shaft:{n:"Schacht",c:"Sch",w:500,d:500,h:2600},
  pier:{n:"Mauervorsprung",c:"MV",w:250,d:1000,h:2600}
};
var FV_SNAP_PX=16, FV_HIT_PX=12, FV_MIN=10, FV_MAX=200000;

/* ---------- Hilfen ---------- */
function fvFmt(v){return String(Math.round(v))}
function fvNum(v,d){return String(Math.round(v*Math.pow(10,d))/Math.pow(10,d)).replace(".",",")}
function fvN(id){var a=fv.f.nodes;for(var i=0;i<a.length;i++) if(a[i].id===id) return a[i];return null}
function fvW(id){var a=fv.f.walls;for(var i=0;i<a.length;i++) if(a[i].id===id) return a[i];return null}
function fvLen(w){var a=fvN(w.a),b=fvN(w.b);return Math.hypot(b.x-a.x,b.y-a.y)}
function fvAng(w){var a=fvN(w.a),b=fvN(w.b),d=Math.atan2(-(b.y-a.y),b.x-a.x)*180/Math.PI;if(d<0)d+=180;if(d>=180)d-=180;return d}
function fvScr(p){return {x:p.x*fv.s+fv.tx,y:p.y*fv.s+fv.ty}}
function fvWorld(x,y){return {x:(x-fv.tx)/fv.s,y:(y-fv.ty)/fv.s}}
function fvStage(){var s=$("fvStage");return {w:s.clientWidth||1,h:s.clientHeight||1}}
function fvSnapshot(){var f=fv.f;return JSON.stringify({n:f.nodes,w:f.walls,nid:f.nid,wid:f.wid,o:f.objs,oid:f.oid,r:f.rooms})}
function fvPush(){fv.undo.push(fvSnapshot()); if(fv.undo.length>60) fv.undo.shift()}
function fvTouch(){fvClampObjs(); fv.f.ver=(fv.f.ver||0)+1; fv.f.time=Date.now(); clearTimeout(fv.saveT); fv.saveT=setTimeout(fvSaveNow,250)}
function fvSaveNow(){
  clearTimeout(fv.saveT); fv.saveT=null; var f=fv.f; if(!f) return Promise.resolve();
  return dbWriteS("floors",function(st){st.put(f)}).catch(function(){toast("Speichern des Grundrisses auf dem Gerät ist fehlgeschlagen.")});
}
function fvMsg(t,cls){var b=$("fvMsg"); if(b){b.textContent=t||""; b.className="help"+(cls?" "+cls:"")}}

/* ---------- Geometrie: Knoten, Wände, gesperrte Maße ---------- */
function fvAddNode(p){var n={id:fv.f.nid++,x:p.x,y:p.y};fv.f.nodes.push(n);return n}
function fvWallBetween(a,b){return fv.f.walls.filter(function(w){return (w.a===a&&w.b===b)||(w.a===b&&w.b===a)})[0]}
function fvAddWall(a,b){
  if(a===b||fvWallBetween(a,b)) return null;
  var w={id:fv.f.wid++,a:a,b:b,lock:false,len:0};
  if(fv.drawKind==="slope"&&fv.mode==="draw"){w.kind="slope";w.h=2000;w.side=1}
  fv.f.walls.push(w); return w;
}
function fvO(id){var a=fv.f.objs;for(var i=0;i<a.length;i++) if(a[i].id===id) return a[i];return null}
function fvIsSlope(w){return w.kind==="slope"}
function fvObjGeo(o){
  var w=o.wall!=null?fvW(o.wall):null; if(!w) return null;
  var a=fvN(w.a),b=fvN(w.b),L=Math.hypot(b.x-a.x,b.y-a.y)||1e-9,ux=(b.x-a.x)/L,uy=(b.y-a.y)/L;
  return {a:a,b:b,L:L,ux:ux,uy:uy,nx:-uy,ny:ux};
}
function fvClampObjs(){
  var f=fv.f; if(!f||!f.objs) return;
  f.objs=f.objs.filter(function(o){return !FV_OT[o.type].wall||fvW(o.wall)});
  f.objs.forEach(function(o){var g=FV_OT[o.type].wall&&fvObjGeo(o); if(g&&o.pos+o.w>g.L) o.pos=Math.max(0,g.L-o.w)});
}
/* Knoten verschieben; gesperrte Wände behalten ihre Länge (Näherung durch wiederholtes Zurechtrücken).
   Passt es nicht (Abweichung über 0,5 mm), wird nichts geändert. */
function fvMove(id,x,y,extraFixed){
  var f=fv.f, back=f.nodes.map(function(n){return {id:n.id,x:n.x,y:n.y}});
  var fixed={}; fixed[id]=true; (extraFixed||[]).forEach(function(k){fixed[k]=true});
  var n0=fvN(id); n0.x=x; n0.y=y;
  var locked=f.walls.filter(function(w){return w.lock});
  for(var it=0;it<200&&locked.length;it++){
    var worst=0;
    locked.forEach(function(w){
      var a=fvN(w.a),b=fvN(w.b),dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1e-9,e=d-w.len;
      if(Math.abs(e)>worst) worst=Math.abs(e);
      if(Math.abs(e)<1e-4) return;
      var ux=dx/d,uy=dy/d;
      if(fixed[w.a]&&fixed[w.b]) return;
      if(fixed[w.a]){b.x-=ux*e;b.y-=uy*e}
      else if(fixed[w.b]){a.x+=ux*e;a.y+=uy*e}
      else{a.x+=ux*e/2;a.y+=uy*e/2;b.x-=ux*e/2;b.y-=uy*e/2}
    });
    if(worst<0.01) break;
  }
  var bad=locked.some(function(w){return Math.abs(fvLen(w)-w.len)>0.5});
  if(bad){ back.forEach(function(o){var n=fvN(o.id);n.x=o.x;n.y=o.y}); return false }
  return true;
}
function fvNodeAt(sx,sy,r){
  var best=null,bd=r||FV_SNAP_PX;
  fv.f.nodes.forEach(function(n){var p=fvScr(n),d=Math.hypot(p.x-sx,p.y-sy);if(d<=bd){bd=d;best=n}});
  return best;
}
function fvWallAt(sx,sy,r,skipSlope){
  var best=null,bd=r||FV_HIT_PX;
  fv.f.walls.forEach(function(w){
    if(skipSlope&&fvIsSlope(w)) return;
    var a=fvScr(fvN(w.a)),b=fvScr(fvN(w.b)),dx=b.x-a.x,dy=b.y-a.y,l2=dx*dx+dy*dy||1e-9,t=Math.max(0,Math.min(1,((sx-a.x)*dx+(sy-a.y)*dy)/l2)),px=a.x+t*dx,py=a.y+t*dy,d=Math.hypot(sx-px,sy-py);
    if(d<=bd){bd=d;best={w:w,t:t}}
  });
  return best;
}
/* Wand an einer Stelle teilen (T-Anschluss). Gesperrte Wände werden nicht geteilt. */
function fvSplit(w,t){
  var a=fvN(w.a),b=fvN(w.b),n=fvAddNode({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t}), old=w.b, d=Math.hypot(b.x-a.x,b.y-a.y)*t, dk=fv.drawKind;
  fv.drawKind="wall"; w.b=n.id; var nw=fvAddWall(n.id,old); fv.drawKind=dk;
  if(w.kind){nw.kind=w.kind;nw.h=w.h;nw.side=w.side}
  if(w.lock){w.len=fvLen(w);nw.lock=true;nw.len=fvLen(nw)}
  fv.f.objs.forEach(function(o){ if(o.wall===w.id&&o.pos+o.w/2>d){o.wall=nw.id;o.pos=Math.max(0,o.pos-d)} });
  return n;
}
/* Winkelhilfe: rastet die Richtung ein, wenn sie höchstens 4° von der Waagerechten, Senkrechten oder der vorigen Wand (und ihrem Rechtwinkel) abweicht */
function fvSnapDir(from,p,prevAng){
  var dx=p.x-from.x,dy=p.y-from.y,L=Math.hypot(dx,dy); if(L<1) return p;
  var ang=Math.atan2(dy,dx)*180/Math.PI, bases=[0]; if(prevAng!=null) bases.push(prevAng);
  var best=null,bd=4;
  bases.forEach(function(b){for(var k=0;k<4;k++){var t=b+90*k,d=((ang-t+540)%360)-180;if(Math.abs(d)<bd){bd=Math.abs(d);best=t}}});
  if(best==null) return p;
  var r=best*Math.PI/180; return {x:from.x+Math.cos(r)*L,y:from.y+Math.sin(r)*L};
}
function fvPrevAng(id){
  var ws=fv.f.walls.filter(function(w){return w.a===id||w.b===id}); if(!ws.length) return null;
  var w=ws[ws.length-1],o=fvN(w.a===id?w.b:w.a),n=fvN(id); return Math.atan2(n.y-o.y,n.x-o.x)*180/Math.PI;
}
function fvObjAt(sx,sy){
  var best=null,bd=1e9;
  (fv.f.objs||[]).forEach(function(o){
    var t=FV_OT[o.type],d;
    if(t.wall){
      var g=fvObjGeo(o); if(!g) return;
      var A=fvScr({x:g.a.x+g.ux*o.pos,y:g.a.y+g.uy*o.pos}),B=fvScr({x:g.a.x+g.ux*(o.pos+o.w),y:g.a.y+g.uy*(o.pos+o.w)}),dx=B.x-A.x,dy=B.y-A.y,l2=dx*dx+dy*dy||1e-9,u=Math.max(0,Math.min(1,((sx-A.x)*dx+(sy-A.y)*dy)/l2));
      d=Math.hypot(sx-(A.x+u*dx),sy-(A.y+u*dy)); if(d>14) return;
    }else{
      var C=fvScr({x:o.x,y:o.y}),r=-(o.rot||0)*Math.PI/180,lx=(sx-C.x)*Math.cos(r)-(sy-C.y)*Math.sin(r),ly=(sx-C.x)*Math.sin(r)+(sy-C.y)*Math.cos(r),hw=o.w*fv.s/2+6,hd=(o.d||o.w)*fv.s/2+6;
      if(Math.abs(lx)>hw||Math.abs(ly)>hd) return; d=Math.hypot(lx,ly)*0.5;
    }
    if(d<bd){bd=d;best=o}
  });
  return best;
}
function fvRoomAt(w){
  var hit=null;
  fvRooms().forEach(function(r){
    var inside=false,n=r.nodes.length;
    for(var i=0,j=n-1;i<n;j=i++){var a=fvN(r.nodes[i]),b=fvN(r.nodes[j]); if(((a.y>w.y)!==(b.y>w.y))&&(w.x<(b.x-a.x)*(w.y-a.y)/(b.y-a.y)+a.x)) inside=!inside}
    if(inside) hit=r;
  });
  return hit;
}
/* Geschlossene Räume: Gruppen, in denen jeder Punkt genau zwei Wände hat */
function fvRooms(){
  var f=fv.f,deg={},adj={}; f.nodes.forEach(function(n){deg[n.id]=0;adj[n.id]=[]});
  f.walls.forEach(function(w){if(fvIsSlope(w)) return; deg[w.a]++;deg[w.b]++;adj[w.a].push(w.b);adj[w.b].push(w.a)});
  var seen={},rooms=[];
  f.nodes.forEach(function(n){
    if(seen[n.id]) return;
    var comp=[],st=[n.id]; seen[n.id]=true;
    while(st.length){var k=st.pop();comp.push(k);adj[k].forEach(function(m){if(!seen[m]){seen[m]=true;st.push(m)}})}
    if(comp.length<3||comp.some(function(k){return deg[k]!==2})) return;
    var order=[comp[0]],prev=null,cur=comp[0];
    while(order.length<comp.length){var nx=adj[cur].filter(function(m){return m!==prev&&order.indexOf(m)<0})[0]; if(nx==null) break; order.push(nx);prev=cur;cur=nx}
    if(order.length!==comp.length) return;
    var A=0,cx=0,cy=0;
    for(var i=0;i<order.length;i++){var p=fvN(order[i]),q=fvN(order[(i+1)%order.length]);A+=p.x*q.y-q.x*p.y;cx+=p.x;cy+=p.y}
    rooms.push({key:String(Math.min.apply(null,order)),nodes:order,area:Math.abs(A)/2e6,cx:cx/order.length,cy:cy/order.length});
  });
  return rooms;
}

/* ---------- Zeichnen ---------- */
function fvGridStep(s){var st=[10,50,100,500,1000,5000,10000,50000];for(var i=0;i<st.length;i++) if(st[i]*s>=14) return st[i];return 100000}
function fvBgRect(){var b=fv.f.bg;return b?{x:b.ox,y:b.oy,w:b.w*b.s,h:b.h*b.s}:null}
function fvPaintPlan(x,view,W,H,o){
  var f=fv.f,s=view.s,tx=view.tx,ty=view.ty,fs=o.fs||13;
  function P(n){return {x:n.x*s+tx,y:n.y*s+ty}}
  x.fillStyle="#fff"; x.fillRect(0,0,W,H);
  var b=f.bg;
  if(b&&fv.img){ x.save(); x.globalAlpha=o.bgAlpha==null?0.75:o.bgAlpha; x.drawImage(fv.img,b.ox*s+tx,b.oy*s+ty,b.w*b.s*s,b.h*b.s*s); x.restore() }
  if(o.grid){
    var g=fvGridStep(s),x0=Math.floor((-tx/s)/g)*g,y0=Math.floor((-ty/s)/g)*g;
    x.lineWidth=1;
    for(var gx=x0;gx*s+tx<W;gx+=g){var X=Math.round(gx*s+tx)+0.5;x.strokeStyle=(Math.round(gx/g)%5===0)?"#d3deec":"#e8eff7";x.beginPath();x.moveTo(X,0);x.lineTo(X,H);x.stroke()}
    for(var gy=y0;gy*s+ty<H;gy+=g){var Y=Math.round(gy*s+ty)+0.5;x.strokeStyle=(Math.round(gy/g)%5===0)?"#d3deec":"#e8eff7";x.beginPath();x.moveTo(0,Y);x.lineTo(W,Y);x.stroke()}
  }
  // Flächen
  fvRooms().forEach(function(r){
    x.beginPath(); r.nodes.forEach(function(k,i){var p=P(fvN(k)); if(i) x.lineTo(p.x,p.y); else x.moveTo(p.x,p.y)}); x.closePath();
    x.fillStyle="rgba(43,123,240,.07)"; x.fill();
  });
  // Wände
  f.walls.forEach(function(w){
    var a=P(fvN(w.a)),c=P(fvN(w.b)); x.lineCap="round";
    if(o.sel===w.id){ x.strokeStyle="#ffb020"; x.lineWidth=(o.lw||3)+6; x.beginPath(); x.moveTo(a.x,a.y); x.lineTo(c.x,c.y); x.stroke() }
    if(fvIsSlope(w)){
      x.strokeStyle=w.lock?"#0b7a43":"#d9480f"; x.lineWidth=(o.lw||3); x.setLineDash([(o.lw||3)*3,(o.lw||3)*2]); x.lineCap="butt";
      x.beginPath(); x.moveTo(a.x,a.y); x.lineTo(c.x,c.y); x.stroke(); x.setLineDash([]); x.lineCap="round";
      var L2=Math.hypot(c.x-a.x,c.y-a.y)||1,nx2=-(c.y-a.y)/L2*(w.side||1),ny2=(c.x-a.x)/L2*(w.side||1),step=Math.max(12*(o.lw||3)/3,s*250),tl=(o.lw||3)*3.2;
      x.lineWidth=Math.max(1,(o.lw||3)/2.5);
      for(var d2=step/2;d2<L2;d2+=step){var px2=a.x+(c.x-a.x)*d2/L2,py2=a.y+(c.y-a.y)*d2/L2; x.beginPath(); x.moveTo(px2,py2); x.lineTo(px2+nx2*tl,py2+ny2*tl); x.stroke()}
      return;
    }
    x.strokeStyle=w.lock?"#0b7a43":"#1a4f9e"; x.lineWidth=(o.lw||3)+(w.lock?1:0);
    x.beginPath(); x.moveTo(a.x,a.y); x.lineTo(c.x,c.y); x.stroke();
  });
  // Bauliche Objekte
  (f.objs||[]).forEach(function(ob){fvPaintObj(x,ob,P,s,o)});
  // Maße
  x.font="600 "+fs+"px system-ui,Arial,sans-serif"; x.textAlign="center"; x.textBaseline="middle";
  f.walls.forEach(function(w){
    var a=P(fvN(w.a)),c=P(fvN(w.b)),L=Math.hypot(c.x-a.x,c.y-a.y),t=fvFmt(fvLen(w))+(fvIsSlope(w)?" · H "+fvNum((w.h||2000)/1000,2)+" m":""),tw=x.measureText(t).width+(w.lock?fs*1.1:0)+fs*0.9;
    if(L<tw+6) return;
    var ang=Math.atan2(c.y-a.y,c.x-a.x); if(ang>Math.PI/2||ang<-Math.PI/2) ang+=Math.PI;
    var fr=fvIsSlope(w)?Math.max(0.18,Math.min(0.5,(tw/2+6)/L)):0.5; x.save(); x.translate(a.x+(c.x-a.x)*fr,a.y+(c.y-a.y)*fr); x.rotate(ang);
    x.fillStyle="rgba(255,255,255,.94)"; x.strokeStyle=w.lock?"#0b7a43":"#9db4d6"; x.lineWidth=1;
    var bw=tw,bh=fs*1.5; x.beginPath(); if(x.roundRect) x.roundRect(-bw/2,-bh/2,bw,bh,bh/3); else x.rect(-bw/2,-bh/2,bw,bh); x.fill(); x.stroke();
    x.fillStyle=w.lock?"#0b7a43":"#14202b";
    if(w.lock){ x.fillText(t,fs*0.55,0); fvLockGlyph(x,-bw/2+fs*0.95,0,fs*0.42,"#0b7a43") } else x.fillText(t,0,0);
    x.restore();
  });
  // Flächenbeschriftung
  x.fillStyle="#4a5f7a";
  fvRooms().forEach(function(r){
    var p=P({x:r.cx,y:r.cy}),rd=(f.rooms||{})[r.key]||{},ln=[];
    if(rd.name) ln.push({t:rd.name,b:1});
    ln.push({t:fvNum(r.area,2)+" m²",b:1});
    if(rd.h1) ln.push({t:"OKFF–UK "+fvFmt(rd.h1)+(rd.h2?"  ·  UK–Rohdecke "+fvFmt(rd.h2):"")});
    if(rd.h1) ln.push({t:"Raumhöhe gesamt "+fvFmt((rd.h1||0)+(rd.h2||0))+" mm",b:1});
    ln.forEach(function(l,i){ x.font=(l.b?"600 ":"500 ")+(fs*(l.b?1.05:0.9))+"px system-ui,Arial,sans-serif"; var yy=p.y+(i-(ln.length-1)/2)*fs*1.3; x.save(); x.lineJoin="round"; x.lineWidth=4; x.strokeStyle="rgba(255,255,255,.9)"; x.strokeText(l.t,p.x,yy); x.restore(); x.fillStyle="#4a5f7a"; x.fillText(l.t,p.x,yy) });
  });
  // Punkte
  if(o.nodes){
    f.nodes.forEach(function(n){
      var p=P(n),sel=o.selN===n.id; x.beginPath(); x.arc(p.x,p.y,sel?8:5.5,0,7); x.fillStyle=sel?"#ffb020":"#fff"; x.fill(); x.lineWidth=2; x.strokeStyle="#1a4f9e"; x.stroke();
    });
  }
}
function fvObjLabel(o){
  var t=FV_OT[o.type],tx=t.c+" "+fvFmt(o.w)+"×"+fvFmt(t.wall?o.h:o.d);
  if(t.wall&&(o.type==="window")) tx+=" · BRH "+fvFmt(o.sill||0);
  if(o.type==="hole"||o.type==="niche") tx+=" · UK "+fvFmt(o.sill||0);
  if(!t.wall) tx+=" · H "+fvFmt(o.h);
  return tx;
}
function fvPaintObj(x,o,P,s,op){
  var t=FV_OT[o.type]; if(!t) return; var lw=op.lw||3,fs=op.fs||13,sel=op.selO===o.id,thin=Math.max(1.3,lw*0.45);
  x.save(); x.lineCap="butt";
  if(t.wall){
    var g=fvObjGeo(o); if(!g){x.restore();return}
    var A=P({x:g.a.x+g.ux*o.pos,y:g.a.y+g.uy*o.pos}),B=P({x:g.a.x+g.ux*(o.pos+o.w),y:g.a.y+g.uy*(o.pos+o.w)}),wp=Math.hypot(B.x-A.x,B.y-A.y),ux=(B.x-A.x)/(wp||1),uy=(B.y-A.y)/(wp||1),nx=-uy,ny=ux;
    if(sel){x.strokeStyle="#ffb020";x.lineWidth=lw+9;x.beginPath();x.moveTo(A.x,A.y);x.lineTo(B.x,B.y);x.stroke()}
    x.strokeStyle="#fff"; x.lineWidth=lw+3; x.beginPath(); x.moveTo(A.x,A.y); x.lineTo(B.x,B.y); x.stroke();
    x.strokeStyle="#14202b"; x.fillStyle="#14202b"; x.lineWidth=thin;
    function ln(x1,y1,x2,y2){x.beginPath();x.moveTo(x1,y1);x.lineTo(x2,y2);x.stroke()}
    var e=lw*1.3;
    ln(A.x-nx*e,A.y-ny*e,A.x+nx*e,A.y+ny*e); ln(B.x-nx*e,B.y-ny*e,B.x+nx*e,B.y+ny*e);
    if(o.type==="door"){ ln(A.x,A.y,A.x+nx*wp,A.y+ny*wp); x.setLineDash([thin*3,thin*2]); var a0=Math.atan2(uy,ux); x.beginPath(); x.arc(A.x,A.y,wp,a0,a0+Math.PI/2,false); x.stroke(); x.setLineDash([]) }
    else if(o.type==="window"){ [-1,0,1].forEach(function(k){ln(A.x+nx*e*0.6*k,A.y+ny*e*0.6*k,B.x+nx*e*0.6*k,B.y+ny*e*0.6*k)}) }
    else if(o.type==="hole"){ x.setLineDash([thin*3,thin*2]); ln(A.x+nx*e,A.y+ny*e,B.x+nx*e,B.y+ny*e); ln(A.x-nx*e,A.y-ny*e,B.x-nx*e,B.y-ny*e); x.setLineDash([]) }
    else if(o.type==="niche"){ var dp=(o.d||150)*s; x.fillStyle="rgba(120,140,170,.18)"; x.beginPath(); x.moveTo(A.x,A.y); x.lineTo(B.x,B.y); x.lineTo(B.x+nx*dp,B.y+ny*dp); x.lineTo(A.x+nx*dp,A.y+ny*dp); x.closePath(); x.fill(); x.stroke() }
    var show=sel||wp>fs*2.2||op.fs>15;
    if(show){ var mx=(A.x+B.x)/2+nx*(lw*2+fs*(o.type==="niche"?(o.d||150)*s/fs+0.9:1.0)),my=(A.y+B.y)/2+ny*(lw*2+fs*(o.type==="niche"?(o.d||150)*s/fs+0.9:1.0));
      x.font="600 "+(fs*0.92)+"px system-ui,Arial,sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.lineJoin="round"; x.lineWidth=4; x.strokeStyle="rgba(255,255,255,.95)"; var tx=fvObjLabel(o); x.strokeText(tx,mx,my); x.fillStyle="#14202b"; x.fillText(tx,mx,my) }
  } else {
    var C=P({x:o.x,y:o.y}),wp2=o.w*s,dp2=(o.d||o.w)*s;
    x.translate(C.x,C.y); x.rotate((o.rot||0)*Math.PI/180);
    x.fillStyle="#d9dee6"; x.strokeStyle=sel?"#ffb020":"#14202b"; x.lineWidth=sel?lw+2:thin+0.6;
    if(t.round){ x.beginPath(); x.arc(0,0,wp2/2,0,7); x.fill(); x.stroke(); x.lineWidth=thin; x.beginPath(); x.moveTo(-wp2/2*.7,-wp2/2*.7); x.lineTo(wp2/2*.7,wp2/2*.7); x.moveTo(-wp2/2*.7,wp2/2*.7); x.lineTo(wp2/2*.7,-wp2/2*.7); x.stroke() }
    else { x.fillRect(-wp2/2,-dp2/2,wp2,dp2); x.strokeRect(-wp2/2,-dp2/2,wp2,dp2); x.strokeStyle="#14202b"; x.lineWidth=thin; x.beginPath(); if(o.type!=="pier"){x.moveTo(-wp2/2,-dp2/2);x.lineTo(wp2/2,dp2/2);x.moveTo(-wp2/2,dp2/2);x.lineTo(wp2/2,-dp2/2)} x.stroke() }
    x.rotate(-(o.rot||0)*Math.PI/180);
    x.font="600 "+(fs*0.92)+"px system-ui,Arial,sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.lineJoin="round"; x.lineWidth=4; x.strokeStyle="rgba(255,255,255,.95)";
    var ty=Math.max(wp2,dp2)/2+fs*0.9; x.strokeText(fvObjLabel(o),0,ty); x.fillStyle="#14202b"; x.fillText(fvObjLabel(o),0,ty);
  }
  if(o.lock){ var q=t.wall?{x:0,y:0}:null; }
  x.restore();
}
function fvLockGlyph(x,cx,cy,r,col){
  x.save(); x.strokeStyle=col; x.fillStyle=col; x.lineWidth=Math.max(1.2,r*0.35);
  x.beginPath(); x.arc(cx,cy-r*0.55,r*0.62,Math.PI,0); x.stroke();
  x.fillRect(cx-r*0.95,cy-r*0.2,r*1.9,r*1.35); x.restore();
}
function fvDraw(){
  var c=$("fvCan"); if(!c||!fv.f||$("floorView").hidden) return;
  var z=fvStage(),dpr=window.devicePixelRatio||1;
  if(c.width!==Math.round(z.w*dpr)||c.height!==Math.round(z.h*dpr)){c.width=Math.round(z.w*dpr);c.height=Math.round(z.h*dpr);c.style.width=z.w+"px";c.style.height=z.h+"px"}
  var x=c.getContext("2d"); x.setTransform(dpr,0,0,dpr,0,0);
  fvPaintPlan(x,{s:fv.s,tx:fv.tx,ty:fv.ty},z.w,z.h,{grid:true,nodes:true,sel:fv.sel,selN:fv.selN,selO:fv.selO,fs:13,lw:3});
  // Vorschau beim Zeichnen
  if(fv.mode==="draw"&&fv.chain&&fv.mouse){
    var a=fvN(fv.chain.last),pa=fvScr(a),pb=fvScr(fv.mouse); x.setLineDash([6,5]); x.strokeStyle="#e07b00"; x.lineWidth=2.5; x.beginPath(); x.moveTo(pa.x,pa.y); x.lineTo(pb.x,pb.y); x.stroke(); x.setLineDash([]);
    var L=Math.hypot(fv.mouse.x-a.x,fv.mouse.y-a.y),ang=Math.atan2(-(fv.mouse.y-a.y),fv.mouse.x-a.x)*180/Math.PI; if(ang<0)ang+=360;
    x.font="700 13px system-ui,Arial"; x.textAlign="left"; x.textBaseline="middle"; var t=fvFmt(L)+" mm · "+fvNum(ang,1)+"°",tw=x.measureText(t).width;
    x.fillStyle="rgba(255,255,255,.95)"; x.fillRect(pb.x+12,pb.y-30,tw+12,22); x.fillStyle="#b35c00"; x.fillText(t,pb.x+18,pb.y-19);
  }
  if(fv.mode==="draw"&&fv.mouse){var pm=fvScr(fv.mouse); x.strokeStyle="#e07b00"; x.lineWidth=1.5; x.beginPath(); x.arc(pm.x,pm.y,7,0,7); x.stroke()}
  // Messpunkte
  if(fv.cal){ [fv.cal.p1,fv.cal.p2].forEach(function(p){ if(!p) return; var q=fvScr(p); x.strokeStyle="#c0188a"; x.lineWidth=2; x.beginPath(); x.arc(q.x,q.y,9,0,7); x.moveTo(q.x-13,q.y); x.lineTo(q.x+13,q.y); x.moveTo(q.x,q.y-13); x.lineTo(q.x,q.y+13); x.stroke() });
    if(fv.cal.p1&&fv.cal.p2){var q1=fvScr(fv.cal.p1),q2=fvScr(fv.cal.p2); x.strokeStyle="#c0188a"; x.lineWidth=2; x.setLineDash([4,4]); x.beginPath(); x.moveTo(q1.x,q1.y); x.lineTo(q2.x,q2.y); x.stroke(); x.setLineDash([])} }
  if(fv.legend){ var items=fvLegendItems(), h=fvLegendBox(x,10,z.h-10,items,12,true); }
  $("fvZoom").textContent=fvZoomText();
}
function fvZoomText(){var g=fvGridStep(fv.s);return "Raster "+(g>=1000?(g/1000)+" m":g+" mm")}

/* ---------- Legende (auf dem Bildschirm und in jedem Export) ---------- */
function fvLegendItems(){
  var f=fv.f,it=[];
  it.push({k:"wall",t:"Wand (Maß in mm = Länge der gezeichneten Linie)"});
  if(f.walls.some(function(w){return w.lock})) it.push({k:"lock",t:"Gesperrtes Maß (geprüft, wird nicht verändert)"});
  if(fvRooms().length) it.push({k:"room",t:"Geschlossener Raum mit Fläche in m²"});
  if(f.walls.some(fvIsSlope)) it.push({k:"slope",t:"Höhenlinie Dachschräge (Beschriftung: lichte Höhe, Schraffur zur niedrigen Seite)"});
  var seen={}; (f.objs||[]).forEach(function(o){seen[o.type]=true});
  if(seen.door) it.push({k:"door",t:"T Tür (Breite × Höhe)"});
  if(seen.window) it.push({k:"window",t:"F Fenster (Breite × Höhe, BRH = Brüstungshöhe ab OKFF)"});
  if(seen.hole) it.push({k:"hole",t:"DB Durchbruch (Breite × Höhe, UK = Unterkante ab OKFF)"});
  if(seen.niche) it.push({k:"niche",t:"N Wandnische (Breite × Tiefe, UK ab OKFF)"});
  if(seen.column||seen.roundcol||seen.shaft||seen.pier) it.push({k:"column",t:"St Stütze, RSt Rundstütze, Sch Schacht, MV Mauervorsprung (B × T, H = Höhe)"});
  var hr=fvRooms().some(function(r){var d=(f.rooms||{})[r.key];return d&&d.h1}); if(hr) it.push({k:"note",t:"Raumhöhen in mm ab OKFF (Oberkante Fertigfußboden): bis UK abgehängte Decke, bis Rohdecke, gesamt"});
  if(f.bg) it.push({k:"bg",t:f.bg.cal?"Unterlage (Maßstab gesetzt"+(f.bg.lock?", gesperrt":"")+")":"Unterlage (Maßstab NICHT gesetzt, Maße ungültig)"});
  return it;
}
function fvLegendBox(x,px,py,items,fs,bottomAnchor,minW){
  var pad=fs*0.7,lh=fs*1.7,sw=fs*2.6;
  x.save(); x.font="500 "+fs+"px system-ui,Arial,sans-serif"; x.textAlign="left"; x.textBaseline="middle";
  var tw=0; items.forEach(function(i){tw=Math.max(tw,x.measureText(i.t).width)});
  var w=Math.max(minW||0,pad*3+sw+tw),h=pad*2+lh*(items.length+1);
  var y0=bottomAnchor?py-h:py;
  x.fillStyle="rgba(255,255,255,.96)"; x.strokeStyle="#9db4d6"; x.lineWidth=1; x.fillRect(px,y0,w,h); x.strokeRect(px+0.5,y0+0.5,w-1,h-1);
  x.fillStyle="#14202b"; x.font="700 "+fs+"px system-ui,Arial,sans-serif"; x.fillText("Legende",px+pad,y0+pad+lh*0.5);
  x.font="500 "+fs+"px system-ui,Arial,sans-serif";
  items.forEach(function(i,n){
    var cy=y0+pad+lh*(n+1.5),sx=px+pad,ex=sx+sw;
    if(i.k==="wall"||i.k==="free"){x.strokeStyle="#1a4f9e";x.lineWidth=3;x.lineCap="round";x.beginPath();x.moveTo(sx,cy);x.lineTo(ex,cy);x.stroke()}
    else if(i.k==="lock"){x.strokeStyle="#0b7a43";x.lineWidth=4;x.lineCap="round";x.beginPath();x.moveTo(sx,cy);x.lineTo(ex,cy);x.stroke();x.fillStyle="#fff";x.fillRect(sx+sw*0.3,cy-fs*0.6,sw*0.4,fs*1.2);fvLockGlyph(x,sx+sw/2,cy,fs*0.42,"#0b7a43")}
    else if(i.k==="room"){x.fillStyle="rgba(43,123,240,.18)";x.fillRect(sx,cy-fs*0.5,sw,fs);x.strokeStyle="#1a4f9e";x.lineWidth=1;x.strokeRect(sx+0.5,cy-fs*0.5,sw-1,fs)}
    else if(i.k==="slope"){x.strokeStyle="#d9480f";x.lineWidth=3;x.setLineDash([6,4]);x.beginPath();x.moveTo(sx,cy);x.lineTo(ex,cy);x.stroke();x.setLineDash([]);x.lineWidth=1.2;for(var q=sx+4;q<ex;q+=8){x.beginPath();x.moveTo(q,cy);x.lineTo(q,cy+fs*0.6);x.stroke()}}
    else if(i.k==="door"){x.strokeStyle="#14202b";x.lineWidth=1.4;x.beginPath();x.moveTo(sx,cy+fs*0.4);x.lineTo(sx,cy-fs*0.4);x.stroke();x.setLineDash([3,2]);x.beginPath();x.arc(sx,cy+fs*0.4,fs*0.8,-Math.PI/2,0,false);x.stroke();x.setLineDash([]);x.beginPath();x.moveTo(sx,cy+fs*0.4);x.lineTo(ex,cy+fs*0.4);x.stroke()}
    else if(i.k==="window"){x.strokeStyle="#14202b";x.lineWidth=1.4;[-3,0,3].forEach(function(k){x.beginPath();x.moveTo(sx,cy+k);x.lineTo(ex,cy+k);x.stroke()})}
    else if(i.k==="hole"){x.strokeStyle="#14202b";x.lineWidth=1.4;x.setLineDash([3,2]);[-4,4].forEach(function(k){x.beginPath();x.moveTo(sx,cy+k);x.lineTo(ex,cy+k);x.stroke()});x.setLineDash([])}
    else if(i.k==="niche"){x.fillStyle="rgba(120,140,170,.25)";x.fillRect(sx,cy-fs*0.4,sw,fs*0.8);x.strokeStyle="#14202b";x.lineWidth=1.2;x.strokeRect(sx+0.5,cy-fs*0.4,sw-1,fs*0.8)}
    else if(i.k==="column"){x.fillStyle="#d9dee6";x.fillRect(sx+sw*0.25,cy-fs*0.55,sw*0.5,fs*1.1);x.strokeStyle="#14202b";x.lineWidth=1.2;x.strokeRect(sx+sw*0.25,cy-fs*0.55,sw*0.5,fs*1.1);x.beginPath();x.moveTo(sx+sw*0.25,cy-fs*0.55);x.lineTo(sx+sw*0.75,cy+fs*0.55);x.moveTo(sx+sw*0.25,cy+fs*0.55);x.lineTo(sx+sw*0.75,cy-fs*0.55);x.stroke()}
    else if(i.k==="bg"){x.fillStyle="#cfd8e3";x.fillRect(sx,cy-fs*0.5,sw,fs);x.strokeStyle="#7b8ea6";x.lineWidth=1;x.strokeRect(sx+0.5,cy-fs*0.5,sw-1,fs)}
    x.fillStyle="#14202b"; x.fillText(i.t,ex+pad,cy);
  });
  x.restore(); return {w:w,h:h};
}

/* ---------- Ansicht ---------- */
function fvFit(){
  var f=fv.f,z=fvStage(),minx=1e9,miny=1e9,maxx=-1e9,maxy=-1e9;
  f.nodes.forEach(function(n){minx=Math.min(minx,n.x);maxx=Math.max(maxx,n.x);miny=Math.min(miny,n.y);maxy=Math.max(maxy,n.y)});
  var r=fvBgRect(); if(r){minx=Math.min(minx,r.x);maxx=Math.max(maxx,r.x+r.w);miny=Math.min(miny,r.y);maxy=Math.max(maxy,r.y+r.h)}
  if(minx>maxx){minx=0;maxx=8000;miny=0;maxy=6000}
  var w=Math.max(maxx-minx,500),h=Math.max(maxy-miny,500),m=48;
  fv.s=Math.max(0.005,Math.min((z.w-2*m)/w,(z.h-2*m)/h)); fv.tx=(z.w-w*fv.s)/2-minx*fv.s; fv.ty=(z.h-h*fv.s)/2-miny*fv.s; fvDraw();
}
function fvZoomAt(k,cx,cy){
  var ns=Math.max(0.004,Math.min(6,fv.s*k)); if(ns===fv.s) return;
  var wx=(cx-fv.tx)/fv.s,wy=(cy-fv.ty)/fv.s; fv.s=ns; fv.tx=cx-wx*ns; fv.ty=cy-wy*ns; fvDraw();
}

/* ---------- Seitenleiste unten (Hilfe, Eingaben) ---------- */
function fvInp(id,lab,val,dis,w){return '<label class="snap">'+lab+' <input type="text" id="'+id+'" inputmode="decimal" value="'+esc(val)+'"'+(dis?' disabled':'')+' style="width:'+(w||82)+'px;min-height:36px;font-size:16px"></label>'}
function fvRoomPanel(r){
  var f=fv.f,d=(f.rooms||{})[r.key]||{},tot=(d.h1||0)+(d.h2||0);
  return '<div class="edhelp"><b>Raum</b> · '+fvNum(r.area,2)+' m² · Höhen in mm ab Oberkante Fertigfußboden (OKFF)</div><div class="row"><label class="snap">Name <input type="text" id="fvRn" maxlength="40" value="'+esc(d.name||"")+'" style="width:150px;min-height:36px;font-size:16px"></label>'+fvInp("fvRh1","OKFF bis UK abgehängte Decke",d.h1||"",false,76)+fvInp("fvRh2","UK abgehängte Decke bis Rohdecke",d.h2||"",false,76)+'</div><div class="row"><b id="fvRtot">Raumhöhe gesamt (OKFF bis Rohdecke): '+(tot?fvFmt(tot)+' mm':'–')+'</b><button type="button" class="primary" data-a="roomOk">Übernehmen</button></div><div class="help" id="fvMsg">Ohne abgehängte Decke nur das erste Feld ausfüllen (Höhe bis zur Decke).</div>';
}
function fvObjPanel(o){
  var t=FV_OT[o.type],L=0,h='<div class="edhelp"><b>'+t.n+'</b>'+(o.lock?' · Maße gesperrt':'')+'</div><div class="row">',dis=!!o.lock;
  h+=fvInp("fvOw","Breite",fvFmt(o.w),dis);
  if(t.wall){
    var g=fvObjGeo(o); L=g?g.L:0;
    h+=fvInp("fvOh","Höhe",fvFmt(o.h),dis);
    if(o.type==="window") h+=fvInp("fvOs","Brüstungshöhe",fvFmt(o.sill||0),dis);
    if(o.type==="hole"||o.type==="niche") h+=fvInp("fvOs","UK ab OKFF",fvFmt(o.sill||0),dis);
    if(o.type==="niche") h+=fvInp("fvOd","Tiefe",fvFmt(o.d||150),dis);
    h+=fvInp("fvOp","Abstand von A",fvFmt(o.pos),dis)+'<span class="help" style="margin:0">bis B: '+fvFmt(Math.max(0,L-o.pos-o.w))+' mm</span>';
  }else{
    if(!t.round) h+=fvInp("fvOd","Tiefe",fvFmt(o.d||o.w),dis);
    h+=fvInp("fvOh","Höhe",fvFmt(o.h),dis)+fvInp("fvOr","Drehung °",fvNum(o.rot||0,1),dis,64);
  }
  h+='</div><div class="row"><button type="button" class="primary" data-a="oApply"'+(dis?' disabled':'')+'>Übernehmen</button><button type="button" data-a="oLock">'+(dis?'Entsperren':'Maße sperren')+'</button><button type="button" class="danger" data-a="oDel"'+(dis?' disabled':'')+'>Löschen</button></div><div class="help" id="fvMsg">'+(dis?'Gesperrt: Maße und Lage ändern sich nicht. Zum Ändern erst entsperren.':(t.wall?'Ziehen verschiebt das Objekt entlang der Wand.':'Ziehen verschiebt das Objekt.'))+'</div>';
  return h;
}
function fvPanelHtml(){
  var f=fv.f,h="";
  if(fv.mode==="obj"){
    var bt=Object.keys(FV_OT).map(function(k){return '<button type="button" class="tool" data-a="otype" data-t="'+k+'" aria-pressed="'+(fv.objType===k?"true":"false")+'">'+FV_OT[k].n+'</button>'}).join("");
    return '<div class="edhelp"><b>Bauliches Objekt:</b> Art wählen, dann '+(FV_OT[fv.objType].wall?'auf die Wand tippen, an der es sitzt':'an die Stelle im Raum tippen')+'. Maße trägst du danach ein.</div><div class="row">'+bt+'<button type="button" data-a="calOff">Abbrechen</button></div><div class="help" id="fvMsg"></div>';
  }
  if(fv.panel==="export"){
    return '<div class="edhelp">Jedes Bild enthält Titel, Datum, Legende und einen Maßstabsbalken (1 m).</div><div class="row"><button type="button" class="primary" data-a="expTeam">Als Plan ins Projekt speichern</button><button type="button" data-a="expPng">Bild laden (PNG)</button><button type="button" data-a="panelOff">Schließen</button></div><div class="help" id="fvMsg"></div>';
  }
  if(fv.panel==="check"){
    var rows=f.walls.map(function(w,i){return '<tr><td>'+(i+1)+'</td><td style="text-align:right">'+fvFmt(fvLen(w))+' mm</td><td>'+fvNum(fvAng(w),1)+'°</td><td>'+(w.lock?'gesperrt':'offen')+(fvIsSlope(w)?' · 2-m-Linie':'')+'</td></tr>'}).join("");
    var rooms=fvRooms().map(function(r,i){return "Raum "+(i+1)+": "+fvNum(r.area,2)+" m²"}).join(" · ");
    var open=f.walls.filter(function(w){return !w.lock}).length;
    var rh=fvRooms().map(function(r){var d=(f.rooms||{})[r.key]||{};return '<tr><td colspan="4">'+esc(d.name||"Raum")+' · '+fvNum(r.area,2)+' m²'+(d.h1?' · OKFF–UK '+fvFmt(d.h1)+(d.h2?' + UK–Rohdecke '+fvFmt(d.h2):'')+' = gesamt '+fvFmt((d.h1||0)+(d.h2||0))+' mm':' · Höhe fehlt')+'</td></tr>'}).join("");
    var oh=(f.objs||[]).map(function(o){return '<tr><td colspan="4">'+esc(FV_OT[o.type].n)+': '+esc(fvObjLabel(o))+(o.lock?' · gesperrt':'')+'</td></tr>'}).join("");
    return '<div class="edhelp"><b>Kontrolle:</b> '+f.walls.length+' Linien, '+(f.walls.length-open)+' gesperrt, '+open+' offen. '+(rooms?esc(rooms):"Noch kein geschlossener Raum.")+'</div><div style="max-height:26vh;overflow:auto"><table class="fvtab"><tr><th>Nr.</th><th>Länge</th><th>Winkel</th><th>Status</th></tr>'+rows+rh+oh+'</table></div><div class="row"><button type="button" data-a="panelOff">Schließen</button></div>';
  }
  if(fv.panel==="bg"){
    var b=f.bg;
    h='<div class="edhelp"><b>Unterlage:</b> ein Bild oder PDF (Aufmaß, Foto, alter Plan), über das du die Wände zeichnest. Das Maß kommt aus einer bekannten Strecke oder dem Planmaßstab.</div>';
    h+='<div class="row"><label class="btnlbl'+(b&&b.lock?' dis':'')+'" for="fvBgFile">'+(b?'Andere Unterlage wählen':'Bild oder PDF wählen')+'</label>';
    if(b){
      h+='<button type="button" data-a="bgLock">'+(b.lock?'Entsperren':'Unterlage sperren')+'</button><button type="button" data-a="bgDel"'+(b.lock?' disabled':'')+' class="danger">Unterlage entfernen</button>';
    }
    h+='<button type="button" data-a="panelOff">Schließen</button></div>';
    if(b){
      h+='<div class="help">'+(b.cal?'Maßstab gesetzt ('+fvNum(b.s,3)+' mm je Bildpunkt'+(b.how?', '+esc(b.how):'')+').':'<b>Maßstab fehlt.</b> Nutze „Maßstab setzen“ (Strecke antippen, echte Länge eintippen)'+(b.paper?' oder gib unten den Planmaßstab ein':'')+'.')+'</div>';
      if(b.paper&&!b.lock) h+='<div class="row"><label class="snap">Planmaßstab 1:<input type="text" id="fvPaperScale" inputmode="numeric" value="'+(b.scaleN||50)+'" style="width:80px;min-height:40px;font-size:16px"></label><button type="button" data-a="bgPaper">Übernehmen</button></div><div class="help">Gilt nur, wenn das PDF in Originalgröße (nicht „an Seite anpassen“) gedruckt oder gespeichert wurde. Prüfe danach mit „Messen“ eine bekannte Strecke.</div>';
    }
    return h+'<div class="help" id="fvMsg"></div>';
  }
  if(fv.mode==="cal"){
    var c=fv.cal||{};
    if(!c.p1) return '<div class="edhelp"><b>'+(c.kind==="meas"?'Messen':'Maßstab setzen')+':</b> tippe auf den ersten Punkt einer Strecke in der Unterlage.</div><div class="row"><button type="button" data-a="calOff">Abbrechen</button></div>';
    if(!c.p2) return '<div class="edhelp"><b>'+(c.kind==="meas"?'Messen':'Maßstab setzen')+':</b> tippe auf den zweiten Punkt.</div><div class="row"><button type="button" data-a="calOff">Abbrechen</button></div>';
    var d=Math.hypot(c.p2.x-c.p1.x,c.p2.y-c.p1.y);
    if(c.kind==="meas"&&!c.setNow) return '<div class="edhelp"><b>Gemessene Strecke: '+fvFmt(d)+' mm.</b> Stimmt das nicht mit der Wirklichkeit, kannst du den Maßstab damit korrigieren.</div><div class="row"><button type="button" data-a="calAgain">Neu messen</button><button type="button" data-a="calFix">Maßstab korrigieren</button><button type="button" data-a="calOff">Fertig</button></div>';
    return '<div class="edhelp"><b>Echte Länge der Strecke in mm</b> (jetzt gemessen: '+fvFmt(d)+' mm):</div><div class="row"><input type="text" id="fvCalVal" inputmode="decimal" placeholder="z. B. 3250" style="flex:1;font-size:20px"><button type="button" class="primary" data-a="calOk">Übernehmen</button><button type="button" data-a="calOff">Abbrechen</button></div><div class="help" id="fvMsg"></div>';
  }
  if(fv.mode==="draw"){
    h='<div class="edhelp">'+(fv.chain?'Tippe den nächsten Punkt (oder lass los, wo die Wand enden soll). Auf einen vorhandenen Punkt tippen schließt den Raum. Länge eintippen setzt den Punkt in der gezeigten Richtung.':'Tippe, wo die erste Wand beginnt. Ein vorhandener Punkt oder eine Wand ist als Start möglich.')+'</div>';
    h+='<div class="row">'+(fv.chain?'<input type="text" id="fvLenIn" inputmode="decimal" placeholder="Länge in mm" style="width:130px;font-size:20px"><button type="button" data-a="lenPlace">Setzen</button><button type="button" class="primary" data-a="endChain">Fertig</button>':'')+'<label class="snap">Linie <select id="fvKind"><option value="wall"'+(fv.drawKind==="wall"?' selected':'')+'>Wand</option><option value="slope"'+(fv.drawKind==="slope"?' selected':'')+'>2-m-Linie (Dachschräge)</option></select></label><label class="snap"><input type="checkbox" id="fvSnap"'+(fv.snap?' checked':'')+'> Winkel einrasten (0°, 90°)</label></div><div class="help" id="fvMsg"></div>';
    return h;
  }
  // Bearbeiten
  if(fv.selO!=null&&fvO(fv.selO)) return fvObjPanel(fvO(fv.selO));
  if(fv.selR!=null){var rr=fvRooms().filter(function(r){return r.key===fv.selR})[0]; if(rr) return fvRoomPanel(rr)}
  if(fv.sel!=null&&fvW(fv.sel)){
    var w=fvW(fv.sel);
    h='<div class="edhelp"><b>'+(fvIsSlope(w)?'2-m-Linie (Dachschräge)':'Wand')+'</b> · Winkel zur Waagerechten: '+fvNum(fvAng(w),1)+'°</div><div class="row"><input type="text" id="fvWLen" inputmode="decimal" value="'+fvFmt(fvLen(w))+'"'+(w.lock?' disabled':'')+' style="width:130px;font-size:20px" aria-label="Länge in mm"><span class="help" style="margin:0">mm</span>';
    h+='<button type="button" data-a="wLen"'+(w.lock?' disabled':'')+'>Länge übernehmen</button>';
    h+='<button type="button" data-a="wLock">'+(w.lock?'Entsperren':'Maß sperren')+'</button><button type="button" class="danger" data-a="wDel"'+(w.lock?' disabled':'')+'>Wand löschen</button></div>';
    if(fvIsSlope(w)) h+='<div class="row">'+fvInp("fvSlH","Lichte Höhe an der Linie",fvFmt(w.h||2000),false,76)+'<span class="help" style="margin:0">mm</span><button type="button" data-a="slH">Höhe übernehmen</button><button type="button" data-a="slSide">Schraffur-Seite wechseln</button></div>';
    h+='<div class="row"><label class="snap">Beim Ändern bewegt sich Punkt <select id="fvEnd"><option value="b"'+(fv.moveEnd==="b"?' selected':'')+'>B (Ende)</option><option value="a"'+(fv.moveEnd==="a"?' selected':'')+'>A (Anfang)</option></select></label></div><div class="help" id="fvMsg">'+(w.lock?'Dieses Maß ist gesperrt. Zum Ändern erst entsperren.':'')+'</div>';
    return h;
  }
  if(fv.selN!=null&&fvN(fv.selN)){
    var n=fvN(fv.selN),ws=f.walls.filter(function(w){return w.a===n.id||w.b===n.id});
    return '<div class="edhelp"><b>Punkt</b> · '+ws.length+' Wand'+(ws.length===1?'':'e')+' · Ziehen verschiebt ihn; gesperrte Wände behalten ihr Maß.</div><div class="row"><button type="button" class="danger" data-a="nDel">Punkt löschen</button></div><div class="help" id="fvMsg"></div>';
  }
  return '<div class="edhelp">'+(f.walls.length?'Wand, Objekt oder Raumfläche antippen: Maße, Höhen und Sperren. Raum antippen = Raumhöhen eintragen. Punkt ziehen: verschieben. Leere Fläche ziehen oder zwei Finger: Ansicht bewegen.':'Tippe auf „Wand zeichnen“ und setze die Eckpunkte des Raums. Beliebige Winkel sind möglich.')+'</div><div class="help" id="fvMsg"></div>';
}
function fvRenderPanel(keepFocus){
  var p=$("fvPanel"),ae=document.activeElement,id=ae&&ae.id,val=ae&&ae.value;
  p.innerHTML=fvPanelHtml();
  $("fvSel").setAttribute("aria-pressed",fv.mode==="sel"?"true":"false"); $("fvDrawB").setAttribute("aria-pressed",fv.mode==="draw"?"true":"false");
  $("fvCalB").setAttribute("aria-pressed",fv.mode==="cal"&&fv.cal&&fv.cal.kind==="set"?"true":"false"); $("fvMeasB").setAttribute("aria-pressed",fv.mode==="cal"&&fv.cal&&fv.cal.kind==="meas"?"true":"false");
  $("fvLeg").setAttribute("aria-pressed",fv.legend?"true":"false"); $("fvObjB").setAttribute("aria-pressed",fv.mode==="obj"?"true":"false"); $("fvUndoB").disabled=!fv.undo.length;
  if(keepFocus&&id&&$(id)){ $(id).value=val; $(id).focus() }
}
function fvSelect(wid,nid,oid,rk){fv.sel=wid;fv.selN=nid;fv.selO=oid==null?null:oid;fv.selR=rk==null?null:rk;fvRenderPanel();fvDraw()}
function fvMode(m){
  fv.mode=m; fv.chain=null; fv.cal=null; fv.panel=""; fv.mouse=null; if(fv.f){fv.selN=null;fvCleanNodes()}
  if(m==="cal") fv.cal={kind:"set"};
  if(m!=="sel"){fv.sel=null;fv.selN=null;fv.selO=null;fv.selR=null}
  fvRenderPanel(); fvDraw();
}

/* ---------- Aktionen ---------- */
function fvPlacePoint(p,sx,sy){
  var f=fv.f,n=fvNodeAt(sx,sy),wa=null;
  if(!n){ wa=fvWallAt(sx,sy); }
  if(!fv.chain){
    fvPush();
    if(!n&&wa&&wa.t>0.02&&wa.t<0.98) n=fvSplit(wa.w,wa.t); else if(!n) n=fvAddNode(p);
    fv.chain={last:n.id}; fv.selN=n.id; fvTouch(); fvRenderPanel(); fvDraw(); return;
  }
  var last=fvN(fv.chain.last);
  if(!n){
    var q=p; if(fv.snap) q=fvSnapDir(last,p,fvPrevAng(last.id));
    fvPush();
    if(wa&&wa.t>0.02&&wa.t<0.98){ n=fvSplit(wa.w,wa.t); fvAddWall(last.id,n.id); fv.chain=null }
    else{ n=fvAddNode(q); fvAddWall(last.id,n.id); fv.chain.last=n.id }
    fv.selN=n.id; fvTouch(); fvRenderPanel(); fvDraw(); return;
  }
  if(n.id===last.id) return;
  fvPush(); fvAddWall(last.id,n.id); fv.chain=null; fv.selN=n.id; fvTouch(); fvRenderPanel(); fvDraw();
}
function fvPlaceLen(){
  var inp=$("fvLenIn"); if(!inp||!fv.chain) return;
  var L=num(inp.value); if(L===null||L<FV_MIN||L>FV_MAX){fvMsg("Bitte eine Länge von "+FV_MIN+" bis "+FV_MAX+" mm eingeben.","bad");return}
  var last=fvN(fv.chain.last),m=fv.mouse||{x:last.x+1,y:last.y},dx=m.x-last.x,dy=m.y-last.y,d=Math.hypot(dx,dy);
  if(d<1){dx=1;dy=0;d=1}
  var q={x:last.x+dx/d*L,y:last.y+dy/d*L}; if(fv.snap) q=fvSnapDir(last,q,fvPrevAng(last.id));
  var q2={x:last.x+(q.x-last.x)/Math.hypot(q.x-last.x,q.y-last.y)*L,y:last.y+(q.y-last.y)/Math.hypot(q.x-last.x,q.y-last.y)*L};
  fvPush(); var n=fvAddNode(q2); fvAddWall(last.id,n.id); fv.chain.last=n.id; fv.selN=n.id; fvTouch(); fvRenderPanel(); fvDraw();
  if($("fvLenIn")) $("fvLenIn").focus();
}
function fvSetLen(){
  var w=fvW(fv.sel); if(!w) return;
  if(w.lock){fvMsg("Das Maß ist gesperrt. Zum Ändern erst entsperren.","bad");return}
  var L=num($("fvWLen").value); if(L===null||L<FV_MIN||L>FV_MAX){fvMsg("Bitte eine Länge von "+FV_MIN+" bis "+FV_MAX+" mm eingeben.","bad");return}
  var mv=fv.moveEnd==="a"?w.a:w.b, fx=fv.moveEnd==="a"?w.b:w.a, o=fvN(fx),m=fvN(mv),dx=m.x-o.x,dy=m.y-o.y,d=Math.hypot(dx,dy)||1;
  fvPush();
  if(!fvMove(mv,o.x+dx/d*L,o.y+dy/d*L,[fx])){fv.undo.pop();fvRenderPanel();fvMsg("Das geht nicht: gesperrte Maße an diesem Punkt lassen die Änderung nicht zu. Entsperre zuerst eine Nachbarwand.","bad");return}
  fvTouch(); fvRenderPanel(); fvDraw(); fvMsg("Länge geändert auf "+fvFmt(fvLen(w))+" mm.","ok");
}
function fvToggleLock(){
  var w=fvW(fv.sel); if(!w) return; fvPush();
  w.lock=!w.lock; if(w.lock) w.len=fvLen(w); fvTouch(); fvRenderPanel(); fvDraw();
}
function fvDelWall(){
  var w=fvW(fv.sel); if(!w||w.lock) return; fvPush();
  var f=fv.f; f.walls=f.walls.filter(function(x){return x.id!==w.id}); fv.sel=null; fv.selN=null; fvCleanNodes(); fvTouch(); fvRenderPanel(); fvDraw();
}
function fvCleanNodes(){var f=fv.f,used={};f.walls.forEach(function(w){used[w.a]=used[w.b]=true});f.nodes=f.nodes.filter(function(n){return used[n.id]||(fv.chain&&fv.chain.last===n.id)||fv.selN===n.id})}
function fvDelNode(){
  var n=fvN(fv.selN); if(!n) return; var f=fv.f,ws=f.walls.filter(function(w){return w.a===n.id||w.b===n.id});
  if(ws.some(function(w){return w.lock})){fvMsg("Am Punkt hängt eine gesperrte Wand. Erst entsperren.","bad");return}
  fvPush(); f.walls=f.walls.filter(function(w){return w.a!==n.id&&w.b!==n.id}); f.nodes=f.nodes.filter(function(k){return k.id!==n.id}); fv.selN=null; fvCleanNodes(); fvTouch(); fvRenderPanel(); fvDraw();
}
function fvUndo(){
  if(!fv.undo.length) return; var s=JSON.parse(fv.undo.pop()),f=fv.f; f.nodes=s.n;f.walls=s.w;f.nid=s.nid;f.wid=s.wid;f.objs=s.o||[];f.oid=s.oid||1;f.rooms=s.r||{};
  if(fv.sel!=null&&!fvW(fv.sel)) fv.sel=null; if(fv.selO!=null&&!fvO(fv.selO)) fv.selO=null; if(fv.selN!=null&&!fvN(fv.selN)) fv.selN=null; if(fv.chain&&!fvN(fv.chain.last)) fv.chain=null;
  fvTouch(); fvRenderPanel(); fvDraw();
}
function fvEndChain(){fv.chain=null;fv.mouse=null;fv.selN=null;fvCleanNodes();fvTouch();fvRenderPanel();fvDraw()}

/* ---------- Unterlage und Maßstab ---------- */
function fvLoadBgImage(){
  fv.img=null; var b=fv.f&&fv.f.bg; if(fv.imgUrl){URL.revokeObjectURL(fv.imgUrl);fv.imgUrl=null}
  if(!b) return Promise.resolve();
  fv.imgUrl=URL.createObjectURL(b.blob);
  return new Promise(function(res){var im=new Image(); im.onload=function(){fv.img=im;res()}; im.onerror=function(){res()}; im.src=fv.imgUrl});
}
function fvSetBg(canvas,paperMmPerPx,name){
  return canvasBlob(canvas,0.85).then(function(blob){
    var f=fv.f; fvPush();
    // vorläufig: Bild 10 m breit anzeigen, Maßstab ist damit noch NICHT gesetzt
    f.bg={blob:blob,w:canvas.width,h:canvas.height,s:10000/canvas.width,ox:0,oy:0,cal:false,lock:false,paper:paperMmPerPx||null,scaleN:50,name:name||""};
    return fvLoadBgImage().then(function(){fvTouch();fv.panel="bg";fvRenderPanel();fvFit();fvMsg("Unterlage geladen. Jetzt den Maßstab setzen.","ok")});
  });
}
function fvImportBg(file){
  if(!file) return Promise.resolve();
  if(fv.f.bg&&fv.f.bg.lock){fvMsg("Die Unterlage ist gesperrt. Erst entsperren.","bad");return Promise.resolve()}
  var isPdf=/pdf/i.test(file.type||"")||/\.pdf$/i.test(file.name||"");
  fvMsg("Lese „"+file.name+"“ …");
  if(!isPdf) return blobToImage(file).then(function(img){return fvSetBg(scaledCanvas(img,PLAN_MAX),null,file.name)}).catch(function(e){fvMsg("Die Unterlage konnte nicht gelesen werden: "+(e&&e.message||e),"bad")});
  return plPdfLoad().then(function(L){return file.arrayBuffer().then(function(ab){return L.getDocument({data:ab,isEvalSupported:false,standardFontDataUrl:"pdfjs/standard_fonts/",useSystemFonts:false}).promise})}).then(function(doc){
    return doc.getPage(1).then(function(pg){
      var v1=pg.getViewport({scale:1});
      return plRenderPage(doc,1).then(function(c){ var ptPerPx=v1.width/c.width; return fvSetBg(c,ptPerPx*25.4/72,file.name) });
    });
  }).catch(function(e){fvMsg("Das PDF konnte nicht gelesen werden: "+(e&&e.message||e),"bad")});
}
function fvApplyScaleAbout(p1,factor,how){
  var b=fv.f.bg; fvPush();
  b.ox=p1.x+(b.ox-p1.x)*factor; b.oy=p1.y+(b.oy-p1.y)*factor; b.s*=factor; b.cal=true; b.how=how||""; fvTouch();
}
function fvCalPoint(p,sx,sy){
  var c=fv.cal; if(!c) return; var n=fvNodeAt(sx,sy); if(n) p={x:n.x,y:n.y};
  if(!c.p1) c.p1=p; else if(!c.p2) c.p2=p; else {c.p1=p;c.p2=null;c.setNow=false}
  fvRenderPanel(); fvDraw();
  if($("fvCalVal")) $("fvCalVal").focus();
}
function fvCalOk(){
  var c=fv.cal,b=fv.f.bg; if(!c||!c.p1||!c.p2||!b) return;
  if(b.lock){fvMsg("Die Unterlage ist gesperrt. Erst entsperren.","bad");return}
  var L=num($("fvCalVal").value),d=Math.hypot(c.p2.x-c.p1.x,c.p2.y-c.p1.y);
  if(L===null||L<FV_MIN||L>FV_MAX||d<1){fvMsg("Bitte die echte Länge der Strecke in mm eingeben.","bad");return}
  fvApplyScaleAbout(c.p1,L/d,"aus Strecke "+fvFmt(L)+" mm");
  var p1=c.p1,p2=c.p2; fv.cal={kind:"meas",p1:null,p2:null}; fv.mode="cal"; fvRenderPanel(); fvDraw();
  fvMsg("Maßstab gesetzt. Prüfe mit „Messen“ eine zweite bekannte Strecke.","ok");
}

/* ---------- Eingabe: Zeigen, Ziehen, Zoomen ---------- */
function fvPos(e){var r=$("fvCan").getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}}
function fvDown(e){
  if(!fv.f) return; var c=$("fvCan"); try{c.setPointerCapture(e.pointerId)}catch(x){}
  var p=fvPos(e); fv.ptr[e.pointerId]={x:p.x,y:p.y,t:Date.now(),mx:0};
  var ids=Object.keys(fv.ptr);
  if(ids.length>=2){ fv.drag=null; fv.pan=null; fv.hadPinch=true; var a=fv.ptr[ids[0]],b=fv.ptr[ids[1]]; fv.pinch={d:Math.hypot(a.x-b.x,a.y-b.y)||1,cx:(a.x+b.x)/2,cy:(a.y+b.y)/2}; return }
  var w=fvWorld(p.x,p.y);
  if(e.button===1||e.button===2){ fv.pan={x:p.x,y:p.y,tx:fv.tx,ty:fv.ty}; return }
  if(fv.mode==="sel"){
    var n=fvNodeAt(p.x,p.y);
    if(n){ fv.drag={id:n.id,moved:false,x:p.x,y:p.y}; fvSelect(null,n.id); return }
    var ho=fvObjAt(p.x,p.y);
    if(ho){
      fvSelect(null,null,ho.id);
      if(ho.lock){ fvMsg("Dieses Objekt ist gesperrt und lässt sich nicht verschieben."); return }
      var gg=FV_OT[ho.type].wall?fvObjGeo(ho):null;
      fv.drag={obj:ho.id,moved:false,x:p.x,y:p.y,grab:gg?((w.x-gg.a.x)*gg.ux+(w.y-gg.a.y)*gg.uy)-ho.pos:{dx:w.x-ho.x,dy:w.y-ho.y}}; return;
    }
    var hw=fvWallAt(p.x,p.y); if(hw){ fvSelect(hw.w.id,null); return }
    fv.pan={x:p.x,y:p.y,tx:fv.tx,ty:fv.ty,empty:true};
  }else if(fv.mode==="draw"||fv.mode==="cal"){
    fv.mouse=w; fvDraw();
  }
}
function fvPlaceObj(p,sx,sy){
  var t=FV_OT[fv.objType],f=fv.f,o;
  if(t.wall){
    var hit=fvWallAt(sx,sy,26,true); if(!hit){fvMsg("Tippe auf eine Wand, an der das Objekt sitzen soll.","bad");return}
    var L=fvLen(hit.w),bw=Math.min(t.w,L),pos=Math.max(0,Math.min(L-bw,hit.t*L-bw/2));
    fvPush(); o={id:f.oid++,type:fv.objType,wall:hit.w.id,pos:pos,w:bw,h:t.h,sill:t.sill||0,d:t.d||0,lock:false};
  }else{
    fvPush(); o={id:f.oid++,type:fv.objType,x:p.x,y:p.y,w:t.w,d:t.d,h:t.h,rot:0,lock:false};
  }
  f.objs.push(o); fvTouch(); fvMode("sel"); fvSelect(null,null,o.id);
}
function fvObjApply(){
  var o=fvO(fv.selO); if(!o) return; if(o.lock){fvMsg("Gesperrt. Zum Ändern erst entsperren.","bad");return}
  var t=FV_OT[o.type],v={};
  function get(id,lo,hi,key){var e=$(id); if(!e) return; var n=num(e.value); if(n===null||n<lo||n>hi) throw id; v[key]=n}
  try{ get("fvOw",10,20000,"w"); get("fvOh",10,20000,"h"); get("fvOs",0,20000,"sill"); get("fvOd",10,20000,"d"); get("fvOp",0,1000000,"pos"); get("fvOr",-360,360,"rot") }
  catch(e){fvMsg("Bitte gültige Werte eingeben (Maße 10 bis 20000 mm).","bad");return}
  if(t.wall){ var g=fvObjGeo(o),pos=v.pos!=null?v.pos:o.pos,w=v.w!=null?v.w:o.w; if(pos+w>g.L+0.5){fvMsg("Das passt nicht auf die Wand (Wandlänge "+fvFmt(g.L)+" mm, Abstand + Breite = "+fvFmt(pos+w)+" mm).","bad");return} }
  fvPush(); Object.keys(v).forEach(function(k){o[k]=v[k]}); if(t.round) o.d=o.w; fvTouch(); fvRenderPanel(); fvDraw(); fvMsg("Übernommen.","ok");
}
function fvRoomOk(){
  var r=fvRooms().filter(function(x){return x.key===fv.selR})[0]; if(!r) return;
  var a=$("fvRh1").value.trim(),b=$("fvRh2").value.trim(),h1=a?num(a):0,h2=b?num(b):0;
  if(h1===null||h2===null||h1<0||h2<0||h1>20000||h2>20000){fvMsg("Bitte Höhen von 0 bis 20000 mm eingeben.","bad");return}
  if(h2&&!h1){fvMsg("Bitte zuerst die Höhe OKFF bis UK abgehängte Decke eintragen.","bad");return}
  fvPush(); fv.f.rooms[r.key]={name:$("fvRn").value.trim().slice(0,40),h1:h1,h2:h2}; fvTouch(); fvRenderPanel(); fvDraw(); fvMsg("Übernommen.","ok");
}
function fvMoveEv(e){
  var c=fv.ptr[e.pointerId], p=fvPos(e);
  if(!c){ if(fv.mode==="draw"){ fv.mouse=fvWorld(p.x,p.y); fvDraw() } return }
  c.mx=Math.max(c.mx,Math.hypot(p.x-c.x,p.y-c.y)); var ids=Object.keys(fv.ptr);
  if(ids.length>=2&&fv.pinch){
    fv.ptr[e.pointerId].x=p.x; fv.ptr[e.pointerId].y=p.y;
    var a=fv.ptr[ids[0]],b=fv.ptr[ids[1]],d=Math.hypot(a.x-b.x,a.y-b.y)||1,cx=(a.x+b.x)/2,cy=(a.y+b.y)/2;
    fv.tx+=cx-fv.pinch.cx; fv.ty+=cy-fv.pinch.cy; fvZoomAt(d/fv.pinch.d,cx,cy); fv.pinch={d:d,cx:cx,cy:cy}; return;
  }
  c.x0=c.x0==null?c.x:c.x0;
  if(fv.drag){
    var wp=fvWorld(p.x,p.y); if(!fv.drag.moved){ if(Math.hypot(p.x-fv.drag.x,p.y-fv.drag.y)<5) return; fv.drag.moved=true; fv.drag.snap=fvSnapshot() }
    if(fv.drag.obj!=null){
      var ob=fvO(fv.drag.obj),gk=FV_OT[ob.type].wall?fvObjGeo(ob):null;
      if(gk){ ob.pos=Math.max(0,Math.min(gk.L-ob.w,((wp.x-gk.a.x)*gk.ux+(wp.y-gk.a.y)*gk.uy)-fv.drag.grab)) } else { ob.x=wp.x-fv.drag.grab.dx; ob.y=wp.y-fv.drag.grab.dy }
      fvDraw(); return;
    }
    var n=fvN(fv.drag.id),ox=n.x,oy=n.y;
    if(!fvMove(n.id,wp.x,wp.y)){ fv.drag.blocked=true; fvMsg("Gesperrtes Maß: der Punkt lässt sich so nicht verschieben.","bad") } else { fv.drag.blocked=false; fvMsg("") }
    fvDraw(); return;
  }
  if(fv.pan){ fv.tx=fv.pan.tx+p.x-fv.pan.x; fv.ty=fv.pan.ty+p.y-fv.pan.y; fvDraw(); return }
  if(fv.mode==="draw"||fv.mode==="cal"){ fv.mouse=fvWorld(p.x,p.y); fvDraw() }
}
function fvUp(e){
  var c=fv.ptr[e.pointerId]; if(!c) return; var p=fvPos(e); delete fv.ptr[e.pointerId];
  var left=Object.keys(fv.ptr).length; if(left<2) fv.pinch=null;
  if(fv.hadPinch){ if(!left) fv.hadPinch=false; return }
  if(fv.drag){
    var d=fv.drag; fv.drag=null;
    if(d.moved){ fv.undo.push(d.snap); if(fv.undo.length>60) fv.undo.shift(); fvTouch(); fvRenderPanel() }
    fvDraw(); return;
  }
  if(fv.pan){ var empty=fv.pan.empty; fv.pan=null; if(empty&&c.mx<5&&fv.mode==="sel"){ var rm=fvRoomAt(fvWorld(p.x,p.y)); fvSelect(null,null,null,rm?rm.key:null) } return }
  if(c.mx>=0&&Object.keys(fv.ptr).length===0&&!fv.pinch){
    var w=fvWorld(p.x,p.y);
    if(fv.mode==="draw") fvPlacePoint(w,p.x,p.y);
    else if(fv.mode==="cal") fvCalPoint(w,p.x,p.y);
    else if(fv.mode==="obj") fvPlaceObj(w,p.x,p.y);
  }
}

/* ---------- Export mit Legende ---------- */
function fvRenderExport(){
  var f=fv.f,minx=1e9,miny=1e9,maxx=-1e9,maxy=-1e9;
  f.nodes.forEach(function(n){minx=Math.min(minx,n.x);maxx=Math.max(maxx,n.x);miny=Math.min(miny,n.y);maxy=Math.max(maxy,n.y)});
  var r=fvBgRect(); if(r&&f.bg.cal){minx=Math.min(minx,r.x);maxx=Math.max(maxx,r.x+r.w);miny=Math.min(miny,r.y);maxy=Math.max(maxy,r.y+r.h)}
  if(minx>maxx) return null;
  var bw=Math.max(maxx-minx,500),bh=Math.max(maxy-miny,500),pw=1800,s=pw/bw; if(bh*s>1800) s=1800/bh;
  var m=70,W=Math.round(bw*s+2*m),H0=Math.round(bh*s+2*m),fs=Math.max(14,Math.round(W/70));
  var items=fvLegendItems(),tmp=document.createElement("canvas").getContext("2d"),legH=fs*1.7*(items.length+1)+fs*1.4+fs*3.6;
  var cv=document.createElement("canvas"); cv.width=W; cv.height=Math.round(H0+legH+fs*8); var x=cv.getContext("2d");
  x.fillStyle="#fff"; x.fillRect(0,0,cv.width,cv.height);
  x.save(); x.beginPath(); x.rect(0,0,W,H0); x.clip();
  var saved=fv.f.bg&&!fv.f.bg.cal; // nicht gesetzter Maßstab: Unterlage nicht in den Plan nehmen
  fvPaintPlan(x,{s:s,tx:m-minx*s,ty:m-miny*s},W,H0,{grid:false,nodes:true,fs:fs,lw:Math.max(3,Math.round(fs/4)),bgAlpha:saved?0:0.55});
  x.restore();
  x.strokeStyle="#9db4d6"; x.lineWidth=2; x.strokeRect(1,1,W-2,H0-2);
  // Titelzeile
  var d=new Date(),ds=pad(d.getDate())+"."+pad(d.getMonth()+1)+"."+d.getFullYear();
  x.fillStyle="#14202b"; x.textAlign="left"; x.textBaseline="middle"; x.font="700 "+(fs*1.3)+"px system-ui,Arial,sans-serif";
  x.fillText("Grundriss: "+f.name,m*0.4,H0+fs*1.6);
  x.font="500 "+fs+"px system-ui,Arial,sans-serif"; x.fillText("Projekt: "+(S.project||"")+"  ·  Stand: "+ds+"  ·  Maße in mm  ·  BauLog "+VERSION,m*0.4,H0+fs*3.2);
  // Legende und Maßstabsbalken
  var ly=H0+fs*4.6,box=fvLegendBox(x,m*0.4,ly,items,fs,false,0);
  var bx=m*0.4+fs,by=ly+box.h+fs*2.4;
  x.strokeStyle="#14202b"; x.lineWidth=3; x.beginPath(); x.moveTo(bx,by); x.lineTo(bx+1000*s,by); x.moveTo(bx,by-fs*0.5); x.lineTo(bx,by+fs*0.5); x.moveTo(bx+1000*s,by-fs*0.5); x.lineTo(bx+1000*s,by+fs*0.5); x.stroke();
  x.fillStyle="#14202b"; x.font="600 "+fs+"px system-ui,Arial,sans-serif"; x.textAlign="left"; x.fillText("1 m",bx,by+fs*1.3);
  if(f.bg&&!f.bg.cal){x.fillStyle="#b00020"; x.fillText("Achtung: Maßstab der Unterlage nicht gesetzt, Unterlage nicht abgebildet.",bx,by+fs*2.8)}
  return cv;
}
function fvExportTeam(){
  var cv=fvRenderExport(); if(!cv){fvMsg("Es ist noch nichts gezeichnet.","bad");return}
  fvMsg("Speichere …");
  plAdd(fv.f.name+" (Grundriss)",cv).then(function(){fvMsg("Als Plan im Projekt gespeichert und wird in den Team-Ordner „Plaene“ hochgeladen. Pins und Fotos setzt du dort in „Pläne“.","ok")},function(e){fvMsg("Speichern fehlgeschlagen: "+(e&&e.message||e),"bad")});
}
function fvExportPng(){
  var cv=fvRenderExport(); if(!cv){fvMsg("Es ist noch nichts gezeichnet.","bad");return}
  cv.toBlob(function(b){var u=URL.createObjectURL(b),a=document.createElement("a");a.href=u;a.download=safeName("Grundriss_"+fv.f.name)+".png";document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(u)},4000);fvMsg("Bild geladen.","ok")},"image/png");
}

/* ---------- Liste und Öffnen ---------- */
function fvList(){
  if($("floors").hidden) return;
  $("flTitle").textContent="Grundrisse · "+S.project;
  var l=fv.list.filter(function(f){return f.project===S.project}).sort(function(a,b){return b.time-a.time});
  $("flList").innerHTML=l.length?l.map(function(f){
    var ar=0; var keep=fv.f; fv.f=f; try{fvRooms().forEach(function(r){ar+=r.area})}catch(e){} fv.f=keep;
    return '<button type="button" class="nitem" data-id="'+f.id+'"><span style="flex:1;min-width:0"><div class="t">'+esc(f.name)+'</div><div class="s">'+f.walls.length+' Wände · '+f.walls.filter(function(w){return w.lock}).length+' gesperrt'+(ar?' · '+fvNum(ar,1)+' m²':'')+' · '+new Date(f.time).toLocaleDateString("de-DE")+'</div></span></button>';
  }).join(""):'<div class="empty">Noch kein Grundriss in diesem Projekt. Tippe auf „+ Grundriss“.</div>';
}
function fvOpenList(){
  if(!S.project){toast("Bitte zuerst ein Projekt wählen.");return}
  $("floors").hidden=false;
  openDB().then(function(){return dbAllS("floors")}).then(function(l){fv.list=l;fvList()}).catch(function(){fv.list=[];fvList();toast("Grundrisse konnten nicht gelesen werden.")});
}
function fvNewFloor(){
  var n=fv.list.filter(function(f){return f.project===S.project}).length+1;
  var f={id:plNewId(),project:S.project,name:"Grundriss "+n,time:Date.now(),ver:1,nodes:[],walls:[],nid:1,wid:1,bg:null,objs:[],oid:1,rooms:{}};
  fv.list.push(f); return dbWriteS("floors",function(st){st.put(f)}).then(function(){fvView(f)});
}
function fvView(f){
  f.objs=f.objs||[]; f.oid=f.oid||1; f.rooms=f.rooms||{}; fv.f=f; fv.mode="sel"; fv.sel=null; fv.selN=null; fv.selO=null; fv.selR=null; fv.chain=null; fv.cal=null; fv.panel=""; fv.undo=[]; fv.ptr={}; fv.drag=null; fv.pan=null; fv.pinch=null; fv.mouse=null;
  $("fvName").value=f.name; $("floors").hidden=true; $("floorView").hidden=false;
  fvLoadBgImage().then(function(){ fvRenderPanel(); fvFit() });
}
function fvBack(){
  return fvSaveNow().then(function(){ $("floorView").hidden=true; if(fv.imgUrl){URL.revokeObjectURL(fv.imgUrl);fv.imgUrl=null} fv.img=null; fv.f=null; $("floors").hidden=false; return dbAllS("floors") }).then(function(l){fv.list=l;fvList()}).catch(function(){});
}
function fvDeleteFloor(){
  var f=fv.f; if(!f) return;
  if(Date.now()-fv.delArm>4000){ fv.delArm=Date.now(); $("fvDelB").textContent="Wirklich löschen?"; setTimeout(function(){$("fvDelB").textContent="Löschen"},4200); return }
  fv.delArm=0; $("fvDelB").textContent="Löschen"; clearTimeout(fv.saveT);
  dbWriteS("floors",function(st){st.delete(f.id)}).then(function(){fv.list=fv.list.filter(function(x){return x.id!==f.id}); fv.f=null; $("floorView").hidden=true; $("floors").hidden=false; fvList()});
}

/* ---------- Ereignisse ---------- */
$("floorBtn").addEventListener("click",fvOpenList);
$("flClose").addEventListener("click",function(){$("floors").hidden=true});
$("flNew").addEventListener("click",fvNewFloor);
$("flList").addEventListener("click",function(e){var b=e.target.closest(".nitem"); if(!b) return; var f=fv.list.filter(function(x){return x.id===b.getAttribute("data-id")})[0]; if(f) fvView(f)});
$("fvBack").addEventListener("click",fvBack);
$("fvName").addEventListener("input",function(){ if(!fv.f) return; fv.f.name=$("fvName").value.slice(0,60)||"Grundriss"; fvTouch() });
$("fvSel").addEventListener("click",function(){fvMode("sel")});
$("fvDrawB").addEventListener("click",function(){fvMode("draw")});
$("fvCalB").addEventListener("click",function(){ if(!fv.f.bg){toast("Zuerst eine Unterlage (Bild oder PDF) laden.");fv.panel="bg";fvRenderPanel();return} fvMode("cal") });
$("fvMeasB").addEventListener("click",function(){ if(!fv.f.bg){toast("Zuerst eine Unterlage (Bild oder PDF) laden.");fv.panel="bg";fvRenderPanel();return} fvMode("cal"); fv.cal={kind:"meas"}; fvRenderPanel() });
$("fvObjB").addEventListener("click",function(){fvMode("obj")});
$("fvBgB").addEventListener("click",function(){fv.panel="bg";fvRenderPanel()});
$("fvBgFile").addEventListener("change",function(e){var f=e.target.files&&e.target.files[0]; e.target.value=""; fvImportBg(f)});
$("fvCheckB").addEventListener("click",function(){fv.panel="check";fvRenderPanel()});
$("fvExp").addEventListener("click",function(){fv.panel="export";fvRenderPanel()});
$("fvLeg").addEventListener("click",function(){fv.legend=!fv.legend;fvRenderPanel();fvDraw()});
$("fvUndoB").addEventListener("click",fvUndo);
$("fvDelB").addEventListener("click",fvDeleteFloor);
$("fvPlus").addEventListener("click",function(){var z=fvStage();fvZoomAt(1.4,z.w/2,z.h/2)});
$("fvMinus").addEventListener("click",function(){var z=fvStage();fvZoomAt(1/1.4,z.w/2,z.h/2)});
$("fvFitB").addEventListener("click",fvFit);
var fvc=$("fvCan");
fvc.addEventListener("pointerdown",fvDown); fvc.addEventListener("pointermove",fvMoveEv); fvc.addEventListener("pointerup",fvUp); fvc.addEventListener("pointercancel",fvUp);
fvc.addEventListener("contextmenu",function(e){e.preventDefault()});
fvc.addEventListener("wheel",function(e){e.preventDefault();var p=fvPos(e);fvZoomAt(e.deltaY<0?1.15:1/1.15,p.x,p.y)},{passive:false});
window.addEventListener("resize",function(){if(!$("floorView").hidden)fvDraw()});
$("fvPanel").addEventListener("click",function(e){
  var b=e.target.closest("button[data-a]"); if(!b||b.disabled) return; var a=b.getAttribute("data-a");
  if(a==="wLen") fvSetLen(); else if(a==="wLock") fvToggleLock(); else if(a==="wDel") fvDelWall(); else if(a==="nDel") fvDelNode();
  else if(a==="endChain") fvEndChain(); else if(a==="lenPlace") fvPlaceLen();
  else if(a==="panelOff"){fv.panel="";fvRenderPanel()}
  else if(a==="bgLock"){fvPush();fv.f.bg.lock=!fv.f.bg.lock;fvTouch();fvRenderPanel();fvDraw()}
  else if(a==="bgDel"){fvPush();fv.f.bg=null;fv.img=null;fvTouch();fv.panel="";fvRenderPanel();fvDraw()}
  else if(a==="bgPaper"){
    var n=num($("fvPaperScale").value),bg=fv.f.bg; if(n===null||n<1||n>5000){fvMsg("Bitte einen Maßstab wie 50 für 1:50 eingeben.","bad");return}
    fvPush(); bg.s=bg.paper*n; bg.scaleN=n; bg.cal=true; bg.how="Planmaßstab 1:"+n; fvTouch(); fvRenderPanel(); fvFit(); fvMsg("Maßstab 1:"+n+" gesetzt. Prüfe mit „Messen“.","ok");
  }
  else if(a==="otype"){fv.objType=b.getAttribute("data-t");fvRenderPanel()}
  else if(a==="oApply") fvObjApply(); else if(a==="roomOk") fvRoomOk();
  else if(a==="oLock"){var ob=fvO(fv.selO); if(ob){fvPush();ob.lock=!ob.lock;fvTouch();fvRenderPanel();fvDraw()}}
  else if(a==="oDel"){var ob2=fvO(fv.selO); if(ob2&&!ob2.lock){fvPush();fv.f.objs=fv.f.objs.filter(function(q){return q.id!==ob2.id});fv.selO=null;fvTouch();fvRenderPanel();fvDraw()}}
  else if(a==="slH"){var sw=fvW(fv.sel),hv=num($("fvSlH").value); if(sw&&hv!==null&&hv>=100&&hv<=20000){fvPush();sw.h=hv;fvTouch();fvRenderPanel();fvDraw();fvMsg("Höhe übernommen.","ok")}else fvMsg("Bitte eine Höhe von 100 bis 20000 mm eingeben.","bad")}
  else if(a==="slSide"){var sw2=fvW(fv.sel); if(sw2){fvPush();sw2.side=-(sw2.side||1);fvTouch();fvDraw()}}
  else if(a==="calOk") fvCalOk();
  else if(a==="calOff") fvMode("sel");
  else if(a==="calAgain"){fv.cal={kind:"meas"};fvRenderPanel();fvDraw()}
  else if(a==="calFix"){fv.cal.setNow=true;fv.cal.kind="set";fvRenderPanel()}
  else if(a==="expTeam") fvExportTeam(); else if(a==="expPng") fvExportPng();
});
$("fvPanel").addEventListener("change",function(e){
  if(e.target.id==="fvSnap") fv.snap=e.target.checked;
  if(e.target.id==="fvKind"){fv.drawKind=e.target.value;fvRenderPanel()}
  if(e.target.id==="fvEnd") fv.moveEnd=e.target.value;
});
$("fvPanel").addEventListener("input",function(e){
  if(e.target.id==="fvRh1"||e.target.id==="fvRh2"){var a=num($("fvRh1").value)||0,b=num($("fvRh2").value)||0,t=$("fvRtot"); if(t) t.textContent="Raumhöhe gesamt (OKFF bis Rohdecke): "+(a+b?fvFmt(a+b)+" mm":"–")}
});
$("fvPanel").addEventListener("keydown",function(e){
  if(e.key!=="Enter") return; var id=e.target.id;
  if(/^fvO[wdhspr]$/.test(id)){fvObjApply();return}
  if(/^fvR(h1|h2|n)$/.test(id)){fvRoomOk();return}
  if(id==="fvSlH"){var bb=$("fvPanel").querySelector('[data-a="slH"]'); if(bb) bb.click(); return}
  if(id==="fvWLen") fvSetLen(); else if(id==="fvLenIn") fvPlaceLen(); else if(id==="fvCalVal") fvCalOk(); else if(id==="fvPaperScale") {var b=$("fvPanel").querySelector('[data-a="bgPaper"]'); if(b) b.click()}
});
