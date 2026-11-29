"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Übersicht offener Projekte als echtes Dokument (PDF mit Text und Grafik, Word mit Tabellen und Bildern):
   Deckblatt, Gesamttabelle, je Projekt eine Seite (Ampel, Fortschritt, offene Aufgaben, Termine, Beteiligte, Kollegen, Grundriss, Foto).
   Enthalten sind nur Projektdaten dieses Geräts. Arbeitszeiten sind nie enthalten, IT nur als Fortschrittszahl, wenn der Bereich geöffnet ist. */
var od={busy:false,msg:"",sel:null,teams:true};
var OD_H="#12395B", OD_COL={R:"#B3261E",Y:"#B4600A",G:"#1D7A3E"}, OD_TXT={R:"Handlungsbedarf",Y:"In Arbeit",G:"Alles erledigt"};
function odClosed(pr){ try{ var lf=pjGet(pr).lf||{}; return lf.closed==="1" }catch(e){ return false } }
function odDate(s){ var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s||""); return m?m[3]+"."+m[2]+"."+m[1]:(s||"") }
function odToday(){ return new Date().toLocaleDateString("de-DE") }
function odImgLoad(u){ return new Promise(function(res){ var i=new Image(); i.onload=function(){ res(i) }; i.onerror=function(){ res(null) }; i.src=u }) }
function odUrlBytes(u){ return u8(atob(u.split(",")[1])) }
/* ---------- Bilder ---------- */
function odPlanImg(f){
  var keep=fv.f; try{
    fv.f=Object.assign({},f,{bg:null}); var minx=1e9,miny=1e9,maxx=-1e9,maxy=-1e9;
    f.nodes.forEach(function(n){minx=Math.min(minx,n.x);maxx=Math.max(maxx,n.x);miny=Math.min(miny,n.y);maxy=Math.max(maxy,n.y)});
    (f.shapes||[]).forEach(function(sh){ sh.pts.forEach(function(p){minx=Math.min(minx,p.x);maxx=Math.max(maxx,p.x);miny=Math.min(miny,p.y);maxy=Math.max(maxy,p.y)}) });
    if(minx>maxx) return null;
    var bw=Math.max(maxx-minx,500),bh=Math.max(maxy-miny,500),m=260,W=900,s=(W-2*m*0)/ (bw+2*m); var H=Math.round((bh+2*m)*s); if(H>700){ s=700/(bh+2*m); W=Math.round((bw+2*m)*s); H=700 }
    var cv=document.createElement("canvas"); cv.width=W; cv.height=H; var x=cv.getContext("2d"); x.fillStyle="#fff"; x.fillRect(0,0,W,H);
    fvPaintPlan(x,{s:s,tx:(m-minx)*s,ty:(m-miny)*s},W,H,{grid:false,nodes:false,fs:Math.max(9,Math.round(W/70)),lw:2,rooms:fvRooms()});
    return {u:cv.toDataURL("image/jpeg",0.85),w:W,h:H};
  }catch(e){ return null }finally{ fv.f=keep }
}
function odOne(pr,floors,photos){
  var x=ovStat(pr), p=pjGet(pr), tasks=tkOpenList(pr).slice().sort(function(a,b){ return (a.bis||"9999").localeCompare(b.bis||"9999") }), cr=pjLive(p,"cr"), pp=pjLive(p,"ppl");
  var amp=(x.late||x.rl)?"R":(x.open>0?"Y":"G"), r={pr:pr,prog:x.prog,open:x.open,late:x.late,rl:x.rl,rooms:x.rooms,amp:amp,
    tasks:tasks.slice(0,12).map(function(t){ return {was:String(t.was||t.text||"").slice(0,160),wer:String(t.wer||"").slice(0,40),bis:t.bis||"",late:tkIsoLate(t.bis)} }),more:Math.max(0,tasks.length-12),
    next:x.next.map(function(n){ return {n:n.n,d:odDate(sdStr(n.s))} }),
    ppl:pp.slice(0,8).map(function(q){ return {n:q.n,r:q.r||q.f||"",t:q.t||""} }),crew:cr.slice(0,10).map(function(q){ return {n:q.n,f:q.f||""} }),it:"",plan:null,photo:null};
  try{ if(typeof itOn==="function"&&itOn(pr)){ var q=itProg(); r.it="IT & Technik: "+q.d+" von "+q.n+" Checklistenpunkten erledigt, "+q.miss.length+" wichtige Angaben offen" } }catch(e){}
  var fl=floors.filter(function(f){ return f.project===pr&&!f.del&&f.nodes&&f.nodes.length }).sort(function(a,b){ return (b.time||0)-(a.time||0) })[0];
  if(fl) r.plan=odPlanImg(fl);
  var ph=photos.filter(function(q){ return q.project===pr&&q.thumb }).sort(function(a,b){ return b.time-a.time })[0];
  if(!ph) return Promise.resolve(r);
  return odImgLoad(ph.thumbAnn||ph.thumb).then(function(im){ if(im) r.photo={u:ph.thumbAnn||ph.thumb,w:im.naturalWidth,h:im.naturalHeight,cap:(ph.note||ph.loc||"")+" · "+new Date(ph.time).toLocaleDateString("de-DE")}; return r });
}
function odCollect(sel){
  return Promise.all([dbAllS("floors").catch(function(){return []}),dbAll().catch(function(){return []})]).then(function(a){
    var list=ovProjects().filter(function(pr){ return !odClosed(pr)&&(!sel||sel.indexOf(pr)>=0) });
    return Promise.all(list.map(function(pr){ return odOne(pr,a[0]||[],a[1]||[]) }));
  });
}
/* ---------- PDF ---------- */
function OdPdf(){
  var pages=[], cur=null, imgs=[], m=document.createElement("canvas").getContext("2d");
  function rgb(h){ h=h.replace("#",""); if(h.length===3) h=h.replace(/(.)/g,"$1$1"); return [0,2,4].map(function(i){ return (parseInt(h.substr(i,2),16)/255).toFixed(3) }).join(" ") }
  this.page=function(){ cur={c:"",x:{}}; pages.push(cur); return cur };
  this.w=function(t,sz,b){ m.font=(b?"bold ":"")+sz+"px Arial, Helvetica, sans-serif"; return m.measureText(pdfText(String(t))).width };
  this.rect=function(x,y,w,h,fill,stroke,lw){ cur.c+=(fill?rgb(fill)+" rg ":"")+(stroke?rgb(stroke)+" RG "+(lw||0.6)+" w ":"")+x.toFixed(1)+" "+(842-y-h).toFixed(1)+" "+w.toFixed(1)+" "+h.toFixed(1)+" re "+(fill&&stroke?"B":fill?"f":"S")+"\n" };
  this.line=function(x1,y1,x2,y2,col,lw){ cur.c+=rgb(col||"#C8D0DA")+" RG "+(lw||0.6)+" w "+x1.toFixed(1)+" "+(842-y1).toFixed(1)+" m "+x2.toFixed(1)+" "+(842-y2).toFixed(1)+" l S\n" };
  this.text=function(x,y,t,sz,b,col,al){ t=String(t); var w=this.w(t,sz,b); if(al==="r") x-=w; else if(al==="c") x-=w/2; cur.c+="BT /F"+(b?2:1)+" "+sz+" Tf "+rgb(col||"#14202b")+" rg "+x.toFixed(1)+" "+(842-y).toFixed(1)+" Td ("+pdfText(t)+") Tj ET\n" };
  this.fit=function(t,maxW,sz,b){ t=String(t); if(this.w(t,sz,b)<=maxW) return t; while(t.length>1&&this.w(t+"...",sz,b)>maxW) t=t.slice(0,-1); return t+"..." };
  this.wrap=function(t,maxW,sz,b,maxL){ var words=String(t).replace(/\s+/g," ").trim().split(" "), lines=[], c=""; var self=this;
    words.forEach(function(w){ var n=c?c+" "+w:w; if(self.w(n,sz,b)<=maxW||!c) c=n; else { lines.push(c); c=w } }); if(c) lines.push(c);
    if(maxL&&lines.length>maxL){ lines=lines.slice(0,maxL); lines[maxL-1]=this.fit(lines[maxL-1]+" ...",maxW,sz,b) } return lines };
  this.img=function(u,iw,ih,x,y,w,h){ var k="Im"+(imgs.length+1); imgs.push({k:k,d:odUrlBytes(u),w:iw,h:ih}); cur.x[k]=imgs.length-1; cur.c+="q "+w.toFixed(1)+" 0 0 "+h.toFixed(1)+" "+x.toFixed(1)+" "+(842-y-h).toFixed(1)+" cm /"+k+" Do Q\n" };
  this.count=function(){ return pages.length };
  this.build=function(footer){
    var objs=[null,null,null,null], pids=[], idmap={};
    function add(b){ objs.push(b); return objs.length }
    function stream(data){ return cat([u8("<< /Length "+data.length+" >>\nstream\n"),data,u8("\nendstream")]) }
    imgs.forEach(function(im,i){ idmap[i]=add(cat([u8("<< /Type /XObject /Subtype /Image /Width "+im.w+" /Height "+im.h+" /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length "+im.d.length+" >>\nstream\n"),im.d,u8("\nendstream")])) });
    var self=this;
    pages.forEach(function(pg,i){
      pg.c+=rgb("#667085")+" rg BT /F1 8 Tf 40 24 Td ("+pdfText(footer)+") Tj ET\n";
      var t="Seite "+(i+1)+" von "+pages.length, w=self.w(t,8,false); pg.c+="BT /F1 8 Tf "+(555-w).toFixed(1)+" 24 Td ("+pdfText(t)+") Tj ET\n";
      var cid=add(stream(u8(pg.c))), xo=Object.keys(pg.x).map(function(k){ return "/"+k+" "+idmap[pg.x[k]]+" 0 R" }).join(" ");
      pids.push(add(u8("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents "+cid+" 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >> "+(xo?"/XObject << "+xo+" >> ":"")+">> >>")));
    });
    objs[0]=u8("<< /Type /Catalog /Pages 2 0 R >>"); objs[1]=u8("<< /Type /Pages /Kids ["+pids.map(function(x){return x+" 0 R"}).join(" ")+"] /Count "+pids.length+" >>");
    objs[2]=u8("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"); objs[3]=u8("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
    var parts=[u8("%PDF-1.4\n")], off=[], pos=9;
    objs.forEach(function(o,i){ off.push(pos); var a=u8((i+1)+" 0 obj\n"), z=u8("\nendobj\n"); parts.push(a,o,z); pos+=a.length+o.length+z.length });
    var xr="xref\n0 "+(objs.length+1)+"\n0000000000 65535 f \n"+off.map(function(o){ return ("0000000000"+o).slice(-10)+" 00000 n \n" }).join("");
    parts.push(u8(xr+"trailer\n<< /Size "+(objs.length+1)+" /Root 1 0 R >>\nstartxref\n"+pos+"\n%%EOF\n"));
    return new Blob([cat(parts)],{type:"application/pdf"});
  };
}
function odLogoU(){ try{ var d=store.get("bf_logo",null); return d&&d.u?d:null }catch(e){ return null } }
function odPdf(data){
  var d=new OdPdf(), lg=odLogoU(), today=odToday(), tot={open:0,late:0};
  data.forEach(function(r){ tot.open+=r.open; tot.late+=r.late });
  function head(title,sub){ d.rect(0,0,595,58,OD_H); d.text(40,28,title,16,true,"#FFFFFF"); if(sub) d.text(40,46,sub,9,false,"#C9D6E6");
    if(lg){ var s=Math.min(110/lg.w,36/lg.h), w=lg.w*s, h=lg.h*s; d.rect(555-w-8,10,w+16,38,"#FFFFFF"); d.img(lg.u,lg.w,lg.h,555-w,11+(36-h)/2,w,h) } }
  /* Deckblatt */
  d.page(); d.rect(0,0,595,300,OD_H); d.rect(0,300,595,6,"#2B7BF0");
  if(lg){ var s0=Math.min(160/lg.w,60/lg.h), w0=lg.w*s0, h0=lg.h*s0; d.rect(40,40,w0+24,h0+20,"#FFFFFF"); d.img(lg.u,lg.w,lg.h,52,50,w0,h0) }
  d.text(40,190,"Übersicht offener Projekte",30,true,"#FFFFFF"); d.text(40,220,"Stand "+today+"  ·  "+data.length+" offene Projekte",13,false,"#C9D6E6"); d.text(40,246,"Montage und Demontage",11,false,"#C9D6E6");
  [["Offene Projekte",String(data.length),OD_H],["Offene Aufgaben",String(tot.open),OD_H],["Überfällig",String(tot.late),tot.late?OD_COL.R:OD_COL.G]].forEach(function(k,i){
    var x=40+i*175; d.rect(x,340,165,76,"#F3F6FA","#D5DEE9"); d.text(x+14,366,k[0],10,false,"#667085"); d.text(x+14,404,k[1],28,true,k[2]) });
  d.text(40,470,"Inhalt",12,true,OD_H); ["1  Gesamttabelle aller offenen Projekte","2  Je Projekt eine Seite: Ampel, Fortschritt, offene Aufgaben, Termine, Beteiligte, Kollegen, Grundriss und Foto"].forEach(function(t,i){ d.text(40,492+i*18,t,10.5,false,"#14202b") });
  d.text(40,560,"Ampel:",10,true,"#14202b"); [["R","Überfällige Aufgaben oder Planrückläufer"],["Y","Offene Aufgaben, nichts überfällig"],["G","Keine offenen Aufgaben"]].forEach(function(a,i){ d.rect(40,574+i*20,10,10,OD_COL[a[0]]); d.text(58,583+i*20,OD_TXT[a[0]]+": "+a[1],10,false,"#14202b") });
  d.text(40,700,"Hinweis: Arbeitszeiten sind in dieser Übersicht nicht enthalten. IT-Daten erscheinen nur als Fortschrittszahl.",9,false,"#667085");
  /* Tabelle */
  var rowH=30, perPage=22, pg=0;
  function tHead(){ head("Gesamtübersicht","Stand "+today); d.rect(40,74,515,22,OD_H); [["Projekt",46],["Ampel",212],["Fortschritt",282],["Offen",378],["Überfällig",416],["Nächster Termin",476]].forEach(function(c){ d.text(c[1],89,c[0],9,true,"#FFFFFF") }) }
  data.forEach(function(r,i){
    if(i%perPage===0){ d.page(); tHead() }
    var y=96+(i%perPage)*rowH; d.rect(40,y,515,rowH,i%2?"#F7F9FC":"#FFFFFF");
    var pl=d.wrap(r.pr,150,9.5,true,2); pl.forEach(function(l,k){ d.text(46,y+(pl.length>1?13:19)+k*11,l,9.5,true) });
    d.rect(212,y+10,10,10,OD_COL[r.amp]); d.text(227,y+19,OD_TXT[r.amp].replace("Handlungsbedarf","Handeln"),8.5);
    if(r.prog==null) d.text(282,y+19,"kein Terminplan",8,false,"#667085"); else { d.rect(282,y+12,52,7,"#E3E8EF"); d.rect(282,y+12,52*Math.min(100,r.prog)/100,7,"#2B7BF0"); d.text(340,y+19,r.prog+" %",8.5) }
    d.text(390,y+19,String(r.open),10,false,"#14202b","c"); d.text(436,y+19,String(r.late),10,true,r.late?OD_COL.R:"#14202b","c");
    if(r.next[0]){ d.text(476,y+13,r.next[0].d,8.5,true); d.text(476,y+24,d.fit(r.next[0].n,78,8),8,false,"#445") } else d.text(476,y+19,"-",8.5);
    d.line(40,y+rowH,555,y+rowH);
  });
  /* Projektseiten */
  data.forEach(function(r){
    d.page(); head(r.pr,"Projektseite  ·  Stand "+today);
    d.rect(40,72,515,44,"#F3F6FA","#D5DEE9"); d.rect(40,72,6,44,OD_COL[r.amp]);
    d.text(58,92,OD_TXT[r.amp],12,true,OD_COL[r.amp]); d.text(58,108,r.open+" offene Aufgaben  ·  "+r.late+" überfällig"+(r.rl?"  ·  "+r.rl+" Planrückläufer überfällig":"")+"  ·  "+r.rooms+" Räume",9,false,"#445");
    if(r.prog==null) d.text(555,95,"kein Terminplan",9,false,"#667085","r"); else { d.rect(400,86,120,9,"#E3E8EF"); d.rect(400,86,120*Math.min(100,r.prog)/100,9,"#2B7BF0"); d.text(526,95,r.prog+" %",9,true); d.text(400,108,"Terminfortschritt",8,false,"#667085") }
    var y=140, LW=270;
    d.text(40,y,"Offene Aufgaben",11,true,OD_H); y+=6; d.line(40,y,40+LW,y,OD_H,1.2); y+=4;
    if(!r.tasks.length){ d.text(40,y+14,"Keine offenen Aufgaben.",9.5,false,"#1D7A3E"); y+=22 }
    r.tasks.forEach(function(t,i){ var ln=d.wrap(t.was,LW-84,9,false,2), h=Math.max(20,ln.length*11+8); if(i%2) d.rect(40,y,LW,h,"#F7F9FC");
      ln.forEach(function(l,k){ d.text(44,y+12+k*11,l,9) }); d.text(40+LW-80,y+12,d.fit(t.wer||"-",42,8,false),8,false,"#445"); d.text(40+LW-2,y+12,t.bis?odDate(t.bis).slice(0,6)+odDate(t.bis).slice(8):"-",8,t.late,t.late?OD_COL.R:"#445","r"); y+=h });
    if(r.more){ d.text(44,y+12,"+ "+r.more+" weitere offene Aufgaben",8.5,false,"#667085"); y+=16 }
    y+=24; d.text(40,y,"Nächste Termine",11,true,OD_H); y+=6; d.line(40,y,40+LW,y,OD_H,1.2); y+=4;
    if(!r.next.length){ d.text(44,y+13,"Keine kommenden Termine.",9,false,"#667085"); y+=20 } r.next.forEach(function(n){ d.text(44,y+13,n.d,9,true); d.text(100,y+13,d.fit(n.n,LW-62,9),9); y+=16 });
    y+=24; d.text(40,y,"Beteiligte",11,true,OD_H); y+=6; d.line(40,y,40+LW,y,OD_H,1.2); y+=4;
    if(!r.ppl.length){ d.text(44,y+13,"Keine Beteiligten eingetragen.",9,false,"#667085"); y+=20 } r.ppl.forEach(function(q){ d.text(44,y+13,d.fit(q.n,120,9,true),9,true); d.text(168,y+13,d.fit(q.r,80,8.5),8.5,false,"#445"); d.text(40+LW,y+13,d.fit(q.t,78,8.5),8.5,false,"#445","r"); y+=15 });
    y+=24; d.text(40,y,"Kollegen im Projekt",11,true,OD_H); y+=6; d.line(40,y,40+LW,y,OD_H,1.2); y+=4;
    if(!r.crew.length){ d.text(44,y+13,"Keine Kollegen zugeordnet.",9,false,"#667085"); y+=20 } r.crew.forEach(function(q){ d.text(44,y+13,d.fit(q.n,150,9,true),9,true); d.text(200,y+13,d.fit(q.f,100,8.5),8.5,false,"#445"); y+=15 });
    if(r.it){ y+=12; d.text(40,y,d.fit(r.it,LW,8.5),8.5,false,"#445") }
    /* rechte Spalte: Bilder */
    var rx=330, rw=225, ry=140;
    if(r.plan){ d.text(rx,ry,"Grundriss",11,true,OD_H); d.line(rx,ry+6,rx+rw,ry+6,OD_H,1.2); var sc=Math.min(rw/r.plan.w,250/r.plan.h), pw=r.plan.w*sc, ph=r.plan.h*sc; d.rect(rx,ry+12,rw,ph+8,"#FFFFFF","#D5DEE9"); d.img(r.plan.u,r.plan.w,r.plan.h,rx+(rw-pw)/2,ry+16,pw,ph); ry+=ph+34 }
    if(r.photo){ d.text(rx,ry,"Aktuelles Foto",11,true,OD_H); d.line(rx,ry+6,rx+rw,ry+6,OD_H,1.2); var s2=Math.min(rw/r.photo.w,240/r.photo.h), fw=r.photo.w*s2, fh=r.photo.h*s2; d.rect(rx,ry+12,rw,fh+8,"#FFFFFF","#D5DEE9"); d.img(r.photo.u,r.photo.w,r.photo.h,rx+(rw-fw)/2,ry+16,fw,fh); d.text(rx,ry+fh+30,d.fit(r.photo.cap,rw,8),8,false,"#667085") }
    if(!r.plan&&!r.photo) d.text(rx,ry,"Kein Grundriss oder Foto auf diesem Gerät.",9,false,"#667085");
  });
  return d.build("BauLog · Übersicht offener Projekte · Stand "+today+" · nur für den internen Gebrauch · ohne Zeitdaten");
}
/* ---------- Word ---------- */
function odX(s){ return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,"") }
function odDocx(data){
  var media=[], rels=[], IDN=1, today=odToday(), H="12395B";
  function run(t,o){ o=o||{}; return '<w:r><w:rPr>'+(o.b?'<w:b/>':'')+(o.c?'<w:color w:val="'+o.c+'"/>':'')+(o.s?'<w:sz w:val="'+o.s+'"/>':'')+'</w:rPr><w:t xml:space="preserve">'+odX(t)+'</w:t></w:r>' }
  function par(inner,o){ o=o||{}; return '<w:p><w:pPr>'+(o.keep?'<w:keepNext/>':'')+(o.pb?'<w:pageBreakBefore/>':'')+'<w:spacing w:before="'+(o.bef||0)+'" w:after="'+(o.aft==null?60:o.aft)+'"/>'+(o.jc?'<w:jc w:val="'+o.jc+'"/>':'')+'</w:pPr>'+inner+'</w:p>' }
  function cell(w,inner,fill,span){ return '<w:tc><w:tcPr><w:tcW w:w="'+w+'" w:type="pct"/>'+(span?'<w:gridSpan w:val="'+span+'"/>':'')+(fill?'<w:shd w:val="clear" w:color="auto" w:fill="'+fill+'"/>':'')+'</w:tcPr>'+inner+'</w:tc>' }
  function tbl(rows,noB){ return '<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/>'+(noB?'':'<w:tblBorders><w:top w:val="single" w:sz="4" w:color="D5DEE9"/><w:left w:val="single" w:sz="4" w:color="D5DEE9"/><w:bottom w:val="single" w:sz="4" w:color="D5DEE9"/><w:right w:val="single" w:sz="4" w:color="D5DEE9"/><w:insideH w:val="single" w:sz="4" w:color="D5DEE9"/><w:insideV w:val="single" w:sz="4" w:color="D5DEE9"/></w:tblBorders>')+'<w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="90" w:type="dxa"/><w:right w:w="90" w:type="dxa"/></w:tblCellMar></w:tblPr>'+rows.join("")+'</w:tbl>' }
  function tr(cells,hdr){ return '<w:tr>'+(hdr?'<w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>':'<w:trPr><w:cantSplit/></w:trPr>')+cells.join("")+'</w:tr>' }
  function cp(t,o){ return par(run(t,o),{aft:20,bef:20}) }
  function pic(im,maxCm){ var n=media.length+1, id="rIdI"+n; media.push({n:n,d:odUrlBytes(im.u)}); rels.push('<Relationship Id="'+id+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/img'+n+'.jpg"/>');
    var cx=Math.round(maxCm*360000), sc=Math.min(1,(maxCm*1.0)/ (maxCm)), cy=Math.round(cx*im.h/im.w), maxH=Math.round(8*360000); if(cy>maxH){ cx=Math.round(cx*maxH/cy); cy=maxH }
    var di=IDN++; return '<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="'+cx+'" cy="'+cy+'"/><wp:docPr id="'+di+'" name="Bild '+di+'"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="'+di+'" name="img'+n+'.jpg"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="'+id+'"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="'+cx+'" cy="'+cy+'"/></a:xfrm><a:prstGeom prst="rect"/></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>' }
  var tot={open:0,late:0}; data.forEach(function(r){ tot.open+=r.open; tot.late+=r.late });
  var b='', lg=odLogoU();
  if(lg) b+=par(pic({u:lg.u,w:lg.w,h:lg.h},5),{aft:200});
  b+=par(run("Übersicht offener Projekte",{b:1,c:H,s:60}),{aft:60}); b+=par(run("Stand "+today+"  ·  "+data.length+" offene Projekte",{c:"555555",s:26}),{aft:300});
  b+=tbl([tr([cell(1666,cp("Offene Projekte",{c:"667085",s:20})+cp(String(data.length),{b:1,c:H,s:56}),"F3F6FA"),cell(1666,cp("Offene Aufgaben",{c:"667085",s:20})+cp(String(tot.open),{b:1,c:H,s:56}),"F3F6FA"),cell(1668,cp("Überfällig",{c:"667085",s:20})+cp(String(tot.late),{b:1,c:tot.late?"B3261E":"1D7A3E",s:56}),"F3F6FA")])]);
  b+=par(run("Ampel",{b:1,c:H}),{bef:300,aft:40}); ["R","Y","G"].forEach(function(k){ b+=par(run("●  ",{c:OD_COL[k].slice(1),b:1})+run(OD_TXT[k]+": "+({R:"überfällige Aufgaben oder Planrückläufer",Y:"offene Aufgaben, nichts überfällig",G:"alles erledigt"})[k]),{aft:20}) });
  b+=par(run("Hinweis: Arbeitszeiten sind in dieser Übersicht nicht enthalten. IT-Daten erscheinen nur als Fortschrittszahl.",{c:"667085",s:18}),{bef:300});
  /* Tabelle */
  b+=par(run("Gesamtübersicht",{b:1,c:H,s:36}),{pb:1,aft:120});
  var rows=[tr([["Projekt",2400],["Ampel",1100],["Fortschritt",900],["Offen",600],["Überfällig",700],["Nächster Termin",1300]].map(function(c){ return cell(Math.round(c[1]*5000/7000),cp(c[0],{b:1,c:"FFFFFF",s:18}),H) }),1)];
  data.forEach(function(r,i){ var f=i%2?"F7F9FC":"";
    rows.push(tr([cell(1714,cp(r.pr,{b:1}),f),cell(786,par(run("● ",{c:OD_COL[r.amp].slice(1),b:1})+run(OD_TXT[r.amp].replace("Handlungsbedarf","Handeln"),{s:18}),{aft:20,bef:20}),f),cell(643,cp(r.prog==null?"-":r.prog+" %"),f),cell(429,cp(String(r.open)),f),cell(500,cp(String(r.late),{b:r.late>0,c:r.late?"B3261E":""}),f),cell(928,cp(r.next[0]?r.next[0].d+" "+r.next[0].n:"-",{s:18}),f)])) });
  b+=tbl(rows);
  /* Projekte */
  data.forEach(function(r){
    b+=par("",{pb:1,aft:0});
    b+=tbl([tr([cell(5000,par(run(r.pr,{b:1,c:"FFFFFF",s:40}),{aft:20,bef:40})+par(run("● "+OD_TXT[r.amp],{b:1,c:"FFFFFF",s:24})+run("   "+r.open+" offene Aufgaben · "+r.late+" überfällig"+(r.rl?" · "+r.rl+" Planrückläufer überfällig":"")+" · "+r.rooms+" Räume"+(r.prog!=null?" · Terminfortschritt "+r.prog+" %":""),{c:"DCE6F2",s:20}),{aft:40}),H)])],1);
    b+=par(run("Offene Aufgaben",{b:1,c:H,s:26}),{bef:200,aft:60,keep:1});
    if(!r.tasks.length) b+=par(run("Keine offenen Aufgaben.",{c:"1D7A3E"}));
    else b+=tbl([tr([["Aufgabe",3300],["Zuständig",1000],["Bis",700]].map(function(c){ return cell(Math.round(c[1]*5000/5000),cp(c[0],{b:1,c:"FFFFFF",s:18}),H) }),1)].concat(r.tasks.map(function(t,i){ return tr([cell(3300,cp(t.was,{s:19}),i%2?"F7F9FC":""),cell(1000,cp(t.wer||"-",{s:19}),i%2?"F7F9FC":""),cell(700,cp(t.bis?odDate(t.bis):"-",{s:19,b:t.late,c:t.late?"B3261E":""}),i%2?"F7F9FC":"")]) })));
    if(r.more) b+=par(run("+ "+r.more+" weitere offene Aufgaben",{c:"667085",s:18}));
    b+=par(run("Nächste Termine",{b:1,c:H,s:26}),{bef:160,aft:60,keep:1});
    b+=r.next.length?r.next.map(function(n){ return par(run(n.d+"  ",{b:1})+run(n.n),{aft:20}) }).join(""):par(run("Keine kommenden Termine.",{c:"667085"}));
    b+=par(run("Beteiligte",{b:1,c:H,s:26}),{bef:160,aft:60,keep:1});
    b+=r.ppl.length?tbl(r.ppl.map(function(q,i){ return tr([cell(1800,cp(q.n,{b:1,s:19}),i%2?"F7F9FC":""),cell(1700,cp(q.r,{s:19}),i%2?"F7F9FC":""),cell(1500,cp(q.t,{s:19}),i%2?"F7F9FC":"")]) })):par(run("Keine Beteiligten eingetragen.",{c:"667085"}));
    b+=par(run("Kollegen im Projekt",{b:1,c:H,s:26}),{bef:160,aft:60,keep:1});
    b+=r.crew.length?r.crew.map(function(q){ return par(run(q.n,{b:1})+(q.f?run("  ("+q.f+")",{c:"555555"}):""),{aft:20}) }).join(""):par(run("Keine Kollegen zugeordnet.",{c:"667085"}));
    if(r.it) b+=par(run(r.it,{c:"555555",s:19}),{bef:120});
    if(r.plan||r.photo){
      b+=par(run("Grundriss und Foto",{b:1,c:H,s:26}),{bef:200,aft:60,keep:1});
      b+=tbl([tr([cell(2500,par(r.plan?pic(r.plan,8):run("Kein Grundriss auf diesem Gerät.",{c:"667085"}),{aft:0})),cell(2500,par(r.photo?pic(r.photo,8):run("Kein Foto auf diesem Gerät.",{c:"667085"}),{aft:0})+(r.photo?cp(r.photo.cap,{c:"667085",s:16}):""))])],1);
    }
  });
  var NS='xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"';
  var doc='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document '+NS+'><w:body>'+b+'<w:sectPr><w:footerReference w:type="default" r:id="rId3"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="900" w:right="850" w:bottom="900" w:left="850" w:header="500" w:footer="500" w:gutter="0"/></w:sectPr></w:body></w:document>';
  var X='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  var files=[
    {name:"[Content_Types].xml",data:u8(X+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>')},
    {name:"_rels/.rels",data:u8(X+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>')},
    {name:"word/_rels/document.xml.rels",data:u8(X+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>'+rels.join("")+'</Relationships>')},
    {name:"word/styles.xml",data:u8(X+'<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/><w:sz w:val="21"/><w:lang w:val="de-DE"/></w:rPr></w:rPrDefault></w:docDefaults></w:styles>')},
    {name:"word/footer1.xml",data:new TextEncoder().encode(X+'<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="667085"/></w:rPr><w:t xml:space="preserve">BauLog · Übersicht offener Projekte · Stand '+odX(today)+' · nur für den internen Gebrauch · ohne Zeitdaten · Seite </w:t></w:r><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="667085"/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="667085"/></w:rPr><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="667085"/></w:rPr><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="667085"/></w:rPr><w:t>1</w:t></w:r><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="667085"/></w:rPr><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>')},
    {name:"word/document.xml",data:new TextEncoder().encode(doc)}
  ];
  media.forEach(function(m){ files.push({name:"word/media/img"+m.n+".jpg",data:m.d}) });
  return new Blob([makeZip(files)],{type:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"});
}
/* ---------- Bedienung ---------- */
function odTabHtml(){
  var all=ovProjects(), open=all.filter(function(p){return !odClosed(p)}), closed=all.length-open.length;
  if(od.sel==null) od.sel=open.slice();
  var h='<h3 style="margin:0 0 6px">Übersicht offener Projekte</h3><div class="help" style="margin:0 0 8px">Erzeugt ein Dokument mit Deckblatt, Gesamttabelle und einer Seite je Projekt (Ampel, Fortschritt, offene Aufgaben, Termine, Beteiligte, Kollegen, Grundriss, Foto). Es enthält keine Arbeitszeiten. IT erscheint nur als Fortschrittszahl, wenn der Bereich auf diesem Gerät geöffnet ist. Projekte, die du als „abgeschlossen“ markierst (Projekt → Chat), fehlen hier'+(closed?' ('+closed+' abgeschlossen)':'')+'.</div>';
  if(!open.length) return h+'<div class="empty">Keine offenen Projekte mit Daten auf diesem Gerät.</div>';
  h+='<div class="pjck" style="margin:6px 0">'+open.map(function(p){ var x=ovStat(p), a=(x.late||x.rl)?"R":(x.open>0?"Y":"G"); return '<label class="chk"><input type="checkbox" data-odp="'+esc(p)+'"'+(od.sel.indexOf(p)>=0?' checked':'')+'><span><b style="color:'+OD_COL[a]+'">●</b> '+esc(p)+' <span class="help" style="margin:0">('+x.open+' offen'+(x.late?', '+x.late+' überfällig':'')+')</span></span></label>' }).join("")+'</div>';
  h+='<label class="chk" style="margin:6px 0"><input type="checkbox" id="odTeams"'+(od.teams?' checked':'')+'><span>Zusätzlich im Team-Ordner ablegen</span></label>';
  h+='<div class="acts"><button type="button" class="primary" data-od="pdf"'+(od.busy?' disabled':'')+'>PDF erstellen</button><button type="button" data-od="docx"'+(od.busy?' disabled':'')+'>Word erstellen</button><button type="button" data-od="both"'+(od.busy?' disabled':'')+'>PDF und Word</button></div><div class="help" id="odMsg">'+esc(od.msg)+'</div>';
  return h;
}
OV_TABS.push(["od","Offene Projekte"]); OV_EXT["od"]=odTabHtml;
function odMsg(t){ od.msg=t; var e=$("odMsg"); if(e) e.textContent=t }
function odTeamPut(blob,name){
  var cfg=getCfg(), P=S.project;
  if(!od.teams||!cfg||!cfg.listUrl||!online()||!P) return Promise.resolve("");
  return toB64(blob).then(function(b64){ return sendFile(cfg,{project:projForFlow(P),location:"",filename:name,data:b64,area:TK_AREA}) }).then(function(r){ return r==="ok"?" Im Team-Ordner von „"+P+"“ abgelegt.":r==="dup"?" Im Team-Ordner gab es die Datei schon.":" Ablage im Team nicht möglich ("+r+")." },function(){ return " Ablage im Team nicht möglich." });
}
function odRun(kind){
  if(od.busy) return; var sel=od.sel||[]; if(!sel.length){ odMsg("Bitte mindestens ein Projekt wählen."); return }
  od.busy=true; odMsg("Erstelle ..."); var day=new Date().toISOString().slice(0,10), base="Uebersicht_offene_Projekte_"+day;
  odCollect(sel).then(function(data){
    data.sort(function(a,b){ return ({R:0,Y:1,G:2})[a.amp]-({R:0,Y:1,G:2})[b.amp]||a.pr.localeCompare(b.pr,"de") });
    var outs=[], note="";
    if(kind==="pdf"||kind==="both") outs.push([odPdf(data),base+".pdf","application/pdf"]);
    if(kind==="docx"||kind==="both") outs.push([odDocx(data),base+".docx","application/vnd.openxmlformats-officedocument.wordprocessingml.document"]);
    var chain=Promise.resolve(); outs.forEach(function(o){ chain=chain.then(function(){ return deliver(o[0],o[1],o[2]) }).then(function(){ return odTeamPut(o[0],o[1]) }).then(function(n){ note+=n }) });
    return chain.then(function(){ od.busy=false; odMsg(outs.length+" Datei(en) erstellt für "+data.length+" Projekt(e)."+note); try{ ovRender() }catch(e){} });
  }).catch(function(e){ od.busy=false; odMsg("Fehler: "+((e&&e.message)||e)) });
}
$("ovBody").addEventListener("click",function(e){ var b=e.target.closest("[data-od]"); if(!b||ov.tab!=="od") return; odRun(b.getAttribute("data-od")) });
$("ovBody").addEventListener("change",function(e){
  var t=e.target; if(ov.tab!=="od") return;
  if(t.id==="odTeams"){ od.teams=t.checked; return }
  var p=t.getAttribute&&t.getAttribute("data-odp"); if(p==null) return; od.sel=od.sel||[]; var i=od.sel.indexOf(p); if(t.checked&&i<0) od.sel.push(p); if(!t.checked&&i>=0) od.sel.splice(i,1);
});
/* Projekt abgeschlossen (Projekt → Chat) */
$("pjBody").addEventListener("change",function(e){
  if(e.target.id!=="pjClosed"||!S.project) return; var pr=S.project, p=pjGet(pr), lf=p.lf||{}; lf.closed=e.target.checked?"1":""; lf.m=Date.now(); p.lf=lf; pjPut(pr,p); toast(e.target.checked?"Projekt als abgeschlossen markiert.":"Projekt ist wieder offen.");
});
