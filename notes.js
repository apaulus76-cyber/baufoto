"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Handschrift-Notizen (klassisches Skript, gemeinsamer Scope mit den anderen Dateien) */
/* ---------- Notizen (Handschrift, mehrere Seiten) ---------- */
var NCOLS=["#111111","#1a4fd8","#d12b2b","#1e8a3c","#e08a00","#ffe100"];
var NCOLN=["Schwarz","Blau","Rot","Grün","Orange","Gelb"];
var NW=[2.4,3.8,6.5], PH=1.4142, EXPORT_W=2000;
var nt={sel:{strokes:[],imgs:[],pg:-1},op:null,n:null,pg:0,tool:"pen",col:0,zoom:1,undo:[],redo:[],cur:null,erase:null,pan:null,penSeen:!!store.get("bf_penseen",false),saveT:null};
function noteBlank(){return {paper:"blank",strokes:[]}}
function paintPaper(ctx,W,H,paper){
  ctx.fillStyle="#fff"; ctx.fillRect(0,0,W,H);
  if(paper==="blank") return;
  ctx.strokeStyle="#c9d4e2"; ctx.lineWidth=Math.max(1,W/900); ctx.beginPath();
  var st=paper==="lined"?W/26:W/34, y;
  for(y=(paper==="lined"?W*0.1:st);y<H;y+=st){ctx.moveTo(0,y);ctx.lineTo(W,y)}
  if(paper==="grid"){ var x; for(x=st;x<W;x+=st){ctx.moveTo(x,0);ctx.lineTo(x,H)} }
  ctx.stroke();
  if(paper==="lined"){ ctx.strokeStyle="#e8a9a9"; ctx.beginPath(); ctx.moveTo(W*0.09,0); ctx.lineTo(W*0.09,H); ctx.stroke(); }
}
/* Stift glätten: Zittern leicht herausrechnen, Druck beruhigen, Stücke als weiche Bögen verbinden (statt eckiger Einzelstriche) */
function smoothPts(P){
  var n=P.length; if(n<3) return P;
  var out=P.slice(), k, i;
  for(k=0;k<2;k++){ var src=out; out=src.slice(); for(i=1;i<n-1;i++) out[i]=[(src[i-1][0]+2*src[i][0]+src[i+1][0])/4,(src[i-1][1]+2*src[i][1]+src[i+1][1])/4,((src[i-1][2]||.5)+2*(src[i][2]||.5)+(src[i+1][2]||.5))/4] }
  return out;
}
/* Bogen um Punkt i: von der Mitte davor zur Mitte danach (an den Enden bis zum Endpunkt) */
function strokeSeg(ctx,W,s,i,P){
  P=P||s.pts; var a=P[i-1], b=P[i], c=P[i+1]||b;
  var x0=i>1?(a[0]+b[0])/2:a[0], y0=i>1?(a[1]+b[1])/2:a[1], x1=(b[0]+c[0])/2, y1=(b[1]+c[1])/2;
  ctx.strokeStyle=NCOLS[s.c]; ctx.lineCap="round"; ctx.lineJoin="round"; ctx.lineWidth=s.w*W/1000*(0.8+0.5*(b[2]||0.5));
  ctx.beginPath(); ctx.moveTo(x0*W,y0*W); ctx.quadraticCurveTo(b[0]*W,b[1]*W,x1*W,y1*W); ctx.stroke();
}
function drawStroke(ctx,W,s){
  if(!s.pts.length) return;
  if(s.t==="hl"){
    ctx.save(); ctx.globalAlpha=0.35; ctx.strokeStyle=NCOLS[s.c]; ctx.lineCap="round"; ctx.lineJoin="round"; ctx.lineWidth=s.w*W/1000*5;
    ctx.beginPath(); ctx.moveTo(s.pts[0][0]*W,s.pts[0][1]*W);
    if(s.pts.length===1) ctx.lineTo(s.pts[0][0]*W+0.01,s.pts[0][1]*W);
    for(var i=1;i<s.pts.length;i++) ctx.lineTo(s.pts[i][0]*W,s.pts[i][1]*W);
    ctx.stroke(); ctx.restore(); return;
  }
  if(s.pts.length===1){
    ctx.fillStyle=NCOLS[s.c]; ctx.beginPath(); ctx.arc(s.pts[0][0]*W,s.pts[0][1]*W,s.w*W/2000,0,Math.PI*2); ctx.fill(); return;
  }
  var P=s.snapped?s.pts:smoothPts(s.pts);
  for(var j=1;j<P.length;j++) strokeSeg(ctx,W,s,j,P);
}
var NIMG={};
function nImg(im){
  var c=NIMG[im.id]; if(c) return c.ready?c.img:null;
  c=NIMG[im.id]={img:null,ready:false,p:null};
  c.p=blobToImage(im.blob).then(function(img){c.img=img;c.ready=true;if(nt.n)redrawNote();return img});
  return null;
}
function nImgP(im){ nImg(im); var c=NIMG[im.id]; return c.ready?Promise.resolve(c.img):c.p }
/* Vorlagen: feste Felder, die auf die Seite gedruckt werden (in der Anzeige, im Upload und beim Kopieren) */
var NTPL={
  meeting:{name:"Besprechung",fields:[["Datum, Ort, Anlass",.08],["Teilnehmer",.12],["Themen und Beschlüsse",.48],["Aufgaben: Was – Wer – Bis",.36]]},
  stand:{name:"Bautenstand",table:{cols:[["Gewerk",.38],["Stand in %",.14],["Bemerkung",.48]],rows:19,rh:.062}},
  check:{name:"Checkliste",checks:22},
  walk:{name:"Begehung",fields:[["Ort / Raum",.08],["Feststellungen und Mängel",.50],["Fotos (Nr.)",.10],["Maßnahmen, Frist, Wer",.28]]}
};
function paintTpl(ctx,W,key){
  var t=NTPL[key]; if(!t) return;
  var m=W*.05, y=W*.045, fs=W*.03, i;
  ctx.save(); ctx.lineWidth=Math.max(1,W/700); ctx.strokeStyle="#8a95a3"; ctx.fillStyle="#6b7785"; ctx.textBaseline="top";
  ctx.font="600 "+fs+"px system-ui,sans-serif"; ctx.fillText(t.name,m,y); y+=fs*1.9;
  ctx.font=(W*.021)+"px system-ui,sans-serif";
  if(t.fields) t.fields.forEach(function(f){ var h=f[1]*W; ctx.strokeRect(m,y,W-2*m,h); ctx.fillText(f[0],m+W*.012,y+W*.008); y+=h+W*.018 });
  if(t.table){
    var tw=W-2*m, x=m, rh=t.table.rh*W, rows=t.table.rows+1;
    ctx.strokeRect(m,y,tw,rh*rows);
    for(i=1;i<rows;i++){ ctx.beginPath(); ctx.moveTo(m,y+i*rh); ctx.lineTo(m+tw,y+i*rh); ctx.stroke() }
    t.table.cols.forEach(function(c,k){
      ctx.fillText(c[0],x+W*.012,y+rh*.3);
      x+=c[1]*tw; if(k<t.table.cols.length-1){ ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x,y+rh*rows); ctx.stroke() }
    });
  }
  if(t.checks) for(i=0;i<t.checks;i++){ var yy=y+i*W*.058; ctx.strokeRect(m,yy+W*.012,W*.026,W*.026); ctx.beginPath(); ctx.moveTo(m+W*.045,yy+W*.04); ctx.lineTo(W-m,yy+W*.04); ctx.stroke() }
  ctx.restore();
}
function ntTplText(key,pr){
  var t={
    meeting:"Datum, Ort, Anlass:\nTeilnehmer:\nThemen und Beschlüsse:\nAufgaben (Was / Wer / Bis):\n",
    stand:"Bautenstand (Gewerk / Stand in % / Bemerkung):\n",
    check:"Checkliste (Punkt / erledigt ja oder nein):\n",
    walk:"Ort / Raum:\nFeststellungen und Mängel:\nFotos (Nr.):\nMaßnahmen, Frist, Wer:\n"
  }[key]||"";
  if(key==="meeting"){
    var o=tkOpenList(pr);
    if(o.length) t+="\nOffene Punkte vom letzten Termin:\n"+o.map(function(a){return "- "+a.was+" ("+(a.wer||"niemand")+(a.bis?", bis "+tkDate(a.bis):"")+", "+a.status+")"}).join("\n")+"\n";
  }
  return t;
}
function paintPage(ctx,W,page,extra){
  var H=Math.round(W*PH); paintPaper(ctx,W,H,page.paper);
  if(page.tpl) paintTpl(ctx,W,page.tpl);
  (page.imgs||[]).forEach(function(im){
    var img=nImg(im);
    if(img) ctx.drawImage(img,im.x*W,im.y*W,im.w*W,im.h*W);
    else { ctx.fillStyle="#e3e7e4"; ctx.fillRect(im.x*W,im.y*W,im.w*W,im.h*W) }
  });
  paintTexts(ctx,W,page);
  page.strokes.forEach(function(s){drawStroke(ctx,W,s)});
  if(extra) drawStroke(ctx,W,extra);
}
/* ---------- Getippte Textfelder (wie OneNote): frei auf der Seite, Maße als Anteil der Seitenbreite ---------- */
var NTX_SZ=[0.017,0.022,0.03], NT_HIDE=null, ntxMeas=document.createElement("canvas").getContext("2d");
function ntxLayout(t,W){
  var fs=t.sz*W, lh=fs*1.3, mw=Math.max(fs,t.w*W); ntxMeas.font=fs+"px system-ui,-apple-system,'Segoe UI',sans-serif";
  var lines=[]; String(t.t||"").split("\n").forEach(function(par){
    var words=par.split(" "), cur="";
    words.forEach(function(w){
      var tr=cur?cur+" "+w:w;
      if(ntxMeas.measureText(tr).width<=mw||!cur){ cur=tr } else { lines.push(cur); cur=w }
    });
    lines.push(cur);
  });
  return {lines:lines,fs:fs,lh:lh,h:lines.length*lh};
}
function paintTexts(ctx,W,page){
  (page.texts||[]).forEach(function(t){
    if(!t.t||t.id===NT_HIDE) return;
    var L=ntxLayout(t,W); ctx.save(); ctx.font=L.fs+"px system-ui,-apple-system,'Segoe UI',sans-serif"; ctx.fillStyle=t.c||"#111"; ctx.textBaseline="top";
    L.lines.forEach(function(l,i){ ctx.fillText(l,t.x*W,t.y*W+i*L.lh+(L.lh-L.fs)/2) }); ctx.restore();
  });
}
function ntxSorted(page){ return (page.texts||[]).filter(function(t){return t.t&&t.t.trim()}).slice().sort(function(a,b){return Math.abs(a.y-b.y)<0.012?a.x-b.x:a.y-b.y}) }
function ntAllTyped(n){
  var multi=n.pages.length>1, out=[];
  n.pages.forEach(function(pg,i){ var arr=ntxSorted(pg).map(function(t){return t.t.trim()}); if(arr.length) out.push((multi?"[Seite "+(i+1)+"]\n":"")+arr.join("\n")) });
  return out.join("\n\n");
}
function ntTypedCount(n){var c=0; n.pages.forEach(function(pg){c+=ntxSorted(pg).length}); return c}
function noteMeta(n){
  var ph=S.photos.filter(function(p){return p.id===n.photoId})[0];
  return {app:"BauLog "+VERSION,project:n.project,title:n.title,location:n.loc||"",
    photo:ph?jname(ph):(n.photoName||null), annotatedPhoto:(ph&&ph.annBlob)?(ph.base+"_bemasst"+rv(ph)+".jpg"):null,
    text:n.text||"",typedText:ntAllTyped(n),textFelder:n.pages.reduce(function(a,pg,i){(pg.texts||[]).forEach(function(t){ if(t.t) a.push({seite:i+1,x:t.x,y:t.y,breite:t.w,groesse:t.sz,farbe:t.c,text:t.t}) }); return a},[]),created:new Date(n.time).toISOString(), pages:n.pages.map(function(_,i){return noteFile(n,i)})};
}
function noteBlob(n,i){
  if(i>=n.pages.length) return Promise.resolve(new Blob([JSON.stringify(noteMeta(n),null,2)],{type:"application/json"}));
  var c=document.createElement("canvas"); c.width=EXPORT_W; c.height=Math.round(EXPORT_W*PH);
  return Promise.all((n.pages[i].imgs||[]).map(nImgP)).then(function(){
    paintPage(c.getContext("2d"),c.width,n.pages[i]);
    return canvasBlob(c,0.93);
  });
}
var ncv=$("ntCv"), nx=ncv.getContext("2d"), nstage=$("ntStage");
function ntPage(){return nt.n.pages[nt.pg]}
function sizeNote(){
  var avail=Math.min(nstage.clientWidth-12,980), cssW=Math.max(200,Math.round(avail*nt.zoom)), dpr=Math.min(window.devicePixelRatio||1,2);
  ncv.width=Math.round(cssW*dpr); ncv.height=Math.round(cssW*PH*dpr);
  ncv.style.width=cssW+"px"; ncv.style.height=Math.round(cssW*PH)+"px";
  $("ntZoomLbl").textContent=Math.round(nt.zoom*100)+" %";
  redrawNote();
}
function redrawNote(extra){ if(!nt.n) return; NT_HIDE=nt.txId||null; paintPage(nx,ncv.width,ntPage(),extra); NT_HIDE=null; ntOverlay() }
function ntSync(){
  var n=nt.n; if(!n) return;
  $("ntPg").textContent="Seite "+(nt.pg+1)+" von "+n.pages.length;
  $("ntPrev").disabled=nt.pg<=0; $("ntNext").disabled=nt.pg>=n.pages.length-1;
  $("ntDelPg").disabled=n.pages.length<2;
  $("ntPaper").value=ntPage().paper;
  if((nt.tool!=="sel"||nt.sel.pg!==nt.pg)&&(nt.sel.strokes.length||nt.sel.imgs.length)){nt.sel={strokes:[],imgs:[],pg:nt.pg}; redrawNote()}
  $("ntSelDel").disabled=!(nt.sel.strokes.length||nt.sel.imgs.length);
  $("ntUndo").disabled=!nt.undo.length; $("ntRedo").disabled=!nt.redo.length;
  [["ntPen","pen"],["ntHl","hl"],["ntEr","er"],["ntTx","tx"],["ntSel","sel"],["ntGap","gap"]].forEach(function(t){$(t[0]).setAttribute("aria-pressed",nt.tool===t[1]?"true":"false")});
  var cols=$("ntCols").querySelectorAll(".col"); for(var i=0;i<cols.length;i++) cols[i].setAttribute("aria-pressed",String(i===nt.col));
  var st=n.ready?(noteAllUp(n)?"im Team":"wartet auf Upload"):"Entwurf (wird erst mit „Fertig“ hochgeladen)";
  var ph=n.photoId?photoById(n.photoId):null;
  $("ntPhotoLbl").textContent=n.photoId?("Verknüpft mit Foto "+(ph?jname(ph):n.photoName)):"";
  $("ntUnlink").hidden=!n.photoId;
  $("ntInfo").textContent="Ordner im Team: "+safeName(S.project)+"/"+NOTE_AREA+"/ · Status: "+st;
}
function fillNtLoc(n){
  var ls=allLocs(); if(n.loc&&ls.indexOf(n.loc)<0) ls=ls.concat([n.loc]);
  $("ntLoc").innerHTML='<option value="">Allgemein (kein Ort)</option>'+ls.map(function(l){return '<option'+(l===n.loc?' selected':'')+'>'+esc(l)+'</option>'}).join("");
  $("ntLoc").value=n.loc||"";
}
$("ntLoc").addEventListener("change",function(e){ if(nt.n){ nt.n.loc=e.target.value; ntSaveSoon(); ntSync(); } });
$("ntUnlink").addEventListener("click",function(){ if(nt.n){ nt.n.photoId=""; nt.n.photoName=""; ntSaveSoon(); ntSync(); } });
function ntSaveSoon(){
  var n=nt.n; if(!n) return;
  n.ready=false; n.fail=null; n.edited=true;
  clearTimeout(nt.saveT); nt.saveT=setTimeout(function(){saveNote(n)},300);
}
function openNote(n){
  nt.pid=null; nt.panPid=null; nt.pan=null; nt.cur=null; nt.erase=null;
  nt.op=null; nt.sel={strokes:[],imgs:[],pg:-1};
  nt.txBox=null; nt.txId=null; $("ntTxEd").hidden=true;
  nt.n=n; nt.pg=0; nt.undo=[]; nt.redo=[]; nt.cur=null; nt.erase=null; nt.zoom=1;
  $("ntTitle").value=n.title||""; fillNtLoc(n); $("ntDel").textContent="Notiz löschen"; $("ntDel").removeAttribute("data-sure"); $("ntDelPg").textContent="Seite löschen"; $("ntDelPg").removeAttribute("data-sure");
  store.set("bf_openNote",n.id); ntRestoreBackup(n); $("ntTitle").value=n.title||""; $("ntText").value=n.text||""; $("ntCop").open=!!(n.text&&n.text.trim()!==(n.tplText||"").trim()); ntRecInit();
  $("noteEd").hidden=false; ntFocusApply(); sizeNote(); ntSync();
}
function noteEmpty(n){return !(n.text&&n.text.trim()&&n.text.trim()!==(n.tplText||"").trim())&&n.pages.every(function(p){return !p.strokes.length&&!ntxSorted(p).length&&!(p.imgs&&p.imgs.length)})}
function closeNote(){
  ntxClose();
  ntDictStop(); store.set("bf_openNote","");
  var n=nt.n; if(!n){$("noteEd").hidden=true;return}
  clearTimeout(nt.saveT); n.title=$("ntTitle").value.trim()||n.title;
  $("noteEd").hidden=true; nt.n=null;
  if(noteEmpty(n)&&!Object.keys(n.up).length&&!n.ready){   // leere neue Notiz: nicht aufheben
    n.deleted=true; S.notes=S.notes.filter(function(x){return x!==n}); removeNote(n.id).then(renderNoteList); return;
  }
  saveNote(n).then(function(){renderNoteList();renderStatus();refreshModalNotes()});
}
function finishNote(){
  var n=nt.n; if(!n) return; ntxClose();
  n.title=$("ntTitle").value.trim()||((n.pages[0]&&n.pages[0].tpl==="meeting"?"Besprechung ":"Notiz ")+new Date(n.time).toLocaleDateString("de-DE"));
  if(noteEmpty(n)){toast("Die Notiz ist leer. Schreibe etwas oder lösche sie.");return}
  var itvTxt=""; try{ itvTxt=ntTextForCopy() }catch(e){}
  var uploaded=Object.keys(n.up).length>0;
  if(!n.folder||!uploaded) n.folder=safeName(stamp(new Date(n.time)).slice(0,10)+" "+n.title,80);
  if(uploaded&&n.edited){ n.rev=(n.rev||1)+1; n.up={}; }
  n.ready=true; n.edited=false; n.fail=null;
  clearTimeout(nt.saveT); ntDictStop(); store.set("bf_openNote",""); $("noteEd").hidden=true; nt.n=null;
  saveNote(n).then(function(){renderNoteList();renderStatus();refreshModalNotes();pump();setTimeout(function(){ if(typeof itvRun==="function"&&itvTxt) itvRun(itvTxt) },400);toast(online()&&getCfg()?"Notiz wird hochgeladen.":"Notiz gespeichert. Sie wird hochgeladen, sobald eine Verbindung besteht.")});
}
function renderNoteList(){
  if(!$("notes")||$("notes").hidden) return;
  $("notesTitle").textContent="Notizen · "+S.project;
  var mine=S.notes.filter(function(n){return n.project===S.project&&!n.deleted}).sort(function(a,b){return b.time-a.time});
  if(!mine.length){$("noteList").innerHTML='<div class="empty">Noch keine Notizen in diesem Projekt. Wähle oben „Besprechung mitschreiben“ oder „Kurze Notiz“ und schreibe mit Stift, Maus oder Tastatur.</div>';return}
  $("noteList").innerHTML=mine.map(function(n){
    var done=n.ready&&noteAllUp(n);
    var b=n.fail?'<span class="badge f">Fehler</span>':S.current===n.id?'<span class="badge p">lädt…</span>':done?'<span class="badge u">im Team</span>':n.ready?'<span class="badge w">wartet</span>':'<span class="badge w">Entwurf</span>';
    return '<button type="button" class="nitem" data-id="'+n.id+'"><span><div class="t">'+esc(n.title||"Ohne Titel")+'</div><div class="s">'+new Date(n.time).toLocaleString("de-DE")+' · '+n.pages.length+' Seite'+(n.pages.length>1?'n':'')+(n.loc?' · '+esc(n.loc):'')+(n.photoId?' · mit Foto':'')+(n.fail?' · '+esc(n.fail.msg):'')+'</div></span>'+b+'</button>';
  }).join("");
}
function newNote(loc,photoId,tpl){
  var d=new Date();
  var n={id:"n"+Date.now().toString(36)+Math.random().toString(36).slice(2,6),project:S.project,time:d.getTime(),title:"Notiz "+d.toLocaleDateString("de-DE"),folder:"",pages:[noteBlank()],rev:1,ready:false,edited:false,up:{},fail:null,loc:loc||"",photoId:photoId||"",photoName:""};
  if(tpl&&NTPL[tpl]){ n.pages[0].tpl=tpl; n.title=NTPL[tpl].name+" "+d.toLocaleDateString("de-DE"); n.text=ntTplText(tpl,S.project); n.tplText=n.text; }
  if(photoId){var ph=photoById(photoId); if(ph){ n.photoName=jname(ph); n.title="Notiz zu "+ph.loc+" "+d.toLocaleDateString("de-DE"); }}
  S.notes.push(n); saveNote(n); openNote(n);
}
function ntPoint(e,pressure){
  var r=ncv.getBoundingClientRect(); return [Math.min(1,Math.max(0,(e.clientX-r.left)/r.width)),Math.min(PH,Math.max(0,(e.clientY-r.top)/r.width)),pressure];
}
function ntPressure(e){return (e.pointerType==="pen"&&e.pressure>0)?e.pressure:0.5}
function eraseAt(e){
  var p=ntPoint(e,0.5), pg=ntPage(), r=0.018, hit=[];
  for(var i=pg.strokes.length-1;i>=0;i--){
    var s=pg.strokes[i], hitIt=false;
    for(var k=0;k<s.pts.length&&!hitIt;k++){
      var q=s.pts[k]; if(Math.hypot(q[0]-p[0],q[1]-p[1])<r) hitIt=true;
      else if(k>0){ var o=s.pts[k-1], dx=q[0]-o[0], dy=q[1]-o[1], l2=dx*dx+dy*dy||1e-9, t=Math.max(0,Math.min(1,((p[0]-o[0])*dx+(p[1]-o[1])*dy)/l2)); if(Math.hypot(o[0]+t*dx-p[0],o[1]+t*dy-p[1])<r) hitIt=true; }
    }
    if(hitIt) hit.push(i);
  }
  if(hit.length){
    hit.forEach(function(i){ nt.erase.items.push({i:i,s:pg.strokes[i]}); pg.strokes.splice(i,1); });
    redrawNote();
  }
}
/* Stifterkennung: genau ein Zeichen-Zeiger zur Zeit. Weitere Zeiger (Handballen, zweiter Finger) stoeren einen laufenden Strich nicht. */
nt.pid=null; nt.panPid=null; nt.lastPen=0;
function ntPenBusy(){return nt.pid!=null&&nt.penDown||Date.now()-nt.lastPen<700}
/* Merken, dass an diesem Gerät ein Stift benutzt wird (bleibt nach Neustart erhalten): ab dann zeichnet der Finger nicht mehr, sondern schiebt die Seite */
function ntPenFlag(e){ if(e.pointerType==="pen"&&!nt.penSeen){ nt.penSeen=true; store.set("bf_penseen",true) } }
window.addEventListener("pointerdown",ntPenFlag,true); window.addEventListener("pointermove",ntPenFlag,true);
nt.tp={}; nt.pz=null;
function ntPinchApply(){
  var pz=nt.pz; if(!pz) return;
  var ids=Object.keys(nt.tp); if(ids.length<2) return;
  var p=nt.tp[ids[0]], q=nt.tp[ids[1]], d=Math.hypot(p.x-q.x,p.y-q.y)||1, cx=(p.x+q.x)/2, cy=(p.y+q.y)/2;
  var z=Math.max(.5,Math.min(4,pz.z0*d/pz.d0));
  if(Math.abs(z-nt.zoom)<0.005&&Math.abs(cx-pz.lx)<2&&Math.abs(cy-pz.ly)<2) return;
  var r=ncv.getBoundingClientRect(), fx=(pz.lx-r.left)/(r.width||1), fy=(pz.ly-r.top)/(r.height||1);
  nt.zoom=z; sizeNote();
  var r2=ncv.getBoundingClientRect();
  nstage.scrollLeft+=(r2.left+fx*r2.width)-cx; nstage.scrollTop+=(r2.top+fy*r2.height)-cy;   // Punkt unter den Fingern bleibt stehen, Mitte wandert = Verschieben
  pz.lx=cx; pz.ly=cy;
}
ncv.addEventListener("pointerdown",function(e){
  if(!nt.n) return;
  e.preventDefault();
  if(e.pointerType==="touch"){
    nt.tp[e.pointerId]={x:e.clientX,y:e.clientY};
    var tids=Object.keys(nt.tp);
    if(tids.length===2){                                  // zwei Finger: Zoomen statt Zeichnen
      if(nt.cur||nt.erase||nt.op){ nt.cur=null; nt.erase=null; if(nt.op){ try{ntOpEnd()}catch(x){} } redrawNote() }
      nt.pid=null; nt.pan=null; nt.panPid=null; nt.txDown=null; clearTimeout(nt.snapT);
      var p0=nt.tp[tids[0]], q0=nt.tp[tids[1]];
      nt.pz={d0:Math.hypot(p0.x-q0.x,p0.y-q0.y)||1,z0:nt.zoom,lx:(p0.x+q0.x)/2,ly:(p0.y+q0.y)/2};
      try{ncv.setPointerCapture(e.pointerId)}catch(x){}
      return;
    }
    if(tids.length>2||nt.pz) return;
  }
  if(e.pointerType==="pen"){ nt.penSeen=true; nt.lastPen=Date.now();
    if(nt.pid!=null&&nt.pid!==e.pointerId&&nt.cur){ ntEnd({pointerId:nt.pid}) }   // neuer Stift-Kontakt beendet einen haengenden Strich
  }
  else if(nt.pid!=null) return;                                        // laufender Strich: andere Zeiger ignorieren
  var finger=e.pointerType==="touch";
  var draws=!finger||!nt.penSeen||$("ntFinger").checked;
  if(finger&&nt.penSeen&&!$("ntFinger").checked&&ntPenBusy()) return;  // Handballen waehrend/kurz nach dem Schreiben: ignorieren
  if(nt.tool==="tx"){ nt.txDown={id:e.pointerId,x:e.clientX,y:e.clientY}; return }   // Textwerkzeug: Tipp wird beim Loslassen ausgewertet (click gibt es auf dem iPad nach touchstart-preventDefault nicht)
  try{ncv.setPointerCapture(e.pointerId)}catch(x){}
  if(!draws){ if(nt.panPid==null){nt.panPid=e.pointerId; nt.pan={x:e.clientX,y:e.clientY}} return }
  nt.pid=e.pointerId; nt.penDown=e.pointerType==="pen";
  if(nt.tool==="sel"||nt.tool==="gap"){ ntOpDown(e); return }
  var tool=nt.tool; if(e.pointerType==="pen"&&(e.buttons&32||e.button===5)) tool="er";   // Radierer am Stift (falls vorhanden)
  nt.tmpTool=tool;
  if(tool==="er"){ nt.erase={pg:nt.pg,items:[]}; eraseAt(e); return }
  nt.cur={t:tool==="hl"?"hl":"pen",c:nt.col,w:NW[+$("ntW").value],pts:[ntPoint(e,ntPressure(e))]};
  if(nt.cur.t==="pen"&&nt.cur.pts.length===1) drawStroke(nx,ncv.width,nt.cur); else redrawNote(nt.cur);
});
ncv.addEventListener("pointermove",function(e){
  if(e.pointerType==="touch"&&nt.tp[e.pointerId]){ nt.tp[e.pointerId].x=e.clientX; nt.tp[e.pointerId].y=e.clientY;
    if(nt.pz){ if(!nt.pzRaf){ nt.pzRaf=requestAnimationFrame(function(){ nt.pzRaf=0; ntPinchApply() }) } return } }
  if(e.pointerType==="pen") nt.lastPen=Date.now();
  if(nt.pan&&e.pointerId===nt.panPid){ nstage.scrollTop-=e.clientY-nt.pan.y; nstage.scrollLeft-=e.clientX-nt.pan.x; nt.pan.x=e.clientX; nt.pan.y=e.clientY; return }
  if(e.pointerId!==nt.pid) return;
  if(nt.op){ ntOpMove(e); return }
  if(nt.erase){ eraseAt(e); return }
  var s=nt.cur; if(!s||s.snapped) return;
  clearTimeout(nt.snapT); if($("ntShape").checked) nt.snapT=setTimeout(ntSnap,600);
  var evs=(e.getCoalescedEvents&&e.getCoalescedEvents().length)?e.getCoalescedEvents():[e];
  evs.forEach(function(ev){ s.pts.push(ntPoint(ev,ntPressure(ev))); if(s.t==="pen"&&s.pts.length>2) strokeSeg(nx,ncv.width,s,s.pts.length-2); });
  if(s.t==="hl") redrawNote(s);
});
function ntEnd(e){
  clearTimeout(nt.snapT);
  var id=e&&e.pointerId;
  if(id!=null&&nt.tp[id]){ delete nt.tp[id]; if(nt.pz){ if(Object.keys(nt.tp).length<2){ nt.pz=null; nt.pzEnd=Date.now() } return } }
  if(nt.pan&&id===nt.panPid){nt.pan=null;nt.panPid=null;return}
  if(id!==nt.pid) return;                       // fremder Zeiger (Handballen) beendet nichts
  nt.pid=null; nt.penDown=false; if(e&&e.pointerType==="pen") nt.lastPen=Date.now();
  if(nt.op){ ntOpEnd(); return }
  if(nt.erase){
    var er=nt.erase; nt.erase=null;
    if(er.items.length){ nt.undo.push({pg:er.pg,type:"del",items:er.items}); nt.redo=[]; ntSaveSoon(); ntSync(); }
    return;
  }
  var s=nt.cur; if(!s) return; nt.cur=null;
  ntPage().strokes.push(s); nt.undo.push({pg:nt.pg,type:"add",s:s}); nt.redo=[];
  redrawNote(); ntSaveSoon(); ntSync();
}
ncv.addEventListener("pointerup",ntEnd); ncv.addEventListener("pointercancel",ntEnd);
ncv.addEventListener("lostpointercapture",function(e){ if(e.pointerId===nt.pid&&nt.cur) ntEnd(e) });
ncv.addEventListener("touchstart",function(e){e.preventDefault()},{passive:false});   // iPad: kein Scrollen/Zoomen mitten im Strich
function ntUndo(){
  var a=nt.undo.pop(); if(!a) return;
  nt.pg=a.pg; var st=nt.n.pages[a.pg].strokes;
  if(a.type==="tx"){ nt.n.pages[a.pg].texts=JSON.parse(a.before) }
  else if(a.type==="xf"){ ntXf(a.items,a.op,-1) }
  else if(a.type==="rm"){ var pgU=nt.n.pages[a.pg]; pgU.imgs=pgU.imgs||[]; a.imgs.forEach(function(it){pgU.imgs.splice(it.i,0,it.im)}); a.strokes.forEach(function(it){st.splice(it.i,0,it.s)}) }
  else if(a.type==="addimg"){ var ii=(nt.n.pages[a.pg].imgs||[]).indexOf(a.im); if(ii>=0) nt.n.pages[a.pg].imgs.splice(ii,1) }
  else if(a.type==="add"){ var i=st.indexOf(a.s); if(i>=0) st.splice(i,1); }
  else { for(var k=a.items.length-1;k>=0;k--) st.splice(a.items[k].i,0,a.items[k].s); }
  nt.redo.push(a); sizeNote(); ntSaveSoon(); ntSync();
}
function ntRedo(){
  var a=nt.redo.pop(); if(!a) return;
  nt.pg=a.pg; var st=nt.n.pages[a.pg].strokes;
  if(a.type==="tx") nt.n.pages[a.pg].texts=JSON.parse(a.after);
  else if(a.type==="xf") ntXf(a.items,a.op,1);
  else if(a.type==="rm"){ a.strokes.forEach(function(it){var k=st.indexOf(it.s); if(k>=0) st.splice(k,1)}); a.imgs.forEach(function(it){var k=nt.n.pages[a.pg].imgs.indexOf(it.im); if(k>=0) nt.n.pages[a.pg].imgs.splice(k,1)}) }
  else if(a.type==="addimg"){ var pgR=nt.n.pages[a.pg]; pgR.imgs=pgR.imgs||[]; pgR.imgs.push(a.im) }
  else if(a.type==="add") st.push(a.s);
  else a.items.forEach(function(it){var i=st.indexOf(it.s); if(i>=0) st.splice(i,1)});
  nt.undo.push(a); sizeNote(); ntSaveSoon(); ntSync();
}
$("ntUndo").addEventListener("click",ntUndo); $("ntRedo").addEventListener("click",ntRedo);
$("ntPen").addEventListener("click",function(){ntxClose();nt.tool="pen";ntSync()});
$("ntHl").addEventListener("click",function(){ntxClose();nt.tool="hl";ntSync()});
$("ntEr").addEventListener("click",function(){ntxClose();nt.tool="er";ntSync()});
$("ntCols").innerHTML=NCOLS.map(function(c,i){return '<button type="button" class="col" data-c="'+i+'" style="background:'+c+'" aria-label="'+NCOLN[i]+'" aria-pressed="false"></button>'}).join("");
$("ntCols").addEventListener("click",function(e){var b=e.target.closest(".col");if(!b)return;nt.col=+b.getAttribute("data-c");if(nt.tool==="er")nt.tool="pen";ntSync()});
$("ntPrev").addEventListener("click",function(){ntxClose();if(nt.pg>0){nt.pg--;sizeNote();ntSync()}});
$("ntNext").addEventListener("click",function(){ntxClose();if(nt.pg<nt.n.pages.length-1){nt.pg++;sizeNote();ntSync()}});
$("ntAdd").addEventListener("click",function(){
  var pp=ntPage().paper; nt.n.pages.push({paper:pp,strokes:[]}); nt.pg=nt.n.pages.length-1; ntSaveSoon(); sizeNote(); ntSync(); nstage.scrollTop=0;
});
$("ntDelPg").addEventListener("click",function(){
  var b=$("ntDelPg"), n=nt.n; if(n.pages.length<2) return;
  if(b.getAttribute("data-sure")!=="1"){b.setAttribute("data-sure","1");b.textContent="Wirklich löschen?";setTimeout(function(){b.removeAttribute("data-sure");b.textContent="Seite löschen"},4000);return}
  b.removeAttribute("data-sure"); b.textContent="Seite löschen";
  n.pages.splice(nt.pg,1); nt.pg=Math.min(nt.pg,n.pages.length-1); nt.undo=[]; nt.redo=[]; ntSaveSoon(); sizeNote(); ntSync();
});
$("ntPaper").addEventListener("change",function(e){ntPage().paper=e.target.value;ntSaveSoon();redrawNote()});
$("ntTitle").addEventListener("input",function(){ if(nt.n){ nt.n.title=$("ntTitle").value; ntSaveSoon(); } });
function ntZoom(d){var z=[.5,.75,1,1.5,2,3,4],i=-1,k; for(k=0;k<z.length;k++){ if(z[k]<=nt.zoom+.001) i=k }
  if(d>0) i=Math.min(z.length-1,(Math.abs(z[i]-nt.zoom)<.001?i:i)+1); else i=(Math.abs(z[i]-nt.zoom)<.001?i-1:i);
  if(i<0||i>=z.length) return; nt.zoom=z[i]; sizeNote()}
