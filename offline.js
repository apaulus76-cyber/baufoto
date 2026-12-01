"use strict";
/* BauLog: „Immer auf dem Gerät“ je Projekt. Gepinnte Projekte laden alle Dateien aus dem Teams-Projektordner (über den Abfrage-Flow) auf das Gerät und halten sie aktuell, damit sie auch ohne Netz da sind.
   Beim Abwählen lassen sich die geladenen Kopien löschen, um Platz zu schaffen. In Teams wird nie etwas geändert oder gelöscht. */
var OF={busy:false,msg:"",ask:false,st:{},cnt:0};
var OF_MAXFILES=600, OF_MAXDEPTH=3;
function ofPins(){ var p=store.get("bf_pinned",{}); return p&&typeof p==="object"?p:{} }
function ofPinned(pr){ return !!ofPins()[pr] }
function ofSetPin(pr,v){ var p=ofPins(); if(v){ p[pr]=p[pr]||{t:0,n:0,b:0} } else delete p[pr]; store.set("bf_pinned",p) }
function ofStat(pr){
  return dbAllS("docs").then(function(all){ var n=0,b=0; all.forEach(function(r){ var id=String(r.id); if(id.indexOf("t|"+pr+"|")===0&&r.blob){ n++; b+=r.size||r.blob.size||0 } }); OF.st[pr]={n:n,b:b}; return OF.st[pr] }).catch(function(){ return {n:0,b:0} });
}
function ofWalk(pr,area,depth,acc,stat){
  return remCall({action:"files",project:projForFlow(pr),location:"",area:area}).then(function(j){
    var list=tfClean(j&&j.files); store.set(tfListKey(pr,area),list);
    var p=Promise.resolve();
    list.forEach(function(f){ if(f.folder){ if(depth<OF_MAXDEPTH) p=p.then(function(){ return ofWalk(pr,area+"/"+f.name,depth+1,acc,stat) }) } else acc.push({area:area,f:f}) });
    return p;
  },function(e){ if(e&&e.code===404) return; throw e });
}
function ofFetch(pr,it){
  return remCall({action:"file",project:projForFlow(pr),location:"",area:it.area,filename:it.f.name}).then(function(j){
    if(!j||typeof j.data!=="string") throw new Error("Unerwartete Antwort des Flows.");
    var b=tfB64Blob(j.data,tfMime(it.f.name)); if(b.size>TF_MAX*2) throw new Error("zu groß");
    var rec={id:tfKey(pr,it.area,it.f.name),blob:b,name:it.f.name,size:b.size,type:tfMime(it.f.name),time:Date.now(),mod:it.f.mod||""};
    return dbWriteS("docs",function(st){ st.put(rec) });
  });
}
function ofSay(m){ OF.msg=m; var e=$("ofMsg"); if(e) e.textContent=m }
function ofRun(pr,manual){
  if(OF.busy) return Promise.resolve();
  var c=null; try{ c=getCfg() }catch(e){}
  if(!c||!c.listUrl){ if(manual) ofSay("Der Abfrage-Flow ist nicht eingerichtet (Einstellungen)."); return Promise.resolve() }
  if(!online()){ if(manual) ofSay("Offline. Der Abgleich läuft, sobald du online bist."); return Promise.resolve() }
  OF.busy=true; ofSay("Suche Dateien im Teams-Ordner …"); ofPaint();
  var acc=[],have={},skipped=0,fail=0,got=0;
  return dbAllS("docs").then(function(all){ all.forEach(function(r){ var id=String(r.id); if(id.indexOf("t|"+pr+"|")===0&&r.blob) have[id]=r }) }).catch(function(){})
  .then(function(){ var p=Promise.resolve(); TF_AREAS.forEach(function(a){ p=p.then(function(){ return ofWalk(pr,a,0,acc) }) }); return p })
  .then(function(){
    var todo=acc.filter(function(it){ var r=have[tfKey(pr,it.area,it.f.name)]; if(!r) return true; if(it.f.size&&r.size!==it.f.size) return true; if(it.f.mod&&r.mod&&r.mod!==it.f.mod) return true; return false });
    if(todo.length>OF_MAXFILES){ skipped=todo.length-OF_MAXFILES; todo=todo.slice(0,OF_MAXFILES) }
    var i=0; return new Promise(function(res){ (function next(){ if(i>=todo.length||!online()){ res(); return } ofSay("Lade "+(i+1)+" von "+todo.length+": "+todo[i].f.name+" …");
      ofFetch(pr,todo[i]).then(function(){ got++ },function(){ fail++ }).then(function(){ i++; next() }) })() });
  })
  .then(function(){ return ofStat(pr) }).then(function(st){
    var p=ofPins(); if(p[pr]){ p[pr]={t:Date.now(),n:st.n,b:st.b}; store.set("bf_pinned",p) }
    ofSay((got?got+" Datei(en) neu oder aktualisiert. ":"Alles aktuell. ")+(fail?fail+" nicht ladbar. ":"")+(skipped?skipped+" weitere beim nächsten Abgleich. ":"")+"Auf dem Gerät: "+st.n+" Dateien, "+tfSize(st.b)+".");
  },function(e){ ofSay("Abgleich nicht möglich: "+(e&&e.message||e)) })
  .then(function(){ OF.busy=false; ofPaint() });
}
function ofPaint(){ if($("projSet")&&!$("projSet").hidden&&pj&&pj.tab==="tf") pjRender() }
function ofPanel(pr){
  var on=ofPinned(pr),pin=ofPins()[pr]||{},st=OF.st[pr],h='<div class="rmc" style="margin:0 0 10px;border:1px solid var(--line);border-radius:10px;padding:10px">';
  h+='<label class="chk" style="display:flex;gap:10px;align-items:center;margin:0"><input type="checkbox" data-of="pin"'+(on?' checked':'')+(OF.busy?' disabled':'')+'><b>Immer auf dem Gerät halten (auch ohne Netz verfügbar)</b></label>';
  if(on){
    if(!st) setTimeout(function(){ ofStat(pr).then(function(){ ofPaint() }) },0);
    h+='<div class="help" style="margin:6px 0 0">Alle Dateien aus dem Teams-Ordner dieses Projekts werden geladen und bei Änderungen erneuert, sobald du online bist (beim Start, beim Projektwechsel und alle 20 Minuten). '+(pin.t?'Letzter Abgleich: '+shFmt(pin.t)+'. ':'Noch nicht abgeglichen. ')+(st?'Auf dem Gerät: '+st.n+' Dateien, '+tfSize(st.b)+'.':'')+'</div>';
    h+='<div class="row" style="gap:8px;margin-top:6px"><button type="button" class="small" data-of="sync"'+(OF.busy?' disabled':'')+'>Jetzt abgleichen</button></div>';
  }else h+='<div class="help" style="margin:6px 0 0">Aus: Dateien werden nur geladen, wenn du sie unten selbst auswählst. Ist das Projekt abgeschlossen, kannst du hier den Haken entfernen und Platz schaffen.</div>';
  if(OF.ask&&on) h+='<div class="result warn" style="margin-top:8px"><b>Projekt nicht mehr dauerhaft halten?</b><br>Die geladenen Teams-Dateien ('+(st?st.n+' Dateien, '+tfSize(st.b):'')+') können jetzt vom Gerät gelöscht werden, das schafft Platz. In Teams bleibt alles unverändert, später lässt es sich neu laden. Fotos, Notizen und übernommene Dokumente bleiben auf dem Gerät.<div class="row" style="gap:8px;margin-top:6px"><button type="button" class="small" data-of="unDel" style="color:#b00020">Dateien löschen und beenden</button><button type="button" class="small" data-of="unKeep">Nur Abgleich beenden</button><button type="button" class="small" data-of="unNo">Abbrechen</button></div></div>';
  h+='<div id="ofMsg" class="help" role="status" aria-live="polite" style="margin:6px 0 0;min-height:18px">'+esc(OF.msg)+'</div></div>';
  return h;
}
RM_EXT.tf=(function(old){ return function(pr,p){ return ofPanel(pr)+old(pr,p) } })(RM_EXT.tf);
function ofDelCopies(pr){
  return dbAllS("docs").then(function(all){ var keys=[]; all.forEach(function(r){ if(String(r.id).indexOf("t|"+pr+"|")===0) keys.push(r.id) });
    return dbWriteS("docs",function(st){ keys.forEach(function(k){ st.delete(k) }) }).then(function(){ return keys.length }) });
}
(function(){
  var body=$("pjBody"); if(!body) return;
  body.addEventListener("click",function(e){
    var b=e.target.closest("[data-of]"); if(!b||b.type==="checkbox") return; var a=b.getAttribute("data-of"),pr=S.project; if(!pr) return;
    if(a==="sync"){ ofRun(pr,true) }
    else if(a==="unNo"){ OF.ask=false; pjRender() }
    else if(a==="unKeep"){ ofSetPin(pr,false); OF.ask=false; OF.msg="Dauerhafte Haltung beendet. Die geladenen Dateien bleiben vorerst auf dem Gerät."; pjRender() }
    else if(a==="unDel"){ OF.ask=false; ofSetPin(pr,false); ofDelCopies(pr).then(function(n){ OF.st[pr]=null; OF.msg=n+" Datei(en) vom Gerät entfernt. In Teams ist nichts verändert."; try{ tf.have={}; tf.init=false }catch(x){} pjRender() }) }
  });
  body.addEventListener("change",function(e){
    var el=e.target; if(!el.getAttribute||el.getAttribute("data-of")!=="pin") return; var pr=S.project; if(!pr) return;
    if(el.checked){ ofSetPin(pr,true); OF.ask=false; OF.msg=""; try{ if(navigator.storage&&navigator.storage.persist) navigator.storage.persist() }catch(x){} pjRender(); ofRun(pr,true) }
    else { OF.ask=true; pjRender() }
  });
})();
/* automatischer Abgleich */
function ofAuto(){ if(document.hidden||!online()||OF.busy) return; var p=ofPins(),names=Object.keys(p); if(!names.length) return; var i=0; (function next(){ if(i>=names.length) return; var pr=names[i++]; ofRun(pr,false).then(next) })() }
window.addEventListener("online",function(){ setTimeout(ofAuto,2500) });
document.addEventListener("visibilitychange",function(){ if(!document.hidden) setTimeout(ofAuto,3000) });
setInterval(ofAuto,20*60*1000);
setTimeout(ofAuto,8000);
