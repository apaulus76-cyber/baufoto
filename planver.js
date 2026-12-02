"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Planfassungen (neue Unterlage, alte Fassung als Ebene ein-/ausblendbar) und Planliste nach Geschoss und Gewerk.
   Pins gehören immer zur aktuellen Fassung. Beim Austausch wandern sie über zwei Passpunkte mit; was danach außerhalb liegt,
   wird als „bitte prüfen“ markiert und an den Rand gesetzt, nie gelöscht. PDFs und Berichte nutzen nur die aktuelle Fassung.
   Teams: jede Fassung ist eine eigene Bilddatei <fb>_v<k>.jpg, die Pins-Datei nennt die aktuelle Fassung und alle alten. */
var PV_GS=["UG","KG","EG","1. OG","2. OG","3. OG","DG","Außen"], PV_GW=["Architektur","Elektro","Sanitär","Heizung/Lüftung/Klima","Dental","IT/Netzwerk","Möbel","Sonstiges"], PV_FR=["","in Prüfung","freigegeben","ungültig"];
var pvv={pp:null,layerOpen:false};

/* ---------- Geschoss und Gewerk aus dem Namen raten ---------- */
function pvGuessGs(n){ n=" "+String(n||"")+" ";
  var m=/[\s_\-(](\d)\s*[.]?\s*OG[\s_\-).]/i.exec(n)||/[\s_\-(]OG\s*(\d)[\s_\-).]/i.exec(n); if(m) return m[1]+". OG";
  if(/[\s_\-(]OG[\s_\-).]|Obergeschoss/i.test(n)) return "1. OG";
  if(/[\s_\-(]EG[\s_\-).]|Erdgeschoss/i.test(n)) return "EG";
  if(/[\s_\-(]UG[\s_\-).]|Untergeschoss/i.test(n)) return "UG";
  if(/[\s_\-(]KG[\s_\-).]|Keller/i.test(n)) return "KG";
  if(/[\s_\-(]DG[\s_\-).]|Dachgeschoss/i.test(n)) return "DG";
  return "";
}
function pvGuessGw(n){ n=String(n||"");
  if(/(^|[\s_\-])E[\s_\-]?Plan|Elektro|Strom|Beleuchtung/i.test(n)) return "Elektro";
  if(/(^|[\s_\-])S[\s_\-]?Plan|Sanit|Wasser|Abwasser/i.test(n)) return "Sanitär";
  if(/Heizung|L[üu]ftung|Klima|HLK|HLS|HKLS|TGA/i.test(n)) return "Heizung/Lüftung/Klima";
  if(/Install|Dental|Einheit|R[öo]ntgen|Behandlung/i.test(n)) return "Dental";
  if(/(^|[\s_\-])IT([\s_\-]|$)|Netzwerk|EDV|Daten/i.test(n)) return "IT/Netzwerk";
  if(/M[öo]bel|Schrank|Einrichtung/i.test(n)) return "Möbel";
  if(/Grundriss|Architekt|Bestand|Entwurf|Ausf[üu]hrung|Schnitt|Ansicht/i.test(n)) return "Architektur";
  return "";
}
function pvGs(p){ return p.gs!=null?p.gs:pvGuessGs(p.name) }
function pvGw(p){ return p.gw!=null?p.gw:pvGuessGw(p.name) }

