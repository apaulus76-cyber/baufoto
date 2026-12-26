"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: sauberer Foto-Abgleich zwischen Geräten.
   1. Ort eines Fotos ändern: die alte Datei in Teams wird erst nach bestätigtem Upload am neuen Ort entfernt, der Abgleich holt sie nicht zurück.
   2. Eigene Orte (z. B. Röntgen, Kontakt) werden zwischen den Geräten abgeglichen (Datei „Orte.json“ im Ordner _sync).
   3. Doppelte Fotos (gleiches Foto an mehreren Orten, z. B. durch frühere Ortswechsel) lassen sich prüfen und bereinigen. */
var fm={busy:false,rt:0,nt:0,dup:null};
var FM_ORT="Orte.json";
function fmQ(){ return store.get("bf_locmove",[]) }
function fmTomb(pr,loc,base,on){ try{ var tb=store.get("bf_tpdel",{}), k=pr+"|"+loc+"|"+base; if(on) tb[k]=Date.now(); else delete tb[k]; store.set("bf_tpdel",tb) }catch(e){} }
function fmNames(files,base){ return (files||[]).map(function(f){return f.name}).filter(function(n){ return n.indexOf(base)===0&&/^(_bemasst(_r\d+)?)?\.(jpg|json)$/i.test(n.slice(base.length)) }) }

/* ---------- 1. Ortswechsel ---------- */
function fmMove(p,nl){
  if(!p||!p.base||!nl||nl===p.loc) return;
  fmTomb(p.project,p.loc,p.base,true); fmTomb(p.project,nl,p.base,false);
  if(!(p.up&&p.up.jpg)&&!(p.vk&&p.vk.jpg)) return;   /* nie gesendet: in Teams liegt nichts Altes */
  var q=fmQ();
  /* Zurück in einen früheren Ort: dort darf nichts mehr gelöscht werden, sonst verschwindet das neu gesendete Foto */
  q=q.filter(function(e){ return !(e.pr===p.project&&e.base===p.base&&e.from===nl) });
  q.forEach(function(e){ if(e.pr===p.project&&e.base===p.base) e.to=nl });
  q.push({pr:p.project,from:p.loc,to:nl,base:p.base,t:Date.now(),nt:0});
  store.set("bf_locmove",q);
}
function fmPump(){
  if(fm.busy||!online()) return; var q=fmQ(); if(!q.length) return;
  var now=Date.now(), e=null, i;
  for(i=0;i<q.length;i++){ if((q[i].nt||0)<=now){ e=q[i]; break } }
  if(!e) return;
  function drop(){ store.set("bf_locmove",fmQ().filter(function(x){ return !(x.pr===e.pr&&x.from===e.from&&x.base===e.base) })) }
  var p=S.photos.filter(function(x){ return x.project===e.pr&&x.loc===e.to&&x.base===e.base&&!x.deleted })[0];
  if(!p||now-e.t>14*86400000){ drop(); return }
  if(S.plist.indexOf(e.pr)<0||pendingParts(p).length||!(p.vk&&p.vk.jpg)) return;   /* erst wenn das Foto am neuen Ort in Teams bestätigt ist */
  fm.busy=true;
  remCall({action:"files",project:projForFlow(e.pr),location:safeName(e.from)}).then(function(j){
    var names=fmNames((j&&j.files)||[],e.base), k=0;
    function next(){ if(k>=names.length) return Promise.resolve(); var n=names[k++]; return remCall({action:"delete",project:projForFlow(e.pr),location:safeName(e.from),filename:n}).then(function(){},function(er){ if(!(er&&er.code===404)) throw er }).then(next) }
    return next();
  },function(er){ if(er&&er.code===404) return; throw er }).then(function(){ drop(); if(typeof tpSync==="function") tpSync(true) },function(){
    var qq=fmQ(); qq.forEach(function(x){ if(x.pr===e.pr&&x.from===e.from&&x.base===e.base) x.nt=Date.now()+60000 }); store.set("bf_locmove",qq);
  }).then(function(){ fm.busy=false });
}