$("ntZoomIn").addEventListener("click",function(){ntZoom(1)}); $("ntZoomOut").addEventListener("click",function(){ntZoom(-1)});
$("ntBack").addEventListener("click",closeNote);
$("ntDone").addEventListener("click",finishNote);
$("ntDel").addEventListener("click",function(){
  var b=$("ntDel"), n=nt.n; if(!n) return;
  if(typeof ptSnap==="function") ptSnap("note",n);
  n.deleted=true; clearTimeout(nt.saveT); S.notes=S.notes.filter(function(x){return x!==n}); nt.n=null; $("noteEd").hidden=true;
  removeNote(n.id).then(function(){renderNoteList();renderStatus();refreshModalNotes(); if(typeof ptUndo==="function") ptUndo("Notiz gelöscht"+(Object.keys(n.up).length?" (Dateien im Teams-Ordner bleiben)":""),function(){ ptRestore("note:"+n.id) }); else toast("Notiz gelöscht.")});
});
window.addEventListener("resize",function(){if(nt.n&&!$("noteEd").hidden) sizeNote()});
$("notesBtn").addEventListener("click",function(){$("notes").hidden=false;renderNoteList()});
$("notesClose").addEventListener("click",function(){$("notes").hidden=true});
$("noteNew").addEventListener("click",function(){$("tplModal").hidden=false});
$("tplModal").addEventListener("click",function(e){
  var b=e.target.closest("button"); if(!b){ if(e.target===$("tplModal")) $("tplModal").hidden=true; return }
  $("tplModal").hidden=true; var t=b.getAttribute("data-t"); if(t==="cancel") return;
  newNote("","",t||"");
});
$("noteList").addEventListener("click",function(e){
  var b=e.target.closest(".nitem"); if(!b) return;
  var id=b.getAttribute("data-id"), n=S.notes.filter(function(x){return x.id===id})[0]; if(n) openNote(n);
});




