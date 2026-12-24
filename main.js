"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Ereignisse, Einstellungen, Start (klassisches Skript, gemeinsamer Scope mit den anderen Dateien) */
/* ---------- Ereignisse ---------- */
function chooseLoc(l){S.loc=l;store.set("bf_loc",l);renderChips();renderList()}
$("chips").addEventListener("click",function(e){
  var b=e.target.closest("button"); if(!b) return;
  if(b.id==="plusLoc"){$("newLocRow").classList.add("open");$("newLocName").focus();return}
  chooseLoc(b.getAttribute("data-loc"));
});
$("liveChips").addEventListener("click",function(e){var b=e.target.closest("button");if(b)chooseLoc(b.getAttribute("data-loc"))});
function addLoc(){
  var v=$("newLocName").value.trim().slice(0,60); if(!v) return;
  v=safeName(v,60);                          // gleicher Name in App und Teams-Ordner
  if(allLocs().indexOf(v)<0){S.custom.push(v);store.set("bf_custom",S.custom)}
  if(S.project) ortQueue(S.project,v);       // Ordner im Kanal anlegen (auch offline vorgemerkt)
  $("newLocName").value=""; $("newLocRow").classList.remove("open"); chooseLoc(v);
}
$("newLocOk").addEventListener("click",addLoc);
$("newLocName").addEventListener("keydown",function(e){if(e.key==="Enter")addLoc()});
$("cam").addEventListener("change",function(e){addFiles(e.target.files);e.target.value=""});
$("lib").addEventListener("change",function(e){addFiles(e.target.files);e.target.value=""});
$("liveBtn").addEventListener("click",openLive);
$("liveDone").addEventListener("click",closeLive);
$("shutter").addEventListener("click",shoot);
$("list").addEventListener("click",function(e){
  if(suppressClick){suppressClick=false;e.preventDefault();return}
  var b=e.target.closest(".ph"); if(!b) return;
  var id=b.getAttribute("data-id"), p=S.photos.filter(function(x){return x.id===id})[0];
  if(p) openModal(p);
});
$("mSave").addEventListener("click",saveModal);
$("mCancel").addEventListener("click",closeModal);
$("mDel").addEventListener("click",deleteCur);
$("mDelTeam").addEventListener("click",deleteTeam);
$("mDims").addEventListener("click",openEditor);
$("modal").addEventListener("click",function(e){if(e.target===$("modal"))closeModal()});
$("netToggle").addEventListener("click",function(){S.simOffline=!S.simOffline;renderStatus();if(online())pump()});
$("retryBtn").addEventListener("click",function(){
  S.photos.forEach(function(p){p.fail=null;savePhoto(p)}); S.notes.forEach(function(n){n.fail=null;saveNote(n)}); extraRetry(); S.authFail=false; S.retryMs=15000; renderStatus(); renderList(); pump();
});
window.addEventListener("online",function(){S.retryMs=15000;renderStatus();pump();refreshList();tkSync(false)});
window.addEventListener("offline",renderStatus);
document.addEventListener("visibilitychange",function(){pump()});   // auch beim Wegwechseln: gesammelte Änderungen sofort senden
document.addEventListener("keydown",function(e){
  if(e.key!=="Escape") return;
  if(!$("symM").hidden){$("symClose").click();return}
  if(!$("flTplM").hidden){$("flTplClose").click();return}
  if(!$("schEdit").hidden){schCloseEdit();return}
  if(!$("schTrM").hidden){$("schTrClose").click();return}
  if(!$("sched").hidden){$("schClose").click();return}
  if(!$("stats").hidden){$("stClose").click();return}
  if(!$("floorView").hidden){ if(fv.chain||fv.mode!=="sel"){fvMode("sel")}else{$("fvBack").click()} return }
  if(!$("floors").hidden){$("flClose").click();return}
  if(!$("tplModal").hidden){$("tplModal").hidden=true;return}
  if(!$("search").hidden){$("srClose").click();return}
  if(!$("pinModal").hidden){$("pnClose").click();return}
  if(!$("planView").hidden){$("pvBack").click();return}
  if(!$("plans").hidden){$("plClose").click();return}
  if(!$("tasks").hidden){$("tkClose").click();return}
  if(!$("ntImgModal").hidden){$("ntImgClose").click();return}
  if(!$("protPrev").hidden){$("protPrevClose").click();return}
  if(!$("protModal").hidden){$("protClose").click();return}
  if(!$("remView").hidden){$("remViewClose").click();return}
  if(!$("remModal").hidden){$("remClose").click();return}
  if(!$("noteEd").hidden){closeNote();return}
  if(!$("notes").hidden){$("notes").hidden=true;return}
  if(!$("editor").hidden){closeEditor();return}
  if(!$("settings").hidden){$("settings").hidden=true;return}
  if(!$("projModal").hidden){$("projModal").hidden=true;return}
  if(!$("modal").hidden) closeModal();
});

