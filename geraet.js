"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: (1) wartende Projekte entfernen/stoppen, (2) Projektinhalte von DIESEM Gerät entfernen (Speicher freigeben).
   Nichts davon löscht je etwas in Teams: es werden nur lokale Kopien entfernt, nie Dateien im Team, nie Löschvermerke gesetzt. */
function gdOffMap(){ return store.get("bf_devoff",{})||{} }
function gdOff(pr,what){ var m=gdOffMap()[pr]; return !!(m&&m[what]) }
function gdSetOff(pr,what,on){ var m=gdOffMap(); m[pr]=m[pr]||{}; if(on) m[pr][what]=1; else delete m[pr][what]; if(!Object.keys(m[pr]).length) delete m[pr]; store.set("bf_devoff",m) }
function gdMB(b){ return b>=1048576?(b/1048576).toFixed(b>=10485760?0:1)+" MB":Math.max(1,Math.round(b/1024))+" KB" }

/* kleiner Dialog mit frei wählbaren Knöpfen; liefert die gewählte id */
function gdAsk(title,html,buttons){
  return new Promise(function(res){
    var m=document.createElement("div"); m.className="modal"; m.style.zIndex=90;
    m.innerHTML='<div class="sheet" role="dialog" aria-modal="true"><h2 style="margin-top:0">'+esc(title)+'</h2><div id="gdBody">'+html+'</div><div class="row" style="margin-top:12px;gap:8px;flex-wrap:wrap;justify-content:flex-end">'+
      buttons.map(function(b){ return '<button type="button" class="'+(b.cls||"small")+'" data-gd="'+b.id+'">'+esc(b.t)+'</button>' }).join("")+'</div></div>';
    document.body.appendChild(m);
    m.addEventListener("click",function(e){ var b=e.target.closest("[data-gd]"); if(!b) return; var checks={}; m.querySelectorAll("input[type=checkbox]").forEach(function(c){ checks[c.getAttribute("data-k")]=c.checked }); document.body.removeChild(m); res({id:b.getAttribute("data-gd"),checks:checks}) });
  });
}

