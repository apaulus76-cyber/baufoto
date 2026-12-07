"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 7.2b: Dateien aus dem Teams-Ordner, die noch nicht auf diesem Gerät liegen, erscheinen unter „Dokumente“ (Alle und Dateien)
   als „in Teams, nicht geladen“. Ein Tipp lädt die Datei über den vorhandenen Flow (nur lesen) und öffnet sie im gleichen Viewer.
   Grundlage ist die zuletzt geladene Dateiliste (Ansicht Teams-Dateien); es wird in Teams nichts geändert oder gelöscht.
   Abschalten: localStorage bf_dkteamsoff = true. */
(function(){
  if(typeof dkItems!=="function"||typeof dkRender!=="function"||typeof tfGet!=="function"||typeof tfView!=="function") return;
  var hv={pr:"",set:{}};
  function off(){ return store.get("bf_dkteamsoff",false)===true }
  function remote(pr){
    var out=[], pre="bf_tf|"+pr+"|";
    try{ for(var i=0;i<localStorage.length;i++){ var k=localStorage.key(i); if(!k||k.indexOf(pre)!==0) continue; var area=k.slice(pre.length);
      tfClean(store.get(k,[])).forEach(function(f){ if(!f.folder&&!hv.set[area+"|"+f.name]) out.push({area:area,name:f.name,size:f.size,mod:f.mod}) }) } }catch(e){}
    return out;
  }
  function lab(n){ var m=/\.([A-Za-z0-9]{1,5})$/.exec(n||""), e=m?m[1].toLowerCase():""; return /^docx?$/.test(e)?"WORD":/^xlsx?$|^csv$/.test(e)?"EXCEL":/^pptx?$/.test(e)?"FOLIEN":e==="pdf"?"PDF":/^(jpe?g|png|gif|webp|heic)$/.test(e)?"BILD":(e||"DATEI").toUpperCase() }
  var oI=dkItems;
  window.dkItems=dkItems=function(){
    var out=oI.apply(this,arguments), f=dk.f;
    if(off()||!(f==="all"||f==="files")||hv.pr!==S.project) return out;
    var q=(dk.q||"").trim().toLowerCase();
    var add=remote(S.project).filter(function(x){ return !q||(x.name+" "+x.area).toLowerCase().indexOf(q)>=0 }).map(function(x){
      return {kind:"tr",id:"r|"+x.area+"|"+x.name,title:x.name,sub:"in Teams, nicht geladen · "+x.area+(x.size?" · "+tfSize(x.size):""),pages:0,t:0,txt:x.name,size:x.size};
    });
    return out.concat(add);
  };
  function decorate(){
    [].forEach.call(document.querySelectorAll('#dkGrid [data-dk="tr"]'),function(t){
      var ph=t.querySelector(".dkph"); if(ph) ph.textContent=lab((t.querySelector(".dkn")||{}).textContent);
      if(!t.querySelector(".dkst")){ var s=document.createElement("span"); s.className="dkst"; s.textContent="in Teams"; t.appendChild(s) }
    });
  }
  function have(){
    var pr=S.project; if(!pr) return Promise.resolve(false);
    return dbAllS("docs").then(function(all){
      var set={}, pre="t|"+pr+"|"; all.forEach(function(r){ var k=String(r.id); if(k.indexOf(pre)===0&&r.blob){ var p=k.slice(pre.length).split("|"); set[p[0]+"|"+p.slice(1).join("|")]=1 } });
      var sig=pr+Object.keys(set).sort().join(",")+"#"+remote(pr).length, ch=(hv.pr!==pr)||(hv.sig!==sig); hv={pr:pr,set:set,sig:sig}; return ch;
    }).catch(function(){ return false });
  }
  var oR=dkRender;
  window.dkRender=dkRender=function(){
    var r=oR.apply(this,arguments); try{ decorate() }catch(e){}
    if(!off()&&!$("doks").hidden) have().then(function(ch){ if(ch&&!$("doks").hidden){ oR(); try{ decorate() }catch(e){} } });
    return r;
  };
  document.addEventListener("click",function(e){
    var t=e.target.closest&&e.target.closest('#doks .dkt[data-dk="tr"]'); if(!t) return;
    e.stopImmediatePropagation(); e.preventDefault();
    var p=String(t.getAttribute("data-id")||"").split("|"), area=p[1], name=p.slice(2).join("|");
    if(!area||!name) return;
    if(typeof online==="function"&&!online()){ toast("Offline. Die Datei kann erst geladen werden, wenn du online bist."); return }
    if(typeof tf!=="undefined"&&tf.busy){ toast("Ein anderer Ladevorgang läuft noch."); return }
    toast("Lade „"+name+"“ aus Teams …"); var pr=S.project; tf.area=area;
    tfGet(name).then(function(rec){ hv.sig=""; if(S.project===pr){ dkRender(); tfView(rec) } },function(er){ toast("Laden nicht möglich: "+er.message) });
  },true);
  window.dtRemote=remote; window.dtHave=have;
})();