/* ---------- Hauptmenü (Seitenleiste / Streifen) ---------- */
var NAV_PANELS=[["notes","notesBtn"],["protModal","protBtn"],["plans","plansBtn"],["floors","floorBtn"],["tasks","tasksBtn"],["sched","schedBtn"],["stats","statBtn"],["overview","ovBtn"],["projSet","projSetBtn"],["search","searchBtn"],["settings","settingsBtn"]];
function navOpenCount(){return document.querySelectorAll(".editor:not([hidden]),.modal:not([hidden])").length}
function navMark(){
  var cur="navHome"; NAV_PANELS.forEach(function(p){ if($(p[0])&&!$(p[0]).hidden) cur=p[1] });
  if(cur==="projSetBtn"&&typeof pj!=="undefined"&&pj.itMode) cur="itBtn";   /* IT und Projekt teilen ein Fenster */
  ["navHome","itBtn"].concat(NAV_PANELS.map(function(p){return p[1]})).forEach(function(id){ var b=$(id); if(!b) return; if(id===cur) b.setAttribute("aria-current","page"); else b.removeAttribute("aria-current") });
}
new MutationObserver(navMark).observe(document.body,{subtree:true,attributes:true,attributeFilter:["hidden"]});
/* offene Fenster der Reihe nach schließen (wie die Esc-Taste), danach das gewünschte öffnen */
function navCloseAll(cb){
  var tries=0;
  (function step(){
    if(!navOpenCount()||tries++>12){ cb(); return }
    document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}));
    setTimeout(step,90);
  })();
}
$("rail").addEventListener("click",function(e){
  var b=e.target.closest("button"); if(!b) return;
  if(b.navPass){ b.navPass=false; return }
  if(b.id==="navHome"){ e.stopPropagation(); navCloseAll(function(){ window.scrollTo(0,0) }); return }
  if(b.id==="chatBtn"){ e.stopPropagation(); pjChat(); return }
  if(!navOpenCount()) return;
  e.stopPropagation();
  /* Projekt <-> IT: gleiches Fenster, direkt umschalten */
  if((b.id==="projSetBtn"||b.id==="itBtn")&&$("projSet")&&!$("projSet").hidden&&navOpenCount()===1){ pjOpen(b.id==="itBtn"?"it":undefined); navMark(); return }
  var own=NAV_PANELS.filter(function(p){return p[1]===b.id})[0];
  if(own&&$(own[0])&&!$(own[0]).hidden) return;     // ist schon offen
  navCloseAll(function(){ b.navPass=true; b.click() });
},true);
navMark();