/* ---------- Was liegt für ein Projekt auf diesem Gerät? ---------- */
function gdScan(pr){
  var R={photos:{n:0,sz:0,pend:0},docs:{n:0,sz:0,keys:[]},plans:{n:0,sz:0,pend:0}};
  (S.photos||[]).forEach(function(p){ if(p.project!==pr||p.deleted) return; R.photos.n++; R.photos.sz+=(p.blob?p.blob.size:0)+(p.annBlob?p.annBlob.size:0); var st=""; try{ st=photoState(p) }catch(e){} if(st!=="u"||(pendingParts(p).length)) R.photos.pend++ });
  (S.plans||[]).forEach(function(p){ if(p.project!==pr||p.deleted) return; R.plans.n++; R.plans.sz+=(p.blob?p.blob.size:0)+(p.thumb?p.thumb.length:0) });
  try{ R.plans.pend=plPending().filter(function(p){return p.project===pr}).length }catch(e){}
  return spScanStore("docs",function(v,key){ key=String(key); var a=key.split("|"); if((a[0]==="d"||a[0]==="r"||a[0]==="x")&&a[1]===pr){ R.docs.n++; R.docs.sz+=spSize(v); R.docs.keys.push(key) } }).then(function(){ return R });
}
function gdClear(pr,what){
  var jobs=[];
  if(what.photos){
    var rm=(S.photos||[]).filter(function(p){ return p.project===pr&&!p.deleted });
    S.photos=S.photos.filter(function(p){ return !(p.project===pr&&!p.deleted) });
    rm.forEach(function(p){ jobs.push(removePhoto(p.id)) });   /* nur lokal; kein Löschvermerk, kein Löschen in Teams */
    gdSetOff(pr,"photos",true);
  }
  if(what.plans){
    var pl=(S.plans||[]).filter(function(p){ return p.project===pr&&!p.deleted });
    S.plans=S.plans.filter(function(p){ return !(p.project===pr&&!p.deleted) });
    pl.forEach(function(p){ jobs.push(dbWriteS("plans",function(st){st.delete(p.id)}).catch(function(){})) });
    gdSetOff(pr,"plans",true);
  }
  if(what.docs){ (what.docKeys||[]).forEach(function(k){ dkSetOnline(k,true); jobs.push(rmDocDel(k)) }); gdSetOff(pr,"docs",true) }
  return Promise.all(jobs).then(function(){ try{ renderAll() }catch(e){} });
}
function gdReload(pr){
  ["photos","plans","docs"].forEach(function(w){ gdSetOff(pr,w,false) });
  var m=store.get("bf_dkon",{})||{}; Object.keys(m).forEach(function(k){ if(k.split("|")[1]===pr) delete m[k] }); store.set("bf_dkon",m);
  try{ tpSync(true) }catch(e){} try{ if(typeof plSync==="function") plSync(true) }catch(e){} try{ shDownAtt(pr) }catch(e){}
  toast("Die Inhalte werden aus Teams neu geladen.");
}
function gdOpen(pr){
  pr=pr||S.project; if(!pr) return;
  gdScan(pr).then(function(R){
    var offAny=gdOff(pr,"photos")||gdOff(pr,"plans")||gdOff(pr,"docs");
    var waiting=pnPending(pr);
    var h='<p class="help">Projekt: <b>'+esc(pr)+'</b>. Hier wird nur der Speicher auf <b>diesem Gerät</b> freigegeben. <b>In Teams wird nichts gelöscht</b>, und du kannst alles jederzeit neu laden.</p>';
    h+='<label class="chk"><input type="checkbox" data-k="photos" checked><span>Fotos &nbsp;<b>'+R.photos.n+'</b> · '+gdMB(R.photos.sz)+'</span></label>';
    h+='<label class="chk"><input type="checkbox" data-k="docs" checked><span>Dokumente und Anhänge &nbsp;<b>'+R.docs.n+'</b> · '+gdMB(R.docs.sz)+'</span></label>';
    h+='<label class="chk"><input type="checkbox" data-k="plans" checked><span>Pläne &nbsp;<b>'+R.plans.n+'</b> · '+gdMB(R.plans.sz)+'</span></label>';
    h+='<p class="help">Notizen und Protokolle bleiben (sie sind klein).</p>';
    var pend=R.photos.pend+R.plans.pend;
    h+=waiting?'<div class="result warn">Dieses Projekt ist noch nicht in Teams angelegt. Alles darin ist nur auf diesem Gerät vorhanden.</div>':
      pend?'<div class="result warn"><b>'+pend+'</b> Foto(s)/Plan(Pläne) sind noch nicht in Teams. Sie bleiben, wenn du nicht „Trotzdem“ wählst.</div>':'<div class="result ok">Alles ist in Teams gesichert. Nichts geht verloren.</div>';
    var bt=[{id:"no",t:"Abbrechen"}];
    if(offAny) bt.push({id:"reload",t:"Aus Teams neu laden"});
    bt.push({id:"go",t:"Speicher freigeben",cls:"small primary"});
    if(waiting||pend) bt.push({id:"force",t:"Trotzdem entfernen",cls:"small danger"});
    gdAsk("Projektinhalte von diesem Gerät entfernen",h,bt).then(function(a){
      if(a.id==="reload"){ gdReload(pr); return }
      if(a.id!=="go"&&a.id!=="force") return;
      var what={photos:a.checks.photos,docs:a.checks.docs,plans:a.checks.plans,docKeys:R.docs.keys};
      if(a.id==="go"&&(waiting||pend)){
        /* nur Gesichertes entfernen: Fotos und Pläne mit offenem Upload bleiben */
        toast("Es sind noch Dateien nicht in Teams. Warte, bis alles hochgeladen ist, oder wähle „Trotzdem entfernen“."); return;
      }
      if(a.id==="force"&&!window.confirm("Wirklich? Was noch NICHT in Teams ist, geht endgültig verloren.")) return;
      gdClear(pr,what).then(function(){ toast("Speicher freigegeben ("+gdMB((what.photos?R.photos.sz:0)+(what.plans?R.plans.sz:0)+(what.docs?R.docs.sz:0))+"). In Teams ist nichts gelöscht.") });
    });
  });
}

