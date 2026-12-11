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
  var LAY={WAND:{c:7,rgb:[0.08,0.12,0.17],w:0.5},RAUMLINIE:{c:8,rgb:[0.55,0.58,0.62],w:0.18},TUER:{c:3,rgb:[0.1,0.55,0.25],w:0.3},FENSTER:{c:5,rgb:[0.15,0.4,0.85],w:0.3},OBJEKT:{c:2,rgb:[0.7,0.5,0.05],w:0.3},MOEBEL:{c:30,rgb:[0.6,0.4,0.2],w:0.25},SYMBOL:{c:1,rgb:[0.8,0.1,0.1],w:0.3},LEITUNG:{c:6,rgb:[0.6,0.2,0.7],w:0.3},TEXT:{c:7,rgb:[0.08,0.12,0.17],w:0.2},MASS:{c:8,rgb:[0.4,0.4,0.4],w:0.2},FORM:{c:6,rgb:[0.5,0.2,0.7],w:0.3},BLATT:{c:7,rgb:[0.08,0.12,0.17],w:0.35}};
  /* ---------- Geometrie einsammeln (Koordinaten in mm, y nach oben wie im CAD) ---------- */
  function ents(){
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
    var G=ents(), H=0x30, E=G.E, out=[];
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
      else if(e.t==="tx"){ common("TEXT","AcDbText"); w(10,r(e.x)); w(20,r(e.y)); w(30,0); w(40,r(e.h)); w(1,dxfTxt(e.s)); w(7,"Standard"); w(100,"AcDbText") }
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
  function pdfVec(paper){
    var G=ents(), f=fv.f, E=G.E, ptmm=72/25.4, SHT=null, s=null;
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
  window.cadEnts=ents; window.cadDxf2000=dxf2000; window.cadPdfVec=pdfVec;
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
