"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Abgleich zwischen Geräten (v3.9r).
   1. Notizen: je Notiz EINE Datei „Notiz_<id>_<zeit>.json“ in <Projekt>/03 Notizen/_sync. Neue Fassung ersetzt die alte (keine Versionsflut).
   2. Anhänge zu Dokumenten werden automatisch aus Teams geholt (vorhandene Sicherung „Anhang_…“).
   3. Live-Protokoll: der Entwurf (Formular, Copilot-Text, Foto-Auswahl, Nummer) liegt als EINE Datei „Protokollentwurf_<zeit>.json“ im selben Ordner.
      Feldweise Zusammenführung, bei gleichzeitiger Änderung gewinnt die neuere Eingabe (mit Hinweis).
   4. Aufräumen: alte Revisionen (Aufgaben_rN, Grundriss_…_rN, Pins, Anhänge) werden gelöscht, die neuesten bleiben. */
var SY_AREA="03 Notizen", SY_LOC="_sync";
var sy={busy:false,last:0,del:{},msg:""};
function syDev(){ var d=store.get("bf_dev",""); if(!d){ d="d"+Math.random().toString(36).slice(2,8); store.set("bf_dev",d) } return d }
function syOk(pr){ var c=getCfg(); return !!(pr&&c&&c.listUrl&&c.url&&online()&&S.plist.indexOf(pr)>=0&&!(typeof pnPending==="function"&&pnPending(pr))) }
/* Takt der Abfragen an Teams (siehe syTakt0) */
function syTakt(){ var b=syTakt0(), f=typeof remCalm==="function"?remCalm():1; return Math.min(300000,b*f) }
function syTakt0(){
  /* Der Abfrage-Flow läuft im Besitzer-Plan mit begrenztem Kontingent: zu häufiges Nachfragen lässt Power Automate ihn für Minuten bremsen.
     Darum standardmäßig nur alle 45 s (statt 5–15 s). Optionen: bf_synctakt = auto (45 s) | 5 (20 s, schneller) | 15 (90 s, sparsam) */
  var m=store.get("bf_synctakt","auto"); if(m==="5") return 20000; if(m==="15") return 90000;
  return 45000;
}
function syPath(loc,area){ return {location:loc||"",area:area||""} }   /* der Abfrage-Flow erlaubt nur Bereich „03 Notizen“ plus Ort, nicht „03 Notizen/_sync“ */
function syFiles(pr,loc,area){ var q=syPath(loc,area); loc=q.location; area=q.area; return remCall({action:"files",project:projForFlow(pr),location:loc,area:area},{cache:true}).then(function(j){return (j&&j.files)||[]},function(e){ if(e&&e.code===404) return []; throw e }) }
function syDelete(pr,loc,area,name){ var q=syPath(loc,area); loc=q.location; area=q.area; return remCall({action:"delete",project:projForFlow(pr),location:loc,area:area,filename:name}).then(function(){},function(e){ if(!(e&&e.code===404)) throw e }) }
function syGet(pr,loc,area,name){
  var q=syPath(loc,area); loc=q.location; area=q.area;
  return remCall({action:"file",project:projForFlow(pr),location:loc,area:area,filename:name}).then(function(j){
    if(!j||typeof j.data!=="string") throw new Error("Unerwartete Antwort");
    var bin=atob(j.data), a=new Uint8Array(bin.length); for(var i=0;i<bin.length;i++) a[i]=bin.charCodeAt(i);
    return JSON.parse(new TextDecoder("utf-8").decode(a));
  });
}
function syUp(pr,loc,area,name,obj){
  var cfg=getCfg();
  return toB64(new Blob([JSON.stringify(obj)],{type:"application/json"})).then(function(d){
    if(d.length>8500000) throw new Error("zu groß");
    return sendFile(cfg,{project:projForFlow(pr),location:loc,filename:name,data:d,area:area,create:true});
  }).then(function(r){ if(r!=="ok"&&r!=="dup") throw new Error(r) });
}
function syDataUrlToBlob(u){ var m=/^data:([^;]+);base64,(.*)$/.exec(u||""); if(!m) return null; var bin=atob(m[2]),a=new Uint8Array(bin.length); for(var i=0;i<bin.length;i++) a[i]=bin.charCodeAt(i); return new Blob([a],{type:m[1]}) }