/* ---------- Fotos in der Notiz, Auswahl verschieben, Platz einfügen ---------- */
function ntXf(items,op,dir){
  if(op.t==="mv"){
    var dx=op.dx*dir, dy=op.dy*dir;
    items.strokes.forEach(function(s){s.pts.forEach(function(p){p[0]+=dx;p[1]+=dy})});
    items.imgs.forEach(function(im){im.x+=dx;im.y+=dy});
    (items.texts||[]).forEach(function(t){t.x+=dx;t.y+=dy});
  } else {
    var k=dir>0?op.k:1/op.k;
    items.strokes.forEach(function(s){s.pts.forEach(function(p){p[0]=op.ox+(p[0]-op.ox)*k;p[1]=op.oy+(p[1]-op.oy)*k})});
    items.imgs.forEach(function(im){im.x=op.ox+(im.x-op.ox)*k;im.y=op.oy+(im.y-op.oy)*k;im.w*=k;im.h*=k});
  }
  redrawNote(); ntSaveSoon(); ntSync();
}
function ntBox(items){
  var x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
  items.strokes.forEach(function(s){s.pts.forEach(function(p){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1])})});
  items.imgs.forEach(function(im){x0=Math.min(x0,im.x);x1=Math.max(x1,im.x+im.w);y0=Math.min(y0,im.y);y1=Math.max(y1,im.y+im.h)});
  return x0>x1?null:{x0:x0,y0:y0,x1:x1,y1:y1};
}
function ntImgAt(p){var im=ntPage().imgs||[]; for(var i=im.length-1;i>=0;i--){var m=im[i]; if(p[0]>=m.x&&p[0]<=m.x+m.w&&p[1]>=m.y&&p[1]<=m.y+m.h) return m} return null}
function ntAnnot(im){
  return ntPage().strokes.filter(function(s){
    var n=0; s.pts.forEach(function(p){ if(p[0]>=im.x&&p[0]<=im.x+im.w&&p[1]>=im.y&&p[1]<=im.y+im.h) n++ });
    return n>=0.6*s.pts.length;
  });
}
function ntClampMove(items,dx,dy){
  var b=ntBox(items); if(!b) return [0,0];
  var lo=-b.x0, hi=1-b.x1; dx=(hi<lo)?0:Math.max(lo,Math.min(hi,dx));
  lo=-b.y0; hi=PH-b.y1; dy=(hi<lo)?0:Math.max(lo,Math.min(hi,dy));
  return [dx,dy];
}
function ntOpDown(e){
  var p=ntPoint(e), pg=ntPage(), sel=nt.sel;
  if(nt.tool==="gap"){
    var items={strokes:[],imgs:[],texts:[]};
    (pg.texts||[]).forEach(function(t){ if(t.y>p[1]) items.texts.push(t) });
    pg.strokes.forEach(function(s){var c=0; s.pts.forEach(function(q){c+=q[1]}); if(c/s.pts.length>p[1]) items.strokes.push(s)});
    (pg.imgs||[]).forEach(function(im){ if(im.y+im.h/2>p[1]) items.imgs.push(im) });
    nt.op={t:"gap",y:p[1],items:items,applied:0}; redrawNote(); return;
  }
  if(sel.pg!==nt.pg) nt.sel=sel={strokes:[],imgs:[],pg:nt.pg};
  if(sel.imgs.length===1&&sel.strokes.length>=0){
    var m=sel.imgs[0];
    if(Math.hypot(p[0]-(m.x+m.w),p[1]-(m.y+m.h))<0.04){ nt.op={t:"rs",im:m,items:{strokes:sel.strokes,imgs:[m]},k:1,w0:m.w,ox:m.x,oy:m.y}; return }
  }
  var b=ntBox(sel);
  if(b&&p[0]>=b.x0-0.01&&p[0]<=b.x1+0.01&&p[1]>=b.y0-0.01&&p[1]<=b.y1+0.01){ nt.op={t:"mv",last:p,tot:[0,0],items:sel}; return }
  var im=ntImgAt(p);
  if(im){ nt.sel={strokes:ntAnnot(im),imgs:[im],pg:nt.pg}; nt.op={t:"mv",last:p,tot:[0,0],items:nt.sel}; ntSync(); redrawNote(); return }
  nt.sel={strokes:[],imgs:[],pg:nt.pg}; nt.op={t:"marq",a:p,b:p}; ntSync(); redrawNote();
}
function ntOpMove(e){
  var op=nt.op, p=ntPoint(e);
  if(op.t==="marq"){ op.b=p; redrawNote(); return }
  if(op.t==="mv"){
    var d=ntClampMove(op.items,p[0]-op.last[0],p[1]-op.last[1]);
    if(d[0]||d[1]){ ntXfRaw(op.items,{t:"mv",dx:d[0],dy:d[1]}); op.tot[0]+=d[0]; op.tot[1]+=d[1] }
    op.last=[op.last[0]+d[0],op.last[1]+d[1]]; if(d[0]===0&&d[1]===0){} redrawNote(); return;
  }
  if(op.t==="rs"){
    var k=Math.max(0.2,Math.min(4,(p[0]-op.ox)/op.w0)), im=op.im;
    var kmax=Math.min((1-op.ox)/op.w0,(PH-op.oy)/(op.w0*(im.h/im.w))); k=Math.min(k,kmax);
    var f=k/op.k; if(Math.abs(f-1)>1e-6){ ntXfRaw(op.items,{t:"sc",ox:op.ox,oy:op.oy,k:f}); op.k=k } redrawNote(); return;
  }
  if(op.t==="gap"){
    var b=ntBox(op.items), dy=p[1]-op.y;
    if(b){ var hi=PH-0.005-b.y1+op.applied, lo=-(b.y0-op.applied-op.y); dy=Math.max(lo,Math.min(hi,dy)); }
    var delta=dy-op.applied; if(Math.abs(delta)>1e-7){ ntXfRaw(op.items,{t:"mv",dx:0,dy:delta}); op.applied=dy }
    op.cy=p[1]; redrawNote();
  }
}
function ntXfRaw(items,op){
  if(op.t==="mv"){ items.strokes.forEach(function(s){s.pts.forEach(function(q){q[0]+=op.dx;q[1]+=op.dy})}); items.imgs.forEach(function(im){im.x+=op.dx;im.y+=op.dy}); (items.texts||[]).forEach(function(t){t.x+=op.dx;t.y+=op.dy}) }
  else { items.strokes.forEach(function(s){s.pts.forEach(function(q){q[0]=op.ox+(q[0]-op.ox)*op.k;q[1]=op.oy+(q[1]-op.oy)*op.k})}); items.imgs.forEach(function(im){im.x=op.ox+(im.x-op.ox)*op.k;im.y=op.oy+(im.y-op.oy)*op.k;im.w*=op.k;im.h*=op.k}) }
}
function ntOpEnd(){
  var op=nt.op; nt.op=null; if(!op) return;
  if(op.t==="marq"){
    var x0=Math.min(op.a[0],op.b[0]),x1=Math.max(op.a[0],op.b[0]),y0=Math.min(op.a[1],op.b[1]),y1=Math.max(op.a[1],op.b[1]), pg=ntPage(), sel={strokes:[],imgs:[],pg:nt.pg};
    if(x1-x0<0.012&&y1-y0<0.012){
      var best=null,bd=0.02; pg.strokes.forEach(function(s){ s.pts.forEach(function(q,k){ var d=Math.hypot(q[0]-op.a[0],q[1]-op.a[1]); if(d<bd){bd=d;best=s} }) });
      if(best) sel.strokes.push(best);
    } else {
      pg.strokes.forEach(function(s){ var b=ntBox({strokes:[s],imgs:[]}), cx=(b.x0+b.x1)/2, cy=(b.y0+b.y1)/2; if(cx>=x0&&cx<=x1&&cy>=y0&&cy<=y1) sel.strokes.push(s) });
      (pg.imgs||[]).forEach(function(im){ var cx=im.x+im.w/2, cy=im.y+im.h/2; if(cx>=x0&&cx<=x1&&cy>=y0&&cy<=y1){ sel.imgs.push(im); ntAnnot(im).forEach(function(s){ if(sel.strokes.indexOf(s)<0) sel.strokes.push(s) }) } });
    }
    nt.sel=sel; ntSync(); redrawNote(); return;
  }
  var entry=null;
  if(op.t==="mv"&&(op.tot[0]||op.tot[1])) entry={type:"xf",pg:nt.pg,items:{strokes:op.items.strokes.slice(),imgs:op.items.imgs.slice()},op:{t:"mv",dx:op.tot[0],dy:op.tot[1]}};
  if(op.t==="rs"&&Math.abs(op.k-1)>1e-6) entry={type:"xf",pg:nt.pg,items:{strokes:op.items.strokes.slice(),imgs:op.items.imgs.slice()},op:{t:"sc",ox:op.ox,oy:op.oy,k:op.k}};
  if(op.t==="gap"&&Math.abs(op.applied)>1e-7) entry={type:"xf",pg:nt.pg,items:{strokes:op.items.strokes.slice(),imgs:op.items.imgs.slice(),texts:(op.items.texts||[]).slice()},op:{t:"mv",dx:0,dy:op.applied}};
  if(entry){ nt.undo.push(entry); nt.redo=[]; ntSaveSoon() }
  ntSync(); redrawNote();
}
function ntOverlay(){
  if(!nt.n) return;
  var W=ncv.width, lw=Math.max(1.5,W/500);
  nx.save(); nx.setLineDash([lw*4,lw*3]); nx.lineWidth=lw; nx.strokeStyle="#0b6b5c";
  if(nt.tool==="sel"&&nt.sel.pg===nt.pg){
    var b=ntBox(nt.sel); if(b){ nx.strokeRect(b.x0*W-4,b.y0*W-4,(b.x1-b.x0)*W+8,(b.y1-b.y0)*W+8);
      if(nt.sel.imgs.length===1){ var m=nt.sel.imgs[0]; nx.setLineDash([]); nx.fillStyle="#0b6b5c"; nx.fillRect((m.x+m.w)*W-9,(m.y+m.h)*W-9,18,18) } }
  }
  if(nt.tool==="tx"){ nx.strokeStyle="rgba(11,107,92,.45)"; (ntPage().texts||[]).forEach(function(t){ if(!t.t||t.id===nt.txId) return; var L=ntxLayout(t,W); nx.strokeRect(t.x*W-3,t.y*W-1,t.w*W+6,L.h+2) }) }
  if(nt.op&&nt.op.t==="marq"){ var o=nt.op; nx.strokeRect(Math.min(o.a[0],o.b[0])*W,Math.min(o.a[1],o.b[1])*W,Math.abs(o.a[0]-o.b[0])*W,Math.abs(o.a[1]-o.b[1])*W) }
  if(nt.op&&nt.op.t==="gap"){ nx.setLineDash([]); nx.strokeStyle="#d12b2b"; nx.beginPath(); nx.moveTo(0,nt.op.y*W); nx.lineTo(W,nt.op.y*W); nx.stroke() }
  nx.restore();
}
$("ntSel").addEventListener("click",function(){ntxClose();nt.tool="sel";ntSync()});
$("ntTx").addEventListener("click",function(){nt.tool="tx";ntSync();redrawNote();ntInfoMsg("Text: Tippe auf die Seite und schreibe mit der Tastatur (oder mit dem Stift, Scribble). Auf ein vorhandenes Textfeld tippen, um es zu ändern. Mit ✥ verschiebst du es.")});
function ntxPos(){
  var ed=$("ntTxEd"), t=nt.txBox; if(!t||ed.hidden) return;
  var cssW=ncv.clientWidth, ta=$("ntTxTa");
  ed.style.left=(ncv.offsetLeft+t.x*cssW-2)+"px"; ed.style.top=(ncv.offsetTop+t.y*cssW-2)+"px"; ed.style.width=(t.w*cssW+4)+"px";
  ta.style.fontSize=Math.max(16,t.sz*cssW)+"px";   // unter 16 px zoomt iOS beim Fokussieren ta.style.lineHeight="1.3"; ta.style.color=t.c||"#111";
  ta.style.height="auto"; ta.style.height=Math.max(ta.scrollHeight,t.sz*cssW*1.5)+"px";
}
function ntxOpen(t,isNew,before){
  ntxClose(true); nt.txBox=t; nt.txId=t.id; nt.txNew=isNew; nt.txBefore=before;
  $("ntTxEd").hidden=false; $("ntTxTa").value=t.t||""; $("ntTxSz").value=String(NTX_SZ.indexOf(t.sz)<0?1:NTX_SZ.indexOf(t.sz));
  redrawNote(); ntxPos(); try{$("ntTxTa").focus()}catch(e){}   // synchron: nur so oeffnet iPadOS die Tastatur
}
function ntxClose(silent){
  var t=nt.txBox; if(!t||!nt.n) { $("ntTxEd").hidden=true; return }
  var pg=ntPage(), val=$("ntTxTa").value.replace(/\s+$/,"");
  t.t=val; $("ntTxEd").hidden=true; nt.txBox=null; nt.txId=null;
  if(!val){ pg.texts=(pg.texts||[]).filter(function(x){return x!==t}) }
  var after=JSON.stringify(pg.texts||[]);
  if(after!==nt.txBefore){ nt.undo.push({type:"tx",pg:nt.pg,before:nt.txBefore,after:after}); nt.redo=[]; ntSaveSoon(); ntBackup() }
  redrawNote(); ntSync();
}
function ntxHit(p){
  var tx=(ntPage().texts||[]), W=1000;
  for(var i=tx.length-1;i>=0;i--){ var t=tx[i]; if(!t.t) continue; var L=ntxLayout(t,W)/*Hoehe in Breiten-Einheiten*/; var h=L.h/W; if(p[0]>=t.x-0.01&&p[0]<=t.x+t.w+0.01&&p[1]>=t.y-0.01&&p[1]<=t.y+h+0.01) return t }
  return null;
}
ncv.addEventListener("pointerup",function(e){
  var d=nt.txDown; nt.txDown=null;
  if(!nt.n||nt.tool!=="tx"||!d||d.id!==e.pointerId) return;
  if(Math.hypot(e.clientX-d.x,e.clientY-d.y)>14) return;     // gezogen = kein Tipp
  ntxTap(e);
});
ncv.addEventListener("pointercancel",function(){nt.txDown=null});
function ntxTap(e){
  var p=ntPoint(e), pg=ntPage();
  if(nt.txBox){ ntxClose(); }   // erster Tipp neben das Feld schliesst nur das offene Feld
  pg.texts=pg.texts||[];
  var hit=ntxHit(p);
  var before=JSON.stringify(pg.texts);
  if(hit){ ntxOpen(hit,false,before); return }
  var x=Math.min(p[0],0.76), t={id:"t"+Date.now().toString(36)+Math.floor(Math.random()*1e4),x:x,y:Math.min(p[1],PH-0.05),w:Math.min(0.6,0.97-x),t:"",sz:NTX_SZ[nt.txSz==null?1:nt.txSz],c:NCOLS[nt.col]};
  pg.texts.push(t); ntxOpen(t,true,before);
}
$("ntTxTa").addEventListener("input",function(){ if(!nt.txBox) return; nt.txBox.t=$("ntTxTa").value; ntxPos(); ntBackupTx() });
function ntBackupTx(){ ntSaveSoon() }
$("ntTxTa").addEventListener("keydown",function(e){ if(e.key==="Escape"){ e.stopPropagation(); e.preventDefault(); ntxClose() } });
$("ntTxTa").addEventListener("blur",function(){ setTimeout(function(){ var a=document.activeElement; if(nt.txBox&&!(a&&$("ntTxEd").contains(a))) ntxClose() },120) });
$("ntTxSz").addEventListener("change",function(){ if(!nt.txBox) return; nt.txSz=+$("ntTxSz").value; nt.txBox.sz=NTX_SZ[nt.txSz]; ntxPos(); $("ntTxTa").focus() });
$("ntTxOk").addEventListener("click",function(){ ntxClose() });
$("ntTxDel").addEventListener("click",function(){ if(nt.txBox){ $("ntTxTa").value=""; ntxClose() } });
$("ntTxMove").addEventListener("pointerdown",function(e){
  if(!nt.txBox) return; e.preventDefault(); var t=nt.txBox, h=$("ntTxMove"), last=[e.clientX,e.clientY];
  try{h.setPointerCapture(e.pointerId)}catch(x){}
  function mv(ev){ var cssW=ncv.clientWidth; t.x=Math.min(1-t.w,Math.max(0,t.x+(ev.clientX-last[0])/cssW)); t.y=Math.min(PH-0.03,Math.max(0,t.y+(ev.clientY-last[1])/cssW)); last=[ev.clientX,ev.clientY]; ntxPos() }
  function up(){ h.removeEventListener("pointermove",mv); h.removeEventListener("pointerup",up); h.removeEventListener("pointercancel",up); ntSaveSoon() }
  h.addEventListener("pointermove",mv); h.addEventListener("pointerup",up); h.addEventListener("pointercancel",up);
});
$("ntGap").addEventListener("click",function(){ntxClose();nt.tool="gap";ntSync();ntInfoMsg("Platz: Auf die Stelle drücken, ab der alles nach unten rutschen soll, und nach unten ziehen.")});
$("ntSelDel").addEventListener("click",function(){
  var sel=nt.sel; if(!sel.strokes.length&&!sel.imgs.length) return;
  var pg=ntPage(); pg.imgs=pg.imgs||[];
  var e={type:"rm",pg:nt.pg,strokes:[],imgs:[]};
  pg.strokes.forEach(function(s,i){ if(sel.strokes.indexOf(s)>=0) e.strokes.push({i:i,s:s}) });
  pg.imgs.forEach(function(im,i){ if(sel.imgs.indexOf(im)>=0) e.imgs.push({i:i,im:im}) });
  e.strokes.slice().reverse().forEach(function(it){pg.strokes.splice(it.i,1)}); e.imgs.slice().reverse().forEach(function(it){pg.imgs.splice(it.i,1)});
  nt.undo.push(e); nt.redo=[]; nt.sel={strokes:[],imgs:[],pg:nt.pg}; ntSaveSoon(); ntSync(); redrawNote();
});
function ntInsertImg(blob){
  return blobToImage(blob).then(function(img){
    var c=scaledCanvas(img,1600); return canvasBlob(c,0.85).then(function(jb){
      var pg=ntPage(); pg.imgs=pg.imgs||[];
      var w=0.62, h=w*c.height/c.width; if(h>PH*0.6){ h=PH*0.6; w=h*c.width/c.height }
      var b=ntBox({strokes:pg.strokes,imgs:pg.imgs}), y=b?Math.min(b.y1+0.03,PH-h-0.02):0.05; y=Math.max(0.02,y);
      var im={id:"i"+Date.now().toString(36)+Math.random().toString(36).slice(2,5),blob:jb,x:(1-w)/2,y:y,w:w,h:h};
      pg.imgs.push(im); nt.undo.push({type:"addimg",pg:nt.pg,im:im}); nt.redo=[];
      nt.tool="sel"; nt.sel={strokes:[],imgs:[im],pg:nt.pg}; ntSaveSoon(); ntSync(); redrawNote();
    });
  });
}
$("ntImgBtn").addEventListener("click",function(){
  var ps=S.photos.filter(function(p){return p.project===S.project&&!p.deleted}).sort(function(a,b){return seq(b)-seq(a)});
  $("ntImgGrid").innerHTML=ps.length?ps.map(function(p){return '<button type="button" class="rt" data-id="'+p.id+'"><img alt="" src="'+(p.thumbAnn||p.thumb)+'"><span class="nb">'+esc(p.loc)+'</span></button>'}).join(""):'<div class="help">Keine Fotos in diesem Projekt auf dem Gerät.</div>';
  $("ntImgFile").value=""; $("ntImgModal").hidden=false;
});
$("ntImgClose").addEventListener("click",function(){$("ntImgModal").hidden=true});
$("ntImgFile").addEventListener("change",function(){ var f=$("ntImgFile").files[0]; if(!f) return; $("ntImgModal").hidden=true; ntInsertImg(f).catch(function(){ntInfoMsg("Das Bild konnte nicht gelesen werden.")}) });
$("ntImgGrid").addEventListener("click",function(e){
  var b=e.target.closest(".rt"); if(!b) return; var p=photoById(b.getAttribute("data-id")); if(!p) return;
  $("ntImgModal").hidden=true; ntInsertImg(p.annBlob||p.blob);
});

