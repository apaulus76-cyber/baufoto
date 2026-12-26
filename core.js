"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Grundlagen: Hilfen, Zustand, Datenbank, Konfiguration (klassisches Skript, gemeinsamer Scope mit den anderen Dateien) */
var VERSION="10.16";
var DEFAULT_LOCS = ["Behandlung 1","Behandlung 2","Behandlung 3","Behandlung 4","Behandlung 5","Aufzug","Parksituation","Hygiene","Technik","Labor","Flur","Treppenhaus"];
var NOTE_AREA = "03 Notizen";
var MAX_SIDE = 2400;                 // längste Bildkante gespeichert und hochgeladen
var $ = function(id){return document.getElementById(id)};

/* ---------- Hilfen ---------- */
var store = {
  get:function(k,d){try{var v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},
  set:function(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){ if(window.shQuota) window.shQuota(k,e) }},
  del:function(k){try{localStorage.removeItem(k)}catch(e){}}
};
/* M3: Zeitgeber, der nur im Takt "fast" läuft, solange act() wahr ist; sonst prüft er nur alle "idle" ms, ob er gebraucht wird.
   Schalter je Zeitgeber: localStorage bf_<name>off=true bringt den alten festen Takt zurück. */
/* M19: Stift-Schutz. Solange der Stift aufliegt (und 1 s danach) laufen Hintergrund-Zeitgeber nicht (max. 20 s am Stück),
   damit kein Sync/Neuzeichnen einen Strich unterbricht. Schalter: bf_penpauseoff=true. */
var bfPen={down:false,at:0,since:0,off:false};
try{ bfPen.off=localStorage.getItem("bf_penpauseoff")==="true" }catch(e){}
function bfPenBusy(){ if(bfPen.off||!bfPen.at) return false; var n=Date.now(); if(bfPen.down) return n-bfPen.since<20000; return n-bfPen.at<1000 }
try{ ["pointerdown","pointermove"].forEach(function(t){ document.addEventListener(t,function(e){ if(e.pointerType!=="pen") return; if(t==="pointermove"&&!bfPen.down) return; if(t==="pointerdown"){ bfPen.down=true; bfPen.since=Date.now() } bfPen.at=Date.now() },true) });
  ["pointerup","pointercancel"].forEach(function(t){ document.addEventListener(t,function(e){ if(e.pointerType!=="pen") return; bfPen.down=false; bfPen.at=Date.now() },true) }) }catch(e){}