/* Einstellungen */
$("settingsBtn").addEventListener("click",function(){
  var c=getCfg(); $("cfgListUrl").value=store.get("bf_lurl",""); $("cfgUrl").value=c?c.url:""; $("cfgKey").value=c?c.key:""; $("cfgKey").type="password"; $("cfgShow").checked=false;
  $("cfgResult").innerHTML=""; prepSettingsExtras(); $("settings").hidden=false;
});
$("cfgShow").addEventListener("change",function(e){$("cfgKey").type=e.target.checked?"text":"password"});
$("cfgClose").addEventListener("click",function(){$("settings").hidden=true});
$("cfgTest").addEventListener("click",testConnection);
$("cfgSave").addEventListener("click",function(){
  var url=$("cfgUrl").value.trim(), key=$("cfgKey").value;
  if(!urlAllowed(url)){showResult("bad","Diese Adresse ist nicht erlaubt. Erwartet wird eine Power-Automate-Adresse (https://…powerplatform.com/… oder …logic.azure.com/…).");return}
  if(key.length<16){showResult("bad","Der Schlüssel ist zu kurz. Nimm mindestens 16 Zeichen, besser 32 oder mehr.");return}
  var lu=$("cfgListUrl").value.trim();
  if(lu&&!urlAllowed(lu)){showResult("bad","Die Adresse der Projektliste ist nicht erlaubt.");return}
  store.set("bf_url",url); store.set("bf_key",key); store.set("bf_lurl",lu); S.authFail=false; S.retryMs=15000;
  showResult("ok","Gespeichert."); renderStatus(); pump(); refreshList(true);
});
$("cfgClear").addEventListener("click",function(){
  store.del("bf_url"); store.del("bf_key"); store.del("bf_lurl"); $("cfgListUrl").value=""; $("cfgUrl").value=""; $("cfgKey").value="";
  showResult("warn","Adresse und Schlüssel wurden von diesem Gerät entfernt."); renderStatus();
});


$("alerts").addEventListener("click",function(e){ if(e.target&&e.target.id==="reloadBtn") location.reload(); });
// Warnung beim Schließen, solange ein Upload läuft (Desktop-Browser; iOS zeigt sie nicht)
function flushAll(){
  try{ if(typeof ntFlush==="function") ntFlush() }catch(e){}
  var p=Promise.resolve(); try{ if(typeof fv!=="undefined"&&fv.f&&typeof fvSaveNow==="function") p=fvSaveNow() }catch(e){}
  try{ pump() }catch(e){}
  return p;
}
// Beim Schließen: erst alles sichern. Die Warnung des Browsers (Text und Knöpfe sind vom Browser fest vorgegeben) kommt nur,
// wenn wirklich etwas offen ist: ein Foto-Editor mit nicht übernommenen Änderungen oder ein laufender Upload.
window.addEventListener("beforeunload",function(e){
  flushAll(); if(window.bfNoUnload) return; var ed=$("editor")&&!$("editor").hidden;
  if(ed||(S.pumping&&unsynced().n)){ e.preventDefault(); e.returnValue=""; }
});
window.addEventListener("pagehide",function(){ flushAll() });
// Eigene Abfrage „Speichern und beenden“ (Einstellungen → Anzeige)
function quitDialog(){
  var o=document.createElement("div"); o.className="modal"; o.style.cssText="position:fixed;inset:0;z-index:200;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:16px";
  o.innerHTML='<div class="sheet" role="dialog" aria-modal="true" aria-label="Beenden" style="max-width:440px;width:100%;background:var(--surface,#fff);border-radius:14px;padding:16px"><h2 style="margin:0 0 6px">Speichern und beenden?</h2><div class="help" id="qdMsg" style="margin:0 0 12px">Alles auf diesem Gerät ist bereits gesichert. „Ja“ sendet zusätzlich noch offene Änderungen an das Team und beendet danach die App.</div><div class="acts"><button type="button" class="primary" id="qdYes">Ja, speichern</button><button type="button" id="qdNo">Nein, beenden</button><button type="button" id="qdCancel">Abbrechen</button></div></div>';
  document.body.appendChild(o);
  function done(){ try{ window.close() }catch(e){} var m=$("qdMsg"); if(m) m.textContent="Fertig. Du kannst dieses Fenster jetzt schließen."; var b=o.querySelector(".acts"); if(b) b.innerHTML='<button type="button" id="qdOk" class="primary">OK</button>'; $("qdOk").onclick=function(){ o.remove() } }
  $("qdCancel").onclick=function(){ o.remove() };
  $("qdNo").onclick=function(){ flushAll().then(done,done) };
  $("qdYes").onclick=function(){
    var m=$("qdMsg"), t0=Date.now(); o.querySelector(".acts").style.display="none"; m.textContent="Sichere ...";
    flushAll().then(function(){
      (function wait(){ var n=unsynced().n; if(!n||Date.now()-t0>25000||!online()){ if(n) m.textContent=n+" Datei(en) konnten noch nicht gesendet werden (offline oder Zeitlimit). Sie sind auf diesem Gerät gesichert und werden beim nächsten Start gesendet."; setTimeout(function(){ o.querySelector(".acts").style.display=""; done() },n?1800:200); return } m.textContent="Sende ... noch "+n+" offen"; pump(); setTimeout(wait,700) })();
    },function(){ m.textContent="Sichern nicht vollständig möglich."; o.querySelector(".acts").style.display="" });
  };
}

