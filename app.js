(function(){
"use strict";

var VERSION = "1.2";
var DEFAULT_LOCS = ["Zimmer 1","Zimmer 2","Zimmer 3","Behandlung 1","Behandlung 2","Hygiene","Technik","Labor","Flur","Treppenhaus"];
var MAX_SIDE = 2400;                 // längste Bildkante gespeichert und hochgeladen
var $ = function(id){return document.getElementById(id)};

/* ---------- Hilfen ---------- */
var store = {
  get:function(k,d){try{var v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},
  set:function(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}},
  del:function(k){try{localStorage.removeItem(k)}catch(e){}}
};
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function pad(n,l){n=String(n);while(n.length<(l||2))n="0"+n;return n}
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
  simOffline: false,
  pumping: false,
  current: null,
  retryTimer: null,
  retryMs: 15000,
  authFail: false,
  noDb: false
};
function allLocs(){return DEFAULT_LOCS.concat(S.custom)}

/* ---------- IndexedDB ---------- */
var dbp=null;
function openDB(){
  if(dbp) return dbp;
  dbp = new Promise(function(res,rej){
    if(!window.indexedDB){rej(new Error("no idb"));return}
    var r=indexedDB.open("baufoto",1);
    r.onupgradeneeded=function(){ r.result.createObjectStore("photos",{keyPath:"id"}); };
    r.onsuccess=function(){res(r.result)};
    r.onerror=function(){rej(r.error)};
  });
  return dbp;
}
function dbAll(){
  return openDB().then(function(db){return new Promise(function(res,rej){
    var q=db.transaction("photos").objectStore("photos").getAll();
    q.onsuccess=function(){res(q.result)}; q.onerror=function(){rej(q.error)};
  })});
}
function dbWrite(fn){
  if(S.noDb) return Promise.resolve();
  return openDB().then(function(db){return new Promise(function(res,rej){
    var t=db.transaction("photos","readwrite"); fn(t.objectStore("photos"));
    t.oncomplete=function(){res()}; t.onerror=function(){rej(t.error)}; t.onabort=function(){rej(t.error)};
  })});
}
function savePhoto(p){ return dbWrite(function(st){st.put(p)}).catch(function(){toast("Speichern auf dem Gerät ist fehlgeschlagen.")}); }
function removePhoto(id){ return dbWrite(function(st){st.delete(id)}); }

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

/* ---------- Fotos aufnehmen und speichern ---------- */
function blobToImage(blob){
  return new Promise(function(res,rej){
    var u=URL.createObjectURL(blob), im=new Image();
    im.onload=function(){URL.revokeObjectURL(u);res(im)};
    im.onerror=function(){URL.revokeObjectURL(u);rej(new Error("Bild nicht lesbar"))};
    im.src=u;
  });
}
function scaledCanvas(img,max){
  var w=img.naturalWidth||img.width, h=img.naturalHeight||img.height, s=Math.min(1,max/Math.max(w,h));
  var c=document.createElement("canvas"); c.width=Math.round(w*s); c.height=Math.round(h*s);
  c.getContext("2d").drawImage(img,0,0,c.width,c.height);
  return c;
}
function canvasBlob(c,q){return new Promise(function(res){c.toBlob(function(b){res(b)},"image/jpeg",q)})}

function addBlob(blob,note){
  return blobToImage(blob).then(function(img){
    var big=scaledCanvas(img,MAX_SIDE), small=scaledCanvas(img,360);
    return canvasBlob(big,0.88).then(function(jpg){
      var d=new Date(), n=S.photos.filter(function(x){return x.project===S.project&&x.loc===S.loc}).length+1;
      var p={
        id:Date.now().toString(36)+Math.random().toString(36).slice(2,8),
        project:S.project, loc:S.loc, time:d.getTime(),
        base:stamp(d)+"_"+pad(n,3), note:note||"", dims:[], dimScale:1, rev:1,
        blob:jpg, annBlob:null, thumb:small.toDataURL("image/jpeg",0.7), thumbAnn:null,
        up:{jpg:false,ann:false,json:false}, fail:null
      };
      S.photos.push(p);
      renderAll();
      return savePhoto(p).then(function(){pump()});
    });
  });
}
function addFiles(files,noteText){
  var arr=Array.prototype.slice.call(files||[]);
  if(!arr.length) return;
  var note=(noteText!==undefined?noteText:$("note").value.trim());
  if(noteText===undefined && note) $("note").value="";
  arr.reduce(function(ch,f){
    return ch.then(function(){return addBlob(f,note)}).catch(function(){toast("Ein Foto konnte nicht gelesen werden.")});
  },Promise.resolve());
}

/* ---------- Anzeige ---------- */
function countAt(project,loc){return S.photos.filter(function(p){return p.project===project&&p.loc===loc}).length}
function partsOf(p){var a=["jpg"]; if(p.annBlob) a.push("ann"); a.push("json"); return a}
function pendingParts(p){return partsOf(p).filter(function(k){return !p.up[k]})}
function photoState(p){
  if(S.current===p.id) return "p";
  if(p.fail) return "f";
  return pendingParts(p).length ? "w" : "u";
}
function online(){return !S.simOffline && navigator.onLine!==false}

function renderProjects(){
  $("projBtn").textContent=S.project||"Projekt wählen";
}
function chipHtml(l){
  return '<button type="button" class="chip" aria-pressed="'+(l===S.loc)+'" data-loc="'+esc(l)+'">'+esc(l)+' <span class="n">'+countAt(S.project,l)+'</span></button>';
}
function renderChips(){
  $("chips").innerHTML=allLocs().map(chipHtml).join("")+'<button type="button" class="chip plus" id="plusLoc">+ Eigene</button>';
  $("target").textContent="Team: "+(S.plist.indexOf(S.project)>=0?S.project:safeName(S.project))+"/02 Fotos/"+safeName(S.loc)+"/";
  if(!$("live").hidden) renderLive();
}
function renderStatus(){
  var on=online();
  $("netPill").className="pill "+(on?"on":"off");
  $("netText").textContent=on?"Online":"Offline";
  $("netToggle").textContent=S.simOffline?"Wieder online":"Offline testen";
  var wait=0,done=0,fail=0;
  S.photos.forEach(function(p){var st=photoState(p); if(st==="u")done++; else if(st==="f")fail++; else wait++;});
  $("queueText").textContent=wait+" warten auf Upload · "+done+" hochgeladen"+(fail?" · "+fail+" mit Fehler":"");
  $("retryBtn").hidden=!(fail||S.authFail);
  var al="";
  if(!getCfg()) al+='<div class="alert">Upload ist noch nicht eingerichtet. Öffne „Einstellungen“ und trage Adresse und Schlüssel ein. Bis dahin bleiben die Fotos auf dem Gerät.</div>';
  if(S.authFail) al+='<div class="alert bad">Der Schlüssel wurde abgelehnt (401). Prüfe Adresse und Schlüssel in den Einstellungen.</div>';
  if(fail) al+='<div class="alert bad">'+fail+' Foto(s) wurden vom Flow abgelehnt. Tippe auf ein Foto mit Fehler für Details.</div>';
  if(S.noDb) al+='<div class="alert">Dauerhaftes Speichern ist in diesem Browser nicht verfügbar (privater Modus?). Fotos gehen verloren, wenn du die Seite schließt.</div>';
  $("alerts").innerHTML=al;
}
function renderList(){
  var mine=S.photos.filter(function(p){return p.project===S.project});
  if(!mine.length){$("list").innerHTML='<div class="empty">Noch keine Fotos in diesem Projekt. Wähle eine Verortung und tippe auf „Foto“ oder „Live-Kamera“.</div>';return}
  var order=allLocs().filter(function(l){return mine.some(function(p){return p.loc===l})});
  order.sort(function(a,b){return (b===S.loc)-(a===S.loc)});
  $("list").innerHTML=order.map(function(l){
    var items=mine.filter(function(p){return p.loc===l}).slice().sort(function(a,b){return b.time-a.time});
    return '<div><div class="gh">'+esc(l)+'<span>'+items.length+' Fotos</span></div><div class="photos">'+items.map(function(p){
      var st=photoState(p), b=st==="u"?'<span class="badge u">im Team</span>':st==="p"?'<span class="badge p">lädt…</span>':st==="f"?'<span class="badge f">Fehler</span>':'<span class="badge w">wartet</span>';
      var parts=[]; if(p.note) parts.push("Notiz"); var dc=dimCount(p); if(dc) parts.push(dc+" Maß"+(dc>1?"e":""));
      var nb=parts.length?'<span class="nb">'+parts.join(" · ")+'</span>':'';
      return '<button type="button" class="ph" data-id="'+p.id+'" title="'+esc(p.note||p.base)+'"><img alt="'+esc(p.base)+'" src="'+(p.thumbAnn||p.thumb)+'">'+nb+b+'</button>';
    }).join("")+'</div></div>';
  }).join("");
}
function renderAll(){renderProjects();renderChips();renderStatus();renderList()}

/* ---------- Upload-Warteschlange ---------- */
function rv(p){return (p.rev&&p.rev>1)?"_r"+p.rev:""}
function jname(p){return p.base+((p.jrev&&p.jrev>1)?"_r"+p.jrev:"")+".jpg"}
function metaOf(p){
  return {
    app:"Baufoto "+VERSION, project:p.project, location:p.loc, photo:jname(p),
    annotated:p.annBlob?(p.base+"_bemasst"+rv(p)+".jpg"):null,
    taken:new Date(p.time).toISOString(), comment:p.note||"", revision:p.rev||1,
    dimensions:(p.dims||[]).map(function(d){
      return {axis:[d.x1,d.y1,d.x2,d.y2], points:d.ts, segments:d.vals, total:chainTotal(d)};
    })
  };
}
function jobFile(p,k){
  if(k==="jpg") return {name:jname(p),blob:p.blob};
  if(k==="ann") return {name:p.base+"_bemasst"+rv(p)+".jpg",blob:p.annBlob};
  return {name:p.base+rv(p)+".json",blob:new Blob([JSON.stringify(metaOf(p),null,2)],{type:"application/json"})};
}
function toB64(blob){
  return new Promise(function(res){var r=new FileReader();r.onload=function(){res(String(r.result).split(",")[1]||"")};r.readAsDataURL(blob)});
}
function nextJob(){
  var list=S.photos.slice().sort(function(a,b){return a.time-b.time});
  for(var i=0;i<list.length;i++){
    var p=list[i]; if(p.fail) continue;
    var pend=pendingParts(p); if(pend.length) return {p:p,k:pend[0]};
  }
  return null;
}
// Ergebnis: ok | dup | auth | bad | retry | net | nocfg
function sendFile(cfg,payload){
  var ctrl=new AbortController(), to=setTimeout(function(){ctrl.abort()},90000);
  return fetch(cfg.url,{
    method:"POST", headers:{"Content-Type":"text/plain;charset=UTF-8"},   // einfache Anfrage: kein CORS-Vorabaufruf nötig
    body:JSON.stringify({key:cfg.key,project:payload.project,location:payload.location,filename:payload.filename,data:payload.data}),
    mode:"cors", credentials:"omit", cache:"no-store", referrerPolicy:"no-referrer", signal:ctrl.signal
  }).then(function(r){
    clearTimeout(to);
    if(r.status>=200&&r.status<300) return "ok";
    if(r.status===409) return "dup";
    if(r.status===401||r.status===403) return "auth";
    if(r.status===400||r.status===413) return "bad";
    if(r.status===404) return "nofolder";
    return "retry";
  },function(){clearTimeout(to);return "net"});
}
function schedulePump(){
  clearTimeout(S.retryTimer);
  S.retryTimer=setTimeout(pump,S.retryMs);
  S.retryMs=Math.min(S.retryMs*2,300000);
}
function pump(){
  if(S.pumping) return Promise.resolve();
  var cfg=getCfg();
  if(!cfg||!online()){renderStatus();return Promise.resolve()}
  S.pumping=true; clearTimeout(S.retryTimer);
  function step(){
    var job=nextJob();
    if(!job){S.current=null;return Promise.resolve("idle")}
    S.current=job.p.id; renderStatus(); renderList();
    var f=jobFile(job.p,job.k);
    return toB64(f.blob).then(function(data){
      return sendFile(cfg,{project:(S.plist.indexOf(job.p.project)>=0?job.p.project:safeName(job.p.project)),location:safeName(job.p.loc),filename:f.name,data:data});
    }).then(function(r){
      if(r==="ok"||r==="dup"){
        job.p.up[job.k]=true; S.authFail=false; S.retryMs=15000;
        return savePhoto(job.p).then(function(){renderStatus();renderList();return step()});
      }
      if(r==="bad"){
        job.p.fail={part:job.k,msg:"Der Flow hat die Datei abgelehnt (400). Prüfe Namen und Dateigröße."};
        return savePhoto(job.p).then(function(){renderStatus();renderList();return step()});
      }
      if(r==="nofolder"){
        job.p.fail={part:job.k,msg:"Den Projektordner „"+job.p.project+"“ gibt es im Team nicht. Lege ihn in Teams an oder wähle ein vorhandenes Projekt."};
        return savePhoto(job.p).then(function(){renderStatus();renderList();return step()});
      }
      if(r==="auth"){S.authFail=true;return "auth"}
      return r;   // net / retry
    });
  }
  return step().then(function(r){
    S.pumping=false; S.current=null; renderStatus(); renderList();
    if(r==="net"||r==="retry") schedulePump();
  },function(){S.pumping=false;S.current=null;renderStatus();renderList();schedulePump()});
}

/* ---------- Projektliste (aus den Teams-Ordnern) ---------- */
function fetchList(url,key){
  var ctrl=new AbortController(), to=setTimeout(function(){ctrl.abort()},30000);
  return fetch(url,{method:"POST",headers:{"Content-Type":"text/plain;charset=UTF-8"},body:JSON.stringify({key:key,action:"list"}),
    mode:"cors",credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer",signal:ctrl.signal}).then(function(r){
    clearTimeout(to);
    if(r.status===401||r.status===403) throw new Error("Schlüssel abgelehnt (401).");
    if(!r.ok) throw new Error("Der Flow antwortet mit Fehler "+r.status+".");
    return r.json();
  },function(){clearTimeout(to);throw new Error("Keine Antwort. Prüfe Netz, Adresse und die CORS-Kopfzeile.")}).then(function(j){
    if(!j||!Array.isArray(j.projects)) throw new Error("Unerwartete Antwort des Flows.");
    var out=[];
    j.projects.forEach(function(n){ if(typeof n==="string"){n=n.trim(); if(n&&n.length<=120&&out.indexOf(n)<0&&n.toLowerCase()!=="forms") out.push(n)} });
    if(out.length>3000) out=out.slice(0,3000);
    out.sort(function(a,b){return a.localeCompare(b,"de",{numeric:true,sensitivity:"base"})});
    return out;
  });
}
function refreshList(manual){
  var c=getCfg(); if(!c||!c.listUrl||!online()){ if(manual&&!$("projModal").hidden) $("projInfo").textContent=!c||!c.listUrl?"Keine Projektliste eingerichtet (Einstellungen).":"Offline. Es wird die zuletzt geladene Liste gezeigt."; return Promise.resolve(); }
  return fetchList(c.listUrl,c.key).then(function(l){
    S.plist=l; S.plistTime=Date.now(); store.set("bf_plist",l); store.set("bf_plist_t",S.plistTime);
    if(!$("projModal").hidden) renderProjList();
  },function(e){ if(!$("projModal").hidden) $("projInfo").textContent="Liste konnte nicht aktualisiert werden: "+e.message });
}
function renderProjList(){
  var q=$("projSearch").value.trim().toLowerCase(), rows=[];
  S.plist.forEach(function(n){rows.push({n:n,t:""})});
  S.projects.forEach(function(n){ if(S.plist.indexOf(n)<0) rows.push({n:n,t:S.plist.length?"nicht im Team":"lokal"}) });
  rows=rows.filter(function(r){return !q||r.n.toLowerCase().indexOf(q)>=0});
  var total=rows.length; rows=rows.slice(0,150);
  $("projList").innerHTML=rows.map(function(r){
    return '<button type="button" role="option" aria-selected="'+(r.n===S.project)+'" data-p="'+esc(r.n)+'">'+esc(r.n)+(r.t?'<span class="tag">'+r.t+'</span>':'')+'</button>';
  }).join("")||'<div class="empty" style="padding:14px">Keine Treffer.</div>';
  var age=S.plistTime?" Stand "+new Date(S.plistTime).toLocaleString("de-DE")+".":"";
  if(!$("projInfo").getAttribute("data-msg")) $("projInfo").textContent=(S.plist.length?S.plist.length+" Projekte aus Teams.":"Noch keine Projektliste geladen.")+age+(total>150?" Es werden 150 von "+total+" Treffern gezeigt, bitte weiter eingrenzen.":"");
}
function openProjModal(){
  $("projSearch").value=""; $("projNewBox").hidden=true; $("projInfo").removeAttribute("data-msg");
  $("projModal").hidden=false; renderProjList(); refreshList(true); $("projSearch").focus();
}
function pickProject(n){
  S.project=n; store.set("bf_project",n); $("projModal").hidden=true; renderAll();
}
var pendingNew=null;
function startNewProject(){
  var v=$("projSearch").value.trim().slice(0,80);
  if(!v){$("projInfo").setAttribute("data-msg","1");$("projInfo").textContent="Tippe oben den Namen des neuen Projekts ein und wähle dann „Neues Projekt …“.";return}
  if(S.plist.indexOf(v)>=0||S.projects.indexOf(v)>=0){pickProject(v);return}
  pendingNew=v;
  $("projNewWarn").textContent=S.plist.length
    ? "„"+v+"“ gibt es als Ordner im Team nicht. Der Name muss genau dem Projektordner im Teams-Kanal entsprechen, sonst passen die Fotos nicht zum Protokoll und der Upload wird abgelehnt. Lege den Ordner zuerst in Teams an."
    : "Es ist keine Projektliste geladen. Der Name muss genau dem Projektordner im Teams-Kanal entsprechen.";
  $("projNewBox").hidden=false;
}
$("projBtn").addEventListener("click",openProjModal);
$("projClose").addEventListener("click",function(){$("projModal").hidden=true});
$("projRefresh").addEventListener("click",function(){$("projInfo").removeAttribute("data-msg");refreshList(true)});
$("projSearch").addEventListener("input",function(){$("projInfo").removeAttribute("data-msg");$("projNewBox").hidden=true;renderProjList()});
$("projList").addEventListener("click",function(e){var b=e.target.closest("button");if(b)pickProject(b.getAttribute("data-p"))});
$("projNew").addEventListener("click",startNewProject);
$("projNewNo").addEventListener("click",function(){$("projNewBox").hidden=true});
$("projNewYes").addEventListener("click",function(){
  if(!pendingNew) return;
  if(S.projects.indexOf(pendingNew)<0){S.projects.push(pendingNew);store.set("bf_projects",S.projects)}
  var n=pendingNew; pendingNew=null; pickProject(n);
});

/* ---------- Verbindungstest ---------- */
function showResult(cls,msg){ $("cfgResult").innerHTML='<div class="result '+cls+'">'+esc(msg)+'</div>'; }
function testConnection(){
  var url=$("cfgUrl").value.trim(), key=$("cfgKey").value;
  if(!urlAllowed(url)){showResult("bad","Diese Adresse ist nicht erlaubt. Erwartet wird eine Power-Automate-Adresse (https://…powerplatform.com/… oder …logic.azure.com/…).");return}
  if(!key){showResult("bad","Bitte einen Schlüssel eintragen.");return}
  showResult("warn","Teste die Verbindung …");
  // Ungültige Testdatei: bei richtigem Schlüssel antwortet der Flow mit 400, bei falschem mit 401. Es wird nichts gespeichert.
  sendFile({url:url,key:key},{project:"_verbindungstest",location:"_test",filename:"test.txt",data:"AA=="}).then(function(r){
    if(r==="bad"||r==="nofolder"){
      showResult("ok","Verbindung steht, der Schlüssel wird akzeptiert.");
      var lu=$("cfgListUrl").value.trim();
      if(lu){ if(!urlAllowed(lu)){showResult("bad","Die Adresse der Projektliste ist nicht erlaubt.");return}
        fetchList(lu,key).then(function(l){showResult("ok","Verbindung steht, der Schlüssel wird akzeptiert. Projektliste: "+l.length+" Projekte gefunden.")},function(e){showResult("bad","Foto-Flow in Ordnung, aber die Projektliste fehlt: "+e.message)}) }
    }
    else if(r==="auth") showResult("bad","Der Flow lehnt den Schlüssel ab (401). Prüfe den Schlüssel im Flow und hier.");
    else if(r==="ok"||r==="dup") showResult("warn","Der Flow hat die ungültige Testdatei angenommen. Seine Prüfungen greifen nicht. Bitte den Flow nach der Anleitung kontrollieren.");
    else if(r==="net") showResult("bad","Keine Antwort. Prüfe das Netz, die Adresse und ob der Flow die Antwort mit dem Header „Access-Control-Allow-Origin“ sendet.");
    else showResult("bad","Der Flow antwortet mit einem Fehler. Prüfe, ob er eingeschaltet ist und die Lizenz stimmt.");
  });
}

/* ---------- Live-Kamera ---------- */
var live={stream:null,count:0};
function renderLive(){
  $("liveChips").innerHTML=allLocs().map(chipHtml).join("");
  $("liveCount").textContent=live.count+" Foto"+(live.count===1?"":"s");
}
function openLive(){
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){toast("Live-Kamera wird hier nicht unterstützt. Nutze „Foto“.");return}
  navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"},width:{ideal:4096},height:{ideal:2160}},audio:false}).then(function(s){
    live.stream=s; live.count=0;
    var v=$("liveVideo"); v.srcObject=s;
    $("live").hidden=false; renderLive();
    var pl=v.play(); if(pl&&pl.catch) pl.catch(function(){});
  }).catch(function(e){toast("Kamera nicht verfügbar ("+(e&&e.name||"Fehler")+"). Nutze „Foto“.")});
}
function closeLive(){
  if(live.stream){live.stream.getTracks().forEach(function(t){t.stop()});live.stream=null}
  $("liveVideo").srcObject=null; $("live").hidden=true; renderChips(); renderList();
}
function shoot(){
  var v=$("liveVideo"); if(!v.videoWidth) return;
  var c=document.createElement("canvas"); c.width=v.videoWidth; c.height=v.videoHeight;
  c.getContext("2d").drawImage(v,0,0);
  var f=$("flash"); f.classList.add("on"); setTimeout(function(){f.classList.remove("on")},120);
  var note=$("note").value.trim(); if(note) $("note").value="";
  canvasBlob(c,0.92).then(function(b){live.count++;renderLive();return addBlob(b,note)});
}

