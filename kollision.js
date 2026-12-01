/* BauLog: Kollisions- und Mindestabstandsprüfung. Prüft Raumbedarf der Geräte gegen Wände und andere Geräte, den Schwenkbereich gegen Wände und Objekte und den Türflügel-Schwenkbereich. Ergebnis: rote Markierung im Plan und Liste in der Kontrolle. */
(function(){
  "use strict";
  var TOL=20;
  function F(){ return window.fv&&fv.f }
  function isDev(o){ var t=fvT(o.type)||{}; return t.fx==="devl"||!!o.dev }
  function rectOf(o){
    var t=fvT(o.type)||{},w=o.w||t.w||0,d=o.d||t.d||0,r=(o.rot||0)*Math.PI/180,c=Math.cos(r),s=Math.sin(r);
    function W(lx,ly){ return {x:o.x+lx*c-ly*s,y:o.y+lx*s+ly*c} }
    return {c:{x:o.x,y:o.y},w:w,d:d,r:r,cs:c,sn:s,pts:[W(-w/2,-d/2),W(w/2,-d/2),W(w/2,d/2),W(-w/2,d/2)]};
  }
  function toLocal(R,p){ var dx=p.x-R.c.x,dy=p.y-R.c.y; return {x:dx*R.cs+dy*R.sn,y:-dx*R.sn+dy*R.cs} }
  function inRect(R,p,m){ var l=toLocal(R,p); return Math.abs(l.x)<=R.w/2-(m||0)&&Math.abs(l.y)<=R.d/2-(m||0) }
  function segSeg(a,b,c,d){
    var r={x:b.x-a.x,y:b.y-a.y},s={x:d.x-c.x,y:d.y-c.y},den=r.x*s.y-r.y*s.x; if(Math.abs(den)<1e-9) return false;
    var t=((c.x-a.x)*s.y-(c.y-a.y)*s.x)/den,u=((c.x-a.x)*r.y-(c.y-a.y)*r.x)/den; return t>=0&&t<=1&&u>=0&&u<=1;
  }
  function distPtSeg(p,a,b){ var dx=b.x-a.x,dy=b.y-a.y,l2=dx*dx+dy*dy||1e-9,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/l2)); return Math.hypot(p.x-(a.x+t*dx),p.y-(a.y+t*dy)) }
  /* größte Eindringtiefe einer Wandmitte-Linie (Wandfläche = Mitte ± t/2) in das Rechteck */
  function wallPen(R,a,b,half){
    var la=toLocal(R,a),lb=toLocal(R,b),best=0,N=24;
    for(var i=0;i<=N;i++){ var q={x:la.x+(lb.x-la.x)*i/N,y:la.y+(lb.y-la.y)*i/N};
      var dx=R.w/2-Math.abs(q.x),dy=R.d/2-Math.abs(q.y); if(dx>0&&dy>0){ var depth=Math.min(dx,dy)+half; if(depth>best) best=depth } }
    return best;
  }
  function polyRectPen(A,B){ /* Überlappung zweier Rechtecke: kleinste Verschiebung (SAT) */
    var axes=[],min=1e9;
    [A,B].forEach(function(R){ axes.push({x:R.cs,y:R.sn},{x:-R.sn,y:R.cs}) });
    for(var i=0;i<axes.length;i++){ var ax=axes[i],pa=A.pts.map(function(p){return p.x*ax.x+p.y*ax.y}),pb=B.pts.map(function(p){return p.x*ax.x+p.y*ax.y});
      var o=Math.min(Math.max.apply(null,pa),Math.max.apply(null,pb))-Math.max(Math.min.apply(null,pa),Math.min.apply(null,pb)); if(o<=0) return 0; if(o<min) min=o }
    return min;
  }
  function ghostSegs(o){
    var t=fvT(o.type)||{}; if(!t.d2||o.nod2||o.gh===0||!window.FV_D2) return null; var m=FV_D2[t.d2]; if(!m||!m.g||!m.g.length) return null;
    var kx=t.d2s?1:(o.w||t.w)/m.w,ky=t.d2s?1:(o.d||t.d)/m.d,r=(o.rot||0)*Math.PI/180,c=Math.cos(r),s=Math.sin(r),out=[];
    m.g.forEach(function(pl){ for(var i=0;i+3<pl.length;i+=2){ var x1=pl[i]*kx,y1=pl[i+1]*ky,x2=pl[i+2]*kx,y2=pl[i+3]*ky;
      out.push([{x:o.x+x1*c-y1*s,y:o.y+x1*s+y1*c},{x:o.x+x2*c-y2*s,y:o.y+x2*s+y2*c}]) } });
    return out;
  }
  function doorSector(o){
    var w=fvW(o.wall); if(!w) return null; var a=fvN(w.a),b=fvN(w.b),L=Math.hypot(b.x-a.x,b.y-a.y)||1e-9,ux=(b.x-a.x)/L,uy=(b.y-a.y)/L,nx=-uy,ny=ux;
    var dm=fvDoorMeta(o); if(dm.mode!=="swing"&&dm.mode!=="pendel") return null;
    var isg=fvWallInner(w,fvRooms()),sg=dm.open==="out"?-isg:isg,m={x:nx*sg,y:ny*sg},left={x:-m.y,y:m.x},atA=(dm.hinge==="l")===((left.x*ux+left.y*uy)<0);
    var A={x:a.x+ux*o.pos,y:a.y+uy*o.pos},B={x:a.x+ux*(o.pos+o.w),y:a.y+uy*(o.pos+o.w)},pv=atA?A:B,fr=atA?B:A;
    var a0=Math.atan2(m.y,m.x),a1=Math.atan2(fr.y-pv.y,fr.x-pv.x),da=a1-a0; while(da>Math.PI) da-=2*Math.PI; while(da<-Math.PI) da+=2*Math.PI;
    return {pv:pv,r:o.w,a0:a0,da:da};
  }
  function inSector(S,p){ var dx=p.x-S.pv.x,dy=p.y-S.pv.y,rr=Math.hypot(dx,dy); if(rr>S.r||rr<1) return false; var da=Math.atan2(dy,dx)-S.a0; while(da>Math.PI) da-=2*Math.PI; while(da<-Math.PI) da+=2*Math.PI; return S.da>=0?(da>=0&&da<=S.da):(da<=0&&da>=S.da) }
  window.kcRun=function(){
    var f=F(),is=[]; if(!f) return is;
    var objs=(f.objs||[]).filter(function(o){ return fvObjShown(o,f)&&!o.hd }),devs=objs.filter(isDev),walls=f.walls.filter(function(w){ return !w.kind });
    var lab=function(o){ try{ return fvObjLabel(o) }catch(e){ return (fvT(o.type)||{}).n||"Objekt" } };
    devs.forEach(function(o){
      var R=rectOf(o); if(!R.w||!R.d) return;
      walls.forEach(function(w,wi){ var a=fvN(w.a),b=fvN(w.b),half=(w.t||150)/2,pen=wallPen(R,a,b,half)-0; if(pen>TOL) is.push({k:"wall",o:o.id,msg:lab(o)+": Raumbedarf ragt "+fvFmt(pen)+" mm in eine Wand ("+fvFmt(fvLen(w))+" mm lang)",amt:pen}) });
      devs.forEach(function(p){ if(p.id<=o.id) return; var pen=polyRectPen(R,rectOf(p)); if(pen>TOL) is.push({k:"dev",o:o.id,o2:p.id,msg:lab(o)+" und "+lab(p)+": Raumbedarf überlappt um "+fvFmt(pen)+" mm",amt:pen}) });
      var G=ghostSegs(o);
      if(G){ var hitW=0; G.forEach(function(sg){ walls.forEach(function(w){ if(segSeg(sg[0],sg[1],fvN(w.a),fvN(w.b))) hitW++ }) }); if(hitW) is.push({k:"swing",o:o.id,msg:lab(o)+": Schwenkbereich kreuzt eine Wand",amt:hitW});
        objs.forEach(function(p){ if(p===o||isDev(p)||fvT(p.type).wall||fvT(p.type).sym) return; var Rp=rectOf(p); if(!Rp.w||!Rp.d) return; var n=0; G.forEach(function(sg){ if(inRect(Rp,sg[0])||inRect(Rp,sg[1])) n++ }); if(n>2) is.push({k:"swing",o:o.id,o2:p.id,msg:lab(o)+": Schwenkbereich trifft "+lab(p),amt:n}) }) }
    });
    objs.filter(function(o){ return o.type==="door" }).forEach(function(d){
      var S=doorSector(d); if(!S) return;
      devs.concat(objs.filter(function(p){ var t=fvT(p.type)||{}; return !isDev(p)&&!t.wall&&!t.sym&&p.type!=="door"&&t.w })).forEach(function(p){
        var Rp=rectOf(p),hit=false; for(var rr=0.2;rr<=1&&!hit;rr+=0.2) for(var k=0;k<=12&&!hit;k++){ var an=S.a0+S.da*k/12,q={x:S.pv.x+Math.cos(an)*S.r*rr,y:S.pv.y+Math.sin(an)*S.r*rr}; if(inRect(Rp,q,0)) hit=true }
        if(!hit) Rp.pts.forEach(function(pt){ if(inSector(S,pt)) hit=true });
        if(hit) is.push({k:"door",o:p.id,msg:lab(p)+": liegt im Schwenkbereich einer Tür ("+fvFmt(d.w)+" mm)",amt:1,door:d.id});
      });
    });
    return is;
  };
  var KN={wall:"Wand",dev:"Gerät/Gerät",swing:"Schwenkbereich",door:"Tür"};
  function html(){
    var is=kcRun(),on=!!fv.kcOn,h='<div class="edhelp"><b>Kollisions- und Mindestabstandsprüfung</b> · Raumbedarf (Mindestmaß laut Hersteller) gegen Wände und andere Geräte, Schwenkbereich gegen Wände und Objekte, Türflügel. Toleranz '+TOL+' mm.</div>';
    h+='<div class="row"><label class="snap"><input type="checkbox" id="kcOn"'+(on?' checked':'')+'> Rot im Plan markieren</label><span class="help" style="margin:0">'+(is.length?'<b style="color:#b00020">'+is.length+' Hinweis'+(is.length>1?'e':'')+'</b>':'<b style="color:#0b7a43">Keine Konflikte gefunden</b>')+'</span></div>';
    if(is.length) h+='<div style="max-height:22vh;overflow:auto"><table class="fvtab">'+is.map(function(i){ return '<tr><td>'+KN[i.k]+'</td><td>'+esc(i.msg)+'</td><td><button type="button" class="small" data-a="kcGo" data-o="'+i.o+'">anzeigen</button></td></tr>' }).join("")+'</table></div>';
    h+='<div class="help">Hinweis: Der grüne Raumbedarf ist das Herstellermindestmaß. Der Schwenkbereich wird nur bei Geräten mit Zeichnung geprüft; Wände werden mit ihrer Dicke gerechnet.</div>';
    return h;
  }
  var _ph=window.fvPanelHtml;
  window.fvPanelHtml=function(){
    var h=_ph.apply(this,arguments);
    if(window.fv&&fv.f&&fv.panel==="check"){ var m='<div class="row"><button type="button" data-a="panelOff">Schließen</button></div>'; var i=h.lastIndexOf(m); h=i>=0?h.slice(0,i)+html()+h.slice(i):h+html() }
    return h;
  };
  document.addEventListener("change",function(e){ if(e.target&&e.target.id==="kcOn"&&fv.f){ fv.kcOn=e.target.checked; fvDraw() } });
  document.addEventListener("click",function(e){ var b=e.target.closest&&e.target.closest("#fvPanel [data-a=kcGo]"); if(!b||!fv.f) return; var o=fvO(+b.getAttribute("data-o")); if(!o) return; fv.kcOn=true; var z=fvStage(); fv.tx=fv.tx+(z.w/2-fvScr(o).x); fv.ty=fv.ty+(z.h/3-fvScr(o).y); fvDraw() });
  var _pp=window.fvPaintPlan;
  window.fvPaintPlan=function(x,view,W,H,o){
    _pp.apply(this,arguments);
    if(!o||!o.grid||!window.fv||!fv.f||!fv.kcOn) return;
    var is=kcRun(),ids={}; is.forEach(function(i){ ids[i.o]=(ids[i.o]||0)+1; if(i.o2) ids[i.o2]=(ids[i.o2]||0)+1 });
    var s=view.s,P=function(p){return {x:p.x*s+view.tx,y:p.y*s+view.ty}};
    x.save(); x.strokeStyle="#d50000"; x.fillStyle="rgba(213,0,0,.10)"; x.lineWidth=3;
    Object.keys(ids).forEach(function(id){ var ob=fvO(+id); if(!ob) return; var R=rectOf(ob); x.beginPath(); R.pts.forEach(function(q,i){ var p=P(q); if(i) x.lineTo(p.x,p.y); else x.moveTo(p.x,p.y) }); x.closePath(); x.fill(); x.stroke();
      var c=P(R.c); x.fillStyle="#d50000"; x.beginPath(); x.arc(c.x,c.y-0,10,0,7); x.fill(); x.fillStyle="#fff"; x.font="700 13px system-ui,Arial,sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.fillText("!",c.x,c.y+1); x.fillStyle="rgba(213,0,0,.10)" });
    x.restore();
  };
})();
