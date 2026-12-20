"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Aufgabenliste je Projekt (Was, Wer, Bis, Status). Fließt ins Protokoll; wird als Aufgaben_rN.json im Ordner <Projekt>/Aufgaben gesichert. */
var TK_AREA="Aufgaben", TK_ST=["offen","in Arbeit","erledigt"];
var tk={edit:null,showDone:false,syncing:false};
function tkNorm(s){return String(s==null?"":s).toLowerCase().replace(/\s+/g," ").trim()}
function tkStatus(s){ s=tkNorm(s); if(/erled|fertig|abgeschl|done|geschlossen/.test(s)) return "erledigt"; if(/arbeit|laufend|bearbeit/.test(s)) return "in Arbeit"; if(/blockiert|gesperrt|wartet/.test(s)) return "blockiert"; return "offen" }
function tkKey(pr){return "bf_tasks|"+pr}
function tkData(pr){var d=store.get(tkKey(pr),null); if(!d||!Array.isArray(d.list)) d={list:[],ver:0,upVer:0,rev:0}; return d}
function tkWrite(pr,d){
  if((d.ver||0)<=(d.upVer||0)) d.t=Date.now();
  d.ver=(d.ver||0)+1; d.fail=null; d.mt=Date.now(); store.set(tkKey(pr),d); tkBar(); pump();
}
function tkList(pr){return tkData(pr).list.filter(function(t){return !t.del})}
function tkOpenList(pr){return tkList(pr).filter(function(t){return t.status!=="erledigt"})}
function tkNewId(){return "t"+Date.now().toString(36)+Math.random().toString(36).slice(2,6)}
function tkIsoLate(b){return /^\d{4}-\d{2}-\d{2}$/.test(b||"")&&b<isoToday()}
function tkDate(b){var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(b||""); return m?m[3]+"."+m[2]+"."+m[1]:(b||"")}
function tkFind(list,was,wer){
  var n=tkNorm(was), a=list.filter(function(t){return !t.del&&tkNorm(t.was)===n});
  return a.filter(function(t){return tkNorm(t.wer)===tkNorm(wer)})[0]||a[0]||null;
}
function tkAdd(pr,o){
  var d=tkData(pr), was=String(o.was||"").trim().slice(0,300); if(!was) return null;
  var ex=tkFind(d.list,was,o.wer); if(ex) return ex;
  var t={id:tkNewId(),was:was,wer:String(o.wer||"").trim().slice(0,80),bis:String(o.bis||"").trim().slice(0,40),status:tkStatus(o.status),m:Date.now(),src:o.src||"app"};
  d.list.push(t); tkWrite(pr,d); return t;
}
function tkUpdate(pr,id,f){
  var d=tkData(pr), t=d.list.filter(function(x){return x.id===id})[0]; if(!t) return;
  Object.keys(f).forEach(function(k){t[k]=f[k]}); t.m=Date.now(); tkWrite(pr,d);
}
/* Aufgaben aus einem Protokoll-JSON übernehmen: vorhandene aktualisieren (z. B. auf erledigt), neue anlegen */
/* Datum aus dem Protokoll (TT.MM.JJJJ) als ISO-Datum, damit Fristen im Cockpit als überfällig erkannt werden; anderes bleibt unverändert */
function tkIsoIn(b){ b=String(b||"").trim(); var m=/^(\d{1,2})\.(\d{1,2})\.(\d{2}|\d{4})$/.exec(b); if(!m) return b; var y=+m[3]; if(y<100) y+=2000; return y+"-"+pad(+m[2])+"-"+pad(+m[1]) }
/* Aufgaben und Besprechungspunkte mit Verantwortlichem oder Frist (offen) als gemeinsame Liste für die Übernahme */
function tkProtItems(data,pr){
  var out=((data&&data.aufgaben)||[]).slice();
  ((data&&data.punkte)||[]).forEach(function(p){
    if(!p||!(p.verantwortlich||p.bis)) return; var was=String(p.thema||"").trim(); if(!was) return;
    if(tkStatus(p.status)==="erledigt"){ var have=false; try{ have=!!(pr&&tkFind(tkData(pr).list,was,p.verantwortlich)) }catch(e){} if(!have) return }   /* erledigter Punkt: nur eine vorhandene Aufgabe abschließen, keine neue anlegen */
    if(out.some(function(a){ return tkNorm(a.was)===tkNorm(was) })) return;
    out.push({was:was,wer:p.verantwortlich||"",bis:p.bis||"",status:p.status||"offen"});
  });
  return out;
}
function tkFromProtocol(pr,arr,src,addOnly){
  var d=tkData(pr), changed=0;
  (arr||[]).forEach(function(a){
    var was=String(a.was||"").trim(); if(!was) return;
    var st=tkStatus(a.status), ex=tkFind(d.list,was,a.wer);
    if(ex){
      if(addOnly) return;
      var wer=String(a.wer||"").trim()||ex.wer, bis=tkIsoIn(a.bis)||ex.bis;
      if(ex.status!==st||ex.wer!==wer||ex.bis!==bis){ex.status=st;ex.wer=wer;ex.bis=bis;ex.m=Date.now();changed++}
    } else { d.list.push({id:tkNewId(),was:was.slice(0,300),wer:String(a.wer||"").trim().slice(0,80),bis:tkIsoIn(a.bis).slice(0,40),status:st,m:Date.now(),src:src||"protokoll",orig:(/^P?(\d{3})/.exec(String(src||""))?"pt:"+/^P?(\d{3})/.exec(String(src||""))[1]:"")}); changed++; }
  });
  if(changed) tkWrite(pr,d);
  return changed;
}
/* Offene Aufgaben der Liste an die Aufgaben des Protokolls anhängen (ohne Doppelte) */
function tkForProtocol(pr,arr){
  var out=(arr||[]).slice();
  tkOpenList(pr).forEach(function(t){
    if(!out.some(function(a){return tkNorm(a.was)===tkNorm(t.was)})) out.push({was:t.was,wer:t.wer,bis:tkDate(t.bis),status:t.status});
  });
  return out;
}
function tkPromptBlock(pr){
  var o=tkOpenList(pr); if(!o.length) return "";
  return "\n\nBISHERIGE OFFENE AUFGABEN dieses Projekts (übernimm sie in \"aufgaben\" und setze den Status nach meinen Notizen auf offen, in Arbeit oder erledigt):\n"+o.map(function(t){return "- "+t.was+" | Wer: "+(t.wer||"-")+" | Bis: "+(tkDate(t.bis)||"-")+" | Status: "+t.status}).join("\n");
}

