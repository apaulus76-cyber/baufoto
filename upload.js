"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Upload-Warteschlange, Projektliste, Verbindungstest (klassisches Skript, gemeinsamer Scope mit den anderen Dateien) */
/* ---------- Upload-Warteschlange ---------- */
function rv(p){return (p.rev&&p.rev>1)?"_r"+p.rev:""}
function jname(p){return p.base+((p.jrev&&p.jrev>1)?"_r"+p.jrev:"")+".jpg"}
function metaOf(p){
  return {
    app:"BauLog "+VERSION, project:p.project, location:p.loc, photo:jname(p),
    pin:p.pin?{plan:p.pin.planName,planId:p.pin.plan,pin:p.pin.label,pinId:p.pin.id,position:[p.pin.x,p.pin.y]}:null,
    annotated:p.annBlob?(p.base+"_bemasst"+rv(p)+".jpg"):null,
    taken:new Date(p.time).toISOString(), comment:p.note||"", revision:p.rev||1,
    extension:extOn(p.ext)?{left:p.ext[0],top:p.ext[1],right:p.ext[2],bottom:p.ext[3]}:null, drawings:(p.strokes||[]).length,
    loupes:(p.loupes||[]).map(function(l){return {source:[l.rx,l.ry,l.rw,l.rh],position:[l.px,l.py],zoom:l.sc}}),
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
function noteFile(n,i){return "Seite-"+pad(i+1,2)+((n.rev&&n.rev>1)?"_r"+n.rev:"")+".jpg"}
function metaName(n){return "Verknuepfung"+((n.rev&&n.rev>1)?"_r"+n.rev:"")+".json"}
function noteNames(n){var a=n.pages.map(function(_,i){return noteFile(n,i)}); a.push(metaName(n)); return a}
function noteAllUp(n){return noteNames(n).every(function(x){return n.up[x]})}
function projForFlow(name){return S.plist.indexOf(name)>=0?name:safeName(name)}
function pnQueue(){ return store.get("bf_pnew",[]) }
function pnPending(name){ return pnQueue().some(function(x){return x.name===name}) }
var UP_PAR=3, upFly={};   /* bis zu 3 Dateien gleichzeitig; upFly merkt, was gerade unterwegs ist */
function upFlyN(){ return Object.keys(upFly).filter(function(k){return k!=="#s"}).length }
function nextJob(){
  if(upFly["#s"]) return null;   /* Pläne/Aufgaben/Dokumente laufen einzeln */
  var list=S.photos.slice().sort(function(a,b){return a.time-b.time});
  for(var i=0;i<list.length;i++){
    var p=list[i]; if(p.fail||p.deleted||pnPending(p.project)) continue;
    var pend=pendingParts(p).filter(function(k){return !upFly[p.id+"|"+k]}); if(pend.length) return {p:p,k:pend[0]};
  }
  var ns=S.notes.slice().sort(function(a,b){return a.time-b.time});
  for(var j=0;j<ns.length;j++){
    var n=ns[j]; if(n.fail||n.deleted||!n.ready||pnPending(n.project)) continue;
    var nms=noteNames(n); for(var pg=0;pg<nms.length;pg++){ if(!n.up[nms[pg]]&&!upFly[n.id+"|"+nms[pg]]) return {n:n,i:pg,name:nms[pg]}; }
  }
  if(upFlyN()>0) return null;   /* erst die laufenden Fotos fertig, dann Pläne/Aufgaben/Dokumente */
  return plNextJob()||tkNextJob()||(typeof dgNextJob==="function"?dgNextJob():null);
}
// Ergebnis: ok | dup | auth | bad | nofolder | retry | net
function sendRaw(cfg,payload,ms){
  var ctrl=new AbortController(), to=setTimeout(function(){ctrl.abort()},ms||90000);
  var body={key:cfg.key,project:payload.project,location:payload.location,filename:payload.filename,data:payload.data};
  if(payload.area) body.area=payload.area;
  if(payload.create) body.create=true;
  if(payload.ordner) body.ordner=payload.ordner;   /* Kanalordner 01–10 (nur Dokumente), der Flow prüft die Namen genau */
  return fetch(cfg.url,{
    method:"POST", headers:{"Content-Type":"text/plain;charset=UTF-8"},   // einfache Anfrage: kein CORS-Vorabaufruf nötig
    body:JSON.stringify(body),
    mode:"cors", credentials:"omit", cache:"no-store", referrerPolicy:"no-referrer", signal:ctrl.signal
  }).then(function(r){
    clearTimeout(to);
    if(r.status>=200&&r.status<300) return "ok";
    if(r.status===409) return "dup";
    if(r.status===401||r.status===403) return "auth";
    if(r.status===400||r.status===413) return "bad";
    if(r.status===404) return "nofolder";
    return "retry";
  },function(e){clearTimeout(to);return (e&&e.name==="AbortError")?"timeout":"net"}).then(function(x){ try{ if(typeof remBust==="function") remBust() }catch(e){} return x });   /* nach jedem Upload: gespeicherte Dateilisten verwerfen (M1) */
}
/* ---------- Nachweis in SharePoint (Abfrage-Flow „files“) und Ordner anlegen ---------- */
// liefert die Dateiliste eines Ortes, null wenn der Ordner fehlt (404)
function vrList(project,loc,area){
  var b={action:"files",project:project,location:loc}; if(area) b.area=area;
  return remCall(b).then(function(j){return (j&&Array.isArray(j.files))?j.files:[]},function(e){ if(e&&e.code===404) return null; throw e });
}
function vrHas(files,name){ return !!files&&files.some(function(f){return f&&f.name===name}) }
// Ergebnis: ok (Datei liegt da) | missing (Ordner da, Datei fehlt) | nofolder | unk (nicht prüfbar)
function vrCheck(pl){
  var c=getCfg(); if(!c||!c.listUrl||!pl) return Promise.resolve("unk");
  var waits=[0,3000,8000], i=0;
  var loc=pl.location||"", area=pl.area||"";
  if(loc&&area){ area=area+"/"+loc; loc="" }            // Unterordner eines Bereichs, z. B. „03 Notizen/Flur“
  function once(){ return vrList(pl.project,loc,area).then(function(fl){ if(fl===null) return "nofolder"; if(vrHas(fl,pl.filename)) return "ok"; return fl.length>=250?"unk":"missing" },function(){return "unk"}) }
  function loop(){ return new Promise(function(r){setTimeout(r,waits[i])}).then(once).then(function(v){ i++; if(v==="ok"||v==="unk"||i>=waits.length) return v; return loop() }) }
  return loop();
}
// Ortsordner im Kanal anlegen (feste App-Namen, z. B. „Behandlung 1“). Merkt sich offene Aufträge, auch offline.
var ORT_MARK="_Ordner.txt";
function ortQueue(project,loc){
  if(!project||!loc) return; loc=safeName(loc);
  var q=store.get("bf_mkq",[]); if(!q.some(function(x){return x.p===project&&x.l===loc})){ q.push({p:project,l:loc}); store.set("bf_mkq",q) }
  ortRun();
}
var ortBusy=false;
function ortRun(){
  var c=getCfg(); if(ortBusy||!c||!c.listUrl||!online()) return Promise.resolve();
  var q=store.get("bf_mkq",[]); if(!q.length) return Promise.resolve();
  ortBusy=true; var it=q[0], pr=projForFlow(it.p);
  function done(ok,msg){
    var rest=store.get("bf_mkq",[]).filter(function(x){return !(x.p===it.p&&x.l===it.l)}); store.set("bf_mkq",rest);
    if(msg) toast(msg); ortBusy=false; return ortRun();
  }
  if(S.plist.length&&S.plist.indexOf(it.p)<0) return done(false);     // Projekt gibt es im Team nicht: nichts anlegen
  return vrList(pr,it.l).then(function(fl){
    if(fl!==null) return done(true);                                   // Ordner ist schon da
    var data=btoa("Ordner von BauLog angelegt.");
    return sendRaw(c,{project:pr,location:it.l,filename:ORT_MARK,data:data,area:"",create:true}).then(function(r){
      if(r==="net"||r==="timeout"||r==="retry"||r==="auth"){ ortBusy=false; return }   // später noch einmal
      return vrCheck({project:pr,location:it.l,filename:ORT_MARK,area:""}).then(function(v){
        if(v==="ok") return done(true,"Ordner „"+it.l+"“ ist im Kanal angelegt.");
        if(v==="unk"){ ortBusy=false; return }
        return done(false,"Der Ordner „"+it.l+"“ konnte im Kanal nicht angelegt werden. Er entsteht mit dem ersten Foto, falls der Flow das zulässt.");
      });
    });
  },function(){ ortBusy=false });
}
// Einmalige Prüfung: als „im Team“ markierte Fotos, die in SharePoint fehlen, werden neu hochgeladen
var vrDone={};
function vrRecheck(){
  var c=getCfg(); if(!c||!c.listUrl||!online()||S.pumping) return Promise.resolve();
  var grp={}, lim=Date.now()-30*864e5;
  S.photos.forEach(function(p){
    if(p.deleted||p.fail||p.time<lim||pendingParts(p).length||(p.vk&&p.vk.jpg)||(p.vchk||0)>=3) return;
    var k=p.project+"|"+p.loc; if(vrDone[k]) return; (grp[k]=grp[k]||[]).push(p);
  });
  var keys=Object.keys(grp), n=0;
  return keys.reduce(function(chain,k){ return chain.then(function(){
    var ps=grp[k], pr=projForFlow(ps[0].project), loc=safeName(ps[0].loc);
    return vrList(pr,loc).then(function(fl){
      vrDone[k]=1;
      var saves=[];
      ps.forEach(function(p){
        if(fl===null||(fl.length<900&&!vrHas(fl,jname(p)))){ p.vchk=(p.vchk||0)+1; if(p.vchk>=3){ p.fail={part:"jpg",msg:"Der Flow hat die Datei angenommen, sie liegt aber nach mehreren Versuchen nicht im Teams-Ordner „"+p.project+" / 02 Fotos / "+safeName(p.loc)+"“. Bitte den Flow „Baufoto-Upload“ prüfen (Laufverlauf)."} } else { p.up.jpg=false; n++ } saves.push(savePhoto(p)) }
        else if(vrHas(fl,jname(p))){ p.vk=p.vk||{}; p.vk.jpg=true; saves.push(savePhoto(p)) }
      });
      return Promise.all(saves);
    },function(){ vrRetry() });
  }) },Promise.resolve()).then(function(){
    renderStatus(); renderList();
    if(n){ toast(n+" Foto(s) waren als „im Team“ markiert, liegen aber nicht im Teams-Ordner. Sie werden jetzt erneut hochgeladen."); pump() }
  });
}
/* Einmal je Ordner prüfen, ob die eben hochgeladenen Fotos wirklich in Teams liegen (ersetzt die Prüfung nach jeder Datei) */
var vrTries=0;
function vrRetry(){   /* Abfrage-Flow langsam oder nicht erreichbar: später nochmal prüfen (1, 2, 3 … Minuten, höchstens 8 Mal) */
  if(vrTries>=8) return; vrTries++;
  clearTimeout(S.vrTimer); S.vrTimer=setTimeout(function(){ try{ vrRecheck() }catch(e){} },Math.min(60000*vrTries,300000));
}
function vrBatch(){
  vrTries=0;
  var t=S.vrTouched||{}; S.vrTouched={};
  Object.keys(t).forEach(function(k){ delete vrDone[k] });
  setTimeout(function(){ try{ vrRecheck() }catch(e){} },6000);   /* SharePoint braucht manchmal einige Sekunden, bis die Datei gelistet wird */
}
setTimeout(function(){ try{ vrRecheck(); ortRun() }catch(e){} },9000);
window.addEventListener("online",function(){ setTimeout(function(){ ortRun() },2500) });

/* Alle Uploads (Notizen, Protokolle, Pläne, Aufgaben, Dokumente …) gelten erst als abgelegt, wenn die Datei in SharePoint aufgelistet wird.
   Sonst kommt „retry“ zurück und der Aufrufer versucht es später erneut. payload.noverify schaltet die Prüfung ab. */
var vrWarned={};
function sendFile(cfg,payload,ms){
  return sendRaw(cfg,payload,ms).then(function(r){
    if((r!=="ok"&&r!=="dup")||payload.noverify) return r;
    return vrCheck(payload).then(function(v){
      if(v==="ok"||v==="unk") return r;
      var k=payload.project+"|"+(payload.area||"")+"|"+(payload.location||"")+"|"+payload.filename;
      if(!vrWarned[k]){ vrWarned[k]=1; toast("„"+payload.filename+"“ wurde vom Flow angenommen, liegt aber nicht im Teams-Ordner. Neuer Versuch folgt.") }
      return "retry";
    });
  });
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
  S.pumping=true; clearTimeout(S.retryTimer); wakeOn();
  function step(){
    var job=nextJob();
    if(!job){S.current=null;return Promise.resolve("idle")}
    if(job.pl||job.tk||job.dg){
      upFly["#s"]=1; function nx(){ delete upFly["#s"]; return step() }
      var sr=job.pl?plStep(job,cfg,nx):job.tk?tkStep(job,cfg,nx):dgStep(job,cfg,nx);
      return Promise.resolve(sr).then(function(r){ delete upFly["#s"]; return r },function(e){ delete upFly["#s"]; throw e });
    }
    var o=job.p||job.n, fkey=o.id+"|"+(job.p?job.k:job.name); upFly[fkey]=1;
    S.current=o.id; renderStatus(); renderList(); renderNoteList();
    var prep;
    if(job.p){
      var f=jobFile(job.p,job.k);
      prep=toB64(f.blob).then(function(d){return {project:projForFlow(o.project),location:safeName(o.loc),filename:f.name,data:d,area:""}});
    } else {
      prep=noteBlob(job.n,job.i).then(toB64).then(function(d){return {project:projForFlow(o.project),location:job.n.folder,filename:job.name,data:d,area:NOTE_AREA}});
    }
    var mk=o.project+"|"+(job.p?o.loc:job.n.folder);
    var plx=null;
    return prep.then(function(pl){ plx=pl; if((S.mkdirOk&&S.mkdirOk[mk])||S.plist.indexOf(o.project)>=0) pl.create=true; return sendRaw(cfg,pl)}).then(function(r){ delete upFly[fkey]; return r },function(e){ delete upFly[fkey]; throw e }).then(function(r){
      function save(){return job.p?savePhoto(job.p):saveNote(job.n)}
      function after(){renderStatus();renderList();renderNoteList();return step()}
      if(r==="ok"||r==="dup"){
        S.authFail=false;
        function markUp(ver){
          if(job.p){ job.p.up[job.k]=true; if(ver){ job.p.vk=job.p.vk||{}; job.p.vk[job.k]=true } } else job.n.up[job.name]=true;
          S.retryMs=15000; return save().then(after);
        }
        /* Prüfung gebündelt: nach dem Hochladen einmal je Ordner (vrBatch), nicht nach jeder Datei */
        S.vrTouched=S.vrTouched||{}; S.vrTouched[o.project+"|"+(job.p?o.loc:job.n.folder)]=1;
        return markUp(false);
      }
      if(r==="bad"){
        o.fail={part:job.k||job.name,msg:"Der Flow hat die Datei abgelehnt (400). Prüfe Namen und Dateigröße."};
        return save().then(after);
      }
      if(r==="nofolder"&&!(S.mkdirOk&&S.mkdirOk[mk])&&!(S.mkdirNo&&S.mkdirNo[mk])){
        S.mkdirOk=S.mkdirOk||{}; S.mkdirNo=S.mkdirNo||{};
        if(window.confirm("Der Ordner für „"+o.project+"“ / „"+(job.p?safeName(o.loc):job.n.folder)+"“ fehlt im Team.\n\nJetzt anlegen und die Datei dort ablegen?")){ S.mkdirOk[mk]=true; return step() }
        S.mkdirNo[mk]=true;
      }
      if(r==="nofolder"){
        o.fail={part:job.k||job.name,msg:"Den Projektordner „"+o.project+"“ gibt es im Team nicht. Lege ihn in Teams an oder wähle ein vorhandenes Projekt. (Das automatische Anlegen klappt nur, wenn der Flow die Angabe „create“ auswertet.)"};
        return save().then(after);
      }
      if(r==="auth"){S.authFail=true;return "auth"}
      return r;   // net / retry
    });
  }
  var pool=[]; for(var w=0;w<UP_PAR;w++) pool.push(step());
  return Promise.all(pool).then(function(rs){
    var r=rs.filter(function(x){return x&&x!=="idle"})[0]||"idle";
    S.pumping=false; wakeOff(); S.current=null; renderStatus(); renderList(); renderNoteList();
    if(r==="net"||r==="retry"||r==="timeout") schedulePump();
    else if(r!=="auth"){ if(nextJob()) return pump(); vrBatch() }
    try{ ortRun() }catch(e){}
  },function(){ upFly={};S.pumping=false; wakeOff();S.current=null;renderStatus();renderList();renderNoteList();schedulePump()});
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
    j.projects.forEach(function(n){ if(typeof n==="string"){n=n.trim(); if(n&&n.length<=120&&out.indexOf(n)<0&&n.toLowerCase()!=="forms"&&n.charAt(0)!=="_"&&!/^test[\s_-]*flow\s*\d*$/i.test(n)) out.push(n)} });
    /* Kunden mit mehreren Projekten: der Flow liefert zusätzlich "sub" = [{Name, Folders:[{Name}]}]. Unterordner "Projekt …" eines Kundenordners werden als "Kunde/Projekt …" gelistet. Schalter: bf_kdoff=1 */
    try{ if(Array.isArray(j.sub)&&localStorage.getItem("bf_kdoff")!=="1"){ j.sub.forEach(function(e){
      if(!e||typeof e.Name!=="string"||!Array.isArray(e.Folders)||e.Name.charAt(0)==="_"||e.Name.indexOf("/")>=0) return;
      e.Folders.forEach(function(f){ var m=f&&typeof f.Name==="string"?f.Name.trim():""; var n=e.Name.trim()+"/"+m;
        if(/^projekt(\s|$)/i.test(m)&&m.indexOf("/")<0&&n.length<=120&&out.indexOf(n)<0) out.push(n) }) }) } }catch(e){}
    if(out.length>3000) out=out.slice(0,3000);
    out.sort(function(a,b){return a.localeCompare(b,"de",{numeric:true,sensitivity:"base"})});
    return out;
  });
}
function refreshList(manual){
  var c=getCfg(); if(!c||!c.listUrl||!online()){ if(manual&&!$("projModal").hidden) $("projInfo").textContent=!c||!c.listUrl?"Keine Projektliste eingerichtet (Einstellungen).":"Offline. Es wird die zuletzt geladene Liste gezeigt."; return Promise.resolve(); }
  return fetchList(c.listUrl,c.key).then(function(l){
    S.plist=l; S.plistTime=Date.now(); store.set("bf_plist",l); store.set("bf_plist_t",S.plistTime);
    /* Projekt wurde inzwischen von Hand in Teams angelegt: Warteschlange "Teams-Ordner folgt" aufheben, damit Fotos und Dateien hochgeladen werden */
    try{
      var hit=0, ln=l.map(function(x){return x.toLowerCase().replace(/\s+/g," ")});
      pnQueue().forEach(function(x){
        if(l.indexOf(x.name)>=0){ if(typeof pnDone==="function"){ pnDone(x.name); hit++ } }
        else { var k=ln.indexOf(String(x.name).toLowerCase().replace(/\s+/g," ")); if(k>=0&&!S.nameHint) { S.nameHint=1; toast("Im Team heißt der Ordner „"+l[k]+"“, hier „"+x.name+"“. Die Schreibweise muss genau gleich sein: Projekt in der App mit genau diesem Namen neu wählen.") } }
      });
      if(hit){ toast("Projekt jetzt in Teams gefunden. Wartende Fotos und Dateien werden gesendet."); if(typeof pump==="function") pump() }
    }catch(e){}
    if(!$("projModal").hidden) renderProjList();
  },function(e){ if(!$("projModal").hidden) $("projInfo").textContent="Liste konnte nicht aktualisiert werden: "+e.message });
}
function renderProjList(){
  var q=$("projSearch").value.trim().toLowerCase(), rows=[];
  S.plist.forEach(function(n){rows.push({n:n,t:""})});
  S.projects.forEach(function(n){ if(S.plist.indexOf(n)<0) rows.push({n:n,t:pnPending(n)?"Teams-Ordner folgt":(S.plist.length?"nicht im Team":"lokal")}) });
  rows=rows.filter(function(r){return !q||r.n.toLowerCase().indexOf(q)>=0});
  var total=rows.length; rows=rows.slice(0,1000);
  $("projList").innerHTML=rows.map(function(r){
    return '<button type="button" role="option" aria-selected="'+(r.n===S.project)+'" data-p="'+esc(r.n)+'">'+esc(r.n)+(r.t?'<span class="tag">'+r.t+'</span>':'')+'</button>';
  }).join("")||'<div class="empty" style="padding:14px">Keine Treffer.</div>';
  var age=S.plistTime?" Stand "+new Date(S.plistTime).toLocaleString("de-DE")+".":"";
  if(!$("projInfo").getAttribute("data-msg")) $("projInfo").textContent=(S.plist.length?S.plist.length+" Projekte aus Teams.":"Noch keine Projektliste geladen.")+age+(total>1000?" Es werden 1000 von "+total+" Treffern gezeigt, bitte weiter eingrenzen.":"");
}
function openProjModal(){
  $("projSearch").value=""; $("projNewBox").hidden=true; $("projInfo").removeAttribute("data-msg");
  $("projModal").hidden=false; renderProjList(); refreshList(true); $("projSearch").focus();
}
function pickProject(n){
  S.project=n; store.set("bf_project",n); $("projModal").hidden=true; renderAll(); tkSync(false);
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
// Unterscheidet „Server nicht erreichbar“ von „Server antwortet ohne CORS-Header“. Die Probe enthält keinen Schlüssel und keine Daten.
function netProbe(url){
  if(!online()){ showResult("bad","Dieses Gerät ist offline. Verbinde dich mit dem Netz und teste noch einmal."); return }
  showResult("warn","Keine lesbare Antwort. Ich prüfe, ob der Server überhaupt erreichbar ist …");
  var c=new AbortController(), t=setTimeout(function(){c.abort()},15000);
  fetch(url,{method:"POST",mode:"no-cors",credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer",headers:{"Content-Type":"text/plain;charset=UTF-8"},body:"{}",signal:c.signal}).then(function(){
    clearTimeout(t);
    showResult("bad","Der Server ist erreichbar, aber seine Antwort darf von der App nicht gelesen werden. Meist ist der Flow ausgeschaltet, die Adresse abgelaufen oder unvollständig kopiert (Teil „sig=…“ fehlt), oder die Antwort des Flows hat den Header „Access-Control-Allow-Origin: *“ nicht. Prüfe in Power Automate: Flow eingeschaltet? Adresse aus dem Auslöser „Wenn eine HTTP-Anforderung empfangen wird“ neu kopieren?");
  },function(){
    clearTimeout(t);
    showResult("bad","Der Server ist nicht erreichbar. Mögliche Ursachen: Adresse falsch geschrieben, kein Internet, oder ein Firmen-Netz/VPN/Filter blockiert powerplatform.com. Teste mit mobilen Daten statt WLAN.");
  });
}
function testConnection(){
  var url=$("cfgUrl").value.trim(), key=$("cfgKey").value;
  if(!urlAllowed(url)){showResult("bad","Diese Adresse ist nicht erlaubt. Erwartet wird eine Power-Automate-Adresse (https://…powerplatform.com/… oder …logic.azure.com/…).");return}
  if(!key){showResult("bad","Bitte einen Schlüssel eintragen.");return}
  showResult("warn","Teste die Verbindung …");
  // Ungültige Testdatei: bei richtigem Schlüssel antwortet der Flow mit 400, bei falschem mit 401. Es wird nichts gespeichert.
  sendRaw({url:url,key:key},{project:"_verbindungstest",location:"_test",filename:"test.txt",data:"AA=="},40000).then(function(r){
    if(r==="bad"||r==="nofolder"){
      showResult("ok","Verbindung steht, der Schlüssel wird akzeptiert.");
      var lu=$("cfgListUrl").value.trim();
      if(lu){ if(!urlAllowed(lu)){showResult("bad","Die Adresse der Projektliste ist nicht erlaubt.");return}
        fetchList(lu,key).then(function(l){showResult("ok","Verbindung steht, der Schlüssel wird akzeptiert. Projektliste: "+l.length+" Projekte gefunden.")},function(e){showResult("bad","Foto-Flow in Ordnung, aber die Projektliste fehlt: "+e.message)}) }
    }
    else if(r==="auth") showResult("bad","Der Flow lehnt den Schlüssel ab (401). Prüfe den Schlüssel im Flow und hier.");
    else if(r==="ok"||r==="dup") showResult("warn","Der Flow hat die ungültige Testdatei angenommen. Seine Prüfungen greifen nicht. Bitte den Flow nach der Anleitung kontrollieren.");
    else if(r==="timeout") showResult("bad","Der Flow antwortet nicht innerhalb von 40 Sekunden. Er ist erreichbar, aber ausgelastet oder hängt: In Power Automate unter „Baufoto-Upload → Ausführungsverlauf“ stehen dann viele Läufe lange auf „Wird ausgeführt“. Warte, bis sie fertig sind (oder brich sie dort ab) und teste erneut. Auch ein großer, wiederholt gesendeter Anhang kann den Flow blockieren.");
    else if(r==="net") netProbe(url);
    else showResult("bad","Der Flow antwortet mit einem Fehler. Prüfe, ob er eingeschaltet ist und die Lizenz stimmt.");
  });
}

