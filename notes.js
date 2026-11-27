"use strict";
/* Baufoto: Handschrift-Notizen (klassisches Skript, gemeinsamer Scope mit den anderen Dateien) */
/* ---------- Notizen (Handschrift, mehrere Seiten) ---------- */
var NCOLS=["#111111","#1a4fd8","#d12b2b","#1e8a3c","#e08a00","#ffe100"];
var NCOLN=["Schwarz","Blau","Rot","Grün","Orange","Gelb"];
var NW=[2,3.5,6], PH=1.4142, EXPORT_W=1654;
var nt={n:null,pg:0,tool:"pen",col:0,zoom:1,undo:[],redo:[],cur:null,erase:null,pan:null,penSeen:false,saveT:null};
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
function strokeSeg(ctx,W,s,i){
  var lw=s.w*W/1000, a=s.pts[i-1], b=s.pts[i];
  var f=0.55+0.9*(((a[2]||0.5)+(b[2]||0.5))/2);
  ctx.strokeStyle=NCOLS[s.c]; ctx.lineCap="round"; ctx.lineJoin="round"; ctx.lineWidth=lw*f;
  ctx.beginPath(); ctx.moveTo(a[0]*W,a[1]*W); ctx.lineTo(b[0]*W,b[1]*W); ctx.stroke();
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
  for(var j=1;j<s.pts.length;j++) strokeSeg(ctx,W,s,j);
}
function paintPage(ctx,W,page,extra){
  var H=Math.round(W*PH); paintPaper(ctx,W,H,page.paper);
  page.strokes.forEach(function(s){drawStroke(ctx,W,s)});
  if(extra) drawStroke(ctx,W,extra);
}
function noteMeta(n){
  var ph=S.photos.filter(function(p){return p.id===n.photoId})[0];
  return {app:"Baufoto "+VERSION,project:n.project,title:n.title,location:n.loc||"",
    photo:ph?jname(ph):(n.photoName||null), annotatedPhoto:(ph&&ph.annBlob)?(ph.base+"_bemasst"+rv(ph)+".jpg"):null,
    created:new Date(n.time).toISOString(), pages:n.pages.map(function(_,i){return noteFile(n,i)})};
}
function noteBlob(n,i){
  if(i>=n.pages.length) return Promise.resolve(new Blob([JSON.stringify(noteMeta(n),null,2)],{type:"application/json"}));
  var c=document.createElement("canvas"); c.width=EXPORT_W; c.height=Math.round(EXPORT_W*PH);
  paintPage(c.getContext("2d"),c.width,n.pages[i]);
  return canvasBlob(c,0.88);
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
function redrawNote(extra){ if(!nt.n) return; paintPage(nx,ncv.width,ntPage(),extra) }
function ntSync(){
  var n=nt.n; if(!n) return;
  $("ntPg").textContent="Seite "+(nt.pg+1)+" von "+n.pages.length;
  $("ntPrev").disabled=nt.pg<=0; $("ntNext").disabled=nt.pg>=n.pages.length-1;
  $("ntDelPg").disabled=n.pages.length<2;
  $("ntPaper").value=ntPage().paper;
  $("ntUndo").disabled=!nt.undo.length; $("ntRedo").disabled=!nt.redo.length;
  [["ntPen","pen"],["ntHl","hl"],["ntEr","er"]].forEach(function(t){$(t[0]).setAttribute("aria-pressed",nt.tool===t[1]?"true":"false")});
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
  clearTimeout(nt.saveT); nt.saveT=setTimeout(function(){saveNote(n)},500);
}
function openNote(n){
  nt.n=n; nt.pg=0; nt.undo=[]; nt.redo=[]; nt.cur=null; nt.erase=null; nt.zoom=1;
  $("ntTitle").value=n.title||""; fillNtLoc(n); $("ntDel").textContent="Notiz löschen"; $("ntDel").removeAttribute("data-sure"); $("ntDelPg").textContent="Seite löschen"; $("ntDelPg").removeAttribute("data-sure");
  $("noteEd").hidden=false; sizeNote(); ntSync();
}
function noteEmpty(n){return n.pages.every(function(p){return !p.strokes.length})}
function closeNote(){
  var n=nt.n; if(!n){$("noteEd").hidden=true;return}
  clearTimeout(nt.saveT); n.title=$("ntTitle").value.trim()||n.title;
  $("noteEd").hidden=true; nt.n=null;
  if(noteEmpty(n)&&!Object.keys(n.up).length&&!n.ready){   // leere neue Notiz: nicht aufheben
    n.deleted=true; S.notes=S.notes.filter(function(x){return x!==n}); removeNote(n.id).then(renderNoteList); return;
  }
  saveNote(n).then(function(){renderNoteList();renderStatus();refreshModalNotes()});
}
function finishNote(){
  var n=nt.n; if(!n) return;
  n.title=$("ntTitle").value.trim()||("Besprechung "+new Date(n.time).toLocaleDateString("de-DE"));
  if(noteEmpty(n)){toast("Die Notiz ist leer. Schreibe etwas oder lösche sie.");return}
  var uploaded=Object.keys(n.up).length>0;
  if(!n.folder||!uploaded) n.folder=safeName(stamp(new Date(n.time)).slice(0,10)+" "+n.title,80);
  if(uploaded&&n.edited){ n.rev=(n.rev||1)+1; n.up={}; }
  n.ready=true; n.edited=false; n.fail=null;
  clearTimeout(nt.saveT); $("noteEd").hidden=true; nt.n=null;
  saveNote(n).then(function(){renderNoteList();renderStatus();refreshModalNotes();pump();toast(online()&&getCfg()?"Notiz wird hochgeladen.":"Notiz gespeichert. Sie wird hochgeladen, sobald eine Verbindung besteht.")});
}
function renderNoteList(){
  if(!$("notes")||$("notes").hidden) return;
  $("notesTitle").textContent="Notizen · "+S.project;
  var mine=S.notes.filter(function(n){return n.project===S.project&&!n.deleted}).sort(function(a,b){return b.time-a.time});
  if(!mine.length){$("noteList").innerHTML='<div class="empty">Noch keine Notizen in diesem Projekt. Tippe auf „+ Neue Notiz“ und schreibe mit dem Apple Pencil.</div>';return}
  $("noteList").innerHTML=mine.map(function(n){
    var done=n.ready&&noteAllUp(n);
    var b=n.fail?'<span class="badge f">Fehler</span>':S.current===n.id?'<span class="badge p">lädt…</span>':done?'<span class="badge u">im Team</span>':n.ready?'<span class="badge w">wartet</span>':'<span class="badge w">Entwurf</span>';
    return '<button type="button" class="nitem" data-id="'+n.id+'"><span><div class="t">'+esc(n.title||"Ohne Titel")+'</div><div class="s">'+new Date(n.time).toLocaleString("de-DE")+' · '+n.pages.length+' Seite'+(n.pages.length>1?'n':'')+(n.loc?' · '+esc(n.loc):'')+(n.photoId?' · mit Foto':'')+(n.fail?' · '+esc(n.fail.msg):'')+'</div></span>'+b+'</button>';
  }).join("");
}
function newNote(loc,photoId){
  var d=new Date();
  var n={id:"n"+Date.now().toString(36)+Math.random().toString(36).slice(2,6),project:S.project,time:d.getTime(),title:"Besprechung "+d.toLocaleDateString("de-DE"),folder:"",pages:[noteBlank()],rev:1,ready:false,edited:false,up:{},fail:null,loc:loc||"",photoId:photoId||"",photoName:""};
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
ncv.addEventListener("pointerdown",function(e){
  if(!nt.n) return;
  if(e.pointerType==="pen") nt.penSeen=true;
  var draws=e.pointerType!=="touch"||!nt.penSeen||$("ntFinger").checked;
  e.preventDefault(); try{ncv.setPointerCapture(e.pointerId)}catch(x){}
  if(!draws){ nt.pan={x:e.clientX,y:e.clientY}; return }
  if(nt.tool==="er"){ nt.erase={pg:nt.pg,items:[]}; eraseAt(e); return }
  nt.cur={t:nt.tool==="hl"?"hl":"pen",c:nt.col,w:NW[+$("ntW").value],pts:[ntPoint(e,ntPressure(e))]};
  if(nt.cur.t==="pen"&&nt.cur.pts.length===1) drawStroke(nx,ncv.width,nt.cur); else redrawNote(nt.cur);
});
ncv.addEventListener("pointermove",function(e){
  if(nt.pan){ nstage.scrollTop-=e.clientY-nt.pan.y; nstage.scrollLeft-=e.clientX-nt.pan.x; nt.pan.x=e.clientX; nt.pan.y=e.clientY; return }
  if(nt.erase){ eraseAt(e); return }
  var s=nt.cur; if(!s) return;
  var evs=(e.getCoalescedEvents&&e.getCoalescedEvents().length)?e.getCoalescedEvents():[e];
  evs.forEach(function(ev){ s.pts.push(ntPoint(ev,ntPressure(ev))); if(s.t==="pen") strokeSeg(nx,ncv.width,s,s.pts.length-1); });
  if(s.t==="hl") redrawNote(s);
});
function ntEnd(){
  if(nt.pan){nt.pan=null;return}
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
function ntUndo(){
  var a=nt.undo.pop(); if(!a) return;
  nt.pg=a.pg; var st=nt.n.pages[a.pg].strokes;
  if(a.type==="add"){ var i=st.indexOf(a.s); if(i>=0) st.splice(i,1); }
  else { for(var k=a.items.length-1;k>=0;k--) st.splice(a.items[k].i,0,a.items[k].s); }
  nt.redo.push(a); sizeNote(); ntSaveSoon(); ntSync();
}
function ntRedo(){
  var a=nt.redo.pop(); if(!a) return;
  nt.pg=a.pg; var st=nt.n.pages[a.pg].strokes;
  if(a.type==="add") st.push(a.s);
  else a.items.forEach(function(it){var i=st.indexOf(it.s); if(i>=0) st.splice(i,1)});
  nt.undo.push(a); sizeNote(); ntSaveSoon(); ntSync();
}
$("ntUndo").addEventListener("click",ntUndo); $("ntRedo").addEventListener("click",ntRedo);
$("ntPen").addEventListener("click",function(){nt.tool="pen";ntSync()});
$("ntHl").addEventListener("click",function(){nt.tool="hl";ntSync()});
$("ntEr").addEventListener("click",function(){nt.tool="er";ntSync()});
$("ntCols").innerHTML=NCOLS.map(function(c,i){return '<button type="button" class="col" data-c="'+i+'" style="background:'+c+'" aria-label="'+NCOLN[i]+'" aria-pressed="false"></button>'}).join("");
$("ntCols").addEventListener("click",function(e){var b=e.target.closest(".col");if(!b)return;nt.col=+b.getAttribute("data-c");if(nt.tool==="er")nt.tool="pen";ntSync()});
$("ntPrev").addEventListener("click",function(){if(nt.pg>0){nt.pg--;sizeNote();ntSync()}});
$("ntNext").addEventListener("click",function(){if(nt.pg<nt.n.pages.length-1){nt.pg++;sizeNote();ntSync()}});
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
function ntZoom(d){var z=[1,1.5,2,3],i=z.indexOf(nt.zoom)+d;if(i<0||i>=z.length)return;nt.zoom=z[i];sizeNote()}
$("ntZoomIn").addEventListener("click",function(){ntZoom(1)}); $("ntZoomOut").addEventListener("click",function(){ntZoom(-1)});
$("ntBack").addEventListener("click",closeNote);
$("ntDone").addEventListener("click",finishNote);
$("ntDel").addEventListener("click",function(){
  var b=$("ntDel"), n=nt.n; if(!n) return;
  if(b.getAttribute("data-sure")!=="1"){b.setAttribute("data-sure","1");b.textContent="Wirklich löschen? Nochmal tippen";setTimeout(function(){b.removeAttribute("data-sure");b.textContent="Notiz löschen"},4000);return}
  n.deleted=true; clearTimeout(nt.saveT); S.notes=S.notes.filter(function(x){return x!==n}); nt.n=null; $("noteEd").hidden=true;
  removeNote(n.id).then(function(){renderNoteList();renderStatus();refreshModalNotes();toast("Notiz gelöscht."+(Object.keys(n.up).length?" Dateien im Teams-Ordner bleiben bestehen.":""))});
});
window.addEventListener("resize",function(){if(nt.n&&!$("noteEd").hidden) sizeNote()});
$("notesBtn").addEventListener("click",function(){$("notes").hidden=false;renderNoteList()});
$("notesClose").addEventListener("click",function(){$("notes").hidden=true});
$("noteNew").addEventListener("click",function(){newNote()});
$("noteList").addEventListener("click",function(e){
  var b=e.target.closest(".nitem"); if(!b) return;
  var id=b.getAttribute("data-id"), n=S.notes.filter(function(x){return x.id===id})[0]; if(n) openNote(n);
});

