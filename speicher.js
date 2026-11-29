"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Speicher und Aufräumen (Reiter „Speicher“ in der Übersicht).
   Zeigt, was auf dem Gerät und im Teams-Ordner liegt, und entfernt nur, was sicher entbehrlich ist:
   - Anhänge ohne zugehörigen Eintrag (Waisen)
   - Teams-Kopien (jederzeit neu ladbar)
   - alte Versionen der von der App selbst angelegten Dateien (Aufgaben_rN, Zeit_rN, Grundriss_…_rN, Pins, Anhang-Teile)
   Fotos, Protokolle, PDFs, DXF und alles andere fasst die App nicht an. */

var SP={res:null,busy:false,msg:"",tm:null,tmBusy:false};
var SP_KEEP=3;   // neueste Versionen, die immer bleiben

function spSize(v,d){
  d=d||0; if(v==null||d>5) return 0;
  if(typeof v==="string") return v.length;
  if(typeof Blob!=="undefined"&&v instanceof Blob) return v.size;
  if(v&&v.byteLength!=null) return v.byteLength;
  if(Array.isArray(v)){ var s=0; for(var i=0;i<v.length;i++) s+=spSize(v[i],d+1); return s }
  if(typeof v==="object"){ var t=0; Object.keys(v).forEach(function(k){ t+=spSize(v[k],d+1) }); return t }
  return 8;
}
function spScanStore(name,fn){
  return openDB().then(function(db){ return new Promise(function(res){
    var tx; try{ tx=db.transaction(name) }catch(e){ res(); return }
    var rq=tx.objectStore(name).openCursor();
    rq.onsuccess=function(){ var c=rq.result; if(!c){ res(); return } try{ fn(c.value,c.key) }catch(e){} c.continue() };
    rq.onerror=function(){ res() };
  }) });
}
/* Ist ein Anhang-Schlüssel noch zugehörig? */
function spDocOk(key){
  var a=key.split("|"), k=a[0], pr=a[1];
  try{
    var p=pjGet(pr);
    if(k==="d") return pjLive(p,"dc").some(function(x){return x.id===a[2]});
    if(k==="r"){ var r=pjLive(p,"rm").filter(function(x){return x.id===a[2]})[0]; return !!r&&(r.im||[]).some(function(im){return im.id===a[3]}) }
    if(k==="x") return pjLive(p,"ax").some(function(x){return x.id===a[2]});
  }catch(e){ return true }
  return true;
}
function spScan(){
  var R={photos:{n:0,sz:0,up:0,upSz:0},notes:{n:0,sz:0},plans:{n:0,sz:0},floors:{n:0,sz:0},snap:{n:0,sz:0},docs:{d:0,r:0,x:0,t:0},orph:{n:0,sz:0,keys:[]},tf:{n:0,sz:0,keys:[]},ls:0};
  (S.photos||[]).forEach(function(p){ var z=(p.blob?p.blob.size:0)+(p.annBlob?p.annBlob.size:0); R.photos.n++; R.photos.sz+=z; try{ if(photoState(p)==="u"){ R.photos.up++; R.photos.upSz+=z } }catch(e){} });
  try{ for(var i=0;i<localStorage.length;i++){ var k=localStorage.key(i); R.ls+=(k.length+(localStorage.getItem(k)||"").length)*2 } }catch(e){}
  return Promise.all([
    spScanStore("notes",function(v){ R.notes.n++; R.notes.sz+=spSize(v) }),
    spScanStore("plans",function(v){ R.plans.n++; R.plans.sz+=spSize(v) }),
    spScanStore("floors",function(v){ R.floors.n++; R.floors.sz+=spSize(v) }),
    spScanStore("snap",function(v){ if(v&&v.id==="alive") return; R.snap.n++; R.snap.sz+=spSize(v) }),
    spScanStore("docs",function(v,key){
      key=String(key); var z=spSize(v), t=key.charAt(0); if(R.docs[t]!=null) R.docs[t]+=z;
      if(t==="t"){ R.tf.n++; R.tf.sz+=z; R.tf.keys.push(key) }
      else if((t==="d"||t==="r"||t==="x")&&!spDocOk(key)){ R.orph.n++; R.orph.sz+=z; R.orph.keys.push(key) }
    })
  ]).then(function(){ return R });
}

