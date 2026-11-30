"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Foto entzerren und messen. Vier Ecken einer rechteckigen Fläche (Tür, Wand, Fliesenfeld) werden gesetzt, das Foto wird geradegezogen,
   danach lassen sich Strecken zeichnen; die Werte rechnet die App aus einem Referenzmaß aus und sind von Hand korrigierbar.
   Die Rechenfunktionen (mz...) sind ohne Oberfläche testbar. Alles läuft auf dem Gerät. */

/* ---------- Rechnen ---------- */
// 8x8 lineares Gleichungssystem (Gauß mit Spaltenpivot)
function mzSolve(A,b){
  var n=b.length, i, j, k, M=A.map(function(r,i){return r.concat([b[i]])});
  for(i=0;i<n;i++){
    var p=i; for(j=i+1;j<n;j++) if(Math.abs(M[j][i])>Math.abs(M[p][i])) p=j;
    if(Math.abs(M[p][i])<1e-12) return null;
    var t=M[i]; M[i]=M[p]; M[p]=t;
    for(j=i+1;j<n;j++){ var f=M[j][i]/M[i][i]; for(k=i;k<=n;k++) M[j][k]-=f*M[i][k] }
  }
  var x=new Array(n);
  for(i=n-1;i>=0;i--){ var s=M[i][n]; for(j=i+1;j<n;j++) s-=M[i][j]*x[j]; x[i]=s/M[i][i] }
  return x;
}
// Homographie H (3x3 als 9er-Liste): Rechteck (0,0),(w,0),(w,h),(0,h) -> Bildpunkte q[0..3]
function mzHomog(w,h,q){
  var r=[[0,0],[w,0],[w,h],[0,h]], A=[], b=[];
  for(var i=0;i<4;i++){ var x=r[i][0], y=r[i][1], u=q[i].x, v=q[i].y;
    A.push([x,y,1,0,0,0,-u*x,-u*y]); b.push(u); A.push([0,0,0,x,y,1,-v*x,-v*y]); b.push(v) }
  var s=mzSolve(A,b); return s?s.concat([1]):null;
}
function mzApply(H,x,y){ var d=H[6]*x+H[7]*y+H[8]; return {x:(H[0]*x+H[1]*y+H[2])/d,y:(H[3]*x+H[4]*y+H[5])/d} }
function mzDist(a,b){ return Math.hypot(a.x-b.x,a.y-b.y) }
// Seitenverhältnis (Breite/Höhe) der Rechteckfläche aus ihrem Bild; Bildmitte = Hauptpunkt, quadratische Pixel (Zhang/He)
function mzAspect(q,W,H){
  var c={x:W/2,y:H/2}, qq=q.map(function(p){return {x:p.x-c.x,y:p.y-c.y}}), h=mzHomog(1,1,qq);
  var edge=((mzDist(q[0],q[1])+mzDist(q[3],q[2]))/2)/(((mzDist(q[0],q[3])+mzDist(q[1],q[2]))/2)||1);
  if(!h) return edge;
  var c1=[h[0],h[3],h[6]], c2=[h[1],h[4],h[7]], den=c1[2]*c2[2];
  if(Math.abs(den)<1e-9) return edge;
  var f2=-(c1[0]*c2[0]+c1[1]*c2[1])/den, f=Math.sqrt(f2), m=Math.max(W,H);
  if(!(f2>0)||f<0.3*m||f>6*m) return edge;
  var a=Math.hypot(c1[0]/f,c1[1]/f,c1[2]), b=Math.hypot(c2[0]/f,c2[1]/f,c2[2]);
  var r=a/b; return (r>0.05&&r<20)?r:edge;
}
function mzConvex(q){
  var s=0; for(var i=0;i<4;i++){ var a=q[i], b=q[(i+1)%4], c=q[(i+2)%4], z=(b.x-a.x)*(c.y-b.y)-(b.y-a.y)*(c.x-b.x); if(Math.abs(z)<1e-6) return false; if(!s) s=z>0?1:-1; else if((z>0?1:-1)!==s) return false }
  return true;
}
function mzArea(q){ var a=0; for(var i=0;i<4;i++){ var p=q[i], n=q[(i+1)%4]; a+=p.x*n.y-n.x*p.y } return Math.abs(a)/2 }
// Ecken-Reihenfolge: links oben, rechts oben, rechts unten, links unten
function mzOrder(q){
  var cx=0, cy=0; q.forEach(function(p){cx+=p.x/4;cy+=p.y/4});
  var s=q.slice().sort(function(a,b){return Math.atan2(a.y-cy,a.x-cx)-Math.atan2(b.y-cy,b.x-cx)}); // im Uhrzeigersinn ab links oben-ish
  var best=0, bv=1e18; s.forEach(function(p,i){ var v=p.x+p.y; if(v<bv){bv=v;best=i} });
  return [s[best],s[(best+1)%4],s[(best+2)%4],s[(best+3)%4]];
}
// Entzerren: Quelle (Canvas/Bild) -> neues Canvas mit Größe ow x oh
function mzWarp(src,q,ow,oh){
  var sw=src.naturalWidth||src.width, sh=src.naturalHeight||src.height, sc=document.createElement("canvas"); sc.width=sw; sc.height=sh;
  var sx=sc.getContext("2d"); sx.drawImage(src,0,0); var sd=sx.getImageData(0,0,sw,sh).data;
  var H=mzHomog(ow,oh,q); if(!H) return null;
  var out=document.createElement("canvas"); out.width=ow; out.height=oh; var ox=out.getContext("2d"), od=ox.createImageData(ow,oh), o=od.data;
  for(var y=0;y<oh;y++) for(var x=0;x<ow;x++){
    var d=H[6]*x+H[7]*y+H[8], u=(H[0]*x+H[1]*y+H[2])/d, v=(H[3]*x+H[4]*y+H[5])/d, i=(y*ow+x)*4;
    if(u<0||v<0||u>sw-1||v>sh-1){ o[i]=o[i+1]=o[i+2]=255; o[i+3]=255; continue }
    var x0=u|0, y0=v|0, fx=u-x0, fy=v-y0, x1=Math.min(x0+1,sw-1), y1=Math.min(y0+1,sh-1), a=(y0*sw+x0)*4, b=(y0*sw+x1)*4, c=(y1*sw+x0)*4, e=(y1*sw+x1)*4;
    for(var k=0;k<3;k++) o[i+k]=(sd[a+k]*(1-fx)+sd[b+k]*fx)*(1-fy)+(sd[c+k]*(1-fx)+sd[e+k]*fx)*fy;
    o[i+3]=255;
  }
  ox.putImageData(od,0,0); return out;
}

/* ---------- Objektiv-Verzeichnung (Weitwinkel) ----------
   Modell: n_verzerrt = n_gerade · (1 + k·|n_gerade|²), n = (Pixel − Mitte) / (längere Seite / 2). k < 0: Tonne (Weitwinkel), k > 0: Kissen.
   Ohne Korrektur liegen die Messwerte bei Weitwinkelfotos mehrere Zentimeter pro Meter daneben. */