/* ---------- Notizen ---------- */
var SY_NRE=/^Notiz_(n[0-9a-z]+)_([0-9a-z]+)(_x)?\.json$/;
function syNoteHash(n){ return shHash(JSON.stringify(n,function(k,v){ return (k==="blob"||k==="up"||k==="fail"||k==="deleted"||k==="mt"||k==="syH"||k==="syM"||k==="imported")?undefined:v })) }
function syNoteRep(k,v){ return (k==="blob"||k==="up"||k==="fail"||k==="deleted"||k==="syH"||k==="syM"||k==="imported")?undefined:v }
function syNoteSer(n){
  var imgs=[]; n.pages.forEach(function(pg){ (pg.imgs||[]).forEach(function(im){ if(im.blob) imgs.push(im) }) });
  return Promise.all(imgs.map(function(im){ return toB64(im.blob).then(function(b){ return [im.id,"data:"+(im.blob.type||"image/jpeg")+";base64,"+b] }) })).then(function(pairs){
    var map={}; pairs.forEach(function(p){ map[p[0]]=p[1] });
    var o=JSON.parse(JSON.stringify(n,syNoteRep));
    o.pages.forEach(function(pg){ (pg.imgs||[]).forEach(function(im){ if(map[im.id]) im.u=map[im.id] }) });
    return o;
  });
}
function syNoteImport(o,m,pr){
  var n=o; n.project=pr; n.pages=n.pages||[];
  n.pages.forEach(function(pg){ (pg.imgs||[]).forEach(function(im){ if(im.u){ im.blob=syDataUrlToBlob(im.u); delete im.u } }) });
  n.up={}; n.fail=null; n.imported=true; n.syM=m; n.mt=m;
  if(n.ready) noteNames(n).forEach(function(x){ n.up[x]=true });
  n.syH=syNoteHash(n); return n;
}
var syNoteTomb=function(){ return store.get("bf_sydel",{}) };
function syNotesSync(pr){
  return syFiles(pr,SY_LOC,SY_AREA).then(function(files){
    var by={};
    files.forEach(function(f){ var m=SY_NRE.exec(f.name||""); if(!m) return; var id=m[1], t=parseInt(m[2],36), b=by[id]||(by[id]={id:id,t:0,tomb:false,names:[]}); b.names.push(f.name); if(t>b.t){ b.t=t; b.tomb=!!m[3]; b.name=f.name } });
    var tomb=syNoteTomb(), changed=false, ids=Object.keys(by), stale=[];
    ids.forEach(function(id){ by[id].names.forEach(function(nm){ if(nm!==by[id].name) stale.push(nm) }) });
    return ids.reduce(function(ch,id){ return ch.then(function(){
      var b=by[id], local=S.notes.filter(function(x){return x.id===id&&x.project===pr&&!x.deleted})[0];
      if(b.tomb){
        if(local&&(local.mt||0)<=b.t){ local.deleted=true; S.notes=S.notes.filter(function(x){return x!==local}); changed=true; return removeNote(id) }
        return;
      }
      if(tomb[pr+"|"+id]&&(tomb[pr+"|"+id]>=b.t)) return;       // hier gelöscht: Löschmarke wird weiter unten geschrieben
      if(local&&(local.syM||0)>=b.t) return;                     // schon aktuell
      if(local&&syNoteHash(local)!==local.syH&&(local.mt||0)>b.t) return;   // lokal neuer: wird unten hochgeladen
      return syGet(pr,SY_LOC,SY_AREA,b.name).then(function(o){
        var n=syNoteImport(o,b.t,pr);
        if(local){ S.notes=S.notes.filter(function(x){return x!==local}) }
        S.notes.push(n); changed=true; return saveNote(n);
      },function(){});
    }) },Promise.resolve()).then(function(){
      /* hochladen: geänderte oder neue Notizen, dann alte Fassungen löschen */
      var mine=S.notes.filter(function(n){return n.project===pr&&!n.deleted&&n.pages&&n.pages.length&&syNoteHash(n)!==n.syH});
      return mine.reduce(function(ch,n){ return ch.then(function(){
        var m=Math.max(Date.now(),(by[n.id]?by[n.id].t+1:0)), h=syNoteHash(n);
        return syNoteSer(n).then(function(o){ o.mt=n.mt||m; return syUp(pr,SY_LOC,SY_AREA,"Notiz_"+n.id+"_"+m.toString(36)+".json",o) }).then(function(){
          n.syH=h; n.syM=m; n.imported=true; return saveNote(n);
        }).then(function(){ var old=(by[n.id]&&by[n.id].names)||[]; return old.reduce(function(c2,nm){ return c2.then(function(){ return syDelete(pr,SY_LOC,SY_AREA,nm) }) },Promise.resolve()) }).catch(function(){});
      }) },Promise.resolve());
    }).then(function(){
      /* Löschmarken für hier gelöschte Notizen schreiben */
      var tb=syNoteTomb(), todo=Object.keys(tb).filter(function(k){ return k.indexOf(pr+"|")===0 });
      return todo.reduce(function(ch,k){ return ch.then(function(){
        var id=k.slice(pr.length+1), b=by[id], m=Math.max(tb[k],(b?b.t+1:0));
        sy.tombDone=sy.tombDone||{}; if(b&&b.tomb&&b.t>=tb[k]){ sy.tombDone[k]=1; return }
        return syUp(pr,SY_LOC,SY_AREA,"Notiz_"+id+"_"+m.toString(36)+"_x.json",{id:id,deleted:true,m:m}).then(function(){
          sy.tombDone[k]=1;
          return ((b&&b.names)||[]).reduce(function(c2,nm){ return c2.then(function(){ return syDelete(pr,SY_LOC,SY_AREA,nm) }) },Promise.resolve());
        }).catch(function(){});
      }) },Promise.resolve());
    }).then(function(){
      /* übrig gebliebene ältere Fassungen entfernen (immer nur die neueste Datei je Notiz behalten) */
      return stale.slice(0,10).reduce(function(c2,nm){ return c2.then(function(){ return syDelete(pr,SY_LOC,SY_AREA,nm) }) },Promise.resolve());
    }).then(function(){ if(changed&&S.project===pr){ renderNoteList(); renderStatus() } });
  });
}
(function(){
  var _sn=saveNote; saveNote=function(n){ if(n&&!n.deleted&&!n.imported&&!n._syFlag){ /* Änderung vom Nutzer */ n.mt=Date.now() } if(n&&n.imported){ delete n.imported } return _sn(n) };
  var _rn=removeNote; removeNote=function(id){ var pr=S.project; if(pr){ var t=syNoteTomb(); t[pr+"|"+id]=Date.now(); store.set("bf_sydel",t) } return _rn(id) };
})();