/* ---------- Formerkennung: Strich am Ende kurz halten, dann wird er zu Linie, Kreis, Ellipse, Dreieck, Rechteck, Quadrat, Vieleck oder Stern ---------- */
function shDist(a,b){return Math.hypot(a[0]-b[0],a[1]-b[1])}
function shDP(P,eps){
  if(P.length<3) return P.slice();
  var a=P[0], b=P[P.length-1], dx=b[0]-a[0], dy=b[1]-a[1], l=Math.hypot(dx,dy)||1e-9, mx=0, mi=-1;
  for(var i=1;i<P.length-1;i++){ var d=Math.abs(dy*(P[i][0]-a[0])-dx*(P[i][1]-a[1]))/l; if(d>mx){mx=d;mi=i} }
  if(mx<=eps) return [a,b];
  var L=shDP(P.slice(0,mi+1),eps), R=shDP(P.slice(mi),eps); return L.slice(0,-1).concat(R);
}
function shPrune(V){
  var ch=true; while(ch&&V.length>3){ ch=false;
    for(var i=0;i<V.length;i++){ var a=V[(i+V.length-1)%V.length], b=V[i], c=V[(i+1)%V.length];
      var t1=Math.atan2(b[1]-a[1],b[0]-a[0]), t2=Math.atan2(c[1]-b[1],c[0]-b[0]), d=Math.abs(t2-t1); d=Math.min(d,2*Math.PI-d);
      if(d<22*Math.PI/180){ V=V.slice(0,i).concat(V.slice(i+1)); ch=true; break }
    } }
  return V;
}
function shCross(a,b,c,d){
  function o(p,q,r){return (q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0])}
  var o1=o(a,b,c),o2=o(a,b,d),o3=o(c,d,a),o4=o(c,d,b); return o1*o2<0&&o3*o4<0;
}
function shDense(poly,closed){
  var out=[], pts=closed?poly.concat([poly[0]]):poly;
  for(var i=1;i<pts.length;i++){
    var a=pts[i-1], b=pts[i], n=Math.max(1,Math.ceil(shDist(a,b)/0.006));
    for(var k=0;k<n;k++) out.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n,0.5]);
  }
  var l=pts[pts.length-1]; out.push([l[0],l[1],0.5]); return out;
}
function shStar(V,pentagram){
  var cx=0,cy=0; V.forEach(function(v){cx+=v[0];cy+=v[1]}); cx/=V.length; cy/=V.length;
  var ang=V.map(function(v){return Math.atan2(v[1]-cy,v[0]-cx)}).sort(function(a,b){return a-b});
  var sx=0,sy=0; ang.forEach(function(a,k){var t=a-2*Math.PI*k/5; sx+=Math.cos(t); sy+=Math.sin(t)});
  var rot=Math.atan2(sy,sx), R=V.reduce(function(s,v){return s+Math.hypot(v[0]-cx,v[1]-cy)},0)/V.length, o=[];
  for(var k=0;k<5;k++) o.push([cx+R*Math.cos(rot+2*Math.PI*k/5),cy+R*Math.sin(rot+2*Math.PI*k/5)]);
  if(pentagram) return shDense([o[0],o[2],o[4],o[1],o[3]],true);
  var poly=[]; for(var j=0;j<5;j++){ poly.push(o[j]); var t=rot+2*Math.PI*(j+.5)/5; poly.push([cx+R*0.42*Math.cos(t),cy+R*0.42*Math.sin(t)]) }
  return shDense(poly,true);
}
function shapeFit(pts){
  var P=pts.map(function(p){return [p[0],p[1]]}); if(P.length<8) return null;
  var x0=1e9,y0=1e9,x1=-1e9,y1=-1e9,L=0;
  P.forEach(function(p,i){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1]); if(i) L+=shDist(P[i-1],p)});
  var w=x1-x0, h=y1-y0, diag=Math.hypot(w,h); if(L<0.12||diag<0.1) return null;   /* Buchstaben bleiben Buchstaben: erst ab ca. 2 cm eine Form */
  var a=P[0], b=P[P.length-1], chord=shDist(a,b);
  if(chord>0.85*L){   // fast gerade
    var dx=b[0]-a[0], dy=b[1]-a[1], l=chord||1e-9, mx=0;
    P.forEach(function(p){mx=Math.max(mx,Math.abs(dy*(p[0]-a[0])-dx*(p[1]-a[1]))/l)});
    if(mx<0.06*chord) return {name:"Linie",pts:shDense([a,b],false)};
    return null;
  }
  if(chord>0.3*L) return null;   // offener Bogen: keine Form
  var cx=(x0+x1)/2, cy=(y0+y1)/2, ra=w/2, rb=h/2;
  if(ra>0.008&&rb>0.008){
    var dev=0; P.forEach(function(p){dev+=Math.abs(Math.sqrt(Math.pow((p[0]-cx)/ra,2)+Math.pow((p[1]-cy)/rb,2))-1)}); dev/=P.length;
    if(dev<0.09){
      var circ=Math.min(w,h)/Math.max(w,h)>0.86, A=circ?(ra+rb)/2:ra, B=circ?(ra+rb)/2:rb, e=[];
      for(var k=0;k<72;k++){var t=2*Math.PI*k/72; e.push([cx+A*Math.cos(t),cy+B*Math.sin(t)])}
      return {name:circ?"Kreis":"Ellipse",pts:shDense(e,true)};
    }
  }
  var Q=P.slice(); Q.push(P[0]);
  var fi=0,fd=0; Q.forEach(function(q,i){var d=shDist(q,Q[0]); if(d>fd){fd=d;fi=i}});
  var V=shDP(Q.slice(0,fi+1),0.045*diag).concat(shDP(Q.slice(fi),0.045*diag).slice(1)); V.pop();
  V=shPrune(V);
  var n=V.length;
  if(n===5){ var cr=0; for(var i=0;i<5;i++) for(var j=i+2;j<5;j++){ if(i===0&&j===4) continue; if(shCross(V[i],V[(i+1)%5],V[j],V[(j+1)%5])) cr++ } if(cr>=4) return {name:"Stern",pts:shStar(V,true)} }
  if(n===10){
    var gx=0,gy=0; V.forEach(function(v){gx+=v[0];gy+=v[1]}); gx/=10; gy/=10;
    var r=V.map(function(v){return Math.hypot(v[0]-gx,v[1]-gy)}), ev=0,od=0; r.forEach(function(q,i){ if(i%2) od+=q; else ev+=q });
    var hi=Math.max(ev,od)/5, lo=Math.min(ev,od)/5;
    if(hi/lo>1.3){ var outer=V.filter(function(_,i){return (ev>od)===(i%2===0)}); return {name:"Stern",pts:shStar(outer,false)} }
  }
  if(n===3) return {name:"Dreieck",pts:shDense(V,true)};
  if(n===4){
    var ok=true; for(var q=0;q<4;q++){ var e1=[V[(q+1)%4][0]-V[q][0],V[(q+1)%4][1]-V[q][1]], an=Math.abs(Math.atan2(e1[1],e1[0])*180/Math.PI)%90; if(an>18&&an<72) ok=false }
    if(ok){
      var sq=Math.min(w,h)/Math.max(w,h)>0.88, W2=sq?(w+h)/2:w, H2=sq?(w+h)/2:h, rc=[[cx-W2/2,cy-H2/2],[cx+W2/2,cy-H2/2],[cx+W2/2,cy+H2/2],[cx-W2/2,cy+H2/2]];
      return {name:sq?"Quadrat":"Rechteck",pts:shDense(rc,true)};
    }
    return {name:"Viereck",pts:shDense(V,true)};
  }
  if(n>=5&&n<=8){
    var ls=V.map(function(v,i){return shDist(v,V[(i+1)%n])}), m=ls.reduce(function(s,q){return s+q},0)/n, sd=Math.sqrt(ls.reduce(function(s,q){return s+(q-m)*(q-m)},0)/n);
    if(sd/m<0.35) return {name:n+"-Eck",pts:shDense(V,true)};
  }
  return null;
}
nt.snapT=null;
function ntSnap(){
  var s=nt.cur; if(!s||s.snapped) return;
  var r=shapeFit(s.pts); if(!r) return;
  s.pts=r.pts; s.snapped=true; redrawNote(s); ntInfoMsg("Form erkannt: "+r.name+". Loslassen übernimmt sie, Rückgängig stellt nichts Altes her, zeichne sonst neu.");
}
try{ $("ntShape").checked=store.get("bf_shape","1")!=="0" }catch(e){}
$("ntShape").addEventListener("change",function(){store.set("bf_shape",$("ntShape").checked?"1":"0")});