/* ---------- Foto-Detail ---------- */
var cur=null, curUrl=null;
function openModal(p){
  cur=p; if(curUrl) URL.revokeObjectURL(curUrl);
  curUrl=URL.createObjectURL(p.annBlob||p.blob);
  $("mImg").src=curUrl; $("mImg").alt=p.base;
  var st=photoState(p);
  $("mMeta").textContent=p.loc+" · "+jname(p)+" · "+(st==="u"?"hochgeladen":st==="f"?"Fehler: "+(p.fail&&p.fail.msg||""):"wartet auf Upload");
  $("mNote").value=p.note||"";
  $("mLoc").innerHTML=allLocs().map(function(l){return '<option'+(l===p.loc?' selected':'')+'>'+esc(l)+'</option>'}).join("");
  $("mDel").textContent="Löschen"; $("mDel").setAttribute("data-sure","");
  showDimList(p); $("modal").hidden=false;
}
function closeModal(){
  $("modal").hidden=true; cur=null;
  if(curUrl){URL.revokeObjectURL(curUrl);curUrl=null}
}
function bumpRev(p){
  if(p.up.json||p.up.ann){ p.rev=(p.rev||1)+1; p.up.json=false; p.up.ann=false; }
  p.fail=null;
}
function saveModal(){
  if(!cur) return;
  var v=$("mNote").value.trim();
  if(v!==(cur.note||"")){ cur.note=v; bumpRev(cur); }
  var nl=$("mLoc").value;
  if(nl && nl!==cur.loc){ cur.loc=nl; cur.up={jpg:false,ann:false,json:false}; cur.fail=null; }
  savePhoto(cur).then(function(){closeModal();renderStatus();renderList();pump()});
}
function deleteCur(){
  if(!cur) return;
  var b=$("mDel");
  if(b.getAttribute("data-sure")!=="1"){ b.setAttribute("data-sure","1"); b.textContent="Wirklich löschen?"; return; }
  var id=cur.id;
  S.photos=S.photos.filter(function(x){return x.id!==id});
  removePhoto(id).then(function(){closeModal();renderAll()});
}

