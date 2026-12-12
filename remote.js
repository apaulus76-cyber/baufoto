"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Frühere Fotos aus Teams ansehen (über den Abfrage-Flow, Adresse der Projektliste) */
var rem={files:[],cache:{},stop:false,loading:false,viewUrl:null};
function remLoc(){return $("remLoc").value}
function remKey(n,loc){return S.project+"|"+(loc||remLoc())+"|"+n}
function remListKey(){return "bf_rl|"+S.project+"|"+remLoc()}
/* Schutz für den Abfrage-Flow: gleiche Abfragen werden zusammengelegt, höchstens 4 gleichzeitig, höchstens 90 pro Minute (Notbremse) */
var remQ={fly:{},run:0,wait:[],t:[]};
/* M1: Antwort-Speicher für Dateilisten („files“). Gleiche Liste innerhalb von 3 s kommt aus dem Speicher statt aus dem Flow (fängt nur gleichzeitige Doppelabfragen verschiedener Module ab;
   länger darf die Frist nicht sein, sonst bremst sie den Live-Takt des Grundriss-Abgleichs von 5 s).
   Beide Pfadformen (Bereich „03 Notizen“ + Ort „_sync“ und Bereich „03 Notizen/_sync“) ergeben denselben Schlüssel.
   Geleert wird bei jedem Upload und Löschen des Projekts; Fehler und 404 werden nie gemerkt; fresh:true (Nachweis nach Upload) umgeht den Speicher.
   Abschalten: localStorage bf_remcacheoff=true. */
var REM_TTL=3000, remC={d:{},gen:0};
function remCacheOff(){ try{ return store.get("bf_remcacheoff",false)===true }catch(e){ return false } }
function remCKey(b){ return [b.project||"",[b.area||"02 Fotos",b.location||""].filter(Boolean).join("/")].join("|") }
function remInval(project){
  remC.gen++; remQ.fly={};
  if(project==null){ remC.d={}; return }
  Object.keys(remC.d).forEach(function(k){ if(k.indexOf(project+"|")===0) delete remC.d[k] });
}
function remCall(body,opt){
  var rd=body&&(body.action==="files"||body.action==="file"||body.action==="list"), wr=body&&body.action==="delete";
  var fresh=!!(opt&&opt.fresh)||remCacheOff();
  if(wr) remInval(body.project);
  var ck=null; if(body&&body.action==="files"&&!fresh){
    ck=remCKey(body); var hit=remC.d[ck];
    if(hit&&Date.now()-hit.t<REM_TTL) return Promise.resolve(JSON.parse(hit.j));
  }
  var k=JSON.stringify(body||{});
  if(rd&&!fresh&&remQ.fly[k]) return remQ.fly[k];
  var gen=remC.gen;
  var p=new Promise(function(ok,no){ remQ.wait.push({body:body,ok:ok,no:no}); remPump() });
  if(wr) p.then(function(){ remInval(body.project) },function(){ remInval(body.project) });
  if(ck) p=p.then(function(r){ if(gen===remC.gen&&r&&Array.isArray(r.files)) remC.d[ck]={t:Date.now(),j:JSON.stringify(r)}; return r });
  if(rd&&!fresh){ remQ.fly[k]=p; var clr=function(){ if(remQ.fly[k]===p) delete remQ.fly[k] }; p.then(clr,clr) }
  return p;
}
/* jeder Upload macht die gemerkten Listen des Projekts ungültig (vor und nach dem Senden) */
if(typeof sendRaw==="function"){ var remSendRaw=sendRaw; sendRaw=function(cfg,payload,ms){
  var pr=payload&&payload.project; remInval(pr);
  return remSendRaw.apply(this,arguments).then(function(r){ remInval(pr); return r },function(e){ remInval(pr); throw e });
} }
/* Ein ausdrücklich angestoßener Abgleich (Aufruf mit true: „Jetzt abgleichen“, online, Start, Tippen nach Ruhe) liest immer frisch.
   Die Hülle wird nach dem Laden aller Skripte gesetzt. */