function mzUdSolve(k,rd){ // Radius im geraden Bild aus Radius im verzerrten Bild (Newton)
  var r=rd; for(var i=0;i<12;i++){ var f=r+k*r*r*r-rd, d=1+3*k*r*r; if(Math.abs(d)<1e-6) break; r-=f/d; if(r<0){ r=0; break } } return r;
}
function mzUdGeom(W,H,k){
  var s=Math.max(W,H)/2, m=1;
  if(k<0){ var rd=Math.hypot(W/2/s,H/2/s), ru=mzUdSolve(k,rd); m=Math.min(1.6,Math.max(1,ru/rd)) }
  var Wo=Math.round(W*m), Ho=Math.round(H*m);
  return {s:s,k:k,cx:W/2,cy:H/2,ox:Wo/2,oy:Ho/2,Wo:Wo,Ho:Ho,W:W,H:H};
}
function mzUdFwd(g,p){ // Originalpixel -> Pixel im geraden Bild
  var nx=(p.x-g.cx)/g.s, ny=(p.y-g.cy)/g.s, rd=Math.hypot(nx,ny); if(rd<1e-9) return {x:g.ox,y:g.oy};
  var f=mzUdSolve(g.k,rd)/rd; return {x:g.ox+g.s*nx*f,y:g.oy+g.s*ny*f};
}
function mzUdBack(g,p){ // Pixel im geraden Bild -> Originalpixel
  var ux=(p.x-g.ox)/g.s, uy=(p.y-g.oy)/g.s, f=1+g.k*(ux*ux+uy*uy); return {x:g.cx+g.s*ux*f,y:g.cy+g.s*uy*f};
}
function mzUdCanvas(src,k){
  var W=src.naturalWidth||src.width, H=src.naturalHeight||src.height, g=mzUdGeom(W,H,k);
  var sc=document.createElement("canvas"); sc.width=W; sc.height=H; var sx=sc.getContext("2d"); sx.drawImage(src,0,0); var sd=sx.getImageData(0,0,W,H).data;
  var out=document.createElement("canvas"); out.width=g.Wo; out.height=g.Ho; var ox=out.getContext("2d"), od=ox.createImageData(g.Wo,g.Ho), o=od.data;
  for(var y=0;y<g.Ho;y++) for(var x=0;x<g.Wo;x++){
    var ux=(x-g.ox)/g.s, uy=(y-g.oy)/g.s, f=1+k*(ux*ux+uy*uy), u=g.cx+g.s*ux*f, v=g.cy+g.s*uy*f, i=(y*g.Wo+x)*4;
    if(u<0||v<0||u>W-1||v>H-1||f<=0){ o[i]=o[i+1]=o[i+2]=40; o[i+3]=255; continue }
    var x0=u|0, y0=v|0, fx=u-x0, fy=v-y0, x1=Math.min(x0+1,W-1), y1=Math.min(y0+1,H-1), a=(y0*W+x0)*4, b=(y0*W+x1)*4, c=(y1*W+x0)*4, e=(y1*W+x1)*4;
    for(var j=0;j<3;j++) o[i+j]=(sd[a+j]*(1-fx)+sd[b+j]*fx)*(1-fy)+(sd[c+j]*(1-fx)+sd[e+j]*fx)*fy;
    o[i+3]=255;
  }
  ox.putImageData(od,0,0); out.mzGeom=g; return out;
}
/* Schätzt k aus den vier Kanten der gesetzten Fläche: Kanten müssen nach der Korrektur gerade sein. Liefert {k,rms0,rms,n} oder null. */
function mzEstK(img,q){
  var W=img.naturalWidth||img.width, H=img.naturalHeight||img.height, sc=Math.min(1,1400/Math.max(W,H)), w=Math.max(16,Math.round(W*sc)), h=Math.max(16,Math.round(H*sc));
  var c=document.createElement("canvas"); c.width=w; c.height=h; var cx=c.getContext("2d"); cx.drawImage(img,0,0,w,h); var d=cx.getImageData(0,0,w,h).data, g0=new Float32Array(w*h), g=new Float32Array(w*h), i, x, y;
  for(i=0;i<w*h;i++) g0[i]=0.299*d[i*4]+0.587*d[i*4+1]+0.114*d[i*4+2];
  for(y=1;y<h-1;y++) for(x=1;x<w-1;x++){ var sm=0; for(var dy=-1;dy<=1;dy++) for(var dx=-1;dx<=1;dx++) sm+=g0[(y+dy)*w+x+dx]; g[y*w+x]=sm/9 }
  function gr(px,py){ var X=Math.round(px), Y=Math.round(py); if(X<2||Y<2||X>w-3||Y>h-3) return null;
    return [-g[(Y-1)*w+X-1]-2*g[Y*w+X-1]-g[(Y+1)*w+X-1]+g[(Y-1)*w+X+1]+2*g[Y*w+X+1]+g[(Y+1)*w+X+1], -g[(Y-1)*w+X-1]-2*g[(Y-1)*w+X]-g[(Y-1)*w+X+1]+g[(Y+1)*w+X-1]+2*g[(Y+1)*w+X]+g[(Y+1)*w+X+1]] }
  var edges=[];
  for(var e=0;e<4;e++){
    var a={x:q[e].x*sc,y:q[e].y*sc}, b={x:q[(e+1)%4].x*sc,y:q[(e+1)%4].y*sc}, L=Math.hypot(b.x-a.x,b.y-a.y); if(L<w*0.15) continue;
    var tx=(b.x-a.x)/L, ty=(b.y-a.y)/L, nx=-ty, ny=tx, R=Math.max(4,0.03*L), pts=[], str=[], cand=[], pos=[], neg=[];
    for(i=0;i<=64;i++){ var t=0.06+0.88*i/64, bx=a.x+(b.x-a.x)*t, by=a.y+(b.y-a.y)*t, bp=0, dp=0, bn=0, dn=0;
      for(var dd=-R;dd<=R;dd+=0.5){ var G=gr(bx+nx*dd,by+ny*dd); if(!G) continue; var v=G[0]*nx+G[1]*ny; if(v>bp){ bp=v; dp=dd } if(-v>bn){ bn=-v; dn=dd } }
      cand.push({bx:bx,by:by,bp:bp,dp:dp,bn:bn,dn:dn}); pos.push(bp); neg.push(bn) }
    function med(a2){ return a2.slice().sort(function(m,n){return m-n})[Math.floor(a2.length/2)] }
    var useP=med(pos)>=med(neg);       // immer dieselbe Kantenrichtung (z. B. hell→dunkel), sonst springt die Messung zwischen Innen- und Außenkante eines Rahmens
    cand.forEach(function(cd){ var st=useP?cd.bp:cd.bn, d2=useP?cd.dp:cd.dn; if(st>0){ pts.push({x:(cd.bx+nx*d2)/sc,y:(cd.by+ny*d2)/sc}); str.push(st) } });
    if(pts.length<24) continue;
    var ms=str.slice().sort(function(m,n){return m-n})[Math.floor(str.length/2)]; if(ms<25) continue;      // zu wenig Kontrast
    var keep=[]; pts.forEach(function(p,j){ if(str[j]>=ms*0.4) keep.push(p) }); if(keep.length>=20) edges.push(keep);
  }
  if(edges.length<2) return null;
  function resid(k){
    var g2=mzUdGeom(W,H,k), tot=0, cnt=0;
    edges.forEach(function(E){
      var P=E.map(function(p){ var r=mzUdFwd(g2,p); return {x:(r.x-g2.ox)/g2.s,y:(r.y-g2.oy)/g2.s} }), mx=0,my=0,n=P.length; P.forEach(function(p){mx+=p.x/n;my+=p.y/n});
      var sxx=0,sxy=0,syy=0; P.forEach(function(p){ var u=p.x-mx,v=p.y-my; sxx+=u*u; sxy+=u*v; syy+=v*v });
      var lam=(sxx+syy)/2-Math.sqrt(Math.pow((sxx-syy)/2,2)+sxy*sxy);   // kleinster Eigenwert = Summe der Abstandsquadrate
      tot+=Math.max(0,lam); cnt+=n;
    });
    return Math.sqrt(tot/cnt);
  }
  var bk=0, br=resid(0), r0=br, kk;
  for(kk=-0.35;kk<=0.101;kk+=0.01){ var rr=resid(kk); if(rr<br){ br=rr; bk=kk } }
  for(kk=bk-0.01;kk<=bk+0.0101;kk+=0.002){ var r2=resid(kk); if(r2<br){ br=r2; bk=kk } }
  return {k:Math.round(bk*1000)/1000,rms0:r0,rms:br,n:edges.length};
}