/* ---------- Bemaßung ---------- */
var PAL=[{n:"Weiß",c:[255,255,255]},{n:"Schwarz",c:[0,0,0]},{n:"Gelb",c:[255,214,0]},{n:"Cyan",c:[0,229,255]},{n:"Magenta",c:[255,64,200]},{n:"Orange",c:[255,122,0]}];
var TOMM={mm:1,cm:10,m:1000};
function chan(c){c/=255;return c<=0.03928?c/12.92:Math.pow((c+0.055)/1.055,2.4)}
function relLum(c){return 0.2126*chan(c[0])+0.7152*chan(c[1])+0.0722*chan(c[2])}
function ratio(a,b){var hi=Math.max(a,b),lo=Math.min(a,b);return (hi+0.05)/(lo+0.05)}
function css(c){return "rgb("+c[0]+","+c[1]+","+c[2]+")"}
function haloOf(c){return relLum(c)>0.179?"#000":"#fff"}
function num(s){var v=parseFloat(String(s).replace(",","."));return isFinite(v)?v:null}
function fmtSeg(v){return ((v.val===""||v.val==null)?"?":v.val)+" "+v.unit}
function chainTotal(d){
  if(d.vals.length<2) return null;
  var sum=0;
  for(var i=0;i<d.vals.length;i++){var v=num(d.vals[i].val); if(v===null) return null; sum+=v*TOMM[d.vals[i].unit];}
  var u=d.vals[0].unit, out=Math.round(sum/TOMM[u]*100)/100;
  return String(out).replace(".",",")+" "+u;
}
function dimCount(p){var n=0;(p.dims||[]).forEach(function(d){n+=d.vals.length});return n}
function showDimList(p){
  $("mDimList").textContent=dimCount(p)?"Maße: "+p.dims.map(function(d){return d.vals.map(fmtSeg).join(" + ")}).join("  ·  "):"";
}
function getSampler(img){
  if(img._smp) return img._smp;
  var s=Math.min(1,320/Math.max(img.naturalWidth,img.naturalHeight));
  var w=Math.max(1,Math.round(img.naturalWidth*s)), h=Math.max(1,Math.round(img.naturalHeight*s));
  var c=document.createElement("canvas"); c.width=w; c.height=h;
  var x=c.getContext("2d"); x.drawImage(img,0,0,w,h);
  var data=null; try{data=x.getImageData(0,0,w,h).data}catch(e){}
  img._smp=function(nx,ny){
    if(!data) return [128,128,128];
    var px=Math.min(w-1,Math.max(0,Math.round(nx*(w-1)))), py=Math.min(h-1,Math.max(0,Math.round(ny*(h-1)))), i=(py*w+px)*4;
    return [data[i],data[i+1],data[i+2]];
  };
  return img._smp;
}
// Auto-Farbe: Weiß oder Schwarz, je nachdem was entlang der Linie mehr Kontrast zum Bild hat (20. Perzentil)
function pickAuto(d,smp,W,H,off){
  if(!smp) return 0;
  var dx=(d.x2-d.x1)*W, dy=(d.y2-d.y1)*H, len=Math.hypot(dx,dy)||1, nx=-dy/len, ny=dx/len, lums=[];
  for(var i=0;i<=24;i++){
    var t=i/24;
    for(var o=-1;o<=1;o++) lums.push(relLum(smp(d.x1+(d.x2-d.x1)*t+nx*off*o/W, d.y1+(d.y2-d.y1)*t+ny*off*o/H)));
  }
  var best=0,bs=-1;
  [0,1].forEach(function(k){
    var l=relLum(PAL[k].c), r=lums.map(function(v){return ratio(l,v)}).sort(function(a,b){return a-b});
    var sc=r[Math.floor(r.length*0.2)];
    if(sc>bs){bs=sc;best=k}
  });
  return best;
}
var FONT="system-ui,-apple-system,'Segoe UI',sans-serif";
function drawDims(ctx,W,H,dims,smp,k){
  k=k||1;
  var lw=Math.max(1.1,W/480*k), hw=lw*0.85, tick=Math.max(5,W/100*k), ar=tick*0.85, fs=Math.max(10,W/44*k);
  dims.forEach(function(d){
    var x1=d.x1*W,y1=d.y1*H,x2=d.x2*W,y2=d.y2*H;
    var dx=x2-x1,dy=y2-y1,len=Math.hypot(dx,dy)||1,ux=dx/len,uy=dy/len,nx=-uy,ny=ux;
    var auto=(d.col==null||d.col==="auto");
    var ci=auto?pickAuto(d,smp,W,H,fs):+d.col;
    d._auto=auto?ci:null;
    var col=PAL[ci].c, fill=css(col), halo=haloOf(col);
    var P=d.ts.map(function(t){return [x1+dx*t,y1+dy*t]});
    [[halo,lw+2*hw],[fill,lw]].forEach(function(s){
      ctx.strokeStyle=s[0]; ctx.lineWidth=s[1]; ctx.lineCap="round"; ctx.lineJoin="round";
      ctx.beginPath();
      ctx.moveTo(P[0][0],P[0][1]); ctx.lineTo(P[P.length-1][0],P[P.length-1][1]);
      P.forEach(function(p){ctx.moveTo(p[0]-nx*tick,p[1]-ny*tick);ctx.lineTo(p[0]+nx*tick,p[1]+ny*tick)});
      for(var i=0;i<P.length-1;i++){
        if(Math.hypot(P[i+1][0]-P[i][0],P[i+1][1]-P[i][1])<ar*3) continue;
        [[P[i],1],[P[i+1],-1]].forEach(function(e){
          var p=e[0],sg=e[1];
          ctx.moveTo(p[0]+sg*ux*ar+nx*ar*0.32,p[1]+sg*uy*ar+ny*ar*0.32); ctx.lineTo(p[0],p[1]); ctx.lineTo(p[0]+sg*ux*ar-nx*ar*0.32,p[1]+sg*uy*ar-ny*ar*0.32);
        });
      }
      ctx.stroke();
    });
    var ang=Math.atan2(dy,dx); if(ang>Math.PI/2||ang<-Math.PI/2) ang+=Math.PI;
    ctx.font="600 "+fs+"px "+FONT; ctx.textAlign="center"; ctx.textBaseline="bottom"; ctx.lineJoin="round";
    var run=0;
    for(var i=0;i<d.vals.length;i++){
      var a=P[i],b=P[i+1],sl=Math.hypot(b[0]-a[0],b[1]-a[1]);
      var t=fmtSeg(d.vals[i]), tw=ctx.measureText(t).width, lvl=0;
      if(tw>sl*0.92){lvl=run%2;run++}else run=0;
      ctx.save(); ctx.translate((a[0]+b[0])/2,(a[1]+b[1])/2); ctx.rotate(ang);
      var yy=-(lw+hw+fs*0.2+lvl*fs*1.1);
      ctx.lineWidth=fs/4.2; ctx.strokeStyle=halo; ctx.strokeText(t,0,yy); ctx.fillStyle=fill; ctx.fillText(t,0,yy);
      ctx.restore();
    }
    var tot=chainTotal(d);
    if(tot){
      var f2=fs*0.9, tt="Σ "+tot;
      ctx.save(); ctx.translate((P[0][0]+P[P.length-1][0])/2,(P[0][1]+P[P.length-1][1])/2); ctx.rotate(ang);
      ctx.font="600 "+f2+"px "+FONT; ctx.textBaseline="top"; ctx.textAlign="center";
      ctx.lineWidth=f2/4.2; ctx.strokeStyle=halo; ctx.strokeText(tt,0,lw+hw+fs*0.2); ctx.fillStyle=fill; ctx.fillText(tt,0,lw+hw+fs*0.2);
      ctx.restore();
    }
  });
}
function compositeCanvas(img,dims,max,k){
  var s=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));
  var c=document.createElement("canvas"); c.width=Math.round(img.naturalWidth*s); c.height=Math.round(img.naturalHeight*s);
  var ctx=c.getContext("2d"); ctx.drawImage(img,0,0,c.width,c.height);
  drawDims(ctx,c.width,c.height,dims,getSampler(img),k);
  return c;
}