/* ---------- Anhänge sofort sichern (neu oder geändert), damit alle Geräte sie bekommen ---------- */
function syAttachUp(pr){
  if(typeof shUpAtt!=="function"||typeof shAttKeys!=="function") return Promise.resolve();
  if(sy.upWait&&Date.now()<sy.upWait) return Promise.resolve();
  return shAttKeys(pr).then(function(recs){
    var up=(store.get("bf_shup",{})[pr])||{};
    if(!recs.some(function(r){return up[r.id]!==r.time})) return;
    return shUpAtt(pr,true).then(function(r){ sy.upWait=0; if(r&&r.done) toast(r.done+" Anhang/Anhänge für alle Geräte gesichert.") },function(){ sy.upWait=Date.now()+120000 });   /* Fehler: 2 Minuten Pause */
  }).catch(function(){});
}
/* ---------- Anhänge automatisch holen ---------- */
function syAttach(pr){
  if(typeof shDownAtt!=="function") return Promise.resolve();
  var need=false; try{ need=(pjLive(pjGet(pr),"dc")||[]).some(function(d){return d.at>0}) }catch(e){ need=true }
  if(!need) return Promise.resolve();
  return shDownAtt(pr).then(function(r){ if(r&&r.got){ toast(r.got+" Anhang/Anhänge von einem anderen Gerät geholt."); try{ pjRender() }catch(e){} } },function(){});
}

