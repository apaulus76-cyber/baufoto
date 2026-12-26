"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Maße einzeichnen (Editor) (klassisches Skript, gemeinsamer Scope mit den anderen Dateien) */
/* ---------- Bemaßung ---------- */
var PAL=[{n:"Weiß",c:[255,255,255]},{n:"Schwarz",c:[0,0,0]},{n:"Gelb",c:[255,214,0]},{n:"Cyan",c:[0,229,255]},{n:"Magenta",c:[255,64,200]},{n:"Orange",c:[255,122,0]}];
var TOMM={mm:1,cm:10,m:1000};
function chan(c){c/=255;return c<=0.03928?c/12.92:Math.pow((c+0.055)/1.055,2.4)}
function relLum(c){return 0.2126*chan(c[0])+0.7152*chan(c[1])+0.0722*chan(c[2])}
function ratio(a,b){var hi=Math.max(a,b),lo=Math.min(a,b);return (hi+0.05)/(lo+0.05)}
function css(c){return "rgb("+c[0]+","+c[1]+","+c[2]+")"}
function haloOf(c){return relLum(c)>0.179?"#000":"#fff"}
function num(s){var v=parseFloat(String(s).replace(",","."));return isFinite(v)?v:null}
function fmtSeg(v){return ((v.val===""||v.val==null)?"?":v.val)+" "+v.unit}
function chainTotal(d){
  if(d.vals.length<2) return null;
  var sum=0;
  for(var i=0;i<d.vals.length;i++){var v=num(d.vals[i].val); if(v===null) return null; sum+=v*TOMM[d.vals[i].unit];}
  var u=d.vals[0].unit, out=Math.round(sum/TOMM[u]*100)/100;
  return String(out).replace(".",",")+" "+u;
}
function dimCount(p){var n=0;(p.dims||[]).forEach(function(d){n+=d.vals.length});return n}
function showDimList(p){
  var lc=(p.loupes||[]).length;
  $("mDimList").textContent=(dimCount(p)?"Maße: "+p.dims.map(function(d){return d.vals.map(fmtSeg).join(" + ")}).join("  ·  "):"")+(lc?(dimCount(p)?"  ·  ":"")+lc+" Lupe"+(lc>1?"n":""):"");
}
function getSampler(img){
  if(img._smp) return img._smp;
  var s=Math.min(1,320/Math.max(img.naturalWidth,img.naturalHeight));
  var w=Math.max(1,Math.round(img.naturalWidth*s)), h=Math.max(1,Math.round(img.naturalHeight*s));
  var c=document.createElement("canvas"); c.width=w; c.height=h;
  var x=c.getContext("2d"); x.drawImage(img,0,0,w,h);
  var data=null; try{data=x.getImageData(0,0,w,h).data}catch(e){}
  img._smp=function(nx,ny){
    if(!data) return [128,128,128];
    var px=Math.min(w-1,Math.max(0,Math.round(nx*(w-1)))), py=Math.min(h-1,Math.max(0,Math.round(ny*(h-1)))), i=(py*w+px)*4;
    return [data[i],data[i+1],data[i+2]];
  };
  return img._smp;
}
// Auto-Farbe: Weiß oder Schwarz, je nachdem was entlang der Linie mehr Kontrast zum Bild hat (20. Perzentil)
function pickAuto(d,smp,W,H,off){
  if(!smp) return 0;
  var dx=(d.x2-d.x1)*W, dy=(d.y2-d.y1)*H, len=Math.hypot(dx,dy)||1, nx=-dy/len, ny=dx/len, lums=[];
  for(var i=0;i<=24;i++){
    var t=i/24;
    for(var o=-1;o<=1;o++) lums.push(relLum(smp(d.x1+(d.x2-d.x1)*t+nx*off*o/W, d.y1+(d.y2-d.y1)*t+ny*off*o/H)));
  }
  var best=0,bs=-1;
  [0,1].forEach(function(k){
    var l=relLum(PAL[k].c), r=lums.map(function(v){return ratio(l,v)}).sort(function(a,b){return a-b});
    var sc=r[Math.floor(r.length*0.2)];
    if(sc>bs){bs=sc;best=k}
  });
  return best;
}
var FONT="system-ui,-apple-system,'Segoe UI',sans-serif";
function drawDims(ctx,W,H,dims,smp,k){
  k=k||1;
  var lw=Math.max(1.1,W/480*k), hw=lw*0.85, tick=Math.max(5,W/100*k), ar=tick*0.85, fs=Math.max(10,W/44*k);
  dims.forEach(function(d){
    var x1=d.x1*W,y1=d.y1*H,x2=d.x2*W,y2=d.y2*H;
    var dx=x2-x1,dy=y2-y1,len=Math.hypot(dx,dy)||1,ux=dx/len,uy=dy/len,nx=-uy,ny=ux;
    var auto=(d.col==null||d.col==="auto");
    var ci=auto?pickAuto(d,smp,W,H,fs):+d.col;
    d._auto=auto?ci:null;
    var col=PAL[ci].c, fill=css(col), halo=haloOf(col);
    var P=d.ts.map(function(t){return [x1+dx*t,y1+dy*t]});
    [[halo,lw+2*hw],[fill,lw]].forEach(function(s){
      ctx.strokeStyle=s[0]; ctx.lineWidth=s[1]; ctx.lineCap="round"; ctx.lineJoin="round";
      ctx.beginPath();
      ctx.moveTo(P[0][0],P[0][1]); ctx.lineTo(P[P.length-1][0],P[P.length-1][1]);
      P.forEach(function(p){ctx.moveTo(p[0]-nx*tick,p[1]-ny*tick);ctx.lineTo(p[0]+nx*tick,p[1]+ny*tick)});
      for(var i=0;i<P.length-1;i++){
        if(Math.hypot(P[i+1][0]-P[i][0],P[i+1][1]-P[i][1])<ar*3) continue;
        [[P[i],1],[P[i+1],-1]].forEach(function(e){
          var p=e[0],sg=e[1];
          ctx.moveTo(p[0]+sg*ux*ar+nx*ar*0.32,p[1]+sg*uy*ar+ny*ar*0.32); ctx.lineTo(p[0],p[1]); ctx.lineTo(p[0]+sg*ux*ar-nx*ar*0.32,p[1]+sg*uy*ar-ny*ar*0.32);
        });
      }
      ctx.stroke();
    });
    var ang=Math.atan2(dy,dx); if(ang>Math.PI/2||ang<-Math.PI/2) ang+=Math.PI;
    ctx.font="600 "+fs+"px "+FONT; ctx.textAlign="center"; ctx.textBaseline="bottom"; ctx.lineJoin="round";
    var run=0;
    for(var i=0;i<d.vals.length;i++){
      var a=P[i],b=P[i+1],sl=Math.hypot(b[0]-a[0],b[1]-a[1]);
      var t=fmtSeg(d.vals[i]), tw=ctx.measureText(t).width, lvl=0;
      if(tw>sl*0.92){lvl=run%2;run++}else run=0;
      ctx.save(); ctx.translate((a[0]+b[0])/2,(a[1]+b[1])/2); ctx.rotate(ang);
      var yy=-(lw+hw+fs*0.2+lvl*fs*1.1);
      ctx.lineWidth=fs/4.2; ctx.strokeStyle=halo; ctx.strokeText(t,0,yy); ctx.fillStyle=fill; ctx.fillText(t,0,yy);
      ctx.restore();
    }
    var tot=chainTotal(d);
    if(tot){
      var f2=fs*0.9, tt="Σ "+tot;
      ctx.save(); ctx.translate((P[0][0]+P[P.length-1][0])/2,(P[0][1]+P[P.length-1][1])/2); ctx.rotate(ang);
      ctx.font="600 "+f2+"px "+FONT; ctx.textBaseline="top"; ctx.textAlign="center";
      ctx.lineWidth=f2/4.2; ctx.strokeStyle=halo; ctx.strokeText(tt,0,lw+hw+fs*0.2); ctx.fillStyle=fill; ctx.fillText(tt,0,lw+hw+fs*0.2);
      ctx.restore();
    }
  });
}
function extArr(e){return (e&&e.length===4)?e:[0,0,0,0]}
function extKey(a){a=extArr(a);return (a[0]?"l":"")+(a[1]?"t":"")+(a[2]?"r":"")+(a[3]?"b":"")}
function extFrom(v,f){f=f||0.6; var a=[0,0,0,0]; if(v.indexOf("l")>=0)a[0]=f; if(v.indexOf("t")>=0)a[1]=f; if(v.indexOf("r")>=0)a[2]=f; if(v.indexOf("b")>=0)a[3]=f; return a}
function extOn(a){return extArr(a).some(Boolean)}
function compositeCanvas(img,dims,max,k,loupes,ext,strokes){
  ext=extArr(ext); var nw=img.naturalWidth,nh=img.naturalHeight, tw=nw*(1+ext[0]+ext[2]), th=nh*(1+ext[1]+ext[3]);
  var s=Math.min(1,max/Math.max(tw,th)), W=Math.round(nw*s), H=Math.round(nh*s), ox=Math.round(W*ext[0]), oy=Math.round(H*ext[1]);
  var c=document.createElement("canvas"); c.width=ox+W+Math.round(W*ext[2]); c.height=oy+H+Math.round(H*ext[3]);
  var ctx=c.getContext("2d");
  if(extOn(ext)){ ctx.fillStyle="#fff"; ctx.fillRect(0,0,c.width,c.height); }
  ctx.save(); ctx.translate(ox,oy); ctx.drawImage(img,0,0,W,H);
  if(extOn(ext)){ ctx.strokeStyle="#9aa3a0"; ctx.lineWidth=Math.max(1,W/800); ctx.strokeRect(0,0,W,H); }
  drawLoupes(ctx,W,H,loupes||[],img,k,ext,strokes);
  drawStrokes(ctx,W,H,strokes||[]);
  drawDims(ctx,W,H,dims,getSampler(img),k);
  ctx.restore();
  return c;
}
/* Freihand-Striche: Punkte als Anteil der Fotobreite/-höhe (dürfen im erweiterten Rand liegen), Dicke als Anteil der Fotobreite */
var DCOL=["#e11d1d","#ffd600","#ffffff","#111111","#1a4fd8","#1e8a3c"], DW=[0.0038,0.0065,0.011];
function drawStrokes(ctx,W,H,list){
  if(!list||!list.length) return;
  ctx.save(); ctx.lineCap="round"; ctx.lineJoin="round";
  list.forEach(function(s){
    if(!s.p||!s.p.length) return;
    var lw=Math.max(2,s.w*W), P=smoothPts(s.p);
    function path(){
      ctx.beginPath(); ctx.moveTo(P[0][0]*W,P[0][1]*H);
      if(P.length===1) ctx.lineTo(P[0][0]*W+0.01,P[0][1]*H);
      for(var i=1;i<P.length-1;i++){ var mx=(P[i][0]+P[i+1][0])/2*W, my=(P[i][1]+P[i+1][1])/2*H; ctx.quadraticCurveTo(P[i][0]*W,P[i][1]*H,mx,my) }
      var l=P[P.length-1]; if(P.length>1) ctx.lineTo(l[0]*W,l[1]*H); ctx.stroke();
    }
    /* Kontrastrand, damit die Linie auf jedem Foto lesbar bleibt */
    ctx.strokeStyle=/^#(fff|ffd600)/i.test(s.c)?"rgba(0,0,0,.7)":"rgba(255,255,255,.85)"; ctx.lineWidth=lw*1.6; path();
    ctx.strokeStyle=s.c; ctx.lineWidth=lw; path();
  });
  ctx.restore();
}

