/* Import externer Planungsunterlagen (PDF, Bild, DXF) als dauerhaftes Gerätemodell: Maßstab setzen, Linien/Punkte anpassen, in der Bibliothek speichern */
(function(){
  "use strict";
  var K2="bf_dev2dm";
  function esc2(s){ return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;") }
  function num(v){ var n=parseFloat(String(v==null?"":v).replace(",",".")); return isFinite(n)?n:null }
  function models(){ var m=store.get(K2,{}); return m&&typeof m==="object"&&!Array.isArray(m)?m:{} }
  function reg(id,mod){
    var key="imp_"+id; FV_D2[key]={w:mod.w,d:mod.d,cx:0,cy:0,a:[],b:mod.b||[],c:[],g:[],img:mod.img||null};
    var d=FV_DEVLIB.filter(function(x){ return x.id===id })[0]; if(d) d.d2=key;
    var t=FV_OT["dv_"+id]; if(t) t.d2=key;
  }
  /* beim Start: gespeicherte Modelle wieder an die Geräteliste hängen; verwaiste entfernen */
  (function(){ var m=models(),ch=false; Object.keys(m).forEach(function(id){ if(FV_DEVLIB.some(function(x){ return x.id===id })) reg(id,m[id]); else { delete m[id]; ch=true } }); if(ch) try{ store.set(K2,m) }catch(e){} })();
  /* Bild-Modelle zeichnen; Vektor-Modelle zeichnet die vorhandene Draufsicht */
  var od=window.dvDraw2d;
  window.dvDraw2d=function(x,o,t,s,thin,sel){
    var m=window.FV_D2&&FV_D2[t.d2];
    if(m&&m.img){
      if(!m._im){ m._im=new Image(); m._im.onload=function(){ if(window.fv&&fv.f&&!document.getElementById("floorView").hidden) fvDraw() }; m._im.src=m.img }
      if(m._im.complete&&m._im.naturalWidth){ var w=o.w||t.w,d=o.d||t.d; x.save(); x.scale(s,s); x.globalAlpha=0.95; x.drawImage(m._im,-w/2,-d/2,w,d); x.globalAlpha=1; x.strokeStyle=sel?"#b35c00":"#14202b"; x.lineWidth=1.4/s; x.strokeRect(-w/2,-d/2,w,d); x.restore() }
      return;
    }
    if(od) return od.apply(this,arguments);
  };

  /* ---------- Einlesen ---------- */
  function flat(ctm,x,y){ return {x:ctm[0]*x+ctm[2]*y+ctm[4],y:ctm[1]*x+ctm[3]*y+ctm[5]} }
  function mul(a,b){ return [a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+b[5]*0+a[5]] }
  function mulM(m,n){ /* m angewandt nach n: pdf.js "transform" = CTM = CTM × args */
    return [m[0]*n[0]+m[2]*n[1],m[1]*n[0]+m[3]*n[1],m[0]*n[2]+m[2]*n[3],m[1]*n[2]+m[3]*n[3],m[0]*n[4]+m[2]*n[5]+m[4],m[1]*n[4]+m[3]*n[5]+m[5]] }
  function pdfLines(page,L){
    return page.getOperatorList().then(function(list){
      var O=L.OPS,fn=list.fnArray,ar=list.argsArray,ctm=[1,0,0,1,0,0],st=[],lines=[],cur=null,pen=null,start=null;
      function flush(){ if(cur&&cur.length>=4) lines.push(cur); cur=null }
      function mv(x,y){ flush(); var p=flat(ctm,x,y); cur=[p.x,-p.y]; pen=p; start=p }
      function ln(x,y){ var p=flat(ctm,x,y); if(!cur){ cur=[p.x,-p.y] } else cur.push(p.x,-p.y); pen=p }
      function cv(x1,y1,x2,y2,x3,y3){ var a=pen||flat(ctm,x1,y1),b=(x1===null)?a:flat(ctm,x1,y1),c=flat(ctm,x2,y2),d=flat(ctm,x3,y3); for(var i=1;i<=8;i++){ var t=i/8,u=1-t; var px=u*u*u*a.x+3*u*u*t*b.x+3*u*t*t*c.x+t*t*t*d.x,py=u*u*u*a.y+3*u*u*t*b.y+3*u*t*t*c.y+t*t*t*d.y; if(!cur) cur=[a.x,-a.y]; cur.push(px,-py) } pen=d }
      function close(){ if(cur&&start) cur.push(start.x,-start.y) }
      function path(ops,co){ var k=0; ops.forEach(function(op){
        if(op===O.moveTo){ mv(co[k],co[k+1]); k+=2 } else if(op===O.lineTo){ ln(co[k],co[k+1]); k+=2 }
        else if(op===O.curveTo){ cv(co[k],co[k+1],co[k+2],co[k+3],co[k+4],co[k+5]); k+=6 }
        else if(op===O.curveTo2){ cv(null,null,co[k],co[k+1],co[k+2],co[k+3]); k+=4 }
        else if(op===O.curveTo3){ cv(co[k],co[k+1],co[k+2],co[k+3],co[k+2],co[k+3]); k+=4 }
        else if(op===O.closePath){ close() }
        else if(op===O.rectangle){ var x=co[k],y=co[k+1],w=co[k+2],h=co[k+3]; k+=4; mv(x,y); ln(x+w,y); ln(x+w,y+h); ln(x,y+h); ln(x,y); flush() } }) }
      for(var i=0;i<fn.length;i++){
        var f=fn[i],a=ar[i];
        if(f===O.save) st.push(ctm.slice()); else if(f===O.restore){ if(st.length) ctm=st.pop() }
        else if(f===O.transform) ctm=mulM(ctm,a);
        else if(f===O.paintFormXObjectBegin){ st.push(ctm.slice()); if(a&&a[0]) ctm=mulM(ctm,a[0]) } else if(f===O.paintFormXObjectEnd){ if(st.length) ctm=st.pop() }
        else if(f===O.constructPath) path(a[0],a[1]);
        else if(f===O.moveTo) mv(a[0],a[1]); else if(f===O.lineTo) ln(a[0],a[1]); else if(f===O.curveTo) cv.apply(null,a); else if(f===O.closePath) close(); else if(f===O.rectangle) path([O.rectangle],a);
        else if(f===O.endPath||f===O.clip||f===O.eoClip) { cur=null } else if(f===O.stroke||f===O.closeStroke||f===O.fill||f===O.eoFill||f===O.fillStroke||f===O.eoFillStroke||f===O.closeFillStroke||f===O.closeEOFillStroke) flush();
      }
      flush(); return lines;
    });
  }
  function dxfLines(txt){
    var T=txt.split(/\r?\n/),G=[]; for(var i=0;i+1<T.length;i+=2) G.push([parseInt(T[i],10),T[i+1].trim()]);
    var unit=1,ent=[],cur=null,sec="",i2,lines=[];
    for(i2=0;i2<G.length;i2++){ var c=G[i2][0],v=G[i2][1];
      if(c===9&&v==="$INSUNITS"){ var u=parseInt((G[i2+1]||[])[1],10); unit={1:25.4,2:304.8,4:1,5:10,6:1000}[u]||1 }
      if(c===0){ if(cur) ent.push(cur); cur={t:v,p:[]}; if(v==="ENDSEC") cur=null } else if(cur) cur.p.push([c,v]) }
    if(cur) ent.push(cur);
    function g(e,c,all){ var r=[]; e.p.forEach(function(p){ if(p[0]===c) r.push(parseFloat(p[1])) }); return all?r:(r.length?r[0]:0) }
    var poly=null;
    ent.forEach(function(e){
      if(e.t==="LINE") lines.push([g(e,10),-g(e,20),g(e,11),-g(e,21)]);
      else if(e.t==="LWPOLYLINE"){ var xs=g(e,10,1),ys=g(e,20,1),fl=g(e,70),a=[]; xs.forEach(function(x,k){ a.push(x,-ys[k]) }); if((fl&1)&&a.length>=4) a.push(a[0],a[1]); if(a.length>=4) lines.push(a) }
      else if(e.t==="POLYLINE"){ poly={a:[],cl:(g(e,70)&1)} } else if(e.t==="VERTEX"&&poly){ poly.a.push(g(e,10),-g(e,20)) } else if(e.t==="SEQEND"&&poly){ if(poly.cl&&poly.a.length>=4) poly.a.push(poly.a[0],poly.a[1]); if(poly.a.length>=4) lines.push(poly.a); poly=null }
      else if(e.t==="CIRCLE"||e.t==="ARC"){ var cx=g(e,10),cy=g(e,20),r=g(e,40),a0=e.t==="ARC"?g(e,50):0,a1=e.t==="ARC"?g(e,51):360; if(a1<=a0) a1+=360; var n=Math.max(8,Math.round((a1-a0)/7.5)),a=[]; for(var k=0;k<=n;k++){ var th=(a0+(a1-a0)*k/n)*Math.PI/180; a.push(cx+r*Math.cos(th),-(cy+r*Math.sin(th))) } lines.push(a) }
    });
    return {lines:lines,unit:unit};
  }
  function dp(pts,tol){ /* Douglas-Peucker auf flachem Array */
    var n=pts.length/2; if(n<3) return pts; var keep=new Uint8Array(n); keep[0]=keep[n-1]=1; var st=[[0,n-1]];
    while(st.length){ var s=st.pop(),i0=s[0],i1=s[1],ax=pts[i0*2],ay=pts[i0*2+1],bx=pts[i1*2],by=pts[i1*2+1],dx=bx-ax,dy=by-ay,l=Math.hypot(dx,dy)||1e-9,mx=0,mi=-1;
      for(var i=i0+1;i<i1;i++){ var d=(dx*dx+dy*dy)<1e-9?Math.hypot(pts[i*2]-ax,pts[i*2+1]-ay):Math.abs((pts[i*2]-ax)*dy-(pts[i*2+1]-ay)*dx)/l; if(d>mx){ mx=d; mi=i } }
      if(mx>tol&&mi>0){ keep[mi]=1; st.push([i0,mi],[mi,i1]) } }
    var o=[]; for(var j=0;j<n;j++) if(keep[j]) o.push(pts[j*2],pts[j*2+1]); return o;
  }

  /* ---------- Zustand und Oberfläche ---------- */
  var M=null;   /* {mode:"vec"|"img", lines:[[x,y,...]], k, img, name, undo:[], view:{s,ox,oy}, tool, sel, drag, rect, sizeUnits} */
  function bounds(lines){ var x0=1e18,y0=1e18,x1=-1e18,y1=-1e18; lines.forEach(function(l){ for(var i=0;i<l.length;i+=2){ if(l[i]<x0)x0=l[i]; if(l[i]>x1)x1=l[i]; if(l[i+1]<y0)y0=l[i+1]; if(l[i+1]>y1)y1=l[i+1] } }); return x0>x1?null:{x0:x0,y0:y0,x1:x1,y1:y1} }
  function srcBox(){ if(M.mode==="img") return {x0:0,y0:0,x1:M.img.w,y1:M.img.h}; return bounds(M.lines) }
  function dlg(){
    var e=document.getElementById("impDlg"); if(e) return e;
    e=document.createElement("div"); e.id="impDlg"; e.className="impdlg"; e.hidden=true;
    e.innerHTML='<div class="imph"><b>Plan / Gerät importieren</b><button type="button" id="impX" aria-label="Schließen">✕</button></div><div class="impb" id="impBody"></div>';
    document.body.appendChild(e); e.querySelector("#impX").onclick=close; return e;
  }
  function close(){ var e=document.getElementById("impDlg"); if(e) e.hidden=true; M=null }
  function msg(t,c){ var m=document.getElementById("impMsg"); if(m){ m.textContent=t||""; m.className="help"+(c?" "+c:"") } }
  function startUi(){
    var e=dlg(); e.hidden=false; M=null;
    e.querySelector("#impBody").innerHTML='<div class="edhelp"><b>Datei wählen:</b> PDF (Herstellerblatt, Plan), Bild (Foto, Scan) oder DXF (CAD-Zeichnung). Danach Maßstab setzen, Linien anpassen und als Gerät in den Katalog speichern. Es bleibt dauerhaft im Programm.</div><div class="row"><label class="tool" style="cursor:pointer">Datei wählen …<input type="file" id="impFile" accept=".pdf,application/pdf,image/*,.dxf" style="display:none"></label></div><div class="help" id="impMsg"></div>';
    e.querySelector("#impFile").onchange=function(){ var f=this.files&&this.files[0]; this.value=""; if(f) readFile(f) };
  }
  function readFile(f){
    var n=f.name||"Import",ext=(n.split(".").pop()||"").toLowerCase(); msg("Lese Datei …");
    if(ext==="dxf"){ f.text().then(function(t){ var r=dxfLines(t); if(!r.lines.length){ msg("In der DXF-Datei wurden keine Linien gefunden (unterstützt: LINE, POLYLINE, KREIS, BOGEN).","bad"); return } init({mode:"vec",lines:r.lines,k:r.unit,name:n.replace(/\.[^.]+$/,""),unit:"mm",src:"DXF"}) },function(){ msg("DXF nicht lesbar.","bad") }); return }
    if(ext==="pdf"||f.type==="application/pdf"){
      plPdfLoad().then(function(L){ return f.arrayBuffer().then(function(ab){ return L.getDocument({data:ab,isEvalSupported:false,standardFontDataUrl:"pdfjs/standard_fonts/",useSystemFonts:false}).promise }).then(function(doc){ return {L:L,doc:doc} }) }).then(function(r){
        var pg=1; if(r.doc.numPages>1){ var q=parseInt(prompt("Das PDF hat "+r.doc.numPages+" Seiten. Welche Seite importieren?","1"),10); pg=isFinite(q)&&q>=1&&q<=r.doc.numPages?q:1 }
        return r.doc.getPage(pg).then(function(page){ return pdfLines(page,r.L).then(function(lines){
          var vw=page.view,pw=Math.abs(vw[2]-vw[0]),ph=Math.abs(vw[3]-vw[1]); lines=lines.filter(function(l){ var q=bounds([l]); return !((q.x1-q.x0)>=pw*0.96&&(q.y1-q.y0)>=ph*0.96) });   /* Seitenrahmen / Hintergrundfläche entfernen */
          var nm=n.replace(/\.[^.]+$/,""),pts=0; lines.forEach(function(l){ pts+=l.length/2 });
          if(lines.length<3){ /* Scan oder Bild-PDF: als Bild übernehmen */
            var vp=page.getViewport({scale:Math.min(2,1600/Math.max(page.getViewport({scale:1}).width,1))}),c=document.createElement("canvas"); c.width=Math.round(vp.width); c.height=Math.round(vp.height);
            return page.render({canvasContext:c.getContext("2d"),viewport:vp}).promise.then(function(){ init({mode:"img",img:{el:c,w:c.width,h:c.height},k:1,name:nm,src:"PDF (Bild)"}); msg("Dieses PDF enthält keine Linien (Scan). Es wird als Bild übernommen.","ok") }) }
          init({mode:"vec",lines:lines,k:25.4/72*50,name:nm,unit:"pdf",src:"PDF"}); if(pts>60000) msg("Das PDF ist sehr detailreich ("+pts+" Punkte). Mit „Kleinteile entfernen“ und „Vereinfachen“ verkleinern.","bad") }) })
      }).catch(function(e){ msg("PDF nicht lesbar: "+(e&&e.message||e),"bad") }); return }
    var url=URL.createObjectURL(f),im=new Image(); im.onload=function(){ var sc=Math.min(1,1400/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement("canvas"); c.width=Math.round(im.naturalWidth*sc); c.height=Math.round(im.naturalHeight*sc); c.getContext("2d").drawImage(im,0,0,c.width,c.height); URL.revokeObjectURL(url); init({mode:"img",img:{el:c,w:c.width,h:c.height},k:1,name:n.replace(/\.[^.]+$/,""),src:"Bild"}) };
    im.onerror=function(){ msg("Das Bild konnte nicht gelesen werden.","bad") }; im.src=url;
  }
  function init(o){
    M={mode:o.mode,lines:o.lines||[],k:o.k,img:o.img||null,name:o.name,unit:o.unit||"",src:o.src,undo:[],view:null,tool:"sel",sel:-1,drag:null,rect:null,min:0,den:50};
    var b=srcBox(); if(!b){ msg("Keine Linien gefunden.","bad"); M=null; return }
    if(M.mode==="img"){ var wmm=1000; M.k=wmm/M.img.w }
    var h='<div class="row imptools" id="impTools">';
    if(M.mode==="vec") h+='<button type="button" class="tool small" data-i="tool:sel" aria-pressed="true">Linie wählen / Punkte ziehen</button><button type="button" class="tool small" data-i="tool:pan" aria-pressed="false">Verschieben</button><button type="button" class="tool small" data-i="tool:del" aria-pressed="false">Bereich löschen</button><button type="button" class="tool small" data-i="tool:keep" aria-pressed="false">Ausschnitt behalten</button><button type="button" class="small danger" data-i="delsel" id="impDelSel" disabled>Gewählte Linie löschen</button>';
    else h+='<button type="button" class="tool small" data-i="tool:pan" aria-pressed="true">Verschieben</button><button type="button" class="tool small" data-i="tool:keep" aria-pressed="false">Ausschnitt zuschneiden</button>';
    h+='<button type="button" class="small" data-i="undo" id="impUndo" disabled>Rückgängig</button><button type="button" class="small" data-i="z:+">＋</button><button type="button" class="small" data-i="z:-">－</button><button type="button" class="small" data-i="z:fit">Alles</button></div>';
    h+='<canvas id="impCv" class="impcv"></canvas><div class="help" id="impInfo"></div>';
    if(M.mode==="vec") h+='<div class="row"><label class="snap">Kleinteile/Text entfernen <input type="range" id="impMin" min="0" max="10" step="0.5" value="0" style="width:140px"></label><button type="button" class="small" data-i="simp">Vereinfachen (weniger Punkte)</button></div>';
    h+='<div class="row">'+(o.unit==="pdf"?'<label class="snap">Maßstab 1: <input type="text" id="impDen" inputmode="decimal" value="50" style="width:70px;min-height:38px;font-size:16px"></label>':'')+(o.unit==="mm"?'<label class="snap">Einheit <select id="impUn"><option value="1">mm</option><option value="10">cm</option><option value="1000">m</option><option value="25.4">Zoll</option></select></label>':'')+'<label class="snap">Breite (mm) <input type="text" id="impW" inputmode="decimal" style="width:90px;min-height:38px;font-size:16px"></label><label class="snap">Tiefe (mm) <input type="text" id="impD" inputmode="decimal" readonly style="width:90px;min-height:38px;font-size:16px;background:#f1f3f5"></label></div><div class="help" style="margin:0">Maßstab oder die bekannte Breite des Geräts eintragen, die Tiefe folgt aus dem Seitenverhältnis. Tipp: im Plan mit „Messen“ prüfen.</div>';
    h+='<div class="row"><label class="snap">Name <input type="text" id="impN" maxlength="40" value="'+esc2(M.name.slice(0,40))+'" style="width:200px;min-height:38px;font-size:16px"></label><label class="snap">Kürzel <input type="text" id="impK" maxlength="5" value="'+esc2(M.name.replace(/[^A-Za-z0-9ÄÖÜäöü]/g,"").slice(0,4).toUpperCase())+'" style="width:70px;min-height:38px;font-size:16px"></label><label class="snap">Hersteller <input type="text" id="impM" maxlength="30" placeholder="eigener Import" style="width:150px;min-height:38px;font-size:16px"></label></div>';
    h+='<div class="row"><button type="button" class="primary" data-i="save">Als Gerät speichern</button><button type="button" data-i="back">Andere Datei</button></div><div class="help" id="impMsg"></div>';
    document.getElementById("impBody").innerHTML=h; fitView(); sizeFields(true); draw();
  }
  function fitView(){ var cv=document.getElementById("impCv"); if(!cv) return; var w=cv.clientWidth||600,hh=Math.max(260,Math.round(window.innerHeight*0.42)); cv.style.height=hh+"px"; cv.width=Math.round(w*(window.devicePixelRatio||1)); cv.height=Math.round(hh*(window.devicePixelRatio||1)); var b=srcBox(); if(!b) return; var bw=Math.max(1e-6,b.x1-b.x0),bh=Math.max(1e-6,b.y1-b.y0),s=Math.min((w-30)/bw,(hh-30)/bh); M.view={s:s,ox:(w-bw*s)/2-b.x0*s,oy:(hh-bh*s)/2-b.y0*s,w:w,h:hh} }
  function visLines(){ if(M.mode!=="vec") return []; if(!M.min) return M.lines; var b=bounds(M.lines); if(!b) return []; var dg=Math.hypot(b.x1-b.x0,b.y1-b.y0)*M.min/100; return M.lines.filter(function(l){ var q=bounds([l]); return Math.hypot(q.x1-q.x0,q.y1-q.y0)>=dg }) }
  function sizeFields(reset){
    var b=srcBox(); if(!b) return; var wu=b.x1-b.x0,du=b.y1-b.y0,W=document.getElementById("impW"),D=document.getElementById("impD"); if(!W) return;
    if(reset||document.activeElement!==W) W.value=String(Math.round(wu*M.k)); D.value=String(Math.round(du*M.k));
  }
  function draw(){
    var cv=document.getElementById("impCv"); if(!cv||!M||!M.view) return; var dpr=window.devicePixelRatio||1,x=cv.getContext("2d"),v=M.view; x.setTransform(dpr,0,0,dpr,0,0); x.clearRect(0,0,v.w,v.h); x.fillStyle="#fff"; x.fillRect(0,0,v.w,v.h);
    x.strokeStyle="#e6eaee"; x.lineWidth=1; for(var gx=0;gx<v.w;gx+=40){ x.beginPath(); x.moveTo(gx,0); x.lineTo(gx,v.h); x.stroke() } for(var gy=0;gy<v.h;gy+=40){ x.beginPath(); x.moveTo(0,gy); x.lineTo(v.w,gy); x.stroke() }
    if(M.mode==="img"){ x.drawImage(M.img.el,v.ox,v.oy,M.img.w*v.s,M.img.h*v.s); x.strokeStyle="#1f2a37"; x.strokeRect(v.ox,v.oy,M.img.w*v.s,M.img.h*v.s) }
    else{
      x.lineJoin="round"; x.lineCap="round"; x.strokeStyle="#14202b"; x.lineWidth=1.2; var vis=visLines(),vs=new Set(vis);
      M.lines.forEach(function(l,i){ if(!vs.has(l)) return; x.strokeStyle=(i===M.sel)?"#e07b00":"#14202b"; x.lineWidth=(i===M.sel)?2.4:1.2; x.beginPath(); for(var j=0;j<l.length;j+=2){ var px=l[j]*v.s+v.ox,py=l[j+1]*v.s+v.oy; if(j===0) x.moveTo(px,py); else x.lineTo(px,py) } x.stroke() });
      if(M.sel>=0&&M.lines[M.sel]){ var sl=M.lines[M.sel]; for(var q=0;q<sl.length;q+=2){ var sx=sl[q]*v.s+v.ox,sy=sl[q+1]*v.s+v.oy; x.fillStyle="#fff"; x.strokeStyle="#e07b00"; x.lineWidth=2; x.beginPath(); x.rect(sx-6,sy-6,12,12); x.fill(); x.stroke() } }
    }
    if(M.rect){ var r=M.rect; x.fillStyle=M.tool==="del"?"rgba(179,38,30,.15)":"rgba(31,111,235,.12)"; x.strokeStyle=M.tool==="del"?"#b3261e":"#1f6feb"; x.lineWidth=1.5; x.fillRect(r.x0,r.y0,r.x1-r.x0,r.y1-r.y0); x.strokeRect(r.x0,r.y0,r.x1-r.x0,r.y1-r.y0) }
    var n=0,pts=0; if(M.mode==="vec"){ visLines().forEach(function(l){ n++; pts+=l.length/2 }); var dl=document.getElementById("impDelSel"); if(dl) dl.disabled=!(M.sel>=0); var un=document.getElementById("impUndo"); if(un) un.disabled=!M.undo.length; var inf=document.getElementById("impInfo"); if(inf) inf.textContent=n+" Linien, "+pts+" Punkte" } else { var un2=document.getElementById("impUndo"); if(un2) un2.disabled=!M.undo.length; var inf2=document.getElementById("impInfo"); if(inf2) inf2.textContent="Bild "+M.img.w+" × "+M.img.h+" Pixel" }
  }
  function snap(){ if(M.mode==="vec") M.undo.push(M.lines.slice()); else M.undo.push({el:M.img.el,w:M.img.w,h:M.img.h}); if(M.undo.length>40) M.undo.shift() }
  function toSrc(px,py){ return {x:(px-M.view.ox)/M.view.s,y:(py-M.view.oy)/M.view.s} }
  function segD(p,a,b){ var dx=b.x-a.x,dy=b.y-a.y,l=dx*dx+dy*dy,t=l?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/l)):0; return Math.hypot(p.x-(a.x+t*dx),p.y-(a.y+t*dy)) }
  function pick(px,py){ var tol=12/M.view.s,p=toSrc(px,py),best=-1,bd=1e18,vs=new Set(visLines()); M.lines.forEach(function(l,i){ if(!vs.has(l)) return; for(var j=0;j+3<l.length;j+=2){ var d=segD(p,{x:l[j],y:l[j+1]},{x:l[j+2],y:l[j+3]}); if(d<tol&&d<bd){ bd=d; best=i } } }); return best }
  function pointer(e){ var r=document.getElementById("impCv").getBoundingClientRect(); return {x:e.clientX-r.left,y:e.clientY-r.top} }
  function applyRect(r){
    var a=toSrc(Math.min(r.x0,r.x1),Math.min(r.y0,r.y1)),b=toSrc(Math.max(r.x0,r.x1),Math.max(r.y0,r.y1));
    function inside(x,y){ return x>=a.x&&x<=b.x&&y>=a.y&&y<=b.y }
    if(M.mode==="img"){ var w=Math.round(b.x-a.x),h=Math.round(b.y-a.y); if(w<10||h<10) return; snap(); var c=document.createElement("canvas"); c.width=w; c.height=h; c.getContext("2d").drawImage(M.img.el,Math.round(a.x),Math.round(a.y),w,h,0,0,w,h); M.img={el:c,w:w,h:h}; M.k=(num((document.getElementById("impW")||{}).value)||1000)/w; fitView(); sizeFields(true); return }
    snap();
    if(M.tool==="del") M.lines=M.lines.filter(function(l){ for(var j=0;j<l.length;j+=2) if(inside(l[j],l[j+1])) return false; return true });
    else M.lines=M.lines.filter(function(l){ for(var j=0;j<l.length;j+=2) if(inside(l[j],l[j+1])) return true; return false });
    M.sel=-1; fitView(); sizeFields(false);
  }
  document.addEventListener("pointerdown",function(e){
    if(!M||e.target.id!=="impCv") return; var p=pointer(e); e.preventDefault(); try{ e.target.setPointerCapture(e.pointerId) }catch(x){}
    if(M.tool==="del"||M.tool==="keep"){ M.rect={x0:p.x,y0:p.y,x1:p.x,y1:p.y}; M.drag={t:"rect"}; return }
    if(M.tool==="sel"&&M.sel>=0&&M.lines[M.sel]){ var l=M.lines[M.sel],tol=12; for(var j=0;j<l.length;j+=2){ var sx=l[j]*M.view.s+M.view.ox,sy=l[j+1]*M.view.s+M.view.oy; if(Math.hypot(sx-p.x,sy-p.y)<=tol){ M.drag={t:"pt",j:j,moved:false}; return } } }
    if(M.tool==="sel"){ var i=pick(p.x,p.y); if(i>=0){ M.sel=i; M.drag={t:"tap"}; draw(); return } M.sel=-1; draw() }
    M.drag={t:"pan",x:p.x,y:p.y,ox:M.view.ox,oy:M.view.oy};
  });
  document.addEventListener("pointermove",function(e){
    if(!M||!M.drag||e.target.id!=="impCv") return; var p=pointer(e),d=M.drag;
    if(d.t==="rect"){ M.rect.x1=p.x; M.rect.y1=p.y; draw() }
    else if(d.t==="pan"){ M.view.ox=d.ox+(p.x-d.x); M.view.oy=d.oy+(p.y-d.y); draw() }
    else if(d.t==="pt"){ if(!d.moved){ snap(); d.moved=true; M.lines[M.sel]=M.lines[M.sel].slice() } var s=toSrc(p.x,p.y),l=M.lines[M.sel]; l[d.j]=s.x; l[d.j+1]=s.y; draw() }
  });
  function up(e){ if(!M||!M.drag) return; var d=M.drag; M.drag=null; if(d.t==="rect"&&M.rect){ var r=M.rect; M.rect=null; if(Math.abs(r.x1-r.x0)>8&&Math.abs(r.y1-r.y0)>8) applyRect(r) } else if(d.t==="pt"&&d.moved) sizeFields(false); draw() }
  document.addEventListener("pointerup",up); document.addEventListener("pointercancel",up);
  document.addEventListener("wheel",function(e){ if(!M||e.target.id!=="impCv") return; e.preventDefault(); var p=pointer(e),f=e.deltaY<0?1.2:1/1.2; zoomAt(p.x,p.y,f) },{passive:false});
  function zoomAt(px,py,f){ var v=M.view; v.ox=px-(px-v.ox)*f; v.oy=py-(py-v.oy)*f; v.s*=f; draw() }
  document.addEventListener("input",function(e){
    if(!M) return; var t=e.target;
    if(t.id==="impMin"){ M.min=parseFloat(t.value)||0; draw(); sizeFields(false) }
    else if(t.id==="impDen"){ var n=num(t.value); if(n>0){ M.k=25.4/72*n; sizeFields(true) } }
    else if(t.id==="impW"){ var w=num(t.value),b=srcBox(); if(w>0&&b&&b.x1>b.x0){ M.k=w/(b.x1-b.x0); var D=document.getElementById("impD"); if(D) D.value=String(Math.round((b.y1-b.y0)*M.k)); var den=document.getElementById("impDen"); if(den&&M.unit==="pdf") den.value=String(Math.round(M.k/(25.4/72)*10)/10) } }
  });
  document.addEventListener("change",function(e){ if(M&&e.target.id==="impUn"){ M.k=num(e.target.value)||1; sizeFields(true) } });
  function modelOut(){
    var b=srcBox(),k=M.k,cx=(b.x0+b.x1)/2,cy=(b.y0+b.y1)/2,w=Math.max(100,Math.round((b.x1-b.x0)*k)),d=Math.max(100,Math.round((b.y1-b.y0)*k));
    if(M.mode==="img"){ var c=document.createElement("canvas"),sc=Math.min(1,1000/Math.max(M.img.w,M.img.h)); c.width=Math.round(M.img.w*sc); c.height=Math.round(M.img.h*sc); c.getContext("2d").drawImage(M.img.el,0,0,c.width,c.height); return {w:w,d:d,img:c.toDataURL("image/jpeg",0.72)} }
    var out=[],tol=Math.max(1,w/900),total=0;
    visLines().forEach(function(l){ var a=[]; for(var j=0;j<l.length;j+=2) a.push(Math.round((l[j]-cx)*k),Math.round((l[j+1]-cy)*k)); a=dp(a,tol); var c2=[]; for(var q=0;q<a.length;q+=2){ if(q>=2&&a[q]===a[q-2]&&a[q+1]===a[q-1]) continue; c2.push(a[q],a[q+1]) } if(c2.length>=4){ out.push(c2); total+=c2.length/2 } });
    var g=2; while(total>12000&&g<64){ total=0; out=out.map(function(l){ var a=dp(l,tol*g); total+=a.length/2; return a }).filter(function(l){ return l.length>=4 }); g*=2 }
    return {w:w,d:d,b:out};
  }
  function save(){
    var nm=(document.getElementById("impN").value||"").trim().slice(0,40),w=num((document.getElementById("impW")||{}).value);
    if(!nm){ msg("Bitte einen Namen eintragen.","bad"); return } if(!(w>=100&&w<=30000)){ msg("Breite 100 bis 30000 mm eintragen (Maßstab oder bekannte Breite).","bad"); return }
    if(M.mode==="vec"&&!visLines().length){ msg("Keine Linien übrig.","bad"); return }
    var mod=modelOut(); if(mod.d>30000){ msg("Tiefe über 30000 mm: Maßstab prüfen.","bad"); return }
    var id="u"+Date.now().toString(36),kz=(document.getElementById("impK").value.trim()||nm).slice(0,5),mf=(document.getElementById("impM").value.trim()||"eigener Import").slice(0,30),src="Import "+M.src+(M.mode==="vec"&&M.unit==="pdf"?" (Maßstab 1:"+(Math.round(M.k/(25.4/72)*10)/10)+")":"");
    var ul=fvDevUser(); if(window.dvReplace) ul=dvReplace(nm,ul); ul.push({id:id,n:nm,c:kz,mf:mf,w:mod.w,d:mod.d,rec:0});
    var all=models(); all[id]=mod;
    try{ store.set(K2,all); store.set("bf_devlib",ul) }catch(e){ msg("Speicher voll: das Modell konnte nicht gespeichert werden. Bild verkleinern oder alte Geräte entfernen.","bad"); return }
    FV_DEVLIB.push({id:id,n:nm,c:kz,mf:mf,w:mod.w,d:mod.d,rec:0,src:src,u:true}); FV_OT["dv_"+id]={n:nm,c:kz,w:mod.w,d:mod.d,h:2000,fx:"devl",lib:true,rec:0,mf:mf,src:src}; reg(id,mod);
    close(); fv.objCat="den"; fv.objType="dv_"+id; fv.objQ=""; fvRenderPanel(); fvDraw(); try{ fvMsg("Gespeichert: „"+nm+"“ ("+mod.w+" × "+mod.d+" mm). Jetzt in den Plan tippen, um das Gerät zu setzen.","ok") }catch(e){}
  }
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("[data-a=impOpen]"); if(b){ startUi(); return }
    b=e.target.closest&&e.target.closest("#impDlg [data-i]"); if(!b||!M&&b.getAttribute("data-i")!=="back") return;
    var a=b.getAttribute("data-i"),pp=a.split(":");
    if(pp[0]==="tool"){ M.tool=pp[1]; M.sel=pp[1]==="sel"?M.sel:-1; Array.prototype.forEach.call(document.querySelectorAll("#impTools [data-i^='tool:']"),function(x){ x.setAttribute("aria-pressed",x===b?"true":"false") }); draw() }
    else if(a==="undo"&&M.undo.length){ var u=M.undo.pop(); if(M.mode==="vec") M.lines=u; else M.img=u; M.sel=-1; fitView(); sizeFields(false); draw() }
    else if(a==="delsel"&&M.sel>=0){ snap(); M.lines.splice(M.sel,1); M.sel=-1; sizeFields(false); draw() }
    else if(a==="z:+") zoomAt(M.view.w/2,M.view.h/2,1.3); else if(a==="z:-") zoomAt(M.view.w/2,M.view.h/2,1/1.3); else if(a==="z:fit"){ fitView(); draw() }
    else if(a==="simp"){ snap(); var bb=bounds(M.lines),tl=(bb.x1-bb.x0)/1500; M.lines=M.lines.map(function(l){ return dp(l,tl) }).filter(function(l){ return l.length>=4 }); M.sel=-1; draw(); msg("Vereinfacht.","ok") }
    else if(a==="save") save(); else if(a==="back") startUi();
  });
  window.fImpOpen=startUi;
  window.addEventListener("resize",function(){ if(M){ fitView(); draw() } });
})();