/* ---------- Fuer Copilot kopieren ---------- */
function ntPngBlob(i){
  return noteBlob(nt.n,i==null?nt.pg:i).then(blobToImage).then(function(img){
    var c=document.createElement("canvas"); c.width=img.naturalWidth; c.height=img.naturalHeight;
    var x=c.getContext("2d"); x.fillStyle="#fff"; x.fillRect(0,0,c.width,c.height); x.drawImage(img,0,0);
    return new Promise(function(res){c.toBlob(res,"image/png")});
  });
}
function ntInfoMsg(t){$("ntInfo").textContent=t}
$("ntCopy").addEventListener("click",function(){
  if(!nt.n) return;
  var p=ntPngBlob();
  if(navigator.clipboard&&window.ClipboardItem){
    navigator.clipboard.write([new ClipboardItem({"image/png":p})]).then(function(){ntInfoMsg("Seite "+(nt.pg+1)+" als Bild kopiert. In Copilot einfügen (lange tippen, Einfügen).")},
      function(){ p.then(function(b){return deliver(b,"Notiz-Seite-"+(nt.pg+1)+".png","image/png")}).then(function(){ntInfoMsg("Kopieren nicht erlaubt. Das Bild wurde zum Teilen oder Speichern angeboten.")}) });
  } else p.then(function(b){return deliver(b,"Notiz-Seite-"+(nt.pg+1)+".png","image/png")}).then(function(){ntInfoMsg("Dein Browser kann keine Bilder kopieren. Das Bild wurde zum Teilen oder Speichern angeboten.")});
});
$("ntCopyPrompt").addEventListener("click",function(){
  var t=PROT_PROMPT.replace("<hier die OneNote-Notizen einfügen>","(Handschriftliche Notiz als Bild angehängt. Lies die Schrift sorgfältig. Unleserliches nicht raten, sondern das Feld leer lassen.)");
  function ok(){ntInfoMsg("Copilot-Anweisung kopiert. Erst die Anweisung einfügen und senden, dann das Notizbild anhängen, oder beides in eine Nachricht.")}
  if(navigator.clipboard&&navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok,function(){ntInfoMsg("Kopieren nicht erlaubt.")}); else ntInfoMsg("Kopieren nicht möglich.");
});