/* ---------- Aufräumen alter Revisionen ---------- */
var SY_CLEAN=[
  {area:"Aufgaben",re:/^(Aufgaben)_r(\d+)\.json$/,keep:3},
  {area:"Plaene",re:/^(Grundriss_.+_[0-9a-z]+)_r(\d+)\.json$/i,keep:3},
  {area:"Plaene",re:/^(.+_pins)_r(\d+)\.json$/i,keep:3}
];
function syClean(pr){
  var t=store.get("bf_syclean",{}); if(Date.now()-(t[pr]||0)<600000) return Promise.resolve();
  t[pr]=Date.now(); store.set("bf_syclean",t);
  var areas={}; SY_CLEAN.forEach(function(c){ areas[c.area]=1 });
  return Object.keys(areas).reduce(function(ch,area){ return ch.then(function(){
    return syFiles(pr,"",area).then(function(files){
      var del=[];
      SY_CLEAN.filter(function(c){return c.area===area}).forEach(function(c){
        var g={}; files.forEach(function(f){ var m=c.re.exec(f.name||""); if(m) (g[m[1]]=g[m[1]]||[]).push({n:f.name,r:+m[2]}) });
        Object.keys(g).forEach(function(k){ g[k].sort(function(a,b){return b.r-a.r}).slice(c.keep).forEach(function(x){ del.push(x.n) }) });
      });
      if(area==="Aufgaben"){   /* alte Anhang-Fassungen: nur die neueste Zeit je Anhang behalten */
        var ag={}; files.forEach(function(f){ var m=/^Anhang_(.+)_([0-9a-z]+)_s\d+of\d+\.json$/i.exec(f.name||""); if(m){ var g=ag[m[1]]||(ag[m[1]]={t:0,l:[]}); var tt=parseInt(m[2],36); if(tt>g.t) g.t=tt; g.l.push({n:f.name,t:tt}) } });
        Object.keys(ag).forEach(function(k){ ag[k].l.forEach(function(x){ if(x.t<ag[k].t) del.push(x.n) }) });
      }
      return del.slice(0,40).reduce(function(c2,nm){ return c2.then(function(){ return syDelete(pr,"",area,nm) }) },Promise.resolve());
    },function(){});
  }) },Promise.resolve());
}

