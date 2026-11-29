"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Dateien aus dem Teams-Kanal ansehen, geladene markieren, weitere zum Laden auswählen (über den Abfrage-Flow, Aktionen "files" und "file").
   Geladene Dateien liegen nur auf diesem Gerät (IndexedDB "docs", Schlüssel t|<Projekt>|<Ordner>|<Datei>). Die App löscht nie etwas in Teams. */
var TF_AREAS=["Plaene","Protokolle","Aufgaben","03 Notizen","01 Projektinfo und Kontakte","02 Planung und Grundrisse","03 Pläne zur Freigabe","05 Protokolle und Besprechungen","06 Aufträge und Lieferscheine","07 Montage und Einsatzbriefe","08 Demontage und Altgeräte","09 Abnahme und Mängel","10 Technik und Netzwerk"];
var TF_MAX=9000000;
var tf={area:"06 Aufträge und Lieferscheine",files:[],have:{},sel:{},msg:"",busy:false,filter:""};
RM_TABS.tf="Teams-Dateien";

function tfKey(pr,area,name){ return "t|"+pr+"|"+area+"|"+name }
function tfListKey(pr,area){ return "bf_tf|"+pr+"|"+area }
function tfMime(n){ n=String(n).toLowerCase(); return /\.pdf$/.test(n)?"application/pdf":/\.jpe?g$/.test(n)?"image/jpeg":/\.png$/.test(n)?"image/png":/\.heic$/.test(n)?"image/heic":/\.docx$/.test(n)?"application/vnd.openxmlformats-officedocument.wordprocessingml.document":/\.xlsx$/.test(n)?"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":/\.json$/.test(n)?"application/json":/\.txt$/.test(n)?"text/plain":"application/octet-stream" }
function tfSize(n){ n=+n||0; return n>=1048576?(n/1048576).toFixed(1).replace(".",",")+" MB":n?Math.max(1,Math.round(n/1024))+" KB":"" }
function tfKind(n){ return /liefer/i.test(n)?"Lieferschein":/auftrag|bestätig|bestaetig/i.test(n)?"Auftragsbestätigung":/plan|grundriss|zeichn/i.test(n)?"Plan":"Sonstiges" }
function tfIsFolder(f){ return !!(f&&(f.folder===true||f.isFolder===true||f.type==="folder"||f.type==="Folder")) }
function tfClean(list){
  return (Array.isArray(list)?list:[]).filter(function(f){return f&&typeof f.name==="string"&&f.name}).slice(0,400).map(function(f){ return {name:f.name.slice(0,200),size:+f.size||0,folder:tfIsFolder(f),mod:f.modified||f.mod||f.time||""} })
    .sort(function(a,b){ return (b.folder-a.folder)||a.name.localeCompare(b.name,"de",{numeric:true}) });
}
function tfLoadHave(pr){
  tf.have={};
  return dbAllS("docs").then(function(all){ all.forEach(function(r){ var p=String(r.id).split("|"); if(p[0]==="t"&&p[1]===pr&&p[2]===tf.area&&r.blob) tf.have[p.slice(3).join("|")]=r }) }).catch(function(){});
}
function tfRefresh(){
  var pr=S.project, area=tf.area; tf.files=tfClean(store.get(tfListKey(pr,area),[])); tf.msg=""; tf.sel={};
  tfLoadHave(pr).then(function(){ tfPaint() });
  var c=null; try{c=getCfg()}catch(e){}
  if(!c||!c.listUrl){ tf.msg="Der Abfrage-Flow ist nicht eingerichtet (Einstellungen). Gezeigt wird, was auf diesem Gerät gemerkt ist."; tfPaint(); return }
  if(!online()){ tf.msg="Offline. Gezeigt wird die zuletzt geladene Liste."; tfPaint(); return }
  tf.busy=true; tf.msg="Lade Liste aus Teams …"; tfPaint();
  remCall({action:"files",project:projForFlow(pr),location:"",area:area}).then(function(j){
    if(S.project!==pr||tf.area!==area) return; if(!j||!Array.isArray(j.files)) throw new Error("Unerwartete Antwort des Flows.");
    tf.files=tfClean(j.files); store.set(tfListKey(pr,area),tf.files); tf.msg=tf.files.length?"":"In diesem Ordner liegen keine Dateien.";
  },function(e){
    if(e.code===404){ tf.files=[]; tf.msg="Ordner „"+area+"“ nicht gefunden (oder leer)." } else tf.msg="Liste konnte nicht geladen werden: "+e.message+" Möglicherweise kennt der Flow diesen Ordner nicht.";
  }).then(function(){ tf.busy=false; tfPaint() });
}
function tfOptions(){
  var cur=tf.area, opts=TF_AREAS.slice(); if(opts.indexOf(cur)<0) opts.unshift(cur);
  return opts.map(function(a){return '<option'+(a===cur?' selected':'')+'>'+esc(a)+'</option>'}).join("");
}
function tfRows(){
  var q=tf.filter.toLowerCase();
  return tf.files.filter(function(f){return !q||f.name.toLowerCase().indexOf(q)>=0}).map(function(f){
    if(f.folder) return '<div class="rmc" style="display:flex;gap:8px;align-items:center"><span style="flex:1">📁 '+esc(f.name)+'</span><button type="button" class="small" data-tf="open" data-n="'+esc(f.name)+'">Öffnen</button></div>';
    var rec=tf.have[f.name];
    return '<div class="rmc" data-n="'+esc(f.name)+'" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">'+
      (rec?'<b style="color:#1E7A3C;min-width:20px" title="auf diesem Gerät geladen">✓</b>':'<label class="chk" style="margin:0;min-width:28px"><input type="checkbox" data-tf="sel"'+(tf.sel[f.name]?' checked':'')+' aria-label="zum Laden wählen"></label>')+
      '<span style="flex:1;min-width:160px;word-break:break-word">'+esc(f.name)+'<span class="help" style="display:block;margin:0">'+(rec?'geladen am '+shFmt(rec.time):'nicht geladen')+(f.size?' · '+tfSize(f.size):'')+'</span></span>'+
      (rec?'<button type="button" class="small" data-tf="view">Ansehen</button><button type="button" class="small" data-tf="use">Als Dokument übernehmen</button><button type="button" class="small" data-tf="share">Teilen</button><button type="button" class="small danger" data-tf="drop" title="Nur vom Gerät entfernen">Vom Gerät entfernen</button>':'<button type="button" class="small" data-tf="get">Laden</button>')+'</div>';
  }).join("");
}
function tfRender(pr){
  if(tf.pr!==pr){ tf.pr=pr; tf.init=false; tf.files=[]; tf.have={}; tf.sel={}; tf.msg="" }
  var n=Object.keys(tf.sel).filter(function(k){return tf.sel[k]}).length, nHave=Object.keys(tf.have).length;
  setTimeout(function(){ if(!tf.init){ tf.init=true; tfRefresh() } },0);
  return '<div class="help" style="margin:0 0 10px">Hier siehst du, was im Teams-Ordner deines Projekts liegt. Mit ✓ markierte Dateien sind schon auf diesem Gerät, die anderen wählst du zum Herunterladen aus. Die App ändert oder löscht in Teams nichts.</div>'+
    '<div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:8px"><select data-tf="area" aria-label="Ordner" style="flex:1;min-width:200px">'+tfOptions()+'</select><button type="button" data-tf="refresh">Liste aktualisieren</button></div>'+
    '<div class="row" style="gap:8px;margin-bottom:8px"><input type="text" data-tf="free" placeholder="Anderer Ordner (genauer Name, auch Unterordner mit /)" maxlength="150" style="flex:1"><button type="button" data-tf="goFree">Ordner öffnen</button></div>'+
    '<div class="row" style="gap:8px;margin-bottom:8px"><input type="search" data-tf="filter" placeholder="Dateien filtern" value="'+esc(tf.filter)+'" style="flex:1"><button type="button" data-tf="selAll">Alle ungeladenen wählen</button><button type="button" class="primary" data-tf="getSel"'+(n?'':' disabled')+'>'+(n?n+' wählen → laden':'Auswahl laden')+'</button></div>'+
    '<div id="tfMsg" class="help" role="status" aria-live="polite" style="min-height:20px">'+esc(tf.msg)+'</div><div id="tfList">'+(tf.files.length?tfRows():'')+'</div>'+
    '<div class="help" style="margin-top:8px">'+tf.files.length+' Einträge, davon '+nHave+' auf diesem Gerät.</div>';
}
RM_EXT.tf=tfRender;
function tfPaint(){
  if($("projSet").hidden||pj.tab!=="tf") return;
  var l=$("tfList"); if(!l) return; l.innerHTML=tf.files.length?tfRows():""; var m=$("tfMsg"); if(m) m.textContent=tf.msg;
  var n=Object.keys(tf.sel).filter(function(k){return tf.sel[k]}).length, g=document.querySelector('[data-tf="getSel"]'); if(g){ g.disabled=!n||tf.busy; g.textContent=n?n+" gewählt → laden":"Auswahl laden" }
}
function tfB64Blob(b64,type){ var bin=atob(b64),a=new Uint8Array(bin.length); for(var i=0;i<bin.length;i++) a[i]=bin.charCodeAt(i); return new Blob([a],{type:type}) }
function tfGet(name){
  var pr=S.project, area=tf.area;
  return remCall({action:"file",project:projForFlow(pr),location:"",area:area,filename:name}).then(function(j){
    if(!j||typeof j.data!=="string") throw new Error("Unerwartete Antwort des Flows.");
    var b=tfB64Blob(j.data,tfMime(name)); if(b.size>TF_MAX*2) throw new Error("Datei ist zu groß ("+tfSize(b.size)+").");
    var rec={id:tfKey(pr,area,name),blob:b,name:name,size:b.size,type:tfMime(name),time:Date.now()};
    return dbWriteS("docs",function(st){st.put(rec)}).then(function(){ if(S.project===pr&&tf.area===area) tf.have[name]=rec; return rec });
  });
}
function tfGetMany(names){
  if(tf.busy||!names.length) return; tf.busy=true; var i=0, fail=0;
  (function next(){
    if(i>=names.length){ tf.busy=false; tf.sel={}; tf.msg=(names.length-fail)+" von "+names.length+" geladen."+(fail?" "+fail+" fehlgeschlagen.":""); tfPaint(); return }
    tf.msg="Lade "+(i+1)+" von "+names.length+": "+names[i]+" …"; tfPaint();
    tfGet(names[i]).then(function(){},function(e){ fail++; tf.msg="Fehler bei "+names[i]+": "+e.message }).then(function(){ i++; next() });
  })();
}
function tfView(rec){
  var m=$("tfViewer"); if(!m){ m=document.createElement("div"); m.id="tfViewer"; m.className="modal"; m.style.cssText="position:fixed;inset:0;z-index:70;background:rgba(0,0,0,.88);overflow:auto;padding:12px"; document.body.appendChild(m) }
  m.innerHTML='<div style="position:sticky;top:0;display:flex;gap:8px;justify-content:space-between;align-items:center;background:#111;color:#fff;padding:8px;border-radius:10px;margin-bottom:8px"><b style="word-break:break-word">'+esc(rec.name)+'</b><button type="button" class="primary" id="tfVClose">Schließen</button></div><div id="tfVBody" style="color:#fff">Lade …</div>'; m.hidden=false;
  $("tfVClose").onclick=function(){ m.hidden=true; $("tfVBody").innerHTML="" };
  var body=$("tfVBody");
  if(/^image\/(jpeg|png)$/.test(rec.type)){ var u=URL.createObjectURL(rec.blob); body.innerHTML='<img alt="" style="max-width:100%;display:block;margin:0 auto;background:#fff">'; body.firstChild.src=u; return }
  if(rec.type==="application/pdf"){
    rmFilePages(new File([rec.blob],rec.name,{type:rec.type}),function(i,n){ body.textContent="Seite "+i+" von "+n+" wird aufbereitet …" }).then(function(pages){
      body.innerHTML=pages.map(function(pg,i){ return '<div style="margin:0 auto 10px;max-width:900px"><div style="font-size:12px;opacity:.8;margin:2px 0">Seite '+(i+1)+' von '+pages.length+'</div><img alt="Seite '+(i+1)+'" style="width:100%;background:#fff" src="'+pg.u+'"></div>' }).join("");
    },function(e){ body.textContent="Nicht lesbar: "+e.message });
    return;
  }
  body.innerHTML='<div style="padding:12px">Dieser Dateityp ('+esc(rec.type)+') lässt sich hier nicht anzeigen. Mit „Teilen“ öffnest du ihn in einer anderen App (Dateien, Word, Excel).</div>';
}
function tfUse(rec){
  var pr=S.project, name=rec.name;
  if(!/^image\/(jpeg|png)$/.test(rec.type)&&rec.type!=="application/pdf"){ toast("Nur PDF und Bilder lassen sich als Dokument übernehmen."); return }
  toast("Wandle in Seitenbilder um …");
  rmFilePages(new File([rec.blob],name,{type:rec.type}),function(i,n){ if(n>6) toast("Seite "+i+" von "+n+" …") }).then(function(pages){
    var it=pjLive(pjGet(pr),"dc").filter(function(x){return x.n===name})[0]||{id:rmId("dc"),n:name,k:tfKind(name),st:"",rm:""};
    return rmDocPut("d|"+pr+"|"+it.id,pages).then(function(){ it.at=pages.length; pjSet(pr,"dc",it); toast(pages.length+" Seite(n) übernommen. Unter „Dokumente“ wählst du, wann sie den Technikern angezeigt werden."); })
  }).catch(function(e){ toast("Übernehmen nicht möglich: "+(e&&e.message||e)) });
}
function tfDrop(name){ dbWriteS("docs",function(st){st.delete(tfKey(S.project,tf.area,name))}).then(function(){ delete tf.have[name]; tfPaint() }) }

