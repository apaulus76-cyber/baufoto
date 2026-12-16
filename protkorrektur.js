/* BauLog: Abgelegtes Protokoll nachträglich ändern. Beim Ablegen merkt sich BauLog das Formular (je Projekt die letzten 15 Protokolle,
   nur auf diesem Gerät). Im Protokoll-Fenster steht dann „Abgelegte Protokolle“: Eintrag wählen, Formular wird geladen, ändern, „Prüfen“, „Ablegen“.
   Die abgelegte Datei in Teams wird nie überschrieben. Die Korrektur wird als neue Datei mit gleicher Nummer und Zusatz _v2, _v3 abgelegt;
   die alte Fassung löschst du bei Bedarf selbst in Teams. Ausschalten: localStorage bf_pkoff=1. */
(function(){
  "use strict";
  function off(){ try{ return localStorage.getItem("bf_pkoff")==="1" }catch(e){ return false } }
  function $$(id){ return document.getElementById(id) }
  var rev=null;   /* {nr, k} wenn gerade ein abgelegtes Protokoll korrigiert wird */
  function key(){ return "bf_protarch|"+(window.S&&S.project||"") }
  function arch(){ try{ var l=JSON.parse(store.get(key(),"")||"[]"); return Array.isArray(l)?l:[] }catch(e){ return [] } }
  function putArch(l){ try{ store.set(key(),JSON.stringify(l.slice(0,15))) }catch(e){} }
  function baseName(){ return window.prot&&prot.name?prot.name:"" }

  /* 1) beim erfolgreichen Ablegen das Formular merken (Original läuft danach unverändert weiter) */
  var origDone=window.pfAfterDone;
  if(typeof origDone==="function"&&!off()) window.pfAfterDone=function(){
    try{
      var f=pfGet(), nr=String(prot.nr||""), l=arch().filter(function(x){ return x.nr!==nr });
      var old=arch().filter(function(x){ return x.nr===nr })[0], names=(old&&old.names||[]).slice(); names.push(prot.name);
      l.unshift({nr:nr,datum:f.datum||"",anlass:f.anlass||"",form:f,sel:(prot.sel||[]).slice(),names:names,t:Date.now()});
      putArch(l);
    }catch(e){ if(window.console) console.warn("protkorrektur",e) }
    rev=null; clearBanner();
    var r=origDone.apply(this,arguments);
    try{ render() }catch(e){}
    return r;
  };

  /* 2) Nummer bei einer Korrektur behalten, Dateiname mit _v2, _v3 … */
  var origNext=window.protNextNumber;
  if(typeof origNext==="function") window.protNextNumber=function(){ if(rev&&!off()) return Promise.resolve(parseInt(rev.nr,10)); return origNext.apply(this,arguments) };
  var origName=window.protFileName;
  if(typeof origName==="function") window.protFileName=function(){
    var n=origName.apply(this,arguments); if(!rev||off()) return n;
    return n.replace(/\.docx$/i,"_v"+rev.k+".docx");
  };

  function clearBanner(){ var b=$$("pkBanner"); if(b) b.remove() }
  function banner(){
    clearBanner(); if(!rev) return;
    var b=document.createElement("div"); b.id="pkBanner"; b.className="help warn"; b.style.cssText="margin:8px 0;padding:8px 10px;border-radius:10px;background:#fff4e5;color:#7a4b00";
    b.innerHTML='Du korrigierst <b>Protokoll '+rev.nr+'</b>. Beim Ablegen entsteht eine neue Datei mit Zusatz <b>_v'+rev.k+'</b>. Die bisherige Datei in Teams bleibt unverändert. <button type="button" class="small" data-pk="stop">Korrektur beenden</button>';
    var box=$$("pfD"); if(box&&box.parentNode) box.parentNode.insertBefore(b,box);
  }

  /* 3) Liste im Protokoll-Fenster */
  function render(){
    if(off()) return; var host=$$("pkBox");
    if(!host){
      var pfd=$$("pfD"); if(!pfd||!pfd.parentNode) return;
      host=document.createElement("details"); host.id="pkBox"; host.className="pfd"; pfd.parentNode.insertBefore(host,pfd);
    }
    var l=arch();
    host.hidden=!l.length;
    host.innerHTML='<summary>Abgelegte Protokolle nachträglich ändern ('+l.length+')</summary><div class="help" style="margin:6px 0">Wähle ein abgelegtes Protokoll. Das Formular wird geladen, du änderst es und legst es neu ab. Die alte Datei bleibt in Teams, die Korrektur bekommt den Zusatz _v2.</div>'+
      l.map(function(x,i){ var d=x.datum||""; return '<div class="row" style="align-items:center;gap:8px;margin:4px 0"><span style="flex:1"><b>P'+esc(x.nr)+'</b> · '+esc(d)+(x.anlass?' · '+esc(x.anlass):'')+((x.names&&x.names.length>1)?' <span class="sub">('+x.names.length+' Fassungen)</span>':'')+'</span><button type="button" class="small" data-pk="load" data-i="'+i+'">Bearbeiten</button></div>' }).join("");
  }
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("[data-pk]"); if(!b||off()) return; var a=b.getAttribute("data-pk");
    if(a==="stop"){ rev=null; clearBanner(); try{ protMsg("Korrektur beendet.","ok"); protChanged() }catch(x){} return }
    if(a==="load"){
      var x=arch()[+b.getAttribute("data-i")]; if(!x) return;
      if(window.pf&&pf.dirty&&!window.confirm("Das aktuelle Formular wird durch Protokoll "+x.nr+" ersetzt. Fortfahren?")) return;
      try{
        pfSet(x.form); $$("protNr").value=x.nr; prot.nr=x.nr; prot.sel=(x.sel||[]).slice(); store.set("bf_protsel|"+S.project,JSON.stringify(prot.sel));
        $$("protJson").value=""; rev={nr:x.nr,k:(x.names&&x.names.length||1)+1};
        try{ protRenderPhotos(); protRenderInfo() }catch(y){}
        pfTouched(); banner();
        try{ var d=$$("pfD"); if(d) d.open=true }catch(y){}
        protMsg("Protokoll "+esc(x.nr)+" ist geladen. Ändere, was nötig ist, und tippe „Prüfen“.","ok");
      }catch(err){ try{ protMsg("Konnte nicht geladen werden: "+esc(err.message),"bad") }catch(z){} }
    }
  });
  /* beim Öffnen des Protokoll-Fensters Liste aktualisieren, Korrektur eines anderen Projekts verwerfen */
  var ob=$$("protBtn"); if(ob) ob.addEventListener("click",function(){ rev=null; setTimeout(function(){ clearBanner(); render() },0) });
  window.pkArch=arch;
})();