/* ---------- Planliste: Geschoss > Gewerk ---------- */
(function(){
  var _r=plRender;
  plRender=function(){
    _r();
    if($("plans").hidden) return; var list=plansOf(); if(!list.length) return;
    var ord=function(g){ var i=PV_GS.indexOf(g); return i<0?99:i };
    var groups={}; list.forEach(function(p){ var g=pvGs(p)||"ohne Geschoss"; (groups[g]=groups[g]||[]).push(p) });
    var keys=Object.keys(groups).sort(function(a,b){ return ord(a)-ord(b)||a.localeCompare(b,"de") });
    var old={}; Array.prototype.forEach.call($("plList").querySelectorAll(".nitem"),function(b){ old[b.getAttribute("data-id")]=b });
    var box=document.createDocumentFragment();
    keys.forEach(function(g){
      var h=document.createElement("div"); h.className="pvgrp"; h.textContent=g; box.appendChild(h);
      groups[g].sort(function(a,b){ return (pvGw(a)||"~").localeCompare(pvGw(b)||"~","de")||a.name.localeCompare(b.name,"de",{numeric:true}) }).forEach(function(p){
        var el=old[p.id]; if(!el) return;
        var s=el.querySelector(".s"); if(s&&!el.querySelector(".pvmeta")){ var m=document.createElement("div"); m.className="pvmeta";
          m.innerHTML=(pvGw(p)?'<span>'+esc(pvGw(p))+'</span>':'')+(p.stand?'<span>Stand '+esc(plDueDe(p.stand)+p.stand.slice(0,4))+'</span>':'')+(p.frei?'<span class="fr'+(p.frei==="freigegeben"?' ok':p.frei==="ungültig"?' bad':'')+'">'+esc(p.frei)+'</span>':'')+((p.vers||[]).length?'<span>'+(p.vers.length+1)+' Fassungen</span>':'');
          s.parentNode.appendChild(m) }
        box.appendChild(el);
      });
    });
    var pl=$("plList"); pl.innerHTML=""; pl.appendChild(box);
  };
})();

/* ---------- Ebenen in der Planansicht ---------- */
function pvMatrix(T){ return "matrix("+T.join(",")+")" }
function pvLayers(){
  var p=pv.plan, wrap=$("pvWrap"); if(!p||!wrap) return;
  Array.prototype.forEach.call(wrap.querySelectorAll(".pvold"),function(x){ if(x._u) URL.revokeObjectURL(x._u); x.remove() });
  (p.vers||[]).forEach(function(v){
    if(!v.on||!v.blob||!v.T) return;
    var im=document.createElement("img"); im.className="pvold"; im.alt=""; im.draggable=false; im._u=URL.createObjectURL(v.blob); im.src=im._u;
    im.style.cssText="position:absolute;left:0;top:0;width:"+v.w+"px;height:"+v.h+"px;transform-origin:0 0;transform:"+pvMatrix(v.T)+";opacity:"+(v.op==null?0.4:v.op)+";pointer-events:none;mix-blend-mode:multiply;filter:sepia(1) hue-rotate(310deg) saturate(3)";
    wrap.insertBefore(im,$("pvPins"));
  });
  var b=$("pvVerBtn"); if(b){ var n=(p.vers||[]).length; b.textContent="Fassungen"+(n?" ("+(n+1)+")":""); b.setAttribute("aria-pressed",(p.vers||[]).some(function(v){return v.on})?"true":"false") }
}
(function(){
  var _v=plView; plView=function(p,keep){ _v(p,keep); pvLayers() };
  var bt=document.createElement("button"); bt.type="button"; bt.id="pvVerBtn"; bt.className="tool"; bt.textContent="Fassungen";
  var fit=$("pvFit"); if(fit&&fit.parentNode) fit.parentNode.insertBefore(bt,fit);
  bt.addEventListener("click",pvPanelOpen);
})();

