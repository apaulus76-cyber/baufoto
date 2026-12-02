/* BauLog: Zeichnen 2 – Bogenwände und Ecken ausrunden, Textfelder, Hilfslinien, Maßketten, Referenzpunkte an Geräten */
(function(){
  "use strict";
  var zx={mode:null,sel:null,tmp:null,pd:{},n:0,multi:false,pts:[]}; window.zx=zx;
  function g(id){return document.getElementById(id)}
  function F(){return fv.f}
  function nid(){var f=F(); f.zid=f.zid||1; return f.zid++}
  function rn(v,k){return Math.round(v/k)*k}
  function dot(a,b){return a.x*b.x+a.y*b.y}
  var MC=document.createElement("canvas").getContext("2d");

  /* =====================  BOGENWÄNDE  ===================== */
  function arcGeo(w){
    var a=fvN(w.a),b=fvN(w.b); if(!a||!b||!w.arc) return null;
    var dx=b.x-a.x,dy=b.y-a.y,c=Math.hypot(dx,dy); if(c<1) return null;
    var sg=w.arc>0?1:-1,h=Math.min(Math.abs(w.arc),c/2); if(h<1) return null;
    var ux=dx/c,uy=dy/c,nx=-uy*sg,ny=ux*sg,R=(c*c/4+h*h)/(2*h),mx=(a.x+b.x)/2,my=(a.y+b.y)/2,ap={x:mx+nx*h,y:my+ny*h},C={x:ap.x-nx*R,y:ap.y-ny*R},th=2*Math.atan2(c/2,R-h);
    var a0=Math.atan2(a.y-C.y,a.x-C.x),a1=Math.atan2(b.y-C.y,b.x-C.x),am=Math.atan2(ap.y-C.y,ap.x-C.x),d1=((am-a0+3*Math.PI)%(2*Math.PI))-Math.PI;
    return {a:a,b:b,c:c,h:h,R:R,C:C,ap:ap,th:th,len:R*th,nx:nx,ny:ny,a0:a0,a1:a1,dir:d1>=0?1:-1,sg:sg};
  }
  window.zxArcPts=function(w,n){ var q=arcGeo(w),a=fvN(w.a),b=fvN(w.b),r=[]; if(!q) return [a,b]; for(var i=0;i<=n;i++){var an=q.a0+q.dir*q.th*i/n; r.push({x:q.C.x+q.R*Math.cos(an),y:q.C.y+q.R*Math.sin(an)})} return r };
  window.zxArcDist=function(w,sx,sy){
    var q=arcGeo(w); if(!q) return null; var Cs=fvScr(q.C),Rs=q.R*fv.s,an=Math.atan2(sy-Cs.y,sx-Cs.x),rel=((((an-q.a0)*q.dir)%(2*Math.PI))+2*Math.PI)%(2*Math.PI),d;
    if(rel<=q.th) d=Math.abs(Math.hypot(sx-Cs.x,sy-Cs.y)-Rs); else { var A=fvScr(q.a),B=fvScr(q.b); d=Math.min(Math.hypot(sx-A.x,sy-A.y),Math.hypot(sx-B.x,sy-B.y)) }
    return {d:d,t:0.5};
  };
  function roomArcs(order){
    var A=0,i,p,q,res=[],n=order.length;
    for(i=0;i<n;i++){p=fvN(order[i]);q=fvN(order[(i+1)%n]);A+=p.x*q.y-q.x*p.y}
    for(i=0;i<n;i++){
      var w=fvWallBetween(order[i],order[(i+1)%n]); if(!w||!w.arc||w.kind) continue; var gm=arcGeo(w); if(!gm) continue;
      p=fvN(order[i]);q=fvN(order[(i+1)%n]); var ex=q.x-p.x,ey=q.y-p.y,ix=A>0?-ey:ey,iy=A>0?ex:-ex;
      res.push({w:w,g:gm,out:(gm.nx*ix+gm.ny*iy)<0});
    }
    return res;
  }
  window.zxArcArea=function(order){ var s=0; roomArcs(order).forEach(function(r){ var seg=r.g.R*r.g.R/2*(r.g.th-Math.sin(r.g.th)); s+=r.out?seg:-seg }); return s };
  window.zxRoomFill=function(x,r,P){
    roomArcs(r.nodes).forEach(function(q){ if(!q.out) return; var Cs=P(q.g.C),Rs=q.g.R*fv.s;
      x.beginPath(); x.arc(Cs.x,Cs.y,Rs,q.g.a0,q.g.a1,q.g.dir<0); x.closePath(); x.fillStyle="rgba(43,123,240,.07)"; x.fill() });
  };
  window.zxArc=function(x,w,P,s,o,rms,cad){
    var q=arcGeo(w),f=F(),lw=Math.max(1.6,(o.lw||3)*0.55),fs=o.fs||13;
    if(!q){ var a=P(fvN(w.a)),c=P(fvN(w.b)); x.strokeStyle="#0d1620"; x.lineWidth=lw; x.beginPath(); x.moveTo(a.x,a.y); x.lineTo(c.x,c.y); x.stroke(); return }
    var Cs=P(q.C),acw=q.dir<0,t=w.t||0,labPos=P(q.ap),off=0;
    x.save(); x.lineJoin="miter"; x.lineCap="butt";
    if(t){
      var ins=fvWallInner(w,rms)||1,rf=w.ref||"i"; off=rf==="i"?-ins*t/2:rf==="o"?ins*t/2:0;
      var rc=q.R+q.sg*off,ro=Math.max(1,(rc+t/2)*s),ri=Math.max(0.5,(rc-t/2)*s);
      var path=function(){ x.beginPath(); x.arc(Cs.x,Cs.y,ro,q.a0,q.a1,acw); x.lineTo(Cs.x+ri*Math.cos(q.a1),Cs.y+ri*Math.sin(q.a1)); x.arc(Cs.x,Cs.y,ri,q.a1,q.a0,!acw); x.closePath() };
      if(o.sel===w.id){ path(); x.strokeStyle="#ffb020"; x.lineWidth=lw*2+4; x.stroke() }
      var m=FV_MAT[w.mat];
      if(cad){ path(); x.strokeStyle="#0d1620"; x.lineWidth=lw*2; x.stroke(); path(); x.fillStyle=fvMix(m?m.c:"#c9d0da",m?0.55:0.45); x.fill(); var pat=fvHatch(x); if(pat){ x.fillStyle=pat; x.fill() } }
      else { path(); x.globalAlpha=0.8; x.fillStyle=m?m.c:"#d4dae3"; x.fill(); x.globalAlpha=1; x.strokeStyle="#44546a"; x.lineWidth=1; x.stroke() }
      labPos=P({x:q.C.x+(q.ap.x-q.C.x)/q.R*(rc),y:q.C.y+(q.ap.y-q.C.y)/q.R*(rc)});
    } else {
      if(o.sel===w.id){ x.beginPath(); x.arc(Cs.x,Cs.y,q.R*s,q.a0,q.a1,acw); x.strokeStyle="#ffb020"; x.lineWidth=(o.lw||3)+6; x.stroke() }
      x.beginPath(); x.arc(Cs.x,Cs.y,q.R*s,q.a0,q.a1,acw); x.strokeStyle=w.lock?"#0b7a43":(cad?"#0d1620":"#1a4f9e"); x.lineWidth=cad?Math.max(1.6,(o.lw||3)*0.7):(o.lw||3); x.stroke();
    }
    x.restore();
    if(!(w.hd||!fvDC(f).wl)||o.sel===w.id){
      var tx=fvFmt(q.len)+" · R "+fvFmt(q.R); x.save(); x.font="600 "+fs+"px system-ui,Arial,sans-serif"; x.textAlign="center"; x.textBaseline="middle";
      var bw=x.measureText(tx).width+fs*0.9,bh=fs*1.5; x.translate(labPos.x,labPos.y); x.fillStyle="rgba(255,255,255,.94)"; x.strokeStyle="#9db4d6"; x.lineWidth=1;
      x.beginPath(); if(x.roundRect) x.roundRect(-bw/2,-bh/2,bw,bh,bh/3); else x.rect(-bw/2,-bh/2,bw,bh); x.fill(); x.stroke(); x.fillStyle="#14202b"; x.fillText(tx,0,0); x.restore();
    }
  };
  function objsOnWall(w){ return (F().objs||[]).filter(function(o){return o.wall===w.id}) }
  function arcToStraightMsg(){ fvMsg("Auf Bogenwänden lassen sich keine Türen und Fenster setzen.","bad") }
  window.zxArcBlock=arcToStraightMsg;

  /* Ecke ausrunden: Wandecke (genau zwei gerade Wände) durch einen Bogen ersetzen */
  function roundCorner(nodeId,R){
    var f=F(),n=fvN(nodeId); if(!n) return "Punkt nicht gefunden.";
    var ws=f.walls.filter(function(w){return w.a===nodeId||w.b===nodeId});
    if(ws.length!==2||ws.some(function(w){return w.kind||w.arc})) return "Ausrunden geht nur an einer Ecke mit genau zwei geraden Wänden.";
    if(ws.some(function(w){return w.lock})) return "Eine der Wände ist gesperrt. Erst entsperren.";
    if(!(R>=50&&R<=20000)) return "Bitte einen Radius zwischen 50 und 20000 mm eintragen.";
    var o1=fvN(ws[0].a===nodeId?ws[0].b:ws[0].a),o2=fvN(ws[1].a===nodeId?ws[1].b:ws[1].a);
    var v1={x:o1.x-n.x,y:o1.y-n.y},v2={x:o2.x-n.x,y:o2.y-n.y},L1=Math.hypot(v1.x,v1.y),L2=Math.hypot(v2.x,v2.y); v1.x/=L1;v1.y/=L1;v2.x/=L2;v2.y/=L2;
    var cosT=Math.max(-1,Math.min(1,dot(v1,v2))),th=Math.acos(cosT); if(th<0.05||th>Math.PI-0.05) return "Die Wände liegen fast in einer Linie, hier gibt es nichts auszurunden.";
    var d=R/Math.tan(th/2); if(d>L1-100||d>L2-100) return "Der Radius ist zu groß: die Rundung braucht "+fvFmt(d)+" mm Wandlänge je Seite, die Wände sind kürzer (Wand 1: "+fvFmt(L1)+" mm, Wand 2: "+fvFmt(L2)+" mm).";
    var t1={x:n.x+v1.x*d,y:n.y+v1.y*d},t2={x:n.x+v2.x*d,y:n.y+v2.y*d};
    /* Türen und Fenster dürfen nicht in der Rundung liegen */
    var bad=false; [[ws[0],d],[ws[1],d]].forEach(function(e){ var w=e[0],isA=w.a===nodeId,Lw=fvLen(w);
      objsOnWall(w).forEach(function(ob){ if(isA){ if(ob.pos<d) bad=true } else { if(ob.pos+ob.w>Lw-d) bad=true } }) });
    if(bad) return "An der Ecke liegt eine Tür oder ein Fenster im Bereich der Rundung. Bitte zuerst verschieben.";
    var oldRoom=fvRooms().filter(function(r){return r.nodes.indexOf(nodeId)>=0})[0],oldKey=oldRoom&&oldRoom.key,rd=oldKey!=null?(f.rooms||{})[oldKey]:null;
    fvPush();
    var n1=fvAddNode(t1),n2=fvAddNode(t2),dk=fv.drawKind; fv.drawKind="wall";
    [[ws[0],n1,d],[ws[1],n2,d]].forEach(function(e){ var w=e[0],nn=e[1],dd=e[2];
      if(w.a===nodeId){ w.a=nn.id; objsOnWall(w).forEach(function(ob){ob.pos-=dd}) } else w.b=nn.id });
    var aw=fvAddWall(n1.id,n2.id); fv.drawKind=dk;
    ["t","mat","ref"].forEach(function(k){ if(ws[0][k]!=null) aw[k]=ws[0][k] });
    var M={x:(t1.x+t2.x)/2,y:(t1.y+t2.y)/2},ux=(t2.x-t1.x),uy=(t2.y-t1.y),cl=Math.hypot(ux,uy),nwx=-uy/cl,nwy=ux/cl,sgn=((n.x-M.x)*nwx+(n.y-M.y)*nwy)>0?1:-1,phi=Math.PI-th;
    aw.arc=sgn*R*(1-Math.cos(phi/2));
    f.walls.forEach(function(w){ if(w.alock){ var a=fvN(w.a),b=fvN(w.b); w.ang=Math.atan2(b.y-a.y,b.x-a.x) } });
    if(fv.selN===nodeId) fv.selN=null; fvCleanNodes();
    if(rd){ var nr=fvRooms().filter(function(r){return r.nodes.indexOf(n1.id)>=0})[0]; if(nr&&nr.key!==oldKey){ f.rooms[nr.key]=rd; delete f.rooms[oldKey] } }
    fvTouch(); return "";
  }

  /* =====================  TEXTFELDER  ===================== */
  function defSize(){ var s=F().sheet; return s&&s.on?Math.round(2.5*s.N):150 }
  function tSize(q){ MC.font=(q.b?"700":"500")+" 100px system-ui,Arial,sans-serif"; var ls=String(q.t||"").split("\n"),w=0; ls.forEach(function(l){w=Math.max(w,MC.measureText(l).width)}); return {w:w/100*q.sz,h:ls.length*q.sz*1.25} }
  function paintText(x,q,P,s,o,sel){
    var p=P(q),px=Math.max(2,q.sz*s),ls=String(q.t||"").split("\n"),pad=q.sz*0.35*s;
    var tc=q.tc||"#14202b",bc=q.bc||tc,fc=q.fc||"#ffffff",ac=q.ac||tc;
    x.save(); x.translate(p.x,p.y); x.rotate((q.rot||0)*Math.PI/180);
    x.font=(q.b?"700 ":"500 ")+px+"px system-ui,Arial,sans-serif"; x.textAlign="left"; x.textBaseline="top";
    var w=0; ls.forEach(function(l){ w=Math.max(w,x.measureText(l).width) }); var h=ls.length*px*1.25;  /* gemessen mit der echten Schrift: Rahmen passt immer */
    var cr=Math.cos((q.rot||0)*Math.PI/180),sr=Math.sin((q.rot||0)*Math.PI/180);
    var tp=q.ar?P(q.ar):null, tipS=tp, cx=p.x+(w/2)*cr-(h/2)*sr, cy=p.y+(w/2)*sr+(h/2)*cr, st={x:cx,y:cy};
    if(tp){   /* Pfeil beginnt automatisch am Rand des Textfelds, in Richtung der Spitze */
      var ddx=tp.x-cx, ddy=tp.y-cy, lx=ddx*cr+ddy*sr, ly=-ddx*sr+ddy*cr, hw=w/2+pad, hh=h/2+pad*0.7, tt=Math.min(hw/(Math.abs(lx)||1e-9),hh/(Math.abs(ly)||1e-9));
      if(tt<1){ var ex=lx*tt, ey=ly*tt; st={x:cx+ex*cr-ey*sr,y:cy+ex*sr+ey*cr} } else tp=null;   /* Spitze liegt im Textfeld: kein Pfeil */
    }
    if(tp){ x.save(); x.setTransform(1,0,0,1,0,0);
      x.strokeStyle=ac; x.fillStyle=ac; x.lineWidth=Math.max(1,px*0.07); x.beginPath(); x.moveTo(st.x,st.y); x.lineTo(tp.x,tp.y); x.stroke();
      var an=Math.atan2(tp.y-st.y,tp.x-st.x),hl=Math.max(6,px*0.6); x.beginPath(); x.moveTo(tp.x,tp.y); x.lineTo(tp.x-hl*Math.cos(an-0.4),tp.y-hl*Math.sin(an-0.4)); x.lineTo(tp.x-hl*Math.cos(an+0.4),tp.y-hl*Math.sin(an+0.4)); x.closePath(); x.fill(); x.restore() }
    if(q.ar||q.box){ x.fillStyle=fc; x.fillRect(-pad,-pad,w+2*pad,h+2*pad-px*0.25+pad*0.4); if(q.box){ x.strokeStyle=bc; x.lineWidth=Math.max(1,px*0.06); x.strokeRect(-pad,-pad,w+2*pad,h+2*pad-px*0.25+pad*0.4) } }
    x.fillStyle=tc; ls.forEach(function(l,i){ x.fillText(l,0,i*px*1.25) });
    if(sel&&o.grid){ x.setLineDash([5,4]); x.strokeStyle="#ff8a00"; x.lineWidth=2; x.strokeRect(-pad-2,-pad-2,w+2*pad+4,h+2*pad+4-px*0.25+pad*0.4); x.setLineDash([]);
      x.setTransform(1,0,0,1,0,0); x.fillStyle="#ff8a00"; if(tipS){ x.beginPath(); x.arc(tipS.x,tipS.y,11,0,7); x.fill() } }
    x.restore();
  }
  function textAt(wx,wy){
    var best=null; (F().texts||[]).slice().reverse().some(function(q){ var r=-(q.rot||0)*Math.PI/180,dx=wx-q.x,dy=wy-q.y,lx=dx*Math.cos(r)-dy*Math.sin(r),ly=dx*Math.sin(r)+dy*Math.cos(r),sz=tSize(q),m=Math.max(q.sz*0.4,12/fv.s);
      if(lx>=-m&&lx<=sz.w+m&&ly>=-m&&ly<=sz.h+m){best=q;return true} return false }); return best;
  }

  /* =====================  HILFSLINIEN  ===================== */
  function guideScr(gd,W,H){
    if(gd.k==="h"){ var Y=fvScr({x:0,y:gd.pos}).y; return [{x:-50,y:Y},{x:W+50,y:Y}] }
    if(gd.k==="v"){ var X=fvScr({x:gd.pos,y:0}).x; return [{x:X,y:-50},{x:X,y:H+50}] }
    var a=fvScr(gd.a),b=fvScr(gd.b),dx=b.x-a.x,dy=b.y-a.y,L=Math.hypot(dx,dy)||1,k=(W+H)*2/L; return [{x:a.x-dx*k,y:a.y-dy*k},{x:a.x+dx*k,y:a.y+dy*k}];
  }
  function distSeg(px,py,a,b){ var dx=b.x-a.x,dy=b.y-a.y,l2=dx*dx+dy*dy||1e-9,t=Math.max(0,Math.min(1,((px-a.x)*dx+(py-a.y)*dy)/l2)); return Math.hypot(px-(a.x+t*dx),py-(a.y+t*dy)) }
  function guideAt(sx,sy){ var z=fvStage(),best=null,bd=9; (F().guides||[]).forEach(function(gd){ var s=guideScr(gd,z.w,z.h),d=distSeg(sx,sy,s[0],s[1]); if(d<bd){bd=d;best=gd} }); return best }

  /* =====================  MASSKETTEN  ===================== */
  function mkPts(m){ var r=[]; (m.pts||[]).forEach(function(p){ if(p.n!=null){ var n=fvN(p.n); if(n) r.push({x:n.x,y:n.y}) } else r.push({x:p.x,y:p.y}) }); return r }
  function mkGeo(m){
    var ps=mkPts(m); if(ps.length<2) return null; var u=m.u,n={x:-u.y,y:u.x};
    var arr=ps.map(function(p){return {p:p,s:dot(p,u),q:dot(p,n)}}).sort(function(a,b){return a.s-b.s});
    var uni=[]; arr.forEach(function(e){ if(!uni.length||e.s-uni[uni.length-1].s>1) uni.push(e) });
    if(uni.length<2) return null;
    var qs=uni.map(function(e){return e.q});
    return {u:u,n:n,pts:uni,qmin:Math.min.apply(null,qs),qmax:Math.max.apply(null,qs)};
  }
  function lineAt(gm,s,lc){ return {x:gm.u.x*s+gm.n.x*lc,y:gm.u.y*s+gm.n.y*lc} }
  function paintMk(x,m,P,s,o,sel){
    var gm=mkGeo(m); if(!gm) return; var fs=o.fs||13,lc=m.lc,out=lc>=(gm.qmin+gm.qmax)/2?1:-1,tick=fs*0.45;
    x.save(); x.strokeStyle=sel&&o.grid?"#ff8a00":"#14202b"; x.fillStyle="#14202b"; x.lineWidth=Math.max(1,fs*0.08);
    function chain(lcc,list,label){
      var a=P(lineAt(gm,list[0].s,lcc)),b=P(lineAt(gm,list[list.length-1].s,lcc)); x.beginPath(); x.moveTo(a.x,a.y); x.lineTo(b.x,b.y); x.stroke();
      list.forEach(function(e,i){
        var ln=P(lineAt(gm,e.s,lcc)),pp=P(e.p),dx=ln.x-pp.x,dy=ln.y-pp.y,dl=Math.hypot(dx,dy)||1,ux=dx/dl,uy=dy/dl;
        if(lcc===lc){ var g0={x:pp.x+ux*Math.min(dl,fs*0.4),y:pp.y+uy*Math.min(dl,fs*0.4)},g1={x:ln.x+ux*fs*0.5,y:ln.y+uy*fs*0.5}; x.beginPath(); x.moveTo(g0.x,g0.y); x.lineTo(g1.x,g1.y); x.stroke() }
        var ta=P({x:gm.u.x,y:gm.u.y}),t0=P({x:0,y:0}); x.beginPath(); x.moveTo(ln.x-tick*0.7,ln.y+tick*0.7); x.lineTo(ln.x+tick*0.7,ln.y-tick*0.7); x.stroke();
        if(i<list.length-1){ var nx=list[i+1],mid=P(lineAt(gm,(e.s+nx.s)/2,lcc)),len=nx.s-e.s;
          x.save(); x.translate(mid.x,mid.y); var ang=Math.atan2(gm.u.y,gm.u.x); if(ang>Math.PI/2||ang<-Math.PI/2) ang+=Math.PI; x.rotate(ang); x.font="600 "+fs+"px system-ui,Arial,sans-serif"; x.textAlign="center"; x.textBaseline="alphabetic";
          var tw=x.measureText(fvFmt(len)).width,fits=Math.abs(nx.s-e.s)*s>tw+4; x.lineJoin="round"; x.lineWidth=4; x.strokeStyle="rgba(255,255,255,.95)"; var yy=-fs*0.3*(out>0?1:-1); if(fits||o.grid){ x.strokeText(fvFmt(len),0,(out>0?-1:-1)*fs*0.3); x.fillStyle="#14202b"; x.fillText(fvFmt(len),0,(out>0?-1:-1)*fs*0.3) } x.restore();
          x.strokeStyle=sel&&o.grid?"#ff8a00":"#14202b"; x.lineWidth=Math.max(1,fs*0.08) }
      });
    }
    chain(lc,gm.pts);
    if(m.tot&&gm.pts.length>2){ var lc2=lc+out*(fs*3.4/s); chain(lc2,[gm.pts[0],gm.pts[gm.pts.length-1]]) }
    x.restore();
  }
  function mkAt(sx,sy){
    var best=null,bd=10; (F().mk||[]).forEach(function(m){ var gm=mkGeo(m); if(!gm) return; var a=fvScr(lineAt(gm,gm.pts[0].s,m.lc)),b=fvScr(lineAt(gm,gm.pts[gm.pts.length-1].s,m.lc)),d=distSeg(sx,sy,a,b); if(d<bd){bd=d;best=m} }); return best;
  }
  function planBox(){ var f=F(),a=1e12,b=1e12,c=-1e12,d=-1e12; f.nodes.forEach(function(n){a=Math.min(a,n.x);c=Math.max(c,n.x);b=Math.min(b,n.y);d=Math.max(d,n.y)}); return a>c?null:{x0:a,y0:b,x1:c,y1:d,cx:(a+c)/2,cy:(b+d)/2} }
  function newMk(ptsIn,u,lc,tot){ var f=F(); f.mk=f.mk||[]; var m={id:nid(),pts:ptsIn,u:u,lc:lc,tot:!!tot}; f.mk.push(m); return m }
  function mkManual(pts){
    var ps=pts.map(function(p){return p.n!=null?fvN(p.n):p}),p0=ps[0],pl=ps[ps.length-1],L=Math.hypot(pl.x-p0.x,pl.y-p0.y);
    var u=L<1?{x:1,y:0}:{x:(pl.x-p0.x)/L,y:(pl.y-p0.y)/L}; if(Math.abs(u.x)>0.9995) u={x:Math.sign(u.x)||1,y:0}; else if(Math.abs(u.y)>0.9995) u={x:0,y:Math.sign(u.y)||1};
    var n={x:-u.y,y:u.x},qs=ps.map(function(p){return dot(p,n)}),qmin=Math.min.apply(null,qs),qmax=Math.max.apply(null,qs),pb=planBox(),mean=(qmin+qmax)/2,side=pb&&dot({x:pb.cx,y:pb.cy},n)>mean?-1:1;
    return newMk(pts,u,side>0?qmax+800:qmin-800,ps.length>2);
  }
  function mkAuto(){
    var f=F(),nodes=f.nodes.filter(function(n){return f.walls.some(function(w){return !w.kind&&(w.a===n.id||w.b===n.id)})}); if(nodes.length<2) return 0;
    var pb=planBox(),made=0; f.mk=(f.mk||[]).filter(function(m){return !m.auto});
    function uniq(key){ var m={},l=[]; nodes.forEach(function(n){ var k=Math.round(n[key]); if(m[k]==null){m[k]=1;l.push({n:n.id,v:k})} }); l.sort(function(a,b){return a.v-b.v}); return l }
    var ux=uniq("x"),uy=uniq("y"),def=[
      {l:ux,u:{x:1,y:0},lc:pb.y0-800},{l:ux,u:{x:1,y:0},lc:pb.y1+800},
      {l:uy,u:{x:0,y:1},lc:-(pb.x0-800)},{l:uy,u:{x:0,y:1},lc:-(pb.x1+800)}
    ];
    def.forEach(function(d){ if(d.l.length<2) return; var m=newMk(d.l.map(function(e){return {n:e.n}}),d.u,d.lc,d.l.length>2); m.auto=1; made++ });
    return made;
  }

  /* =====================  REFERENZPUNKTE  ===================== */
  function isFree(o){ return o&&o.x!=null&&!fvT(o.type).wall }
  function refWorld(o,r){ var a=(o.rot||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a); return {x:o.x+r.lx*c-r.ly*s,y:o.y+r.lx*s+r.ly*c} }
  function defRef(o){ if(!o.refs&&o.dev&&isFree(o)){ var mp=(fvT(o.type)||{}).mp; o.refs=[{id:nid(),n:"Messpunkt",lx:mp?mp.x:0,ly:mp?mp.y:(o.d||0)/2,to:null,mode:"show"}] } }
  function wallFace(w,P){
    var a=fvN(w.a),b=fvN(w.b),L=Math.hypot(b.x-a.x,b.y-a.y)||1,ux=(b.x-a.x)/L,uy=(b.y-a.y)/L,nx=-uy,ny=ux,t=w.t||0,ins=fvWallInner(w)||1,rf=w.ref||"i",off=t?(rf==="i"?-ins*t/2:rf==="o"?ins*t/2:0):0;
    var dn=(P.x-a.x)*nx+(P.y-a.y)*ny,hi=off+t/2,lo=off-t/2,face,dist;
    if(dn>=hi){face=hi;dist=dn-hi} else if(dn<=lo){face=lo;dist=lo-dn} else {face=dn;dist=0}
    var along=(P.x-a.x)*ux+(P.y-a.y)*uy,foot={x:a.x+ux*along+nx*face,y:a.y+uy*along+ny*face},dir=dn>=(hi+lo)/2?{x:nx,y:ny}:{x:-nx,y:-ny};
    return {d:dist,foot:foot,dir:dir,al:along,L:L};
  }
  function refTarget(o,r){
    var t=r.to; if(!t) return null; var P=refWorld(o,r);
    if(t.k==="w"){ var w=fvW(t.id); if(!w||w.arc) return null; var q=wallFace(w,P); return {d:q.d,foot:q.foot,dir:q.dir,P:P,label:"Wand"} }
    if(t.k==="o"){ var ob=fvO(t.id); if(!ob||!isFree(ob)) return null; defRef(ob); var tp=(ob.refs||[])[0],Q=tp?refWorld(ob,tp):{x:ob.x,y:ob.y},dx=P.x-Q.x,dy=P.y-Q.y,d=Math.hypot(dx,dy);
      return {d:d,foot:Q,dir:d<0.5?{x:0,y:1}:{x:dx/d,y:dy/d},P:P,label:"Objekt"} }
    return null;
  }
  function paintRefs(x,P,s,o){
    var fs=fvSymPx(s,o)/0.9;   /* wächst mit dem Grundriss wie die Symbole */
    (F().objs||[]).forEach(function(ob){
      if(!isFree(ob)||!ob.refs||ob.hd||!fvObjShown(ob,F())) return;
      ob.refs.forEach(function(r){
        var p=P(refWorld(ob,r)),rr=fs*0.55; x.save(); x.strokeStyle="#c2185b"; x.fillStyle="#c2185b"; x.lineWidth=Math.max(1.4,fs*0.1);
        x.beginPath(); x.arc(p.x,p.y,rr,0,7); x.moveTo(p.x-rr*1.5,p.y); x.lineTo(p.x+rr*1.5,p.y); x.moveTo(p.x,p.y-rr*1.5); x.lineTo(p.x,p.y+rr*1.5); x.stroke();
        var tg=refTarget(ob,r);
        if(tg){ var f2=P(tg.foot); x.setLineDash([6,3]); x.beginPath(); x.moveTo(p.x,p.y); x.lineTo(f2.x,f2.y); x.stroke(); x.setLineDash([]);
          x.beginPath(); x.arc(f2.x,f2.y,rr*0.5,0,7); x.fill();
          var tx=fvFmt(tg.d),mx=(p.x+f2.x)/2,my=(p.y+f2.y)/2; x.font="700 "+fs+"px system-ui,Arial,sans-serif"; x.textAlign="center"; x.textBaseline="middle"; var tw=x.measureText(tx).width+fs*0.8;
          x.fillStyle="rgba(255,255,255,.95)"; x.fillRect(mx-tw/2,my-fs*0.75,tw,fs*1.5); x.strokeStyle="#c2185b"; x.lineWidth=1; x.strokeRect(mx-tw/2,my-fs*0.75,tw,fs*1.5); x.fillStyle="#c2185b"; x.fillText(tx,mx,my) }
        else if(o.grid&&r.n){ x.font="600 "+(fs*0.85)+"px system-ui,Arial,sans-serif"; x.textAlign="left"; x.textBaseline="middle"; x.lineWidth=3; x.strokeStyle="rgba(255,255,255,.95)"; x.strokeText(r.n,p.x+rr*2,p.y); x.fillText(r.n,p.x+rr*2,p.y) }
        x.restore();
      });
    });
  }
  window.zxRefDist=function(o,r){var t=refTarget(o,r);return t?t.d:null};
  function moveToDist(o,r,val){
    var tg=refTarget(o,r); if(!tg) return "Bitte zuerst einen Bezug (Wand oder Objekt) wählen.";
    if(o.lock) return "Dieses Objekt ist gesperrt und lässt sich nicht verschieben.";
    var dl=val-tg.d; fvPush(); o.x+=tg.dir.x*dl; o.y+=tg.dir.y*dl; fvTouch(); return "";
  }

  /* =====================  MALEN (alle Zusätze) ===================== */
  var _pp=window.fvPaintPlan;

  /* =====================  ABSTÄNDE VON FORMEN  ===================== */
  function shOf(id){ return (F().shapes||[]).filter(function(q){return q.id===id})[0] }
  function shDimHtml(sh){
    var dm=sh.dm||{},objs=(F().objs||[]).filter(function(o){return o.type!=="door"&&o.type!=="win"&&!(fvT(o.type)||{}).wall});
    var h='<div class="edhelp"><b>Abstände der Form</b> · wählbar, erscheinen im Plan (grau-blau):</div><div class="row"><label class="snap"><input type="checkbox" id="zxDc"'+(dm.c?' checked':'')+'> Mitte zur Wand</label><label class="snap"><input type="checkbox" id="zxDe"'+(dm.e?' checked':'')+'> Kante zur Wand</label><label class="snap">Mitte zu Objekt <select id="zxDo"><option value="0">–</option>'+objs.map(function(o){ return '<option value="'+o.id+'"'+(dm.o===o.id?' selected':'')+'>'+esc(fvObjLabel?fvObjLabel(o):fvT(o.type).n)+'</option>' }).join("")+'</select></label></div>';
    return h;
  }
  function dimLabel(x,a,b,t,fs,fr){ fr=fr||0.5;
    x.save(); x.strokeStyle="#5b6f8f"; x.fillStyle="#5b6f8f"; x.lineWidth=Math.max(1,fs*0.08); x.setLineDash([5,3]); x.beginPath(); x.moveTo(a.x,a.y); x.lineTo(b.x,b.y); x.stroke(); x.setLineDash([]);
    [a,b].forEach(function(p){ x.beginPath(); x.arc(p.x,p.y,Math.max(2,fs*0.16),0,7); x.fill() });
    var mx=a.x+(b.x-a.x)*fr,my=a.y+(b.y-a.y)*fr; x.font="600 "+fs*0.9+"px system-ui,Arial,sans-serif"; x.textAlign="center"; x.textBaseline="middle"; var tw=x.measureText(t).width+fs*0.8;
    x.fillStyle="rgba(255,255,255,.95)"; x.fillRect(mx-tw/2,my-fs*0.7,tw,fs*1.4); x.strokeRect(mx-tw/2,my-fs*0.7,tw,fs*1.4); x.fillStyle="#2f3f5c"; x.fillText(t,mx,my); x.restore();
  }
  function paintShDims(x,P,o){
    var fs=o.fs||13;
    (F().shapes||[]).forEach(function(sh){
      var dm=sh.dm; if(!dm||(!dm.c&&!dm.e&&!dm.o)||sh.hd||!sh.pts||sh.pts.length<2) return;
      var bb=fvShapeBox(sh),C={x:bb.cx,y:bb.cy};
      [[1,0],[-1,0],[0,-1],[0,1]].forEach(function(d){
        if(dm.c){ var t=fvRay(C.x,C.y,d[0],d[1]); if(t!==null) dimLabel(x,P(C),P({x:C.x+d[0]*t,y:C.y+d[1]*t}),fvFmt(t),fs,dm.e?0.3:0.5) }
        if(dm.e){ var E={x:d[0]>0?bb.x1:d[0]<0?bb.x0:C.x,y:d[1]>0?bb.y1:d[1]<0?bb.y0:C.y},t2=fvRay(E.x,E.y,d[0],d[1]); if(t2!==null) dimLabel(x,P(E),P({x:E.x+d[0]*t2,y:E.y+d[1]*t2}),fvFmt(t2),fs,0.65) }
      });
      if(dm.o){ var ob=fvO(dm.o); if(ob&&fvObjShown(ob,F())) dimLabel(x,P(C),P({x:ob.x,y:ob.y}),fvFmt(Math.hypot(ob.x-C.x,ob.y-C.y)),fs) }
    });
  }

  /* Hilfslinie: Abstand zur Wand beidseitig (nur am Bildschirm, nicht im Export) */
  function guideDims(x,P,o,W,H){
    var f=F(),xs=[],ys=[]; f.nodes.forEach(function(n){ xs.push(n.x); ys.push(n.y) }); if(!xs.length) return;
    var bx0=Math.min.apply(null,xs),bx1=Math.max.apply(null,xs),by0=Math.min.apply(null,ys),by1=Math.max.apply(null,ys),sw=fvWorld(W/2,H/2),fs=o.fs||13;
    (f.guides||[]).forEach(function(gd){
      if(gd.nd) return; var p,dirs;
      if(gd.k==="h"){ p={x:Math.max(bx0,Math.min(bx1,sw.x)),y:gd.pos}; dirs=[[0,-1],[0,1]] }
      else if(gd.k==="v"){ p={x:gd.pos,y:Math.max(by0,Math.min(by1,sw.y))}; dirs=[[-1,0],[1,0]] }
      else { var dx=gd.b.x-gd.a.x,dy=gd.b.y-gd.a.y,L=Math.hypot(dx,dy)||1; p={x:(gd.a.x+gd.b.x)/2,y:(gd.a.y+gd.b.y)/2}; dirs=[[-dy/L,dx/L],[dy/L,-dx/L]] }
      dirs.forEach(function(d){ var t=fvRay(p.x,p.y,d[0],d[1]); if(t!==null&&t>1) dimLabel(x,P(p),P({x:p.x+d[0]*t,y:p.y+d[1]*t}),fvFmt(t),fs) });
    });
  }
  window.fvPaintPlan=function(x,view,W,H,o){
    _pp(x,view,W,H,o);
    var f=fv.f,s=view.s,tx=view.tx,ty=view.ty; function P(p){return {x:p.x*s+tx,y:p.y*s+ty}}
    if(o.grid&&f.guidesOn!==false&&(f.guides||[]).length){
      x.save(); (f.guides||[]).forEach(function(gd){ var l=guideScr(gd,W,H),sel=zx.sel&&zx.sel.k==="g"&&zx.sel.id===gd.id;
        x.strokeStyle=sel?"#ff8a00":"#00a3a3"; x.lineWidth=sel?2.2:1.2; x.setLineDash([9,5]); x.beginPath(); x.moveTo(l[0].x,l[0].y); x.lineTo(l[1].x,l[1].y); x.stroke() }); x.setLineDash([]); x.restore();
      guideDims(x,P,o,W,H);
    }
    (f.mk||[]).forEach(function(m){ paintMk(x,m,P,s,o,zx.sel&&zx.sel.k==="m"&&zx.sel.id===m.id) });
    if(o.grid&&fv.mode==="zx"&&zx.mode==="mk"&&zx.pts.length){ x.save(); x.fillStyle="#c2185b"; zx.pts.forEach(function(p){ var q=P(p.n!=null?fvN(p.n):p); x.beginPath(); x.arc(q.x,q.y,6,0,7); x.fill() }); x.restore() }
    if(o.grid&&fv.mode==="zx"&&zx.mode==="gl"&&zx.pts.length){ x.save(); var q=P(zx.pts[0]); x.fillStyle="#00a3a3"; x.beginPath(); x.arc(q.x,q.y,6,0,7); x.fill(); x.restore() }
    paintRefs(x,P,s,o);
    paintShDims(x,P,o);
    if(!f.htxt) (f.texts||[]).forEach(function(q){ paintText(x,q,P,s,o,zx.sel&&zx.sel.k==="t"&&zx.sel.id===q.id) });
  };

  /* =====================  TREFFER, ZIEHEN, VERSCHIEBEN, DREHEN  ===================== */
  function arStart(q){ if(q.as) return fvScr(q.as); var p=fvScr(q),sz=tSize(q),k=fv.s,w=sz.w*k,h=sz.h*k,r=(q.rot||0)*Math.PI/180; return {x:p.x+(w/2)*Math.cos(r)-(h/2)*Math.sin(r),y:p.y+(w/2)*Math.sin(r)+(h/2)*Math.cos(r)} }
  window.zxHit=function(px,py,kind){
    var w=fvWorld(px,py),f=F();
    if(kind==="top"){ var sq=zx.sel&&zx.sel.k==="t"?item():null; if(sq&&sq.ar){ var tpp=fvScr(sq.ar); if(Math.hypot(px-tpp.x,py-tpp.y)<32) return {k:"ta",id:sq.id}; } var t=textAt(w.x,w.y); if(t) return {k:"t",id:t.id}; var m=mkAt(px,py); if(m) return {k:"m",id:m.id}; return null }
    if(kind==="low"&&f.guidesOn!==false){ var gd=guideAt(px,py); if(gd) return {k:"g",id:gd.id} }
    return null;
  };
  function item(){ var s=zx.sel,f=F(); if(!s||!f) return null; var a=(s.k==="t"||s.k==="ta"||s.k==="ts")?f.texts:s.k==="g"?f.guides:f.mk; return (a||[]).filter(function(q){return q.id===s.id})[0]||null }
  window.zxSelect=function(h){ zx.sel=(h&&(h.k==="ta"||h.k==="ts"))?{k:"t",id:h.id}:h; fvRenderPanel(); fvDraw() };
  window.zxDrag=function(h,dx,dy){
    zx.sel=(h.k==="ta"||h.k==="ts")?{k:"t",id:h.id}:h; var q=item(); if(!q) return;
    if(h.k==="ta"){ q.ar.x+=dx; q.ar.y+=dy }
    else if(h.k==="ts"){ if(!q.as){ var st=arStart(q),wp=fvWorld(st.x,st.y); q.as={x:wp.x,y:wp.y} } q.as.x+=dx; q.as.y+=dy }
    else if(h.k==="t"){ q.x+=dx; q.y+=dy; if(q.as&&!q.arFix){ q.as.x+=dx; q.as.y+=dy } }
    else if(h.k==="g"){ if(q.k==="h") q.pos+=dy; else if(q.k==="v") q.pos+=dx; else { q.a.x+=dx;q.a.y+=dy;q.b.x+=dx;q.b.y+=dy } }
    else if(h.k==="m"){ var n={x:-q.u.y,y:q.u.x}; q.lc+=dot({x:dx,y:dy},n) }
  };
  window.zxMove=function(dx,dy,what){
    if(what==="bg") return; var f=F();
    (f.texts||[]).forEach(function(q){q.x+=dx;q.y+=dy; if(q.ar){q.ar.x+=dx;q.ar.y+=dy} if(q.as){q.as.x+=dx;q.as.y+=dy}});
    (f.guides||[]).forEach(function(q){ if(q.k==="h") q.pos+=dy; else if(q.k==="v") q.pos+=dx; else { q.a.x+=dx;q.a.y+=dy;q.b.x+=dx;q.b.y+=dy } });
    (f.mk||[]).forEach(function(m){ (m.pts||[]).forEach(function(p){ if(p.n==null){p.x+=dx;p.y+=dy} }); m.lc+=dot({x:dx,y:dy},{x:-m.u.y,y:m.u.x}) });
  };
  window.zxRot=function(rot,deg){
    var f=F(),a=deg*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
    (f.texts||[]).forEach(function(q){rot(q); q.rot=(((q.rot||0)+deg)%360+360)%360; if(q.ar) rot(q.ar); if(q.as) rot(q.as)});
    (f.guides||[]).forEach(function(q){ if(q.k==="l"){rot(q.a);rot(q.b)} });
    (f.mk||[]).forEach(function(m){ var gm=mkGeo(m),ref=gm?lineAt(gm,gm.pts[0].s,m.lc):null; (m.pts||[]).forEach(function(p){ if(p.n==null) rot(p) });
      m.u={x:m.u.x*c-m.u.y*s,y:m.u.x*s+m.u.y*c}; if(ref){ var r2={x:ref.x,y:ref.y}; rot(r2); m.lc=dot(r2,{x:-m.u.y,y:m.u.x}) } });
    (f.guides||[]).forEach(function(q){ if(q.k==="h"||q.k==="v"){ /* bleibt achsparallel, nach Drehung nicht mehr gültig */ q.k="l"; } });
  };

  /* =====================  PANELS  ===================== */
  var MODEBTN={txt:"fvTxB",txar:"fvTxB",gh:"fvGdB",gv:"fvGdB",gl:"fvGdB",mk:"fvMkB"};
  function inp(id,lab,val,w){ return fvInp(id,lab,val,false,w||76) }
  function toolPanel(){
    var f=F(),m=zx.mode,h="";
    if(m==="szbd"&&window.szTool) return szTool.panel();
    if(m==="txt") return '<div class="edhelp"><b>Text:</b> Tippe auf den Plan, wohin der Text soll. Die Schrift wächst und schrumpft mit dem Plan (Größe in mm am Bauwerk).</div><div class="row"><button type="button" data-a="zxEnd">Abbrechen</button></div><div class="help" id="fvMsg"></div>';
    if(m==="txar") return '<div class="edhelp"><b>Hinweispfeil:</b> Tippe auf die Stelle im Plan, auf die der Pfeil zeigen soll.</div><div class="row"><button type="button" data-a="zxEnd">Abbrechen</button></div><div class="help" id="fvMsg"></div>';
    if(m==="gh"||m==="gv"||m==="gl"){
      var gv=f.guidesOn!==false;
      return '<div class="edhelp"><b>Hilfslinien</b> · erscheinen nur am Bildschirm, nicht im PDF. Waagerecht/Senkrecht: einmal tippen. Frei: zwei Punkte tippen (Wandpunkte rasten ein).</div><div class="row"><button type="button" class="tool" data-a="zxGh" aria-pressed="'+(m==="gh")+'">Waagerecht</button><button type="button" class="tool" data-a="zxGv" aria-pressed="'+(m==="gv")+'">Senkrecht</button><button type="button" class="tool" data-a="zxGl" aria-pressed="'+(m==="gl")+'">Frei (2 Punkte)</button><button type="button" data-a="zxGvis">'+(gv?'Alle ausblenden':'Alle einblenden')+'</button><button type="button" class="danger" data-a="zxGdelAll">Alle löschen</button><button type="button" class="primary" data-a="zxEnd">Fertig</button></div><div class="help" id="fvMsg">'+((f.guides||[]).length?(f.guides.length+' Hilfslinie'+(f.guides.length===1?'':'n')):'Noch keine Hilfslinie.')+(gv?'':' · derzeit ausgeblendet')+'</div>';
    }
    if(m==="mk") return '<div class="edhelp"><b>Maßkette:</b> Tippe nacheinander die Punkte an, die vermaßt werden sollen (Wandpunkte rasten ein und bleiben mit der Wand verbunden). Dann „Fertig“. Oder „Außenmaße automatisch“.</div><div class="row"><button type="button" class="primary" data-a="zxMkDone">Fertig ('+zx.pts.length+' Punkte)</button><button type="button" data-a="zxMkBack">Letzten Punkt zurück</button><button type="button" data-a="zxMkAuto">Außenmaße automatisch</button><button type="button" data-a="zxEnd">Abbrechen</button></div><div class="help" id="fvMsg"></div>';
    if(m==="rpset") return '<div class="edhelp"><b>Referenzpunkt setzen:</b> Tippe auf die Stelle am Gerät, die als Messpunkt gelten soll (z. B. Installations- und Messpunkt vorn).</div><div class="row"><button type="button" data-a="zxEnd">Abbrechen</button></div><div class="help" id="fvMsg"></div>';
    if(m==="rpto") return '<div class="edhelp"><b>Bezug wählen:</b> Tippe auf eine Wand oder ein anderes Objekt, zu dem der Abstand gelten soll.</div><div class="row"><button type="button" data-a="zxEnd">Abbrechen</button></div><div class="help" id="fvMsg"></div>';
    return "";
  }
  function colI(id,l,v){ return '<label class="snap">'+l+' <input type="color" id="'+id+'" value="'+v+'" style="width:46px;height:36px;padding:2px"></label>' }
  function itemPanel(){
    var q=item(),s=zx.sel,f=F(); if(!q) return "";
    if(s.k==="t"){
      var sheet=f.sheet&&f.sheet.on?' = '+fvNum(q.sz/f.sheet.N,1)+' mm auf dem Papier (1:'+f.sheet.N+')':'';
      return '<div class="edhelp"><b>Text</b> · Ziehen verschiebt ihn. Die Schrift skaliert mit dem Plan.</div><div class="row"><textarea id="zxT" rows="2" maxlength="400" style="flex:1;min-width:220px;font-size:16px">'+esc(q.t||"")+'</textarea></div><div class="row">'+inp("zxSz","Schrifthöhe (mm am Bau)",fvFmt(q.sz),84)+'<span class="help" style="margin:0">'+sheet+'</span>'+inp("zxRot","Drehung (°)",fvNum(q.rot||0,0),64)+'<label class="snap"><input type="checkbox" id="zxBox"'+(q.box?' checked':'')+'> Rahmen</label><label class="snap"><input type="checkbox" id="zxBold"'+(q.b?' checked':'')+'> Fett</label></div><div class="row">'+colI('zxCt','Schrift',q.tc||'#14202b')+colI('zxCb','Rahmen',q.bc||q.tc||'#14202b')+colI('zxCf','Hintergrund',q.fc||'#ffffff')+(q.ar?colI('zxCa','Pfeil',q.ac||q.tc||'#14202b')+'<span class="help" style="margin:0">Pfeil: orange Punkt = Spitze, grüner Punkt = Anfang (frei ziehbar).</span>':'')+'</div><div class="row"><button type="button" data-a="zxTAr">'+(q.ar?'Pfeilziel ändern':'Hinweispfeil setzen')+'</button>'+(q.ar?'<button type="button" data-a="zxTArDel">Pfeil entfernen</button>':'')+'<button type="button" class="primary" data-a="zxItOk">Übernehmen</button><button type="button" class="danger" data-a="zxItDel">Löschen</button></div><div class="help" id="fvMsg"></div>';
    }
    if(s.k==="g") return '<div class="edhelp"><b>Hilfslinie</b> ('+(q.k==="h"?"waagerecht":q.k==="v"?"senkrecht":"frei")+') · Ziehen verschiebt sie. Sie erscheint nicht im PDF. Der Abstand zur Wand steht dabei.</div><div class="row"><label class="snap"><input type="checkbox" id="zxGd"'+(q.nd?'':' checked')+'> Abstand zur Wand zeigen</label><button type="button" class="danger" data-a="zxItDel">Löschen</button><button type="button" data-a="zxGvis">'+(f.guidesOn!==false?'Alle ausblenden':'Alle einblenden')+'</button></div><div class="help" id="fvMsg"></div>';
    if(s.k==="m"){
      var gm=mkGeo(q),off=gm?(q.lc>=(gm.qmin+gm.qmax)/2?q.lc-gm.qmax:gm.qmin-q.lc):0;
      return '<div class="edhelp"><b>Maßkette</b> · '+(q.pts.length)+' Punkte'+(q.auto?' (automatisch)':'')+' · Ziehen verschiebt die Maßlinie. Maße hängen an den Wandpunkten und rechnen sich bei Änderungen neu.</div><div class="row">'+inp("zxOff","Abstand der Maßlinie (mm)",fvFmt(off),84)+'<label class="snap"><input type="checkbox" id="zxTot"'+(q.tot?' checked':'')+'> Gesamtmaß zeigen</label><button type="button" data-a="zxMkSide">Seite wechseln</button><button type="button" class="primary" data-a="zxItOk">Übernehmen</button><button type="button" class="danger" data-a="zxItDel">Löschen</button></div><div class="help" id="fvMsg"></div>';
    }
    return "";
  }
  function arcHtml(w){
    if(w.kind) return ""; var q=arcGeo(w),lk=w.lock?' disabled':'';
    if(q) return '<div class="edhelp"><b>Bogenwand</b> · Bogenlänge '+fvFmt(q.len)+' mm · Radius '+fvFmt(q.R)+' mm · Sehne '+fvFmt(q.c)+' mm. (Das Längenfeld oben gilt für die Sehne.)</div><div class="row">'+inp("zxAh","Pfeilhöhe (mm)",fvFmt(q.h),80)+inp("zxAr","oder Radius (mm)",fvFmt(q.R),80)+'<button type="button" class="primary" data-a="zxArcOk"'+lk+'>Bogen übernehmen</button><button type="button" data-a="zxArcFlip"'+lk+'>Bogenrichtung umkehren</button><button type="button" data-a="zxArcOff"'+lk+'>Wieder gerade</button></div>';
    return '<div class="row"><button type="button" data-a="zxArcOn"'+lk+'>In Bogenwand umwandeln</button><span class="help" style="margin:0">Danach Pfeilhöhe oder Radius eintragen.</span></div>';
  }
  function cornerHtml(n){
    var f=F(),ws=f.walls.filter(function(w){return w.a===n.id||w.b===n.id}); if(ws.length!==2||ws.some(function(w){return w.kind||w.arc})) return "";
    return '<div class="row">'+inp("zxCr","Ecke ausrunden, Radius (mm)",fvFmt(zx.cr||500),84)+'<button type="button" class="primary" data-a="zxRound">Ecke ausrunden</button><span class="help" style="margin:0">Die Fläche wird mit der Rundung gerechnet.</span></div>';
  }
  function refsHtml(o){
    if(!isFree(o)) return ""; defRef(o);
    var rs=o.refs||[],h='<div class="edhelp"><b>Referenzpunkte</b> · Punkt auf dem Gerät setzen, Bezug zu Wand oder Objekt wählen und den Abstand anzeigen oder festlegen.'+(o.dev&&rs.length?' Der Messpunkt ist vorgegeben (bei Axano aus der Herstellerzeichnung, sonst vorn in der Mitte), bitte bei Bedarf neu setzen.':'')+'</div>';
    rs.forEach(function(r){
      var tg=refTarget(o,r),tl=r.to?(r.to.k==="w"?"Wand":"Objekt"):"";
      h+='<div class="row"><label class="snap"><input type="text" id="zxRn'+r.id+'" maxlength="30" value="'+esc(r.n||"")+'" style="width:140px;min-height:36px;font-size:16px" aria-label="Name"></label><span class="help" style="margin:0">'+(tg?'Abstand zu '+tl+': <b>'+fvFmt(tg.d)+' mm</b>':'kein Bezug gewählt')+'</span></div>';
      h+='<div class="row">'+inp("zxRd"+r.id,"Abstand (mm)",tg?fvFmt(tg.d):"",84)+'<label class="snap"><select id="zxRm'+r.id+'"><option value="show"'+(r.mode!=="move"?' selected':'')+'>nur anzeigen</option><option value="move"'+(r.mode==="move"?' selected':'')+'>Gerät verschieben</option></select></label><button type="button" data-a="zxRpOk" data-r="'+r.id+'">Abstand übernehmen</button><button type="button" data-a="zxRpSet" data-r="'+r.id+'">Punkt neu setzen</button><button type="button" data-a="zxRpTo" data-r="'+r.id+'">Bezug wählen</button><button type="button" class="danger" data-a="zxRpDel" data-r="'+r.id+'">Löschen</button></div>';
    });
    return h+'<div class="row"><button type="button" data-a="zxRpAdd">+ Referenzpunkt</button></div>';
  }
  var _ph=window.fvPanelHtml;
  window.fvPanelHtml=function(){
    Object.keys({fvTxB:1,fvGdB:1,fvMkB:1}).forEach(function(id){ var b=g(id); if(b){ var on=fv.mode==="zx"&&zx.mode&&MODEBTN[zx.mode]===id; b.setAttribute("aria-pressed",on?"true":"false") } });
    if(!fv.f) return _ph.apply(this,arguments);
    if(fv.mode==="zx") return toolPanel();
    var any=fv.sel!=null||fv.selN!=null||fv.selO!=null||fv.selR!=null||fv.selS!=null||fv.selPin!=null||fv.panel;
    if(any) zx.sel=null;
    if(!any&&zx.sel&&item()) return itemPanel();
    var h=_ph.apply(this,arguments);
    if(fv.mode==="sel"&&!fv.panel){
      var ex="";
      if(fv.selO!=null&&fvO(fv.selO)) ex=refsHtml(fvO(fv.selO));
      else if(fv.selS!=null&&shOf(fv.selS)) ex=shDimHtml(shOf(fv.selS));
      else if(fv.sel!=null&&fvW(fv.sel)) ex=arcHtml(fvW(fv.sel));
      else if(fv.selN!=null&&fvN(fv.selN)) ex=cornerHtml(fvN(fv.selN));
      if(ex){ if(h.indexOf('id="fvMsg"')>=0) h=h.replace('<div class="help" id="fvMsg"',ex+'<div class="help" id="fvMsg"'); else h+=ex+'<div class="help" id="fvMsg"></div>' }
    }
    return h;
  };

  /* =====================  AKTIONEN  ===================== */
  window.zxTool=function(m,o){ zx.tmp={o:o}; fvMode("zx"); zx.mode=m; zx.pts=[]; fvRenderPanel(); fvDraw() };
  window.zxEndTool=function(o){ zx.mode=null; zx.tmp=null; zx.pts=[]; fvMode("sel"); if(o!=null) fvSelect(null,null,o) };
  function endTool(selObj){ zx.mode=null; zx.tmp=null; zx.pts=[]; fvMode("sel"); if(selObj!=null) fvSelect(null,null,selObj) }
  function startTool(m,btn){ fvMode("zx"); zx.mode=m; zx.pts=[]; zx.tmp=null; fvRenderPanel(); fvDraw() }
  function readItem(){
    var q=item(); if(!q) return; var s=zx.sel;
    if(s.k==="t"){ q.t=(g("zxT")&&g("zxT").value||"").slice(0,400); var sz=num(g("zxSz")&&g("zxSz").value); if(sz!==null&&sz>=5&&sz<=5000) q.sz=sz; var r=num(g("zxRot")&&g("zxRot").value); if(r!==null) q.rot=((r%360)+360)%360; q.box=!!(g("zxBox")&&g("zxBox").checked); q.b=!!(g("zxBold")&&g("zxBold").checked) }
    if(s.k==="m"){ q.tot=!!(g("zxTot")&&g("zxTot").checked); var off=num(g("zxOff")&&g("zxOff").value),gm=mkGeo(q); if(off!==null&&off>=0&&off<=50000&&gm) q.lc=q.lc>=(gm.qmin+gm.qmax)/2?gm.qmax+off:gm.qmin-off }
  }
  function refOf(id){ var o=fvO(fv.selO); return o&&(o.refs||[]).filter(function(r){return r.id===+id})[0] }
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("#fvPanel [data-a^=zx]"),a=b&&b.getAttribute("data-a"); if(!a||!fv.f) return; var f=F();
    if(a==="zxEnd"){ var so=zx.tmp&&zx.tmp.o; endTool(so); return }
    if(a==="zxGh") startTool("gh"); else if(a==="zxGv") startTool("gv"); else if(a==="zxGl") startTool("gl");
    else if(a==="zxGvis"){ f.guidesOn=f.guidesOn===false; fvTouch(); fvRenderPanel(); fvDraw() }
    else if(a==="zxGdelAll"){ if((f.guides||[]).length){ fvPush(); f.guides=[]; fvTouch(); fvRenderPanel(); fvDraw() } }
    else if(a==="zxMkDone"){ if(zx.pts.length<2){ fvMsg("Bitte mindestens zwei Punkte antippen.","bad"); return } fvPush(); var m=mkManual(zx.pts); fvTouch(); zx.pts=[]; fvMode("sel"); zx.sel={k:"m",id:m.id}; fvRenderPanel(); fvDraw() }
    else if(a==="zxMkBack"){ zx.pts.pop(); fvRenderPanel(); fvDraw() }
    else if(a==="zxMkAuto"){ fvPush(); var c=mkAuto(); if(!c){ fv.undo.pop(); fvMsg("Dafür braucht es Wände.","bad"); return } fvTouch(); zx.pts=[]; fvMode("sel"); fvRenderPanel(); fvDraw(); fvMsg(c+" Maßketten rundum angelegt. Antippen zum Ändern oder Löschen.","ok") }
    else if(a==="zxItOk"){ fvPush(); readItem(); fvTouch(); fvRenderPanel(); fvDraw(); fvMsg("Übernommen.","ok") }
    else if(a==="zxItDel"){ var s=zx.sel; if(!s) return; fvPush(); var key=s.k==="t"?"texts":s.k==="g"?"guides":"mk"; f[key]=(f[key]||[]).filter(function(q){return q.id!==s.id}); zx.sel=null; fvTouch(); fvRenderPanel(); fvDraw() }
    else if(a==="zxMkSide"){ var q=item(),gm=q&&mkGeo(q); if(gm){ fvPush(); q.lc=q.lc>=(gm.qmin+gm.qmax)/2?gm.qmin-(q.lc-gm.qmax):gm.qmax+(gm.qmin-q.lc); fvTouch(); fvRenderPanel(); fvDraw() } }
    else if(a==="zxTAr"){ readItem(); var id=zx.sel.id; zx.tmp={tid:id}; fvMode("zx"); zx.mode="txar"; fvRenderPanel() }
    else if(a==="zxTArDel"){ var q2=item(); if(q2){ fvPush(); delete q2.ar; fvTouch(); fvRenderPanel(); fvDraw() } }
    /* Bogenwand */
    else if(a==="zxArcOn"){ var w=fvW(fv.sel); if(!w) return; if(objsOnWall(w).length){ fvMsg("Auf der Wand sitzen Türen oder Fenster. Bogenwände können keine tragen: bitte zuerst entfernen.","bad"); return } fvPush(); w.arc=Math.round(fvLen(w)*0.2); fvTouch(); fvRenderPanel(); fvDraw(); fvMsg("Bogenwand angelegt. Pfeilhöhe oder Radius anpassen.","ok") }
    else if(a==="zxArcOk"){ var w2=fvW(fv.sel),q3=w2&&arcGeo(w2); if(!q3) return; var h=num(g("zxAh").value),r=num(g("zxAr").value),sg=w2.arc>0?1:-1,c=q3.c,newH=null;
      if(h!==null&&Math.abs(h-q3.h)>0.5) newH=h; else if(r!==null&&Math.abs(r-q3.R)>0.5){ if(r<c/2){ fvMsg("Der Radius muss mindestens die halbe Sehne sein ("+fvFmt(c/2)+" mm).","bad"); return } newH=r-Math.sqrt(r*r-c*c/4) }
      if(newH===null){ fvMsg("Nichts geändert."); return } if(!(newH>=5&&newH<=c/2)){ fvMsg("Die Pfeilhöhe muss zwischen 5 mm und der halben Sehne ("+fvFmt(c/2)+" mm) liegen.","bad"); return }
      fvPush(); w2.arc=sg*newH; fvTouch(); fvRenderPanel(); fvDraw(); fvMsg("Bogen übernommen.","ok") }
    else if(a==="zxArcFlip"){ var w3=fvW(fv.sel); if(w3&&w3.arc){ fvPush(); w3.arc=-w3.arc; fvTouch(); fvRenderPanel(); fvDraw() } }
    else if(a==="zxArcOff"){ var w4=fvW(fv.sel); if(w4){ fvPush(); delete w4.arc; fvTouch(); fvRenderPanel(); fvDraw() } }
    else if(a==="zxRound"){ var R=num(g("zxCr").value); zx.cr=R||500; var msg=roundCorner(fv.selN,R); if(msg){ fvMsg(msg,"bad"); return } fv.selN=null; fvSelect(null,null,null,null); fvMsg("Ecke ausgerundet. Raumname und Höhen wurden übernommen.","ok") }
    /* Referenzpunkte */
    else if(a==="zxRpAdd"){ var o=fvO(fv.selO); if(!o) return; fvPush(); o.refs=o.refs||[]; o.refs.push({id:nid(),n:"Referenzpunkt "+(o.refs.length+1),lx:0,ly:0,to:null,mode:"show"}); fvTouch(); fvRenderPanel(); fvDraw() }
    else if(a==="zxRpDel"){ var o2=fvO(fv.selO); if(!o2) return; fvPush(); o2.refs=(o2.refs||[]).filter(function(r){return r.id!==+b.getAttribute("data-r")}); fvTouch(); fvRenderPanel(); fvDraw() }
    else if(a==="zxRpSet"){ zx.tmp={o:fv.selO,r:+b.getAttribute("data-r")}; fvMode("zx"); zx.mode="rpset"; fvRenderPanel() }
    else if(a==="zxRpTo"){ zx.tmp={o:fv.selO,r:+b.getAttribute("data-r")}; fvMode("zx"); zx.mode="rpto"; fvRenderPanel() }
    else if(a==="zxRpOk"){ zxRpApply(b.getAttribute("data-r")) }
  });
  /* Abstand übernehmen: ein geänderter Zahlenwert verschiebt das Gerät immer (auch wenn noch „nur anzeigen“ steht); Enter im Feld wirkt genauso */
  function zxRpApply(rid){
    var o3=fvO(fv.selO),r3=refOf(rid); if(!o3||!r3) return;
    var sel=g("zxRm"+r3.id),inpEl=g("zxRd"+r3.id),tg=refTarget(o3,r3),txt=inpEl?String(inpEl.value).replace(",","."):"",v=txt.trim()===""?null:num(txt);
    var changed=tg&&v!==null&&!isNaN(v)&&Math.abs(v-tg.d)>=0.5;
    var mode=changed?"move":(sel?sel.value:"show"); r3.mode=mode;
    if(mode==="move"){
      if(!tg){ fvMsg("Bitte zuerst einen Bezug (Wand oder Objekt) wählen: „Bezug wählen“ antippen, dann Wand oder Gerät.","bad"); return }
      if(v===null||isNaN(v)||v<0){ fvMsg("Bitte einen Abstand eintragen.","bad"); return }
      var er=moveToDist(o3,r3,v); if(er){ fvMsg(er,"bad"); return } fvRenderPanel(); fvDraw(); fvMsg("Gerät verschoben: Abstand "+fvFmt(v)+" mm.","ok") }
    else { fvTouch(); fvRenderPanel(); fvDraw(); fvMsg("Wird nur angezeigt. Gib einen anderen Abstand ein, um das Gerät zu verschieben.","ok") }
  }
  document.addEventListener("keydown",function(e){
    var t=e.target; if(e.key!=="Enter"||!t||!t.id||t.id.indexOf("zxRd")!==0||!t.closest||!t.closest("#fvPanel")) return;
    e.preventDefault(); zxRpApply(t.id.slice(4));
  });
  document.addEventListener("input",function(e){
    var t=e.target; if(!t||!t.id||!t.closest||!t.closest("#fvPanel")) return;
    if(t.id==="zxT"||t.id==="zxSz"||t.id==="zxRot"){ readItem(); fvDraw() }
  });
  document.addEventListener("change",function(e){
    var t=e.target; if(!t||!t.id||!t.closest||!t.closest("#fvPanel")||!fv.f) return;
    if(t.id==="zxBox"||t.id==="zxBold"){ readItem(); fvTouch(); fvDraw() }
    else if(t.id==="zxGd"){ var qg=item(); if(qg){ fvPush(); qg.nd=t.checked?0:1; fvTouch(); fvDraw() } }
    else if(t.id==="zxDc"||t.id==="zxDe"||t.id==="zxDo"){ var sq=shOf(fv.selS); if(sq){ fvPush(); sq.dm=sq.dm||{}; if(t.id==="zxDc") sq.dm.c=t.checked?1:0; else if(t.id==="zxDe") sq.dm.e=t.checked?1:0; else sq.dm.o=+t.value||0; fvTouch(); fvDraw() } }
    else if(/^zxC[tbfa]$/.test(t.id)){ var qc=item(); if(qc){ fvPush(); qc[{zxCt:"tc",zxCb:"bc",zxCf:"fc",zxCa:"ac"}[t.id]]=t.value; if(t.id==="zxCb"&&!qc.box){ qc.box=1 } fvTouch(); fvDraw() } }
    else if(/^zxRn\d+$/.test(t.id)){ var r=refOf(t.id.slice(4)); if(r){ r.n=t.value.trim().slice(0,30); fvTouch(); fvDraw() } }
    else if(/^zxRm\d+$/.test(t.id)){ var r2=refOf(t.id.slice(4)); if(r2){ r2.mode=t.value; fvTouch() } }
  });
  /* Werkzeugknöpfe */
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("#fvTxB,#fvGdB,#fvMkB"); if(!b||!fv.f) return;
    if(b.id==="fvTxB") startTool("txt"); else if(b.id==="fvGdB"){ F().guidesOn=true; startTool("gh") } else startTool("mk");
  });

  /* =====================  TIPPEN IM WERKZEUGMODUS  ===================== */
  function snapNode(sx,sy){ var n=fvNodeAt(sx,sy); return n }
  function tap(px,py){
    var w=fvWorld(px,py),f=F(),m=zx.mode;
    if(m==="szbd"&&window.szTool){ szTool.tap(w); return }
    if(m==="txt"){ fvPush(); f.texts=f.texts||[]; var q={id:nid(),x:Math.round(w.x),y:Math.round(w.y),t:"Text",sz:defSize(),rot:0}; f.texts.push(q); fvTouch(); zx.mode=null; fvMode("sel"); zx.sel={k:"t",id:q.id}; fvRenderPanel(); fvDraw(); setTimeout(function(){ var el=g("zxT"); if(el){ el.focus(); el.select() } },60); return }
    if(m==="txar"){ var t=(f.texts||[]).filter(function(q){return q.id===(zx.tmp&&zx.tmp.tid)})[0]; if(t){ fvPush(); t.ar={x:Math.round(w.x),y:Math.round(w.y)}; fvTouch() } zx.mode=null; fvMode("sel"); if(t) zx.sel={k:"t",id:t.id}; fvRenderPanel(); fvDraw(); return }
    if(m==="gh"||m==="gv"){ var nd=snapNode(px,py),p=nd?{x:nd.x,y:nd.y}:{x:Math.round(w.x/10)*10,y:Math.round(w.y/10)*10}; fvPush(); f.guides=f.guides||[]; f.guides.push({id:nid(),k:m==="gh"?"h":"v",pos:m==="gh"?p.y:p.x}); f.guidesOn=true; fvTouch(); fvRenderPanel(); fvDraw(); return }
    if(m==="gl"){ var nd2=snapNode(px,py),p2=nd2?{x:nd2.x,y:nd2.y}:{x:Math.round(w.x/10)*10,y:Math.round(w.y/10)*10}; zx.pts.push(p2);
      if(zx.pts.length===2){ if(Math.hypot(zx.pts[1].x-zx.pts[0].x,zx.pts[1].y-zx.pts[0].y)<5){ zx.pts.pop(); return } fvPush(); f.guides=f.guides||[]; f.guides.push({id:nid(),k:"l",a:zx.pts[0],b:zx.pts[1]}); f.guidesOn=true; fvTouch(); zx.pts=[] }
      fvRenderPanel(); fvDraw(); return }
    if(m==="mk"){ var nd3=snapNode(px,py); zx.pts.push(nd3?{n:nd3.id}:{x:Math.round(w.x/10)*10,y:Math.round(w.y/10)*10}); fvRenderPanel(); fvDraw(); return }
    if(m==="rpset"){ var o=fvO(zx.tmp.o),r=o&&(o.refs||[]).filter(function(q){return q.id===zx.tmp.r})[0]; if(o&&r){ var a=-(o.rot||0)*Math.PI/180,dx=w.x-o.x,dy=w.y-o.y,lx=dx*Math.cos(a)-dy*Math.sin(a),ly=dx*Math.sin(a)+dy*Math.cos(a);
        if(Math.abs(lx)>(o.w||0)/2+400||Math.abs(ly)>(o.d||o.w||0)/2+400){ fvMsg("Bitte auf das Gerät tippen.","bad"); return } fvPush(); r.lx=Math.round(lx); r.ly=Math.round(ly); fvTouch() } endTool(zx.tmp.o); return }
    if(m==="rpto"){ var o2=fvO(zx.tmp.o),r2=o2&&(o2.refs||[]).filter(function(q){return q.id===zx.tmp.r})[0]; if(!o2||!r2){ endTool(); return }
      var ho=fvObjAt(px,py); if(ho&&ho.id!==o2.id&&isFree(ho)){ fvPush(); r2.to={k:"o",id:ho.id}; fvTouch(); endTool(o2.id); return }
      var hw=fvWallAt(px,py,20,true); if(hw&&!hw.w.arc){ fvPush(); r2.to={k:"w",id:hw.w.id}; fvTouch(); endTool(o2.id); return }
      if(hw&&hw.w.arc){ fvMsg("Zu Bogenwänden lässt sich noch kein Abstand festlegen. Bitte eine gerade Wand wählen.","bad"); return }
      fvMsg("Bitte auf eine Wand oder ein anderes Gerät tippen.","bad"); return }
  }
  function canvas(){ return g("fvCan") }
  var cv=canvas();
  cv.addEventListener("pointerdown",function(e){ zx.pd[e.pointerId]={x:e.clientX,y:e.clientY,t:Date.now()}; zx.n++; if(zx.n>=2) zx.multi=true });
  cv.addEventListener("pointercancel",function(e){ delete zx.pd[e.pointerId]; zx.n=Math.max(0,zx.n-1); if(!zx.n) zx.multi=false });
  cv.addEventListener("pointerup",function(e){
    var d=zx.pd[e.pointerId]; delete zx.pd[e.pointerId]; zx.n=Math.max(0,zx.n-1); var multi=zx.multi; if(!zx.n) zx.multi=false;
    if(!d||multi||fv.mode!=="zx"||!zx.mode||!fv.f) return;
    if(Math.hypot(e.clientX-d.x,e.clientY-d.y)>8||Date.now()-d.t>700) return;
    var r=cv.getBoundingClientRect(); tap(e.clientX-r.left,e.clientY-r.top);
  });
})();
