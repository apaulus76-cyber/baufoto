"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 7.1: Auslieferungs-Selbstprüfung. Zu jeder Lieferung gehört eine Datei manifest.json {v, cache, files:{Name:SHA-256}}.
   Einmal je neuer Version vergleicht die App im Hintergrund: Version (core.js) und Cache-Name (sw.js) mit dem Manifest und jede
   Datei der Liste mit ihrer Prüfsumme. Nur bei Abweichung erscheint ein ruhiger Hinweis. Fehlt das Manifest, bleibt die App still.
   Offline wird nicht geprüft. Es werden keine Projektdaten gelesen oder gesendet. Abschalten: localStorage bf_selfchkoff = true. */
(function(){
  var KEY="bf_selfchk", running=false;
  function off(){ return store.get("bf_selfchkoff",false)===true }
  function hex(buf){ var a=new Uint8Array(buf), s=""; for(var i=0;i<a.length;i++) s+=(a[i]<16?"0":"")+a[i].toString(16); return s }
  function getJson(u){ return fetch(u,{cache:"no-store"}).then(function(r){ if(!r.ok) throw new Error("http"+r.status); return r.json() }) }
  function getBuf(u){ return fetch(u,{cache:"no-store"}).then(function(r){ if(!r.ok) throw new Error("fehlt"); return r.arrayBuffer() }) }
  function pool(items,n,fn){ var i=0, out=[]; function next(){ if(i>=items.length) return Promise.resolve(); var k=items[i++]; return fn(k).then(function(x){ if(x) out.push(x) }).then(next) } var w=[]; for(var j=0;j<n;j++) w.push(next()); return Promise.all(w).then(function(){ return out }) }
  /* Prüft die Lieferung. Ergebnis {state:"ok"|"bad"|"nomanifest"|"offline"|"nocrypto"|"broken", bad:[{f,why}], v, mv} */
  function run(){
    if(!navigator.onLine) return Promise.resolve({state:"offline",bad:[]});
    if(!(window.crypto&&crypto.subtle)) return Promise.resolve({state:"nocrypto",bad:[]});
    return fetch("manifest.json",{cache:"no-store"}).then(function(r){ if(r.status===404) return null; if(!r.ok) throw new Error("manifest"); return r.json() }).then(function(m){
      if(!m) return {state:"nomanifest",bad:[]};
      if(!m||typeof m!=="object"||!m.files||typeof m.files!=="object") return {state:"broken",bad:[]};
      var bad=[];
      if(m.v!==VERSION) bad.push({f:"core.js",why:"Version "+VERSION+" statt "+m.v});
      return fetch("sw.js",{cache:"no-store"}).then(function(r){ return r.ok?r.text():"" }).then(function(t){
        var c=/var CACHE="([^"]+)"/.exec(t); if(m.cache&&(!c||c[1]!==m.cache)) bad.push({f:"sw.js",why:"Cache "+(c?c[1]:"?")+" statt "+m.cache});
        return pool(Object.keys(m.files),6,function(f){
          return getBuf(f).then(function(b){ return crypto.subtle.digest("SHA-256",b) }).then(function(h){ return hex(h)===m.files[f]?null:{f:f,why:"andere Version"} },function(){ return {f:f,why:"fehlt"} });
        });
      }).then(function(b2){ bad=bad.concat(b2); return {state:bad.length?"bad":"ok",bad:bad,v:VERSION,mv:m.v} });
    }).catch(function(){ return {state:"broken",bad:[]} });
  }
  function banner(res){
    var old=document.getElementById("scBanner"); if(old) old.remove(); if(res.state==="ok"||res.state==="nomanifest"||res.state==="offline"||res.state==="nocrypto") return;
    var d=document.createElement("div"); d.id="scBanner"; d.setAttribute("role","status");
    d.style.cssText="position:fixed;left:10px;right:10px;top:10px;z-index:9999;background:var(--surface,#fff);color:var(--ink,#1a1a1a);border:1px solid var(--bad,#B3261E);border-radius:12px;padding:10px 12px;box-shadow:0 4px 18px rgba(0,0,0,.2);font-size:14px";
    if(res.state==="broken") d.innerHTML='<b>Prüfdatei defekt.</b> Die App läuft normal weiter. <button type="button" class="small" data-sc="x">Schließen</button>';
    else d.innerHTML='<b>Update unvollständig:</b> '+res.bad.length+' Datei(en) passen nicht zur Version '+esc(String(res.mv))+'. Bitte die App komplett neu starten. Wenn es bleibt, die Datei(en) noch einmal hochladen (der Hosting-Dienst braucht manchmal eine Minute).<div style="margin:6px 0;font-family:monospace;font-size:14px">'+res.bad.slice(0,12).map(function(x){ return esc(x.f)+" ("+esc(x.why)+")" }).join("<br>")+(res.bad.length>12?"<br>…":"")+'</div><button type="button" class="small" data-sc="again">Erneut prüfen</button> <button type="button" class="small" data-sc="x">Schließen</button>';
    d.addEventListener("click",function(e){ var b=e.target&&e.target.closest?e.target.closest("[data-sc]"):null; if(!b) return; if(b.getAttribute("data-sc")==="x") d.remove(); else { d.remove(); check(true) } });
    document.body.appendChild(d);
  }
  function check(force){
    if(off()||running) return Promise.resolve(null);
    var last=store.get(KEY,null); if(!force&&last&&last.v===VERSION&&last.ok===true) return Promise.resolve(null);
    running=true;
    return run().then(function(res){ running=false;
      if(res.state==="ok"||res.state==="bad") store.set(KEY,{v:VERSION,t:Date.now(),ok:res.state==="ok"});
      /* Andere Version als im Manifest: meist läuft gerade ein Update. Erst beim nächsten Start melden, wenn es dann immer noch so ist. */
      if(res.state==="bad"&&res.v!==res.mv&&!force&&store.get("bf_scwait","")!==res.mv){ store.set("bf_scwait",res.mv); return res }
      banner(res); return res;
    },function(){ running=false; return null });
  }
  window.scCheck=check;
  window.addEventListener("load",function(){ setTimeout(function(){ try{ check(false) }catch(e){} },6000) });
})();