/* ---------- Automatische Eckensuche (Kanten + Hough-Linien), nur ein Vorschlag ---------- */
function mzAuto(img){
  var iw=img.naturalWidth||img.width, ih=img.naturalHeight||img.height, s=Math.min(1,360/Math.max(iw,ih)), w=Math.max(8,Math.round(iw*s)), h=Math.max(8,Math.round(ih*s));
  var c=document.createElement("canvas"); c.width=w; c.height=h; var cx=c.getContext("2d"); cx.drawImage(img,0,0,w,h);
  var d=cx.getImageData(0,0,w,h).data, g=new Float32Array(w*h), i, x, y;
  for(i=0;i<w*h;i++) g[i]=0.299*d[i*4]+0.587*d[i*4+1]+0.114*d[i*4+2];
  var t=new Float32Array(w*h); // 2x Box-Weichzeichnung 3x3
  for(var pass=0;pass<2;pass++){ for(y=1;y<h-1;y++) for(x=1;x<w-1;x++){ var sum=0; for(var dy=-1;dy<=1;dy++) for(var dx=-1;dx<=1;dx++) sum+=g[(y+dy)*w+x+dx]; t[y*w+x]=sum/9 } var sw=g; g=t; t=sw }
  var mag=new Float32Array(w*h), ang=new Float32Array(w*h), mean=0, n=0;
  for(y=4;y<h-4;y++) for(x=4;x<w-4;x++){
    var gx=-g[(y-1)*w+x-1]-2*g[y*w+x-1]-g[(y+1)*w+x-1]+g[(y-1)*w+x+1]+2*g[y*w+x+1]+g[(y+1)*w+x+1],
        gy=-g[(y-1)*w+x-1]-2*g[(y-1)*w+x]-g[(y-1)*w+x+1]+g[(y+1)*w+x-1]+2*g[(y+1)*w+x]+g[(y+1)*w+x+1];
    var m=Math.hypot(gx,gy); mag[y*w+x]=m; ang[y*w+x]=Math.atan2(gy,gx); mean+=m; n++;
  }
  mean/=n; var sd=0; for(i=0;i<w*h;i++) sd+=(mag[i]-mean)*(mag[i]-mean); sd=Math.sqrt(sd/(w*h)); var thr=mean+1.2*sd;
  var T=180, diag=Math.ceil(Math.hypot(w,h)), R=2*diag+1, acc=new Float32Array(T*R), cs=[], sn=[], th;
  for(th=0;th<T;th++){ cs.push(Math.cos(th*Math.PI/T)); sn.push(Math.sin(th*Math.PI/T)) }
  for(y=1;y<h-1;y++) for(x=1;x<w-1;x++){
    var mm=mag[y*w+x]; if(mm<thr) continue;
    var a=ang[y*w+x], t0=Math.round(((a<0?a+Math.PI:a)%Math.PI)/Math.PI*T)%T;
    for(var dt=-6;dt<=6;dt++){ th=(t0+dt+T)%T; var rho=Math.round(x*cs[th]+y*sn[th])+diag; acc[th*R+rho]+=mm }
  }
  // Spitzen mit Unterdrückung benachbarter Linien
  var peaks=[]; for(th=0;th<T;th++) for(var r=2;r<R-2;r++){ var v=acc[th*R+r]; if(v>0) peaks.push({th:th,r:r-diag,v:v}) }
  peaks.sort(function(a,b){return b.v-a.v}); var lines=[];
  for(i=0;i<peaks.length&&lines.length<14;i++){ var p=peaks[i], ok=true;
    for(var j=0;j<lines.length;j++){ var dth=Math.min(Math.abs(p.th-lines[j].th),T-Math.abs(p.th-lines[j].th)); if(dth<=10&&Math.abs(p.r-lines[j].r)<=Math.max(6,w*0.03)){ ok=false; break } if(dth<=2&&Math.abs(p.r+lines[j].r)<4&&Math.abs(p.th-lines[j].th)>T/2){ ok=false; break } }
    if(ok) lines.push(p);
  }
  if(lines.length<4) return null;
  function dirOf(l){ var a=(l.th+90)%180; return a } // Richtung der Linie in Grad
  var hor=[], ver=[]; lines.forEach(function(l){ var a=dirOf(l); if(a<=45||a>=135) hor.push(l); else ver.push(l) });
  mzAuto.last={lines:lines.map(function(l){return [l.th,l.r,Math.round(l.v)]}),hor:hor.length,ver:ver.length,w:w,h:h};
  if(hor.length<2||ver.length<2) return null;
  function inter(a,b){ var A1=cs[a.th],B1=sn[a.th],A2=cs[b.th],B2=sn[b.th], det=A1*B2-A2*B1; if(Math.abs(det)<1e-3) return null; return {x:(a.r*B2-b.r*B1)/det,y:(A1*b.r-A2*a.r)/det} }
  var best=null, bs=0, mx=0.02*w, my=0.02*h;
  for(var a1=0;a1<hor.length;a1++) for(var a2=a1+1;a2<hor.length;a2++) for(var b1=0;b1<ver.length;b1++) for(var b2=b1+1;b2<ver.length;b2++){
    var P=[inter(hor[a1],ver[b1]),inter(hor[a1],ver[b2]),inter(hor[a2],ver[b2]),inter(hor[a2],ver[b1])]; if(P.some(function(p){return !p})) continue;
    if(P.some(function(p){return p.x<-mx||p.y<-my||p.x>w+mx||p.y>h+my})) continue;
    var q=mzOrder(P); if(!mzConvex(q)) continue; var ar=mzArea(q)/(w*h); if(ar<0.06||ar>0.98) continue;
    var sc=(hor[a1].v+hor[a2].v+ver[b1].v+ver[b2].v)*Math.sqrt(ar); if(sc>bs){ bs=sc; best=q }
  }
  if(!best) return null;
  return best.map(function(p){ return {x:Math.min(iw,Math.max(0,p.x/s)),y:Math.min(ih,Math.max(0,p.y/s))} });
}

/* ---------- Lupe und Ecken-Griffe ---------- */
function mzLoupe(ctx,img,px,py,cw,ch,k){
  // Lupe oben auf der Seite, die dem Finger gegenüberliegt; 3-fache Vergrößerung um den Punkt
  var R=Math.round(Math.min(cw,ch)*0.17), M=3, lx=px<cw/2?cw-R-12:R+12, ly=R+12;
  ctx.save(); ctx.beginPath(); ctx.arc(lx,ly,R,0,Math.PI*2); ctx.clip(); ctx.fillStyle="#222"; ctx.fillRect(lx-R,ly-R,R*2,R*2);
  var sw=(R*2)/(M*k), sx=px/k-sw/2, sy=py/k-sw/2; ctx.drawImage(img,sx,sy,sw,sw,lx-R,ly-R,R*2,R*2);
  ctx.strokeStyle="rgba(255,0,60,.95)"; ctx.lineWidth=1.5; ctx.beginPath(); ctx.moveTo(lx-R,ly); ctx.lineTo(lx+R,ly); ctx.moveTo(lx,ly-R); ctx.lineTo(lx,ly+R); ctx.stroke(); ctx.restore();
  ctx.strokeStyle="#fff"; ctx.lineWidth=3; ctx.beginPath(); ctx.arc(lx,ly,R,0,Math.PI*2); ctx.stroke(); ctx.strokeStyle="#111"; ctx.lineWidth=1; ctx.beginPath(); ctx.arc(lx,ly,R+1.5,0,Math.PI*2); ctx.stroke();
}
/* Vier Ecken ziehen. o: {canvas,img,pts,rect,grid,onChange}; liefert {draw,sel,nudge,destroy} */
function mzQuad(o){
  var cv=o.canvas, cx=cv.getContext("2d"), img=o.img, iw=img.naturalWidth||img.width, ih=img.naturalHeight||img.height, st={sel:0,drag:-1,k:1,pts:o.pts.map(function(p){return {x:p.x,y:p.y}})};
  function size(){ var w=Math.max(260,(cv.parentNode.clientWidth||600)*(o.zoomf?o.zoomf():1)); cv.width=w; cv.height=Math.round(w*ih/iw); st.k=cv.width/iw }
  function pos(e){ var r=cv.getBoundingClientRect(); return {x:(e.clientX-r.left)/r.width*cv.width,y:(e.clientY-r.top)/r.height*cv.height} }
  function draw(){
    var k=st.k; cx.clearRect(0,0,cv.width,cv.height); cx.drawImage(img,0,0,cv.width,cv.height);
    var P=st.pts.map(function(p){return {x:p.x*k,y:p.y*k}});
    cx.save(); cx.fillStyle="rgba(0,0,0,.28)"; cx.beginPath(); cx.rect(0,0,cv.width,cv.height); cx.moveTo(P[0].x,P[0].y); for(var i=3;i>=0;i--) cx.lineTo(P[i].x,P[i].y); cx.closePath(); cx.fill("evenodd"); cx.restore();
    if(o.grid){ var H=mzHomog(8,8,P), N=8; if(H){ cx.strokeStyle="rgba(255,214,0,.85)"; cx.lineWidth=1; for(var g=1;g<N;g++){ var a=mzApply(H,g,0), b=mzApply(H,g,8), c=mzApply(H,0,g), d=mzApply(H,8,g); cx.beginPath(); cx.moveTo(a.x,a.y); cx.lineTo(b.x,b.y); cx.moveTo(c.x,c.y); cx.lineTo(d.x,d.y); cx.stroke() } } }
    cx.lineWidth=3; cx.strokeStyle="#fff"; cx.beginPath(); P.forEach(function(p,i){ i?cx.lineTo(p.x,p.y):cx.moveTo(p.x,p.y) }); cx.closePath(); cx.stroke();
    cx.lineWidth=1.2; cx.strokeStyle="#e11d1d"; cx.stroke();
    P.forEach(function(p,i){ cx.beginPath(); cx.arc(p.x,p.y,i===st.sel?15:12,0,Math.PI*2); cx.fillStyle=i===st.sel?"rgba(255,0,60,.35)":"rgba(255,255,255,.35)"; cx.fill(); cx.lineWidth=2.5; cx.strokeStyle=i===st.sel?"#e11d1d":"#fff"; cx.stroke(); cx.fillStyle="#111"; cx.font="bold 11px system-ui"; cx.textAlign="center"; cx.fillText(String(i+1),p.x,p.y+4) });
    if(st.drag>=0) mzLoupe(cx,img,P[st.drag].x,P[st.drag].y,cv.width,cv.height,k);
  }
  function setPt(i,x,y){
    x=Math.max(0,Math.min(iw,x)); y=Math.max(0,Math.min(ih,y)); var p=st.pts;
    if(o.rect){ // Rechteck: Nachbarecken folgen
      var ox=i===0||i===3?2:0, oy=i===0||i===1?2:0; // gegenüberliegende Ecke bleibt
      var opp=p[(i+2)%4]; var x0=Math.min(x,opp.x), x1=Math.max(x,opp.x), y0=Math.min(y,opp.y), y1=Math.max(y,opp.y);
      st.pts=[{x:x0,y:y0},{x:x1,y:y0},{x:x1,y:y1},{x:x0,y:y1}];
      // aktive Ecke nach Sortierung wiederfinden
      var sx=x<opp.x, sy=y<opp.y; st.sel=sx?(sy?0:3):(sy?1:2); st.drag=st.drag>=0?st.sel:-1;
    } else { p[i]={x:x,y:y} }
    if(o.onChange) o.onChange(st.pts);
  }
  function down(e){
    var m=pos(e), best=-1, bd=1e9; st.pts.forEach(function(p,i){ var d=Math.hypot(p.x*st.k-m.x,p.y*st.k-m.y); if(d<bd){bd=d;best=i} });
    if(bd>46*(cv.width/Math.max(1,cv.getBoundingClientRect().width))) return; // nur nahe an einem Griff
    st.sel=best; st.drag=best; try{cv.setPointerCapture(e.pointerId)}catch(x){} e.preventDefault(); draw();
  }
  function move(e){ if(st.drag<0) return; var m=pos(e); setPt(st.drag,m.x/st.k,m.y/st.k); draw(); e.preventDefault() }
  function up(){ if(st.drag<0) return; st.drag=-1; draw() }
  cv.style.touchAction="none"; cv.style.cursor="crosshair"; cv.addEventListener("pointerdown",down); cv.addEventListener("pointermove",move); cv.addEventListener("pointerup",up); cv.addEventListener("pointercancel",up);
  size(); draw();
  return {draw:draw,resize:function(){size();draw()},pts:function(){return st.pts.map(function(p){return {x:p.x,y:p.y}})},set:function(q){ st.pts=q.map(function(p){return {x:p.x,y:p.y}}); draw(); if(o.onChange) o.onChange(st.pts) },
    sel:function(){return st.sel},pick:function(i){st.sel=i;draw()},nudge:function(dx,dy){ var p=st.pts[st.sel]; setPt(st.sel,p.x+dx,p.y+dy); draw() },
    destroy:function(){ cv.removeEventListener("pointerdown",down); cv.removeEventListener("pointermove",move); cv.removeEventListener("pointerup",up); cv.removeEventListener("pointercancel",up) }};
}