/* ---------- Lupe: Rechteck aufziehen, vergrößerter Ausschnitt daneben ---------- */
// l = {rx,ry,rw,rh: Quellrechteck (0..1), px,py: Mitte des Ausschnitts (0..1), sc: Vergrößerung}
function loupeGeom(l,W,H,ext){
  ext=extArr(ext);
  var sx=l.rx*W, sy=l.ry*H, sw=l.rw*W, sh=l.rh*H, sc=l.sc||3, iw=sw*sc, ih=sh*sc;
  var lim=Math.min(W*0.55/iw,H*0.55/ih,1); iw*=lim; ih*=lim;
  var ix=Math.min(W+W*ext[2]-iw,Math.max(-W*ext[0],l.px*W-iw/2)), iy=Math.min(H+H*ext[3]-ih,Math.max(-H*ext[1],l.py*H-ih/2));
  return {sx:sx,sy:sy,sw:sw,sh:sh,ix:ix,iy:iy,iw:iw,ih:ih,sc:iw/sw};
}
function drawLoupes(ctx,W,H,list,img,k,ext,strokes){
  if(!list||!list.length) return;
  k=k||1; var lw=Math.max(1.5,W/450*k), fs=Math.max(11,W/50*k), nw=img.naturalWidth||W, nh=img.naturalHeight||H;
  list.forEach(function(l){
    var g=loupeGeom(l,W,H,ext);
    ctx.save(); ctx.lineJoin="round"; ctx.lineCap="round";
    [["#000",lw*2.2],["#ffd600",lw]].forEach(function(s){
      ctx.strokeStyle=s[0]; ctx.lineWidth=s[1]; ctx.beginPath();
      ctx.rect(g.sx,g.sy,g.sw,g.sh); ctx.moveTo(g.sx+g.sw/2,g.sy+g.sh/2); ctx.lineTo(g.ix+g.iw/2,g.iy+g.ih/2); ctx.stroke();
    });
    ctx.imageSmoothingEnabled=true; ctx.imageSmoothingQuality="high";
    ctx.drawImage(img,l.rx*nw,l.ry*nh,l.rw*nw,l.rh*nh,g.ix,g.iy,g.iw,g.ih);
    if(strokes&&strokes.length){   // Zeichnung im Ausschnitt mitvergroessern
      ctx.save(); ctx.beginPath(); ctx.rect(g.ix,g.iy,g.iw,g.ih); ctx.clip();
      ctx.translate(g.ix,g.iy); ctx.scale(g.iw/(l.rw*W),g.ih/(l.rh*H)); ctx.translate(-l.rx*W,-l.ry*H);
      drawStrokes(ctx,W,H,strokes); ctx.restore();
    }
    [["#000",lw*2.2],["#ffd600",lw]].forEach(function(s){ctx.strokeStyle=s[0];ctx.lineWidth=s[1];ctx.strokeRect(g.ix,g.iy,g.iw,g.ih);ctx.strokeRect(g.sx,g.sy,g.sw,g.sh)});
    var t="×"+(Math.round(g.sc*10)/10).toString().replace(".",",");
    ctx.font="700 "+fs+"px "+FONT; ctx.textAlign="left"; ctx.textBaseline="top";
    ctx.lineWidth=fs/4; ctx.strokeStyle="#000"; ctx.strokeText(t,g.ix+lw*3,g.iy+lw*3); ctx.fillStyle="#ffd600"; ctx.fillText(t,g.ix+lw*3,g.iy+lw*3);
    ctx.restore();
  });
}
function hitLoupe(p){
  var W=ed.W,H=ed.H,x=p.x*W,y=p.y*H;
  for(var i=ed.loupes.length-1;i>=0;i--){
    var g=loupeGeom(ed.loupes[i],W,H,ed.ext);
    if(x>=g.ix&&x<=g.ix+g.iw&&y>=g.iy&&y<=g.iy+g.ih) return {i:i,part:"lmove"};
    if(x>=g.sx-8&&x<=g.sx+g.sw+8&&y>=g.sy-8&&y<=g.sy+g.sh+8) return {i:i,part:"lsrc"};
  }
  return null;
}