(function(){
  var body=$("pjBody");
  body.addEventListener("click",function(e){
    var b=e.target.closest("[data-tf]"); if(!b||b.tagName==="SELECT"||b.tagName==="INPUT"&&b.type!=="checkbox") return; var a=b.getAttribute("data-tf"), row=b.closest("[data-n]"), name=(row||b).getAttribute("data-n");
    if(a==="refresh"){ tfRefresh(); return }
    if(a==="goFree"){ var v=(document.querySelector('[data-tf="free"]').value||"").trim().replace(/^\/+|\/+$/g,""); if(!v) return; tf.area=v.slice(0,150); tf.init=false; pjRender(); return }
    if(a==="open"){ tf.area=tf.area+"/"+name; tf.init=false; pjRender(); return }
    if(a==="selAll"){ tf.files.forEach(function(f){ if(!f.folder&&!tf.have[f.name]) tf.sel[f.name]=true }); tfPaint(); return }
    if(a==="getSel"){ tfGetMany(Object.keys(tf.sel).filter(function(k){return tf.sel[k]})); return }
    if(a==="get"){ tfGetMany([name]); return }
    var rec=tf.have[name];
    if(a==="view"&&rec){ tfView(rec); return }
    if(a==="use"&&rec){ tfUse(rec); return }
    if(a==="share"&&rec){ deliver(rec.blob,rec.name,rec.type); return }
    if(a==="drop"){ if(b.getAttribute("data-sure")!=="1"){ b.setAttribute("data-sure","1"); b.textContent="Wirklich? Nochmal tippen"; setTimeout(function(){b.removeAttribute("data-sure");b.textContent="Vom Gerät entfernen"},4000); return } tfDrop(name); return }
  });
  body.addEventListener("change",function(e){
    var el=e.target, a=el.getAttribute&&el.getAttribute("data-tf"); if(!a) return;
    if(a==="area"){ tf.area=el.value; tf.init=false; pjRender(); return }
    if(a==="sel"){ var r=el.closest("[data-n]"); tf.sel[r.getAttribute("data-n")]=el.checked; tfPaint(); return }
  });
  body.addEventListener("input",function(e){ var el=e.target; if(el.getAttribute&&el.getAttribute("data-tf")==="filter"){ tf.filter=el.value; var l=$("tfList"); if(l) l.innerHTML=tfRows() } });
})();