/* ---------- Messen auf dem geraden Bild ---------- */
var mz={zoom:1,img:null,quad:null,qw:null,rect:null,out:null,sc:null,lines:[],sel:-1,tool:"line",unit:"mm",loc:null,drag:null,tmp:null,orig:null,origBlob:null,step:"a"};
function mzUnitF(u){ return u==="m"?1000:u==="cm"?10:1 }
function mzFmt(mm){ var f=mzUnitF(mz.unit), v=mm/f; return (f===1?Math.round(v):(Math.round(v*100)/100)).toString().replace(".",",")+" "+mz.unit }
function mzLen(l){ return Math.hypot(l.x2-l.x1,l.y2-l.y1) }
/* ---------- Messhilfe für Dinge vor der Wand (andere Ebene) ----------
   Du ziehst eine Strecke rechtwinklig zur Wand (Anfang an der Wand, Ende vorn an der Kante) und gibst ihre Tiefe ein (z. B. Arbeitsplatte 630).
   Daraus rechnet die App die Brennweite der Kamera und danach die wahren Längen auf der Ebene im Abstand der Tiefe. */
function mzPlaneMap(Hw,f,cx,cy,d){
  function Ki(v){ return [(v[0]-cx*v[2])/f,(v[1]-cy*v[2])/f,v[2]] }
  function dot(a,b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]} function nr(a){return Math.hypot(a[0],a[1],a[2])}
  var c1=Ki([Hw[0],Hw[3],Hw[6]]), c2=Ki([Hw[1],Hw[4],Hw[7]]), c3=Ki([Hw[2],Hw[5],Hw[8]]), lam=2/(nr(c1)+nr(c2)), r1=c1.map(function(x){return x*lam}), r2=c2.map(function(x){return x*lam}), t=c3.map(function(x){return x*lam});
  if(t[2]<0){ r1=r1.map(function(x){return -x}); r2=r2.map(function(x){return -x}); t=t.map(function(x){return -x}) }
  var r3=[r1[1]*r2[2]-r1[2]*r2[1],r1[2]*r2[0]-r1[0]*r2[2],r1[0]*r2[1]-r1[1]*r2[0]], C=[-dot(r1,t),-dot(r2,t),-dot(r3,t)], h=(C[2]>=0?1:-1)*d;
  return function(p){ var dir=Ki([p.x,p.y,1]), w=[dot(r1,dir),dot(r2,dir),dot(r3,dir)], mu=(h-C[2])/w[2]; return {x:C[0]+mu*w[0],y:C[1]+mu*w[1]} };
}
function mzPM(){
  var dl=null; mz.lines.forEach(function(l){ if(!dl&&l.dp&&l.v>0) dl=l });
  if(!dl||!mz.sc||!mz.q0||!mz.out||!mz.img) return null;
  var key=[dl.x1,dl.y1,dl.x2,dl.y2,dl.v,mz.sc,mz.q0.map(function(p){return p.x+","+p.y}).join(";")].join("|"); if(mz.pmKey===key) return mz.pmObj;
  var ow=mz.out.width, oh=mz.out.height, Hg=mzHomog(ow,oh,mz.q0), W=mz.img.naturalWidth||mz.img.width, H=mz.img.naturalHeight||mz.img.height, m=Math.max(W,H), o={Hg:Hg,pm:null,msg:""};
  if(!Hg){ o.msg="Die Ecken passen nicht." }
  else {
    var Hw=Hg.slice(); [0,3,6,1,4,7].forEach(function(i){ Hw[i]/=mz.sc });
    var u1=mzApply(Hg,dl.x1,dl.y1), u2=mzApply(Hg,dl.x2,dl.y2), wa={x:dl.x1*mz.sc,y:dl.y1*mz.sc}, d=dl.v;
    if(mzDist(u1,u2)<0.025*m){ o.msg="Die Tiefenlinie ist im Bild zu kurz (zu nah an der Bildmitte). Ziehe sie an einer Kante, die vom Bildzentrum weit entfernt ist." }
    else {
      var best=1e18, bf=0;
      for(var f=0.4*m;f<=4*m;f*=1.01){ var b=mzPlaneMap(Hw,f,W/2,H/2,d)(u2), e=Math.hypot(b.x-wa.x,b.y-wa.y); if(e<best){ best=e; bf=f } }
      if(best>0.08*d||bf<=0.41*m||bf>=3.9*m) o.msg="Die Tiefenlinie passt nicht zur Fläche (Abweichung "+Math.round(best)+" mm). Anfang an der Wand, Ende an der vorderen Kante, rechtwinklig zur Wand?";
      else { o.pm=mzPlaneMap(Hw,bf,W/2,H/2,d); o.f=bf; o.msg="Tiefe "+Math.round(d)+" mm gesetzt (Kamera-Brennweite aus der Tiefenlinie berechnet). Strecken mit „Vorn“ gelten für die Ebene "+Math.round(d)+" mm vor der Wand." }
    }
  }
  mz.pmKey=key; mz.pmObj=o; return o;
}
function mzVal(l){
  if(l.dp) return l.v!=null?l.v:null;
  if(l.v!=null) return l.v;
  if(l.pl){ var P=mzPM(); if(!P||!P.pm) return null; return mzDist(P.pm(mzApply(P.Hg,l.x1,l.y1)),P.pm(mzApply(P.Hg,l.x2,l.y2))) }
  return mz.sc?mzLen(l)*mz.sc:null;
}
function mzEl(){
  var m=$("mzModal"); if(m) return m;
  m=document.createElement("div"); m.id="mzModal"; m.className="modal"; m.hidden=true; m.style.cssText="position:fixed;inset:0;z-index:80;background:var(--bg,#fff);overflow:auto";
  m.innerHTML='<div class="sheet" role="dialog" aria-modal="true" aria-label="Foto entzerren und messen" style="max-width:980px;margin:0 auto;padding:12px">'+
    '<div class="row" style="justify-content:space-between;align-items:center;margin-bottom:8px"><h2 style="margin:0" id="mzTitle">Foto messen</h2><button type="button" id="mzX">Abbrechen</button></div>'+
    '<div id="mzHelp" class="help" style="margin:0 0 8px"></div><div class="row" style="gap:6px;align-items:center;margin-bottom:6px"><button type="button" class="small" data-mz="z-" aria-label="Verkleinern">−</button><span id="mzZ" style="min-width:52px;text-align:center">100 %</span><button type="button" class="small" data-mz="z+" aria-label="Vergrößern">+</button><button type="button" class="small" data-mz="z1">Einpassen</button><span class="help" style="margin:0">Am PC: Mausrad zoomt, Pfeiltasten verschieben die gewählte Ecke (Umschalt = grob), Entf löscht die gewählte Strecke, Esc schließt.</span></div><div id="mzStage" style="position:relative;overflow:auto;max-height:76vh;border-radius:8px"><canvas id="mzCv" style="display:block;margin:0 auto;border-radius:8px;background:#222;cursor:crosshair"></canvas></div><div id="mzTools" style="margin-top:8px"></div></div>';
  document.body.appendChild(m);
  $("mzX").addEventListener("click",function(){ mzClose() });
  m.addEventListener("click",mzClick); m.addEventListener("change",mzChange); m.addEventListener("input",mzInput);
  return m;
}
function mzApplyZoom(fx,fy){
  var st=$("mzStage"), cv=$("mzCv"); if(!st||!cv) return; var z=mz.zoom, old=cv.getBoundingClientRect(), px=fx==null?0.5:fx, py=fy==null?0.5:fy;
  cv.style.width=z>1?(z*100)+"%":""; cv.style.maxWidth=z>1?"none":"100%"; cv.style.maxHeight=z>1?"none":"72vh";
  if(mz.step==="a"&&mz.quad) mz.quad.resize();
  var nw=cv.getBoundingClientRect(); st.scrollLeft=Math.max(0,(st.scrollLeft+px*old.width)*(nw.width/Math.max(1,old.width))-px*st.clientWidth); st.scrollTop=Math.max(0,(st.scrollTop+py*old.height)*(nw.height/Math.max(1,old.height))-py*st.clientHeight);
  var l=$("mzZ"); if(l) l.textContent=Math.round(z*100)+" %";
}
function mzSetZoom(z,fx,fy){ mz.zoom=Math.max(1,Math.min(5,z)); mzApplyZoom(fx,fy) }
function mzClose(){ if(mz.quad){mz.quad.destroy();mz.quad=null} mzBindLines(false); var m=$("mzModal"); if(m) m.hidden=true; mz.img=null; mz.out=null }
function mzOpenBlob(blob,opts){
  opts=opts||{}; return blobToImage(blob).then(function(img){
    mz.img=img; mz.img0=img; mz.k=0; mz.ug=null; mz.tilt=opts.tilt||null; mz.origBlob=blob; mz.fromNew=!!opts.isNew; mz.loc=opts.loc||S.loc; mz.out=null; mz.sc=null; mz.lines=[]; mz.sel=-1; mz.tool="line"; mz.unit="mm"; mz.rw=""; mz.rh=""; mz.keepOrig=!!opts.isNew;
    var iw=img.naturalWidth, ih=img.naturalHeight, ins=0.12;
    mz.q0=[{x:iw*ins,y:ih*ins},{x:iw*(1-ins),y:ih*ins},{x:iw*(1-ins),y:ih*(1-ins)},{x:iw*ins,y:ih*(1-ins)}];
    mzEl().hidden=false; mzStepA(false);
  });
}
function mzStepA(autoNow){
  mz.step="a"; mzBindLines(false); if(mz.quad){mz.quad.destroy();mz.quad=null}
  $("mzTitle").textContent="1 · Ecken setzen"; var cv=$("mzCv");
  $("mzHelp").innerHTML='Ziehe die vier nummerierten Punkte auf die Ecken einer <b>rechteckigen Fläche</b>, deren Maße du kennst oder messen willst (Wand, Tür, Fenster, Fliesenfeld). Beim Ziehen zeigt die Lupe die Stelle genau. Das gelbe Raster zeigt, ob die Linien parallel zu den Kanten laufen.';
  mz.zoom=1; mzApplyZoom(); mz.quad=mzQuad({canvas:cv,img:mz.img,pts:mz.q0,grid:true,zoomf:function(){return mz.zoom},onChange:function(q){ mz.q0=q }});
  $("mzTools").innerHTML='<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:8px"><button type="button" data-mz="auto">Ecken automatisch suchen</button><span class="help" style="margin:0">Fein einstellen (gewählter Punkt):</span><button type="button" class="small" data-mz="n-l">◀</button><button type="button" class="small" data-mz="n-u">▲</button><button type="button" class="small" data-mz="n-d">▼</button><button type="button" class="small" data-mz="n-r">▶</button></div>'+
    '<div class="row" style="gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px"><label style="flex:1;min-width:180px">Weitwinkel-Verzeichnung<input type="range" id="mzK" min="-35" max="10" step="1" value="'+Math.round(mz.k*100)+'" style="width:100%"></label><span id="mzKv" style="min-width:48px">'+(mz.k?mz.k.toFixed(2).replace(".",","):"aus")+'</span><button type="button" class="small" data-mz="kauto">Automatisch prüfen</button></div><div class="help" style="margin:0 0 8px">Weitwinkelfotos krümmen gerade Kanten. Das macht Maße um mehrere Zentimeter pro Meter ungenau. „Automatisch prüfen“ sucht die Krümmung an den vier Kanten der Fläche und richtet sie gerade. Bei normalen Fotos bleibt der Wert auf „aus“.</div>'+
    (mz.tilt&&(Math.abs(mz.tilt.r)>1.5||Math.abs(mz.tilt.p)>1.5)?'<div class="help" style="margin:0 0 8px;color:#B3261E"><b>Hinweis:</b> Die Kamera war beim Fotografieren um '+Math.abs(mz.tilt.p).toFixed(0)+'° gekippt und '+Math.abs(mz.tilt.r).toFixed(0)+'° gedreht. Das Foto ist nicht im Lot, Maße werden ungenauer. Für genaue Maße neu aufnehmen (Live-Kamera, Lot-Anzeige grün).</div>':'')+
    '<div class="help" style="margin:0 0 4px">Wirkliche Maße der Fläche (optional, aber am genauesten). Ohne Angabe schätzt die App das Seitenverhältnis aus der Perspektive; dann gibst du später eine Strecke mit bekannter Länge an.</div>'+
    '<div class="row" style="gap:8px;margin-bottom:8px"><input type="text" inputmode="decimal" id="mzRW" placeholder="Breite in mm" value="'+esc(mz.rw)+'" style="flex:1"><input type="text" inputmode="decimal" id="mzRH" placeholder="Höhe in mm" value="'+esc(mz.rh)+'" style="flex:1"></div>'+
    '<div id="mzMsg" class="help" role="status" style="min-height:20px"></div><div class="row" style="gap:8px"><button type="button" class="primary" data-mz="straight" style="flex:1">Geraderichten →</button></div>';
  if(autoNow) mzDoAuto();
}
function mzCornersOrig(){ var q=mz.quad?mz.quad.pts():mz.q0; return mz.ug?q.map(function(p){return mzUdBack(mz.ug,p)}):q }
function mzSetK(k){
  k=Math.max(-0.35,Math.min(0.1,k||0)); if(Math.abs(k)<0.004) k=0;
  var qo=mzCornersOrig(); mz.rw=($("mzRW")||{}).value||mz.rw; mz.rh=($("mzRH")||{}).value||mz.rh;
  mz.k=k; mz.img=k?mzUdCanvas(mz.img0,k):mz.img0; mz.ug=k?mz.img.mzGeom:null;
  mz.q0=k?qo.map(function(p){return mzUdFwd(mz.ug,p)}):qo;
  mzStepA(false);
}
function mzAutoK(){
  var m=$("mzMsg"); if(m) m.textContent="Prüfe die Kanten …";
  setTimeout(function(){
    var r=null; try{ r=mzEstK(mz.img0,mzCornersOrig()) }catch(e){}
    if(!r){ var mm=$("mzMsg"); if(mm) mm.textContent="Zu wenig klare Kanten für eine automatische Prüfung. Stelle die Verzeichnung von Hand ein oder lass sie auf „aus“."; return }
    var gain=r.rms0>0?1-r.rms/r.rms0:0, pxErr=r.rms0*Math.max(mz.img0.naturalWidth||mz.img0.width,mz.img0.naturalHeight||mz.img0.height)/2;
    if(pxErr<0.7||gain<0.35||Math.abs(r.k)<0.008){ mzSetK(0); var m2=$("mzMsg"); if(m2) m2.textContent="Die Kanten sind schon gerade (Abweichung unter "+Math.max(1,Math.round(pxErr))+" Pixel). Keine Korrektur nötig."; return }
    mzSetK(r.k); var m3=$("mzMsg"); if(m3) m3.textContent="Verzeichnung "+r.k.toFixed(2).replace(".",",")+" korrigiert (Kantenabweichung von "+pxErr.toFixed(1).replace(".",",")+" auf "+(r.rms*Math.max(mz.img0.naturalWidth||mz.img0.width,mz.img0.naturalHeight||mz.img0.height)/2).toFixed(1).replace(".",",")+" Pixel). Prüfe die Ecken noch einmal.";
  },30);
}
function mzDoAuto(){
  var q=null; try{ q=mzAuto(mz.img) }catch(e){}
  if(q){ mz.quad.set(q); $("mzMsg").textContent="Vorschlag gesetzt. Prüfe die vier Ecken und ziehe sie bei Bedarf nach." }
  else $("mzMsg").textContent="Keine eindeutige Fläche erkannt (zu wenig klare Kanten). Setze die Ecken von Hand."
}
function mzNum(v){ v=parseFloat(String(v||"").replace(",",".")); return isFinite(v)&&v>0?v:null }
function mzStraighten(){
  var q=mz.quad.pts(), iw=mz.img.naturalWidth||mz.img.width, ih=mz.img.naturalHeight||mz.img.height; q=mzOrder(q); mz.q0=q;
  if(!mzConvex(q)){ $("mzMsg").textContent="Die Ecken überschneiden sich. Bitte so setzen, dass ein Viereck entsteht."; return }
  mz.rw=$("mzRW").value; mz.rh=$("mzRH").value; var rw=mzNum(mz.rw), rh=mzNum(mz.rh), asp=mzAspect(q,iw,ih), est=false;
  if(rw&&rh) asp=rw/rh; else est=true;
  var top=mzDist(q[0],q[1]), bot=mzDist(q[3],q[2]), lef=mzDist(q[0],q[3]), rig=mzDist(q[1],q[2]), long=Math.max(top,bot,lef*asp,rig*asp);
  var ow=Math.round(Math.min(1800,Math.max(300,long))), oh=Math.round(ow/asp); if(oh>2200){ oh=2200; ow=Math.round(oh*asp) }
  if(ow<40||oh<40){ $("mzMsg").textContent="Die Fläche ist zu klein."; return }
  $("mzMsg").textContent="Rechne …";
  setTimeout(function(){
    var out=mzWarp(mz.img,q,ow,oh); if(!out){ $("mzMsg").textContent="Entzerren nicht möglich. Prüfe die Ecken."; return }
    mz.out=out; mz.asp=asp; mz.est=est; mz.sc=null;
    if(rw&&rh) mz.sc=rw/ow; else if(rw) mz.sc=rw/ow; else if(rh) mz.sc=rh/oh;
    mz.lines=[]; mz.sel=-1; mzStepB();
  },30);
}
function mzStepB(){
  mz.step="b"; if(mz.quad){mz.quad.destroy();mz.quad=null}
  $("mzTitle").textContent="2 · Messen"; var cv=$("mzCv"); cv.width=mz.out.width; cv.height=mz.out.height; mz.zoom=1; mzApplyZoom(); mz.tool="line"; mzBindLines(true); mzDraw(); mzTools();
  $("mzHelp").innerHTML=mz.sc?'Maßstab ist gesetzt'+(mz.est?' (aus einer Seite der Fläche; das Seitenverhältnis wurde geschätzt)':'')+'. Ziehe mit dem Finger oder Stift eine Strecke: die App rechnet die Länge aus. Werte kannst du in der Liste von Hand ändern.':'Ziehe zuerst <b>eine Strecke mit bekannter Länge</b> (z. B. eine Türbreite) und trage ihren Wert ein. Danach rechnet die App alle weiteren Strecken selbst. Werte kannst du immer von Hand ändern.';
  $("mzHelp").innerHTML+=' <b>Achtung Ebene:</b> Maße stimmen nur für Strecken, die auf derselben Fläche liegen wie die vier Ecken (hier z. B. Tür und Wand). Was davor oder dahinter liegt (Schrank, Laibung, Tiefe) wird zu groß oder zu klein, und Strecken in die Tiefe lassen sich aus einem Foto gar nicht messen. Dafür ein eigenes Foto mit Ecken auf dieser Fläche machen.';
}
function mzCol(i){ return ["#e11d1d","#1a4fd8","#1e8a3c","#d97706","#7c3aed","#0e7490"][i%6] }
function mzDraw(burn){
  var cv=$("mzCv"), cx=cv.getContext("2d"), W=cv.width, k=W/900; cx.clearRect(0,0,cv.width,cv.height); cx.drawImage(mz.out,0,0);
  var fs=Math.max(14,Math.round(16*k)), lw=Math.max(2,2.2*k);
  mz.lines.concat(mz.tmp?[mz.tmp]:[]).forEach(function(l,i){
    var sel=!burn&&mz.lines[mz.sel]===l, col=sel?"#ff00aa":mzCol(i); cx.lineWidth=lw+2*k; cx.strokeStyle="rgba(255,255,255,.9)"; cx.lineCap="round"; cx.beginPath(); cx.moveTo(l.x1,l.y1); cx.lineTo(l.x2,l.y2); cx.stroke();
    cx.lineWidth=lw; cx.strokeStyle=col; cx.beginPath(); cx.moveTo(l.x1,l.y1); cx.lineTo(l.x2,l.y2); cx.stroke();
    var a=Math.atan2(l.y2-l.y1,l.x2-l.x1), nx=-Math.sin(a), ny=Math.cos(a), tk=7*k; [[l.x1,l.y1],[l.x2,l.y2]].forEach(function(p){ cx.beginPath(); cx.moveTo(p[0]-nx*tk,p[1]-ny*tk); cx.lineTo(p[0]+nx*tk,p[1]+ny*tk); cx.stroke() });
    var v=mzVal(l), txt=(l.t?l.t+": ":"")+(v!=null?mzFmt(v):"? "); if(l.v!=null&&!burn) txt+=" ✎";
    cx.font="bold "+fs+"px system-ui,sans-serif"; var mx=(l.x1+l.x2)/2, my=(l.y1+l.y2)/2, tw=cx.measureText(txt).width; cx.save(); cx.translate(mx,my); var ra=a; if(ra>Math.PI/2||ra<-Math.PI/2) ra+=Math.PI; cx.rotate(ra);
    cx.fillStyle="rgba(255,255,255,.92)"; cx.fillRect(-tw/2-4*k,-fs-8*k,tw+8*k,fs+6*k); cx.fillStyle=col; cx.textAlign="center"; cx.fillText(txt,0,-9*k); cx.restore();
    if(sel&&!burn){ [[l.x1,l.y1],[l.x2,l.y2]].forEach(function(p){ cx.beginPath(); cx.arc(p[0],p[1],9*k,0,Math.PI*2); cx.fillStyle="rgba(255,0,170,.3)"; cx.fill(); cx.strokeStyle="#ff00aa"; cx.lineWidth=2*k; cx.stroke() }) }
  });
  if(mz.drag&&!burn&&mz.drag.pt){ mzLoupe(cx,mz.out,mz.drag.pt.x,mz.drag.pt.y,cv.width,cv.height,1) }
}
function mzPos(e){ var cv=$("mzCv"), r=cv.getBoundingClientRect(); return {x:(e.clientX-r.left)/r.width*cv.width,y:(e.clientY-r.top)/r.height*cv.height} }
function mzHit(p){
  var cv=$("mzCv"), rr=cv.width/Math.max(1,cv.getBoundingClientRect().width), tol=26*rr;
  for(var i=mz.lines.length-1;i>=0;i--){ var l=mz.lines[i];
    if(Math.hypot(l.x1-p.x,l.y1-p.y)<tol) return {i:i,e:1}; if(Math.hypot(l.x2-p.x,l.y2-p.y)<tol) return {i:i,e:2};
    var dx=l.x2-l.x1, dy=l.y2-l.y1, L2=dx*dx+dy*dy||1, t=Math.max(0,Math.min(1,((p.x-l.x1)*dx+(p.y-l.y1)*dy)/L2)); if(Math.hypot(l.x1+t*dx-p.x,l.y1+t*dy-p.y)<tol*0.7) return {i:i,e:0} }
  return null;
}
var mzBound=false;
function mzBindLines(on){
  var cv=$("mzCv"); if(!cv) return; cv.style.touchAction="none";
  if(!mzBound&&on){ cv.addEventListener("pointerdown",mzDown); cv.addEventListener("pointermove",mzMove); cv.addEventListener("pointerup",mzUp); cv.addEventListener("pointercancel",mzUp); mzBound=true }
  if(mzBound&&!on){ cv.removeEventListener("pointerdown",mzDown); cv.removeEventListener("pointermove",mzMove); cv.removeEventListener("pointerup",mzUp); cv.removeEventListener("pointercancel",mzUp); mzBound=false }
}
function mzDown(e){
  if(mz.step!=="b") return; var p=mzPos(e), h=mzHit(p); try{$("mzCv").setPointerCapture(e.pointerId)}catch(x){} e.preventDefault();
  if(h){ mz.sel=h.i; mz.drag={i:h.i,e:h.e,last:p,pt:h.e===1?{x:mz.lines[h.i].x1,y:mz.lines[h.i].y1}:h.e===2?{x:mz.lines[h.i].x2,y:mz.lines[h.i].y2}:null}; mzDraw(); mzTools(); return }
  mz.drag={i:-1,e:3,start:p,pt:p}; mz.tmp={x1:p.x,y1:p.y,x2:p.x,y2:p.y,t:""}; mzDraw();
}
function mzMove(e){
  if(!mz.drag) return; var p=mzPos(e); e.preventDefault(); var d=mz.drag;
  if(d.e===3){ mz.tmp.x2=p.x; mz.tmp.y2=p.y; d.pt=p }
  else { var l=mz.lines[d.i]; if(d.e===0){ var dx=p.x-d.last.x, dy=p.y-d.last.y; l.x1+=dx; l.y1+=dy; l.x2+=dx; l.y2+=dy; d.last=p } else { if(d.e===1){l.x1=p.x;l.y1=p.y} else {l.x2=p.x;l.y2=p.y} d.pt=p } if(l.v==null&&false) l.v=null }
  mzDraw();
}
function mzUp(e){
  if(!mz.drag) return; var d=mz.drag; mz.drag=null;
  if(d.e===3){ var t=mz.tmp; mz.tmp=null; if(Math.hypot(t.x2-t.x1,t.y2-t.y1)>12){ t.id="s"+Date.now().toString(36)+mz.lines.length; t.t=(mz.lines.length+1<10?"M":"M")+(mz.lines.length+1); t.v=null; mz.lines.push(t); mz.sel=mz.lines.length-1; mzDraw(); mzTools(); setTimeout(function(){ if(!mz.sc){ var el=document.querySelector('[data-mzv="'+mz.sel+'"]'); if(el) el.focus() } },50); return } }
  mzDraw(); mzTools();
}
function mzTools(){
  var rows=mz.lines.map(function(l,i){ var v=mzVal(l), f=mzUnitF(mz.unit), vs=v==null?"":String(Math.round(v/f*100)/100).replace(".",",");
    return '<div class="row" style="gap:6px;align-items:center;margin:4px 0;'+(i===mz.sel?'background:rgba(43,123,240,.1);border-radius:8px;padding:2px':'')+'" data-mzl="'+i+'"><button type="button" class="small" data-mz="pick" aria-label="Strecke wählen" style="min-width:38px;color:'+mzCol(i)+'"><b>'+(i+1)+'</b></button><input type="text" data-mzt="'+i+'" value="'+esc(l.t||"")+'" maxlength="30" aria-label="Bezeichnung" style="flex:1;min-width:90px"><input type="text" inputmode="decimal" data-mzv="'+i+'" value="'+vs+'" placeholder="'+(mz.sc?"Wert":"Länge eintragen")+'" aria-label="Wert in '+mz.unit+'" style="width:100px'+(!mz.sc&&i===mz.sel?';border:3px solid #d97706;background:#fff8e1':'')+'"><span>'+mz.unit+(l.v!=null?' ✎':'')+'</span>'+'<select data-mzp="'+i+'" aria-label="Ebene" title="Wand: liegt auf der Fläche. Tiefe: rechtwinklig zur Wand, Wert = Tiefe. Vorn: liegt vor der Wand (Tiefe nötig)" style="max-width:96px"><option value=""'+(!l.dp&&!l.pl?' selected':'')+'>Wand</option><option value="d"'+(l.dp?' selected':'')+'>Tiefe</option><option value="f"'+(l.pl?' selected':'')+'>Vorn</option></select>'+(l.v!=null&&mz.sc&&!l.dp&&!l.pl?'<button type="button" class="small" data-mz="rescale" title="Maßstab aus diesem Wert neu berechnen">Maßstab daraus</button><button type="button" class="small" data-mz="auto1" title="wieder automatisch rechnen">auto</button>':'')+'<button type="button" class="small danger" data-mz="del" aria-label="Strecke löschen">✕</button></div>' }).join("");
  var locs=allLocs().map(function(l){return '<option'+(l===mz.loc?' selected':'')+'>'+esc(l)+'</option>'}).join("");
  var pmI=mzPM(), anyD=mz.lines.some(function(l){return l.dp}), anyF=mz.lines.some(function(l){return l.pl});
  var planeHelp='<div class="help" style="margin:6px 0 0"><b>Dinge vor der Wand?</b> Ziehe eine Strecke rechtwinklig zur Wand (Anfang an der Wand, Ende an der vorderen Kante, z. B. Arbeitsplatte), stelle bei ihr „Tiefe“ ein und trage die Tiefe ein (z. B. 630). Danach stelle bei Strecken auf der vorderen Ebene „Vorn“ ein.'+((anyD||anyF)?'<br>'+(pmI?esc(pmI.msg):'Trage bei der Tiefen-Strecke ihre Tiefe ein.'):'')+'</div>';
  $("mzTools").innerHTML='<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:6px"><select id="mzUnit" aria-label="Einheit">'+["mm","cm","m"].map(function(u){return '<option'+(u===mz.unit?' selected':'')+'>'+u+'</option>'}).join("")+'</select><button type="button" data-mz="back">← Ecken ändern</button><button type="button" data-mz="frame"'+(mz.sc?'':' disabled')+'>Breite und Höhe der Fläche einzeichnen</button><button type="button" data-mz="undo"'+(mz.lines.length?'':' disabled')+'>Letzte entfernen</button></div>'+
    '<div class="help" style="margin:0 0 4px">'+(mz.sc?'Maßstab: 1 Pixel = '+(Math.round(mz.sc*100)/100)+' mm · Fläche etwa '+mzFmt(mz.sc*mz.out.width)+' × '+mzFmt(mz.sc*mz.out.height):'<div style="border:2px solid #d97706;background:#fff8e1;border-radius:8px;padding:8px;margin:4px 0"><b>Noch keine Maße.</b> Aus einem Foto allein kann niemand echte Längen ablesen. Ziehe <b>eine Strecke, deren Länge du kennst</b> (z. B. Türbreite), tippe in das orange Feld ihre Länge ein und bestätige mit Return oder Tippen daneben. Danach rechnet die App <b>alle weiteren Strecken sofort selbst</b>. Wenn du die Breite oder Höhe der Fläche vorher in Schritt 1 einträgst, ist der Maßstab gleich gesetzt.</div>')+'</div>'+(rows||'<div class="help">Noch keine Strecken. Mit dem Finger oder Stift auf dem Bild ziehen. Vorhandene Strecken lassen sich an den Enden oder in der Mitte verschieben.</div>')+
    planeHelp+'<div class="row" style="gap:8px;align-items:center;margin-top:10px;flex-wrap:wrap"><label class="sub" style="margin:0">Ablegen unter</label><select id="mzLoc" style="flex:1;min-width:150px">'+locs+'</select></div>'+
    (mz.fromNew?'<label class="chk" style="margin:6px 0"><input type="checkbox" id="mzKeep"'+(mz.keepOrig?' checked':'')+'><span>Originalfoto auch ablegen</span></label>':'')+
    '<div id="mzMsg" class="help" role="status" style="min-height:20px"></div><div class="row" style="gap:8px"><button type="button" class="primary" data-mz="save" style="flex:1">Als Foto ablegen</button></div>';
}
function mzClick(e){
  var b=e.target.closest("[data-mz]"); if(!b) return; var a=b.getAttribute("data-mz"), row=b.closest("[data-mzl]"), i=row?+row.getAttribute("data-mzl"):-1;
  if(a==="z+"){ mzSetZoom(mz.zoom*1.4); return } if(a==="z-"){ mzSetZoom(mz.zoom/1.4); return } if(a==="z1"){ mzSetZoom(1); return }
  if(a==="auto"){ mzDoAuto(); return }
  if(a==="kauto"){ mzAutoK(); return }
  if(a.indexOf("n-")===0){ if(!mz.quad) return; var s=a==="n-l"?[-1,0]:a==="n-r"?[1,0]:a==="n-u"?[0,-1]:[0,1], st=Math.max(1,(mz.img.naturalWidth||mz.img.width)/600); mz.quad.nudge(s[0]*st,s[1]*st); return }
  if(a==="straight"){ mzStraighten(); return }
  if(a==="back"){ mzStepA(false); return }
  if(a==="pick"){ mz.sel=i; mzDraw(); mzTools(); return }
  if(a==="del"){ mz.lines.splice(i,1); mz.sel=-1; mzDraw(); mzTools(); return }
  if(a==="undo"){ mz.lines.pop(); mz.sel=-1; mzDraw(); mzTools(); return }
  if(a==="auto1"){ mz.lines[i].v=null; mzDraw(); mzTools(); return }
  if(a==="rescale"){ var l=mz.lines[i], len=mzLen(l); if(l.v>0&&len>0){ mz.sc=l.v/len; mz.lines.forEach(function(x){ if(x!==l) x.v=x.v }); l.v=null; mzDraw(); mzTools() } return }
  if(a==="frame"){ var w=mz.out.width, h=mz.out.height, mk=function(t,x1,y1,x2,y2){ return {id:"f"+t+Date.now().toString(36),t:t,x1:x1,y1:y1,x2:x2,y2:y2,v:null} }, ins=Math.round(Math.min(w,h)*0.04);
    mz.lines.push(mk("Breite",ins,h-ins,w-ins,h-ins)); mz.lines.push(mk("Höhe",w-ins,ins,w-ins,h-ins)); mz.sel=-1; mzDraw(); mzTools(); return }
  if(a==="save"){ mzSave(); return }
}
function mzInput(e){ var el=e.target; if(el.getAttribute&&el.getAttribute("data-mzt")!=null){ mz.lines[+el.getAttribute("data-mzt")].t=el.value; mzDraw() } }
function mzChange(e){
  var el=e.target;
  if(el.id==="mzK"){ mzSetK(parseFloat(el.value)/100); return }
  if(el.id==="mzUnit"){ mz.unit=el.value; mzDraw(); mzTools(); return }
  if(el.id==="mzLoc"){ mz.loc=el.value; return }
  if(el.id==="mzKeep"){ mz.keepOrig=el.checked; return }
  var pi=el.getAttribute&&el.getAttribute("data-mzp"); if(pi!=null){ var pl=mz.lines[+pi]; if(pl){ pl.dp=el.value==="d"; pl.pl=el.value==="f"; if(pl.dp||pl.pl) pl.v=pl.dp?pl.v:null; mz.pmKey=null; mzDraw(); mzTools() } return }
  var vi=el.getAttribute&&el.getAttribute("data-mzv"); if(vi==null) return; vi=+vi; var l=mz.lines[vi], v=mzNum(el.value); if(!l) return;
  if(l.dp){ l.v=v==null?null:v*mzUnitF(mz.unit); mz.pmKey=null; mzDraw(); mzTools(); return }
  if(v==null){ l.v=null; mzDraw(); mzTools(); return }
  var mm=v*mzUnitF(mz.unit), len=mzLen(l);
  if(!mz.sc&&len>0){ mz.sc=mm/len; l.v=null; $("mzHelp").innerHTML='Maßstab gesetzt. Alle weiteren Strecken rechnet die App jetzt selbst aus. Werte kannst du von Hand ändern.' }
  else { l.v=mm }
  mzDraw(); mzTools();
}
function mzSave(){
  var loc=mz.loc||S.loc, keep=$("mzKeep")&&$("mzKeep").checked, msg=$("mzMsg"); msg.textContent="Speichere …";
  var cv=document.createElement("canvas"); cv.width=mz.out.width; cv.height=mz.out.height; var live=$("mzCv"); mzDraw(true); cv.getContext("2d").drawImage(live,0,0); mzDraw();
  var parts=mz.lines.map(function(l){ var v=mzVal(l); return (l.t||"Strecke")+" "+(v!=null?mzFmt(v):"?")+(l.v!=null?" (von Hand)":"") });
  var note="Entzerrt gemessen"+(mz.sc?" (Maßstab "+(Math.round(mz.sc*100)/100)+" mm je Pixel"+(mz.est?", Seitenverhältnis geschätzt":"")+")":"")+(parts.length?": "+parts.join(" · "):"");
  note=note.slice(0,290);
  canvasBlob(cv,0.9).then(function(b){
    var chain=Promise.resolve(); if(keep&&mz.origBlob) chain=addBlob(mz.origBlob,"Original zur Messung",{loc:loc});
    return chain.then(function(){ return addBlob(b,note,{loc:loc}) });
  }).then(function(){ toast("Gemessenes Foto abgelegt unter „"+loc+"“."); mzClose() },function(e){ msg.textContent="Speichern nicht möglich: "+(e&&e.message||e) });
}