/* ---------- Fenster „Fassungen und Plandaten“ ---------- */
function pvPanelEl(){
  var m=$("pvVer"); if(m) return m;
  m=document.createElement("div"); m.className="modal"; m.id="pvVer"; m.hidden=true; m.style.zIndex="45";
  m.innerHTML='<div class="sheet" role="dialog" aria-modal="true" aria-label="Fassungen und Plandaten"><h2 style="margin-top:0">Plan: Fassungen und Daten</h2><div id="pvVerBody"></div>'+
    '<div class="row" style="margin-top:10px"><label class="btnlbl primary" for="pvVerFile">Neue Fassung hinzufügen</label><input type="file" id="pvVerFile" accept="image/*,application/pdf,.pdf" hidden></div>'+
    '<div class="help" id="pvVerMsg"></div><div class="acts"><button type="button" id="pvVerClose" class="primary">Schließen</button></div></div>';
  document.body.appendChild(m);
  $("pvVerClose").addEventListener("click",function(){ m.hidden=true });
  $("pvVerFile").addEventListener("change",function(e){ var f=e.target.files&&e.target.files[0]; e.target.value=""; if(f) pvNewVersion(f) });
  m.addEventListener("change",function(e){
    var t=e.target, p=pv.plan; if(!p) return;
    if(t.id==="pvGs"){ p.gs=t.value; plTouch(p) } else if(t.id==="pvGw"){ p.gw=t.value; plTouch(p) } else if(t.id==="pvStand"){ p.stand=t.value; plTouch(p) } else if(t.id==="pvFr"){ p.frei=t.value; plTouch(p) }
    else if(t.getAttribute("data-on")){ var v=pvVer(t.getAttribute("data-on")); if(!v) return; v.on=t.checked; if(v.on&&!v.blob) pvFetchVer(p,v).then(function(){ savePlan(p); pvLayers(); pvPanelRender() },function(err){ v.on=false; $("pvVerMsg").textContent="Fassung konnte nicht geladen werden: "+err.message; pvPanelRender() }); else { savePlan(p); pvLayers() } }
    else if(t.getAttribute("data-nm")){ var v2=pvVer(t.getAttribute("data-nm")); if(v2){ v2.name=t.value.slice(0,40); plTouch(p) } }
  });
  m.addEventListener("input",function(e){ var t=e.target; if(!t.getAttribute("data-op")) return; var v=pvVer(t.getAttribute("data-op")); if(!v) return; v.op=+t.value/100; pvLayers() });
  m.addEventListener("click",function(e){ var b=e.target.closest("[data-act]"); if(!b) return; var p=pv.plan; if(!p) return;
    if(b.getAttribute("data-act")==="chk"){ m.hidden=true; pvShowCheck() } });
  return m;
}
function pvVer(k){ var p=pv.plan; return p&&(p.vers||[]).filter(function(v){return String(v.k)===String(k)})[0] }
function pvSel(id,val,opts){ return '<select id="'+id+'" style="width:100%">'+['<option value="">–</option>'].concat(opts.filter(Boolean).map(function(o){return '<option'+(o===val?' selected':'')+'>'+esc(o)+'</option>'})).join("")+(val&&opts.indexOf(val)<0?'<option selected>'+esc(val)+'</option>':'')+'</select>' }
function pvPanelRender(){
  var p=pv.plan; if(!p) return; var chk=pinsOf(p).filter(function(x){return x.chk}).length;
  var h='<div class="row" style="gap:8px;flex-wrap:wrap"><div class="field" style="flex:1;min-width:120px;margin:0"><label for="pvGs">Geschoss</label>'+pvSel("pvGs",pvGs(p),PV_GS)+'</div>'+
    '<div class="field" style="flex:1;min-width:150px;margin:0"><label for="pvGw">Gewerk</label>'+pvSel("pvGw",pvGw(p),PV_GW)+'</div></div>'+
    '<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:8px"><div class="field" style="flex:1;min-width:120px;margin:0"><label for="pvStand">Stand</label><input type="date" id="pvStand" value="'+esc(p.stand||"")+'" style="width:100%"></div>'+
    '<div class="field" style="flex:1;min-width:150px;margin:0"><label for="pvFr">Freigabe</label>'+pvSel("pvFr",p.frei||"",PV_FR)+'</div></div>';
  h+='<h3 style="margin:16px 0 6px">Fassungen</h3><div class="pvlay"><div class="pvlr cur"><b>'+esc(p.vname||"Aktuell")+'</b><span class="help" style="margin:0">'+(p.stand?"Stand "+esc(plDueDe(p.stand)):"aktuelle Unterlage")+' · Pins gehören hierher</span></div>';
  (p.vers||[]).slice().reverse().forEach(function(v){
    h+='<div class="pvlr"><label class="snap" style="margin:0"><input type="checkbox" data-on="'+v.k+'"'+(v.on?' checked':'')+'> einblenden</label><input type="text" data-nm="'+v.k+'" value="'+esc(v.name||("Fassung "+v.k))+'" maxlength="40" style="flex:1;min-width:100px;min-height:36px"><span class="help" style="margin:0">alt'+(v.stand?" · "+esc(plDueDe(v.stand)):"")+'</span>'+
      '<input type="range" min="10" max="90" step="5" value="'+Math.round((v.op==null?0.4:v.op)*100)+'" data-op="'+v.k+'" aria-label="Deckkraft" style="width:110px"></div>';
  });
  if(!(p.vers||[]).length) h+='<div class="help" style="margin:6px 0">Noch keine älteren Fassungen. Ändert sich der Plan, füge die neue Unterlage hinzu: die bisherige bleibt als „alt“ erhalten und lässt sich einblenden.</div>';
  h+='</div>';
  if(chk) h+='<div class="alert" style="margin-top:10px">'+chk+' Pin'+(chk===1?" liegt":"s liegen")+' nach dem Planwechsel außerhalb und '+(chk===1?"ist":"sind")+' an den Rand gesetzt. <button type="button" class="small" data-act="chk">Anzeigen</button></div>';
  $("pvVerBody").innerHTML=h;
}
function pvPanelOpen(){ if(!pv.plan) return; var m=pvPanelEl(); $("pvVerMsg").textContent=""; pvPanelRender(); m.hidden=false }
function pvShowCheck(){ var p=pv.plan; if(!p) return; var l=pinsOf(p).filter(function(x){return x.chk}); if(!l.length) return; plPinOpen(l[0].id); toast("Bitte Lage prüfen und mit „Pin verschieben“ korrigieren. Die Markierung verschwindet beim Verschieben.") }
(function(){
  /* Verschieben bestätigt die Lage eines markierten Pins */
  var _pa=plPlaceAt; plPlaceAt=function(cx,cy){ var m=pv.mode==="move"&&pv.moving; _pa(cx,cy); if(m&&m.chk){ delete m.chk; plTouch(pv.plan) } };
})();