/* ---------- Start ---------- */
$("noteDict").addEventListener("click",function(){dictToggle($("noteDict"),$("note"),toast)});
$("mDict").addEventListener("click",function(){dictToggle($("mDict"),$("mNote"),toast)});
function init(){
  if(dictClass()){ $("noteDict").hidden=false; $("mDict").hidden=false; $("tkDict").hidden=false; }
  if(!S.projects.length){S.projects=["Mein Projekt"];store.set("bf_projects",S.projects)}
  if(S.projects.indexOf(S.project)<0&&S.plist.indexOf(S.project)<0) S.project=S.projects[0];
  if(allLocs().indexOf(S.loc)<0) S.loc=DEFAULT_LOCS[0];
  renderAll(); refreshList(); tkSync(false);
  openDB().then(dbAll).then(function(list){
    S.photos=list.sort(function(a,b){return a.time-b.time});
    // Projekte und Verortungen aus gespeicherten Fotos ergänzen
    S.photos.forEach(function(p){
      if(S.projects.indexOf(p.project)<0) S.projects.push(p.project);
      if(allLocs().indexOf(p.loc)<0&&rmLocs(p.project).indexOf(p.loc)<0) S.custom.push(p.loc);
    });
    store.set("bf_projects",S.projects); store.set("bf_custom",S.custom);
    renderAll(); pump();
  }).catch(function(){S.noDb=true;renderStatus()});
  openDB().then(function(){return dbAllS("plans")}).then(function(list){ S.plans=list.sort(function(a,b){return a.time-b.time}); renderStatus(); pump() }).catch(function(){});
  openDB().then(function(){return dbAllS("notes")}).then(function(list){
    S.notes=list.sort(function(a,b){return a.time-b.time}); renderStatus(); renderNoteList(); pump();
    var on=store.get("bf_openNote",""), n0=on&&S.notes.filter(function(x){return x.id===on&&!x.deleted})[0];
    if(n0&&n0.project===S.project){ ntRestoreBackup(n0); $("notes").hidden=false; openNote(n0); toast("Die zuletzt geöffnete Notiz wurde wieder geöffnet.") }
  }).catch(function(){});
  if(navigator.storage&&navigator.storage.persist){
    (navigator.storage.persisted?navigator.storage.persisted():Promise.resolve(false)).then(function(was){
      return was?true:navigator.storage.persist();
    }).then(function(g){S.persisted=!!g;renderStatus()}).catch(function(){});
  }
  if("serviceWorker" in navigator && (location.protocol==="https:"||location.hostname==="localhost"||location.hostname==="127.0.0.1")){
    var hadCtl=!!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener("controllerchange",function(){ if(hadCtl){S.updateReady=true;renderStatus()} hadCtl=true; });
    navigator.serviceWorker.register("sw.js").then(function(reg){
      document.addEventListener("visibilitychange",function(){if(!document.hidden) reg.update().catch(function(){})});
      setInterval(function(){reg.update().catch(function(){})},30*60*1000);
    }).catch(function(){});
  }
}
init();