/* ---------- Wartende Projekte entfernen ---------- */
function pnRemove(name){
  var local=(S.photos||[]).filter(function(p){return p.project===name&&!p.deleted}).length;
  gdAsk("„"+name+"“ aus der Warteliste nehmen",'<p class="help">Das Projekt wurde in Teams noch nicht angelegt. Was soll mit den Daten auf diesem Gerät passieren?</p>'+(local?'<p class="help"><b>'+local+'</b> Foto(s) liegen nur hier.</p>':''),[
    {id:"no",t:"Abbrechen"},
    {id:"stop",t:"Nur stoppen (Projekt bleibt hier)"},
    {id:"all",t:"Projekt samt Inhalt von diesem Gerät entfernen",cls:"small danger"}
  ]).then(function(a){
    if(a.id==="stop"||a.id==="all"){ store.set("bf_pnew",pnQueue().filter(function(x){return x.name!==name})) }
    if(a.id==="all"){
      if(local&&!window.confirm("„"+name+"“ ist nicht in Teams. Die "+local+" Foto(s) darin gehen dabei verloren. Wirklich entfernen?")){ return pnWaitRender() }
      gdScan(name).then(function(R){ return gdClear(name,{photos:true,plans:true,docs:true,docKeys:R.docs.keys}) }).then(function(){
        S.projects=S.projects.filter(function(p){return p!==name}); store.set("bf_projects",S.projects);
        var m=gdOffMap(); delete m[name]; store.set("bf_devoff",m);
        if(S.project===name){ S.project=S.plist[0]||S.projects[0]||"Mein Projekt"; store.set("bf_project",S.project) }
        try{ renderAll(); renderProjList() }catch(e){}
        toast("Projekt „"+name+"“ wurde von diesem Gerät entfernt.");
      });
    }else if(a.id==="stop"){ toast("Warteliste: „"+name+"“ wird nicht mehr angelegt. Das Projekt bleibt als lokales Projekt."); try{ renderProjList() }catch(e){} }
    pnWaitRender();
  });
}

/* ---------- Karten im Projektfenster ---------- */
function pnWaitRender(){
  var pm=$("projModal"); if(!pm) return;
  var q=pnQueue(), el=$("pnCards");
  if(!el){ var info=$("projInfo"); if(!info) return; el=document.createElement("div"); el.id="pnCards"; info.parentNode.insertBefore(el,info.nextSibling) }
  el.innerHTML=q.map(function(it){
    var why=(typeof PN_WHY!=="undefined"&&PN_WHY[it.err])||"Wartet auf den nächsten Versuch (automatisch jede Minute, bei Fehlern mit wachsendem Abstand).";
    var when=it.last?' · letzter Versuch '+new Date(it.last).toLocaleTimeString("de-DE",{hour:"2-digit",minute:"2-digit"}):"";
    return '<div class="pncard"><b>⏳ '+esc(it.name)+'</b><div class="help">Wartet auf den Teams-Kanal'+when+'</div><div class="help">Grund: '+esc(why)+'</div>'+
      '<div class="row" style="gap:8px;margin-top:6px"><button type="button" class="small" data-pnretry="'+esc(it.name)+'">Jetzt versuchen</button><button type="button" class="small" data-pnrem="'+esc(it.name)+'">Stoppen / Entfernen …</button></div></div>';
  }).join("");
  var b=$("gdProjBtn"); if(!b){ b=document.createElement("button"); b.type="button"; b.id="gdProjBtn"; b.className="small"; b.textContent="Projektinhalte von diesem Gerät entfernen …"; b.style.marginTop="8px"; var l=$("projList"); l.parentNode.insertBefore(b,l.nextSibling) }
  b.hidden=!S.project;
}
document.addEventListener("click",function(e){
  var t=e.target; if(!t.closest) return;
  var r=t.closest("[data-pnretry]"); if(r){ var nm=r.getAttribute("data-pnretry"); var it=pnQueue().filter(function(x){return x.name===nm})[0]; if(it){ it.next=0; store.set("bf_pnew",pnQueue().map(function(x){ if(x.name===nm) x.next=0; return x })) } r.disabled=true; r.textContent="Versuche …"; pnRetry(true).then(function(){ pnWaitRender() }); return }
  var d=t.closest("[data-pnrem]"); if(d){ pnRemove(d.getAttribute("data-pnrem")); return }
  if(t.id==="gdProjBtn"){ gdOpen(S.project) }
});
(function(){
  var pm=$("projModal"); if(!pm) return;
  new MutationObserver(function(){ if(!pm.hidden) pnWaitRender() }).observe(pm,{attributes:true,attributeFilter:["hidden"]});
  setInterval(function(){ if(!pm.hidden) pnWaitRender() },5000);
  /* iPad: Projektanlage geht nur mit der Flow-Adresse. Fehlt sie und es wartet etwas, einmal pro Start darauf hinweisen. */
  setTimeout(function(){ try{
    if(pnQueue().length&&!ovNewUrl()&&!sessionStorage.getItem("bf_nourl_hint")){ sessionStorage.setItem("bf_nourl_hint","1"); toast("Auf diesem Gerät fehlt die Adresse zum Anlegen von Projekten. Optionen → „Code übernehmen“ (Code am PC erzeugen)."); }
  }catch(e){} },7000);
})();