/* ---------- Anzeige ---------- */
function tkBar(){
  var b=$("taskBar"); if(!b) return;
  if(!S.project){b.hidden=true;return}
  var o=tkOpenList(S.project);
  if(!o.length){b.hidden=true;return}
  var late=o.filter(function(t){return tkIsoLate(t.bis)}).length;
  b.hidden=false; b.className="taskbar"+(late?" late":"");
  b.textContent="Offene Aufgaben: "+o.length+(late?" · "+late+" überfällig":"")+" · antippen zum Öffnen";
}
function tkRender(){
  var pr=S.project, list=tkList(pr).slice().sort(function(a,b){
    var da=a.status==="erledigt", db=b.status==="erledigt"; if(da!==db) return da?1:-1;
    return (a.bis||"9999").localeCompare(b.bis||"9999")||a.m-b.m;
  });
  var shown=tk.showDone?list:list.filter(function(t){return t.status!=="erledigt"});
  var me=store.get("bf_me",""), mine=!!store.get("bf_mine",false)&&!!me;
  if(mine) shown=shown.filter(function(t){return (t.wer||"").toLowerCase().indexOf(me.toLowerCase())>=0});
  $("tkProj").textContent=pr;
  pjWhoRefresh();
  $("tkList").innerHTML=shown.length?shown.map(function(t){
    var late=t.status!=="erledigt"&&tkIsoLate(t.bis);
    return '<div class="trow'+(late?" late":"")+(t.status==="erledigt"?" done":"")+'" data-id="'+t.id+'"><button type="button" class="ttxt" data-act="edit"><b>'+esc(t.was)+'</b><span>'+(pjColorOf(pr,t.wer)?'<i class="gdot" style="background:'+esc(pjColorOf(pr,t.wer))+'"></i>':'')+esc(t.wer||"niemand")+' · bis '+esc(tkDate(t.bis)||"offen")+(late?" · überfällig":"")+'</span></button>'+
      (function(){var sl=pjStatuses(pr), cur=pjStOf(pr,t); return '<select class="tst" aria-label="Status" style="--sc:'+esc(cur.c)+'">'+sl.map(function(s){return '<option value="'+esc(s.id)+'"'+(s.id===cur.id?' selected':'')+'>'+esc(s.n)+'</option>'}).join("")+'</select>'})()+
      '<button type="button" class="small danger" data-act="del" aria-label="Aufgabe löschen">✕</button></div>';
  }).join(""):'<div class="empty">Keine offenen Aufgaben. Neue Aufgaben trägst du unten ein oder sie kommen aus dem Protokoll.</div>';
  var nd=list.length-list.filter(function(t){return t.status!=="erledigt"}).length;
  $("tkDoneLbl").textContent="Erledigte anzeigen ("+nd+")";
  if($("tkMine")){ $("tkMineLbl").textContent=me?"Nur meine ("+me+")":"Nur meine (Name unter Projekt → Kollegen wählen)"; $("tkMine").checked=mine }
  $("tkAdd").textContent=tk.edit?"Änderung speichern":"Aufgabe hinzufügen";
  $("tkCancel").hidden=!tk.edit;
}
function tkOpen(){
  if(!S.project){toast("Bitte zuerst ein Projekt wählen.");return}
  tk.edit=null; $("tkWas").value="";$("tkWer").value="";$("tkBis").value=""; $("tkMsg").textContent="";
  $("tasks").hidden=false; tkRender(); tkSync(false);
}
$("taskBar").addEventListener("click",tkOpen);
$("tasksBtn").addEventListener("click",tkOpen);
$("tkClose").addEventListener("click",function(){$("tasks").hidden=true;dictStop()});
$("tkDone").addEventListener("change",function(){tk.showDone=$("tkDone").checked;tkRender()});
$("tkSync").addEventListener("click",function(){tkSync(true)});
$("tkAdd").addEventListener("click",function(){
  var was=$("tkWas").value.trim(); if(!was){$("tkMsg").textContent="Bitte eintragen, was zu tun ist.";return}
  if(tk.edit){ tkUpdate(S.project,tk.edit,{was:was.slice(0,300),wer:$("tkWer").value.trim().slice(0,80),bis:$("tkBis").value}); tk.edit=null }
  else tkAdd(S.project,{was:was,wer:$("tkWer").value,bis:$("tkBis").value});
  $("tkWas").value="";$("tkWer").value="";$("tkBis").value=""; $("tkMsg").textContent=""; tkRender();
});
$("tkCancel").addEventListener("click",function(){tk.edit=null;$("tkWas").value="";$("tkWer").value="";$("tkBis").value="";tkRender()});
$("tkDict").addEventListener("click",function(){dictToggle($("tkDict"),$("tkWas"),function(t){$("tkMsg").textContent=t})});
$("tkList").addEventListener("click",function(e){
  var b=e.target.closest("button"); if(!b) return; var row=b.closest(".trow"); if(!row) return; var id=row.getAttribute("data-id");
  var t=tkData(S.project).list.filter(function(x){return x.id===id})[0]; if(!t) return;
  if(b.getAttribute("data-act")==="edit"){ tk.edit=id; $("tkWas").value=t.was; $("tkWer").value=t.wer||""; $("tkBis").value=/^\d{4}-\d{2}-\d{2}$/.test(t.bis||"")?t.bis:""; tkRender(); $("tkWas").focus(); return }
  if(b.getAttribute("data-act")==="del"){
    tkUpdate(S.project,id,{del:true}); tkRender();
    if(typeof ptUndo==="function") ptUndo("Aufgabe gelöscht",function(){ ptRestore("task:"+id) });
  }
});
$("tkList").addEventListener("change",function(e){
  var sel=e.target.closest(".tst"); if(!sel) return; var id=sel.closest(".trow").getAttribute("data-id");
  var it=pjStatuses(S.project).filter(function(s){return s.id===sel.value})[0]; if(!it) return;
  tkUpdate(S.project,id,{status:it.k,sx:it.id}); tkRender();
});

