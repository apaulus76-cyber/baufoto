/* BauLog: Deckenspiegel für Rasterdecken (z. B. Odenwald/OWA Mineralplatten 600×600, 625×625, 1200×600, 1250×625). Das Raster wird an den Raum angepasst, die Ausrichtung ist frei verschiebbar; Randplatten und Randmaße werden gezeigt. */
(function(){
  "use strict";
  var FM={"625x625":[625,625],"600x600":[600,600],"1250x625":[1250,625],"1200x600":[1200,600],"2000x312":[2000,312.5],"1250x312":[1250,312.5]};
  var FN={"625x625":"625 × 625","600x600":"600 × 600","1250x625":"1250 × 625","1200x600":"1200 × 600","2000x312":"2000 × 312,5 (Langfeld)","1250x312":"1250 × 312,5"};
  var AL={mitte:"Platte mittig im Raum (symmetrische Randplatten)",fuge:"Fuge mittig im Raum",ecke:"Raster beginnt an der Raumecke (links oben)"};
  function room(key){ return fvRooms().filter(function(r){ return r.key===key })[0] }
  function DS(key,mk){ var rs=fv.f.rooms=fv.f.rooms||{}; var d=rs[key]=rs[key]||{}; if(!d.ds&&mk) d.ds={on:0,fm:"625x625",al:"mitte",ox:0,oy:0,rot:0}; return d.ds }
  function poly(r){ return r.nodes.map(function(k){ var p=fvN(k); return {x:p.x,y:p.y} }) }
  function inPoly(P,x,y){ var c=false; for(var i=0,j=P.length-1;i<P.length;j=i++){ if(((P[i].y>y)!==(P[j].y>y))&&(x<(P[j].x-P[i].x)*(y-P[i].y)/(P[j].y-P[i].y)+P[i].x)) c=!c } return c }
  function geo(r,d){
    var P=poly(r),x0=1e12,y0=1e12,x1=-1e12,y1=-1e12; P.forEach(function(p){ x0=Math.min(x0,p.x);y0=Math.min(y0,p.y);x1=Math.max(x1,p.x);y1=Math.max(y1,p.y) });
    var m=FM[d.fm]||FM["625x625"],mw=d.rot?m[1]:m[0],mh=d.rot?m[0]:m[1],cx=(x0+x1)/2,cy=(y0+y1)/2;
    function org(a,c,x0_,mod){ return d.al==="ecke"?x0_:(d.al==="fuge"?c:c-mod/2) }
    var ax=org(0,cx,x0,mw)+(d.ox||0),ay=org(0,cy,y0,mh)+(d.oy||0);
    return {P:P,x0:x0,y0:y0,x1:x1,y1:y1,mw:mw,mh:mh,ax:ax,ay:ay};
  }
  function lines(a,mod,lo,hi){ var k0=Math.ceil((lo-a)/mod),out=[]; for(var k=k0;a+k*mod<=hi+1e-6;k++) out.push(a+k*mod); return out }
  function stats(G){
    var xs=lines(G.ax,G.mw,G.x0-G.mw,G.x1+G.mw),ys=lines(G.ay,G.mh,G.y0-G.mh,G.y1+G.mh),full=0,cut=0,area=0;
    for(var i=0;i<xs.length-1;i++) for(var j=0;j<ys.length-1;j++){ var ax=xs[i],bx=xs[i+1],ay=ys[j],by=ys[j+1];
      var pts=[[ax,ay],[bx,ay],[bx,by],[ax,by]],ins=pts.filter(function(q){ return inPoly(G.P,q[0],q[1]) }).length,cin=inPoly(G.P,(ax+bx)/2,(ay+by)/2);
      /* Stichprobe 5×5: Anteil der Platte im Raum */
      var hit=0,N=5; for(var u=0;u<N;u++) for(var v=0;v<N;v++) if(inPoly(G.P,ax+(bx-ax)*(u+0.5)/N,ay+(by-ay)*(v+0.5)/N)) hit++;
      if(hit===0&&!cin) continue; if(hit===N*N&&ins===4) full++; else cut++; area+=hit/(N*N)*(bx-ax)*(by-ay) }
    function first(a,mod,lo){ var l=lines(a,mod,lo,lo+mod)[0]; return l-lo }
    function last(a,mod,hi){ var k=Math.floor((hi-a)/mod); return hi-(a+k*mod) }
    var wl=first(G.ax,G.mw,G.x0),wr=last(G.ax,G.mw,G.x1),wt=first(G.ay,G.mh,G.y0),wb=last(G.ay,G.mh,G.y1);
    return {full:full,cut:cut,wl:wl<1?G.mw:wl,wr:wr<1?G.mw:wr,wt:wt<1?G.mh:wt,wb:wb<1?G.mh:wb};
  }
  window.dsGrid=geo;
  window.dsStats=function(key){ var r=room(key),d=r&&DS(key,false); return r&&d?stats(geo(r,d)):null };
  /* ---------- Zeichnen ---------- */
  var _pp=window.fvPaintPlan;
  window.fvPaintPlan=function(x,view,W,H,o){
    _pp.apply(this,arguments);
    if(!window.fv||!fv.f||!fv.f.rooms) return;
    var s=view.s,fs=(o&&o.fs)||13,P=function(p){return {x:p.x*s+view.tx,y:p.y*s+view.ty}};
    fvRooms().forEach(function(r){
      var d=(fv.f.rooms[r.key]||{}).ds; if(!d||!d.on) return; var G=geo(r,d),st=stats(G);
      x.save(); x.beginPath(); G.P.forEach(function(p,i){ var q=P(p); if(i) x.lineTo(q.x,q.y); else x.moveTo(q.x,q.y) }); x.closePath(); x.clip();
      var xs=lines(G.ax,G.mw,G.x0-G.mw,G.x1+G.mw),ys=lines(G.ay,G.mh,G.y0-G.mh,G.y1+G.mh);
      /* Randplatten leicht einfärben */
      x.fillStyle="rgba(255,170,60,.16)";
      for(var i=0;i<xs.length-1;i++) for(var j=0;j<ys.length-1;j++){ var ax=xs[i],bx=xs[i+1],ay=ys[j],by=ys[j+1]; var inside=[[ax,ay],[bx,ay],[bx,by],[ax,by]].every(function(q){ return inPoly(G.P,q[0],q[1]) });
        var mid=inPoly(G.P,(ax+bx)/2,(ay+by)/2); if(!inside&&mid){ var a=P({x:ax,y:ay}),b=P({x:bx,y:by}); x.fillRect(a.x,a.y,b.x-a.x,b.y-a.y) } }
      x.strokeStyle="#6b5aa6"; x.lineWidth=Math.max(0.8,Math.min(1.6,s*2)); x.setLineDash([]); x.beginPath();
      xs.forEach(function(v){ var a=P({x:v,y:G.y0-G.mh}),b=P({x:v,y:G.y1+G.mh}); x.moveTo(a.x,a.y); x.lineTo(b.x,b.y) });
      ys.forEach(function(v){ var a=P({x:G.x0-G.mw,y:v}),b=P({x:G.x1+G.mw,y:v}); x.moveTo(a.x,a.y); x.lineTo(b.x,b.y) });
      x.globalAlpha=0.75; x.stroke(); x.globalAlpha=1; x.restore();
      /* Randmaße (mm) an den vier Raumseiten */
      x.save(); x.font="700 "+fs*0.85+"px system-ui,Arial,sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.lineWidth=3; x.strokeStyle="rgba(255,255,255,.95)"; x.fillStyle="#4b3d8a";
      function lab(t,px,py,warn){ x.fillStyle=warn?"#c62828":"#4b3d8a"; x.strokeText(t,px,py); x.fillText(t,px,py) }
      var cx=(G.x0+G.x1)/2,cy=(G.y0+G.y1)/2,inset=fs*1.2;
      var pl=P({x:G.x0,y:cy}),pr=P({x:G.x1,y:cy}),pt=P({x:cx,y:G.y0}),pb=P({x:cx,y:G.y1});
      lab(fvFmt(st.wl),pl.x+inset,pl.y,st.wl<150); lab(fvFmt(st.wr),pr.x-inset,pr.y,st.wr<150); lab(fvFmt(st.wt),pt.x,pt.y+inset,st.wt<150); lab(fvFmt(st.wb),pb.x,pb.y-inset,st.wb<150);
      x.restore();
    });
  };
  /* ---------- Bedienfeld (Raum antippen) ---------- */
  function esc2(t){ return String(t==null?"":t).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]}) }
  function html(key){
    var d=DS(key,false)||{on:0,fm:"625x625",al:"mitte",ox:0,oy:0,rot:0};
    var h='<div class="edhelp"><b>Deckenspiegel (Rasterdecke)</b> · Raster an den Raum angepasst, Randplatten orange, Randmaße in mm an den Raumseiten.</div><div class="row"><label class="snap"><input type="checkbox" id="dsOn"'+(d.on?' checked':'')+'> Deckenspiegel zeigen</label><label class="snap">Plattenformat <select id="dsFm">'+Object.keys(FN).map(function(k){ return '<option value="'+k+'"'+(d.fm===k?' selected':'')+'>'+FN[k]+'</option>' }).join("")+'</select></label><label class="snap"><input type="checkbox" id="dsRot"'+(d.rot?' checked':'')+'> Raster um 90° drehen</label></div>';
    h+='<div class="row"><label class="snap">Ausrichtung <select id="dsAl">'+Object.keys(AL).map(function(k){ return '<option value="'+k+'"'+(d.al===k?' selected':'')+'>'+AL[k]+'</option>' }).join("")+'</select></label></div>';
    h+='<div class="row"><label class="snap">Verschiebung X (mm) <input type="text" id="dsOx" inputmode="decimal" value="'+fvFmt(d.ox||0)+'" style="width:76px;min-height:34px;font-size:16px"></label><label class="snap">Y (mm) <input type="text" id="dsOy" inputmode="decimal" value="'+fvFmt(d.oy||0)+'" style="width:76px;min-height:34px;font-size:16px"></label></div>';
    h+='<div class="row"><span class="help" style="margin:0">Raster schieben:</span><button type="button" data-a="dsN" data-dx="-50" data-dy="0">← 50</button><button type="button" data-a="dsN" data-dx="50" data-dy="0">→ 50</button><button type="button" data-a="dsN" data-dx="0" data-dy="-50">↑ 50</button><button type="button" data-a="dsN" data-dx="0" data-dy="50">↓ 50</button><button type="button" data-a="dsN" data-dx="-10" data-dy="0">← 10</button><button type="button" data-a="dsN" data-dx="10" data-dy="0">→ 10</button><button type="button" data-a="dsN" data-dx="0" data-dy="-10">↑ 10</button><button type="button" data-a="dsN" data-dx="0" data-dy="10">↓ 10</button><button type="button" data-a="dsN" data-dx="0" data-dy="0">Zurücksetzen</button></div>';
    var st=d.on?dsStats(key):null;
    if(st){ var warn=[]; [["links",st.wl],["rechts",st.wr],["oben",st.wt],["unten",st.wb]].forEach(function(q){ if(q[1]<150) warn.push(q[0]+" "+fvFmt(q[1])+" mm") });
      h+='<div class="help" style="margin:0">Ganze Platten: <b>'+st.full+'</b> · Randplatten (geschnitten): <b>'+st.cut+'</b> · Randmaße: links '+fvFmt(st.wl)+', rechts '+fvFmt(st.wr)+', oben '+fvFmt(st.wt)+', unten '+fvFmt(st.wb)+' mm'+(warn.length?' · <b style="color:#c62828">sehr schmale Randplatte: '+esc2(warn.join(", "))+'. Raster verschieben.</b>':'')+'</div>' }
    h+='<div class="help" style="margin:0">Formate lt. OWA-Unterlagen: 600×600, 625×625, 1200×600, 1250×625 sowie Langfeld 2000×312,5. Das Raster liegt auf der Raumlinie (Innenmaß), Wandanschlussprofile sind nicht eingerechnet.</div>';
    return h;
  }
  var _ph=window.fvPanelHtml;
  window.fvPanelHtml=function(){
    var h=_ph.apply(this,arguments);
    if(window.fv&&fv.f&&fv.mode==="sel"&&!fv.panel&&fv.selR!=null&&room(fv.selR)){ var ex=html(fv.selR); h=h.indexOf('<div class="help" id="fvMsg"')>=0?h.replace('<div class="help" id="fvMsg"',ex+'<div class="help" id="fvMsg"'):h+ex }
    return h;
  };
  function redraw(){ fvTouch(); fvRenderPanel(); fvDraw() }
  document.addEventListener("change",function(e){
    var t=e.target,id=t&&t.id||""; if(!/^ds(On|Fm|Rot|Al|Ox|Oy)$/.test(id)||!window.fv||!fv.f||fv.selR==null) return; fvPush(); var d=DS(fv.selR,true);
    if(id==="dsOn") d.on=t.checked?1:0; else if(id==="dsFm") d.fm=t.value; else if(id==="dsRot") d.rot=t.checked?1:0; else if(id==="dsAl") d.al=t.value;
    else { var v=parseFloat(String(t.value).replace(",",".")); if(isFinite(v)&&Math.abs(v)<20000) d[id==="dsOx"?"ox":"oy"]=Math.round(v*10)/10 }
    if(!d.on&&id!=="dsOn") d.on=1; redraw();
  });
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("#fvPanel [data-a=dsN]"); if(!b||!fv.f||fv.selR==null) return; fvPush(); var d=DS(fv.selR,true),dx=+b.getAttribute("data-dx"),dy=+b.getAttribute("data-dy");
    if(!dx&&!dy){ d.ox=0; d.oy=0 } else { d.ox=(d.ox||0)+dx; d.oy=(d.oy||0)+dy } d.on=1; redraw();
  });
})();