/* ---------- Teams: überholte Versionen ---------- */
/* Gruppiert Dateien der App nach Dokument; „old“ sind alle Versionen außerhalb der neuesten keep. */
function spGroups(files){
  var g={};
  function add(key,label,ver,keep,f){ var x=g[key]||(g[key]={key:key,label:label,keep:keep,vers:{}}); (x.vers[ver]=x.vers[ver]||[]).push(f) }
  (files||[]).forEach(function(f){
    var n=f.name||"",m;
    if((m=/^Aufgaben_r(\d+)\.json$/.exec(n))) return add("Aufgaben","Aufgaben, Termine, Projektdaten",+m[1],SP_KEEP,f);
    if((m=/^Zeit_r(\d+)\.json$/.exec(n))) return add("Zeit","Zeiterfassung (verschlüsselt)",+m[1],SP_KEEP,f);
    if((m=/^IT_r(\d+)\.json$/.exec(n))) return add("IT","IT & Technik (verschlüsselt)",+m[1],SP_KEEP,f);
    if((m=/^Grundriss_.*_([a-z0-9]{6})_r(\d+)\.json$/.exec(n))) return add("G"+m[1],"Grundriss "+m[1],+m[2],SP_KEEP,f);
    if((m=/^Grundriss_([a-z0-9]{6})_bg(\d+)\.(jpg|png)$/.exec(n))) return add("B"+m[1],"Grundriss-Hintergrund "+m[1],+m[2],2,f);
    if((m=/^(Plan_.*_([a-z0-9]{6}))_pins_r(\d+)\.json$/.exec(n))) return add("P"+m[2],"Pins zu Plan "+m[2],+m[3],SP_KEEP,f);
    if((m=/^Anhang_(.+)_([0-9a-z]+)_s\d+of\d+\.json$/.exec(n))) return add("A"+m[1],"Anhang "+m[1],parseInt(m[2],36),1,f);
  });
  return Object.keys(g).sort().map(function(k){
    var x=g[k], vs=Object.keys(x.vers).map(Number).sort(function(a,b){return b-a}), keepV=vs.slice(0,x.keep), old=[], all=0;
    vs.forEach(function(v){ x.vers[v].forEach(function(f){ all++; if(keepV.indexOf(v)<0) old.push(f) }) });
    return {key:x.key,label:x.label,total:all,versions:vs.length,old:old};
  });
}
function spTeamScan(){
  var pr=S.project; if(!pr) return Promise.reject(new Error("Bitte zuerst ein Projekt wählen."));
  if(!getCfg()||!getCfg().listUrl) return Promise.reject(new Error("Der Abfrage-Flow ist nicht eingerichtet."));
  if(!online()) return Promise.reject(new Error("Offline."));
  var P=projForFlow(pr), out=[];
  return [PLAN_AREA,TK_AREA].reduce(function(ch,area){ return ch.then(function(){
    return remCall({action:"files",project:P,location:"",area:area}).then(function(j){ return (j&&j.files)||[] },function(e){ if(e&&e.code===404) return []; throw e }).then(function(fl){ fl.forEach(function(f){ out.push({name:f.name,size:f.size,area:area}) }) });
  }) },Promise.resolve()).then(function(){ return {groups:spGroups(out),files:out} });
}
function spTeamDelete(old){
  var P=projForFlow(S.project), i=0, ok=0, fail="";
  return (function next(){
    if(i>=old.length||fail) return {ok:ok,fail:fail,left:old.length-i};
    var f=old[i++];
    return remCall({action:"delete",project:P,location:"",area:f.area,filename:f.name}).then(function(){ ok++ },function(e){ if(e&&e.code===404){ ok++; return } fail="Der Flow hat das Löschen nicht ausgeführt ("+((e&&e.message)||"Fehler")+"). Prüfe, ob die Aktion „delete“ im Flow eingebaut ist."; }).then(next);
  })();
}