/* ---------- neue Fassung einlesen ---------- */
function pvReadFile(f){
  var isPdf=/pdf/i.test(f.type||"")||/\.pdf$/i.test(f.name||"");
  if(!isPdf) return blobToImage(f).then(function(img){ return scaledCanvas(img,PLAN_MAX) });
  return plPdfLoad().then(function(L){ return f.arrayBuffer().then(function(ab){ return L.getDocument({data:ab,isEvalSupported:false,standardFontDataUrl:"pdfjs/standard_fonts/",useSystemFonts:false}).promise }) }).then(function(doc){ return plRenderPage(doc,1) });
}
function pvNewVersion(f){
  var p=pv.plan; if(!p) return; $("pvVerMsg").textContent="Lese „"+f.name+"“ …";
  pvReadFile(f).then(function(c){ return canvasBlob(c,0.85).then(function(b){ return {c:c,b:b} }) }).then(function(r){
    if(r.b.size>PLAN_FILE_MAX) throw new Error("Das Planbild ist zu groß.");
    $("pvVer").hidden=true; pvPassOpen(p,r.c,r.b,f.name.replace(/\.[^.]+$/,""));
  }).catch(function(e){ $("pvVerMsg").textContent="Konnte nicht gelesen werden: "+(e&&e.message||e) });
}
/* Passpunkte: zwei gleiche Stellen im alten und im neuen Plan antippen (1 alt, 1 neu, 2 alt, 2 neu) */
function pvPassOpen(p,canvas,blob,name){
  var m=$("pvPass"); if(!m){ m=document.createElement("div"); m.className="modal"; m.id="pvPass"; m.style.zIndex="46";
    m.innerHTML='<div class="sheet" role="dialog" aria-modal="true" aria-label="Passpunkte" style="max-width:1100px;width:100%"><h2 style="margin-top:0">Neue Fassung ausrichten</h2><div class="help" id="pvPassHelp"></div>'+
      '<div class="pvpass"><div><div class="help" style="margin:0 0 4px">Bisheriger Plan</div><canvas id="pvPassA"></canvas></div><div><div class="help" style="margin:0 0 4px">Neue Fassung</div><canvas id="pvPassB"></canvas></div></div>'+
      '<div class="field" style="margin-top:8px"><label for="pvPassNm">Name der neuen Fassung</label><input type="text" id="pvPassNm" maxlength="40"></div><div class="field"><label for="pvPassSt">Stand</label><input type="date" id="pvPassSt"></div>'+
      '<div class="acts"><button type="button" id="pvPassReset">Punkte neu setzen</button><button type="button" id="pvPassSame">Ohne Passpunkte (gleicher Ausschnitt)</button><button type="button" id="pvPassCancel">Abbrechen</button><button type="button" id="pvPassOk" class="primary" disabled>Übernehmen</button></div></div>';
    document.body.appendChild(m);
    $("pvPassCancel").addEventListener("click",function(){ m.hidden=true; pvv.pp=null });
    $("pvPassReset").addEventListener("click",function(){ if(pvv.pp){ pvv.pp.pts=[]; pvPassDraw() } });
    $("pvPassSame").addEventListener("click",function(){ var q=pvv.pp; if(!q) return; pvCommit(q,[q.nw/q.ow,0,0,q.nh/q.oh,0,0]) });
    $("pvPassOk").addEventListener("click",function(){ var q=pvv.pp; if(!q||q.pts.length<4) return; var T=pvSim(q.pts[0],q.pts[2],q.pts[1],q.pts[3]); if(!T){ toast("Die zwei Punkte liegen zu nah beieinander."); return } pvCommit(q,T) });
    ["pvPassA","pvPassB"].forEach(function(id,side){ $(id).addEventListener("pointerdown",function(e){ var q=pvv.pp; if(!q) return; var want=q.pts.length%2; if(want!==side){ toast(want?"Jetzt die gleiche Stelle in der neuen Fassung antippen.":"Jetzt den Punkt im bisherigen Plan antippen."); return } if(q.pts.length>=4) return;
      var c=e.currentTarget, r=c.getBoundingClientRect(), s=side?q.sb:q.sa; q.pts.push({x:(e.clientX-r.left)*(c.width/r.width)/s,y:(e.clientY-r.top)*(c.height/r.height)/s}); pvPassDraw() }) });
  }
  var img0=new Image(), u0=URL.createObjectURL(p.blob);
  img0.onload=function(){ URL.revokeObjectURL(u0);
    pvv.pp={p:p,ia:img0,ib:canvas,blob:blob,ow:p.w,oh:p.h,nw:canvas.width,nh:canvas.height,pts:[]};
    $("pvPassNm").value=name||"Neue Fassung"; $("pvPassSt").value=new Date().toISOString().slice(0,10);
    m.hidden=false; setTimeout(pvPassDraw,30) };
  img0.src=u0;
}
function pvPassDraw(){
  var q=pvv.pp; if(!q) return;
  [["pvPassA",q.ia,q.ow,q.oh,0],["pvPassB",q.ib,q.nw,q.nh,1]].forEach(function(a){
    var c=$(a[0]), box=c.parentNode.clientWidth||400, W=Math.max(200,box), s=Math.min(W/a[2],(window.innerHeight*0.5)/a[3]); c.width=Math.round(a[2]*s); c.height=Math.round(a[3]*s); c.style.width="100%"; c.style.maxWidth=c.width+"px";
    if(a[4]) q.sb=s; else q.sa=s;
    var x=c.getContext("2d"); x.drawImage(a[1],0,0,c.width,c.height);
    q.pts.forEach(function(pt,i){ if(i%2!==a[4]) return; var n=Math.floor(i/2)+1, X=pt.x*s, Y=pt.y*s; x.strokeStyle="#b3261e"; x.fillStyle="#b3261e"; x.lineWidth=2; x.beginPath(); x.arc(X,Y,9,0,7); x.stroke(); x.beginPath(); x.moveTo(X-14,Y); x.lineTo(X+14,Y); x.moveTo(X,Y-14); x.lineTo(X,Y+14); x.stroke(); x.font="bold 14px system-ui"; x.fillText(String(n),X+11,Y-11) });
  });
  var n=q.pts.length, msg=["Tippe im bisherigen Plan auf Punkt 1 (z. B. eine Raumecke).","Tippe in der neuen Fassung auf die gleiche Stelle (Punkt 1).","Tippe im bisherigen Plan auf Punkt 2, möglichst weit von Punkt 1 entfernt.","Tippe in der neuen Fassung auf Punkt 2.","Fertig. Mit „Übernehmen“ wandern die Pins auf die neue Fassung."][n];
  $("pvPassHelp").textContent=msg; $("pvPassOk").disabled=n<4;
}
/* Ähnlichkeitsabbildung alt → neu aus zwei Punktpaaren (Verschieben, Drehen, gleichmäßig Skalieren) */
function pvSim(a1,a2,b1,b2){
  var dx=a2.x-a1.x, dy=a2.y-a1.y, ex=b2.x-b1.x, ey=b2.y-b1.y, L=dx*dx+dy*dy; if(L<100) return null;
  var mr=(ex*dx+ey*dy)/L, mi=(ey*dx-ex*dy)/L;
  return [mr,mi,-mi,mr,b1.x-(mr*a1.x-mi*a1.y),b1.y-(mi*a1.x+mr*a1.y)];
}
function pvApplyT(T,x,y){ return {x:T[0]*x+T[2]*y+T[4],y:T[1]*x+T[3]*y+T[5]} }
function pvCompose(S,T){ /* erst T, dann S */ return [S[0]*T[0]+S[2]*T[1],S[1]*T[0]+S[3]*T[1],S[0]*T[2]+S[2]*T[3],S[1]*T[2]+S[3]*T[3],S[0]*T[4]+S[2]*T[5]+S[4],S[1]*T[4]+S[3]*T[5]+S[5]] }
function pvCommit(q,S){
  var p=q.p, prevK=p.ck||1, k=Math.max(prevK,(p.vers||[]).reduce(function(m,v){return Math.max(m,v.k||0)},0))+1, out=0;
  p.vers=(p.vers||[]).map(function(v){ v.T=pvCompose(S,v.T||[1,0,0,1,0,0]); return v });
  p.vers.push({k:prevK,file:p.cfile||(p.fb+".jpg"),name:p.vname||"Ursprung",stand:p.stand||"",w:p.w,h:p.h,blob:p.blob,T:S,on:false,op:0.4});
  pinsOf(p).forEach(function(x){ var r=pvApplyT(S,x.x*q.ow,x.y*q.oh), nx=r.x/q.nw, ny=r.y/q.nh;
    if(nx<0||nx>1||ny<0||ny>1){ x.chk=1; out++; nx=Math.min(0.98,Math.max(0.02,nx)); ny=Math.min(0.98,Math.max(0.02,ny)) }
    x.x=Math.round(nx*10000)/10000; x.y=Math.round(ny*10000)/10000; x.m=Date.now() });
  p.ck=k; p.cfile=p.fb+"_v"+k+".jpg"; p.cup=false; p.blob=q.blob; p.w=q.nw; p.h=q.nh; p.thumb=scaledCanvas(q.ib,360).toDataURL("image/jpeg",0.7);
  p.vname=($("pvPassNm").value||"").trim().slice(0,40)||("Fassung "+k); p.stand=$("pvPassSt").value||p.stand||"";
  $("pvPass").hidden=true; pvv.pp=null;
  plTouch(p).then(function(){ plView(p); toast("Neue Fassung übernommen."+(out?" "+out+" Pin"+(out===1?" liegt":"s liegen")+" außerhalb und "+(out===1?"ist":"sind")+" zum Prüfen markiert.":" Alle Pins sind mitgewandert.")) });
}
/* alte Fassung aus Teams nachladen (andere Geräte haben nur die Angaben) */
function pvFetchVer(p,v){ return plGet(p.project,v.file).then(function(b64){ var bl=b64ToBlob(b64); return blobToImage(bl).then(function(img){ v.blob=bl; v.w=img.naturalWidth||img.width; v.h=img.naturalHeight||img.height }) }) }
/* Angaben für die Pins-Datei (ohne Bilddaten) */
function pvDocMeta(p){
  return {cur:{file:p.cfile||(p.fb+".jpg"),k:p.ck||1,w:p.w,h:p.h,name:p.vname||"",stand:p.stand||""},vers:(p.vers||[]).map(function(v){return {k:v.k,file:v.file,name:v.name||"",stand:v.stand||"",w:v.w,h:v.h,T:v.T}}),gs:p.gs==null?null:p.gs,gw:p.gw==null?null:p.gw,frei:p.frei||""};
}