/* ---------- Abgleich mit Teams ---------- */
function tkMerge(local,remote){
  var map={}, order=[];
  (local||[]).concat(remote||[]).forEach(function(x){
    if(!x||!x.id) return;
    var c=map[x.id]; if(!c){map[x.id]=x;order.push(x.id);return}
    if((x.m||0)>(c.m||0)) map[x.id]=x;
  });
  return order.map(function(id){return map[id]});
}
function tkSync(manual){
  if(manual){ try{ remBust() }catch(e){} }   /* erzwungener Abgleich: frische Listen (M1) */
  var cfg=getCfg(), pr=S.project;
  if(!cfg||!cfg.listUrl){ if(manual) $("tkMsg").textContent="Der Abfrage-Flow ist nicht eingerichtet (Einstellungen)."; return Promise.resolve() }
  if(!online()){ if(manual) $("tkMsg").textContent="Offline. Der Abgleich läuft, sobald du online bist."; return Promise.resolve() }
  if(tk.syncing) return Promise.resolve(); tk.syncing=true;
  if(manual) $("tkMsg").textContent="Gleiche mit Teams ab …";
  return remCall({action:"files",project:projForFlow(pr),location:"",area:TK_AREA}).then(function(j){return (j&&j.files)||[]},function(e){if(e.code===404) return []; throw e}).then(function(files){
    var best=null; files.forEach(function(f){var m=/^Aufgaben_r(\d+)\.json$/.exec(f.name||""); if(m&&(!best||+m[1]>best.rev)) best={rev:+m[1],name:f.name}});
    var d=tkData(pr); if(!best||best.rev<=(d.rev||0)) return 0;
    return plGetJson(pr,best.name,TK_AREA).then(function(doc){
      var d2=tkData(pr), rem=Array.isArray(doc.tasks)?doc.tasks:[], merged=tkMerge(d2.list,rem), sigBefore=plSig(d2.list)+"|"+schSig(d2.sch)+"|"+pjSig(d2.pj);
      var mergedSch=schMerge(d2.sch,doc.sched), mergedPj=pjMerge(d2.pj,doc.proj), sameAsRemote=plSig(merged)===plSig(rem)&&(doc.sched?schSig(mergedSch)===schSig(doc.sched):schSig(mergedSch)===schSig(null))&&pjSig(mergedPj)===pjSig(doc.proj);
      d2.list=merged; d2.rev=best.rev; if(doc.sched||d2.sch) d2.sch=mergedSch; if(doc.proj||d2.pj) d2.pj=mergedPj;
      if(sameAsRemote) d2.upVer=d2.ver||0; else {d2.ver=(d2.ver||0)+1; d2.t=d2.t||Date.now()}
      store.set(tkKey(pr),d2); tk.remChanged=(sigBefore!==plSig(d2.list)+"|"+schSig(d2.sch)+"|"+pjSig(d2.pj)); return rem.length;
    });
  }).then(function(n){
    tk.syncing=false; tkBar(); if(tk.remChanged&&!manual&&S.project===pr){ tk.remChanged=false; try{ window.dispatchEvent(new Event("bf-remote")) }catch(e){} } tk.remChanged=false; if(!$("tasks").hidden&&S.project===pr) tkRender(); if(S.project===pr) schRefresh();
    if(manual) $("tkMsg").textContent=n?"Abgleich fertig.":"Abgleich fertig, im Team gibt es nichts Neueres."; pump();
  },function(e){tk.syncing=false; if(manual) $("tkMsg").textContent="Abgleich nicht möglich: "+e.message});
}