/* ---------- Oberfläche ---------- */
function spRow(t,v,sub){ return '<div class="rmc"><div class="row" style="justify-content:space-between;gap:8px"><b>'+t+'</b><span>'+v+'</span></div>'+(sub?'<div class="help" style="margin:2px 0 0">'+sub+'</div>':'')+'</div>' }
function spTab(){
  var R=SP.res, h='<div class="help" style="margin:0 0 10px">Hier siehst du, was BauLog speichert, und was sich sicher aufräumen lässt. Fotos, Protokolle, PDFs und alles, was du selbst abgelegt hast, fasst die App nicht an.</div>';
  h+='<div class="acts"><button type="button" class="primary" data-sp="scan">'+(SP.busy?"Prüfe …":"Speicher prüfen")+'</button></div>';
  h+='<div id="spMsg" class="help" role="status" style="min-height:20px;margin:6px 0">'+esc(SP.msg)+'</div>';
  if(R){
    var tot=R.photos.sz+R.notes.sz+R.plans.sz+R.floors.sz+R.snap.sz+R.docs.d+R.docs.r+R.docs.x+R.docs.t+R.ls;
    h+='<h3 style="margin:10px 0 6px">Auf diesem Gerät (zusammen etwa '+mb(tot)+')</h3>';
    h+=spRow("Fotos",mb(R.photos.sz),R.photos.n+" Fotos, davon "+R.photos.up+" vollständig hochgeladen ("+mb(R.photos.upSz)+"). Löschen unter Optionen → „Hochgeladene Fotos vom Gerät löschen“; in Teams bleiben sie.");
    h+=spRow("Notizen",mb(R.notes.sz),R.notes.n+" Notizen");
    h+=spRow("Pläne",mb(R.plans.sz),R.plans.n+" Pläne");
    h+=spRow("Grundrisse",mb(R.floors.sz),R.floors.n+" Grundrisse");
    h+=spRow("Dokument-Anhänge, Raumbilder, Ausschnitte",mb(R.docs.d+R.docs.r+R.docs.x),"Nur auf diesem Gerät und in der Sicherung.");
    h+=spRow("Teams-Kopien (geladene Dateien)",mb(R.docs.t),R.tf.n+" Dateien, jederzeit neu aus Teams ladbar.");
    h+=spRow("Gerätesicherungen",mb(R.snap.sz),R.snap.n+" Stände; die App räumt sie selbst auf (6 neueste plus je Tag 14 Tage).");
    h+=spRow("Einstellungen und Projektdaten",mb(R.ls),"Browser-Speicher (Obergrenze etwa 5 MB).");
    h+='<h3 style="margin:14px 0 6px">Sicher entfernbar</h3>';
    h+=spRow("Anhänge ohne zugehörigen Eintrag",R.orph.n+" ("+mb(R.orph.sz)+")",R.orph.n?"Der Eintrag wurde gelöscht, die Datei ist übrig geblieben. Sie ist nirgends mehr sichtbar.":"Nichts übrig.")+(R.orph.n?'<div class="acts"><button type="button" data-sp="orph">'+(SP.sure==="orph"?"Wirklich "+R.orph.n+" entfernen?":"Diese entfernen")+'</button></div>':"");
    h+=spRow("Teams-Kopien",R.tf.n+" ("+mb(R.tf.sz)+")",R.tf.n?"Wieder ladbar im Reiter „Teams-Dateien“.":"Keine geladen.")+(R.tf.n?'<div class="acts"><button type="button" data-sp="tf">'+(SP.sure==="tf"?"Wirklich entfernen?":"Kopien entfernen")+'</button></div>':"");
  }
  h+='<h3 style="margin:14px 0 6px">Alte Versionen im Teams-Ordner</h3><div class="help" style="margin:0 0 8px">Jede Änderung legt eine neue Revision an (Aufgaben_rN, Grundriss_…_rN und so weiter), weil der Flow nichts überschreibt. Behalten werden immer die neuesten '+SP_KEEP+' je Dokument. Das Löschen im Team braucht eine Erweiterung des Flows; ohne sie kopierst du die Liste und räumst in Teams selbst auf.</div>';
  h+='<div class="acts"><button type="button" data-sp="tscan">'+(SP.tmBusy?"Prüfe …":"Projekt „"+esc(S.project||"–")+"“ prüfen")+'</button></div>';
  if(SP.tm){
    var T=SP.tm, nOld=0; T.groups.forEach(function(g){ nOld+=g.old.length });
    h+=T.groups.length?T.groups.map(function(g){ return spRow(esc(g.label),g.old.length?g.old.length+" überholt":"nichts",g.versions+" Versionen ("+g.total+" Dateien), die neuesten bleiben.") }).join(""):'<div class="help">Keine Versionsdateien der App gefunden.</div>';
    if(nOld){
      h+='<div class="acts"><button type="button" data-sp="tcopy">Liste der überholten Dateien kopieren</button></div>';
      h+='<label class="chk" style="margin:8px 0"><input type="checkbox" id="spFlowDel"'+(store.get("bf_flowdel",false)?" checked":"")+'><span>Mein Flow kann Dateien löschen (Aktion „delete“ ist eingebaut)</span></label>';
      if(store.get("bf_flowdel",false)) h+='<div class="acts"><button type="button" class="danger" data-sp="tdel">'+(SP.sure==="tdel"?"Wirklich "+nOld+" Dateien in Teams löschen?":nOld+" überholte Dateien in Teams löschen")+'</button></div>';
    } else h+='<div class="help" style="margin-top:6px">Hier gibt es nichts aufzuräumen.</div>';
  }
  return h;
}
function spSet(m){ SP.msg=m||""; var e=$("spMsg"); if(e) e.textContent=SP.msg }
function spHandle(a){
  if(a==="scan"){ if(SP.busy) return; SP.busy=true; spSet("Prüfe den Speicher …"); ovRender(); spScan().then(function(R){ SP.res=R; SP.busy=false; SP.msg=""; ovRender() },function(){ SP.busy=false; spSet("Prüfung nicht möglich."); ovRender() }); return }
  if(a==="orph"||a==="tf"){
    if(SP.sure!==a){ SP.sure=a; ovRender(); return }
    SP.sure=""; var keys=a==="orph"?SP.res.orph.keys:SP.res.tf.keys, n=keys.length;
    dbWriteS("docs",function(st){ keys.forEach(function(k){ st.delete(k) }) }).then(function(){ if(a==="tf"&&window.tf) tf.have={}; return spScan() }).then(function(R){ SP.res=R; SP.msg=n+" Datei(en) entfernt."; ovRender() },function(){ spSet("Entfernen fehlgeschlagen.") });
    return;
  }
  if(a==="tscan"){ if(SP.tmBusy) return; SP.tmBusy=true; SP.tm=null; spSet("Lese Dateiliste aus Teams …"); ovRender(); spTeamScan().then(function(T){ SP.tm=T; SP.tmBusy=false; SP.msg=""; ovRender() },function(e){ SP.tmBusy=false; SP.msg=e.message||"Nicht möglich."; ovRender() }); return }
  if(a==="tcopy"){ var names=[]; SP.tm.groups.forEach(function(g){ g.old.forEach(function(f){ names.push(S.project+"/"+f.area+"/"+f.name) }) }); rmCopy(names.join("\n")); return }
  if(a==="tdel"){
    if(SP.sure!=="tdel"){ SP.sure="tdel"; ovRender(); return }
    SP.sure=""; var old=[]; SP.tm.groups.forEach(function(g){ g.old.forEach(function(f){ old.push(f) }) });
    spSet("Lösche "+old.length+" Dateien …");
    spTeamDelete(old).then(function(r){ SP.msg=r.fail?("Abgebrochen nach "+r.ok+" gelöschten: "+r.fail):(r.ok+" überholte Dateien in Teams gelöscht."); return spTeamScan().then(function(T){ SP.tm=T; ovRender() },function(){ ovRender() }) });
  }
}
OV_EXT.spei=spTab;
OV_TABS.push(["spei","Speicher"]);
document.addEventListener("click",function(e){
  var b=e.target.closest("[data-sp]"); if(!b||!$("ovBody").contains(b)) return; spHandle(b.getAttribute("data-sp"));
});
document.addEventListener("change",function(e){ if(e.target&&e.target.id==="spFlowDel"){ store.set("bf_flowdel",!!e.target.checked); ovRender() } });