/* Editor */
var ed={ref:null,p:null,img:null,url:null,smp:null,dims:[],sel:-1,seg:0,tool:"single",undo:[],drag:null,tmp:null,prev:null,unit:"mm",col:"auto",scale:1,zoom:1,pt:-1,loupes:[],lsel:-1,ltmp:null,ext:[0,0,0,0],extF:0.6,strokes:[],dtmp:null,W:1,H:1,dcol:0,dw:1};
var ZOOMS=[1,1.5,2,3,4];
var cv=$("edCanvas"), cx=cv.getContext("2d"), stage=$("edStage");
function helpText(){
  if(ed.tool==="single") return "Einzelmaß: Ziehe von Punkt zu Punkt und trage den Messwert ein.";
  if(ed.tool==="edit") return "Tippe auf ein Maß, um den Wert zu ändern. Ziehe Punkte oder die Linie, um sie zu verschieben. Tippe einen Punkt an und wähle „Messpunkt löschen“.";
  if(ed.tool==="loupe") return "Lupe: Ziehe ein Rechteck um den Bereich. Der vergrößerte Ausschnitt erscheint daneben. Ziehe den Ausschnitt oder das Rechteck, um sie zu verschieben, und wähle unten die Vergrößerung. Mit „Bild erweitern“ schaffst du Platz neben dem Foto, dorthin kannst du den Ausschnitt ziehen.";
  if(ed.tool==="draw") return "Zeichnen: Male mit Finger oder Stift direkt auf das Foto, auch in den erweiterten Rand. Farbe und Stärke wählst du unten. „Zurück“ nimmt den letzten Strich weg.";
  if(ed.tool==="pan") return "Hand: Ziehe, um das vergrößerte Foto zu verschieben.";
  return ed.dims[ed.sel] ? "Kettenmaß: Tippe oder ziehe auf die Stelle des nächsten Punktes. Er liegt auf derselben Linie, also in gleicher Höhe."
                         : "Kettenmaß: Ziehe das erste Maß. Danach setzt du die weiteren Punkte auf dieselbe Linie.";
}
function snapshot(){ed.undo.push(JSON.stringify({d:ed.dims,l:ed.loupes,s:ed.strokes}));if(ed.undo.length>40)ed.undo.shift()}
function mkChain(a,b){return {x1:a.x,y1:a.y,x2:b.x,y2:b.y,ts:[0,1],vals:[{val:"",unit:ed.unit}],col:ed.col}}
function ptsOf(d,w,h){var dx=(d.x2-d.x1)*w,dy=(d.y2-d.y1)*h;return d.ts.map(function(t){return [d.x1*w+dx*t,d.y1*h+dy*t]})}
function applyZoom(){
  if(!ed.img) return;
  var asp=cv.width/cv.height, fitW=Math.min(stage.clientWidth-12,(stage.clientHeight-12)*asp);
  cv.style.width=Math.max(50,Math.round(fitW*ed.zoom))+"px"; cv.style.height="auto";
  $("zoomLbl").textContent=Math.round(ed.zoom*100)+" %";
}
function setZoom(z){
  var cxr=(stage.scrollLeft+stage.clientWidth/2)/(stage.scrollWidth||1), cyr=(stage.scrollTop+stage.clientHeight/2)/(stage.scrollHeight||1);
  ed.zoom=z; applyZoom();
  stage.scrollLeft=cxr*stage.scrollWidth-stage.clientWidth/2; stage.scrollTop=cyr*stage.scrollHeight-stage.clientHeight/2;
}
function syncPanel(){
  var d=ed.dims[ed.sel], has=!!d;
  if(has) ed.seg=Math.max(0,Math.min(ed.seg,d.vals.length-1));
  if(!has) ed.pt=-1;
  $("edVal").disabled=!has; $("edDel").disabled=!has; $("edDelPt").disabled=!(has&&ed.pt>=0&&ed.pt<d.ts.length);
  $("segPrev").disabled=!has||ed.seg<=0; $("segNext").disabled=!has||ed.seg>=d.vals.length-1;
  $("edVal").value=has?d.vals[ed.seg].val:"";
  $("edUnit").value=has?d.vals[ed.seg].unit:ed.unit;
  $("edCol").value=has?(d.col==null?"auto":String(d.col)):String(ed.col);
  $("edScale").value=String(ed.scale);
  $("edHelp").textContent=helpText();
  [["toolSingle","single"],["toolChain","chain"],["toolEdit","edit"],["toolPan","pan"],["toolLoupe","loupe"],["toolDraw","draw"]].forEach(function(t){$(t[0]).setAttribute("aria-pressed",ed.tool===t[1]?"true":"false")});
  $("edNewChain").hidden=!(ed.tool==="chain"&&has);
  $("edUndo").disabled=!ed.undo.length;
  var ls=ed.loupes[ed.lsel]; $("edLoupeScale").disabled=!ls; $("edDelLoupe").disabled=!ls;
  if(ls){ var o=[2,3,4,6],best=o[0]; o.forEach(function(v){if(Math.abs(v-(ls.sc||3))<Math.abs(best-(ls.sc||3)))best=v}); $("edLoupeScale").value=String(best); }
}
function updateInfo(){
  var d=ed.dims[ed.sel], parts=[];
  if(d){
    parts.push("Maß "+(ed.seg+1)+" von "+d.vals.length);
    var tot=chainTotal(d); if(tot) parts.push("Gesamt "+tot);
    if(d._auto!=null) parts.push("Auto-Farbe: "+PAL[d._auto].n+" mit "+(haloOf(PAL[d._auto].c)==="#000"?"schwarzem":"weißem")+" Rand");
  }
  $("edInfo").textContent=parts.join(" · ");
}
function segLenN(d,i){ return Math.hypot((d.x2-d.x1)*ed.W,(d.y2-d.y1)*ed.H)*((d.ts[i+1]!=null?d.ts[i+1]:1)-d.ts[i])/ed.W }
function autoFill(){
  if(!ed.ref) return;
  ed.dims.forEach(function(d){ d.vals.forEach(function(v,i){ if(v.val===""||v.val==null||v.auto){ var mm=segLenN(d,i)*ed.ref,u=v.unit||"mm",x=mm/TOMM[u]; v.val=String(u==="mm"?Math.round(x):Math.round(x*100)/100).replace(".",","); v.auto=true } }) });
}
function refInfo(){ var b=$("edRefDel"); if(b){ b.disabled=!ed.ref } var r=$("edRef"); if(r){ r.setAttribute("aria-pressed",String(!!ed.ref)); r.style.fontWeight=ed.ref?"700":"" } }
function redraw(){
  autoFill();
  var W=ed.W,H=ed.H,k=ed.scale, ox=Math.round(W*ed.ext[0]), oy=Math.round(H*ed.ext[1]);
  cx.setTransform(1,0,0,1,0,0); cx.clearRect(0,0,cv.width,cv.height);
  if(extOn(ed.ext)){ cx.fillStyle="#fff"; cx.fillRect(0,0,cv.width,cv.height); }
  cx.save(); cx.translate(ox,oy); cx.drawImage(ed.img,0,0,W,H);
  if(extOn(ed.ext)){ cx.strokeStyle="#9aa3a0"; cx.lineWidth=Math.max(1,W/800); cx.strokeRect(0,0,W,H); }
  var allSt=ed.dtmp?ed.strokes.concat([ed.dtmp]):ed.strokes;
  drawLoupes(cx,W,H,ed.loupes,ed.img,k,ed.ext,allSt);
  drawStrokes(cx,W,H,allSt);
  var d=ed.dims[ed.sel];
  if(d&&!ed.tmp){
    var P=ptsOf(d,W,H),a=P[ed.seg],b=P[ed.seg+1];
    if(a&&b){cx.save();cx.strokeStyle="rgba(255,122,0,.4)";cx.lineWidth=Math.max(10,W/70*k);cx.lineCap="round";cx.beginPath();cx.moveTo(a[0],a[1]);cx.lineTo(b[0],b[1]);cx.stroke();cx.restore()}
  }
  var list=ed.dims.slice(); if(ed.tmp) list.push(ed.tmp);
  drawDims(cx,W,H,list,ed.smp,k);
  if(d&&!ed.tmp){
    var Q=ptsOf(d,W,H),r=Math.max(6,W/150);
    Q.forEach(function(p,i){
      var end=(i===0||i===Q.length-1);
      cx.beginPath();cx.arc(p[0],p[1],(i===ed.pt)?r*1.5:r,0,Math.PI*2);cx.fillStyle=(i===ed.pt)?"#e11d1d":(end?"#fff":"#ff7a00");cx.fill();cx.lineWidth=r/3;cx.strokeStyle=end?"#ff7a00":"#fff";cx.stroke();
    });
  }
  if(ed.prev){var rr=Math.max(6,W/150);cx.beginPath();cx.arc(ed.prev.x*W,ed.prev.y*H,rr,0,Math.PI*2);cx.fillStyle="rgba(255,122,0,.9)";cx.fill();cx.lineWidth=rr/3;cx.strokeStyle="#fff";cx.stroke()}
  var ls=ed.loupes[ed.lsel];
  if(ls&&ed.tool==="loupe"){ var g=loupeGeom(ls,W,H,ed.ext); cx.save(); cx.setLineDash([10,8]); cx.lineWidth=Math.max(2,W/300); cx.strokeStyle="#ff7a00"; cx.strokeRect(g.ix-4,g.iy-4,g.iw+8,g.ih+8); cx.strokeRect(g.sx-4,g.sy-4,g.sw+8,g.sh+8); cx.restore(); }
  if(ed.ltmp){ cx.save(); cx.setLineDash([10,8]); cx.lineWidth=Math.max(2,W/300); cx.strokeStyle="#ffd600"; cx.strokeRect(ed.ltmp.rx*W,ed.ltmp.ry*H,ed.ltmp.rw*W,ed.ltmp.rh*H); cx.restore(); }
  cx.restore();
  updateInfo();
}
function openEditor(){
  var p=cur; if(!p) return;
  var u=URL.createObjectURL(p.blob), img=new Image();
  img.onload=function(){
    ed.p=p; ed.img=img; ed.url=u; ed.smp=getSampler(img);
    ed.dims=JSON.parse(JSON.stringify(p.dims||[])); ed.loupes=JSON.parse(JSON.stringify(p.loupes||[])); ed.lsel=-1; ed.ltmp=null; ed.pt=-1; ed.sel=-1; ed.seg=0; ed.undo=[]; ed.drag=null; ed.tmp=null; ed.prev=null; ed.zoom=1;
    ed.scale=p.dimScale||1; ed.ref=p.dimRef||null; refInfo();
    ed.W=img.naturalWidth; ed.H=img.naturalHeight; ed.ext=extArr(p.ext).slice(); ed.strokes=JSON.parse(JSON.stringify(p.strokes||[])); ed.dtmp=null;
    ed.extF=Math.max.apply(null,ed.ext.concat([0]))||0.6; $("edExtW").value=String(ed.extF); if($("edExtW").value!==String(ed.extF)){ ed.extF=0.6; $("edExtW").value="0.6" } $("edExt").value=extKey(ed.ext); sizeEd();
    $("editor").hidden=false; applyZoom(); syncPanel(); redraw();
  };
  img.src=u;
}
function sizeEd(){
  cv.width=Math.round(ed.W*ed.ext[0])+ed.W+Math.round(ed.W*ed.ext[2]); cv.height=Math.round(ed.H*ed.ext[1])+ed.H+Math.round(ed.H*ed.ext[3]); applyZoom();
}
function closeEditor(){
  $("editor").hidden=true;
  if(ed.url){URL.revokeObjectURL(ed.url);ed.url=null}
  ed.img=null;
}
function pt(e,free){
  var r=cv.getBoundingClientRect(), W=ed.W, H=ed.H, ex=ed.ext, ox=Math.round(W*ex[0]), oy=Math.round(H*ex[1]);
  var X=((e.clientX-r.left)/r.width*cv.width-ox)/W, Y=((e.clientY-r.top)/r.height*cv.height-oy)/H;
  var x0=free?-ex[0]:0, x1=free?1+ex[2]:1, y0=free?-ex[1]:0, y1=free?1+ex[3]:1;
  return {x:Math.min(x1,Math.max(x0,X)),y:Math.min(y1,Math.max(y0,Y)),w:r.width*W/cv.width,h:r.height*H/cv.height};
}
function segDist(a,b,px,py){
  var dx=b[0]-a[0],dy=b[1]-a[1],l2=dx*dx+dy*dy,t=l2?Math.max(0,Math.min(1,((px-a[0])*dx+(py-a[1])*dy)/l2)):0;
  return Math.hypot(px-(a[0]+t*dx),py-(a[1]+t*dy));
}
// mode: "points" nur Punkte des gewählten Maßes, "sel" Punkte und Linie des gewählten, "all" alle
function hitTest(p,mode){
  var order=[]; if(ed.sel>=0) order.push(ed.sel);
  if(mode==="all") for(var i=ed.dims.length-1;i>=0;i--) if(i!==ed.sel) order.push(i);
  var px=p.x*p.w,py=p.y*p.h,ci,P,k;
  for(var a=0;a<order.length;a++){ci=order[a];P=ptsOf(ed.dims[ci],p.w,p.h);for(k=0;k<P.length;k++) if(Math.hypot(px-P[k][0],py-P[k][1])<28) return {i:ci,part:"pt",k:k}}
  if(mode==="points") return null;
  for(var b=0;b<order.length;b++){ci=order[b];P=ptsOf(ed.dims[ci],p.w,p.h);for(k=0;k<P.length-1;k++) if(segDist(P[k],P[k+1],px,py)<20) return {i:ci,part:"seg",k:k}}
  return null;
}
function snapPoint(p,ox,oy){
  if(!$("edSnap").checked) return {x:p.x,y:p.y};
  var dx=(p.x-ox)*p.w,dy=(p.y-oy)*p.h;
  if(Math.abs(dy)<Math.abs(dx)*0.1) return {x:p.x,y:oy};
  if(Math.abs(dx)<Math.abs(dy)*0.1) return {x:ox,y:p.y};
  return {x:p.x,y:p.y};
}
function projT(d,p){
  var ax=d.x1*p.w,ay=d.y1*p.h,dx=(d.x2-d.x1)*p.w,dy=(d.y2-d.y1)*p.h,l2=dx*dx+dy*dy||1;
  return ((p.x*p.w-ax)*dx+(p.y*p.h-ay)*dy)/l2;
}
function axisLenPx(d,p){return Math.hypot((d.x2-d.x1)*p.w,(d.y2-d.y1)*p.h)||1}
function projPoint(d,p){var t=projT(d,p);return {x:d.x1+(d.x2-d.x1)*t,y:d.y1+(d.y2-d.y1)*t}}
function addPoint(d,t,p){
  var gap=14/axisLenPx(d,p),i;
  for(i=0;i<d.ts.length;i++) if(Math.abs(d.ts[i]-t)<gap) return false;
  var empty=function(){return {val:"",unit:ed.unit}};
  var dx=d.x2-d.x1,dy=d.y2-d.y1;
  if(t<0){
    var nx=d.x1+dx*t,ny=d.y1+dy*t; if(nx<0||nx>1||ny<0||ny>1) return false;
    d.ts=[0].concat(d.ts.map(function(v){return (v-t)/(1-t)})); d.x1=nx; d.y1=ny; d.vals.unshift(empty()); ed.seg=0;
  } else if(t>1){
    var mx=d.x1+dx*t,my=d.y1+dy*t; if(mx<0||mx>1||my<0||my>1) return false;
    d.ts=d.ts.map(function(v){return v/t}).concat([1]); d.x2=mx; d.y2=my; d.vals.push(empty()); ed.seg=d.vals.length-1;
  } else {
    var j=0; while(j<d.ts.length-2&&d.ts[j+1]<t) j++;
    d.ts.splice(j+1,0,t);
    var old=d.vals[j]; d.vals.splice(j,1,{val:"",unit:old.unit},{val:"",unit:old.unit}); ed.seg=j;
  }
  return true;
}
cv.addEventListener("pointerdown",function(e){
  e.preventDefault();
  try{cv.setPointerCapture(e.pointerId)}catch(x){}
  if(ed.tool==="pan"){ed.drag={part:"pan",x:e.clientX,y:e.clientY};return}
  if(ed.tool==="draw"){
    if(ed.drag) return;
    snapshot(); var dp=pt(e,true); ed.drag={part:"draw"}; ed.dtmp={c:DCOL[ed.dcol],w:DW[ed.dw],p:[[dp.x,dp.y]]}; redraw(); return;
  }
  if(ed.tool==="loupe"){
    var lp=pt(e,true), lh=hitLoupe(lp);
    if(lh){ ed.lsel=lh.i; snapshot(); ed.drag={part:lh.part,last:lp,moved:false}; }
    else { var lc=pt(e); ed.lsel=-1; ed.drag={part:"lnew",start:lc}; ed.ltmp={rx:lc.x,ry:lc.y,rw:0,rh:0}; }
    syncPanel(); redraw(); return;
  }
  var p=pt(e), mode=ed.tool==="edit"?"all":(ed.tool==="chain"?"points":"sel");
  var h=hitTest(p,mode); ed.pt=-1;
  if(h){
    var d=ed.dims[h.i]; ed.sel=h.i; ed.seg=h.part==="seg"?h.k:Math.min(h.k,d.vals.length-1); ed.pt=(h.part==="pt")?h.k:-1;
    snapshot(); ed.drag={part:h.part,k:h.k,last:p,moved:false}; ed.tmp=null;
  } else if(ed.tool==="chain"&&ed.dims[ed.sel]){
    ed.drag={part:"add"}; ed.prev=projPoint(ed.dims[ed.sel],p);
  } else if(ed.tool!=="edit"){
    ed.sel=-1; ed.drag={part:"new",start:p}; ed.tmp=mkChain(p,p);
  } else {ed.sel=-1;ed.drag=null}
  syncPanel(); redraw();
});
cv.addEventListener("pointermove",function(e){
  var g=ed.drag; if(!g) return;
  if(g.part==="pan"){stage.scrollLeft-=e.clientX-g.x;stage.scrollTop-=e.clientY-g.y;g.x=e.clientX;g.y=e.clientY;return}
  if(g.part==="draw"){
    /* alle Zwischenpunkte des Stifts mitnehmen, sonst werden schnelle Bögen eckig */
    var evs=(e.getCoalescedEvents&&e.getCoalescedEvents().length)?e.getCoalescedEvents():[e], neu=false;
    evs.forEach(function(ev){
      var dq=pt(ev,true), lp0=ed.dtmp.p[ed.dtmp.p.length-1];
      if(Math.hypot((dq.x-lp0[0])*dq.w,(dq.y-lp0[1])*dq.h)>1.2){ ed.dtmp.p.push([Math.round(dq.x*10000)/10000,Math.round(dq.y*10000)/10000]); neu=true }
    });
    if(neu) redraw();
    return;
  }
  if(g.part==="lnew"||g.part==="lmove"||g.part==="lsrc"){
    var q=pt(e,g.part!=="lnew"), L=ed.loupes[ed.lsel];
    if(g.part==="lnew"){ ed.ltmp={rx:Math.min(g.start.x,q.x),ry:Math.min(g.start.y,q.y),rw:Math.abs(q.x-g.start.x),rh:Math.abs(q.y-g.start.y)}; }
    else if(L){
      var dx=q.x-g.last.x, dy=q.y-g.last.y; g.moved=true;
      if(g.part==="lmove"){ L.px=Math.min(1+ed.ext[2],Math.max(-ed.ext[0],L.px+dx)); L.py=Math.min(1+ed.ext[3],Math.max(-ed.ext[1],L.py+dy)); }
      else { L.rx=Math.min(1-L.rw,Math.max(0,L.rx+dx)); L.ry=Math.min(1-L.rh,Math.max(0,L.ry+dy)); }
      g.last=q;
    }
    redraw(); return;
  }
  var p=pt(e),d=ed.dims[ed.sel];
  if(g.part==="new"){var s=snapPoint(p,g.start.x,g.start.y);ed.tmp.x2=s.x;ed.tmp.y2=s.y}
  else if(g.part==="add"){ed.prev=projPoint(d,p)}
  else if(g.part==="pt"&&d){
    g.moved=true; var last=d.ts.length-1;
    if(g.k===0){var s0=snapPoint(p,d.x2,d.y2);d.x1=s0.x;d.y1=s0.y}
    else if(g.k===last){var s1=snapPoint(p,d.x1,d.y1);d.x2=s1.x;d.y2=s1.y}
    else{var gp=12/axisLenPx(d,p),t=projT(d,p);d.ts[g.k]=Math.max(d.ts[g.k-1]+gp,Math.min(d.ts[g.k+1]-gp,t))}
  } else if(g.part==="seg"&&d){
    g.moved=true;
    var ddx=p.x-g.last.x,ddy=p.y-g.last.y,a1=d.x1+ddx,a2=d.x2+ddx,b1=d.y1+ddy,b2=d.y2+ddy;
    if(Math.min(a1,a2)>=0&&Math.max(a1,a2)<=1&&Math.min(b1,b2)>=0&&Math.max(b1,b2)<=1){d.x1=a1;d.x2=a2;d.y1=b1;d.y2=b2}
    g.last=p;
  }
  redraw();
});
function endDrag(e){
  var g=ed.drag; if(!g) return; ed.drag=null;
  if(g.part==="pan") return;
  if(g.part==="draw"){
    var dt=ed.dtmp; ed.dtmp=null;
    if(dt&&dt.p.length){ ed.strokes.push(dt) } else ed.undo.pop();
    syncPanel(); redraw(); return;
  }
  if(g.part==="lnew"){
    var t=ed.ltmp; ed.ltmp=null; var q2=pt(e);
    if(t&&t.rw*q2.w>=24&&t.rh*q2.h>=24){
      snapshot();
      var o=[2,3,4,6], want=Math.min(6,Math.max(2,0.4/Math.max(t.rw,0.02))), sc=o[0]; o.forEach(function(v){if(Math.abs(v-want)<Math.abs(sc-want))sc=v});
      var cxr=t.rx+t.rw/2, cyr=t.ry+t.rh/2;
      var npx=cxr<0.5?0.72:0.28, npy=cyr<0.5?0.72:0.28, ex=ed.ext;
      // Der Ausschnitt kommt daneben in den freien Rand
      if(!extOn(ex)){ ed.ext=ex=extFrom("lr",ed.extF); $("edExt").value="lr"; sizeEd(); }   // automatisch links und rechts Platz schaffen
      if(ex[0]>0&&ex[2]>0){ if(cxr<0.5){npx=-ex[0]/2}else{npx=1+ex[2]/2}; npy=cyr }
      else if(ex[2]>0){npx=1+ex[2]/2;npy=cyr} else if(ex[0]>0){npx=-ex[0]/2;npy=cyr} else if(ex[3]>0){npy=1+ex[3]/2;npx=cxr} else if(ex[1]>0){npy=-ex[1]/2;npx=cxr}
      ed.loupes.push({rx:t.rx,ry:t.ry,rw:t.rw,rh:t.rh,px:npx,py:npy,sc:sc});
      ed.lsel=ed.loupes.length-1;
    }
    syncPanel(); redraw(); return;
  }
  if(g.part==="lmove"||g.part==="lsrc"){ if(!g.moved) ed.undo.pop(); syncPanel(); redraw(); return; }
  var p=pt(e);
  if(g.part==="new"){
    var t=ed.tmp; ed.tmp=null;
    if(t&&Math.hypot((t.x2-t.x1)*p.w,(t.y2-t.y1)*p.h)>24){
      snapshot(); ed.dims.push(t); ed.sel=ed.dims.length-1; ed.seg=0; syncPanel(); redraw(); $("edVal").focus(); return;
    }
  } else if(g.part==="add"){
    ed.prev=null; var d=ed.dims[ed.sel];
    if(d){snapshot(); if(addPoint(d,projT(d,p),p)){syncPanel();redraw();$("edVal").focus();return} ed.undo.pop()}
  } else if(!g.moved){ed.undo.pop()}
  syncPanel(); redraw();
}
cv.addEventListener("pointerup",endDrag);
cv.addEventListener("pointercancel",endDrag);
$("edVal").addEventListener("input",function(e){
  var d=ed.dims[ed.sel]; if(!d) return;
  var v=e.target.value.replace(/[^0-9.,\-]/g,""); if(v!==e.target.value) e.target.value=v;
  d.vals[ed.seg].val=v; delete d.vals[ed.seg].auto; redraw();
});
$("edVal").addEventListener("change",function(){ var d=ed.dims[ed.sel]; if(!d||ed.ref) return; var v=num(d.vals[ed.seg].val); if(v===null||v<=0) return; setRef(d,ed.seg) });
function setRef(d,i){ var v=num(d.vals[i].val),len=segLenN(d,i); if(v===null||v<=0||len<=0) return false; ed.ref=v*TOMM[d.vals[i].unit]/len; delete d.vals[i].auto; refInfo(); redraw(); return true }
$("edRef").addEventListener("click",function(){ var d=ed.dims[ed.sel]; if(!d||!setRef(d,ed.seg)) toast("Wähle ein Maß und trage zuerst seinen Messwert ein.") });
$("edRefDel").addEventListener("click",function(){ ed.ref=null; ed.dims.forEach(function(d){ d.vals.forEach(function(v){ if(v.auto){ v.val=""; delete v.auto } }) }); refInfo(); redraw() });
$("edVal").addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();e.target.blur()}});
$("edUnit").addEventListener("change",function(e){ed.unit=e.target.value;var d=ed.dims[ed.sel];if(d){d.vals[ed.seg].unit=ed.unit;redraw()}});
$("edCol").addEventListener("change",function(e){var v=e.target.value==="auto"?"auto":+e.target.value;ed.col=v;var d=ed.dims[ed.sel];if(d)d.col=v;redraw()});
$("edScale").addEventListener("change",function(e){ed.scale=+e.target.value;redraw()});
$("segPrev").addEventListener("click",function(){ed.seg--;syncPanel();redraw();$("edVal").focus()});
$("segNext").addEventListener("click",function(){ed.seg++;syncPanel();redraw();$("edVal").focus()});
$("edDel").addEventListener("click",function(){if(ed.sel<0)return;snapshot();ed.dims.splice(ed.sel,1);ed.sel=-1;ed.seg=0;ed.pt=-1;syncPanel();redraw()});
$("edUndo").addEventListener("click",function(){if(!ed.undo.length)return;var sn=JSON.parse(ed.undo.pop());ed.dims=sn.d;ed.loupes=sn.l;ed.strokes=sn.s||[];ed.lsel=-1;ed.sel=-1;ed.seg=0;ed.pt=-1;syncPanel();redraw()});
function delPoint(){
  var d=ed.dims[ed.sel], k=ed.pt; if(!d||k<0||k>=d.ts.length) return;
  snapshot();
  var n=d.ts.length, dx=d.x2-d.x1, dy=d.y2-d.y1;
  if(n<=2){ ed.dims.splice(ed.sel,1); ed.sel=-1; ed.seg=0; }
  else if(k===0){
    var t1=d.ts[1]; d.x1+=dx*t1; d.y1+=dy*t1;
    d.ts=d.ts.slice(1).map(function(t){return (t-t1)/(1-t1)}); d.vals.shift(); ed.seg=0;
  } else if(k===n-1){
    var tl=d.ts[n-2]; d.x2=d.x1+dx*tl; d.y2=d.y1+dy*tl;
    d.ts=d.ts.slice(0,n-1).map(function(t){return t/tl}); d.vals.pop(); ed.seg=d.vals.length-1;
  } else {
    // Zwei Teilmaße werden zu einem; der Wert ist unbekannt und muss neu eingetragen werden
    d.ts.splice(k,1); d.vals.splice(k-1,2,{val:"",unit:d.vals[k-1].unit}); ed.seg=k-1;
  }
  ed.pt=-1; syncPanel(); redraw();
}
$("edDelPt").addEventListener("click",delPoint);
function setTool(t){ed.tool=t;syncPanel()}
$("toolSingle").addEventListener("click",function(){setTool("single")});
$("toolChain").addEventListener("click",function(){setTool("chain")});
$("toolEdit").addEventListener("click",function(){setTool("edit")});
$("toolPan").addEventListener("click",function(){setTool("pan")});
$("toolLoupe").addEventListener("click",function(){setTool("loupe")});
$("toolDraw").addEventListener("click",function(){setTool("draw")});
$("edPenCol").addEventListener("change",function(e){ed.dcol=+e.target.value});
$("edPenW").addEventListener("change",function(e){ed.dw=+e.target.value});
$("edExt").addEventListener("change",function(e){ed.ext=extFrom(e.target.value,ed.extF); sizeEd(); redraw()});
$("edExtW").addEventListener("change",function(e){ed.extF=+e.target.value; if(extOn(ed.ext)){ ed.ext=extFrom(extKey(ed.ext),ed.extF); sizeEd(); redraw() }});
$("edLoupeScale").addEventListener("change",function(e){var L=ed.loupes[ed.lsel]; if(!L) return; snapshot(); L.sc=+e.target.value; syncPanel(); redraw();});
$("edDelLoupe").addEventListener("click",function(){ if(ed.lsel<0) return; snapshot(); ed.loupes.splice(ed.lsel,1); ed.lsel=-1; syncPanel(); redraw(); });
$("zoomIn").addEventListener("click",function(){var i=ZOOMS.indexOf(ed.zoom);if(i<ZOOMS.length-1)setZoom(ZOOMS[i+1])});
$("zoomOut").addEventListener("click",function(){var i=ZOOMS.indexOf(ed.zoom);if(i>0)setZoom(ZOOMS[i-1])});
$("edNewChain").addEventListener("click",function(){ed.sel=-1;ed.seg=0;ed.pt=-1;syncPanel();redraw()});
$("edCancel").addEventListener("click",closeEditor);
window.addEventListener("resize",function(){if(!$("editor").hidden)applyZoom()});
$("edDone").addEventListener("click",function(){
  var p=ed.p; if(!p) return;
  var newDims=ed.dims.map(function(d){var c=JSON.parse(JSON.stringify(d));delete c._auto;return c});
  var changed=JSON.stringify(newDims)!==JSON.stringify(p.dims||[])||ed.scale!==(p.dimScale||1)||(ed.ref||null)!==(p.dimRef||null)||JSON.stringify(ed.loupes)!==JSON.stringify(p.loupes||[])||JSON.stringify(ed.strokes)!==JSON.stringify(p.strokes||[])||extKey(ed.ext)!==extKey(p.ext);
  var newLoupes=JSON.parse(JSON.stringify(ed.loupes)), newStrokes=JSON.parse(JSON.stringify(ed.strokes)), newExt=ed.ext.slice();
  var img=ed.img;
  if(!changed){closeEditor();return}
  var done;
  if(newDims.some(function(d){return d.vals.length})||newLoupes.length||newStrokes.length){
    var big=compositeCanvas(img,newDims,extOn(newExt)?Math.round(MAX_SIDE*1.4):MAX_SIDE,ed.scale,newLoupes,newExt,newStrokes), small=compositeCanvas(img,newDims,360,ed.scale,newLoupes,newExt,newStrokes);
    done=canvasBlob(big,0.9).then(function(b){p.annBlob=b;p.thumbAnn=small.toDataURL("image/jpeg",0.7)});
  } else { p.annBlob=null; p.thumbAnn=null; done=Promise.resolve(); }
  done.then(function(){
    p.dims=newDims; p.loupes=newLoupes; p.strokes=newStrokes; p.ext=newExt; p.dimScale=ed.scale; p.dimRef=ed.ref||null; bumpRev(p); p.up.ann=false; p.up.json=false;
    return savePhoto(p);
  }).then(function(){
    if(cur===p){ if(curUrl)URL.revokeObjectURL(curUrl); curUrl=URL.createObjectURL(p.annBlob||p.blob); $("mImg").src=curUrl; showDimList(p); }
    closeEditor(); renderStatus(); renderList(); pump();
  });
});


/* Bedienung am PC: Mausrad zoomt (1 bis 4 fach, in kleinen Schritten) */
stage.addEventListener("wheel",function(e){
  if(!ed.img||$("editor").hidden) return; e.preventDefault();
  var z=Math.max(1,Math.min(6,Math.round(ed.zoom*(e.deltaY<0?1.2:1/1.2)*100)/100)); if(z===ed.zoom) return;
  var r=stage.getBoundingClientRect(), fx=(stage.scrollLeft+(e.clientX-r.left))/(stage.scrollWidth||1), fy=(stage.scrollTop+(e.clientY-r.top))/(stage.scrollHeight||1);
  ed.zoom=z; applyZoom(); stage.scrollLeft=fx*stage.scrollWidth-(e.clientX-r.left); stage.scrollTop=fy*stage.scrollHeight-(e.clientY-r.top);
},{passive:false});