/* ---------- Text zur Notiz, Erkennung, ganze Notiz kopieren ---------- */
$("ntText").addEventListener("input",function(){ if(!nt.n) return; nt.n.text=$("ntText").value; ntBackup(); ntSaveSoon(); });
var ntSR=null;
function ntSRClass(){return dictClass()}
function ntDictStop(){ if(ntSR){ try{ntSR.abort()}catch(e){ try{ntSR.stop()}catch(e2){} } ntSR=null } $("ntDict").textContent="Diktieren"; $("ntDict").classList.remove("on") }
$("ntDict").addEventListener("click",function(){
  if(ntSR){ ntDictStop(); ntInfoMsg("Diktat beendet."); return }
  var SR=ntSRClass(); if(!SR) return;
  var r=new SR(); r.lang="de-DE"; r.continuous=true; r.interimResults=false; ntSR=r;
  r.onresult=function(ev){
    var add=""; for(var i=ev.resultIndex;i<ev.results.length;i++){ if(ev.results[i].isFinal) add+=ev.results[i][0].transcript+" " }
    if(!add||!nt.n) return; var ta=$("ntText"), v=ta.value;
    ta.value=v+(v&&!/\s$/.test(v)?" ":"")+add.trim(); nt.n.text=ta.value; ntSaveSoon();
  };
  r.onerror=function(e){ ntDictStop(); ntInfoMsg("Diktat nicht möglich ("+(e&&e.error||"Fehler")+"). Erlaube den Mikrofonzugriff oder nutze das Mikrofon der Tastatur.") };
  r.onend=function(){ if(ntSR===r){ ntDictStop() } };
  try{ r.start(); $("ntDict").textContent="Diktat stoppen"; $("ntDict").classList.add("on"); ntInfoMsg("Sprich jetzt. Der Text erscheint im Feld. Die Erkennung läuft über den Dienst deines Browsers (bei Safari über Apple), nicht über Teams."); }catch(e){ ntDictStop(); ntInfoMsg("Diktat konnte nicht starten.") }
});
function ntRecInit(){
  ntDictStop(); $("ntDict").hidden=!ntSRClass();
  var ok=typeof navigator.createHandwritingRecognizer==="function"&&typeof HandwritingStroke!=="undefined";
  $("ntRec").hidden=!ok;
  $("ntRecHelp").textContent=ok?"„Handschrift erkennen“ nutzt die Erkennung deines Browsers (Versuchsfunktion, Ergebnis bitte prüfen).":"Automatische Erkennung gibt es im Browser nur auf manchen Geräten (Chrome auf Android und ChromeOS). Auf dem iPad schreibst du mit dem Pencil direkt ins Textfeld (Scribble) oder sprichst über das Mikrofon der Tastatur. Oder kopiere die Notiz als Bild: Copilot kann Handschrift lesen.";
}
$("ntRec").addEventListener("click",function(){
  if(!nt.n) return; var n=nt.n; ntInfoMsg("Erkenne Handschrift …");
  var out=[];
  navigator.createHandwritingRecognizer({languages:["de"]}).then(function(rec){
    var chain=Promise.resolve();
    n.pages.forEach(function(pg){
      chain=chain.then(function(){
        var strokes=pg.strokes.filter(function(s){return s.t!=="hl"&&s.pts.length>1}); if(!strokes.length) return;
        var d=rec.startDrawing({recognitionType:"text",inputType:"pen",alternatives:1});
        strokes.forEach(function(s){var hs=new HandwritingStroke(); s.pts.forEach(function(p,k){hs.addPoint({x:p[0]*1000,y:p[1]*1000,t:k*8})}); d.addStroke(hs)});
        return d.getPrediction().then(function(pr){ if(pr&&pr[0]&&pr[0].text) out.push(pr[0].text); d.clear&&d.clear(); });
      });
    });
    return chain.then(function(){ try{rec.finish()}catch(e){} });
  }).then(function(){
    if(!out.length){ntInfoMsg("Es wurde kein Text erkannt.");return}
    var t=out.join("\n"); $("ntText").value=($("ntText").value?$("ntText").value+"\n":"")+t; n.text=$("ntText").value; ntSaveSoon();
    ntInfoMsg("Text erkannt und eingefügt. Bitte prüfen.");
  },function(e){ntInfoMsg("Erkennung nicht möglich: "+(e&&e.message||e))});
});
function ntStitchPng(){
  var n=nt.n, cnt=n.pages.length, W=1240, maxH=12000;
  if(W*PH*cnt>maxH) W=Math.floor(maxH/(PH*cnt));
  var h1=Math.round(W*PH), c=document.createElement("canvas"); c.width=W; c.height=h1*cnt+(cnt-1)*8;
  var x=c.getContext("2d"); x.fillStyle="#8a948f"; x.fillRect(0,0,c.width,c.height);
  var chain=Promise.resolve();
  n.pages.forEach(function(_,i){ chain=chain.then(function(){return noteBlob(n,i)}).then(blobToImage).then(function(img){ x.drawImage(img,0,i*(h1+8),W,h1) }); });
  return chain.then(function(){return new Promise(function(res){c.toBlob(res,"image/png")})});
}
$("ntCopyAll").addEventListener("click",function(){
  if(!nt.n) return;
  var p=ntStitchPng(), name="Notiz-"+safeName(nt.n.title||"Notiz")+".png", cnt=nt.n.pages.length;
  function fb(msg){ p.then(function(b){return deliver(b,name,"image/png")}).then(function(){ntInfoMsg(msg)}) }
  if(navigator.clipboard&&window.ClipboardItem){
    navigator.clipboard.write([new ClipboardItem({"image/png":p})]).then(function(){ntInfoMsg("Ganze Notiz ("+cnt+" Seite"+(cnt>1?"n":"")+") als ein Bild kopiert. In Copilot einfügen.")},function(){fb("Kopieren nicht erlaubt. Das Bild wurde zum Teilen oder Speichern angeboten.")});
  } else fb("Dein Browser kann keine Bilder kopieren. Das Bild wurde zum Teilen oder Speichern angeboten.");
});
function ntTextForCopy(){
  var typed=ntAllTyped(nt.n), free=($("ntText").value||"").trim();
  if(free&&free===(nt.n.tplText||"").trim()&&typed) free="";   // reine Vorlage nicht doppelt
  return [typed,free].filter(Boolean).join("\n\n");
}
$("ntToProt").addEventListener("click",function(){
  if(!nt.n) return; ntxClose(); var tx=ntTextForCopy();
  if(!tx){ntInfoMsg("Noch kein Text vorhanden. Schreibe mit dem Textwerkzeug oder im Textfeld.");return}
  var c=pfImportText(tx); ntFlush(); closeNote(); $("notes").hidden=true; openProt();
  protMsg("Aus der Notiz übernommen: "+c.punkte+" Punkt"+(c.punkte===1?"":"e")+", "+c.aufgaben+" Aufgabe"+(c.aufgaben===1?"":"n")+", "+c.teilnehmer+" Teilnehmer. Bitte Formular prüfen und ergänzen. Handschrift bleibt außen vor.","ok");
});
$("ntCopyTyped").addEventListener("click",function(){
  if(!nt.n) return; ntxClose(); var tx=ntTextForCopy();
  if(!tx){ntInfoMsg("Noch kein getippter Text vorhanden. Wähle „Text“ in der Werkzeugleiste und tippe auf die Seite.");return}
  if(navigator.clipboard&&navigator.clipboard.writeText) navigator.clipboard.writeText(tx).then(function(){ntInfoMsg("Nur Text kopiert ("+tx.length+" Zeichen). In Copilot einfügen und mit deinem Copilot-JSON zusammenführen lassen.")},function(){ntInfoMsg("Kopieren nicht erlaubt.")}); else ntInfoMsg("Kopieren nicht möglich.");
});
$("ntCopyTxt").addEventListener("click",function(){
  if(!nt.n) return; ntxClose(); var tx=ntTextForCopy();
  if(!tx){ntInfoMsg("Noch kein Text vorhanden. Schreibe im Textfeld (Scribble), nutze „Handschrift erkennen“ oder kopiere die Notiz als Bild.");return}
  var qz=(typeof qzPrompt==="function"&&!qzOff()), t=qz?qzPrompt(tx):PROT_PROMPT.replace("<hier die OneNote-Notizen einfügen>",tx);
  if(navigator.clipboard&&navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function(){ntInfoMsg(qz?"Anweisung und nummerierter Text kopiert. In Copilot einfügen und senden, die Antwort danach im Protokoll einfügen: Die App zeigt zu jedem Punkt die Quelle.":"Anweisung und Text kopiert. In Copilot einfügen und senden.")},function(){ntInfoMsg("Kopieren nicht erlaubt.")}); else ntInfoMsg("Kopieren nicht möglich.");
});