function bfTick(name,fn,fast,idle,act){
  var off=false; try{ off=store.get("bf_"+name+"off",false)===true }catch(e){}
  if(off){ setInterval(fn,fast); return {wake:function(){}} }
  var tm=0, busy=false;
  function loop(){ tm=0; busy=true; var a=false; try{ a=!!act() }catch(e){ a=true } var pb=false; try{ pb=bfPenBusy() }catch(e){} if(a&&!pb){ try{ fn() }catch(e){} } busy=false; tm=setTimeout(loop,pb?500:(a?fast:idle)) }
  loop();
  return {wake:function(){ if(busy) return; clearTimeout(tm); loop() }};   /* sofort prüfen, z. B. nach „Start“ (sonst bis zu "idle" ms Verzögerung) */
}
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function pad(n,l){n=String(n);while(n.length<(l||2))n="0"+n;return n}
function isoToday(){var d=new Date();return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())}   /* heutiges Datum in Ortszeit (nicht UTC) */
function stamp(d){return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())+"_"+pad(d.getHours())+pad(d.getMinutes())+pad(d.getSeconds())}
// Ordner- und Dateinamen: verbotene Zeichen ersetzen (der Flow lehnt sie ab)
function safeName(s,max){
  s = String(s==null?"":s).replace(/[\/\\:*?"<>|#%\u0000-\u001f]/g,"-").replace(/\.{2,}/g,".").replace(/^[.\s]+/,"").trim();
  if(s.length>(max||80)) s = s.slice(0,max||80).trim();
  return s || "Ohne Name";
}
var toastTimer=null;
function toast(msg){
  var t=$("toast"); t.textContent=msg; t.hidden=false;
  clearTimeout(toastTimer); toastTimer=setTimeout(function(){t.hidden=true},4500);
}

/* ---------- Zustand ---------- */
var S = {
  projects: store.get("bf_projects",[]),
  project: store.get("bf_project",null),
  plist: store.get("bf_plist",[]),
  plistTime: store.get("bf_plist_t",0),
  custom: store.get("bf_custom",[]),
  loc: store.get("bf_loc",DEFAULT_LOCS[0]),
  photos: [],
  notes: [],
  plans: [],
  persisted: null,
  updateReady: false,
  simOffline: false,
  pumping: false,
  current: null,
  retryTimer: null,
  retryMs: 15000,
  authFail: false,
  noDb: false
};
/* Eigene Angaben für Protokoll, IT-Formular und Listen (Mehr → Mein Profil). Persönliche Daten stehen nicht im Programm. */
var PROF_DEF={name:"",rolle:"",mobil:"",tel:"",mail:"",firma:"Henry Schein Dental Deutschland GmbH",str:"Dr. Emil-Brichta-Str. 5",ort:"94036 Passau",web:"www.henryschein-dental.de"};
function bfProf(){ var p=store.get("bf_profile",null)||{}, o={}; Object.keys(PROF_DEF).forEach(function(k){ o[k]=typeof p[k]==="string"?p[k]:PROF_DEF[k] }); return o }
function rmLocs(pr){
  var out=[]; try{ pjLive(pjGet(pr),"rm").forEach(function(r){ var n=String(r.n||"").trim().replace(/[.\\\/:*?"<>|#%]+/g,"-").slice(0,60); if(n&&out.indexOf(n)<0) out.push(n) }) }catch(e){}
  return out;
}
function allLocs(){ var out=rmLocs(S.project); DEFAULT_LOCS.concat(S.custom).forEach(function(l){ if(out.indexOf(l)<0) out.push(l) }); return out }

/* ---------- IndexedDB ---------- */
var dbp=null;
function openDB(){
  if(dbp) return dbp;
  dbp = new Promise(function(res,rej){
    if(!window.indexedDB){rej(new Error("no idb"));return}
    var r=indexedDB.open("baufoto",8);
    r.onupgradeneeded=function(){
      var d=r.result;
      if(!d.objectStoreNames.contains("photos")) d.createObjectStore("photos",{keyPath:"id"});
      if(!d.objectStoreNames.contains("notes")) d.createObjectStore("notes",{keyPath:"id"});
      if(!d.objectStoreNames.contains("remote")) d.createObjectStore("remote",{keyPath:"id"});
      if(!d.objectStoreNames.contains("plans")) d.createObjectStore("plans",{keyPath:"id"});
      if(!d.objectStoreNames.contains("floors")) d.createObjectStore("floors",{keyPath:"id"});
      if(!d.objectStoreNames.contains("docs")) d.createObjectStore("docs",{keyPath:"id"});
      if(!d.objectStoreNames.contains("snap")) d.createObjectStore("snap",{keyPath:"id"});
      if(!d.objectStoreNames.contains("trash")) d.createObjectStore("trash",{keyPath:"id"});
    };
    r.onblocked=function(){toast("Bitte die App in anderen Fenstern oder Tabs schließen und neu öffnen.")};
    r.onsuccess=function(){ r.result.onversionchange=function(){r.result.close()}; res(r.result)};
    r.onerror=function(){rej(r.error)};
  });
  return dbp;
}
function dbAll(){return dbAllS("photos")}
function dbAllS(store){
  return openDB().then(function(db){return new Promise(function(res,rej){
    var q=db.transaction(store).objectStore(store).getAll();
    q.onsuccess=function(){res(q.result)}; q.onerror=function(){rej(q.error)};
  })});
}
function dbWrite(fn){return dbWriteS("photos",fn)}
function dbWriteS(store,fn){
  if(S.noDb) return Promise.resolve();
  return openDB().then(function(db){return new Promise(function(res,rej){
    var t=db.transaction(store,"readwrite"); fn(t.objectStore(store));
    t.oncomplete=function(){res()}; t.onerror=function(){rej(t.error)}; t.onabort=function(){rej(t.error)};
  })});
}
function savePhoto(p){ if(p.deleted) return Promise.resolve(); return dbWrite(function(st){st.put(p)}).catch(function(){toast("Speichern auf dem Gerät ist fehlgeschlagen.")}); }
function removePhoto(id){ return dbWrite(function(st){st.delete(id)}); }
function saveNote(n){ if(n.deleted) return Promise.resolve(); return dbWriteS("notes",function(st){st.put(n)}).catch(function(){toast("Speichern der Notiz auf dem Gerät ist fehlgeschlagen.")}); }
function removeNote(id){ return dbWriteS("notes",function(st){st.delete(id)}); }
function seq(p){return p.ord!=null?p.ord:p.time}

/* ---------- Konfiguration (Flow-URL und Schlüssel) ---------- */
function getCfg(){
  var url=store.get("bf_url",""), key=store.get("bf_key","");
  return (url && key) ? {url:url,key:key,listUrl:store.get("bf_lurl","")} : null;
}
function urlAllowed(u){
  try{
    var x=new URL(u), h=x.hostname.toLowerCase();
    if(x.protocol==="http:") return h==="localhost"||h==="127.0.0.1";
    if(x.protocol!=="https:") return false;
    return /\.powerplatform\.com$/.test(h)||/\.logic\.azure\.com$/.test(h)||/\.api\.flow\.microsoft\.com$/.test(h);
  }catch(e){return false}
}


/* ---------- Diktat (Browser-Spracherkennung) in ein Textfeld ---------- */
var dictState=null;
function isIOS(){ return /iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1) }
/* Auf iPad/iPhone hängt die Browser-Spracherkennung in der Web-App (stop() friert ein). Dort bewusst aus: das Mikrofon der Tastatur ist zuverlässiger. */
function dictClass(){ return isIOS()?null:(window.SpeechRecognition||window.webkitSpeechRecognition) }
function dictStop(){
  if(!dictState) return;
  var d=dictState; dictState=null; try{d.r.abort()}catch(e){ try{d.r.stop()}catch(e2){} }
  d.btn.textContent=d.label; d.btn.classList.remove("on");
}
function dictToggle(btn,ta,info){
  if(dictState&&dictState.btn===btn){dictStop();return}
  dictStop();
  var SR=dictClass(); if(!SR) return;
  var r=new SR(); r.lang="de-DE"; r.continuous=true; r.interimResults=false;
  var d={r:r,btn:btn,label:btn.textContent}; dictState=d;
  r.onresult=function(ev){
    var add=""; for(var i=ev.resultIndex;i<ev.results.length;i++){ if(ev.results[i].isFinal) add+=ev.results[i][0].transcript+" " }
    if(!add) return; var v=ta.value; ta.value=(v+(v&&!/\s$/.test(v)?" ":"")+add.trim()).slice(0,ta.maxLength>0?ta.maxLength:5000);
    ta.dispatchEvent(new Event("input",{bubbles:true}));
  };
  r.onerror=function(e){ if(dictState===d) dictStop(); if(info) info("Diktat nicht möglich ("+(e&&e.error||"Fehler")+"). Erlaube den Mikrofonzugriff oder nutze das Mikrofon der Tastatur.") };
  r.onend=function(){ if(dictState===d) dictStop() };
  try{ r.start(); btn.textContent="Diktat stoppen"; btn.classList.add("on"); if(info) info("Sprich jetzt. Die Erkennung läuft über den Dienst deines Browsers (bei Safari über Apple), nicht über Teams."); }catch(e){ dictState=null; if(info) info("Diktat konnte nicht starten.") }
}

/* ---------- Datensicherheit: was liegt nur auf diesem Gerät? ---------- */
function unsynced(){
  var n=0, oldest=0, drafts=0, dOldest=0, rOldest=0;   /* drafts: Notizen, die noch nicht mit „Fertig“ freigegeben sind (n zählt sie weiter mit) */
  var ex=extraPending(); if(ex.n){ n+=ex.n; if(!oldest||ex.oldest<oldest) oldest=ex.oldest; if(!rOldest||ex.oldest<rOldest) rOldest=ex.oldest; }
  S.photos.forEach(function(p){ if(p.deleted) return; if(photoState(p)!=="u"){ n++; var t=p.added||p.time; if(!oldest||t<oldest) oldest=t; if(!rOldest||t<rOldest) rOldest=t; } });
  S.notes.forEach(function(x){
    if(x.deleted||noteEmpty(x)) return;
    if(!x.ready||!noteAllUp(x)){ n++; if(!oldest||x.time<oldest) oldest=x.time;
      if(!x.ready){ drafts++; if(!dOldest||x.time<dOldest) dOldest=x.time; } else if(!rOldest||x.time<rOldest) rOldest=x.time; }
  });
  return {n:n,oldest:oldest,drafts:drafts,draftOldest:dOldest,realOldest:rOldest};
}
var wake=null;
function wakeOn(){
  if(!navigator.wakeLock||wake) return;
  navigator.wakeLock.request("screen").then(function(l){wake=l;l.addEventListener("release",function(){wake=null})}).catch(function(){});
}
function wakeOff(){ if(wake){ try{wake.release()}catch(e){} wake=null; } }
