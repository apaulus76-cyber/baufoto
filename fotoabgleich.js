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
    var has=files.some(function(f){ return f.name===FM_ORT });
    return (has?syGet(pr,SY_LOC,SY_AREA,FM_ORT).catch(function(){ return null }):Promise.resolve(null)).then(function(rem){
      var rl=(rem&&Array.isArray(rem.custom))?rem.custom.filter(fmOrtOk):[], add=rl.filter(function(n){ return allLocs().indexOf(n)<0 });
      if(add.length&&S.project===pr){ add.forEach(function(n){ S.custom.push(n) }); store.set("bf_custom",S.custom); renderAll(); if(typeof tpSync==="function") tpSync(true) }
      var uni=rl.slice(); mine.forEach(function(n){ if(uni.indexOf(n)<0) uni.push(n) });
      if(!has||uni.length!==rl.length) return syUp(pr,SY_LOC,SY_AREA,FM_ORT,{v:1,custom:uni,m:Date.now()});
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
  var sig=g.length+"|"+S.project; if(host.getAttribute("data-sig")===sig) return; host.setAttribute("data-sig",sig);
  host.innerHTML=g.length?'<div class="help" style="margin:8px 0;padding:8px 10px;border:1px solid #e0a000;border-radius:8px;background:#fff8e1"><b>'+g.length+' Foto'+(g.length>1?'s liegen':' liegt')+' an mehreren Orten.</b> Das entsteht, wenn ein Foto einem anderen Ort zugeordnet wurde. <button type="button" class="small" id="fmDupOpen">Prüfen und bereinigen</button></div>':"";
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
function fmDupRun(){
  var m=document.getElementById("fmDupM"), st=document.getElementById("fmDupSt"), pr=S.project, g=fmDupGroups(), jobs=[], skip=0;
  g.forEach(function(x,i){
    var r=m.querySelector('input[name="fmg'+i+'"]:checked'); if(!r){ skip++; return }
    var win=x.items.filter(function(p){ return p.loc===r.value })[0]; if(!win) return;
    x.items.forEach(function(p){ if(p!==win) jobs.push({win:win,lose:p}) });
  });
  if(!jobs.length){ st.textContent="Bitte bei jedem Foto eine Fassung zum Behalten wählen."; return }
  if(jobs.some(function(j){ return j.lose.vk&&j.lose.vk.jpg })&&!online()){ st.textContent="Zum Löschen in Teams brauchst du Netz."; return }
  var done=0, bad=0, i=0; document.getElementById("fmDupGo").disabled=true;
  function one(){
    if(i>=jobs.length) return Promise.resolve();
    var j=jobs[i++], w=j.win, l=j.lose; st.textContent="Bereinige "+i+" von "+jobs.length+" …";
    var inTeam=!!(l.vk&&l.vk.jpg||l.up&&l.up.jpg);
    if(inTeam&&!(w.vk&&w.vk.jpg)){ bad++; return Promise.resolve() }   /* Sicherung: die zu behaltende Fassung muss in Teams bestätigt sein */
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
    },function(){ bad++ }).then(one);
  }
  one().then(function(){
    m.hidden=true; renderAll(); fm.dup=null; var h=document.getElementById("fmDup"); if(h) h.removeAttribute("data-sig"); fmBanner(); if(typeof pump==="function") pump(); if(typeof tpSync==="function") tpSync(true);
    toast(done+" doppelte"+(done===1?"s Foto":" Fotos")+" bereinigt."+(bad?" "+bad+" konnten nicht bereinigt werden (Netz oder nicht bestätigt), bitte später nochmal.":"")+(skip?" "+skip+" ohne Auswahl übersprungen.":""));
  });
}
document.addEventListener("click",function(e){
  var t=e.target; if(!t||!t.id) return;
  if(t.id==="fmDupOpen") fmDupOpen(); else if(t.id==="fmDupX"){ document.getElementById("fmDupM").hidden=true } else if(t.id==="fmDupGo") fmDupRun();
});

/* ---------- Takt ---------- */
setInterval(function(){
  if(document.visibilityState==="hidden") return;
  try{ fmBanner() }catch(e){}
  fmPump();
  if(S.project&&Date.now()-fm.rt>60000) fmRooms(S.project);
},4000);
window.addEventListener("online",function(){ setTimeout(function(){ fmPump(); fmRooms(S.project) },2000) });
window.fmApi={groups:fmDupGroups,open:fmDupOpen,run:fmDupRun,pump:fmPump,rooms:fmRooms};