/* ---------- Nichts verlieren beim Wechseln ---------- */
function ntFlush(){
  var n=nt.n; if(!n) return; ntxClose();
  n.title=$("ntTitle").value.trim()||n.title; n.text=$("ntText").value; clearTimeout(nt.saveT);
  if(!noteEmpty(n)||n.ready||Object.keys(n.up).length) saveNote(n);
}
$("ntTitle").addEventListener("input",function(){ if(nt.n){ nt.n.title=$("ntTitle").value; ntBackup(); ntSaveSoon() } });
document.addEventListener("visibilitychange",function(){ if(document.hidden) ntFlush() });
window.addEventListener("pagehide",ntFlush);

function ntBackup(){ if(nt.n) store.set("bf_noteBackup",{id:nt.n.id,title:$("ntTitle").value,text:$("ntText").value}) }   // sofort und synchron: ueberlebt auch ein Beenden der App
function ntRestoreBackup(n){
  var b=store.get("bf_noteBackup",null); if(!b||b.id!==n.id) return;
  if((b.text||"")!==(n.text||"")||(b.title||"")!==(n.title||"")){ n.text=b.text||""; n.title=b.title||n.title; n.edited=true; n.ready=false; saveNote(n) }
}


/* ---------- Fokusmodus: Seite groß, Leisten weg ---------- */
function ntFocusApply(){
  var on=!!store.get("bf_ntfocus",false), ed=$("noteEd");
  ed.classList.toggle("focus",on); if(!on) ed.classList.remove("notools");
  $("ntFocus").setAttribute("aria-pressed",String(on)); $("ntFocusBar").hidden=!on;
  $("ntFTools").setAttribute("aria-pressed",String(ed.classList.contains("notools")));
}
function ntFit(){
  var avail=Math.min(nstage.clientWidth-12,980); if(avail<50) return;
  nt.zoom=Math.max(.4,Math.min(3,(nstage.clientHeight-14)/(avail*PH))); sizeNote();
}
function ntFocusSet(on){
  store.set("bf_ntfocus",!!on); ntFocusApply();
  setTimeout(function(){ if(!$("noteEd").hidden&&nt.n){ if(on) ntFit(); else { nt.zoom=1; sizeNote() } } },40);
}
$("ntFocus").addEventListener("click",function(){ntFocusSet(!store.get("bf_ntfocus",false))});
$("ntFOff").addEventListener("click",function(){ntFocusSet(false)});
$("ntFFit").addEventListener("click",ntFit);
$("ntFPrev").addEventListener("click",function(){$("ntPrev").click()});
$("ntFNext").addEventListener("click",function(){$("ntNext").click()});
$("ntFTools").addEventListener("click",function(){
  var ed=$("noteEd"); ed.classList.toggle("notools"); ntFocusApply();
  setTimeout(function(){ if(nt.n) ntFit() },40);
});
new MutationObserver(function(){ $("ntFPg").textContent=$("ntPg").textContent }).observe($("ntPg"),{childList:true,characterData:true,subtree:true});