/* ---------- Live-Protokoll ---------- */
var LV_RE=/^Protokollentwurf_([0-9a-z]+)\.json$/;
var lv={busy:false,timer:null,base:null,lt:{},prev:null,rem:0,asked:{},msg:"",pend:null,edit:0,remName:null};
function lvSelOut(id){ if(/^fl:/.test(id)) return id; var p=S.photos.filter(function(x){return x.id===id})[0]; return p?"p:"+p.loc+"|"+p.base:id }
function lvSelIn(s){ if(!/^p:/.test(s)) return s; var i=s.indexOf("|"), loc=s.slice(2,i), base=s.slice(i+1); var p=S.photos.filter(function(x){return x.project===S.project&&x.loc===loc&&x.base===base&&!x.deleted})[0]; return p?p.id:null }
function lvLocal(){
  var o=pfGet(), f={}; delete o.bilder;
  Object.keys(o).forEach(function(k){ f[k]=JSON.stringify(o[k]) });
  f._json=JSON.stringify($("protJson").value||""); f._nr=JSON.stringify($("protNr").value||""); f._sel=JSON.stringify(prot.sel.map(lvSelOut).sort());
  return f;
}
function lvEmpty(v){ return v===undefined||v===""||v==='""'||v==="[]"||v==="null" }
function lvBaseKey(){ return "bf_lvbase|"+S.project }
function lvLoadBase(){ if(!lv.base||lv.base.pr!==S.project){ var b=null; try{ b=JSON.parse(store.get(lvBaseKey(),"null")) }catch(e){} lv.base={pr:S.project,v:(b&&b.v)||null,m:(b&&b.m)||0}; lv.lt={}; lv.prev=null; lv.asked={} } }
function lvDirty(quiet){ if(!S.project) return; lvLoadBase(); var L=lvLocal(); if(lv.prev) Object.keys(L).forEach(function(k){ if(L[k]!==lv.prev[k]) lv.lt[k]=Date.now() }); lv.prev=L; if(!quiet) lv.edit=Date.now() }
function lvBar(t,cls){ var b=$("lvBar"); if(!b) return; b.textContent=t||""; b.hidden=!t; b.style.color=cls==="warn"?"#8A6D00":cls==="bad"?"#B3261E":"#1E7A3C" }
function lvApply(M,keys){
  /* Werte vom anderen Gerät in das Formular schreiben; Felder, die hier inzwischen geändert wurden, bleiben unangetastet */
  var cur=lvLocal(), form={}, any=false;
  var f=pfGet(); delete f.bilder;
  var bv=lv.base.v||{}; keys.forEach(function(k){ if(cur[k]!==bv[k]&&bv[k]!==undefined) return; any=true; var v; try{ v=JSON.parse(M[k]) }catch(e){ return }
    if(k==="_json"){ $("protJson").value=v; store.set("bf_protdraft|"+S.project,v) }
    else if(k==="_nr"){ $("protNr").value=v }
    else if(k==="_sel"){ var arr=v&&typeof v==="string"?[]:JSON.parse(M[k]); prot.sel=arr.map(lvSelIn).filter(Boolean); store.set("bf_protsel|"+S.project,JSON.stringify(prot.sel)); protRenderPhotos(); protRenderInfo() }
    else f[k]=v;
  });
  var fk=keys.filter(function(k){return k.charAt(0)!=="_"});
  if(fk.length){ pfSet(f); pfSave(); prot.ok=false; protChanged() }
  if(any){ prot.ok=false; protBtns() }
}
function lvMerge(R){
  var L=lvLocal(), B=lv.base.v, now=Date.now(), M={}, T={}, take=[], conf=[], firstAsk=!B&&R;
  var keys={}; Object.keys(L).forEach(function(k){keys[k]=1}); if(R) Object.keys(R.f).forEach(function(k){keys[k]=1});
  Object.keys(keys).forEach(function(k){
    var l=L[k], r=R&&R.f[k]?R.f[k].v:undefined, rt=R&&R.f[k]?R.f[k].t:0, b=B?B[k]:undefined;
    if(r===undefined||r===l){ M[k]=l; T[k]=(R&&R.f[k]&&r===l)?rt:(lv.lt[k]||now); return }
    if(l===undefined){ M[k]=r; T[k]=rt; take.push(k); return }
    if(B&&l===b){ M[k]=r; T[k]=rt; take.push(k); return }        // nur dort geändert
    if(B&&r===b){ M[k]=l; T[k]=lv.lt[k]||now; return }           // nur hier geändert
    if(!B){                                                        // erste Verbindung: beide haben etwas
      if(lvEmpty(l)){ M[k]=r; T[k]=rt; take.push(k); return }
      if(lvEmpty(r)){ M[k]=l; T[k]=now; return }
      conf.push(k); M[k]=null; T[k]=0; return;
    }
    var lt=lv.lt[k]||0;                                            // beide geändert: die neuere Eingabe gilt
    if(lt>=rt){ M[k]=l; T[k]=lt } else { M[k]=r; T[k]=rt; take.push(k) }
    conf.push(k);
  });
  var first=conf.filter(function(k){return M[k]===null});
  if(first.length){
    var take2=true;
    if(!lv.asked[S.project]){ lv.asked[S.project]=1; take2=window.confirm("Auf einem anderen Gerät gibt es schon einen Protokollentwurf für „"+S.project+"“, und hier steht auch etwas.\n\nOK: Entwurf vom anderen Gerät übernehmen.\nAbbrechen: Entwurf von diesem Gerät behalten und senden.") }
    first.forEach(function(k){ if(take2){ M[k]=R.f[k].v; T[k]=R.f[k].t; take.push(k) } else { M[k]=L[k]; T[k]=now } });
  }
  return {M:M,T:T,take:take,conf:conf.filter(function(k){return first.indexOf(k)<0})};
}
function lvNames(keys){ return keys.map(function(k){ return k==="_json"?"Copilot-Text":k==="_sel"?"Foto-Auswahl":k==="_nr"?"Nummer":k }).slice(0,4).join(", ") }
function lvMeaningful(L){ return Object.keys(L).some(function(k){ return ["projekt","art","status","datum","uhrzeit"].indexOf(k)<0&&!lvEmpty(L[k]) }) }
function lvPoll(){
  var pr=S.project; if($("protModal").hidden||!pr||lv.busy||!syOk(pr)) return;
  lvLoadBase(); lv.busy=true; lvDirty(true);
  syFiles(pr,SY_LOC,SY_AREA).then(function(files){
    var best=null, all=files.filter(function(f){return LV_RE.test(f.name||"")});
    all.forEach(function(f){ var t=parseInt(LV_RE.exec(f.name)[1],36); if(!best||t>best.t) best={t:t,name:f.name} });
    var need=best&&best.t>lv.base.m;
    return (need?syGet(pr,SY_LOC,SY_AREA,best.name):Promise.resolve(null)).then(function(R){
      if(R&&!R.f) R=null;
      var L=lvLocal(), B=lv.base.v, mg=lvMerge(R), state=mg.M, push=false;
      if(R&&mg.take.length&&Date.now()-lv.edit<1500){ lv.busy=false; return }       // gerade am Tippen: später übernehmen
      if(R){
        if(mg.take.length){ lvApply(mg.M,mg.take); lvBar("Live: Änderung von einem anderen Gerät übernommen ("+lvNames(mg.take)+").","ok") }
        if(mg.conf.length) lvBar("Gleichzeitig geändert ("+lvNames(mg.conf)+"): die neuere Eingabe gilt.","warn");
        push=Object.keys(state).some(function(k){ return !R.f[k]||R.f[k].v!==state[k] });
      } else if(best) push=Object.keys(L).some(function(k){ return L[k]!==(B?B[k]:undefined) });
      else push=lvMeaningful(L);
      function fin(m){ lv.base.v=state; lv.base.m=m; store.set(lvBaseKey(),JSON.stringify(lv.base)); lv.prev=lvLocal(); lv.busy=false }
      var oldDr=all.filter(function(f){return best&&f.name!==best.name});
      if(!push&&oldDr.length){ oldDr.reduce(function(c,f){ return c.then(function(){ return syDelete(pr,SY_LOC,SY_AREA,f.name) }) },Promise.resolve()).catch(function(){}) }
      if(!push){ fin(best?Math.max(best.t,lv.base.m):lv.base.m); if(!mg.take.length&&!mg.conf.length) lvBar("Live-Abgleich aktiv.","ok"); return }
      var m=Math.max(Date.now(),(best?best.t+1:0)), doc={v:1,m:m,dev:syDev(),f:{}};
      Object.keys(state).forEach(function(k){ doc.f[k]={v:state[k],t:mg.T[k]||lv.lt[k]||m} });
      return syUp(pr,SY_LOC,SY_AREA,"Protokollentwurf_"+m.toString(36)+".json",doc).then(function(){
        fin(m);
        return all.reduce(function(c,f){ return c.then(function(){ return syDelete(pr,SY_LOC,SY_AREA,f.name) }) },Promise.resolve());
      }).then(function(){ if(!mg.take.length&&!mg.conf.length) lvBar("Live-Abgleich aktiv, Änderungen gesendet.","ok") });
    });
  }).catch(function(e){ lv.busy=false; lvBar("Live-Abgleich gerade nicht möglich: "+((e&&e.message)||"Fehler"),"warn") });
}
function lvLoop(){ clearTimeout(lv.timer); lv.timer=setTimeout(function(){ if(!$("protModal").hidden) lvPoll(); lvLoop() },syTakt()) }
(function(){
  var h=$("protProj"); if(h&&!$("lvBar")){ var d=document.createElement("div"); d.id="lvBar"; d.className="help"; d.hidden=true; d.style.margin="4px 0"; h.parentNode.parentNode.insertBefore(d,h.parentNode.nextSibling) }
  $("pfBox").addEventListener("input",function(){lvDirty()}); $("pfBox").addEventListener("change",function(){lvDirty()}); $("pfBox").addEventListener("click",function(){ setTimeout(lvDirty,50) });
  $("protJson").addEventListener("input",function(){lvDirty()}); $("protNr").addEventListener("input",function(){lvDirty()}); $("protPhotos").addEventListener("click",function(){ setTimeout(lvDirty,50) });
  $("protBtn").addEventListener("click",function(){ lv.base=null; lvBar(""); setTimeout(lvPoll,600) });
  $("protClose").addEventListener("click",function(){ lvDirty(); setTimeout(lvPoll,0) });
  lvLoop();
})();

