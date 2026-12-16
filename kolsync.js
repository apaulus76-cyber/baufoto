"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Interne Kollegenliste geräteübergreifend. Die Liste (bf_staff) wird verschlüsselt (AES-GCM, Kennwort nur von dir)
   als Datei KOLLEGEN_rN.json im Team-Ordner eines frei wählbaren Projekts abgelegt und von allen deinen Geräten abgeglichen.
   Je Kollege gewinnt die neuere Änderung (Feld m), gelöschte bleiben als Marke (del). Das Kennwort bleibt nur auf dem Gerät (bf_stpwk). */
var ks={pw:"",msg:"",busy:false,t:0};
function ksPw(){ return ks.pw||store.get("bf_stpwk","")||"" }
function ksProj(){ return store.get("bf_stproj","")||S.project||"" }
function ksAll(){ var l=store.get("bf_staff",[]); return Array.isArray(l)?l.filter(function(x){return x&&x.id&&typeof x.n==="string"}).map(function(x){ return {id:String(x.id).slice(0,40),n:x.n.slice(0,60),f:String(x.f||"").slice(0,40),reg:String(x.reg||"").slice(0,30),q:String(x.q||"").slice(0,60),e:String(x.e||"").slice(0,120)||undefined,m:+x.m||0,del:x.del?true:undefined} }):[] }
function ksMerge(a,b){ var r={}; a.concat(b).forEach(function(x){ if(!r[x.id]||x.m>r[x.id].m) r[x.id]=x }); return Object.keys(r).map(function(k){return r[k]}) }
function ksSig(l){ return l.slice().sort(function(a,b){return a.id<b.id?-1:1}).map(function(x){return [x.id,x.m,x.del?1:0,x.n,x.f,x.reg,x.q,x.e||""].join("|")}).join("\n") }
function ksRemote(P,pw){
  var cfg=getCfg(); if(!cfg||!cfg.listUrl||!online()) return Promise.resolve(null);
  return remCall({action:"files",project:projForFlow(P),location:"",area:TK_AREA}).then(function(j){ return (j&&j.files)||[] },function(e){ if(e&&e.code===404) return []; throw e }).then(function(files){
    var best=0; files.forEach(function(f){ var m=/^KOLLEGEN_r(\d+)\.json$/i.exec(f.name||""); if(m&&+m[1]>best) best=+m[1] });
    if(!best) return {rev:0,list:null};
    return plGetJson(P,"KOLLEGEN_r"+best+".json",TK_AREA).then(function(f){ return ztDecr1(pw,f) }).then(function(o){ return {rev:best,list:ksAll2(o&&o.staff)} });
  }).catch(function(e){ if(/Kennwort/.test(e.message||"")) throw new Error("Das Kennwort passt nicht zur Kollegenliste im Team."); return null });
}
function ksAll2(l){ var keep=store.get("bf_staff",[]); store.set("bf_staff",Array.isArray(l)?l:[]); var r=ksAll(); store.set("bf_staff",keep); return r }
function ksSync(manual){
  var pw=ksPw(), P=ksProj(), cfg=getCfg();
  if(!pw){ ks.msg="Noch kein Kennwort festgelegt."; return Promise.resolve() }
  if(!P){ ks.msg="Bitte ein Team-Projekt für die interne Liste wählen."; return Promise.resolve() }
  if(!cfg||!cfg.listUrl){ ks.msg="Der Abfrage-Flow ist nicht eingerichtet."; return Promise.resolve() }
  if(!online()){ ks.msg="Offline. Der Abgleich folgt, sobald du wieder online bist."; return Promise.resolve() }
  if(ks.busy) return Promise.resolve(); ks.busy=true;
  return ksRemote(P,pw).then(function(r){
    if(!r) throw new Error("Keine Verbindung.");
    var loc=ksAll(), merged=ksMerge(loc,r.list||[]), gotNew=ksSig(merged)!==ksSig(loc);
    if(gotNew) store.set("bf_staff",merged);
    var same=r.list&&ksSig(merged)===ksSig(r.list);
    if((same&&r.rev)||!merged.length) return {up:false,gotNew:gotNew};
    return itEnc(pw,{staff:merged,t:Date.now()}).then(function(enc){ return toB64(new Blob([JSON.stringify(enc)],{type:"application/json"})) }).then(function(b64){
      function put(n,tries){ return sendFile(cfg,{project:projForFlow(P),location:"",filename:"KOLLEGEN_r"+n+".json",data:b64,area:TK_AREA}).then(function(res){
        if(res==="dup"&&tries<3) return put(n+1,tries+1);
        if(res!=="ok") throw new Error(res==="auth"?"Schlüssel abgelehnt.":res==="bad"?"Der Flow hat die Datei abgelehnt.":res==="nofolder"?"Projektordner nicht gefunden.":"Keine Verbindung.");
        return n });
      }
      return put((r.rev||0)+1,0).then(function(){ return {up:true,gotNew:gotNew} });
    });
  }).then(function(r){ ks.busy=false; ks.t=Date.now(); ks.msg=(r.up?"Abgeglichen und im Team gespeichert. ":"Abgeglichen. ")+new Date().toLocaleTimeString("de-DE",{hour:"2-digit",minute:"2-digit"}); if(r.gotNew||manual) ksRefresh() },function(e){ ks.busy=false; ks.msg="Abgleich: "+e.message; ksRefresh() });
}
function ksSoon(){ clearTimeout(ks.st); ks.st=setTimeout(function(){ ksSync() },3000) }
function ksRefresh(){ if(!$("projSet").hidden&&pj.tab==="cr"&&rm.crV==="int"&&!(document.activeElement&&/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName))) pjRender(); else { var e=$("ksMsg"); if(e) e.textContent=ks.msg } }
setInterval(function(){ if(ksPw()&&document.visibilityState==="visible"&&Date.now()-ks.t>120000) ksSync() },60000);
setTimeout(function(){ if(ksPw()) ksSync() },4000);
document.addEventListener("visibilitychange",function(){ if(document.visibilityState==="visible"&&ksPw()&&Date.now()-ks.t>30000) ksSync() });
function ksHtml(){
  var pw=ksPw(), P=ksProj(), prs=tkProjects().filter(function(p){return !tkData(p).del}).sort(function(a,b){return a.localeCompare(b,"de")});
  if(P&&prs.indexOf(P)<0) prs.unshift(P);
  var h='<div class="rmc" style="border:1px solid var(--line);border-radius:12px;padding:10px;margin:8px 0 12px"><b>Geräteübergreifend (verschlüsselt)</b><div class="help" style="margin:4px 0 8px">Die Liste wird mit deinem Kennwort verschlüsselt im Team-Ordner abgelegt und auf allen deinen Geräten abgeglichen. Ohne das Kennwort kann sie niemand lesen. Das Kennwort kann nicht wiederhergestellt werden. Auf jedem Gerät gibst du es einmal ein.</div>';
  h+='<div class="field"><label class="sub">Ablage im Team-Projekt</label><select id="ksProj" style="width:100%">'+prs.map(function(p){return '<option'+(p===P?' selected':'')+'>'+esc(p)+'</option>'}).join("")+'</select></div>';
  if(!pw) h+='<div class="row" style="gap:8px;flex-wrap:wrap"><input type="password" id="ksPwIn" placeholder="Kennwort für die interne Liste" autocomplete="off" style="flex:1;min-width:200px"><button type="button" class="primary" data-r="ksSet">Aktivieren</button></div>';
  else h+='<div class="acts"><button type="button" data-r="ksNow">Jetzt abgleichen</button><button type="button" class="danger" data-r="ksOff">Kennwort auf diesem Gerät vergessen</button></div>';
  return h+'<div class="help" id="ksMsg">'+esc(ks.msg)+'</div></div>';
}
$("pjBody").addEventListener("click",function(e){
  var t=e.target.closest("[data-r]"); if(!t||pj.tab!=="cr") return; var a=t.getAttribute("data-r");
  if(a==="ksSet"){ var v=($("ksPwIn")||{}).value||""; if(v.length<6){ ks.msg="Bitte mindestens 6 Zeichen."; ksRefresh(); return } ks.pw=v; store.set("bf_stpwk",v); ks.msg="Gleiche ab ..."; pjRender(); ksSync(true); return }
  if(a==="ksNow"){ ks.msg="Gleiche ab ..."; ksRefresh(); ksSync(true); return }
  if(a==="ksOff"){ ks.pw=""; store.del("bf_stpwk"); ks.msg="Kennwort entfernt. Die Liste bleibt lokal erhalten."; pjRender(); return }
});
$("pjBody").addEventListener("change",function(e){ if(e.target.id==="ksProj"){ store.set("bf_stproj",e.target.value); ks.msg="Ablage gewechselt."; ksSync(true) } });