/* ---------- Bildschirmtastatur: Editor passt sich der sichtbaren Fläche an, unteres Feld schwebt als Glas ---------- */
function ntKbUpdate(){
  var ed=$("noteEd"), vv=window.visualViewport; if(!vv) return;
  var ae=document.activeElement, typing=!ed.hidden&&ae&&/^(TEXTAREA|INPUT)$/.test(ae.tagName)&&ed.contains(ae);
  var kb=Math.round(window.innerHeight-vv.height-vv.offsetTop);
  if(typing&&kb>120){
    ed.classList.add("kbopen"); ed.classList.toggle("kbtight",vv.height<560);
    ed.style.top=Math.round(vv.offsetTop)+"px"; ed.style.bottom="auto"; ed.style.height=Math.round(vv.height)+"px";
    try{ ae.scrollIntoView({block:"nearest"}) }catch(e){}
  } else if(ed.classList.contains("kbopen")){
    ed.classList.remove("kbopen","kbtight"); ed.style.top=""; ed.style.bottom=""; ed.style.height="";
    setTimeout(function(){ if(!ed.hidden&&nt.n) sizeNote() },60);
  }
}
if(window.visualViewport){ window.visualViewport.addEventListener("resize",ntKbUpdate); window.visualViewport.addEventListener("scroll",ntKbUpdate) }
document.addEventListener("focusin",function(){setTimeout(ntKbUpdate,60)});
document.addEventListener("focusout",function(){setTimeout(ntKbUpdate,120)});

$("viewReset").addEventListener("click",function(){
  store.set("bf_ntfocus",false); try{ $("noteEd").classList.remove("notools","focus"); ntFocusApply() }catch(e){}
  try{ document.documentElement.style.zoom=""; document.body.style.zoom="" }catch(e){}
  toast("Ansicht zurückgesetzt. Falls noch etwas fehlt: Fenster neu laden (Strg+F5).");
});
window.addEventListener("keydown",function(e){ if(e.key==="Escape"&&!$("noteEd").hidden&&$("noteEd").classList.contains("focus")&&!/^(INPUT|TEXTAREA|SELECT)$/.test((e.target&&e.target.tagName)||"")) ntFocusSet(false) });

$("quitBtn").addEventListener("click",function(){ quitDialog() });

/* Ein Knopf für den Normalfall: Text + Anweisung, sonst die ganze Notiz als Bild */
$("ntCopCopy").addEventListener("click",function(){
  if(!nt.n) return; ntxClose();
  if(ntTextForCopy()){ $("ntCopyTxt").click(); ntInfoMsg("Text + Anweisung kopiert. Handschrift zusätzlich? Dann „Ganze Notiz als Bild kopieren“ und in Copilot mit anhängen.") }
  else $("ntCopyAll").click();
});