/* ---------- allgemeine Schleife (Notizen, Anhänge, Aufräumen) ---------- */
function sySync(force){
  if(force){ try{ remBust() }catch(e){} }   /* erzwungener Abgleich: frische Listen (M1) */
  var pr=S.project; if(sy.busy||!syOk(pr)) return;
  if(!force&&typeof remStau==="function"&&remStau()) return;
  var dirty=false; try{ dirty=S.notes.some(function(n){return n.project===pr&&!n.deleted&&n.pages&&n.pages.length&&syNoteHash(n)!==n.syH})||Object.keys(syNoteTomb()).some(function(k){return k.indexOf(pr+"|")===0&&!(sy.tombDone||{})[k]}) }catch(e){}
  if(!force&&Date.now()-sy.last<(dirty?4000:60000*(typeof remCalm==='function'?Math.min(remCalm(),5):1))) return;
  sy.busy=true; sy.last=Date.now();
  syNotesSync(pr).catch(function(){}).then(function(){ return syAttachUp(pr) }).catch(function(){}).then(function(){ return syAttach(pr) }).catch(function(){}).then(function(){ return syClean(pr) }).catch(function(){}).then(function(){ sy.busy=false });
}
setInterval(function(){ if(document.visibilityState!=="hidden") sySync(false) },15000);
window.addEventListener("online",function(){ setTimeout(function(){ sySync(true) },2000) });
setTimeout(function(){ sySync(true) },5000);