/* ---------- 2. Eigene Orte abgleichen ---------- */
function fmOrtOk(n){ return typeof n==="string"&&n.length>0&&n.length<=60&&!/[.\\\/:*?"<>|#%]/.test(n) }
function fmRooms(pr){
  if(!pr||!syOk(pr)||fm.rb) return; fm.rb=true; fm.rt=Date.now();
  var mine=[]; S.photos.forEach(function(p){ if(p.project===pr&&DEFAULT_LOCS.indexOf(p.loc)<0&&fmOrtOk(p.loc)&&mine.indexOf(p.loc)<0) mine.push(p.loc) });
  syFiles(pr,SY_LOC,SY_AREA).then(function(files){
    var ff=files.filter(function(f){ return f.name===FM_ORT })[0], has=!!ff;
    /* M2: Die Orte-Datei wird nur neu geladen, wenn sich Größe oder Datum geändert haben (spätestens nach 10 Minuten trotzdem).
       Abschalten: localStorage bf_ortsigoff=true. */
    fm.ortC=fm.ortC||{};
    var sig=has?[ff.size,ff.lastModified||ff.modified||""].join("|"):"", oc=fm.ortC[pr], sigOff=false; try{ sigOff=store.get("bf_ortsigoff",false)===true }catch(e){}
    var reuse=has&&!sigOff&&oc&&oc.sig===sig&&Date.now()-oc.t<600000;
    return (reuse?Promise.resolve(oc.rem):has?syGet(pr,SY_LOC,SY_AREA,FM_ORT).then(function(r){ fm.ortC[pr]={sig:sig,t:Date.now(),rem:r}; return r },function(){ return null }):Promise.resolve(null)).then(function(rem){
      var rl=(rem&&Array.isArray(rem.custom))?rem.custom.filter(fmOrtOk):[], add=rl.filter(function(n){ return allLocs().indexOf(n)<0 });
      if(add.length&&S.project===pr){ add.forEach(function(n){ S.custom.push(n) }); store.set("bf_custom",S.custom); renderAll(); if(typeof tpSync==="function") tpSync(true) }
      var uni=rl.slice(); mine.forEach(function(n){ if(uni.indexOf(n)<0) uni.push(n) });
      if(!has||uni.length!==rl.length){ fm.ortC[pr]=null; return syUp(pr,SY_LOC,SY_AREA,FM_ORT,{v:1,custom:uni,m:Date.now()}) }
    });
  }).catch(function(){}).then(function(){ fm.rb=false });
}

/* ---------- 3. Doppelte Fotos bereinigen ---------- */
function fmDupGroups(){
  var pr=S.project, by={};
  S.photos.forEach(function(p){ if(p.project===pr&&p.base&&!p.deleted&&!p.fail) (by[p.base]=by[p.base]||[]).push(p) });
  var groups=[]; Object.keys(by).forEach(function(b){
    var l=by[b], seen={}; l=l.filter(function(p){ if(seen[p.loc]) return false; seen[p.loc]=1; return true });
    if(l.length<2) return;
    var sz=l.map(function(p){ return p.blob&&p.blob.size }).filter(Boolean); if(sz.length>1&&sz.some(function(x){ return x!==sz[0] })) return;   /* gleicher Name, anderes Bild: kein Duplikat */
    groups.push({base:b,items:l});
  });
  var cnt={}; groups.forEach(function(g){ g.items.forEach(function(p){ cnt[p.loc]=(cnt[p.loc]||0)+1 }) });
  groups.forEach(function(g){
    var sc=g.items.map(function(p){ var n=(p.note||"").trim(); return {p:p,k:[n?1:0,n.length,-cnt[p.loc]]} });
    sc.sort(function(a,b){ for(var i=0;i<3;i++){ if(a.k[i]!==b.k[i]) return b.k[i]-a.k[i] } return 0 });
    var a=sc[0].k, b=sc[1].k, tie=a[0]===b[0]&&a[1]===b[1]&&a[2]===b[2];
    g.keep=tie?null:sc[0].p.loc;
  });
  groups.sort(function(a,b){ return a.base<b.base?-1:1 });
  return groups;
}
function fmBanner(){
  var host=document.getElementById("fmDup"); if(!host){ var tpn=document.getElementById("teamPh"); if(!tpn) return; host=document.createElement("div"); host.id="fmDup"; tpn.parentNode.insertBefore(host,tpn) }
  var g=S.project?fmDupGroups():[]; fm.dup=g;
  var td=(fm.td&&fm.td.pr===S.project)?fm.td.list:[], tdw=td.filter(function(x){ return x.win }).length, tdu=td.length-tdw, tc=S.project?fmTombCount():0;
  var sig=g.length+"|"+S.project+"|"+tdw+"|"+tdu+"|"+tc; if(host.getAttribute("data-sig")===sig) return; host.setAttribute("data-sig",sig);
  var box='<div class="help" style="margin:8px 0;padding:8px 10px;border:1px solid #e0a000;border-radius:8px;background:#fff8e1">', h="";
  if(g.length) h+=box+'<b>'+g.length+' Foto'+(g.length>1?'s liegen':' liegt')+' an mehreren Orten.</b> Das entsteht, wenn ein Foto einem anderen Ort zugeordnet wurde. <button type="button" class="small" id="fmDupOpen">Prüfen und bereinigen</button></div>';
  if(tdw) h+=box+'<b>'+tdw+' Foto'+(tdw>1?'s liegen':' liegt')+' in Teams doppelt.</b> Hier wird nur die neueste Fassung geladen. <button type="button" class="small" id="fmTdGo">In Teams bereinigen</button> <span id="fmTdSt" role="status"></span></div>';
  if(tdu) h+=box+tdu+' Foto'+(tdu>1?'s liegen':' liegt')+' in Teams an mehreren Orten, ohne dass eine Fassung neuer ist. Öffne das Foto auf dem Gerät mit dem richtigen Ort und speichere es dort einmal, dann ist es eindeutig.</div>';
  if(tc) h+='<div class="help" style="margin:6px 0"><button type="button" class="small" id="fmRefetch">Gelöschte Fotos aus Teams neu holen</button> <span>('+tc+' hier gelöscht)</span></div>';
  host.innerHTML=h;
}
function fmDupOpen(){
  var g=fmDupGroups(); fm.dup=g; var m=document.getElementById("fmDupM");
  if(!m){ m=document.createElement("div"); m.id="fmDupM"; m.className="modal"; m.style.zIndex=45; document.body.appendChild(m) }
  if(!g.length){ m.hidden=true; return }
  var del=0, h='<div class="sheet" role="dialog" aria-modal="true" aria-label="Doppelte Fotos" style="max-width:820px"><h2 style="margin:0 0 6px">Doppelte Fotos bereinigen</h2><p class="help" style="margin-top:0">Je Foto bleibt eine Fassung. Die anderen werden hier entfernt und in Teams in den SharePoint-Papierkorb gelegt (dort wiederherstellbar). Die Vorauswahl bevorzugt den Ort mit Notiz, sonst den Ort, der nicht überall doppelt vorkommt. Bitte kurz prüfen.</p>';
  g.forEach(function(x,i){
    h+='<div style="border-top:1px solid #ddd;padding:8px 0"><div class="row" style="gap:10px;flex-wrap:wrap;align-items:flex-start">';
    x.items.forEach(function(p){
      var keep=x.keep===p.loc, n=(p.note||"").trim();
      h+='<label style="display:flex;flex-direction:column;gap:4px;width:150px;cursor:pointer"><img alt="" src="'+(p.thumb||"")+'" style="width:150px;height:100px;object-fit:cover;border-radius:6px;border:2px solid '+(keep?'#2e7d32':'#ccc')+'"><span style="font-size:13px"><input type="radio" name="fmg'+i+'" value="'+esc(p.loc)+'"'+(keep?' checked':'')+'> Behalten<br><b>'+esc(p.loc)+'</b>'+(n?'<br>'+esc(n.slice(0,60)):'')+'</span></label>';
    });
    h+='</div></div>'; if(x.keep) del+=x.items.length-1;
  });
  h+='<div class="row" style="gap:8px;margin-top:10px;align-items:center"><button type="button" class="primary" id="fmDupGo">Bereinigen</button><button type="button" id="fmDupX">Abbrechen</button><span id="fmDupSt" class="help" role="status"></span></div></div>';
  m.innerHTML=h; m.hidden=false;
}
function fmDupRun(localOnly){
  var m=document.getElementById("fmDupM"), st=document.getElementById("fmDupSt"), pr=S.project, g=fmDupGroups(), jobs=[], skip=0;
  g.forEach(function(x,i){
    var r=m.querySelector('input[name="fmg'+i+'"]:checked'); if(!r){ skip++; return }
    var win=x.items.filter(function(p){ return p.loc===r.value })[0]; if(!win) return;
    x.items.forEach(function(p){ if(p!==win) jobs.push({win:win,lose:p}) });
  });
  if(!jobs.length){ st.textContent="Bitte bei jedem Foto eine Fassung zum Behalten wählen."; return }
  if(!localOnly&&jobs.some(function(j){ return j.lose.vk&&j.lose.vk.jpg })&&!online()){ st.textContent="Zum Löschen in Teams brauchst du Netz."; return }
  var done=0, bad=0, i=0, why=""; document.getElementById("fmDupGo").disabled=true;
  function one(){
    if(i>=jobs.length) return Promise.resolve();
    var j=jobs[i++], w=j.win, l=j.lose; st.textContent="Bereinige "+i+" von "+jobs.length+" …";
    var inTeam=!localOnly&&!!(l.vk&&l.vk.jpg||l.up&&l.up.jpg);
    if(inTeam&&!(w.vk&&w.vk.jpg)){ bad++; why=why||"Die zu behaltende Fassung ("+w.loc+") ist noch nicht in Teams bestätigt. Bitte kurz warten, bis dort „im Team“ steht."; return Promise.resolve() }   /* Sicherung: die zu behaltende Fassung muss in Teams bestätigt sein */
    var go=inTeam?remCall({action:"files",project:projForFlow(pr),location:safeName(l.loc)}).then(function(r){
      var names=fmNames((r&&r.files)||[],l.base), k=0;
      function nx(){ if(k>=names.length) return Promise.resolve(); var n=names[k++]; return remCall({action:"delete",project:projForFlow(pr),location:safeName(l.loc),filename:n}).then(function(){},function(er){ if(!(er&&er.code===404)) throw er }).then(nx) }
      return nx();
    },function(er){ if(!(er&&er.code===404)) throw er }):Promise.resolve();
    return go.then(function(){
      var ln=(l.note||"").trim(), wn=(w.note||"").trim();
      if(ln&&!wn){ w.note=l.note; bumpRev(w) }
      fmTomb(pr,l.loc,l.base,true); l.deleted=true; S.photos=S.photos.filter(function(x){ return x.id!==l.id });
      return removePhoto(l.id).then(function(){ return savePhoto(w) }).then(function(){ done++ });
    },function(er){ bad++; why=why||("Löschen in Teams nicht möglich"+(er&&er.message?": "+er.message:"")+".") }).then(one);
  }
  one().then(function(){
    renderAll(); fm.dup=null; var hb=document.getElementById("fmDup"); if(hb) hb.removeAttribute("data-sig"); fmBanner(); if(typeof pump==="function") pump(); if(typeof tpSync==="function"&&!bad) tpSync(true);
    if(bad){ fmDupOpen(); var s2=document.getElementById("fmDupSt"); if(s2){ s2.textContent=done+" bereinigt, "+bad+" nicht. "+why; var row=s2.parentNode, bl=document.createElement("button"); bl.type="button"; bl.id="fmDupLocal"; bl.textContent="Nur auf diesem Gerät entfernen"; bl.title="Die Fassungen in Teams bleiben liegen. Andere Geräte müssen sie selbst entfernen."; row.insertBefore(bl,s2) } return }
    m.hidden=true;
    toast(done+" doppelte"+(done===1?"s Foto":" Fotos")+" bereinigt."+(skip?" "+skip+" ohne Auswahl übersprungen.":""));
  });
}
document.addEventListener("click",function(e){
  var t=e.target; if(!t||!t.id) return;
  if(t.id==="fmDupOpen") fmDupOpen(); else if(t.id==="fmDupX"){ document.getElementById("fmDupM").hidden=true } else if(t.id==="fmDupGo") fmDupRun(false); else if(t.id==="fmDupLocal") fmDupRun(true); else if(t.id==="fmRefetch") fmRefetchAll(); else if(t.id==="fmTdGo") fmTdRun();
});


/* ---------- 4. Teams-Doppel erkennen, Neu-Holen nach Löschen nur auf Nachfrage ---------- */
function fmRev(e){ return Math.max(e.json?e.json.rev:1,e.ann?e.ann.rev:1,e.jpg?e.jpg.rev:1) }
/* found: Liste {loc,base,e}. Liegt ein Foto in Teams an mehreren Orten, gilt die Fassung mit der höchsten Versionsnummer; bei Gleichstand der Ort, an dem es hier schon liegt. Sonst wird nichts geladen. */
function fmTeamDup(proj,found,full){
  var by={}, keep=[], list=[];
  found.forEach(function(it){ (by[it.base]=by[it.base]||[]).push(it) });
  Object.keys(by).forEach(function(b){
    var l=by[b]; if(l.length<2){ keep.push(l[0]); return }
    var sc=l.map(function(it){ return {it:it,s:fmRev(it.e)} }).sort(function(a,c){ return c.s-a.s }), win=null;
    if(sc[0].s>sc[1].s) win=sc[0].it;
    else { var top=sc.filter(function(x){ return x.s===sc[0].s&&tpLocal(proj,x.it.loc,b) }); if(top.length===1) win=top[0].it }
    list.push({base:b,win:win?win.loc:null,locs:l.map(function(it){ return it.loc })});
    if(win) keep.push(win);
  });
  if(full) fm.td={pr:proj,list:list,t:Date.now()};
  return keep;
}
/* Rückfrage: auf diesem Gerät gelöschte Fotos, die in Teams noch liegen, neu holen? Gibt die Fotos zurück, die geladen werden sollen. */
function fmRefetchAsk(proj,items){
  var asked=store.get("bf_tpask",{}), q=fmQ(), pend=[];
  items.forEach(function(it){
    var k=proj+"|"+it.loc+"|"+it.base;
    if(asked[k]) return;
    if(q.some(function(x){ return x.pr===proj&&x.base===it.base })) return;   /* Ortswechsel läuft: nicht anfassen */
    if(S.photos.some(function(p){ return p.project===proj&&p.base===it.base&&!p.deleted })) return;   /* gleiches Foto liegt hier schon an anderem Ort */
    pend.push(it);
  });
  if(!pend.length||fm.asking) return [];
  fm.asking=true;
  var yes=window.confirm("Du hast auf diesem Gerät "+pend.length+" Foto"+(pend.length>1?"s":"")+" gelöscht, die in Teams noch liegen.\n\nOK: aus Teams neu holen.\nAbbrechen: hier gelöscht lassen (ich frage nicht noch einmal).");
  fm.asking=false;
  var tomb=store.get("bf_tpdel",{});
  pend.forEach(function(it){ var k=proj+"|"+it.loc+"|"+it.base; if(yes) delete tomb[k]; else asked[k]=Date.now() });
  store.set("bf_tpdel",tomb); store.set("bf_tpask",asked);
  return yes?pend:[];
}
function fmTombCount(){ var tb=store.get("bf_tpdel",{}), n=0, p=(S.project||"")+"|"; Object.keys(tb).forEach(function(k){ if(k.indexOf(p)===0) n++ }); return n }
function fmRefetchAll(){
  var pr=S.project, tb=store.get("bf_tpdel",{}), as=store.get("bf_tpask",{});
  Object.keys(tb).forEach(function(k){ if(k.indexOf(pr+"|")===0){ delete tb[k]; delete as[k] } });
  store.set("bf_tpdel",tb); store.set("bf_tpask",as);
  toast("Gelöschte Fotos werden aus Teams neu geholt …"); if(typeof tpSync==="function") tpSync(true);
}
function fmTdRun(){
  var td=fm.td, pr=S.project; if(!td||td.pr!==pr||!online()) { toast("Zum Bereinigen in Teams brauchst du Netz."); return }
  var jobs=[]; td.list.forEach(function(g){ if(g.win) g.locs.forEach(function(l){ if(l!==g.win) jobs.push({base:g.base,loc:l}) }) });
  if(!jobs.length) return;
  if(!window.confirm(jobs.length+" doppelte Fassung"+(jobs.length>1?"en":"")+" in Teams entfernen (SharePoint-Papierkorb)? Je Foto bleibt die neueste Fassung.")) return;
  var i=0, bad=0, st=document.getElementById("fmTdSt");
  function one(){
    if(i>=jobs.length) return Promise.resolve();
    var j=jobs[i++]; if(st) st.textContent="Bereinige "+i+" von "+jobs.length+" …";
    return remCall({action:"files",project:projForFlow(pr),location:safeName(j.loc)}).then(function(r){
      var names=fmNames((r&&r.files)||[],j.base), k=0;
      function nx(){ if(k>=names.length) return Promise.resolve(); var n=names[k++]; return remCall({action:"delete",project:projForFlow(pr),location:safeName(j.loc),filename:n}).then(function(){},function(er){ if(!(er&&er.code===404)) throw er }).then(nx) }
      return nx();
    },function(er){ if(!(er&&er.code===404)) throw er }).then(function(){
      fmTomb(pr,j.loc,j.base,true);
      var lp=S.photos.filter(function(p){ return p.project===pr&&p.loc===j.loc&&p.base===j.base&&!p.deleted });
      lp.forEach(function(p){ p.deleted=true }); S.photos=S.photos.filter(function(x){ return lp.indexOf(x)<0 });
      return Promise.all(lp.map(function(p){ return removePhoto(p.id) }));
    },function(){ bad++ }).then(one);
  }
  one().then(function(){ fm.td=null; renderAll(); var hb=document.getElementById("fmDup"); if(hb) hb.removeAttribute("data-sig"); toast(bad?(bad+" nicht möglich, später erneut versuchen."):"Teams bereinigt."); if(typeof tpSync==="function") tpSync(true) });
}

/* ---------- Takt ---------- */
setInterval(function(){
  if(document.visibilityState==="hidden") return;
  try{ fmBanner() }catch(e){}
  fmPump();
  if(S.project&&Date.now()-fm.rt>60000) fmRooms(S.project);
},4000);
window.addEventListener("online",function(){ setTimeout(function(){ fmPump(); fmRooms(S.project) },2000) });
window.fmApi={td:function(){return fm.td},tdRun:fmTdRun,refetchAll:fmRefetchAll,teamDup:fmTeamDup,groups:fmDupGroups,open:fmDupOpen,run:fmDupRun,pump:fmPump,rooms:fmRooms};
