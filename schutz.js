"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Datenschutz gegen Verlust: lokale Zeitpunkt-Sicherungen, Verlusterkennung, Anhänge nach Teams sichern und zurückholen,
   Wiederherstellung aus Sicherungsdatei. Flow-Schlüssel und Flow-Adressen werden nie gesichert. */
var SH_EXCL=/^bf_(key|url|lurl|nurl|kiurl|calurl|calrdurl|olcache|pnew|keyh|keydate|snap_t|snap_h|alive|lastbak|shup|shtm|shwarn|ztpw|itpwk|stpwk|ztold|ztrw|ztreset|ztsync|ztask|ztrun|wxon|nbook)/;
var sh={busy:false,msg:""};

function shKeys(){ var a=[]; try{ for(var i=0;i<localStorage.length;i++){ var k=localStorage.key(i); if(k&&k.indexOf("bf_")===0&&!SH_EXCL.test(k)) a.push(k) } }catch(e){} return a }
function shCollect(skipPhotos){
  var o={}; shKeys().forEach(function(k){ if(skipPhotos&&k.indexOf("bf_ebph")===0) return; try{ o[k]=localStorage.getItem(k) }catch(e){} });
  return o;
}
function shHash(s){ var h=5381; for(var i=0;i<s.length;i++){ h=((h<<5)+h+s.charCodeAt(i))|0 } return String(h>>>0) }
function shDay(t){ var d=new Date(t); return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate()) }
function shFmt(t){ return new Date(t).toLocaleString("de-DE",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"}) }
function shSize(n){ return n>=1048576?(n/1048576).toFixed(1).replace(".",",")+" MB":Math.max(1,Math.round(n/1024))+" KB" }

/* ---------- Lokale Zeitpunkt-Sicherungen (IndexedDB "snap") ---------- */
function shSnapPut(kind){
  var data=JSON.stringify(shCollect(false)), t=Date.now(), rec={id:"s|"+t,t:t,kind:kind||"auto",h:shHash(data),n:shKeys().length,size:data.length,data:data};
  return dbWriteS("snap",function(st){st.put(rec)}).then(function(){ store.set("bf_snap_t",t); store.set("bf_snap_h",rec.h); return shSnapPrune().then(function(){return rec}) });
}
function shSnapList(){ return dbAllS("snap").then(function(a){ return a.filter(function(x){return x&&String(x.id).indexOf("s|")===0}).sort(function(a,b){return b.t-a.t}) }).catch(function(){return []}) }
/* Regel: die 6 neuesten bleiben, dazu je Tag die jeweils neueste der letzten 14 Tage */
function shPick(list,now){
  var keep={}, days={};
  list.slice(0,6).forEach(function(x){keep[x.id]=1});
  list.forEach(function(x){ var d=shDay(x.t); if(now-x.t<=14*864e5&&!days[d]){ days[d]=1; keep[x.id]=1 } if(x.kind==="vor Wiederherstellung"&&now-x.t<=3*864e5) keep[x.id]=1 });
  return list.filter(function(x){return !keep[x.id]}).map(function(x){return x.id});
}
function shSnapPrune(){
  return shSnapList().then(function(l){ var del=shPick(l,Date.now()); if(!del.length) return; return dbWriteS("snap",function(st){ del.forEach(function(id){st.delete(id)}) }) }).catch(function(){});
}
/* minGapH: Mindestabstand; nur wenn sich Daten geändert haben */
function shSnapAuto(minGapH){
  var last=store.get("bf_snap_t",0); if(last&&Date.now()-last<minGapH*36e5) return Promise.resolve(false);
  var h=shHash(JSON.stringify(shCollect(false))); if(last&&h===store.get("bf_snap_h","")){ store.set("bf_snap_t",Date.now()); return Promise.resolve(false) }
  return shSnapPut("auto").then(function(){return true},function(){return false});
}
function shRestoreData(data){
  return shSnapPut("vor Wiederherstellung").then(function(){
    shKeys().forEach(function(k){ if(!(k in data)) try{ localStorage.removeItem(k) }catch(e){} });
    Object.keys(data).forEach(function(k){ if(k.indexOf("bf_")===0&&!SH_EXCL.test(k)&&typeof data[k]==="string") try{ localStorage.setItem(k,data[k]) }catch(e){} });
    toast("Wiederhergestellt. Die App lädt neu …"); setTimeout(function(){location.reload()},900);
  });
}

/* ---------- Speicher voll: laut melden statt still zu scheitern ---------- */
window.shQuota=function(k,e){
  var now=Date.now(); if(sh.qt&&now-sh.qt<8000) return; sh.qt=now; sh.quotaFail=now;
  toast("ACHTUNG: Der Gerätespeicher der App ist voll. Letzte Änderung wurde NICHT gespeichert. Mach jetzt eine Sicherung (Übersicht → Sicherung) und räume auf.");
};

/* ---------- Status ---------- */
function shStandalone(){ try{ return !!(navigator.standalone||(window.matchMedia&&window.matchMedia("(display-mode: standalone)").matches)) }catch(e){return false} }
function shStatus(){
  var o={standalone:shStandalone(),persisted:null,usage:null,quota:null};
  var p1=(navigator.storage&&navigator.storage.persisted)?navigator.storage.persisted().then(function(v){o.persisted=!!v},function(){}):Promise.resolve();
  var p2=(navigator.storage&&navigator.storage.estimate)?navigator.storage.estimate().then(function(e){o.usage=e.usage;o.quota=e.quota},function(){}):Promise.resolve();
  var p3=shSnapList().then(function(l){o.snaps=l});
  return Promise.all([p1,p2,p3]).then(function(){return o});
}
function shLsBytes(){ var n=0; try{ for(var i=0;i<localStorage.length;i++){ var k=localStorage.key(i); n+=(k.length+(localStorage.getItem(k)||"").length)*2 } }catch(e){} return n }
function shStatHtml(o){
  var rows=[], un=0, old=0; try{ var u=unsynced(); un=u.n; old=u.oldest }catch(e){}
  function row(ok,t,sub){ return '<div style="display:flex;gap:8px;margin:5px 0"><b style="min-width:18px;color:'+(ok===true?'#1E7A3C':ok===false?'#B3261E':'#8A6D00')+'">'+(ok===true?'✓':ok===false?'✗':'!')+'</b><div>'+t+(sub?'<div class="help" style="margin:2px 0 0">'+sub+'</div>':'')+'</div></div>' }
  rows.push(row(o.standalone?true:false,'Als App auf dem Home-Bildschirm: '+(o.standalone?'ja':'nein'),o.standalone?'':'Ohne Home-Bildschirm-App darf Safari die Daten nach etwa 7 Tagen ohne Nutzung löschen. In Safari: Teilen → „Zum Home-Bildschirm“.'));
  rows.push(row(o.persisted===true?true:o.persisted===false?(o.standalone?null:false):null,'Dauerhafter Speicher: '+(o.persisted===true?'zugesagt':o.persisted===false?'nicht zugesagt':'unbekannt'),o.persisted===true?'':'iOS entscheidet selbst. Die Sicherungen unten sind deshalb wichtig.'));
  if(o.quota){ var pr=o.usage/o.quota; rows.push(row(pr<0.7?true:pr<0.9?null:false,'Belegt: '+shSize(o.usage)+' von '+shSize(o.quota)+' ('+Math.round(pr*100)+' %)',pr>=0.7?'Der Speicher wird knapp. Fotos hochladen und alte Gerätedaten aufräumen.':'')) }
  var ls=shLsBytes(); rows.push(row(ls<3.5e6?true:ls<4.6e6?null:false,'Kleiner Datenspeicher (Aufgaben, Termine, Projektdaten): '+shSize(ls)+' von etwa 5 MB',ls>=3.5e6?'Dieser Speicher ist begrenzt. Nicht mehr benötigte Projekte entfernen und die Erstbegehungs-Fotos sparsam einsetzen.':''));
  rows.push(row(un?null:true,'Noch nicht nach Teams hochgeladen: '+un,un?'Diese Daten gibt es nur auf diesem Gerät, bis sie hochgeladen sind.'+(old?' Älteste: '+shFmt(old)+'.':''):''));
  var last=store.get("bf_snap_t",0); rows.push(row(last&&Date.now()-last<3*864e5?true:null,'Letzte automatische Gerätesicherung: '+(last?shFmt(last):'noch keine'),''));
  return rows.join("");
}

/* ---------- Anhänge nach Teams sichern und zurückholen ---------- */
var SH_PART=2200000; // Zeichen pro Datei (JSON, danach Base64 im Flow: bleibt unter 9 MB)
function shSlug(key){ var p=key.split("|"); return p[0]+"__"+p.slice(2).join("__") }
function shAttKeys(pr){
  return dbAllS("docs").then(function(all){ return all.filter(function(r){ var p=String(r.id).split("|"); return (p[0]==="d"||p[0]==="r"||p[0]==="x")&&p[1]===pr&&r.pages&&r.pages.length }) });
}
function shMakeParts(rec){
  var parts=[], cur=[], len=0;
  rec.pages.forEach(function(pg){ var l=(pg.u||"").length+60; if(cur.length&&len+l>SH_PART){ parts.push(cur); cur=[]; len=0 } cur.push(pg); len+=l });
  if(cur.length) parts.push(cur);
  return parts;
}
function shUpAtt(pr,silent){
  var cfg=getCfg(); if(!cfg) return Promise.reject(new Error("Der Flow ist nicht eingerichtet."));
  if(!online()) return Promise.reject(new Error("Offline."));
  var up=store.get("bf_shup",{}); up[pr]=up[pr]||{}; var done=0, fails=0, total=0;
  return shAttKeys(pr).then(function(recs){
    var todo=recs.filter(function(r){return up[pr][r.id]!==r.time}); total=todo.length;
    return todo.reduce(function(ch,rec){ return ch.then(function(){
      var parts=shMakeParts(rec), t36=(rec.time||0).toString(36), slug=shSlug(rec.id), i=0;
      return (function next(){
        if(i>=parts.length){ up[pr][rec.id]=rec.time; store.set("bf_shup",up); done++; return }
        var name="Anhang_"+slug+"_"+t36+"_s"+(i+1)+"of"+parts.length+".json";
        var body=JSON.stringify({app:"BauLog "+VERSION,kind:"anhang",key:rec.id.split("|")[0]+"|<projekt>|"+rec.id.split("|").slice(2).join("|"),time:rec.time,part:i+1,of:parts.length,pages:parts[i]});
        return toB64(new Blob([body],{type:"application/json"})).then(function(b64){ return sendFile(cfg,{project:projForFlow(pr),location:"",filename:name,data:b64,area:TK_AREA}) }).then(function(r){
          if(r==="ok"||r==="dup"){ i++; return next() }
          fails++; throw new Error(r==="auth"?"Schlüssel abgelehnt.":r==="bad"?"Der Flow hat die Datei abgelehnt (Größe oder Format).":r==="nofolder"?"Der Projektordner wurde nicht gefunden.":"Keine Verbindung.");
        });
      })();
    }) },Promise.resolve());
  }).then(function(){ store.set("bf_shtm|"+pr,Date.now()); return {done:done,total:total} });
}
function shAttList(pr){
  return remCall({action:"files",project:projForFlow(pr),location:"",area:TK_AREA}).then(function(j){ return (j&&j.files)||[] },function(e){ if(e.code===404) return []; throw e }).then(function(files){
    var map={};
    files.forEach(function(f){ var m=/^Anhang_(.+)_([0-9a-z]+)_s(\d+)of(\d+)\.json$/i.exec(f.name||""); if(!m) return; var id=m[1]+"|"+m[2], g=map[id]||(map[id]={slug:m[1],t36:m[2],t:parseInt(m[2],36),of:+m[4],parts:{}}); g.parts[+m[3]]=f.name });
    var best={};
    Object.keys(map).forEach(function(id){ var g=map[id]; var ok=true; for(var i=1;i<=g.of;i++) if(!g.parts[i]) ok=false; if(!ok) return; if(!best[g.slug]||best[g.slug].t<g.t) best[g.slug]=g });
    return Object.keys(best).map(function(k){return best[k]});
  });
}
function shKeyOf(slug,pr){ var p=slug.split("__"); return p[0]+"|"+pr+"|"+p.slice(1).join("|") }
function shDownAtt(pr){
  return shAttList(pr).then(function(list){
    var got=0, skip=0;
    return list.reduce(function(ch,g){ return ch.then(function(){
      var key=shKeyOf(g.slug,pr);
      if(typeof dkOnlineOnly==="function"&&dkOnlineOnly(key)){ skip++; return }   /* auf diesem Gerät als „nur online“ markiert */
      return rmDocGet(key).then(function(have){
        if(have&&have.pages&&have.pages.length&&(have.time||0)>=g.t){ skip++; return }
        var pages=[], i=1;
        return (function next(){
          if(i>g.of) return rmDocPut(key,pages).then(function(){ var up=store.get("bf_shup",{}); up[pr]=up[pr]||{}; up[pr][key]=g.t; store.set("bf_shup",up); got++ });
          return plGetJson(pr,g.parts[i],TK_AREA).then(function(j){ (j.pages||[]).forEach(function(pg){ if(pg&&typeof pg.u==="string"&&pg.u.indexOf("data:image/")===0) pages.push({u:pg.u,w:+pg.w||0,h:+pg.h||0}) }); i++; return next() });
        })();
      });
    }) },Promise.resolve()).then(function(){ return {got:got,skip:skip,total:list.length} });
  });
}

/* ---------- ZIP lesen (eigene Sicherungen: ohne Kompression; fremde mit „deflate“ nur wenn der Browser es kann) ---------- */
function shReadZip(buf){
  var dv=new DataView(buf), u8=new Uint8Array(buf), i=u8.length-22, out=[], tasks=[];
  while(i>=0&&dv.getUint32(i,true)!==0x06054b50) i--;
  if(i<0) throw new Error("Keine gültige ZIP-Datei.");
  var n=dv.getUint16(i+10,true), off=dv.getUint32(i+16,true);
  for(var k=0;k<n;k++){
    if(dv.getUint32(off,true)!==0x02014b50) throw new Error("ZIP beschädigt.");
    var meth=dv.getUint16(off+10,true), csz=dv.getUint32(off+20,true), nl=dv.getUint16(off+28,true), el=dv.getUint16(off+30,true), cl=dv.getUint16(off+32,true), lo=dv.getUint32(off+42,true);
    var name=new TextDecoder("utf-8").decode(u8.subarray(off+46,off+46+nl)); off+=46+nl+el+cl;
    var ln=dv.getUint16(lo+26,true), le=dv.getUint16(lo+28,true), ds=lo+30+ln+le, raw=u8.subarray(ds,ds+csz);
    if(meth===0) out.push({name:name,data:raw});
    else if(meth===8&&window.DecompressionStream){ (function(nm,r){ tasks.push(new Response(new Blob([r]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer().then(function(b){ out.push({name:nm,data:new Uint8Array(b)}) })) })(name,raw) }
    else throw new Error("Diese ZIP-Datei ist komprimiert und wird hier nicht unterstützt. Nimm die Original-Sicherung aus BauLog.");
  }
  return Promise.all(tasks).then(function(){return out});
}
/* Bilder (Blobs) passen nicht in JSON: beim Sichern als Base64 verpacken, beim Zurückspielen wieder auspacken */
function shPack(o){
  if(o instanceof Blob) return toB64(o).then(function(d){ return {__blob:d,type:o.type} });
  if(Array.isArray(o)) return Promise.all(o.map(shPack));
  if(o&&Object.getPrototypeOf(o)===Object.prototype){ var r={}; return Promise.all(Object.keys(o).map(function(k){ return Promise.resolve(shPack(o[k])).then(function(v){ r[k]=v }) })).then(function(){ return r }) }
  return Promise.resolve(o);
}
function shUnpack(o){
  if(Array.isArray(o)) return o.map(shUnpack);
  if(!o||typeof o!=="object") return o;
  if(typeof o.__blob==="string"){ var b=atob(o.__blob), a=new Uint8Array(b.length); for(var i=0;i<b.length;i++) a[i]=b.charCodeAt(i); return new Blob([a],{type:o.type||""}) }
  var r={}; Object.keys(o).forEach(function(k){ r[k]=shUnpack(o[k]) }); return r;
}
/* Zurückspielen in den Gerätespeicher. Was nur auf dem Gerät liegt, bleibt. Ältere Sicherungen enthielten keine Bilder:
   dort werden nur die Pins in vorhandene Pläne ergänzt. */
function shPutRecs(recs){
  var lost=0;
  function all(st){ return dbAllS(st).catch(function(){ return [] }).then(function(l){ var m={}; l.forEach(function(x){ m[x.id]=x }); return m }) }
  function put(st,list){ return list.length?dbWriteS(st,function(o){ list.forEach(function(x){ o.put(x) }) }):Promise.resolve() }
  var ok=function(x){ return x&&typeof x==="object"&&typeof x.id==="string"&&x.id };
  return put("notes",(recs.notes||[]).filter(ok).map(shUnpack)).then(function(){ return all("floors") }).then(function(have){
    return put("floors",(recs.floors||[]).filter(ok).map(shUnpack).map(function(f){
      if(f.bg&&!(f.bg.blob instanceof Blob)){ var h=have[f.id]; f.bg=h&&h.bg?h.bg:null } return f }));
  }).then(function(){ return all("plans") }).then(function(have){
    var out=[];
    (recs.plans||[]).filter(ok).map(shUnpack).forEach(function(p){
      if(p.blob instanceof Blob){ out.push(p); return }
      var h=have[p.id]; if(!h){ lost++; return }
      var ids={}; (h.pins||[]).forEach(function(x){ ids[x.id]=1 }); var add=(p.pins||[]).filter(function(x){ return !ids[x.id] });
      if(add.length){ h.pins=(h.pins||[]).concat(add); out.push(h) } });
    return put("plans",out);
  }).then(function(){ return lost });
}
function shRestoreFile(file){
  var dec=new TextDecoder("utf-8"), isZip=/\.zip$/i.test(file.name||"");
  return file.arrayBuffer().then(function(buf){
    if(!isZip){ var j=JSON.parse(dec.decode(new Uint8Array(buf))); return {data:j,att:[]} }
    return Promise.resolve(shReadZip(buf)).then(function(files){
      var main=files.filter(function(f){return f.name==="einstellungen_und_projektdaten.json"})[0];
      if(!main) throw new Error("Das ist keine BauLog-Sicherung (einstellungen_und_projektdaten.json fehlt).");
      var att=files.filter(function(f){return /^anhaenge\/.+\.json$/.test(f.name)}).map(function(f){ try{return JSON.parse(dec.decode(f.data))}catch(e){return null} }).filter(Boolean);
      var recs={};
      [["notizen.json","notes"],["grundrisse.json","floors"],["plaene_pins.json","plans"]].forEach(function(x){ var f=files.filter(function(y){ return y.name===x[0] })[0]; if(f) try{ recs[x[1]]=JSON.parse(dec.decode(f.data)) }catch(e){} });
      return {data:JSON.parse(dec.decode(main.data)),att:att,recs:recs};
    });
  }).then(function(r){
    var d=r.data, bad=Object.keys(d).filter(function(k){return k.indexOf("bf_")!==0||typeof d[k]!=="string"}); if(bad.length||!Object.keys(d).length) throw new Error("Die Datei enthält keine gültigen BauLog-Daten.");
    return {data:d,att:r.att,recs:r.recs||{}};
  });
}

/* ---------- Oberfläche (Reiter Sicherung in der Übersicht) ---------- */
function shBox(){
  var pr=S.project;
  var h='<h3 style="margin:18px 0 6px">Schutz vor Datenverlust</h3>'+
   '<div class="help" style="margin:0 0 8px">iOS kann den Browser-Speicher löschen, wenn das iPad voll ist oder die App lange nicht benutzt wurde. Dann sind auch alle Daten dieser App weg, die nur auf dem Gerät liegen. Darum gilt:</div>'+
   '<div class="help" style="margin:0 0 10px"><b>Automatisch:</b> beim Start und beim Wechsel in den Hintergrund legt die App eine Gerätesicherung an (höchstens alle 3 Stunden, nur bei Änderungen; behalten werden die 6 neuesten und je Tag die letzte der letzten 14 Tage). Wenn Flow und Internet da sind, werden die Anhänge (Dokumente, Raumbilder, Planausschnitte) einmal täglich als Dateien in den Teams-Ordner „'+esc(TK_AREA)+'“ deines Projekts gesichert. Aufgaben, Termine, Projektdaten, Grundrisse, Pläne und Fotos gleicht die App ohnehin mit Teams ab.</div>'+
   '<div id="shStat" class="help">Prüfe …</div>'+
   '<div class="acts" style="margin-top:8px"><button type="button" data-sh="snap">Jetzt Gerätesicherung anlegen</button>'+(pr?'<button type="button" data-sh="up">Anhänge von „'+esc(pr)+'“ jetzt nach Teams sichern</button><button type="button" data-sh="down">Anhänge aus Teams zurückholen</button>':'')+'</div>'+
   '<div id="shMsg" class="help" role="status" aria-live="polite" style="min-height:20px"></div>'+
   '<h3 style="margin:14px 0 6px">Gerätesicherungen (Zeitpunkte)</h3><div id="shSnaps" class="help">Lade …</div>'+
   '<h3 style="margin:14px 0 6px">Aus Sicherungsdatei wiederherstellen</h3><div class="help" style="margin:0 0 6px">Wähle eine BauLog-Sicherung (ZIP aus „Vollsicherung“). Vorher legt die App eine Sicherung des jetzigen Stands an. Flow-Schlüssel und Flow-Adressen sind nie enthalten und bleiben, wie sie sind.</div>'+
   '<label class="btnlike" style="cursor:pointer">Sicherungsdatei wählen<input type="file" id="shFile" accept=".zip,.json,application/zip,application/json" style="display:none"></label>'+
   '<div id="shRes" class="help" style="min-height:20px"></div>';
  setTimeout(shFill,0);
  return h;
}
function shMsg(t){ var e=$("shMsg"); if(e) e.textContent=t||"" }
function shFill(){
  shStatus().then(function(o){
    var e=$("shStat"); if(e) e.innerHTML=shStatHtml(o);
    var s=$("shSnaps"); if(!s) return;
    var l=o.snaps||[];
    s.innerHTML=l.length?l.map(function(x){ return '<div class="row" style="align-items:center;gap:8px;margin:4px 0"><span style="flex:1">'+esc(shFmt(x.t))+' · '+x.n+' Einträge · '+shSize(x.size)+(x.kind&&x.kind!=="auto"?' · '+esc(x.kind):'')+'</span><button type="button" class="small" data-sh="restore" data-t="'+x.t+'">Wiederherstellen</button></div>' }).join(""):'Noch keine. Sie entstehen automatisch oder mit dem Knopf oben.';
  });
}
document.addEventListener("click",function(e){
  var b=e.target.closest&&e.target.closest("[data-sh]"); if(!b) return; var a=b.getAttribute("data-sh"), pr=S.project;
  if(a==="snap"){ shSnapPut("manuell").then(function(){ toast("Gerätesicherung angelegt."); shFill() },function(){ toast("Sicherung nicht möglich (Speicher voll?).") }); return }
  if(a==="up"){ if(sh.busy) return; sh.busy=true; shMsg("Sichere Anhänge …"); shUpAtt(pr).then(function(r){ shMsg(r.total?r.done+" von "+r.total+" Anhängen gesichert.":"Alles ist schon gesichert (nichts Neues)."); },function(err){ shMsg("Nicht vollständig: "+err.message) }).then(function(){sh.busy=false}); return }
  if(a==="down"){ if(sh.busy) return; sh.busy=true; shMsg("Hole Anhänge …"); shDownAtt(pr).then(function(r){ shMsg(r.total?r.got+" Anhänge geholt, "+r.skip+" waren schon da.":"In Teams liegen für dieses Projekt keine Anhänge."); },function(err){ shMsg("Fehler: "+err.message) }).then(function(){sh.busy=false}); return }
  if(a==="restore"){
    if(b.getAttribute("data-sure")!=="1"){ b.setAttribute("data-sure","1"); b.textContent="Wirklich? Nochmal tippen"; setTimeout(function(){ b.removeAttribute("data-sure"); b.textContent="Wiederherstellen" },4000); return }
    var t=+b.getAttribute("data-t"); shSnapList().then(function(l){ var s=l.filter(function(x){return x.t===t})[0]; if(!s) return; shRestoreData(JSON.parse(s.data)) }); return;
  }
});
document.addEventListener("change",function(e){
  var el=e.target; if(!el||el.id!=="shFile"||!el.files||!el.files[0]) return;
  var f=el.files[0], res=$("shRes"); res.textContent="Lese Datei …";
  shRestoreFile(f).then(function(r){
    sh.pending=r;
    res.innerHTML='Gefunden: '+Object.keys(r.data).length+' Einträge'+(r.att.length?', '+r.att.length+' Anhang-Dateien':'')+[["notes"," Notizen"],["plans"," Pläne"],["floors"," Grundrisse"]].map(function(x){ var n=(r.recs[x[0]]||[]).length; return n?", "+n+x[1]:"" }).join("")+'. <button type="button" class="primary small" id="shGo">Jetzt wiederherstellen</button>';
    $("shGo").addEventListener("click",function(){
      var g=$("shGo"); if(g.getAttribute("data-sure")!=="1"){ g.setAttribute("data-sure","1"); g.textContent="Wirklich? Der jetzige Stand wird ersetzt. Nochmal tippen"; return }
      var recs=r.att; (recs.length?Promise.all(recs.map(function(a){ return a&&a.id&&a.pages?rmDocPut(a.id,a.pages):a&&a.id&&a.b64?dbWriteS("docs",function(st){ st.put(a) }):null })):Promise.resolve()).then(function(){ return shPutRecs(r.recs) }).then(function(lost){ if(lost) alert(lost+" Plan/Pläne aus dieser älteren Sicherung haben kein Bild und wurden nicht angelegt."); return shRestoreData(r.data) }).catch(function(){ res.textContent="Wiederherstellen fehlgeschlagen (Speicher voll?)." });
    });
  },function(err){ res.textContent="Nicht möglich: "+err.message });
  el.value="";
});

/* ---------- Automatik und Verlusterkennung ---------- */
function shAuto(why){
  shSnapAuto(why==="start"?12:3);
  var c=null; try{c=getCfg()}catch(e){}
  if(!c||!online()||!S.project||S.plist.indexOf(S.project)<0) return;
  var pr=S.project, last=store.get("bf_shtm|"+pr,0); if(last&&Date.now()-last<20*36e5) return;
  shAttKeys(pr).then(function(recs){ var up=(store.get("bf_shup",{})[pr])||{}; if(!recs.some(function(r){return up[r.id]!==r.time})) { store.set("bf_shtm|"+pr,Date.now()); return } return shUpAtt(pr,true) }).catch(function(){});
}
function shStartCheck(){
  var had=store.get("bf_alive",0);
  dbAllS("snap").then(function(all){
    var idbAlive=all.filter(function(x){return x.id==="alive"})[0];
    if(!had&&idbAlive&&!shKeys().length){
      // Kleiner Speicher wurde geleert, Datenbank nicht: letzte Gerätesicherung anbieten
      shSnapList().then(function(l){ if(l.length){ if(confirm("BauLog hat bemerkt, dass Projektdaten auf diesem Gerät fehlen. Letzte Gerätesicherung vom "+shFmt(l[0].t)+" wiederherstellen?")) shRestoreData(JSON.parse(l[0].data)) } });
    }else if(had&&!idbAlive&&!S.noDb){
      toast("Hinweis: Fotos, Pläne und Anhänge auf diesem Gerät fehlen (Speicher wurde teilweise geleert). Hole sie über „Teams-Fotos“ und die Anhang-Sicherung zurück.");
    }
    store.set("bf_alive",Date.now());
    return dbWriteS("snap",function(st){st.put({id:"alive",t:Date.now()})});
  }).catch(function(){});
  // Hinweis auf iOS-Löschregel (höchstens alle 3 Tage)
  setTimeout(function(){
    var w=store.get("bf_shwarn",0); if(Date.now()-w<3*864e5) return;
    shStatus().then(function(o){
      if(!o.standalone&&o.persisted!==true&&/iPad|iPhone|iPod/.test(navigator.userAgent)){ store.set("bf_shwarn",Date.now()); toast("Tipp: Öffne BauLog vom Home-Bildschirm (Teilen → Zum Home-Bildschirm). Sonst kann Safari die Daten nach ca. 7 Tagen ohne Nutzung löschen.") }
      else if(o.quota&&o.usage/o.quota>0.85){ store.set("bf_shwarn",Date.now()); toast("Der Gerätespeicher der App ist zu "+Math.round(o.usage/o.quota*100)+" % voll. Bitte aufräumen.") }
    });
  },6000);
}
document.addEventListener("visibilitychange",function(){ if(document.visibilityState==="hidden") shAuto("bg") });
setTimeout(function(){ shStartCheck(); shAuto("start") },2500);
