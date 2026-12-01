/* BauLog: Rohrleitungen (Saug-, Abluft-, Druckluft-, Wasserleitungen …) als Linienzug mit 90°- und 45°-Bögen. Nennweite (DN), Linienart und Strichstärke wählbar; Abzweige mit anderem Querschnitt werden als Verjüngung mit Beschriftung gezeigt. */
(function(){
  "use strict";
  var ART={saug:{n:"Saugleitung",c:"#7a3fb0"},abl:{n:"Abluftleitung",c:"#00838f"},dl:{n:"Druckluftleitung",c:"#1565c0"},kw:{n:"Kaltwasser",c:"#0277bd"},ww:{n:"Warmwasser",c:"#c62828"},abw:{n:"Abwasser",c:"#7b4a12"},lr:{n:"Leerrohr",c:"#455a64"},so:{n:"Sonstige Leitung",c:"#555555"}};
  var DNS=[16,20,25,30,32,40,50,63,70,75,100,110,125,160];
  var STY={solid:["durchgezogen",[]],dash:["gestrichelt",[9,5]],dot:["gepunktet",[1.5,4.5]],dd:["Strich-Punkt",[10,4,2,4]]};
  var LWF={"0.7":"schmal","1":"normal","1.4":"kräftig","1.9":"extra kräftig"};
  var P={on:false,sub:"draw",cur:null,ang:"90",dn:50,art:"saug",st:"solid",sel:null,split:false,splitDn:30,hover:null};
  function F(){ return fv.f }
  function pipes(){ var f=F(); return f?(f.pipes||[]):[] }
  function pid(){ var f=F(); f.pipid=f.pipid||1; return f.pipid++ }
  function pipe(id){ return pipes().filter(function(p){ return p.id===id })[0] }
  function lwpx(dn,fs){ var f=F(); return (1.5+dn*0.08)*(+(f&&f.pipeLw)||1)*((fs||13)/13) }
  function r10(v){ return Math.round(v/10)*10 }
  function esc2(t){ return String(t==null?"":t).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]}) }
  /* ---------- Geometrie ---------- */
  function constrain(L,T,ang){
    var dx=T.x-L.x,dy=T.y-L.y;
    if(ang==="frei") return {x:r10(T.x),y:r10(T.y)};
    var st=(ang==="90"?90:45)*Math.PI/180,k=Math.round(Math.atan2(dy,dx)/st),th=k*st,c=Math.cos(th),s=Math.sin(th),len=Math.max(10,r10(dx*c+dy*s));
    return {x:Math.round(L.x+len*c),y:Math.round(L.y+len*s)};
  }
  function segDist(p,a,b){ var dx=b.x-a.x,dy=b.y-a.y,l2=dx*dx+dy*dy,t=l2?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/l2)):0,q={x:a.x+dx*t,y:a.y+dy*t}; return {d:Math.hypot(p.x-q.x,p.y-q.y),q:q,t:t} }
  function snapPipe(w,tol,skip){
    var best=null; pipes().forEach(function(p){ if(skip&&p.id===skip) return;
      p.pts.forEach(function(v){ var d=Math.hypot(w.x-v.x,w.y-v.y); if(d<tol&&(!best||d<best.d-1e-6||(best.seg&&d<best.d+tol*0.3))) best={d:d,q:{x:v.x,y:v.y},p:p,seg:false} });
      if(best&&!best.seg&&best.d<tol*0.6) return;
      for(var i=0;i<p.pts.length-1;i++){ var r=segDist(w,p.pts[i],p.pts[i+1]); if(r.d<tol&&(!best||r.d<best.d-1e-6)&&!(best&&!best.seg&&best.d<tol*0.7)) best={d:r.d,q:{x:Math.round(r.q.x),y:Math.round(r.q.y)},p:p,seg:true} }
    }); return best }
  function tolW(){ return 14/fv.s }
  /* ---------- Ergebnis eines Taps ---------- */
  function tap(px,py){
    var w=fvWorld(px,py),f=F(); f.pipes=f.pipes||[];
    if(P.sub==="edit"){
      if(P.split&&P.sel){ var sp=pipe(P.sel); if(sp){ var tol=tolW()*1.2,vi=-1,bd=1e12; sp.pts.forEach(function(v,i){ var d=Math.hypot(w.x-v.x,w.y-v.y); if(d<tol&&d<bd){ bd=d; vi=i } });
          if(vi>0&&vi<sp.pts.length-1){ splitAt(sp,vi,P.splitDn); P.split=false; fvRenderPanel(); fvDraw(); fvMsg("Querschnitt ab diesem Punkt geändert.","ok") } else fvMsg("Tippe genau auf einen Knickpunkt der markierten Leitung (nicht auf Anfang/Ende).","bad"); return } }
      var best=null,tl=tolW(); f.pipes.forEach(function(p){ for(var i=0;i<p.pts.length-1;i++){ var r=segDist(w,p.pts[i],p.pts[i+1]); if(r.d<tl&&(!best||r.d<best.d)) best={d:r.d,p:p} } });
      P.sel=best?best.p.id:null; P.split=false; fvRenderPanel(); fvDraw(); return }
    /* Zeichnen */
    var sn=snapPipe(w,tolW(),null);
    if(!P.cur){
      var st=sn?sn.q:{x:r10(w.x),y:r10(w.y)}; P.cur={pts:[st],from:sn?{p:sn.p.id,x:st.x,y:st.y}:null}; fvRenderPanel(); fvDraw(); return }
    var L=P.cur.pts[P.cur.pts.length-1],T=sn?sn.q:constrain(L,w,P.ang);
    if(sn&&P.ang!=="frei"){ /* Ende auf einer fremden Leitung: Punkt dort setzen, Leitung beenden */ }
    if(Math.hypot(T.x-L.x,T.y-L.y)<5) return;
    P.cur.pts.push(T);
    if(sn){ P.cur.to={p:sn.p.id,x:T.x,y:T.y}; finish() } else { fvRenderPanel(); fvDraw() }
  }
  function finish(){
    var c=P.cur; P.cur=null; P.hover=null; if(!c||c.pts.length<2){ fvRenderPanel(); fvDraw(); return }
    fvPush(); var f=F(); f.pipes=f.pipes||[]; var q={id:pid(),pts:c.pts,dn:P.dn,art:P.art,st:P.st}; if(c.from) q.from=c.from; if(c.to) q.to=c.to; f.pipes.push(q); fvTouch(); P.sel=q.id; fvRenderPanel(); fvDraw()
  }
  function reassign(orig,A,B){ pipes().forEach(function(p){ ["from","to"].forEach(function(k){ var j=p[k]; if(!j||j.p!==orig.id) return; var da=1e12,db=1e12,pt={x:j.x,y:j.y}; for(var i=0;i<A.pts.length-1;i++) da=Math.min(da,segDist(pt,A.pts[i],A.pts[i+1]).d); for(var i2=0;i2<B.pts.length-1;i2++) db=Math.min(db,segDist(pt,B.pts[i2],B.pts[i2+1]).d); j.p=da<=db?A.id:B.id }) }) }
  function splitAt(p,i,dn){
    fvPush(); var f=F(),A=p,B={id:pid(),pts:p.pts.slice(i),dn:dn,art:p.art,st:p.st},pivot=p.pts[i];
    B.from={p:A.id,x:pivot.x,y:pivot.y}; if(p.to){ B.to=p.to; delete A.to }
    A.pts=p.pts.slice(0,i+1); f.pipes.push(B); reassign(A,A,B); fvTouch(); P.sel=B.id }
  /* ---------- Zeichnen ---------- */
  function path(x,q,r){ x.beginPath(); x.moveTo(q[0].x,q[0].y); for(var i=1;i<q.length-1;i++){ var rr=Math.min(r,Math.hypot(q[i].x-q[i-1].x,q[i].y-q[i-1].y)/2,Math.hypot(q[i+1].x-q[i].x,q[i+1].y-q[i].y)/2); x.arcTo(q[i].x,q[i].y,q[i+1].x,q[i+1].y,rr) } x.lineTo(q[q.length-1].x,q[q.length-1].y) }
  function drawPipe(x,p,P2,s,fs,sel){
    var q=p.pts.map(P2),lw=lwpx(p.dn,fs),col=(ART[p.art]||ART.so).c,dsh=(STY[p.st]||STY.solid)[1];
    if(sel){ x.save(); x.strokeStyle="#ffb020"; x.lineWidth=lw+7; x.lineCap="round"; x.lineJoin="round"; path(x,q,lw*1.6); x.stroke(); x.restore() }
    x.save(); x.strokeStyle=col; x.lineWidth=lw; x.lineCap=dsh.length?"butt":"round"; x.lineJoin="round"; x.setLineDash(dsh.map(function(v){ return v*Math.max(lw,2.2)/2.2 })); path(x,q,lw*1.6); x.stroke(); x.setLineDash([]); x.restore();
    /* Beschriftung: längste Strecke */
    var bi=0,bl=0; for(var i=0;i<q.length-1;i++){ var l=Math.hypot(q[i+1].x-q[i].x,q[i+1].y-q[i].y); if(l>bl){ bl=l; bi=i } }
    var t="DN "+p.dn; x.save(); x.font="700 "+fs*0.8+"px system-ui,Arial,sans-serif"; var tw=x.measureText(t).width;
    if(bl>tw+16){ var mx=(q[bi].x+q[bi+1].x)/2,my=(q[bi].y+q[bi+1].y)/2,ang=Math.atan2(q[bi+1].y-q[bi].y,q[bi+1].x-q[bi].x); if(ang>Math.PI/2||ang<=-Math.PI/2) ang+=Math.PI;
      x.translate(mx,my); x.rotate(ang); x.textAlign="center"; x.textBaseline="middle"; x.lineWidth=3.5; x.strokeStyle="rgba(255,255,255,.95)"; x.lineJoin="round"; var oy=-(lw/2+fs*0.55); x.strokeText(t,0,oy); x.fillStyle=col; x.fillText(t,0,oy) }
    x.restore();
  }
  function junctions(x,P2,s,fs){
    pipes().forEach(function(p){
      [["from",0],["to",p.pts.length-1]].forEach(function(kk){ var j=p[kk[0]]; if(!j) return; var h=pipe(j.p); var c=P2({x:j.x,y:j.y}),lw=lwpx(p.dn,fs),col=(ART[p.art]||ART.so).c;
        x.save(); x.fillStyle=col; x.beginPath(); x.arc(c.x,c.y,Math.max(lw*0.8,2.5),0,7); x.fill();
        if(h&&h.dn!==p.dn){ /* Verjüngung / Erweiterung: kleiner Kegel entlang des Abzweigs */
          var a=P2(p.pts[kk[1]]),b=P2(p.pts[kk[1]===0?1:p.pts.length-2]),L=Math.hypot(b.x-a.x,b.y-a.y)||1,ux=(b.x-a.x)/L,uy=(b.y-a.y)/L,nx=-uy,ny=ux,w1=lwpx(h.dn,fs)/2,w2=lw/2,len=Math.min(L*0.4,Math.max(w1,w2)*3.2);
          x.fillStyle="#fff"; x.strokeStyle=col; x.lineWidth=1.4; x.beginPath(); x.moveTo(c.x+nx*w1,c.y+ny*w1); x.lineTo(c.x+ux*len+nx*w2,c.y+uy*len+ny*w2); x.lineTo(c.x+ux*len-nx*w2,c.y+uy*len-ny*w2); x.lineTo(c.x-nx*w1,c.y-ny*w1); x.closePath(); x.fill(); x.stroke();
          var tx=c.x+ux*len*0.5+nx*(w1+fs*0.75),ty=c.y+uy*len*0.5+ny*(w1+fs*0.75),tt="DN "+p.dn+" → "+h.dn; x.font="700 "+fs*0.72+"px system-ui,Arial,sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.lineWidth=3; x.strokeStyle="rgba(255,255,255,.95)"; x.strokeText(tt,tx,ty); x.fillStyle=col; x.fillText(tt,tx,ty) }
        x.restore() })
    });
    /* Querschnittswechsel innerhalb eines Strangs (aufgeteilte Leitung): gleiche Art, anderer DN, Anfang liegt am Ende der vorherigen */
  }
  var _pp=window.fvPaintPlan;
  window.fvPaintPlan=function(x,view,W,H,o){
    _pp.apply(this,arguments); var f=window.fv&&fv.f; if(!f) return; var list=f.pipes||[]; if(!list.length&&!(P.on&&P.cur)) return;
    var s=view.s,fs=(o&&o.fs)||13,P2=function(p){ return {x:p.x*s+view.tx,y:p.y*s+view.ty} },selId=(o&&o.sel===undefined&&P.on)?P.sel:null;
    list.forEach(function(p){ drawPipe(x,p,P2,s,fs,P.on&&P.sel===p.id&&!(o&&o.export)) }); junctions(x,P2,s,fs);
    if(P.on&&P.cur){ var c=P.cur,q=c.pts.slice(); if(P.hover) q.push(P.hover); var q2=q.map(P2),lw=lwpx(P.dn,fs),col=(ART[P.art]||ART.so).c;
      x.save(); x.strokeStyle=col; x.globalAlpha=.8; x.lineWidth=lw; x.lineCap="round"; x.lineJoin="round"; x.setLineDash(((STY[P.st]||STY.solid)[1]).map(function(v){ return v*Math.max(lw,2.2)/2.2 })); if(q2.length>1){ path(x,q2,lw*1.6); x.stroke() }
      x.setLineDash([]); x.fillStyle="#e07b00"; c.pts.forEach(function(v){ var z=P2(v); x.beginPath(); x.arc(z.x,z.y,4.5,0,7); x.fill() });
      if(P.hover&&c.pts.length){ var a=c.pts[c.pts.length-1],len=Math.round(Math.hypot(P.hover.x-a.x,P.hover.y-a.y)),m=P2({x:(a.x+P.hover.x)/2,y:(a.y+P.hover.y)/2}); x.font="700 "+fs*0.85+"px system-ui,Arial,sans-serif"; x.textAlign="center"; x.textBaseline="bottom"; x.lineWidth=3.5; x.strokeStyle="#fff"; x.strokeText(len+" mm",m.x,m.y-lw); x.fillStyle="#e07b00"; x.fillText(len+" mm",m.x,m.y-lw) }
      x.restore() }
  };
  window.pipeLegend=function(f){
    var used={},out=[]; (f.pipes||[]).forEach(function(p){ var k=p.art; used[k]=used[k]||{st:{}}; used[k].st[p.st]=(used[k].st[p.st]||0)+1 });
    Object.keys(used).forEach(function(k){ var st=Object.keys(used[k].st).sort(function(a,b){ return used[k].st[b]-used[k].st[a] })[0]; out.push({k:"run",c:(ART[k]||ART.so).c,d:(STY[st]||STY.solid)[1].map(function(v){ return v*1.4 }),t:(ART[k]||ART.so).n+" (DN = Nennweite in mm, dickere Linie = größerer Querschnitt, Kegel = Querschnittswechsel)"}) });
    return out };
  /* ---------- Bedienfeld ---------- */
  function sel(id,label,opts,val){ return '<label class="snap">'+label+' <select id="'+id+'">'+opts.map(function(o){ return '<option value="'+o[0]+'"'+(String(o[0])===String(val)?' selected':'')+'>'+esc2(o[1])+'</option>' }).join("")+'</select></label>' }
  function dnOpts(){ return DNS.map(function(d){ return [d,"DN "+d] }) }
  function artOpts(){ return Object.keys(ART).map(function(k){ return [k,ART[k].n] }) }
  function styOpts(){ return Object.keys(STY).map(function(k){ return [k,STY[k][0]] }) }
  function tb(a,t,on,extra){ return '<button type="button" data-a="'+a+'" aria-pressed="'+(on?"true":"false")+'"'+(extra||"")+'>'+t+'</button>' }
  function panel(){
    var f=F(),h='<div class="row">'+tb("pnSub:draw","Zeichnen",P.sub==="draw")+tb("pnSub:edit","Bearbeiten / Löschen",P.sub==="edit")+'<button type="button" data-a="pnEnd">Rohr-Werkzeug beenden</button></div>';
    if(P.sub==="draw"){
      h+='<div class="edhelp"><b>Rohrleitung zeichnen</b> · '+(P.cur?'Tippe den nächsten Punkt. Die Richtung rastet nach „Winkel“ ein, die Länge folgt dem Finger (auf 10 mm gerundet). Ende auf einer vorhandenen Leitung = Abzweig, die Leitung ist dann fertig. Sonst „Fertig“ drücken.':'Tippe den Startpunkt. Auf einer vorhandenen Leitung tippen = Abzweig von dieser Leitung (Querschnittswechsel wird angezeigt).')+'</div>';
      h+='<div class="row">'+sel("pnArt","Art",artOpts(),P.art)+sel("pnDn","Querschnitt",dnOpts(),P.dn)+sel("pnSt","Linie",styOpts(),P.st)+'</div>';
      h+='<div class="row"><span class="help" style="margin:0">Winkel (auch während des Zeichnens umstellbar):</span>'+tb("pnAng:90","90°",P.ang==="90")+tb("pnAng:45","45° und 90°",P.ang==="45")+tb("pnAng:frei","frei",P.ang==="frei")+'</div>';
      h+='<div class="row"><button type="button" class="primary" data-a="pnFin"'+(P.cur&&P.cur.pts.length>1?'':' disabled')+'>Fertig</button><button type="button" data-a="pnBack"'+(P.cur&&P.cur.pts.length>0?'':' disabled')+'>Letzten Punkt zurück</button><button type="button" data-a="pnCancel"'+(P.cur?'':' disabled')+'>Abbrechen</button></div>';
    }else{
      var p=P.sel?pipe(P.sel):null;
      if(!p) h+='<div class="edhelp"><b>Bearbeiten</b> · Tippe auf eine Leitung, um sie zu markieren.</div>';
      else{ var len=0; for(var i=0;i<p.pts.length-1;i++) len+=Math.hypot(p.pts[i+1].x-p.pts[i].x,p.pts[i+1].y-p.pts[i].y);
        h+='<div class="edhelp"><b>'+esc2((ART[p.art]||ART.so).n)+' DN '+p.dn+'</b> · Länge '+fvFmt(Math.round(len))+' mm (Summe der Strecken, ohne Bogenzuschlag)</div>';
        h+='<div class="row">'+sel("pnEArt","Art",artOpts(),p.art)+sel("pnEDn","Querschnitt",dnOpts(),p.dn)+sel("pnESt","Linie",styOpts(),p.st)+'</div>';
        h+='<div class="row">'+(P.split?sel("pnSDn","Neuer Querschnitt",dnOpts(),P.splitDn)+'<span class="help" style="margin:0">Tippe jetzt auf den Knickpunkt, ab dem der neue Querschnitt gilt.</span><button type="button" data-a="pnSplitX">Abbrechen</button>':'<button type="button" data-a="pnSplit">Ab einem Punkt anderer Querschnitt …</button>')+'<button type="button" data-a="pnDel" style="color:#b00020">Leitung löschen</button></div>' }
    }
    h+='<div class="row">'+sel("pnLw","Strichstärke aller Leitungen",Object.keys(LWF).map(function(k){ return [k,LWF[k]] }),String(f.pipeLw||1))+'</div>';
    return h+'<div class="help" id="fvMsg" style="margin:0"></div>';
  }
  var _ph=window.fvPanelHtml;
  window.fvPanelHtml=function(){ if(P.on&&window.fv&&fv.f&&fv.mode==="zx") return panel(); return _ph.apply(this,arguments) };
  function redraw(){ fvRenderPanel(); fvDraw() }
  function setOn(v){
    P.on=v; P.cur=null; P.sel=null; P.split=false; P.hover=null; var b=document.getElementById("fvPipeB"); if(b) b.setAttribute("aria-pressed",v?"true":"false");
    if(v){ if(window.zxTool) zxTool("pipe",null); else fvMode("zx"); if(window.zx||true){ try{ } catch(e){} } fvRenderPanel() } else { if(fv.mode==="zx") { if(window.zxEndTool) zxEndTool(null); else fvMode("sel") } fvRenderPanel() } fvDraw() }
  (function(){ var s=document.getElementById("fvSel"); if(!s||document.getElementById("fvPipeB")) return; var b=document.createElement("button"); b.id="fvPipeB"; b.type="button"; b.className="tool"; b.setAttribute("aria-pressed","false"); b.textContent="Rohr"; var ref=document.getElementById("fvAreaB")||s; ref.parentNode.insertBefore(b,ref.nextSibling); b.addEventListener("click",function(){ if(!fv.f) return; setOn(!P.on) }) })();
  /* Werkzeugwechsel beendet das Rohr-Werkzeug */
  document.addEventListener("click",function(e){ var b=e.target.closest&&e.target.closest(".edtools button"); if(!b||b.id==="fvPipeB"||!P.on) return; P.on=false; P.cur=null; P.split=false; var pb=document.getElementById("fvPipeB"); if(pb) pb.setAttribute("aria-pressed","false") },true);
  /* Fingereingabe: Tippen setzt Punkte, Ziehen/Zoomen bleibt Verschieben/Zoomen (Modus „zx“ übernimmt das) */
  var cv=document.getElementById("fvCan"),pd={},n=0,multi=false;
  cv.addEventListener("pointerdown",function(e){ pd[e.pointerId]={x:e.clientX,y:e.clientY,t:Date.now()}; n++; if(n>=2) multi=true });
  cv.addEventListener("pointercancel",function(e){ delete pd[e.pointerId]; n=Math.max(0,n-1); if(!n) multi=false });
  cv.addEventListener("pointermove",function(e){
    if(!P.on||P.sub!=="draw"||!P.cur||e.pointerType!=="mouse"||e.buttons) return; var r=cv.getBoundingClientRect(),w=fvWorld(e.clientX-r.left,e.clientY-r.top),L=P.cur.pts[P.cur.pts.length-1]; P.hover=constrain(L,w,P.ang); fvDraw() });
  cv.addEventListener("pointerup",function(e){
    var d=pd[e.pointerId]; delete pd[e.pointerId]; n=Math.max(0,n-1); var mu=multi; if(!n) multi=false;
    if(!d||mu||!P.on||fv.mode!=="zx"||!fv.f) return; if(Math.hypot(e.clientX-d.x,e.clientY-d.y)>8||Date.now()-d.t>700) return;
    var r=cv.getBoundingClientRect(); tap(e.clientX-r.left,e.clientY-r.top) });
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("#fvPanel [data-a^=pn]"); if(!b||!fv.f) return; var a=b.getAttribute("data-a"),pp=a.split(":");
    if(pp[0]==="pnSub"){ P.sub=pp[1]; P.cur=null; P.sel=null; P.split=false; P.hover=null; redraw() }
    else if(pp[0]==="pnAng"){ P.ang=pp[1]; P.hover=null; redraw() }
    else if(a==="pnFin"){ finish() }
    else if(a==="pnBack"&&P.cur){ P.cur.pts.pop(); if(!P.cur.pts.length) P.cur=null; P.hover=null; redraw() }
    else if(a==="pnCancel"){ P.cur=null; P.hover=null; redraw() }
    else if(a==="pnEnd"){ setOn(false) }
    else if(a==="pnSplit"){ P.split=true; redraw() } else if(a==="pnSplitX"){ P.split=false; redraw() }
    else if(a==="pnDel"&&P.sel){ fvPush(); var id=P.sel; F().pipes=pipes().filter(function(p){ return p.id!==id }); pipes().forEach(function(p){ if(p.from&&p.from.p===id) delete p.from; if(p.to&&p.to.p===id) delete p.to }); P.sel=null; fvTouch(); redraw() }
  });
  document.addEventListener("change",function(e){
    var t=e.target,id=t&&t.id||""; if(!/^pn/.test(id)||!fv.f) return;
    if(id==="pnArt") P.art=t.value; else if(id==="pnDn") P.dn=+t.value; else if(id==="pnSt") P.st=t.value; else if(id==="pnSDn") P.splitDn=+t.value;
    else if(id==="pnLw"){ fvPush(); fv.f.pipeLw=+t.value; fvTouch() }
    else if(/^pnE/.test(id)&&P.sel){ var p=pipe(P.sel); if(!p) return; fvPush(); if(id==="pnEArt") p.art=t.value; else if(id==="pnEDn") p.dn=+t.value; else p.st=t.value; fvTouch() }
    redraw();
  });
  window.rohrP=P; window.rohrTap=tap; window.rohrFinish=finish; window.rohrConstrain=constrain;
})();