/* Editor */
var ed={p:null,img:null,url:null,smp:null,dims:[],sel:-1,seg:0,tool:"single",undo:[],drag:null,tmp:null,prev:null,unit:"mm",col:"auto",scale:1,zoom:1};
var ZOOMS=[1,1.5,2,3,4];
var cv=$("edCanvas"), cx=cv.getContext("2d"), stage=$("edStage");
function helpText(){
  if(ed.tool==="single") return "Einzelmaß: Ziehe von Punkt zu Punkt und trage den Messwert ein.";
  if(ed.tool==="edit") return "Tippe auf ein Maß, um den Wert zu ändern. Ziehe Punkte oder die Linie, um sie zu verschieben.";
  if(ed.tool==="pan") return "Hand: Ziehe, um das vergrößerte Foto zu verschieben.";
  return ed.dims[ed.sel] ? "Kettenmaß: Tippe oder ziehe auf die Stelle des nächsten Punktes. Er liegt auf derselben Linie, also in gleicher Höhe."
                         : "Kettenmaß: Ziehe das erste Maß. Danach setzt du die weiteren Punkte auf dieselbe Linie.";
}
function snapshot(){ed.undo.push(JSON.stringify(ed.dims));if(ed.undo.length>40)ed.undo.shift()}
function mkChain(a,b){return {x1:a.x,y1:a.y,x2:b.x,y2:b.y,ts:[0,1],vals:[{val:"",unit:ed.unit}],col:ed.col}}
function ptsOf(d,w,h){var dx=(d.x2-d.x1)*w,dy=(d.y2-d.y1)*h;return d.ts.map(function(t){return [d.x1*w+dx*t,d.y1*h+dy*t]})}
function applyZoom(){
  if(!ed.img) return;
  var asp=cv.width/cv.height, fitW=Math.min(stage.clientWidth-12,(stage.clientHeight-12)*asp);
  cv.style.width=Math.max(50,Math.round(fitW*ed.zoom))+"px"; cv.style.height="auto";
  $("zoomLbl").textContent=Math.round(ed.zoom*100)+" %";
}
function setZoom(z){
  var cxr=(stage.scrollLeft+stage.clientWidth/2)/(stage.scrollWidth||1), cyr=(stage.scrollTop+stage.clientHeight/2)/(stage.scrollHeight||1);
  ed.zoom=z; applyZoom();
  stage.scrollLeft=cxr*stage.scrollWidth-stage.clientWidth/2; stage.scrollTop=cyr*stage.scrollHeight-stage.clientHeight/2;
}
function syncPanel(){
  var d=ed.dims[ed.sel], has=!!d;
  if(has) ed.seg=Math.max(0,Math.min(ed.seg,d.vals.length-1));
  $("edVal").disabled=!has; $("edDel").disabled=!has;
  $("segPrev").disabled=!has||ed.seg<=0; $("segNext").disabled=!has||ed.seg>=d.vals.length-1;
  $("edVal").value=has?d.vals[ed.seg].val:"";
  $("edUnit").value=has?d.vals[ed.seg].unit:ed.unit;
  $("edCol").value=has?(d.col==null?"auto":String(d.col)):String(ed.col);
  $("edScale").value=String(ed.scale);
  $("edHelp").textContent=helpText();
  [["toolSingle","single"],["toolChain","chain"],["toolEdit","edit"],["toolPan","pan"]].forEach(function(t){$(t[0]).setAttribute("aria-pressed",ed.tool===t[1]?"true":"false")});
  $("edNewChain").hidden=!(ed.tool==="chain"&&has);
  $("edUndo").disabled=!ed.undo.length;
}
function updateInfo(){
  var d=ed.dims[ed.sel], parts=[];
  if(d){
    parts.push("Maß "+(ed.seg+1)+" von "+d.vals.length);
    var tot=chainTotal(d); if(tot) parts.push("Gesamt "+tot);
    if(d._auto!=null) parts.push("Auto-Farbe: "+PAL[d._auto].n+" mit "+(haloOf(PAL[d._auto].c)==="#000"?"schwarzem":"weißem")+" Rand");
  }
  $("edInfo").textContent=parts.join(" · ");
}
function redraw(){
  var W=cv.width,H=cv.height,k=ed.scale;
  cx.clearRect(0,0,W,H); cx.drawImage(ed.img,0,0,W,H);
  var d=ed.dims[ed.sel];
  if(d&&!ed.tmp){
    var P=ptsOf(d,W,H),a=P[ed.seg],b=P[ed.seg+1];
    if(a&&b){cx.save();cx.strokeStyle="rgba(255,122,0,.4)";cx.lineWidth=Math.max(10,W/70*k);cx.lineCap="round";cx.beginPath();cx.moveTo(a[0],a[1]);cx.lineTo(b[0],b[1]);cx.stroke();cx.restore()}
  }
  var list=ed.dims.slice(); if(ed.tmp) list.push(ed.tmp);
  drawDims(cx,W,H,list,ed.smp,k);
  if(d&&!ed.tmp){
    var Q=ptsOf(d,W,H),r=Math.max(6,W/150);
    Q.forEach(function(p,i){
      var end=(i===0||i===Q.length-1);
      cx.beginPath();cx.arc(p[0],p[1],r,0,Math.PI*2);cx.fillStyle=end?"#fff":"#ff7a00";cx.fill();cx.lineWidth=r/3;cx.strokeStyle=end?"#ff7a00":"#fff";cx.stroke();
    });
  }
  if(ed.prev){var rr=Math.max(6,W/150);cx.beginPath();cx.arc(ed.prev.x*W,ed.prev.y*H,rr,0,Math.PI*2);cx.fillStyle="rgba(255,122,0,.9)";cx.fill();cx.lineWidth=rr/3;cx.strokeStyle="#fff";cx.stroke()}
  updateInfo();
}
function openEditor(){
  var p=cur; if(!p) return;
  var u=URL.createObjectURL(p.blob), img=new Image();
  img.onload=function(){
    ed.p=p; ed.img=img; ed.url=u; ed.smp=getSampler(img);
    ed.dims=JSON.parse(JSON.stringify(p.dims||[])); ed.sel=-1; ed.seg=0; ed.undo=[]; ed.drag=null; ed.tmp=null; ed.prev=null; ed.zoom=1;
    ed.scale=p.dimScale||1;
    cv.width=img.naturalWidth; cv.height=img.naturalHeight;
    $("editor").hidden=false; applyZoom(); syncPanel(); redraw();
  };
  img.src=u;
}
function closeEditor(){
  $("editor").hidden=true;
  if(ed.url){URL.revokeObjectURL(ed.url);ed.url=null}
  ed.img=null;
}
function pt(e){
  var r=cv.getBoundingClientRect();
  return {x:Math.min(1,Math.max(0,(e.clientX-r.left)/r.width)),y:Math.min(1,Math.max(0,(e.clientY-r.top)/r.height)),w:r.width,h:r.height};
}
function segDist(a,b,px,py){
  var dx=b[0]-a[0],dy=b[1]-a[1],l2=dx*dx+dy*dy,t=l2?Math.max(0,Math.min(1,((px-a[0])*dx+(py-a[1])*dy)/l2)):0;
  return Math.hypot(px-(a[0]+t*dx),py-(a[1]+t*dy));
}
// mode: "points" nur Punkte des gewählten Maßes, "sel" Punkte und Linie des gewählten, "all" alle
function hitTest(p,mode){
  var order=[]; if(ed.sel>=0) order.push(ed.sel);
  if(mode==="all") for(var i=ed.dims.length-1;i>=0;i--) if(i!==ed.sel) order.push(i);
  var px=p.x*p.w,py=p.y*p.h,ci,P,k;
  for(var a=0;a<order.length;a++){ci=order[a];P=ptsOf(ed.dims[ci],p.w,p.h);for(k=0;k<P.length;k++) if(Math.hypot(px-P[k][0],py-P[k][1])<28) return {i:ci,part:"pt",k:k}}
  if(mode==="points") return null;
  for(var b=0;b<order.length;b++){ci=order[b];P=ptsOf(ed.dims[ci],p.w,p.h);for(k=0;k<P.length-1;k++) if(segDist(P[k],P[k+1],px,py)<20) return {i:ci,part:"seg",k:k}}
  return null;
}
function snapPoint(p,ox,oy){
  if(!$("edSnap").checked) return {x:p.x,y:p.y};
  var dx=(p.x-ox)*p.w,dy=(p.y-oy)*p.h;
  if(Math.abs(dy)<Math.abs(dx)*0.1) return {x:p.x,y:oy};
  if(Math.abs(dx)<Math.abs(dy)*0.1) return {x:ox,y:p.y};
  return {x:p.x,y:p.y};
}
function projT(d,p){
  var ax=d.x1*p.w,ay=d.y1*p.h,dx=(d.x2-d.x1)*p.w,dy=(d.y2-d.y1)*p.h,l2=dx*dx+dy*dy||1;
  return ((p.x*p.w-ax)*dx+(p.y*p.h-ay)*dy)/l2;
}
function axisLenPx(d,p){return Math.hypot((d.x2-d.x1)*p.w,(d.y2-d.y1)*p.h)||1}
function projPoint(d,p){var t=projT(d,p);return {x:d.x1+(d.x2-d.x1)*t,y:d.y1+(d.y2-d.y1)*t}}
function addPoint(d,t,p){
  var gap=14/axisLenPx(d,p),i;
  for(i=0;i<d.ts.length;i++) if(Math.abs(d.ts[i]-t)<gap) return false;
  var empty=function(){return {val:"",unit:ed.unit}};
  var dx=d.x2-d.x1,dy=d.y2-d.y1;
  if(t<0){
    var nx=d.x1+dx*t,ny=d.y1+dy*t; if(nx<0||nx>1||ny<0||ny>1) return false;
    d.ts=[0].concat(d.ts.map(function(v){return (v-t)/(1-t)})); d.x1=nx; d.y1=ny; d.vals.unshift(empty()); ed.seg=0;
  } else if(t>1){
    var mx=d.x1+dx*t,my=d.y1+dy*t; if(mx<0||mx>1||my<0||my>1) return false;
    d.ts=d.ts.map(function(v){return v/t}).concat([1]); d.x2=mx; d.y2=my; d.vals.push(empty()); ed.seg=d.vals.length-1;
  } else {
    var j=0; while(j<d.ts.length-2&&d.ts[j+1]<t) j++;
    d.ts.splice(j+1,0,t);
    var old=d.vals[j]; d.vals.splice(j,1,{val:"",unit:old.unit},{val:"",unit:old.unit}); ed.seg=j;
  }
  return true;
}
cv.addEventListener("pointerdown",function(e){
  e.preventDefault();
  try{cv.setPointerCapture(e.pointerId)}catch(x){}
  if(ed.tool==="pan"){ed.drag={part:"pan",x:e.clientX,y:e.clientY};return}
  var p=pt(e), mode=ed.tool==="edit"?"all":(ed.tool==="chain"?"points":"sel");
  var h=hitTest(p,mode);
  if(h){
    var d=ed.dims[h.i]; ed.sel=h.i; ed.seg=h.part==="seg"?h.k:Math.min(h.k,d.vals.length-1);
    snapshot(); ed.drag={part:h.part,k:h.k,last:p,moved:false}; ed.tmp=null;
  } else if(ed.tool==="chain"&&ed.dims[ed.sel]){
    ed.drag={part:"add"}; ed.prev=projPoint(ed.dims[ed.sel],p);
  } else if(ed.tool!=="edit"){
    ed.sel=-1; ed.drag={part:"new",start:p}; ed.tmp=mkChain(p,p);
  } else {ed.sel=-1;ed.drag=null}
  syncPanel(); redraw();
});
cv.addEventListener("pointermove",function(e){
  var g=ed.drag; if(!g) return;
  if(g.part==="pan"){stage.scrollLeft-=e.clientX-g.x;stage.scrollTop-=e.clientY-g.y;g.x=e.clientX;g.y=e.clientY;return}
  var p=pt(e),d=ed.dims[ed.sel];
  if(g.part==="new"){var s=snapPoint(p,g.start.x,g.start.y);ed.tmp.x2=s.x;ed.tmp.y2=s.y}
  else if(g.part==="add"){ed.prev=projPoint(d,p)}
  else if(g.part==="pt"&&d){
    g.moved=true; var last=d.ts.length-1;
    if(g.k===0){var s0=snapPoint(p,d.x2,d.y2);d.x1=s0.x;d.y1=s0.y}
    else if(g.k===last){var s1=snapPoint(p,d.x1,d.y1);d.x2=s1.x;d.y2=s1.y}
    else{var gp=12/axisLenPx(d,p),t=projT(d,p);d.ts[g.k]=Math.max(d.ts[g.k-1]+gp,Math.min(d.ts[g.k+1]-gp,t))}
  } else if(g.part==="seg"&&d){
    g.moved=true;
    var ddx=p.x-g.last.x,ddy=p.y-g.last.y,a1=d.x1+ddx,a2=d.x2+ddx,b1=d.y1+ddy,b2=d.y2+ddy;
    if(Math.min(a1,a2)>=0&&Math.max(a1,a2)<=1&&Math.min(b1,b2)>=0&&Math.max(b1,b2)<=1){d.x1=a1;d.x2=a2;d.y1=b1;d.y2=b2}
    g.last=p;
  }
  redraw();
});
function endDrag(e){
  var g=ed.drag; if(!g) return; ed.drag=null;
  if(g.part==="pan") return;
  var p=pt(e);
  if(g.part==="new"){
    var t=ed.tmp; ed.tmp=null;
    if(t&&Math.hypot((t.x2-t.x1)*p.w,(t.y2-t.y1)*p.h)>24){
      snapshot(); ed.dims.push(t); ed.sel=ed.dims.length-1; ed.seg=0; syncPanel(); redraw(); $("edVal").focus(); return;
    }
  } else if(g.part==="add"){
    ed.prev=null; var d=ed.dims[ed.sel];
    if(d){snapshot(); if(addPoint(d,projT(d,p),p)){syncPanel();redraw();$("edVal").focus();return} ed.undo.pop()}
  } else if(!g.moved){ed.undo.pop()}
  syncPanel(); redraw();
}
cv.addEventListener("pointerup",endDrag);
cv.addEventListener("pointercancel",endDrag);
$("edVal").addEventListener("input",function(e){
  var d=ed.dims[ed.sel]; if(!d) return;
  var v=e.target.value.replace(/[^0-9.,\-]/g,""); if(v!==e.target.value) e.target.value=v;
  d.vals[ed.seg].val=v; redraw();
});
$("edVal").addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();e.target.blur()}});
$("edUnit").addEventListener("change",function(e){ed.unit=e.target.value;var d=ed.dims[ed.sel];if(d){d.vals[ed.seg].unit=ed.unit;redraw()}});
$("edCol").addEventListener("change",function(e){var v=e.target.value==="auto"?"auto":+e.target.value;ed.col=v;var d=ed.dims[ed.sel];if(d)d.col=v;redraw()});
$("edScale").addEventListener("change",function(e){ed.scale=+e.target.value;redraw()});
$("segPrev").addEventListener("click",function(){ed.seg--;syncPanel();redraw();$("edVal").focus()});
$("segNext").addEventListener("click",function(){ed.seg++;syncPanel();redraw();$("edVal").focus()});
$("edDel").addEventListener("click",function(){if(ed.sel<0)return;snapshot();ed.dims.splice(ed.sel,1);ed.sel=-1;ed.seg=0;syncPanel();redraw()});
$("edUndo").addEventListener("click",function(){if(!ed.undo.length)return;ed.dims=JSON.parse(ed.undo.pop());ed.sel=-1;ed.seg=0;syncPanel();redraw()});
function setTool(t){ed.tool=t;syncPanel()}
$("toolSingle").addEventListener("click",function(){setTool("single")});
$("toolChain").addEventListener("click",function(){setTool("chain")});
$("toolEdit").addEventListener("click",function(){setTool("edit")});
$("toolPan").addEventListener("click",function(){setTool("pan")});
$("zoomIn").addEventListener("click",function(){var i=ZOOMS.indexOf(ed.zoom);if(i<ZOOMS.length-1)setZoom(ZOOMS[i+1])});
$("zoomOut").addEventListener("click",function(){var i=ZOOMS.indexOf(ed.zoom);if(i>0)setZoom(ZOOMS[i-1])});
$("edNewChain").addEventListener("click",function(){ed.sel=-1;ed.seg=0;syncPanel();redraw()});
$("edCancel").addEventListener("click",closeEditor);
window.addEventListener("resize",function(){if(!$("editor").hidden)applyZoom()});
$("edDone").addEventListener("click",function(){
  var p=ed.p; if(!p) return;
  var newDims=ed.dims.map(function(d){var c=JSON.parse(JSON.stringify(d));delete c._auto;return c});
  var changed=JSON.stringify(newDims)!==JSON.stringify(p.dims||[])||ed.scale!==(p.dimScale||1);
  var img=ed.img;
  if(!changed){closeEditor();return}
  var done;
  if(newDims.some(function(d){return d.vals.length})){
    var big=compositeCanvas(img,newDims,MAX_SIDE,ed.scale), small=compositeCanvas(img,newDims,360,ed.scale);
    done=canvasBlob(big,0.9).then(function(b){p.annBlob=b;p.thumbAnn=small.toDataURL("image/jpeg",0.7)});
  } else { p.annBlob=null; p.thumbAnn=null; done=Promise.resolve(); }
  done.then(function(){
    p.dims=newDims; p.dimScale=ed.scale; bumpRev(p); p.up.ann=false; p.up.json=false;
    return savePhoto(p);
  }).then(function(){
    if(cur===p){ if(curUrl)URL.revokeObjectURL(curUrl); curUrl=URL.createObjectURL(p.annBlob||p.blob); $("mImg").src=curUrl; showDimList(p); }
    closeEditor(); renderStatus(); renderList(); pump();
  });
});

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
  S.photos.forEach(function(p){p.fail=null;savePhoto(p)}); S.authFail=false; S.retryMs=15000; renderStatus(); renderList(); pump();
});
window.addEventListener("online",function(){S.retryMs=15000;renderStatus();pump();refreshList()});
window.addEventListener("offline",renderStatus);
document.addEventListener("visibilitychange",function(){if(!document.hidden)pump()});
document.addEventListener("keydown",function(e){
  if(e.key!=="Escape") return;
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


/* ---------- Drehen ---------- */
function rotatePhoto(dir){
  var p=cur; if(!p) return;
  $("mRotL").disabled=$("mRotR").disabled=true;
  blobToImage(p.blob).then(function(img){
    var c=document.createElement("canvas"); c.width=img.naturalHeight; c.height=img.naturalWidth;
    var x=c.getContext("2d"); x.translate(dir>0?c.width:0,dir>0?0:c.height); x.rotate(dir*Math.PI/2); x.drawImage(img,0,0);
    return canvasBlob(c,0.9).then(function(nb){
      p.blob=nb;
      return blobToImage(nb).then(function(ni){
        p.thumb=scaledCanvas(ni,360).toDataURL("image/jpeg",0.7);
        (p.dims||[]).forEach(function(d){
          var a=dir>0?[1-d.y1,d.x1]:[d.y1,1-d.x1], b=dir>0?[1-d.y2,d.x2]:[d.y2,1-d.x2];
          d.x1=a[0];d.y1=a[1];d.x2=b[0];d.y2=b[1];
        });
        if(p.annBlob){
          var big=compositeCanvas(ni,p.dims,MAX_SIDE,p.dimScale||1), sm=compositeCanvas(ni,p.dims,360,p.dimScale||1);
          p.thumbAnn=sm.toDataURL("image/jpeg",0.7);
          return canvasBlob(big,0.9).then(function(ab){p.annBlob=ab});
        }
      });
    });
  }).then(function(){
    if(p.up.jpg){p.jrev=(p.jrev||1)+1;p.up.jpg=false}
    p.up.ann=false; bumpRev(p); p.up.json=false;
    return savePhoto(p);
  }).then(function(){
    if(curUrl)URL.revokeObjectURL(curUrl); curUrl=URL.createObjectURL(p.annBlob||p.blob); $("mImg").src=curUrl;
    openModalMeta(p); renderStatus(); renderList(); pump();
  }).catch(function(){toast("Drehen ist fehlgeschlagen.")}).then(function(){$("mRotL").disabled=$("mRotR").disabled=false});
}
function openModalMeta(p){
  var st=photoState(p);
  $("mMeta").textContent=p.loc+" · "+jname(p)+" · "+(st==="u"?"hochgeladen":st==="f"?"Fehler: "+(p.fail&&p.fail.msg||""):"wartet auf Upload");
}
$("mRotL").addEventListener("click",function(){rotatePhoto(-1)});
$("mRotR").addEventListener("click",function(){rotatePhoto(1)});

/* ---------- Export: PDF und ZIP ---------- */
function u8(s){var a=new Uint8Array(s.length);for(var i=0;i<s.length;i++)a[i]=s.charCodeAt(i)&255;return a}
function cat(parts){
  var n=0,i;for(i=0;i<parts.length;i++)n+=parts[i].length;
  var o=new Uint8Array(n),off=0;for(i=0;i<parts.length;i++){o.set(parts[i],off);off+=parts[i].length}return o;
}
function pdfText(s){
  s=String(s).replace(/[„“”]/g,'"').replace(/[‚‘’]/g,"'").replace(/[–—]/g,"-").replace(/Σ/g,"Summe").replace(/…/g,"...").replace(/[\u0080-\u009f]/g,"?");
  var o="";for(var i=0;i<s.length;i++){var c=s.charCodeAt(i);o+=c>255?"?":s.charAt(i)}
  return o.replace(/\\/g,"\\\\").replace(/\(/g,"\\(").replace(/\)/g,"\\)");
}
function wrapText(t,n,maxLines){
  var words=String(t).replace(/\s+/g," ").trim().split(" "),lines=[],cur="";
  words.forEach(function(w){
    while(w.length>n){ if(cur){lines.push(cur);cur=""} lines.push(w.slice(0,n)); w=w.slice(n); }
    if((cur+" "+w).trim().length>n){lines.push(cur);cur=w}else cur=(cur+" "+w).trim();
  });
  if(cur) lines.push(cur);
  if(lines.length>maxLines){lines=lines.slice(0,maxLines);lines[maxLines-1]=lines[maxLines-1].slice(0,n-3)+"..."}
  return lines;
}
function makePdf(project,items){
  var objs=[],offs=[],body=[];
  function add(bytes){objs.push(bytes);return objs.length}
  objs.push(null,null,null,null);   // 1 Catalog, 2 Pages, 3 F1, 4 F2
  var pageIds=[];
  function stream(dict,data){return cat([u8(dict.replace("LEN",String(data.length))+"\nstream\n"),data,u8("\nendstream")])}
  function put(id,bytes){objs[id-1]=bytes}
  for(var i=0;i<items.length;i+=2){
    var group=items.slice(i,i+2), xo="", cs="";
    var pgNo=i/2+1;
    cs+="BT /F2 11 Tf 40 810 Td ("+pdfText(project)+") Tj ET\n";
    cs+="BT /F1 9 Tf 40 24 Td (Seite "+pgNo+" von "+Math.ceil(items.length/2)+") Tj ET\n";
    group.forEach(function(it,gi){
      var imId=add(stream("<< /Type /XObject /Subtype /Image /Width "+it.w+" /Height "+it.h+" /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length LEN >>",it.jpeg));
      var name="Im"+(gi+1); xo+="/"+name+" "+imId+" 0 R ";
      var top=gi===0?790:420, s=Math.min(515/it.w,250/it.h), iw=it.w*s, ih=it.h*s;
      cs+="q "+iw.toFixed(1)+" 0 0 "+ih.toFixed(1)+" 40 "+(top-ih).toFixed(1)+" cm /"+name+" Do Q\n";
      var y=top-ih-16;
      cs+="BT /F2 10 Tf 40 "+y.toFixed(1)+" Td ("+pdfText(it.head)+") Tj ET\n";
      it.lines.forEach(function(l){y-=12.5;cs+="BT /F1 10 Tf 40 "+y.toFixed(1)+" Td ("+pdfText(l)+") Tj ET\n"});
    });
    var cId=add(stream("<< /Length LEN >>",u8(cs)));
    var pId=add(u8("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents "+cId+" 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >> /XObject << "+xo+">> >> >>"));
    pageIds.push(pId);
  }
  put(1,u8("<< /Type /Catalog /Pages 2 0 R >>"));
  put(2,u8("<< /Type /Pages /Kids ["+pageIds.map(function(x){return x+" 0 R"}).join(" ")+"] /Count "+pageIds.length+" >>"));
  put(3,u8("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"));
  put(4,u8("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"));
  var out=[u8("%PDF-1.4\n")], pos=9, xref="xref\n0 "+(objs.length+1)+"\n0000000000 65535 f \n";
  objs.forEach(function(o,idx){
    var head=u8((idx+1)+" 0 obj\n"), tail=u8("\nendobj\n");
    xref+=("0000000000"+pos).slice(-10)+" 00000 n \n";
    out.push(head,o,tail); pos+=head.length+o.length+tail.length;
  });
  out.push(u8(xref+"trailer\n<< /Size "+(objs.length+1)+" /Root 1 0 R >>\nstartxref\n"+pos+"\n%%EOF"));
  return new Blob([cat(out)],{type:"application/pdf"});
}
var CRC=null;
function crc32(b){
  if(!CRC){CRC=new Uint32Array(256);for(var n=0;n<256;n++){var c=n;for(var k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;CRC[n]=c>>>0}}
  var c2=0xFFFFFFFF;for(var i=0;i<b.length;i++)c2=CRC[(c2^b[i])&255]^(c2>>>8);return (c2^0xFFFFFFFF)>>>0;
}
function makeZip(files){
  var d=new Date(), dt=((d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1))&0xFFFF, dd=(((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate())&0xFFFF;
  var enc=new TextEncoder(), locals=[], cds=[], off=0;
  files.forEach(function(f){
    var nm=enc.encode(f.name), crc=crc32(f.data), h=new DataView(new ArrayBuffer(30));
    h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(8,0,true);h.setUint16(10,dt,true);h.setUint16(12,dd,true);
    h.setUint32(14,crc,true);h.setUint32(18,f.data.length,true);h.setUint32(22,f.data.length,true);h.setUint16(26,nm.length,true);h.setUint16(28,0,true);
    var lh=new Uint8Array(h.buffer);
    locals.push(lh,nm,f.data);
    var c=new DataView(new ArrayBuffer(46));
    c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x0800,true);c.setUint16(10,0,true);c.setUint16(12,dt,true);c.setUint16(14,dd,true);
    c.setUint32(16,crc,true);c.setUint32(20,f.data.length,true);c.setUint32(24,f.data.length,true);c.setUint16(28,nm.length,true);c.setUint32(42,off,true);
    cds.push(new Uint8Array(c.buffer),nm);
    off+=30+nm.length+f.data.length;
  });
  var cdSize=0;cds.forEach(function(x){cdSize+=x.length});
  var e=new DataView(new ArrayBuffer(22));
  e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,cdSize,true);e.setUint32(16,off,true);
  return new Blob(locals.concat(cds,[new Uint8Array(e.buffer)]),{type:"application/zip"});
}
function deliver(blob,name,type){
  var file=null; try{file=new File([blob],name,{type:type})}catch(e){}
  function dl(){
    var u=URL.createObjectURL(blob), a=document.createElement("a"); a.href=u; a.download=name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function(){URL.revokeObjectURL(u)},60000);
  }
  if(file&&navigator.canShare&&navigator.canShare({files:[file]})&&/iPad|iPhone|iPod|Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1){
    return navigator.share({files:[file],title:name}).catch(function(e){if(e&&e.name!=="AbortError")dl()});
  }
  dl(); return Promise.resolve();
}
function exportList(){
  var sel=$("expLoc").value;
  var order=allLocs();
  return S.photos.filter(function(p){return p.project===S.project&&(!sel||p.loc===sel)}).sort(function(a,b){
    return (order.indexOf(a.loc)-order.indexOf(b.loc))||(a.time-b.time);
  });
}
function expMsg(cls,m){$("expResult").innerHTML='<div class="result '+cls+'">'+esc(m)+'</div>'}
function buildPdf(){
  var list=exportList(); if(!list.length){expMsg("warn","Keine Fotos im gewählten Umfang.");return}
  expMsg("warn","Erstelle PDF (0 von "+list.length+") …");
  $("pdfBtn").disabled=true;
  var items=[];
  list.reduce(function(ch,p,i){
    return ch.then(function(){return blobToImage(p.annBlob||p.blob)}).then(function(img){
      var c=scaledCanvas(img,1500);
      return canvasBlob(c,0.82).then(function(b){return b.arrayBuffer()}).then(function(buf){
        var tot=(p.dims||[]).map(function(d){var t=chainTotal(d);return d.vals.map(fmtSeg).join(" + ")+(t?" = "+t:"")}).join("; ");
        var lines=[]; if(p.note) lines=lines.concat(wrapText("Kommentar: "+p.note,95,5));
        if(tot) lines=lines.concat(wrapText("Maße: "+tot,95,4));
        items.push({w:c.width,h:c.height,jpeg:new Uint8Array(buf),head:p.loc+"  |  "+new Date(p.time).toLocaleString("de-DE")+"  |  "+jname(p),lines:lines});
        expMsg("warn","Erstelle PDF ("+(i+1)+" von "+list.length+") …");
      });
    });
  },Promise.resolve()).then(function(){
    var name=safeName(S.project)+(($("expLoc").value)?"_"+safeName($("expLoc").value):"")+"_Bericht.pdf";
    return deliver(makePdf(S.project,items),name,"application/pdf").then(function(){expMsg("ok","PDF erstellt: "+name)});
  }).catch(function(){expMsg("bad","Das PDF konnte nicht erstellt werden (zu wenig Speicher?). Wähle einen einzelnen Ort.")}).then(function(){$("pdfBtn").disabled=false});
}
function buildZip(){
  var list=exportList(); if(!list.length){expMsg("warn","Keine Fotos im gewählten Umfang.");return}
  $("zipBtn").disabled=true; expMsg("warn","Erstelle Sicherung …");
  var files=[], root=safeName(S.project)+"/";
  list.reduce(function(ch,p){
    return ch.then(function(){
      var dir=root+safeName(p.loc)+"/", parts=partsOf(p);
      return parts.reduce(function(c2,k){
        return c2.then(function(){var f=jobFile(p,k);return f.blob.arrayBuffer().then(function(b){files.push({name:dir+f.name,data:new Uint8Array(b)})})});
      },Promise.resolve());
    });
  },Promise.resolve()).then(function(){
    var name=safeName(S.project)+(($("expLoc").value)?"_"+safeName($("expLoc").value):"")+"_Sicherung.zip";
    return deliver(makeZip(files),name,"application/zip").then(function(){expMsg("ok","Sicherung erstellt: "+name+" ("+files.length+" Dateien)")});
  }).catch(function(){expMsg("bad","Die Sicherung konnte nicht erstellt werden.")}).then(function(){$("zipBtn").disabled=false});
}
$("pdfBtn").addEventListener("click",buildPdf);
$("zipBtn").addEventListener("click",buildZip);

/* ---------- Speicher aufräumen ---------- */
function mb(n){return (n/1048576).toFixed(1).replace(".",",")+" MB"}
function doneList(){return S.photos.filter(function(p){return !p.fail&&!pendingParts(p).length&&S.current!==p.id})}
function refreshStorage(){
  var d=doneList(), sz=0; d.forEach(function(p){sz+=(p.blob?p.blob.size:0)+(p.annBlob?p.annBlob.size:0)});
  var t="Auf dem Gerät: "+S.photos.length+" Fotos. Davon vollständig hochgeladen: "+d.length+" (ca. "+mb(sz)+").";
  $("storInfo").textContent=t; $("cleanBtn").disabled=!d.length; $("cleanBtn").textContent="Hochgeladene Fotos vom Gerät löschen"; $("cleanBtn").removeAttribute("data-sure");
  if(navigator.storage&&navigator.storage.estimate) navigator.storage.estimate().then(function(e){
    if(e&&e.usage!=null&&e.quota) $("storInfo").textContent=t+" Belegt laut Browser: "+mb(e.usage)+" von "+mb(e.quota)+".";
  }).catch(function(){});
}
$("cleanBtn").addEventListener("click",function(){
  var b=$("cleanBtn"), d=doneList();
  if(b.getAttribute("data-sure")!=="1"){b.setAttribute("data-sure","1");b.textContent="Wirklich "+d.length+" Fotos löschen?";return}
  var ids=d.map(function(p){return p.id});
  dbWrite(function(st){ids.forEach(function(id){st.delete(id)})}).then(function(){
    S.photos=S.photos.filter(function(p){return ids.indexOf(p.id)<0});
    renderAll(); refreshStorage(); $("cleanResult").innerHTML='<div class="result ok">'+ids.length+' Fotos vom Gerät gelöscht. Sie bleiben im Teams-Ordner.</div>';
  }).catch(function(){$("cleanResult").innerHTML='<div class="result bad">Löschen ist fehlgeschlagen.</div>'});
});
function prepSettingsExtras(){
  $("expProj").textContent=S.project;
  $("expLoc").innerHTML='<option value="">Alle Orte</option>'+allLocs().filter(function(l){return S.photos.some(function(p){return p.project===S.project&&p.loc===l})}).map(function(l){return '<option>'+esc(l)+'</option>'}).join("");
  $("expResult").innerHTML=""; $("cleanResult").innerHTML=""; refreshStorage();
}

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
  if(navigator.storage&&navigator.storage.persist) navigator.storage.persist().catch(function(){});
  if("serviceWorker" in navigator && (location.protocol==="https:"||location.hostname==="localhost"||location.hostname==="127.0.0.1")){
    navigator.serviceWorker.register("sw.js").catch(function(){});
  }
}
init();
})();
