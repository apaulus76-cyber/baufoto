"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Fotos von anderen Geräten aus Teams als echte Raum-Fotos laden (gleiche Daten auf allen Geräten).
   Der Raum ist der Ordner unter „02 Fotos“. Spätere Änderungen (Maße, Drehung) werden nachgezogen, in Teams gelöschte Fotos hier entfernt. */
var tp={proj:"",busy:false,last:0,msg:"",asked:{},full:0,fullProj:"",rr:0};
/* Live-Abgleich: der gewählte Ort wird im Takt der Verbindung (5 bis 15 s) geprüft, alle Orte etwa alle 2 Minuten, dazu ein weiterer Ort reihum (schont das Abfrage-Limit des Flows). */
function tpGap(){ var g=(typeof syTakt==="function")?syTakt():45000; return Math.max(20000,g) }
var TP_RE=/^(\d{4}-\d{2}-\d{2}_\d{6}_\d{3})(?:_r(\d+))?(_bemasst(?:_r(\d+))?)?\.(jpg|json)$/i;
function tpId(base,loc){return "tm_"+base+"_"+encodeURIComponent(loc).replace(/[^A-Za-z0-9]/g,"x")}
function tpTime(base){var m=/^(\d{4})-(\d{2})-(\d{2})_(\d{2})(\d{2})(\d{2})/.exec(base); return m?new Date(+m[1],+m[2]-1,+m[3],+m[4],+m[5],+m[6]).getTime():Date.now()}
/* Dateien eines Raums nach Foto gruppieren: {base:{jpg:{name,rev}, ann:{name,rev}, json:{name,rev}}} */
function tpGroup(files){
  var g={};
  files.forEach(function(f){
    var m=TP_RE.exec(f.name||""); if(!m) return;
    var b=m[1], e=g[b]||(g[b]={}), k;
    if(m[5].toLowerCase()==="json") k="json"; else k=m[3]?"ann":"jpg";
    var rev=k==="ann"?(m[4]?+m[4]:1):(m[2]?+m[2]:1);
    if(!e[k]||rev>e[k].rev) e[k]={name:f.name,rev:rev};
  });
  return g;
}
function tpLocal(proj,loc,base){ return S.photos.filter(function(p){return p.project===proj&&p.loc===loc&&p.base===base})[0] }
function tpFetch(proj,loc,name){
  return remCall({action:"file",project:projForFlow(proj),location:safeName(loc),filename:name}).then(function(j){
    if(!j||typeof j.data!=="string") throw new Error("Unerwartete Antwort");
    return b64ToBlob(j.data);
  });
}
function tpMeta(proj,loc,e){
  if(!e.json) return Promise.resolve(null);
  return remCall({action:"file",project:projForFlow(proj),location:safeName(loc),filename:e.json.name}).then(function(j){
    try{ return JSON.parse(atob(j.data)) }catch(x){ try{ return JSON.parse(decodeURIComponent(escape(atob(j.data)))) }catch(y){ return null } }
  },function(){ return null });
}
/* Foto samt Anmerkung aus Teams holen und in ein lokales Foto-Objekt schreiben */
function tpLoad(proj,loc,base,e,p){
  var isNew=!p;
  /* Bild, Anmerkung und Notiz gleichzeitig holen (statt nacheinander) */
  return Promise.all([tpFetch(proj,loc,e.jpg.name), e.ann?tpFetch(proj,loc,e.ann.name):Promise.resolve(null), tpMeta(proj,loc,e)]).then(function(r){
    var jpg=r[0], ann=r[1], meta=r[2];
    return blobToImage(jpg).then(function(img){
      var thumb=scaledCanvas(img,360).toDataURL("image/jpeg",0.7);
      return (ann?blobToImage(ann).then(function(ai){return scaledCanvas(ai,360).toDataURL("image/jpeg",0.7)}):Promise.resolve(null)).then(function(thumbAnn){
        var q=p||{id:tpId(base,loc),project:proj,loc:loc,time:(meta&&meta.taken&&Date.parse(meta.taken))||tpTime(base),base:base,dims:[],dimScale:1};
        q.blob=jpg; q.annBlob=ann; q.thumb=thumb; q.thumbAnn=thumbAnn;
        q.jrev=e.jpg.rev>1?e.jpg.rev:0; q.rev=ann?e.ann.rev:Math.max(q.rev||1,1);
        if(meta&&typeof meta.comment==="string"&&(isNew||!pendingParts(q).length)) q.note=meta.comment; else if(q.note==null) q.note="";
        q.up={jpg:true,ann:!!ann,json:true}; q.vk={jpg:true}; q.fail=null; q.imported=true; q.jsonRev=e.json?e.json.rev:(q.rev||1);
        if(isNew){ if(tpLocal(proj,loc,base)) return q; S.photos.push(q) }
        return savePhoto(q).then(function(){return q});
      });
    });
  });
}
function tpLocalAnnRev(p){return p.annBlob?(p.rev||1):0}
function tpNewer(p,e){
  var remAnn=e.ann?e.ann.rev:0, remJ=e.jpg?e.jpg.rev:1, locJ=(p.jrev&&p.jrev>1)?p.jrev:1;
  return remAnn>tpLocalAnnRev(p)||remJ>locJ;
}
/* nur die Notiz (Textdatei) ist neuer: kein erneutes Laden des Bildes */
function tpNoteNewer(p,e){ return !!e.json&&e.json.rev>(p.jsonRev||p.rev||1) }
function tpNoteOnly(p,e){
  if(pendingParts(p).length){
    /* hier ungesendete Änderung: die zuletzt getippte Fassung gilt, also Version über die fremde heben und senden */
    p.rev=Math.max(p.rev||1,e.json.rev)+1; p.jsonRev=e.json.rev; p.up.json=false; p.up.ann=false; return savePhoto(p).then(function(){ pump() });
  }
  return tpMeta(p.project,p.loc,e).then(function(meta){
    if(meta&&typeof meta.comment==="string") p.note=meta.comment;
    p.jsonRev=e.json.rev; p.rev=Math.max(p.rev||1,e.json.rev); p.up.json=true; p.imported=true;
    return savePhoto(p);
  });
}
/* In Teams gelöschte Fotos (auf einem anderen Gerät) hier entfernen: nur wenn das Foto nachweislich in Teams war und die Liste vollständig geladen wurde */
function tpPrune(proj,have){
  var gone=S.photos.filter(function(p){
    if(p.project!==proj||!(p.vk&&p.vk.jpg)||p.deleted||pendingParts(p).length||Date.now()-(p.time||0)<600000) return false;
    var names=have[p.loc]; if(!names) return false;
    return !names.some(function(n){ var m=TP_RE.exec(n); return m&&m[1]===p.base&&!m[3]&&m[5].toLowerCase()==="jpg" });
  });
  if(!gone.length||gone.length>10) return;   /* Sicherung: bei auffällig vielen Treffern lieber nichts löschen */
  var ids=gone.map(function(p){return p.id});
  gone.forEach(function(p){p.deleted=true});
  S.photos=S.photos.filter(function(x){return ids.indexOf(x.id)<0});
  Promise.all(ids.map(removePhoto)).then(function(){ renderAll(); toast(gone.length+" Foto"+(gone.length>1?"s":"")+" in Teams gelöscht und hier entfernt.") });
}
/* Räume, die es nur in Teams gibt (Ordner unter „02 Fotos“), hier ergänzen. Klappt nur, wenn der Abfrage-Flow Ordner mitliefert. */
function tpRooms(proj){
  return remCall({action:"files",project:projForFlow(proj),location:"",area:"02 Fotos"}).then(function(j){
    var add=[];
    ((j&&j.files)||[]).forEach(function(f){ var n=f&&f.name; if(n&&!/[.]/.test(n)&&n.length<=60&&allLocs().indexOf(n)<0&&add.indexOf(n)<0) add.push(n) });
    if(add.length&&S.project===proj){ add.forEach(function(n){S.custom.push(n)}); store.set("bf_custom",S.custom); renderAll() }
  },function(){});
}
function tpSetMsg(t){ tp.msg=t; var b=$("teamPh"); if(b) b.innerHTML=t?'<div class="help" style="margin:6px 0">'+esc(t)+'</div>':"" }
function tpAsk(p,e){
  var k=p.id+"|"+(e.ann?e.ann.name:"")+(e.jpg?e.jpg.name:"");
  if(tp.asked[k]) return Promise.resolve(false); tp.asked[k]=1;
  var take=window.confirm("Das Foto „"+p.loc+" · "+(p.base||"")+"“ wurde auf einem anderen Gerät geändert, und du hast hier auch Änderungen, die noch nicht in Teams sind.\n\nOK: Fassung aus Teams übernehmen (deine Änderungen hier gehen verloren).\nAbbrechen: Fassung von diesem Gerät behalten und senden.");
  if(take) return tpLoad(p.project,p.loc,p.base,e,p).then(function(){return true});
  p.rev=Math.max(p.rev||1,(e.ann?e.ann.rev:1))+1; p.up.ann=false; p.up.json=false;
  return savePhoto(p).then(function(){ pump(); return false });
}
function tpSync(force){
  if(force){ try{ remBust() }catch(e){} }   /* erzwungener Abgleich: frische Listen (M1) */
  var c=getCfg(), proj=S.project;
  if(typeof gdOff==="function"&&gdOff(proj,"photos")) return;   /* Fotos auf diesem Gerät bewusst entfernt: nicht automatisch neu laden */
  if(tp.busy||!proj||!c||!c.listUrl||!online()||S.plist.indexOf(proj)<0||(typeof pnPending==="function"&&pnPending(proj))) return;
  if(!force&&typeof remStau==="function"&&remStau()) return;
  if(!force&&tp.proj===proj&&Date.now()-tp.last<tpGap()) return;
  var full=(!!force&&Date.now()-tp.full>45000)||tp.fullProj!==proj||Date.now()-tp.full>600000*(typeof remCalm==="function"?Math.min(remCalm(),6):1); if(full){ tp.full=Date.now(); tp.fullProj=proj }
  tp.busy=true; tp.proj=proj;
  var have={}, found=[], failed=0, idx=0, changed=false;
  ((full&&Date.now()-(tp.roomsT||0)>600000)?(tp.roomsT=Date.now(),tpRooms(proj)):Promise.resolve()).then(function(){
    var locs=allLocs().slice();
    /* Orte, die in Teams (noch) nicht existieren, nur alle 5 Minuten prüfen: spart etwa zwei Drittel der Abfragen */
    tp.none=tp.none||{}; var nowT=Date.now();
    if(full) locs=locs.filter(function(l){ return l===S.loc||!(tp.none[proj+"|"+l]>nowT-300000) });
    if(!full){ var all=locs; locs=[S.loc]; for(var q=0;q<1&&all.length;q++){ var l2=all[tp.rr++%all.length]; if(locs.indexOf(l2)<0) locs.push(l2) } }
    function worker(){
      if(idx>=locs.length) return Promise.resolve();
      var loc=locs[idx++];
      return remCall({action:"files",project:projForFlow(proj),location:safeName(loc)}).then(function(j){
        var fl=(j&&j.files)||[]; have[loc]=fl.length<250?fl.map(function(f){return f.name}):null;
        var g=tpGroup(fl);
        Object.keys(g).forEach(function(b){ if(g[b].jpg) found.push({loc:loc,base:b,e:g[b]}) });
      if(fl.length) delete tp.none[proj+"|"+loc]; else tp.none[proj+"|"+loc]=Date.now();
      },function(e){ if(e&&e.code===404){ have[loc]=null; tp.none[proj+"|"+loc]=Date.now() } else failed++ }).then(worker);
    }
    return Promise.all([worker(),worker(),worker()]);
  }).then(function(){
    if(S.project!==proj) return;
    tpPrune(proj,have);
    var todo=[], tomb=store.get("bf_tpdel",{}), ask=[];
    if(typeof fmTeamDup==="function") found=fmTeamDup(proj,found,full);   /* gleiches Foto an mehreren Orten in Teams: nur die neueste Fassung laden */
    found.forEach(function(it){
      if(tomb[proj+"|"+it.loc+"|"+it.base]){ ask.push(it); return }   /* auf diesem Gerät bewusst gelöscht: nur nach Rückfrage neu holen */
      var p=tpLocal(proj,it.loc,it.base);
      if(!p) todo.push({it:it,p:null});
      else if(tpNewer(p,it.e)) todo.push({it:it,p:p});
      else if(tpNoteNewer(p,it.e)) todo.push({it:it,p:p,noteOnly:true});
    });
    if(ask.length&&typeof fmRefetchAsk==="function"){ fmRefetchAsk(proj,ask).forEach(function(it){ todo.push({it:it,p:null}) }) }
    var i=0, n=todo.length, done=0;
    /* drei Fotos gleichzeitig laden (der Abfrage-Flow erlaubt höchstens 4 parallele Aufrufe) */
    function next(){
      if(i>=todo.length||S.project!==proj){ return Promise.resolve() }
      var t=todo[i++]; if(!done) tpSetMsg("Lade Fotos aus Teams: 0 von "+n+" …");
      var go;
      if(t.noteOnly) go=tpNoteOnly(t.p,t.it.e); else if(t.p&&pendingParts(t.p).length) go=tpAsk(t.p,t.it.e); else go=tpLoad(proj,t.it.loc,t.it.base,t.it.e,t.p);
      return go.then(function(){ changed=true },function(){}).then(function(){ done++; tpSetMsg("Lade Fotos aus Teams: "+done+" von "+n+" …"); if(n<=12||done%3===0) renderAll() }).then(next);
    }
    return Promise.all([next(),next(),next()]).then(function(){ tpSetMsg(""); if(changed) renderAll() });
  }).then(function(){ tp.busy=false; tp.last=Date.now() },function(){ tp.busy=false; tpSetMsg("") });
}
setInterval(function(){ if(document.visibilityState!=="hidden") tpSync(false) },5000);
window.addEventListener("online",function(){ setTimeout(function(){tpSync(true)},1500) });
document.addEventListener("visibilitychange",function(){ if(document.visibilityState==="visible") setTimeout(function(){tpSync(true)},800) });
setTimeout(function(){tpSync(true)},3000);
