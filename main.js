"use strict";
/* Baufoto: Ereignisse, Einstellungen, Start (klassisches Skript, gemeinsamer Scope mit den anderen Dateien) */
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
  if(allLocs().indexOf(v)<0){S.custom.push(v);store.set("bf_custom",S.custom)}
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
$("mDims").addEventListener("click",openEditor);
$("modal").addEventListener("click",function(e){if(e.target===$("modal"))closeModal()});
$("netToggle").addEventListener("click",function(){S.simOffline=!S.simOffline;renderStatus();if(online())pump()});
$("retryBtn").addEventListener("click",function(){
  S.photos.forEach(function(p){p.fail=null;savePhoto(p)}); S.notes.forEach(function(n){n.fail=null;saveNote(n)}); S.authFail=false; S.retryMs=15000; renderStatus(); renderList(); pump();
});
window.addEventListener("online",function(){S.retryMs=15000;renderStatus();pump();refreshList()});
window.addEventListener("offline",renderStatus);
document.addEventListener("visibilitychange",function(){if(!document.hidden)pump()});
document.addEventListener("keydown",function(e){
  if(e.key!=="Escape") return;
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
window.addEventListener("beforeunload",function(e){ if(S.pumping&&unsynced().n){ e.preventDefault(); e.returnValue=""; } });

/* ---------- Start ---------- */
function init(){
  if(!S.projects.length){S.projects=["Mein Projekt"];store.set("bf_projects",S.projects)}
  if(S.projects.indexOf(S.project)<0&&S.plist.indexOf(S.project)<0) S.project=S.projects[0];
  if(allLocs().indexOf(S.loc)<0) S.loc=DEFAULT_LOCS[0];
  renderAll(); refreshList();
  openDB().then(dbAll).then(function(list){
    S.photos=list.sort(function(a,b){return a.time-b.time});
    // Projekte und Verortungen aus gespeicherten Fotos ergänzen
    S.photos.forEach(function(p){
      if(S.projects.indexOf(p.project)<0) S.projects.push(p.project);
      if(allLocs().indexOf(p.loc)<0) S.custom.push(p.loc);
    });
    store.set("bf_projects",S.projects); store.set("bf_custom",S.custom);
    renderAll(); pump();
  }).catch(function(){S.noDb=true;renderStatus()});
  openDB().then(function(){return dbAllS("notes")}).then(function(list){
    S.notes=list.sort(function(a,b){return a.time-b.time}); renderStatus(); renderNoteList(); pump();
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