window.addEventListener("load",function(){
  ["sySync","tpSync","ksSync","lkSync","plSync","tkSync"].forEach(function(n){
    var f=window[n]; if(typeof f!=="function") return;
    window[n]=function(force){ if(force===true) remInval(); return f.apply(this,arguments) };
  });
});
/* Laufzeit der Flow-Aufrufe (gleitender Mittelwert) und letzte Bedienung: daraus ergibt sich der Takt des Abgleichs */
var remLatMs=0, remAct=Date.now();
function remLat(ms){ remLatMs=remLatMs?remLatMs*0.7+ms*0.3:ms }
["keydown","touchstart"].forEach(function(ev){ document.addEventListener(ev,function(){ remAct=Date.now() },{passive:true,capture:true}) });
/* Faktor >=1: Flow langsam (>4 s) oder niemand bedient die App -> seltener abfragen */
function remCalm(){
  var f=1, idle=Date.now()-remAct;
  if(remLatMs>8000) f=4; else if(remLatMs>4000) f=2;
  if(idle>300000) f*=30; else if(idle>90000) f*=6;   /* Power Automate drosselt bei zu vielen Läufen: ohne Bedienung kaum noch abfragen */
  return f;
}
/* Erste Berührung nach längerer Ruhe: sofort abgleichen */
document.addEventListener("pointerdown",function(){
  var was=remAct; remAct=Date.now();
  if(Date.now()-was>300000) setTimeout(function(){ try{ if(typeof tpSync==="function") tpSync(true); if(typeof sySync==="function") sySync(true) }catch(e){} },600);
},{passive:true,capture:true});
function remStau(){ return remQ.run>=3||remQ.wait.length>4 }
function remPump(){
  var now=Date.now(); remQ.t=remQ.t.filter(function(x){return now-x<60000});
  while(remQ.wait.length&&remQ.run<4&&remQ.t.length<90){
    var j=remQ.wait.shift(); remQ.run++; remQ.t.push(now);
    (function(j){ var t0=Date.now();
      remCall0(j.body).then(function(r){ remLat(Date.now()-t0); j.ok(r) },function(e){ remLat(Date.now()-t0); j.no(e) }).then(function(){ remQ.run--; remPump() }) })(j);
  }
  if(remQ.wait.length&&!remQ.tm) remQ.tm=setTimeout(function(){ remQ.tm=0; remPump() },2000);
}
function remCall0(body){
  var c=getCfg();
  if(!c||!c.listUrl) return Promise.reject(new Error("Die Adresse der Projektliste (Abfrage-Flow) ist nicht eingerichtet."));
  if(!online()) return Promise.reject(new Error("Offline."));
  var ctrl=new AbortController(), to=setTimeout(function(){ctrl.abort()},120000);
  return fetch(c.listUrl,{method:"POST",headers:{"Content-Type":"text/plain;charset=UTF-8"},
    body:JSON.stringify(Object.assign({key:c.key},body)),mode:"cors",credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer",signal:ctrl.signal}).then(function(r){
    clearTimeout(to);
    if(r.status===404){var e=new Error("Nichts gefunden."); e.code=404; throw e}
    if(r.status===401||r.status===403) throw new Error("Schlüssel abgelehnt (401).");
    if(!r.ok) throw new Error("Der Flow antwortet mit Fehler "+r.status+".");
    return r.json();
  },function(){clearTimeout(to);throw new Error("Keine Antwort vom Flow.")});
}
function remGroup(files){
  var map={};
  files.forEach(function(f){
    var m=/^(.*?)(_bemasst(?:_r(\d+))?)?\.jpg$/i.exec(f.name||""); if(!m) return;
    var rev=m[2]?(m[3]?+m[3]:1):0, cur=map[m[1]];
    if(!cur||rev>cur.rev) map[m[1]]={base:m[1],name:f.name,size:+f.size||0,rev:rev,ann:!!m[2]};
  });
  return Object.keys(map).sort().map(function(k){return map[k]});
}
function remLabel(base){
  var m=/^(\d{4})-(\d{2})-(\d{2})_(\d{2})(\d{2})(\d{2})/.exec(base);
  return m?(m[3]+"."+m[2]+"."+m[1]+" "+m[4]+":"+m[5]):base;
}
function b64ToBlob(b64){var bin=atob(b64),a=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);return new Blob([a],{type:"image/jpeg"})}
function remFetchPhoto(name,loc){
  loc=loc||remLoc();
  return remCall({action:"file",project:projForFlow(S.project),location:safeName(loc),filename:name}).then(function(j){
    if(!j||typeof j.data!=="string") throw new Error("Unerwartete Antwort des Flows.");
    return blobToImage(b64ToBlob(j.data));
  }).then(function(img){
    var thumb=scaledCanvas(img,360).toDataURL("image/jpeg",0.7);
    return canvasBlob(scaledCanvas(img,1200),0.8).then(function(mid){
      var rec={id:remKey(name,loc),project:S.project,loc:loc,name:name,mid:mid,thumb:thumb,time:Date.now()};
      if(loc===remLoc()) rem.cache[name]=rec;
      return dbWriteS("remote",function(st){st.put(rec)}).catch(function(){}).then(function(){return rec});
    });
  });
}
function remRender(){
  var items=remGroup(rem.files), cached=0;
  $("remGrid").innerHTML=items.map(function(it){
    var rec=rem.cache[it.name]; if(rec) cached++;
    return '<button type="button" class="rt" data-n="'+esc(it.name)+'" aria-label="'+esc(remLabel(it.base))+'">'+
      (rec?'<img alt="" src="'+rec.thumb+'">':'<div class="ph0">nicht geladen<br>'+(it.size?(Math.round(it.size/104857.6)/10+" MB"):"")+'</div>')+
      '<span class="nb">'+esc(remLabel(it.base))+(it.ann?" · bemaßt":"")+'</span></button>';
  }).join("");
  var tot=0; items.forEach(function(it){ if(!rem.cache[it.name]) tot+=it.size });
  var info=items.length?(items.length+" Fotos im Team, davon "+cached+" auf diesem Gerät gemerkt."+(items.length>cached?" Tippe ein Foto an, um es zu laden, oder lade alle (ca. "+(Math.round(tot/104857.6)/10)+" MB).":"")):"Keine Fotos für diesen Ort gefunden.";
  if(!$("remInfo").getAttribute("data-msg")) $("remInfo").textContent=info;
  $("remAll").disabled=!items.length||items.length===cached||rem.loading;
}
function remMsg(m){ if(m){$("remInfo").setAttribute("data-msg","1");$("remInfo").textContent=m}else{$("remInfo").removeAttribute("data-msg")} }
function remRefresh(){
  rem.files=store.get(remListKey(),[]); rem.cache={}; remMsg("");
  var loc=remLoc(), proj=S.project;
  dbAllS("remote").then(function(all){
    all.forEach(function(r){ if(r.project===proj&&r.loc===loc) rem.cache[r.name]=r; });
    remRender();
  }).catch(function(){remRender()});
  if(!online()||!getCfg()||!getCfg().listUrl){ remMsg(!getCfg()||!getCfg().listUrl?"Der Abfrage-Flow ist nicht eingerichtet (Einstellungen). Gezeigt wird, was auf diesem Gerät gemerkt ist.":"Offline. Gezeigt wird, was auf diesem Gerät gemerkt ist."); return }
  remCall({action:"files",project:projForFlow(proj),location:safeName(loc)}).then(function(j){
    if(!j||!Array.isArray(j.files)) throw new Error("Unerwartete Antwort des Flows.");
    if(remLoc()!==loc||S.project!==proj) return;
    rem.files=j.files; store.set("bf_rl|"+proj+"|"+loc,j.files); remRender();
  },function(e){
    if(remLoc()!==loc) return;
    if(e.code===404){ rem.files=[]; store.set("bf_rl|"+proj+"|"+loc,[]); remRender(); }
    else remMsg("Liste konnte nicht geladen werden: "+e.message+" Gezeigt wird, was auf diesem Gerät gemerkt ist.");
  });
}
function openRem(){
  $("remProj").textContent=S.project;
  $("remLoc").innerHTML=allLocs().map(function(l){return '<option'+(l===S.loc?' selected':'')+'>'+esc(l)+'</option>'}).join("");
  rem.stop=false; $("remModal").hidden=false; remRefresh();
}
function remShow(rec){
  if(rem.viewUrl) URL.revokeObjectURL(rem.viewUrl);
  rem.viewUrl=URL.createObjectURL(rec.mid); $("remImg").src=rem.viewUrl;
  $("remMeta").textContent=rec.loc+" · "+rec.name+" · gemerkt (verkleinert auf 1200 Pixel)";
  $("remView").hidden=false;
}
$("remBtn").addEventListener("click",openRem);
$("remLoc").addEventListener("change",remRefresh);
$("remClose").addEventListener("click",function(){rem.stop=true;$("remModal").hidden=true});
$("remViewClose").addEventListener("click",function(){$("remView").hidden=true;if(rem.viewUrl){URL.revokeObjectURL(rem.viewUrl);rem.viewUrl=null}});
$("remGrid").addEventListener("click",function(e){
  var b=e.target.closest(".rt"); if(!b) return;
  var name=b.getAttribute("data-n"), rec=rem.cache[name];
  if(rec){remShow(rec);return}
  remMsg("Lade Foto …");
  remFetchPhoto(name).then(function(r){remMsg("");remRender();remShow(r)},function(err){remMsg("Foto konnte nicht geladen werden: "+err.message)});
});
$("remAll").addEventListener("click",function(){
  var items=remGroup(rem.files).filter(function(it){return !rem.cache[it.name]}), i=0;
  if(!items.length) return;
  rem.loading=true; rem.stop=false; $("remAll").disabled=true;
  function next(){
    if(rem.stop||i>=items.length){ rem.loading=false; remMsg(rem.stop?"":""); remRender(); return Promise.resolve() }
    remMsg("Lade Foto "+(i+1)+" von "+items.length+" …");
    return remFetchPhoto(items[i].name).then(function(){i++;remRender();remMsg("Lade Foto "+Math.min(i+1,items.length)+" von "+items.length+" …");return next()},function(err){
      rem.loading=false; remMsg("Abgebrochen bei Foto "+(i+1)+": "+err.message); remRender();
    });
  }
  next();
});
$("remClear").addEventListener("click",function(){
  var b=$("remClear");
  if(b.getAttribute("data-sure")!=="1"){b.setAttribute("data-sure","1");b.textContent="Wirklich löschen? Nochmal tippen";setTimeout(function(){b.removeAttribute("data-sure");b.textContent="Gemerkte Teams-Vorschauen vom Gerät löschen"},4000);return}
  b.removeAttribute("data-sure"); b.textContent="Gemerkte Teams-Vorschauen vom Gerät löschen";
  dbWriteS("remote",function(st){st.clear()}).then(function(){rem.cache={};$("cleanResult").innerHTML='<div class="result ok">Gemerkte Teams-Vorschauen gelöscht. Die Fotos im Team sind unverändert.</div>'});
});