/* ---------- Bedienung am PC: Mausrad, Tastatur ---------- */
document.addEventListener("wheel",function(e){
  var m=$("mzModal"); if(!m||m.hidden||!e.target.closest||!e.target.closest("#mzStage")) return; e.preventDefault();
  var r=$("mzStage").getBoundingClientRect(); mzSetZoom(mz.zoom*(e.deltaY<0?1.25:0.8),(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);
},{passive:false});
window.addEventListener("keydown",function(e){
  var m=$("mzModal"); if(!m||m.hidden) return; var tg=e.target&&e.target.tagName;
  if(e.key==="Escape"){ e.stopImmediatePropagation(); mzClose(); return }
  if(tg==="INPUT"||tg==="SELECT"||tg==="TEXTAREA") return;
  if(mz.step==="a"&&mz.quad){
    if(/^[1-4]$/.test(e.key)){ mz.quad.pick(+e.key-1); e.preventDefault(); return }
    var d=e.shiftKey?10:1, st=Math.max(0.5,(mz.img.naturalWidth||mz.img.width)/1500)*d, v={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(v){ mz.quad.nudge(v[0]*st,v[1]*st); e.preventDefault() }
  } else if(mz.step==="b"&&mz.sel>=0&&mz.lines[mz.sel]){
    if(e.key==="Delete"||e.key==="Backspace"){ mz.lines.splice(mz.sel,1); mz.sel=-1; mzDraw(); mzTools(); e.preventDefault(); return }
    var l=mz.lines[mz.sel], dd=(e.shiftKey?10:1)*Math.max(1,mz.out.width/900), vv={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(vv){ l.x2+=vv[0]*dd; l.y2+=vv[1]*dd; mzDraw(); mzTools(); e.preventDefault() }
  }
},true);

/* ---------- Einstieg ---------- */
(function(){
  var bar=document.querySelector(".bar .in"); if(!bar||$("mzBtn")) return;
  var lab=document.createElement("label"); lab.className="lib"; lab.id="mzBtn"; lab.setAttribute("for","mzCam"); lab.textContent="Messen"; lab.title="Foto aufnehmen, geraderichten und messen";
  var inp=document.createElement("input"); inp.type="file"; inp.id="mzCam"; inp.accept="image/*"; inp.setAttribute("capture","environment");
  bar.appendChild(lab); bar.appendChild(inp);
  inp.addEventListener("change",function(){ var f=inp.files&&inp.files[0]; inp.value=""; if(!f) return; mzOpenBlob(f,{isNew:true,loc:S.loc}).then(function(){ mzDoAutoSoft() },function(){ toast("Das Foto konnte nicht gelesen werden.") }) });
  var md=$("mDims"); if(md){ var bt=document.createElement("button"); bt.type="button"; bt.id="mMeasure"; bt.style.cssText="width:100%;margin-bottom:10px"; bt.textContent="Entzerren und messen"; md.parentNode.insertBefore(bt,md.nextSibling);
    bt.addEventListener("click",function(){ if(!cur) return; var p=cur; mzOpenBlob(p.blob,{loc:p.loc,isNew:false,tilt:p.tilt}).then(function(){ mzDoAutoSoft() }) }) }
})();
function mzDoAutoSoft(){ var q=null; try{ q=mzAuto(mz.img) }catch(e){} if(q&&mz.quad){ mz.quad.set(q); var m=$("mzMsg"); if(m) m.textContent="Die App hat einen Vorschlag für die Ecken gesetzt. Bitte prüfen und bei Bedarf nachziehen." } }