/* Pins-Datei aus Teams: aktuelle Fassung, alte Fassungen und Plandaten übernehmen */
function pvFromDoc(local,doc){
  if(!doc) return Promise.resolve(false);
  var mine=(local.ver||0)>(local.upVer||0), ch=false;
  if(!mine){ ["gs","gw"].forEach(function(k){ if(doc[k]!==undefined&&doc[k]!==null&&local[k]!==doc[k]){ local[k]=doc[k]; ch=true } }); if(doc.frei!=null&&local.frei!==doc.frei){ local.frei=doc.frei; ch=true } }
  var cur=doc.cur; if(!cur||!cur.file||mine||(local.cfile&&!local.cup)) return Promise.resolve(ch);   /* eigene, noch nicht gesendete Änderungen haben Vorrang */
  var have=local.cfile||(local.fb+".jpg");
  if(!mine){ if(cur.name!=null) local.vname=cur.name; if(cur.stand!=null) local.stand=cur.stand }
  var blobs={}; blobs[have]=local.blob; (local.vers||[]).forEach(function(v){ if(v.blob) blobs[v.file]=v.blob });
  var on={}; (local.vers||[]).forEach(function(v){ on[v.file]={on:v.on,op:v.op} });
  if(Array.isArray(doc.vers)) local.vers=doc.vers.map(function(v){ return {k:v.k,file:v.file,name:v.name,stand:v.stand,w:v.w,h:v.h,T:v.T,blob:blobs[v.file]||null,on:on[v.file]?on[v.file].on&&!!blobs[v.file]:false,op:on[v.file]?on[v.file].op:0.4} });
  if(cur.file===have) return Promise.resolve(ch||Array.isArray(doc.vers));
  return plGet(local.project,cur.file).then(function(b64){ var bl=b64ToBlob(b64); return blobToImage(bl).then(function(img){
    local.blob=bl; local.w=img.naturalWidth||img.width; local.h=img.naturalHeight||img.height; local.thumb=scaledCanvas(img,360).toDataURL("image/jpeg",0.7);
    local.cfile=cur.file; local.ck=cur.k||local.ck; local.cup=true; return true }) });
}