/* ---------- Upload (gemeinsame Warteschlange) ---------- */
function tkProjects(){
  var out=[]; try{ for(var i=0;i<localStorage.length;i++){ var k=localStorage.key(i); if(k&&k.indexOf("bf_tasks|")===0) out.push(k.slice(9)) } }catch(e){}
  return out;
}
function tkDelay(){var d=store.get("bf_tkdelay",5000); return typeof d==="number"?d:5000}
function tkNextJob(){
  var ps=tkProjects(), wait=0;
  for(var i=0;i<ps.length;i++){
    var d=tkData(ps[i]);
    if(!d.fail&&(d.ver||0)>(d.upVer||0)){
      var rest=tkDelay()-(Date.now()-(d.mt||0));
      if(rest>0&&!document.hidden){ wait=Math.max(wait,rest); continue }
      return {tk:ps[i]};
    }
  }
  if(wait){ clearTimeout(tk.later); tk.later=setTimeout(pump,wait+60) }
  return null;
}
function tkStep(job,cfg,next){
  var pr=job.tk, d=tkData(pr), v=d.ver||0, rev=(d.rev||0)+1, name="Aufgaben_r"+rev+".json";
  var doc={app:"BauLog "+VERSION,kind:"tasks",project:pr,rev:rev,saved:new Date().toISOString(),tasks:d.list,sched:d.sch||{items:[],tr:{},trm:0},proj:pjNorm(d.pj)};
  /* Keine neue Revision, wenn sich der Inhalt seit dem letzten Hochladen nicht geändert hat (spart Dateien in Teams) */
  var hh=shHash(JSON.stringify({t:doc.tasks,s:doc.sched,p:doc.proj}));
  if(d.upHash===hh&&(d.rev||0)>0){ var d3=tkData(pr); d3.upVer=v; store.set(tkKey(pr),d3); renderStatus(); return next() }
  return toB64(new Blob([JSON.stringify(doc)],{type:"application/json"})).then(function(b){
    return sendFile(cfg,{project:projForFlow(pr),location:"",filename:name,data:b,area:TK_AREA});
  }).then(function(r){
    var d2=tkData(pr);
    if(r==="ok"||r==="dup"){ d2.rev=rev; if(r==="ok"){ d2.upVer=v; d2.upHash=hh } S.authFail=false; S.retryMs=15000; store.set(tkKey(pr),d2); renderStatus(); return next() }
    if(r==="bad"){ d2.fail={msg:"Der Flow hat die Aufgabenliste abgelehnt (400). Ist die Flow-Erweiterung für „Aufgaben“ eingebaut?"}; store.set(tkKey(pr),d2); renderStatus(); return next() }
    if(r==="nofolder"){ d2.fail={msg:"Projektordner oder Unterordner „Aufgaben“ fehlt im Team."}; store.set(tkKey(pr),d2); renderStatus(); return next() }
    if(r==="auth"){S.authFail=true;return "auth"}
    return r;
  });
}
/* Pläne und Aufgaben in Zählungen der Statusanzeige */
function extraPending(){
  var n=0, oldest=0;
  plPending().forEach(function(p){n++; if(!oldest||p.time<oldest) oldest=p.time});
  tkProjects().forEach(function(pr){var d=tkData(pr); if(!d.fail&&(d.ver||0)>(d.upVer||0)){n++; if(d.t&&(!oldest||d.t<oldest)) oldest=d.t}});
  return {n:n,oldest:oldest};
}
function extraFails(){
  var n=S.plans.filter(function(p){return !p.deleted&&p.fail}).length;
  tkProjects().forEach(function(pr){ if(tkData(pr).fail) n++ });
  return n;
}
function extraRetry(){
  S.plans.forEach(function(p){ if(p.fail){p.fail=null;savePlan(p)} });
  tkProjects().forEach(function(pr){var d=tkData(pr); if(d.fail){d.fail=null;store.set(tkKey(pr),d)}});
}
