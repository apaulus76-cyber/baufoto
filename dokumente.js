"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Dokumente finden wie Fotos. Kacheln mit Vorschau, Suche, Filter (Dokumente/Pläne), Hochladen von PDF oder Foto,
   Antippen öffnet alle Seiten. Datenquelle: Projekt → Dokumente (mit Anhang) und die Pläne. Anhänge werden über sync2.js
   sofort in Teams gesichert und kommen so auf alle Geräte. */
var dk={f:"all",q:"",thumbs:{},open:null,busy:false};
/* Kanalordner im Projektkanal (Teams). Der Upload-Flow nimmt genau diese Namen im Feld „ordner“ an. */
var DK_ORD=["01 Projektinfo und Kontakte","02 Planung und Grundrisse","03 Pläne zur Freigabe","05 Protokolle und Besprechungen","06 Aufträge und Lieferscheine","07 Montage und Einsatzbriefe","08 Demontage und Altgeräte","09 Abnahme und Mängel","10 Technik und Netzwerk"];
function dkGuessOrd(n){
  n=String(n||"").toLowerCase();
  if(/abnahme|mängel|maengel|übergabe|uebergabe/.test(n)) return DK_ORD[7];
  if(/liefer|auftrag|bestell|angebot|rechnung|ab[ _-]?\d|auftragsbest/.test(n)) return DK_ORD[4];
  if(/protokoll|besprech|meeting|sitzung/.test(n)) return DK_ORD[3];
  if(/freigabe/.test(n)) return DK_ORD[2];
  if(/plan|grundriss|schnitt|ansicht|dxf|dwg/.test(n)) return DK_ORD[1];
  if(/demontage|altger|entsorg/.test(n)) return DK_ORD[6];
  if(/montage|einsatz/.test(n)) return DK_ORD[5];
  if(/netzwerk|\bit\b|lan|wlan|router|switch|server|technik/.test(n)) return DK_ORD[8];
  return DK_ORD[0];
}
/* Originaldatei aufheben, bis sie im Teams-Ordner liegt (IndexedDB „docs“, Schlüssel o|Projekt|id) */
function dkKeepOriginal(pr,id,file,name,pages){
  var isPdf=/pdf/i.test(file.type||"")||/\.pdf$/i.test(file.name||""), isJpg=/jpe?g/i.test(file.type||"")||/\.jpe?g$/i.test(file.name||"");
  var sel=$("dkOrd")?$("dkOrd").value:"", ord=sel&&DK_ORD.indexOf(sel)>=0?sel:dkGuessOrd(name+" "+(file.name||""));
  var base=safeName(String(name||"Dokument").replace(/[#%]+/g,"-"),100), fn=base+(isPdf?".pdf":".jpg");
  var getB64=isPdf||isJpg?toB64(file):Promise.resolve(pages&&pages[0]&&pages[0].u?pages[0].u.split(",")[1]:null);
  return getB64.then(function(b64){
    if(!b64) return null;
    if(b64.length>=14000000){ toast("„"+fn+"“ ist zu groß für den Teams-Ordner (höchstens etwa 10 MB). In BauLog ist es trotzdem gespeichert."); return null }
    return dbWriteS("docs",function(st){ st.put({id:"o|"+pr+"|"+id,b64:b64,fn:fn,ord:ord,time:Date.now()}) }).then(function(){
      var d=dkDocs(pr).filter(function(x){return x.id===id})[0]; if(d){ d.tq=ord; pjSet(pr,"dc",d) }
      setTimeout(dkTfPump,300); return ord;
    });
  });
}
/* wartende Originale in den Kanalordner übertragen */
function dkTfPump(){
  if(dk.busy||!online()) return Promise.resolve(); var cfg=null; try{ cfg=getCfg() }catch(e){} if(!cfg||!cfg.url) return Promise.resolve();
  dk.busy=true;
  return dbAllS("docs").then(function(all){
    var todo=all.filter(function(r){ return String(r.id).indexOf("o|")===0 });
    return todo.reduce(function(ch,r){ return ch.then(function(){
      var p=String(r.id).split("|"), pr=p[1], id=p.slice(2).join("|");
      return sendFile(cfg,{project:projForFlow(pr),location:"",filename:r.fn,data:r.b64,area:"Plaene",ordner:r.ord,create:true,noverify:true}).then(function(res){
        if(res==="ok"||res==="dup"){
          var d=dkDocs(pr).filter(function(x){return x.id===id})[0]; if(d){ d.tf={o:r.ord,n:r.fn}; delete d.tq; pjSet(pr,"dc",d) }
          toast("„"+r.fn+"“ liegt jetzt im Teams-Ordner „"+r.ord+"“."); try{ dkRender() }catch(e){}
          return dbWriteS("docs",function(st){ st.delete(r.id) });
        }
        if(res==="bad"){ toast("Der Teams-Ordner hat „"+r.fn+"“ abgelehnt (Größe oder Format)."); return dbWriteS("docs",function(st){ st.delete(r.id) }) }
      });
    }) },Promise.resolve());
  }).catch(function(){}).then(function(){ dk.busy=false });
}

/* Offline-Status je Anhang (gilt nur für dieses Gerät): „nur online“ = Datei nicht auf dem Gerät halten, Eintrag bleibt sichtbar */
function dkOnlineOnly(key){ return !!(store.get("bf_dkon",{})||{})[key] }
function dkSetOnline(key,on){ var m=store.get("bf_dkon",{})||{}; if(on) m[key]=1; else delete m[key]; store.set("bf_dkon",m) }
function dkStatus(pr,d,have){
  var key="d|"+pr+"|"+d.id;
  if(!d.at&&!have) return d.u?{k:"link",t:"Link (nur online)"}:{k:"none",t:"ohne Anhang"};
  if(have) return dkOnlineOnly(key)?{k:"dl",t:"Auf dem Gerät (vorübergehend)"}:{k:"off",t:"Offline verfügbar"};
  if(dkOnlineOnly(key)) return {k:"on",t:"Nur online · nicht auf dem Gerät"};
  return {k:"wait",t:"Wird geholt … (noch nicht offline)"};
}
function dkDocs(pr){ try{ return pjLive(pjGet(pr),"dc") }catch(e){ return [] } }
function dkDate(t){ if(!t) return ""; var d=new Date(t); return pad(d.getDate())+"."+pad(d.getMonth()+1)+"."+d.getFullYear() }
function dkItems(){
  var pr=S.project, out=[];
  if(dk.f!=="plan") dkDocs(pr).forEach(function(d){ out.push({kind:"dc",id:d.id,title:d.n||"Dokument ohne Namen",sub:[d.k,d.hk,d.gw].filter(Boolean).join(" · "),team:d.tf?"in Teams: "+d.tf.o:d.tq?"wird nach Teams übertragen …":"",pages:d.at||0,t:d.t||d.m||0,link:d.u||"",txt:[d.n,d.k,d.hk,d.gw,d.pn,d.nt].join(" ")}) });
  if(dk.f!=="dc"&&typeof plansOf==="function") plansOf().forEach(function(p){ out.push({kind:"plan",id:p.id,title:p.name,sub:"Plan"+((p.vers&&p.vers.length)?" · "+(p.vers.length+1)+" Fassungen":""),thumb:p.thumb,t:p.time||0,txt:[p.name,"plan",p.gs,p.gw].join(" ")}) });
  var q=dk.q.trim().toLowerCase();
  if(q) out=out.filter(function(x){ return String(x.txt||"").toLowerCase().indexOf(q)>=0 });
  return out.sort(function(a,b){ return (b.t||0)-(a.t||0) });
}
function dkThumb(pr,id){
  var key=pr+"|"+id; if(dk.thumbs[key]) return Promise.resolve(dk.thumbs[key]);
  return rmDocGet("d|"+pr+"|"+id).then(function(r){ var u=r&&r.pages&&r.pages[0]&&r.pages[0].u||null; if(u) dk.thumbs[key]=u; return u });   /* leer nicht merken: der Anhang kann noch von einem anderen Gerät kommen */
}
function dkRender(){
  if($("doks").hidden) return;
  var pr=S.project; $("dkTitle").textContent="Dokumente · "+(pr||"");
  [].forEach.call(document.querySelectorAll("#doks [data-dkf]"),function(b){ b.setAttribute("aria-pressed",b.getAttribute("data-dkf")===dk.f?"true":"false") });
  var it=dkItems();
  $("dkGrid").innerHTML=it.length?it.map(function(x){
    var meta=[x.sub,x.kind==="dc"?(x.pages?x.pages+" Seite"+(x.pages===1?"":"n"):(x.link?"Link":"ohne Anhang")):"",dkDate(x.t)].filter(Boolean).join(" · ");
    if(x.team) meta+=" · "+x.team;
    return '<button type="button" class="dkt" data-dk="'+x.kind+'" data-id="'+esc(x.id)+'"><span class="dkimg">'+(x.thumb?'<img alt="" src="'+x.thumb+'">':'<span class="dkph" aria-hidden="true">'+(x.kind==="dc"?"PDF":"PLAN")+'</span>')+'</span><span class="dkn">'+esc(x.title)+'</span><span class="dkm">'+esc(meta)+'</span></button>';
  }).join(""):'<div class="empty">'+(dk.q?"Nichts gefunden.":"Noch keine Dokumente. Tippe auf „+ PDF oder Foto“ oder zieh eine Datei (z. B. einen PDF-Anhang aus Outlook) einfach in das BauLog-Fenster. Sie erscheint danach auf allen deinen Geräten und im Teams-Ordner.")+'</div>';
  it.filter(function(x){return x.kind==="dc"}).forEach(function(x){
    var dd=dkDocs(pr).filter(function(q){return q.id===x.id})[0]; if(!dd) return;
    rmDocGet("d|"+pr+"|"+x.id).then(function(r){
      var have=!!(r&&r.pages&&r.pages.length), st=dkStatus(pr,dd,have), t=document.querySelector('#dkGrid [data-dk="dc"][data-id="'+x.id+'"]'); if(!t||t.querySelector(".dkst")) return;
      var sp=document.createElement("span"); sp.className="dkst dkst-"+st.k; sp.textContent=st.t; t.appendChild(sp);
    });
  });
  it.filter(function(x){return x.kind==="dc"&&x.pages}).forEach(function(x){
    dkThumb(pr,x.id).then(function(u){ if(!u) return; var b=document.querySelector('#dkGrid [data-dk="dc"][data-id="'+x.id+'"] .dkimg'); if(b) b.innerHTML='<img alt="" src="'+u+'">' });
  });
}
function dkOpen(){
  if(!S.project){ toast("Bitte zuerst ein Projekt wählen."); return }
  $("doks").hidden=false; dk.thumbs={}; dkRender();
  if(typeof sySync==="function") sySync(true);   /* Anhänge anderer Geräte gleich holen */
}
function dkClose(){ $("doks").hidden=true; dkViewClose() }
function dkView(id){
  var pr=S.project, d=dkDocs(pr).filter(function(x){return x.id===id})[0]; if(!d) return;
  dk.open=id; $("dkvName").value=d.n||""; $("dkvNote").value=d.nt||""; $("dkvSt").textContent=""; $("dkView").hidden=false;
  $("dkvBody").innerHTML='<div class="help">Wird geladen …</div>';
  rmDocGet("d|"+pr+"|"+id).then(function(r){
    if(dk.open!==id) return;
    var h=(r&&r.pages&&r.pages.length)?('<div id="dkvPages">'+r.pages.map(function(pg,i){ return '<img class="dkpage" alt="Seite '+(i+1)+'" src="'+pg.u+'" data-zoom="'+(dkZoomV()>100?"1":"0")+'" style="width:'+dkZoomV()+'%">' }).join("")+'</div>'):'<div class="help">Zu diesem Dokument ist hier noch keine Datei vorhanden.'+(d.at?' Sie wird gerade von einem anderen Gerät geholt, bitte gleich nochmal öffnen.':'')+'</div>';
    var have=!!(r&&r.pages&&r.pages.length), st=dkStatus(pr,d,have), key="d|"+pr+"|"+id;
    var bt=(d.at||have)?(have?'<button type="button" class="small" id="dkvOn">Nur online halten (Speicher freigeben)</button>':'<button type="button" class="small primary" id="dkvOff">Für offline laden</button>'):"";
    var zb=have?'<span class="dkz"><button type="button" class="small" data-dkz="-" aria-label="Verkleinern">−</button><span id="dkvZv">'+dkZoomV()+' %</span><button type="button" class="small" data-dkz="+" aria-label="Vergrößern">+</button><button type="button" class="small" data-dkz="0">Einpassen</button></span>':"";
    h='<div class="dkvbar"><span class="dkst dkst-'+st.k+'">'+esc(st.t)+'</span> '+bt+zb+'</div>'+h;
    if(d.tf) h='<p class="help">Original liegt in Teams im Ordner „'+esc(d.tf.o)+'“.</p>'+h;
    if(d.u) h='<p><a href="'+esc(d.u)+'" target="_blank" rel="noopener noreferrer">Original in SharePoint öffnen</a></p>'+h;
    $("dkvBody").innerHTML=h;
  });
}
function dkSaveMeta(){
  var pr=S.project, d=dkDocs(pr).filter(function(x){return x.id===dk.open})[0]; if(!d) return;
  var n=$("dkvName").value.trim().replace(/\s+/g," ").slice(0,120);
  if(!n){ $("dkvSt").textContent="Bitte einen Namen eingeben."; return }
  d.n=n; d.nt=$("dkvNote").value.slice(0,4000); d.m=Date.now();
  pjSet(pr,"dc",d); $("dkvSt").textContent="Gespeichert "+new Date().toLocaleTimeString("de-DE",{hour:"2-digit",minute:"2-digit"});
  dkRender(); if(typeof sySync==="function") setTimeout(function(){ sySync(true) },300);
}
/* Zoom: ein Faktor für alle Seiten des Dokuments, bleibt beim Blättern und beim Öffnen anderer Dokumente erhalten */
var DK_ZOOMS=[100,150,200,300,400];
function dkZoomV(){ return DK_ZOOMS.indexOf(dk.zoom)>=0?dk.zoom:100 }
function dkSetZoom(z){
  z=DK_ZOOMS.indexOf(z)>=0?z:100; var sc=$("dkvPages"), sh=document.querySelector("#dkView .dksheet");
  var rx=sc&&sc.scrollWidth?(sc.scrollLeft+sc.clientWidth/2)/sc.scrollWidth:0.5, ry=sh&&sh.scrollHeight?(sh.scrollTop+sh.clientHeight/2)/sh.scrollHeight:0;
  dk.zoom=z; [].forEach.call(document.querySelectorAll("#dkvPages .dkpage"),function(im){ im.style.width=z+"%"; im.setAttribute("data-zoom",z>100?"1":"0") });
  var v=$("dkvZv"); if(v) v.textContent=z+" %";
  if(sc) sc.scrollLeft=Math.max(0,rx*sc.scrollWidth-sc.clientWidth/2);
  if(sh) sh.scrollTop=Math.max(0,ry*sh.scrollHeight-sh.clientHeight/2);
}
function dkViewClose(){ dk.open=null; if($("dkView")) $("dkView").hidden=true }
function dkUpload(file){
  var pr=S.project; if(!pr||!file) return;
  if(/pdf/i.test(file.type||"")||/\.pdf$/i.test(file.name||"")||/^image\//.test(file.type||"")){} else { toast("Bitte ein PDF oder ein Foto wählen."); return }
  var it={id:rmId("dc"),k:"Dokument",n:(file.name||"Dokument").replace(/\.[^.]+$/,"").slice(0,120),t:Date.now(),at:0};
  toast("„"+it.n+"“ wird gelesen …");
  return rmFilePages(file,function(i,n){ if(n>6) toast("Lese Seite "+i+" von "+n+" …") }).then(function(pages){
    return rmDocPut("d|"+pr+"|"+it.id,pages).then(function(){ it.at=pages.length; pjSet(pr,"dc",it); dkRender(); toast(pages.length+" Seite(n) gespeichert, wird für alle Geräte gesichert …"); if(typeof sySync==="function") setTimeout(function(){ sySync(true) },300); return dkKeepOriginal(pr,it.id,file,it.n,pages) }).then(function(){ dkRender() });
  }).catch(function(e){ toast("Die Datei konnte nicht gelesen werden: "+(e&&e.message||e)) });
}

(function(){
  /* Knopf in der Seitenleiste (Handy: im Menü „Mehr“) */
  var pb=$("notesBtn")||$("plansBtn");
  if(pb){ var b=document.createElement("button"); b.id="dokBtn"; b.type="button"; b.setAttribute("aria-label","Dokumente und Pläne"); b.innerHTML="<span>Dokumente</span>"; pb.parentNode.insertBefore(b,pb) }
  try{ V6_MORE.unshift(["dokBtn","Dokumente und Pläne","--i-docs"]); V6_TITLE.dokBtn="Dokumente" }catch(e){}
  try{ NAV_PANELS.push(["doks","dokBtn"]) }catch(e){}
  try{ if(typeof v6Labels==="function") v6Labels() }catch(e){}
  var ed=document.createElement("div"); ed.className="editor"; ed.id="doks"; ed.hidden=true;
  ed.innerHTML='<div class="edtop"><button id="dkClose" type="button">Schließen</button><strong id="dkTitle" style="flex:1;text-align:center;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"></strong>'+
    '<label class="btnlbl primary" for="dkFile">+ PDF oder Foto</label><input type="file" id="dkFile" accept="image/*,application/pdf,.pdf" multiple hidden></div>'+
    '<div class="edtools dktools"><input type="search" id="dkQ" placeholder="Suchen …" aria-label="Dokumente durchsuchen" autocomplete="off">'+
    '<select id="dkOrd" aria-label="Teams-Ordner für neue Dokumente"><option value="">Teams-Ordner: automatisch</option>'+DK_ORD.map(function(o){return '<option>'+esc(o)+'</option>'}).join("")+'</select><button type="button" class="small" data-dkf="all">Alle</button><button type="button" class="small" data-dkf="dc">Dokumente</button><button type="button" class="small" data-dkf="plan">Pläne</button></div>'+
    '<div class="dkgrid" id="dkGrid"></div>';
  document.body.appendChild(ed);
  var mv=document.createElement("div"); mv.className="modal"; mv.id="dkView"; mv.hidden=true;
  mv.innerHTML='<div class="sheet dksheet"><div class="row" style="align-items:center"><input id="dkvName" type="text" maxlength="120" aria-label="Name des Dokuments" style="flex:1;font-weight:700"><button type="button" class="small" id="dkvEdit">Weitere Angaben</button><button type="button" class="primary small" id="dkvClose">Schließen</button></div><div id="dkvBody"></div><label class="help" for="dkvNote">Notiz zum Dokument</label><textarea id="dkvNote" rows="4" maxlength="4000" placeholder="z. B. Stand, Absprache, Hinweis …"></textarea><div class="row" style="align-items:center"><button type="button" class="primary small" id="dkvSave">Name und Notiz speichern</button><span id="dkvSt" class="help" role="status"></span></div></div>';
  document.body.appendChild(mv);

  $("dokBtn")&&$("dokBtn").addEventListener("click",dkOpen);
  $("dkClose").addEventListener("click",dkClose);
  $("dkvClose").addEventListener("click",dkViewClose);
  $("dkvSave").addEventListener("click",dkSaveMeta);
  $("dkvBody").addEventListener("click",function(e){
    var pr=S.project, id=dk.open, key="d|"+pr+"|"+id;
    if(e.target.id==="dkvOn"){ dkSetOnline(key,true); rmDocDel(key).then(function(){ delete dk.thumbs[pr+"|"+id]; dkView(id); dkRender(); toast("Nur noch online: Speicher auf diesem Gerät ist frei.") }); return }
    if(e.target.id==="dkvOff"){
      if(navigator.onLine===false){ toast("Zum Laden brauchst du Internet."); return }
      dkSetOnline(key,false); e.target.disabled=true; e.target.textContent="Wird geladen …";
      (typeof shDownAtt==="function"?shDownAtt(pr):Promise.resolve()).then(function(){ dkView(id); dkRender() },function(){ toast("Laden hat nicht geklappt."); dkView(id) }); return }
    var zb=e.target.closest("[data-dkz]"); if(zb){ var a=zb.getAttribute("data-dkz"), i=DK_ZOOMS.indexOf(dkZoomV()); dkSetZoom(a==="0"?100:DK_ZOOMS[Math.max(0,Math.min(DK_ZOOMS.length-1,i+(a==="+"?1:-1)))]); return }
    if(e.target.closest(".dkpage")) dkSetZoom(dkZoomV()>100?100:200) });
  $("dkvEdit").addEventListener("click",function(){ dkViewClose(); dkClose(); if(typeof pjOpen==="function") pjOpen("dc") });
  $("dkQ").addEventListener("input",function(){ dk.q=this.value; dkRender() });
  $("dkFile").addEventListener("change",function(){ var fs=[].slice.call(this.files||[]); this.value=""; fs.reduce(function(ch,f){ return ch.then(function(){ return dkUpload(f) }) },Promise.resolve()) });
  ed.addEventListener("click",function(e){
    var f=e.target.closest("[data-dkf]"); if(f){ dk.f=f.getAttribute("data-dkf"); dkRender(); return }
    var t=e.target.closest(".dkt"); if(!t) return;
    var id=t.getAttribute("data-id");
    if(t.getAttribute("data-dk")==="plan"){ var p=typeof plById==="function"?plById(id):null; if(!p) return; dkClose(); $("plans").hidden=false; try{ plRender() }catch(e2){} plView(p) }
    else dkView(id);
  });
  /* Esc schließt zuerst die Ansicht, dann die Übersicht (auch für die Navigation „alles schließen“) */
  document.addEventListener("keydown",function(e){
    if(e.key!=="Escape") return;
    if(!$("dkView").hidden){ dkViewClose(); e.stopImmediatePropagation(); return }
    if(!$("doks").hidden){ dkClose(); e.stopImmediatePropagation(); return }
  },true);
  /* Drag & Drop: Datei (z. B. PDF-Anhang aus Outlook) irgendwo in BauLog loslassen -> Dokument zum aktuellen Projekt.
     Im offenen Fenster „Pläne“ gilt dessen eigene Ablage (als Plan). */
  var ov=document.createElement("div"); ov.id="dkDrop"; ov.hidden=true; ov.innerHTML='<div class="dkdropin"><b>Hier loslassen</b><span id="dkDropT"></span></div>'; document.body.appendChild(ov);
  var dragN=0;
  function hasFiles(e){ var t=e.dataTransfer&&e.dataTransfer.types; return !!t&&Array.prototype.indexOf.call(t,"Files")>=0 }
  function inPlans(e){ var p=$("plans"); return p&&!p.hidden&&p.contains(e.target)&&$("planView").hidden }
  function show(on){ ov.hidden=!on; if(on) $("dkDropT").textContent=S.project?"PDF oder Foto wird als Dokument zu „"+S.project+"“ abgelegt":"Bitte zuerst ein Projekt wählen" }
  document.addEventListener("dragenter",function(e){ if(!hasFiles(e)||inPlans(e)) return; dragN++; show(true) });
  document.addEventListener("dragleave",function(e){ if(!hasFiles(e)) return; dragN=Math.max(0,dragN-1); if(!dragN) show(false) });
  document.addEventListener("dragover",function(e){ if(!hasFiles(e)||inPlans(e)) return; e.preventDefault(); e.dataTransfer.dropEffect=S.project?"copy":"none" });
  window.addEventListener("drop",function(){ dragN=0; show(false) },true);   /* auch wenn ein anderer Teil die Ablage übernimmt */
  document.addEventListener("drop",function(e){
    dragN=0; show(false);
    if(e.defaultPrevented||inPlans(e)) return;
    var dt=e.dataTransfer; if(!dt) return;
    var fs=Array.prototype.slice.call(dt.files||[]);
    if(!fs.length){
      if(Array.prototype.indexOf.call(dt.types||[],"text/uri-list")>=0||Array.prototype.indexOf.call(dt.types||[],"text/plain")>=0){ e.preventDefault(); toast("Hier kam keine Datei an. Aus Outlook im Browser bitte den Anhang erst herunterladen und dann hineinziehen, aus der Outlook-App geht es direkt.") }
      return;
    }
    e.preventDefault();
    if(window.eAblage&&$("doks").hidden&&eAblage(fs,"")) return;
    if(!S.project){ toast("Bitte zuerst ein Projekt wählen."); return }
    var ok=fs.filter(function(f){ return /^image\//i.test(f.type||"")||/pdf/i.test(f.type||"")||/\.(pdf|png|jpe?g|webp|heic)$/i.test(f.name||"") });
    if(!ok.length){ toast("Bitte ein PDF oder ein Foto hineinziehen (Word, Excel und Mails gehen hier nicht)."); return }
    if(ok.length<fs.length) toast((fs.length-ok.length)+" Datei(en) übersprungen: nur PDF und Fotos.");
    if($("doks").hidden) dkOpen();
    ok.reduce(function(ch,f){ return ch.then(function(){ return dkUpload(f) }) },Promise.resolve());
  });
  setInterval(function(){ if(document.visibilityState!=="hidden") dkTfPump() },60000);
  window.addEventListener("online",function(){ setTimeout(dkTfPump,3000) }); setTimeout(dkTfPump,8000);
  /* Projektwechsel / neue Daten von anderen Geräten */
  document.addEventListener("visibilitychange",function(){ if(document.visibilityState==="visible") dkRender() });
  setInterval(function(){ if(!$("doks").hidden&&document.visibilityState==="visible"){
    var it=dkItems(), pr=S.project, miss=it.some(function(x){ return x.kind==="dc"&&x.pages&&!dk.thumbs[pr+"|"+x.id] }), n=it.length, h=$("dkGrid").getAttribute("data-n");
    if(String(n)!==h||miss){ $("dkGrid").setAttribute("data-n",n); dkRender() } } },5000);
})();
