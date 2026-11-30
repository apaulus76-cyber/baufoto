"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Tagesmail-Datei. Legt bei Änderungen eine kleine Datei Tagesmail_rN.json im Team ab (Ordner _BauLog/Aufgaben).
   Ein Flow in Power Automate liest sie jeden Werktag um 06:30 und schickt dir die Übersicht „Was ist offen?“ per Mail.
   Enthalten sind nur offene Aufgaben (Projekt, Was, Wer, Bis), der nächste Termin je Projekt. Keine Arbeitszeiten, kein IT-Inhalt. */
var DG_PROJ="_BauLog", DG_AREA="Aufgaben", DG_ON="bf_dgon", DG_ST="bf_dgst", DG_MIN=180000;
var dg={later:0};
function dgOn(){ return store.get(DG_ON,"1")!=="0" }
function dgCut(s,n){ return String(s==null?"":s).replace(/\s+/g," ").trim().slice(0,n) }
function dgBuild(){
  var tasks=[], termine=[];
  ovProjects().forEach(function(pr){
    if(/^test[\s_-]*flow\s*\d*$/i.test(pr)||pr.charAt(0)==="_") return;
    try{ if(odClosed(pr)) return }catch(e){}
    tkOpenList(pr).forEach(function(t){ tasks.push({p:dgCut(pr,120),was:dgCut(t.was,200),wer:dgCut(t.wer,80),bis:/^\d{4}-\d{2}-\d{2}$/.test(t.bis||"")?t.bis:dgCut(t.bis,40),st:dgCut(t.status,20)}) });
    try{ var nx=typeof v6NextDate==="function"?v6NextDate(pr):null; if(nx) termine.push({p:dgCut(pr,120),n:dgCut(nx.n,120),s:nx.s}) }catch(e){}
  });
  tasks.sort(function(a,b){ var x=/^\d{4}/.test(a.bis)?a.bis:"9999", y=/^\d{4}/.test(b.bis)?b.bis:"9999"; return x<y?-1:x>y?1:a.p.localeCompare(b.p,"de") });
  return {tasks:tasks.slice(0,200),termine:termine.slice(0,50)};
}
function dgState(){ var s=store.get(DG_ST,null); return s&&typeof s==="object"?s:{} }
function dgNextJob(){
  if(!dgOn()) return null;
  var s=dgState(); if(s.block&&Date.now()<s.block) return null;
  var b=dgBuild(), h=shHash(JSON.stringify(b));
  if(h===s.hash) return null;
  if(!s.hash&&!b.tasks.length&&!b.termine.length) return null;
  var rest=DG_MIN-(Date.now()-(s.t||0));
  if(rest>0&&!document.hidden){ clearTimeout(dg.later); dg.later=setTimeout(pump,rest+60); return null }
  return {dg:b,h:h};
}
function dgStep(job,cfg,next){
  var s=dgState(), rev=(s.rev||0)+1, name="Tagesmail_r"+rev+".json";
  var doc={app:"BauLog "+VERSION,kind:"tagesmail",rev:rev,saved:new Date().toISOString(),tasks:job.dg.tasks,termine:job.dg.termine};
  return toB64(new Blob([JSON.stringify(doc)],{type:"application/json"})).then(function(b){
    return sendFile(cfg,{project:DG_PROJ,location:"",filename:name,data:b,area:DG_AREA});
  }).then(function(r){
    var s2=dgState();
    if(r==="ok"||r==="dup"){ s2.rev=rev; if(r==="ok"){ s2.hash=job.h; s2.t=Date.now() } s2.err=""; s2.block=0; S.authFail=false; S.retryMs=15000; store.set(DG_ST,s2); return next() }
    if(r==="bad"||r==="nofolder"){ s2.err=r==="nofolder"?"Ordner „_BauLog/Aufgaben“ fehlt im Team.":"Der Flow hat die Tagesmail-Datei abgelehnt (400)."; s2.block=Date.now()+3600e3; store.set(DG_ST,s2); return next() }
    if(r==="auth"){ S.authFail=true; return "auth" }
    return r;
  });
}
(function(){ var c=$("dgChk"); if(!c) return; c.checked=dgOn(); c.addEventListener("change",function(){ store.set(DG_ON,c.checked?"1":"0"); if(c.checked) pump() }) })();
