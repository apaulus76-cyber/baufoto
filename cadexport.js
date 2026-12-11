"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 7.7: CAD-Export des Grundrisses.
   1) Vektor-PDF: Linien, Wände, Türen, Fenster, Möbel, Symbole und Texte als echte Vektoren in PDF-Ebenen (Wand, Raumlinie, Tür, Fenster, Möbel …).
      CAD-Programme (z. B. AutoCAD „PDFIMPORT“, BricsCAD, DraftSight, Allplan, ArchiCAD) übernehmen die Ebenen und Linien und lassen sich weiter bearbeiten.
      Der Maßstab entspricht der Wahl im Export-Fenster (oder dem Blatt), die PDF ist maßstäblich (1 mm Plan = 1/N mm Papier).
   2) DXF „2000“: neues Format AC1015 mit Polylinien (Wände als geschlossene Polylinie), Kreisen, Texten und benannten Ebenen, in Millimetern.
      Das bisherige DXF (R12) bleibt als „DXF einfach“ erhalten.
   Datenschutz: Die Dateien werden nur auf deinem Gerät erzeugt und geladen. Schalter: bf_cadoff. */
(function(){
  if(typeof fvDxf!=="function"||typeof fvPaintPlan!=="function") return;
  function off(){ try{ return store.get("bf_cadoff",false)===true }catch(e){ return false } }
  var LAY={FLAECHE:{c:8,rgb:[0.6,0.7,0.9],w:0.1},WAND:{c:7,rgb:[0.08,0.12,0.17],w:0.5},RAUMLINIE:{c:8,rgb:[0.55,0.58,0.62],w:0.18},TUER:{c:3,rgb:[0.1,0.55,0.25],w:0.3},FENSTER:{c:5,rgb:[0.15,0.4,0.85],w:0.3},OBJEKT:{c:2,rgb:[0.7,0.5,0.05],w:0.3},MOEBEL:{c:30,rgb:[0.6,0.4,0.2],w:0.25},SYMBOL:{c:1,rgb:[0.8,0.1,0.1],w:0.3},LEITUNG:{c:6,rgb:[0.6,0.2,0.7],w:0.3},TEXT:{c:7,rgb:[0.08,0.12,0.17],w:0.2},MASS:{c:8,rgb:[0.4,0.4,0.4],w:0.2},FORM:{c:6,rgb:[0.5,0.2,0.7],w:0.3},BLATT:{c:7,rgb:[0.08,0.12,0.17],w:0.35}};
  /* ---------- Geometrie einsammeln (Koordinaten in mm, y nach oben wie im CAD) ---------- */
  function entsOld(){
    var f=fv.f,E=[],used={},bb={x0:1e18,y0:1e18,x1:-1e18,y1:-1e18};
    function ext(x,y){ if(x<bb.x0)bb.x0=x; if(x>bb.x1)bb.x1=x; if(y<bb.y0)bb.y0=y; if(y>bb.y1)bb.y1=y }
    function pl(l,pts,closed){ used[l]=1; var P=pts.map(function(p){ var q={x:p.x,y:-p.y}; ext(q.x,q.y); return q }); E.push({t:"pl",l:l,p:P,c:!!closed}) }
    function ln(l,x1,y1,x2,y2){ pl(l,[{x:x1,y:y1},{x:x2,y:y2}],false) }
    function ci(l,x,y,r){ used[l]=1; ext(x-r,-y-r); ext(x+r,-y+r); E.push({t:"ci",l:l,x:x,y:-y,r:r}) }
    function tx(l,x,y,h,t){ if(!t) return; used[l]=1; ext(x,-y); ext(x+h*String(t).length*0.6,-y+h); E.push({t:"tx",l:l,x:x,y:-y,h:h,s:String(t)}) }
    function rect(l,cx,cy,w,d,rot){ var r=(rot||0)*Math.PI/180,c=Math.cos(r),s=Math.sin(r); pl(l,[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]].map(function(q){ return {x:cx+q[0]*c-q[1]*s,y:cy+q[0]*s+q[1]*c} }),true) }
    var rooms=null; try{ rooms=fvRooms() }catch(e){}
    f.walls.forEach(function(w){
      var a=fvN(w.a),b=fvN(w.b); if(!a||!b) return;
      if(w.kind){ ln("LEITUNG",a.x,a.y,b.x,b.y); return }
      if(w.arc&&window.zxArcPts){ var ap=zxArcPts(w,24); pl("WAND",ap.map(function(q){ return {x:q.x,y:q.y} }),false); return }
      var Ln=Math.hypot(b.x-a.x,b.y-a.y)||1,ux=(b.x-a.x)/Ln,uy=(b.y-a.y)/Ln,sg=fvWallInner(w,rooms)||1,ix=-uy*sg,iy=ux*sg,t=w.t||0,rf=w.ref||"i";
      ln("RAUMLINIE",a.x,a.y,b.x,b.y);
      if(t){ var lo=rf==="i"?-t:rf==="o"?0:-t/2,hi=rf==="i"?0:rf==="o"?t:t/2;
        pl("WAND",[{x:a.x+ix*lo,y:a.y+iy*lo},{x:b.x+ix*lo,y:b.y+iy*lo},{x:b.x+ix*hi,y:b.y+iy*hi},{x:a.x+ix*hi,y:a.y+iy*hi}],true);
        w._cx={lo:lo,hi:hi,ix:ix,iy:iy,ux:ux,uy:uy} } else w._cx={lo:0,hi:0,ix:ix,iy:iy,ux:ux,uy:uy};
      if(!w.hd) tx("MASS",(a.x+b.x)/2-ix*(Math.abs(w._cx.lo)+120),(a.y+b.y)/2-iy*(Math.abs(w._cx.lo)+120),90,fvFmt(Ln)+(t?"  d "+fvFmt(t):""));
    });
    (f.objs||[]).forEach(function(o){
      var tp=fvT(o.type); if(!tp||!fvObjShown(o,f)) return;
      if(tp.wall){ var w=fvW(o.wall),g=fvObjGeo(o); if(!w||!g||!w._cx) return; var d=w._cx,p0=o.pos,p1=o.pos+o.w,lay=o.type==="window"?"FENSTER":o.type==="door"?"TUER":"OBJEKT";
        var q=function(u,v){ return {x:g.a.x+d.ux*u+d.ix*v,y:g.a.y+d.uy*u+d.iy*v} };
        pl(lay,[q(p0,d.lo),q(p1,d.lo),q(p1,d.hi),q(p0,d.hi)],true); if(o.type==="window"){ var m0=q(p0,(d.lo+d.hi)/2),m1=q(p1,(d.lo+d.hi)/2); ln(lay,m0.x,m0.y,m1.x,m1.y) }
        var c=q((p0+p1)/2,d.hi+110); tx("TEXT",c.x,c.y,80,fvObjLabel(o)); return }
      if(tp.sym){ ci("SYMBOL",o.x,o.y,90); tx("TEXT",o.x,o.y+150,70,fvObjLabel(o)); return }
      var lay2=tp.mb?"MOEBEL":"OBJEKT";
      if(tp.round) ci(lay2,o.x,o.y,o.w/2); else rect(lay2,o.x,o.y,o.w,o.d||o.w,o.rot);
      tx("TEXT",o.x,o.y,Math.max(50,Math.min(90,o.w/6)),(o.name?o.name+" ":"")+(tp.c||"")+" "+fvFmt(o.w)+"x"+fvFmt(o.d||o.w));
    });
    (f.texts||[]).forEach(function(q){ String(q.t||"").split("\n").forEach(function(l,i){ tx("TEXT",q.x,q.y+q.sz*1.25*i,q.sz,l) }) });
    (f.shapes||[]).forEach(function(sh){ pl("FORM",sh.pts,sh.pts.length>2); var b=fvShapeBox(sh); tx("TEXT",b.cx,b.cy,90,sh.label) });
    (rooms||[]).forEach(function(r){ var rd=(f.rooms||{})[r.key]||{}; tx("TEXT",r.cx+(rd.dx||0),r.cy+(rd.dy||0),120,(rd.name||"Raum")+"  "+fvNum(r.area,1)+" m2") });
    f.walls.forEach(function(w){ delete w._cx });
    if(bb.x0>bb.x1){ bb.x0=0; bb.y0=0; bb.x1=1000; bb.y1=1000 }
    return {E:E,used:used,bb:bb};
  }
  /* ---------- DXF 2000 (AC1015) ---------- */
  function dxfTxt(t){ return String(t||"").replace(/[\r\n\t]+/g," ").replace(/[^\x20-\x7e]/g,function(c){ var h=c.charCodeAt(0).toString(16).toUpperCase(); while(h.length<4) h="0"+h; return "\\U+"+h }) }
  function dxf2000(){
    var G=entsAny(), H=0x30, E=G.E, out=[];
    function hx(){ return (H++).toString(16).toUpperCase() }
    function w(code,val){ out.push(String(code),String(val)) }
    function r(v){ return (Math.round(v*1000)/1000).toString() }
    var ms="1F", ps="1B", brTab="1", ltTab="5", layTab="2", stTab="3", vpTab="4", appTab="6", dimTab="7", viewTab="8", ucsTab="9";
    var layers=Object.keys(G.used);
    /* HEADER */
    w(0,"SECTION"); w(2,"HEADER"); w(9,"$ACADVER"); w(1,"AC1015"); w(9,"$HANDSEED"); w(5,"FFFFF"); w(9,"$INSBASE"); w(10,0); w(20,0); w(30,0);
    w(9,"$EXTMIN"); w(10,r(G.bb.x0)); w(20,r(G.bb.y0)); w(30,0); w(9,"$EXTMAX"); w(10,r(G.bb.x1)); w(20,r(G.bb.y1)); w(30,0);
    w(9,"$LIMMIN"); w(10,r(G.bb.x0)); w(20,r(G.bb.y0)); w(9,"$LIMMAX"); w(10,r(G.bb.x1)); w(20,r(G.bb.y1));
    w(9,"$LTSCALE"); w(40,1); w(9,"$TEXTSTYLE"); w(7,"Standard"); w(9,"$CLAYER"); w(8,"0"); w(9,"$MEASUREMENT"); w(70,1); w(9,"$INSUNITS"); w(70,4); w(9,"$LUNITS"); w(70,2); w(9,"$LUPREC"); w(70,2);
    w(0,"ENDSEC");
    w(0,"SECTION"); w(2,"CLASSES"); w(0,"ENDSEC");
    /* TABLES */
    w(0,"SECTION"); w(2,"TABLES");
    function tabStart(name,h,n){ w(0,"TABLE"); w(2,name); w(5,h); w(330,0); w(100,"AcDbSymbolTable"); w(70,n) }
    function rec(type,h,owner,sub){ w(0,type); w(5,h); w(330,owner); w(100,"AcDbSymbolTableRecord"); w(100,sub) }
    tabStart("VPORT",vpTab,1); rec("VPORT",hx(),vpTab,"AcDbViewportTableRecord"); w(2,"*Active"); w(70,0); w(10,0); w(20,0); w(11,1); w(21,1);
    var cx=(G.bb.x0+G.bb.x1)/2, cy=(G.bb.y0+G.bb.y1)/2, hh=Math.max(G.bb.y1-G.bb.y0,(G.bb.x1-G.bb.x0)/1.5,100)*1.15;
    w(12,r(cx)); w(22,r(cy)); w(13,0); w(23,0); w(14,10); w(24,10); w(15,0); w(25,0); w(16,0); w(26,0); w(36,1); w(17,0); w(27,0); w(37,0); w(40,r(hh)); w(41,1.5); w(42,50); w(43,0); w(44,0); w(50,0); w(51,0); w(71,0); w(72,100); w(73,1); w(74,3); w(75,0); w(76,0); w(77,0); w(78,0); w(0,"ENDTAB");
    tabStart("LTYPE",ltTab,3); var lt=["ByBlock","ByLayer","Continuous"];
    lt.forEach(function(n){ rec("LTYPE",hx(),ltTab,"AcDbLinetypeTableRecord"); w(2,n); w(70,0); w(3,n==="Continuous"?"Solid line":""); w(72,65); w(73,0); w(40,0) }); w(0,"ENDTAB");
    tabStart("LAYER",layTab,layers.length+1);
    rec("LAYER",hx(),layTab,"AcDbLayerTableRecord"); w(2,"0"); w(70,0); w(62,7); w(6,"Continuous");
    layers.forEach(function(k){ rec("LAYER",hx(),layTab,"AcDbLayerTableRecord"); w(2,k); w(70,0); w(62,LAY[k]?LAY[k].c:7); w(6,"Continuous") }); w(0,"ENDTAB");
    tabStart("STYLE",stTab,1); rec("STYLE",hx(),stTab,"AcDbTextStyleTableRecord"); w(2,"Standard"); w(70,0); w(40,0); w(41,1); w(50,0); w(71,0); w(42,2.5); w(3,"txt"); w(4,""); w(0,"ENDTAB");
    tabStart("VIEW",viewTab,0); w(0,"ENDTAB");
    tabStart("UCS",ucsTab,0); w(0,"ENDTAB");
    tabStart("APPID",appTab,1); rec("APPID",hx(),appTab,"AcDbRegAppTableRecord"); w(2,"ACAD"); w(70,0); w(0,"ENDTAB");
    tabStart("DIMSTYLE",dimTab,0); w(0,"ENDTAB");
    tabStart("BLOCK_RECORD",brTab,2); rec("BLOCK_RECORD",ms,brTab,"AcDbBlockTableRecord"); w(2,"*Model_Space"); rec("BLOCK_RECORD",ps,brTab,"AcDbBlockTableRecord"); w(2,"*Paper_Space"); w(0,"ENDTAB");
    w(0,"ENDSEC");
    /* BLOCKS */
    w(0,"SECTION"); w(2,"BLOCKS");
    [["*Model_Space",ms],["*Paper_Space",ps]].forEach(function(b){ var h1=hx(),h2=hx();
      w(0,"BLOCK"); w(5,h1); w(330,b[1]); w(100,"AcDbEntity"); w(8,"0"); w(100,"AcDbBlockBegin"); w(2,b[0]); w(70,0); w(10,0); w(20,0); w(30,0); w(3,b[0]); w(1,"");
      w(0,"ENDBLK"); w(5,h2); w(330,b[1]); w(100,"AcDbEntity"); w(8,"0"); w(100,"AcDbBlockEnd") });
    w(0,"ENDSEC");
    /* ENTITIES */
    w(0,"SECTION"); w(2,"ENTITIES");
    E.forEach(function(e){
      var common=function(type,sub){ w(0,type); w(5,hx()); w(330,ms); w(100,"AcDbEntity"); w(8,e.l); w(100,sub) };
      if(e.t==="pl"){
        if(e.p.length===2&&!e.c){ common("LINE","AcDbLine"); w(10,r(e.p[0].x)); w(20,r(e.p[0].y)); w(30,0); w(11,r(e.p[1].x)); w(21,r(e.p[1].y)); w(31,0) }
        else { common("LWPOLYLINE","AcDbPolyline"); w(90,e.p.length); w(70,e.c?1:0); w(43,0); e.p.forEach(function(q){ w(10,r(q.x)); w(20,r(q.y)) }) }
      } else if(e.t==="ci"){ common("CIRCLE","AcDbCircle"); w(10,r(e.x)); w(20,r(e.y)); w(30,0); w(40,r(e.r)) }
      else if(e.t==="ar"){ common("ARC","AcDbCircle"); w(10,r(e.x)); w(20,r(e.y)); w(30,0); w(40,r(e.r)); w(100,"AcDbArc"); w(50,r(e.a0)); w(51,r(e.a1)) }
      else if(e.t==="tx"){ common("TEXT","AcDbText"); w(10,r(e.x)); w(20,r(e.y)); w(30,0); w(40,r(e.h)); w(1,dxfTxt(e.s)); if(e.rot) w(50,r(e.rot)); w(7,"Standard");
        if(e.h72||e.v73){ w(72,e.h72||0); w(11,r(e.x)); w(21,r(e.y)); w(31,0) } w(100,"AcDbText"); if(e.v73) w(73,e.v73) }
    });
    w(0,"ENDSEC");
    /* OBJECTS */
    var dRoot=hx(), dGrp=hx();
    w(0,"SECTION"); w(2,"OBJECTS");
    w(0,"DICTIONARY"); w(5,dRoot); w(330,0); w(100,"AcDbDictionary"); w(281,1); w(3,"ACAD_GROUP"); w(350,dGrp);
    w(0,"DICTIONARY"); w(5,dGrp); w(330,dRoot); w(100,"AcDbDictionary"); w(281,1);
    w(0,"ENDSEC"); w(0,"EOF");
    return out.join("\r\n")+"\r\n";
  }
  /* ---------- Vektor-PDF mit Ebenen ---------- */
  function pdfVecOld(paper){
    var G=entsOld(), f=fv.f, E=G.E, ptmm=72/25.4, SHT=null, s=null;
    try{ if(window.blOn&&blOn()) s=fv.f.sheet }catch(e){}
    var A=paper==="A3"?[842,1191]:[595,842], mg=28, head=44, bw=G.bb.x1-G.bb.x0, bh=G.bb.y1-G.bb.y0, land=bw>bh, pw=land?A[1]:A[0], ph=land?A[0]:A[1], aw=pw-2*mg, ah=ph-mg-head-mg;
    var need=Math.max(bw/(aw/ptmm),bh/(ah/ptmm)), std=[10,20,25,30,40,50,75,100,125,150,200,250,300,400,500,750,1000,1500,2000], N=std.filter(function(n){ return n>=need })[0]||Math.ceil(need/100)*100;
    var want=document.getElementById("fvPdfN")?+document.getElementById("fvPdfN").value:0; if(want&&want>=need) N=want;
    var k=ptmm/N, X, Y, sheetN=0;
    if(s&&s.on){ var PP={A0:[841,1189],A1:[594,841],A2:[420,594],A3:[297,420],A4:[210,297]}, pp=PP[s.fmt]||PP.A3, d={w:s.land?pp[1]:pp[0],h:s.land?pp[0]:pp[1]}; sheetN=s.N; N=s.N; k=ptmm/N; pw=d.w*ptmm; ph=d.h*ptmm; X=function(x){ return (x-s.x)*k }; Y=function(y){ return ph-(-y-s.y)*k } }
    else { var ox=mg+(aw-bw*k)/2, oy=ph-mg-head-(ah-bh*k)/2; X=function(x){ return ox+(x-G.bb.x0)*k }; Y=function(y){ return oy-(G.bb.y1-y)*k } }
    var order=Object.keys(G.used); if(s&&s.on) order.push("BLATT"); order.push("MASSSTAB"); LAY.MASSSTAB=LAY.MASSSTAB||{rgb:[0.08,0.12,0.17],w:0.3};
    var byL={}; order.forEach(function(l){ byL[l]=[] });
    function n2(v){ return (Math.round(v*100)/100).toString() }
    function path(p,c){ var q=p.map(function(a,i){ return n2(X(a.x))+" "+n2(Y(a.y))+(i?" l":" m") }).join("\n"); return q+(c?"\nh S":"\nS") }
    E.forEach(function(e){
      if(e.t==="pl") byL[e.l].push(path(e.p,e.c));
      else if(e.t==="ci"){ var cx=X(e.x),cy=Y(e.y),r=e.r*k,kk=0.5523*r; byL[e.l].push([n2(cx+r)+" "+n2(cy)+" m",n2(cx+r)+" "+n2(cy+kk)+" "+n2(cx+kk)+" "+n2(cy+r)+" "+n2(cx)+" "+n2(cy+r)+" c",n2(cx-kk)+" "+n2(cy+r)+" "+n2(cx-r)+" "+n2(cy+kk)+" "+n2(cx-r)+" "+n2(cy)+" c",n2(cx-r)+" "+n2(cy-kk)+" "+n2(cx-kk)+" "+n2(cy-r)+" "+n2(cx)+" "+n2(cy-r)+" c",n2(cx+kk)+" "+n2(cy-r)+" "+n2(cx+r)+" "+n2(cy-kk)+" "+n2(cx+r)+" "+n2(cy)+" c h S"].join("\n")) }
      else if(e.t==="tx"){ var fs=Math.max(1.5,e.h*k); byL[e.l].push("BT /F1 "+n2(fs)+" Tf "+n2(X(e.x))+" "+n2(Y(e.y))+" Td ("+pdfText(e.s)+") Tj ET") }
    });
    /* Titel, Maßstabsbalken, Blattrahmen */
    var title=(f.name||"Grundriss")+" · "+(S.project||""), sub="Maßstab 1:"+N+" · Maße in mm · "+new Date().toLocaleDateString("de-DE")+" · BauLog "+VERSION;
    var head2=[]; if(!(s&&s.on)){ head2.push("BT /F2 13 Tf "+mg+" "+(ph-mg-12)+" Td ("+pdfText(title)+") Tj ET","BT /F1 9 Tf "+mg+" "+(ph-mg-28)+" Td ("+pdfText(sub)+") Tj ET") }
    var bx=mg, by=mg*0.6+8, L=1000*k; byL.MASSSTAB.push(n2(bx)+" "+n2(by)+" m "+n2(bx+L)+" "+n2(by)+" l S\n"+n2(bx)+" "+n2(by-4)+" m "+n2(bx)+" "+n2(by+4)+" l S\n"+n2(bx+L)+" "+n2(by-4)+" m "+n2(bx+L)+" "+n2(by+4)+" l S","BT /F1 8 Tf "+n2(bx+L+6)+" "+n2(by-3)+" Td (1 m) Tj ET");
    if(s&&s.on) byL.BLATT.push(n2(7*ptmm)+" "+n2(7*ptmm)+" "+n2(pw-14*ptmm)+" "+n2(ph-14*ptmm)+" re S","BT /F2 11 Tf "+n2(10*ptmm)+" "+n2(ph-12*ptmm)+" Td ("+pdfText(title)+") Tj ET","BT /F1 8 Tf "+n2(10*ptmm)+" "+n2(ph-17*ptmm)+" Td ("+pdfText(sub)+") Tj ET");
    var objs=[null,null,null,null], ocg=[], props=[];
    function add(by){ objs.push(by); return objs.length }
    function stream(dict,data){ return cat([u8(dict.replace("LEN",String(data.length))+"\nstream\n"),data,u8("\nendstream")]) }
    order.forEach(function(l,i){ var id=add(u8("<< /Type /OCG /Name ("+pdfText(l)+") >>")); ocg.push(id); props.push("/L"+i+" "+id+" 0 R") });
    var cs=head2.join("\n")+"\n";
    order.forEach(function(l,i){ var c=(LAY[l]||{rgb:[0,0,0],w:0.3}); cs+="/OC /L"+i+" BDC\nq "+c.rgb.map(function(v){ return v.toFixed(2) }).join(" ")+" RG "+c.rgb.map(function(v){ return v.toFixed(2) }).join(" ")+" rg "+(l==="WAND"?0.5:c.w).toFixed(2)+" w 1 J 1 j\n"+byL[l].join("\n")+"\nQ\nEMC\n" });
    var cid=add(stream("<< /Length LEN >>",u8(cs)));
    var pg=add(u8("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 "+n2(pw)+" "+n2(ph)+"] /Contents "+cid+" 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >> /Properties << "+props.join(" ")+" >> >> >>"));
    objs[0]=u8("<< /Type /Catalog /Pages 2 0 R /OCProperties << /OCGs ["+ocg.map(function(i){ return i+" 0 R" }).join(" ")+"] /D << /Order ["+ocg.map(function(i){ return i+" 0 R" }).join(" ")+"] /ON ["+ocg.map(function(i){ return i+" 0 R" }).join(" ")+"] >> >> >>");
    objs[1]=u8("<< /Type /Pages /Kids ["+pg+" 0 R] /Count 1 >>"); objs[2]=u8("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"); objs[3]=u8("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
    var o2=[u8("%PDF-1.5\n")], xr="xref\n0 "+(objs.length+1)+"\n0000000000 65535 f \n", pos=9;
    objs.forEach(function(o,i){ var h=u8((i+1)+" 0 obj\n"), t=u8("\nendobj\n"); xr+=("0000000000"+pos).slice(-10)+" 00000 n \n"; o2.push(h,o,t); pos+=h.length+o.length+t.length });
    o2.push(u8(xr+"trailer\n<< /Size "+(objs.length+1)+" /Root 1 0 R >>\nstartxref\n"+pos+"\n%%EOF"));
    return {blob:new Blob([cat(o2)],{type:"application/pdf"}),N:N,layers:order.length,pl:E.length};
  }

  /* ---------- Aufzeichnung: BauLogs eigener Zeichner läuft auf einem „Aufnahme-Zeichenbrett“, daraus entstehen die Vektoren.
     So sieht der CAD-Plan aus wie in BauLog (Wandfüllung, Türbögen, Fensterlinien, Möbel, Maße, Raumtexte). ---------- */
  var meas=document.createElement("canvas").getContext("2d");
  function colOf(v){ if(typeof v!=="string") return null; try{ meas.fillStyle="#000"; meas.fillStyle=v; var c=meas.fillStyle;
    if(c.charAt(0)==="#") return {r:parseInt(c.substr(1,2),16),g:parseInt(c.substr(3,2),16),b:parseInt(c.substr(5,2),16),a:1};
    var m=/rgba?\(([^)]+)\)/.exec(c); if(!m) return null; var q=m[1].split(",").map(parseFloat); return {r:q[0],g:q[1],b:q[2],a:q.length>3?q[3]:1} }catch(e){ return null } }
  function makeRec(){
    var x={items:[],phase:null,canvas:{width:1,height:1},fillStyle:"#000",strokeStyle:"#000",lineWidth:1,globalAlpha:1,font:"10px sans-serif",textAlign:"start",textBaseline:"alphabetic",lineCap:"butt",lineJoin:"miter",miterLimit:10,_d:[],_m:[1,0,0,1,0,0],_q:0,_clip:0};
    var stack=[], sub=[], cur=null, lp=[0,0], KEYS=["fillStyle","strokeStyle","lineWidth","globalAlpha","font","textAlign","textBaseline","lineCap","lineJoin","miterLimit","_d","_m","_q"], TWO=Math.PI*2;
    function T(px,py){ var m=x._m; return [m[0]*px+m[2]*py+m[4], m[1]*px+m[3]*py+m[5]] }
    function sc(){ var m=x._m; return Math.sqrt(Math.abs(m[0]*m[3]-m[1]*m[2])) }
    function push(it){ it.q=x._clip; x.items.push(it) }
    x.save=function(){ var o={}; KEYS.forEach(function(k){ o[k]=(k==="_m"||k==="_d")?x[k].slice():x[k] }); stack.push(o); x._q=0 };
    x.restore=function(){ if(!stack.length) return; for(var i=0;i<x._q;i++) x.items.push({k:"Q",q:0}); x._clip-=x._q; var o=stack.pop(); KEYS.forEach(function(k){ x[k]=o[k] }) };
    x.translate=function(a,b){ var m=x._m; m[4]+=m[0]*a+m[2]*b; m[5]+=m[1]*a+m[3]*b };
    x.rotate=function(t){ var m=x._m,c=Math.cos(t),s=Math.sin(t),a=m[0],b=m[1],c2=m[2],d=m[3]; m[0]=a*c+c2*s; m[1]=b*c+d*s; m[2]=-a*s+c2*c; m[3]=-b*s+d*c };
    x.scale=function(a,b){ var m=x._m; m[0]*=a; m[1]*=a; m[2]*=(b==null?a:b); m[3]*=(b==null?a:b) };
    x.setTransform=function(a,b,c,d,e,f){ if(typeof a==="number") x._m=[a,b,c,d,e,f] };
    x.resetTransform=function(){ x._m=[1,0,0,1,0,0] };
    x.transform=function(a,b,c,d,e,f){ var m=x._m; x._m=[m[0]*a+m[2]*b,m[1]*a+m[3]*b,m[0]*c+m[2]*d,m[1]*c+m[3]*d,m[0]*e+m[2]*f+m[4],m[1]*e+m[3]*f+m[5]] };
    x.beginPath=function(){ sub=[]; cur=null };
    function begin(a,b){ cur={p:[T(a,b)],c:false,a:null,pill:false}; sub.push(cur); lp=[a,b] }
    x.moveTo=function(a,b){ begin(a,b) };
    x.lineTo=function(a,b){ if(!cur){ begin(a,b); return } cur.p.push(T(a,b)); cur.a=null; lp=[a,b] };
    x.closePath=function(){ if(cur){ cur.c=true; cur=null } };
    function poly(pts,pill){ var q={p:pts.map(function(p){ return T(p[0],p[1]) }),c:true,a:null,pill:!!pill}; sub.push(q); cur=null }
    x.rect=function(a,b,w,h){ poly([[a,b],[a+w,b],[a+w,b+h],[a,b+h]],false) };
    x.roundRect=function(a,b,w,h){ poly([[a,b],[a+w,b],[a+w,b+h],[a,b+h]],true) };
    x.arc=function(cx,cy,r,a0,a1,ccw){
      var sw, d; if(ccw){ d=a0-a1; sw=d>=TWO?-TWO:-(((d%TWO)+TWO)%TWO) } else { d=a1-a0; sw=d>=TWO?TWO:(((d%TWO)+TWO)%TWO) }
      var n=Math.max(2,Math.ceil(Math.abs(sw)/0.087)), pts=[]; for(var i=0;i<=n;i++){ var an=a0+sw*i/n; pts.push(T(cx+r*Math.cos(an),cy+r*Math.sin(an))) }
      if(!cur){ cur={p:pts,c:false,a:{c:T(cx,cy),r:r*sc(),sw:sw,full:Math.abs(sw)>=TWO-1e-6},pill:false}; sub.push(cur) }
      else { cur.p=cur.p.concat(pts); cur.a=null }
      lp=[cx+r*Math.cos(a0+sw),cy+r*Math.sin(a0+sw)] };
    x.ellipse=function(cx,cy,rx,ry,rot,a0,a1,ccw){ if(Math.abs(rx-ry)<1e-6){ x.arc(cx,cy,rx,a0,a1,ccw); return } var pts=[],n=48,cr=Math.cos(rot||0),sr=Math.sin(rot||0); for(var i=0;i<=n;i++){ var an=a0+(a1-a0)*i/n,ex=rx*Math.cos(an),ey=ry*Math.sin(an); pts.push(T(cx+ex*cr-ey*sr,cy+ex*sr+ey*cr)) } sub.push({p:pts,c:false,a:null,pill:false}); cur=null };
    x.quadraticCurveTo=function(a,b,c,d){ var p0=lp; for(var i=1;i<=8;i++){ var t=i/8,u=1-t; x.lineTo(u*u*p0[0]+2*u*t*a+t*t*c,u*u*p0[1]+2*u*t*b+t*t*d) } };
    x.bezierCurveTo=function(a,b,c,d,e,f){ var p0=lp; for(var i=1;i<=10;i++){ var t=i/10,u=1-t; x.lineTo(u*u*u*p0[0]+3*u*u*t*a+3*u*t*t*c+t*t*t*e,u*u*u*p0[1]+3*u*u*t*b+3*u*t*t*d+t*t*t*f) } };
    x.arcTo=function(a,b){ x.lineTo(a,b) };
    function copy(){ return sub.map(function(s){ return {p:s.p.slice(),c:s.c,a:s.a,pill:s.pill} }) }
    function pill(){ return sub.some(function(s){ return s.pill }) }
    function lay(kind){ return x.phase?x.phase:(pill()?"MASS":(kind==="f"?"FLAECHE":"WAND")) }
    x.fill=function(){ var c=colOf(x.fillStyle); if(!c||!sub.length) return; var a=c.a*x.globalAlpha; if(a<0.02) return; push({k:"path",sub:copy(),f:[c.r,c.g,c.b,a],l:lay("f")}) };
    x.stroke=function(){ var c=colOf(x.strokeStyle); if(!c||!sub.length) return; var a=c.a*x.globalAlpha; if(a<0.02) return; var u=sc();
      push({k:"path",sub:copy(),s:[c.r,c.g,c.b,a],lw:x.lineWidth*u,dash:x._d.map(function(v){ return v*u }),cap:x.lineCap,join:x.lineJoin,miter:x.miterLimit,l:lay("s")}) };
    x.clip=function(){ if(!sub.length) return; x.items.push({k:"q",q:0}); x.items.push({k:"clip",sub:copy(),q:0}); x._q++; x._clip++ };
    function tmp(fn){ var o=sub,c=cur; sub=[]; cur=null; fn(); sub=o; cur=c }
    x.fillRect=function(a,b,w,h){ tmp(function(){ x.rect(a,b,w,h); x.fill() }) };
    x.strokeRect=function(a,b,w,h){ tmp(function(){ x.rect(a,b,w,h); x.stroke() }) };
    x.clearRect=function(){}; x.drawImage=function(){}; x.isPointInPath=function(){ return false };
    x.setLineDash=function(a){ x._d=Array.isArray(a)?a.slice():[] }; x.getLineDash=function(){ return x._d.slice() };
    x.createPattern=function(){ return {pattern:1} }; x.createLinearGradient=x.createRadialGradient=function(){ return {addColorStop:function(){}} };
    x.measureText=function(t){ meas.font=x.font; return meas.measureText(t) };
    x.fillText=function(t,a,b){ var c=colOf(x.fillStyle); if(t==null||t===""||!c) return; var al=c.a*x.globalAlpha; if(al<0.05) return; var m=x._m, fm=/(\d+(?:\.\d+)?)px/.exec(x.font), sz=(fm?parseFloat(fm[1]):12)*sc(), an=T(a,b);
      var lyr=x.phase==="MASS"?"MASS":x.phase==="SKIP"?"SKIP":"TEXT";
      push({k:"text",x:an[0],y:an[1],rot:Math.atan2(m[1],m[0]),sz:sz,s:String(t),b:/(^|\s)(bold|[6-9]00)\s/.test(x.font),al:x.textAlign,bl:x.textBaseline,col:[c.r,c.g,c.b,al],l:lyr}) };
    x.strokeText=function(){};
    return x;
  }
  function wrapPhases(){
    var undo=[];
    function wrap(name,ph){ var o=window[name]; if(typeof o!=="function") return; window[name]=function(x){ var prev=x&&x.items?x.phase:null, p=typeof ph==="function"?ph.apply(null,arguments):ph; if(x&&x.items) x.phase=p; try{ return o.apply(this,arguments) } finally { if(x&&x.items) x.phase=prev } }; undo.push(function(){ window[name]=o }) }
    wrap("fvPaintWallsCad","WAND"); wrap("swPaint","WAND"); wrap("zxArc","WAND"); wrap("zxRoomFill","FLAECHE"); wrap("fvPaintDims","MASS"); wrap("fvPaintShape","FORM"); wrap("fvPaintPin","SKIP");
    wrap("fvPaintObj",function(x,ob){ var tp=fvT(ob.type)||{}; return tp.wall?(ob.type==="window"?"FENSTER":ob.type==="door"?"TUER":"OBJEKT"):tp.sym?"SYMBOL":tp.mb?"MOEBEL":"OBJEKT" });
    return function(){ undo.forEach(function(u){ u() }) };
  }
  function record(){
    var f=fv.f,minx=1e9,miny=1e9,maxx=-1e9,maxy=-1e9;
    f.nodes.forEach(function(n){ minx=Math.min(minx,n.x); maxx=Math.max(maxx,n.x); miny=Math.min(miny,n.y); maxy=Math.max(maxy,n.y) });
    (f.shapes||[]).forEach(function(sh){ sh.pts.forEach(function(p){ minx=Math.min(minx,p.x); maxx=Math.max(maxx,p.x); miny=Math.min(miny,p.y); maxy=Math.max(maxy,p.y) }) });
    if(minx>maxx) return null;
    var bw=Math.max(maxx-minx,500),bh=Math.max(maxy-miny,500),pw=1800,s=pw/bw; if(bh*s>1800) s=1800/bh;
    var tmax=0; f.walls.forEach(function(w){ if(!w.kind&&w.t) tmax=Math.max(tmax,w.t) });
    var m=70+Math.max(14,Math.round((bw*s+140)/70))*3+Math.round(tmax*s)+Math.round((bw*s+140)/70*7), W=Math.round(bw*s+2*m), H=Math.round(bh*s+2*m), fs=Math.max(14,Math.round(W/70));
    var x=makeRec(), undo=wrapPhases(), tx=m-minx*s, ty=m-miny*s;
    try{ fvPaintPlan(x,{s:s,tx:tx,ty:ty},W,H,{grid:false,nodes:false,fs:fs,lw:Math.max(3,Math.round(fs/4)),bgAlpha:0,angles:fv.showAng,symStyle:f.symStyle,hideLock:true,hideWl:!f.exWl}) } finally { undo() }
    return {items:x.items,s:s,tx:tx,ty:ty};
  }
  function entsRec(){
    var R=record(); if(!R) throw new Error("Es ist noch nichts gezeichnet.");
    var E=[],used={},seen={},bb={x0:1e18,y0:1e18,x1:-1e18,y1:-1e18};
    function X(px){ return (px-R.tx)/R.s } function Y(py){ return -(py-R.ty)/R.s }
    function ext(x,y){ if(x<bb.x0)bb.x0=x; if(x>bb.x1)bb.x1=x; if(y<bb.y0)bb.y0=y; if(y>bb.y1)bb.y1=y }
    function rd(v){ return Math.round(v*10)/10 }
    R.items.forEach(function(it){
      if(it.l==="SKIP"||it.q) return;
      if(it.k==="path"&&it.s){
        if(it.s[3]<0.05||(it.s[0]>235&&it.s[1]>235&&it.s[2]>235)) return;
        it.sub.forEach(function(sp){
          var P=sp.p.map(function(q){ return {x:X(q[0]),y:Y(q[1])} }); if(P.length<2&&!sp.a) return;
          var key=it.l+"|"+(sp.a?"a":"p")+"|"+P.map(function(q){ return rd(q.x)+","+rd(q.y) }).join(";"); if(seen[key]) return; seen[key]=1;
          if(sp.a){ var c=sp.a.c, cx=X(c[0]), cy=Y(c[1]), r=sp.a.r/R.s; if(r<0.5) return; used[it.l]=1; ext(cx-r,cy-r); ext(cx+r,cy+r);
            if(sp.a.full){ E.push({t:"ci",l:it.l,x:cx,y:cy,r:r}); return }
            var s0=sp.p[0], e0=sp.p[sp.p.length-1], aS=Math.atan2(-(s0[1]-c[1]),s0[0]-c[0])*180/Math.PI, aE=Math.atan2(-(e0[1]-c[1]),e0[0]-c[0])*180/Math.PI;
            if(sp.a.sw>0){ var t=aS; aS=aE; aE=t } E.push({t:"ar",l:it.l,x:cx,y:cy,r:r,a0:(aS+360)%360,a1:(aE+360)%360}); return }
          var L=0; for(var i=1;i<P.length;i++) L+=Math.hypot(P[i].x-P[i-1].x,P[i].y-P[i-1].y); if(L<0.5) return;
          used[it.l]=1; P.forEach(function(q){ ext(q.x,q.y) }); E.push({t:"pl",l:it.l,p:P,c:!!sp.c&&P.length>2});
        });
      } else if(it.k==="text"){
        var h=it.sz/R.s, ax=X(it.x), ay=Y(it.y); used[it.l]=1; ext(ax,ay); ext(ax+h*it.s.length*0.6,ay+h);
        E.push({t:"tx",l:it.l,x:ax,y:ay,h:h*0.72,s:it.s,rot:(-it.rot*180/Math.PI+360)%360,h72:/center/.test(it.al)?1:/right|end/.test(it.al)?2:0,v73:it.bl==="middle"?2:(it.bl==="top"||it.bl==="hanging")?3:it.bl==="bottom"?1:0});
      }
    });
    if(bb.x0>bb.x1){ bb.x0=0; bb.y0=0; bb.x1=1000; bb.y1=1000 }
    return {E:E,used:used,bb:bb};
  }
  function entsAny(){ try{ return entsRec() }catch(e){ if(window.console) console.warn("CAD-Aufzeichnung:",e); return entsOld() } }
  /* ---------- Vektor-PDF aus der Aufzeichnung ---------- */
  var LORDER=["FLAECHE","WAND","RAUMLINIE","TUER","FENSTER","MOEBEL","OBJEKT","SYMBOL","FORM","MASS","TEXT"];
  function pdfVec2(paper){
    var R=record(); if(!R) throw new Error("Es ist noch nichts gezeichnet.");
    var f=fv.f, ptmm=72/25.4, SH=null; try{ if(window.blOn&&blOn()) SH=fv.f.sheet }catch(e){}
    var bb={x0:1e18,y0:1e18,x1:-1e18,y1:-1e18}; function ext(x,y){ if(x<bb.x0)bb.x0=x; if(x>bb.x1)bb.x1=x; if(y<bb.y0)bb.y0=y; if(y>bb.y1)bb.y1=y }
    function px2(v){ return (v-R.tx)/R.s } function py2(v){ return (v-R.ty)/R.s }
    R.items.forEach(function(it){ if(it.q||it.l==="SKIP") return;
      if(it.k==="path"&&(it.s||it.f)){ if(it.s&&it.s[3]<0.05) return; it.sub.forEach(function(sp){ sp.p.forEach(function(q){ ext(px2(q[0]),py2(q[1])) }) }) }
      else if(it.k==="text"){ var h=it.sz/R.s, w=it.s.length*h*0.55, a=px2(it.x), b=py2(it.y); ext(a-w/2,b-h); ext(a+w/2,b+h) } });
    if(bb.x0>bb.x1){ bb={x0:0,y0:0,x1:1000,y1:1000} }
    var A=paper==="A3"?[842,1191]:[595,842], mg=28, head=44, bw=bb.x1-bb.x0, bh=bb.y1-bb.y0, land=bw>bh, pw=land?A[1]:A[0], ph=land?A[0]:A[1], aw=pw-2*mg, ah=ph-mg-head-mg;
    var need=Math.max(bw/(aw/ptmm),bh/(ah/ptmm)), std=[10,20,25,30,40,50,75,100,125,150,200,250,300,400,500,750,1000,1500,2000], N=std.filter(function(n){ return n>=need })[0]||Math.ceil(need/100)*100;
    var want=document.getElementById("fvPdfN")?+document.getElementById("fvPdfN").value:0; if(want&&want>=need) N=want;
    var k=ptmm/N, X0, Y0;
    if(SH&&SH.on){ var PP={A0:[841,1189],A1:[594,841],A2:[420,594],A3:[297,420],A4:[210,297]}, pp=PP[SH.fmt]||PP.A3, d={w:SH.land?pp[1]:pp[0],h:SH.land?pp[0]:pp[1]}; N=SH.N; k=ptmm/N; pw=d.w*ptmm; ph=d.h*ptmm; X0=-SH.x*k; Y0=ph+SH.y*k }
    else { X0=mg+(aw-bw*k)/2-bb.x0*k; Y0=ph-mg-head-(ah-bh*k)/2+bb.y0*k }
    var u=k/R.s;
    function fX(v){ return X0+(v-R.tx)*u } function fY(v){ return Y0-(v-R.ty)*u }
    function n2(v){ return (Math.round(v*100)/100).toString() } function c3(a){ return (a[0]/255).toFixed(3)+" "+(a[1]/255).toFixed(3)+" "+(a[2]/255).toFixed(3) }
    var order=LORDER.filter(function(l){ return R.items.some(function(it){ return it.l===l&&!it.q&&it.k!=="text"||it.l===l&&it.k==="text" }) });
    if(SH&&SH.on) order.push("BLATT"); order.push("MASSSTAB");
    var gsMap={}, gsList=[]; function gs(a){ a=Math.round(a*100)/100; if(a>=0.995) return ""; var key="A"+Math.round(a*100); if(!gsMap[key]){ gsMap[key]=1; gsList.push("/"+key+" << /ca "+a+" /CA "+a+" >>") } return "/"+key+" gs " }
    function pathStr(sub){ var o=[]; sub.forEach(function(sp){ sp.p.forEach(function(q,i){ o.push(n2(fX(q[0]))+" "+n2(fY(q[1]))+(i?" l":" m")) }); if(sp.c) o.push("h") }); return o.join("\n") }
    var cs="", used={};
    R.items.forEach(function(it){
      if(it.k==="q"){ cs+="q\n"; return } if(it.k==="Q"){ cs+="Q\n"; return } if(it.k==="clip"){ cs+=pathStr(it.sub)+"\nW n\n"; return }
      if(it.l==="SKIP") return; var li=order.indexOf(it.l); if(li<0) return; used[it.l]=1; var oc="/OC /L"+li+" BDC\n";
      if(it.k==="path"&&it.f){ cs+=oc+"q "+gs(it.f[3])+c3(it.f)+" rg\n"+pathStr(it.sub)+"\nf\nQ\nEMC\n" }
      else if(it.k==="path"&&it.s){ var dsh=(it.dash&&it.dash.length&&it.dash.some(function(v){ return v>0 }))?"["+it.dash.map(function(v){ return n2(Math.max(0.05,v*u)) }).join(" ")+"] 0 d ":"[] 0 d ";
        cs+=oc+"q "+gs(it.s[3])+c3(it.s)+" RG "+n2(Math.max(0.05,it.lw*u))+" w "+(it.cap==="round"?1:it.cap==="square"?2:0)+" J "+(it.join==="round"?1:it.join==="bevel"?2:0)+" j "+n2(it.miter||10)+" M "+dsh+"\n"+pathStr(it.sub)+"\nS\nQ\nEMC\n" }
      else if(it.k==="text"){ var sz=it.sz*u; if(sz<0.8) return; meas.font=(it.b?"bold ":"")+Math.max(4,it.sz)+"px Helvetica, Arial, sans-serif"; var wd=meas.measureText(it.s).width;
        var dx=/center/.test(it.al)?-wd/2:/right|end/.test(it.al)?-wd:0, dy=it.bl==="middle"?0.35*it.sz:(it.bl==="top"||it.bl==="hanging")?0.8*it.sz:it.bl==="bottom"?-0.2*it.sz:0, c=Math.cos(it.rot), s=Math.sin(it.rot);
        var qx=it.x+dx*c-dy*s, qy=it.y+dx*s+dy*c;
        cs+=oc+"q "+gs(it.col[3])+c3(it.col)+" rg BT /"+(it.b?"F2":"F1")+" "+n2(sz)+" Tf "+c.toFixed(4)+" "+(-s).toFixed(4)+" "+s.toFixed(4)+" "+c.toFixed(4)+" "+n2(fX(qx))+" "+n2(fY(qy))+" Tm ("+pdfText(it.s)+") Tj ET Q\nEMC\n" }
    });
    var title=(f.name||"Grundriss")+" · "+(S.project||""), sub="Maßstab 1:"+N+" · Maße in mm · "+new Date().toLocaleDateString("de-DE")+" · BauLog "+VERSION;
    var iM=order.indexOf("MASSSTAB"), bx=mg, by=mg*0.6+8, L=1000*k;
    cs+=(SH&&SH.on?"":"BT /F2 13 Tf "+mg+" "+(ph-mg-12)+" Td ("+pdfText(title)+") Tj ET\nBT /F1 9 Tf "+mg+" "+(ph-mg-28)+" Td ("+pdfText(sub)+") Tj ET\n");
    cs+="/OC /L"+iM+" BDC\nq 0.08 0.12 0.17 RG 0.08 0.12 0.17 rg 0.3 w\n"+n2(bx)+" "+n2(by)+" m "+n2(bx+L)+" "+n2(by)+" l S\n"+n2(bx)+" "+n2(by-4)+" m "+n2(bx)+" "+n2(by+4)+" l S\n"+n2(bx+L)+" "+n2(by-4)+" m "+n2(bx+L)+" "+n2(by+4)+" l S\nBT /F1 8 Tf "+n2(bx+L+6)+" "+n2(by-3)+" Td (1 m) Tj ET\nQ\nEMC\n";
    if(SH&&SH.on){ var iB=order.indexOf("BLATT"); cs+="/OC /L"+iB+" BDC\nq 0.08 0.12 0.17 RG 0.3 w\n"+n2(7*ptmm)+" "+n2(7*ptmm)+" "+n2(pw-14*ptmm)+" "+n2(ph-14*ptmm)+" re S\nBT /F2 11 Tf "+n2(10*ptmm)+" "+n2(ph-12*ptmm)+" Td ("+pdfText(title)+") Tj ET\nBT /F1 8 Tf "+n2(10*ptmm)+" "+n2(ph-17*ptmm)+" Td ("+pdfText(sub)+") Tj ET\nQ\nEMC\n" }
    var objs=[null,null,null,null], ocg=[], props=[];
    function add(by){ objs.push(by); return objs.length }
    function stream(dict,data){ return cat([u8(dict.replace("LEN",String(data.length))+"\nstream\n"),data,u8("\nendstream")]) }
    order.forEach(function(l,i){ var id=add(u8("<< /Type /OCG /Name ("+pdfText(l)+") >>")); ocg.push(id); props.push("/L"+i+" "+id+" 0 R") });
    var cid=add(stream("<< /Length LEN >>",u8(cs)));
    var pg=add(u8("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 "+n2(pw)+" "+n2(ph)+"] /Contents "+cid+" 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >> /ExtGState << "+gsList.join(" ")+" >> /Properties << "+props.join(" ")+" >> >> >>"));
    objs[0]=u8("<< /Type /Catalog /Pages 2 0 R /OCProperties << /OCGs ["+ocg.map(function(i){ return i+" 0 R" }).join(" ")+"] /D << /Order ["+ocg.map(function(i){ return i+" 0 R" }).join(" ")+"] /ON ["+ocg.map(function(i){ return i+" 0 R" }).join(" ")+"] >> >> >>");
    objs[1]=u8("<< /Type /Pages /Kids ["+pg+" 0 R] /Count 1 >>"); objs[2]=u8("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"); objs[3]=u8("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
    var o2=[u8("%PDF-1.5\n")], xr="xref\n0 "+(objs.length+1)+"\n0000000000 65535 f \n", pos=9;
    objs.forEach(function(o,i){ var h=u8((i+1)+" 0 obj\n"), t=u8("\nendobj\n"); xr+=("0000000000"+pos).slice(-10)+" 00000 n \n"; o2.push(h,o,t); pos+=h.length+o.length+t.length });
    o2.push(u8(xr+"trailer\n<< /Size "+(objs.length+1)+" /Root 1 0 R >>\nstartxref\n"+pos+"\n%%EOF"));
    return {blob:new Blob([cat(o2)],{type:"application/pdf"}),N:N,layers:order.length,pl:R.items.length};
  }
  function pdfVec(paper){ try{ return pdfVec2(paper) }catch(e){ if(window.console) console.warn("CAD-PDF Aufzeichnung:",e); return pdfVecOld(paper) } }
  window.cadEnts=entsAny; window.cadDxf2000=dxf2000; window.cadPdfVec=pdfVec;
  /* ---------- Bedienung ---------- */
  function msg(t,c){ try{ fvMsg(t,c) }catch(e){} }
  function base(){ return safeName("Grundriss_"+(fv.f.name||"Grundriss")) }
  function expPdf(paper){ var f=fv.f; if(!f||!f.walls.length){ msg("Es ist noch nichts gezeichnet.","bad"); return } var r; try{ r=pdfVec(paper) }catch(e){ msg("Vektor-PDF nicht möglich: "+(e&&e.message||e),"bad"); return }
    deliver(r.blob,base()+"_CAD.pdf","application/pdf"); msg("Vektor-PDF "+paper+" erstellt, Maßstab 1:"+r.N+", "+r.layers+" Ebenen. In deinem CAD-Programm als PDF einfügen/importieren, dann Ebenen und Linien weiter bearbeiten.","ok") }
  function expDxf2(){ var f=fv.f; if(!f||!f.walls.length){ msg("Es ist noch nichts gezeichnet.","bad"); return } var t; try{ t=dxf2000() }catch(e){ msg("DXF nicht möglich: "+(e&&e.message||e),"bad"); return }
    deliver(new Blob([t],{type:"application/dxf"}),base()+"_2000.dxf","application/dxf"); msg("DXF 2000 geladen (Millimeter). Wände als geschlossene Polylinien in den Ebenen WAND, RAUMLINIE, TUER, FENSTER, MOEBEL, OBJEKT, SYMBOL, TEXT, MASS.","ok") }
  document.addEventListener("click",function(e){ var b=e.target.closest&&e.target.closest("[data-ca]"); if(!b||off()) return; e.stopPropagation(); e.preventDefault(); var a=b.getAttribute("data-ca");
    if(a==="pdfv4") expPdf("A4"); else if(a==="pdfv3") expPdf("A3"); else if(a==="dxf2") expDxf2() },true);
  var rp=window.fvRenderPanel; if(typeof rp==="function") window.fvRenderPanel=function(){ var r=rp.apply(this,arguments); try{ if(!off()&&fv&&fv.panel==="export"){ var q=document.querySelector('[data-a="expDxf"]'); if(q&&!document.querySelector('[data-ca="dxf2"]')){
      var h='<button type="button" class="primary" data-ca="pdfv4">CAD-PDF A4 (Vektor)</button><button type="button" class="primary" data-ca="pdfv3">CAD-PDF A3 (Vektor)</button><button type="button" class="primary" data-ca="dxf2">DXF 2000 laden (CAD)</button>';
      q.insertAdjacentHTML("beforebegin",h); q.textContent="DXF einfach (R12)" } } }catch(x){} return r };
})();
