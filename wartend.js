/* BauLog: Liste der Dinge, die noch auf den Upload warten (Antippen von „Uploads: n“ in der Kopfzeile). */
(function(){
  "use strict";
  function esc2(t){ return String(t==null?"":t).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]}) }
  function dt(t){ try{ return t?new Date(t).toLocaleString("de-DE",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"}):"" }catch(e){ return "" } }
  /* Grund je wartendem Eintrag (nur Anzeige; Schalter bf_whyoff=1 blendet ihn aus) */
  function why(pr,msg,draft){
    try{ if(localStorage.getItem("bf_whyoff")==="1") return msg||"" }catch(e){}
    if(msg) return msg;
    if(draft) return "Entwurf: wird erst gesendet, wenn die Notiz fertig gespeichert ist.";
    try{ if(!getCfg()) return "Upload ist nicht eingerichtet (Adresse oder Schlüssel fehlen in den Einstellungen)." }catch(e){}
    if(S.authFail) return "Der Schlüssel wurde abgelehnt (401). Adresse und Schlüssel in den Einstellungen prüfen.";
    if(!online()) return "Das Gerät ist offline.";
    try{ if(pr&&pnPending(pr)) return "Der Projektordner „"+pr+"“ ist in Teams noch nicht angelegt. Uploads dieses Projekts warten darauf." }catch(e){}
    return "Wartet auf die Warteschlange, der nächste Versuch läuft automatisch.";
  }
  function items(){
    var out=[];
    S.photos.forEach(function(p){ if(p.deleted) return; var st=photoState(p); if(st==="u") return;
      out.push({k:"Foto",p:p.project,t:p.time,d:(p.loc||"")+(pendingParts(p).length?" · "+pendingParts(p).length+" Datei(en) offen":""),r:why(p.project,p.fail&&p.fail.msg),f:st==="f",w:st==="p"?"wird aufgenommen":(st==="f"?"Fehler":"wartet")}) });
    S.notes.forEach(function(x){ if(x.deleted||noteEmpty(x)) return; if(x.ready&&noteAllUp(x)) return;
      out.push({k:"Notiz",p:x.project,t:x.time,d:x.ready?"":"noch in Bearbeitung",r:why(x.project,x.fail&&x.fail.msg,!x.ready),f:!!x.fail,w:x.fail?"Fehler":(x.ready?"wartet":"Entwurf")}) });
    try{ plPending().forEach(function(p){ out.push({k:"Plan",p:p.project,t:p.time,d:p.name||"",r:why(p.project),f:false,w:"wartet"}) }) }catch(e){}
    try{ S.plans.forEach(function(p){ if(!p.deleted&&p.fail) out.push({k:"Plan",p:p.project,t:p.time,d:p.name||"",f:true,w:"Fehler"}) }) }catch(e){}
    try{ tkProjects().forEach(function(pr){ var d=tkData(pr); if(d.fail) out.push({k:"Aufgaben",p:pr,t:d.t,d:"",f:true,w:"Fehler"}); else if((d.ver||0)>(d.upVer||0)) out.push({k:"Aufgaben",p:pr,t:d.t,d:"ungesendete Änderungen an der Aufgabenliste (auch ohne sichtbare Aufgaben möglich)",f:false,w:"wartet"}) }) }catch(e){}
    return out.sort(function(a,b){ return (a.t||0)-(b.t||0) });
  }
  function open(){
    var m=document.getElementById("wtModal"); if(!m){ m=document.createElement("div"); m.id="wtModal"; m.className="modal"; document.body.appendChild(m) }
    var l=items(),h='<div class="sheet" role="dialog" aria-modal="true" aria-label="Wartende Uploads"><h2 style="margin-top:0">Wartet auf Upload</h2>';
    var noCfg=!getCfg(); if(noCfg) h+='<div class="help" style="color:#B3261E"><b>Teams ist noch nicht eingerichtet.</b> Ohne Adresse und Schlüssel kann nichts gesendet werden.</div>';
    h+=l.length?'<div class="help">'+l.length+' Eintrag/Einträge liegen nur auf diesem Gerät. '+(online()?'Das Gerät ist online.':'<b>Das Gerät ist offline.</b>')+'</div><div style="max-height:50vh;overflow:auto">'+l.map(function(i){ return '<div class="row" style="justify-content:space-between;gap:8px;padding:6px 0;border-bottom:1px solid var(--line)"><div><b>'+esc2(i.k)+'</b> · '+esc2(i.p||"–")+'<br><span class="help" style="margin:0">'+esc2(dt(i.t))+(i.d?' · '+esc2(i.d):'')+(i.r?'<br><span class="help" style="margin:0;color:'+(i.f?'#B3261E':'inherit')+'">'+esc2(i.r)+'</span>':'')+'</span></div><span class="pill'+(i.f?' p-bad':'')+'">'+esc2(i.w)+'</span></div>' }).join("")+'</div>':'<div class="help">Alles ist hochgeladen.</div>';
    h+='<div class="row" style="margin-top:10px">'+(noCfg?'<button type="button" class="primary" id="wtSet">Einstellungen öffnen</button>':'<button type="button" class="primary" id="wtGo">Jetzt senden</button>')+'<button type="button" id="wtX">Schließen</button></div></div>';
    m.innerHTML=h; m.hidden=false;
  }
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("[data-v6a=upl]"); if(b){ e.preventDefault(); e.stopImmediatePropagation(); open(); return }
    if(e.target.id==="wtSet"){ document.getElementById("wtModal").hidden=true; $("settingsBtn").click() }
    if(e.target.id==="wtX"){ document.getElementById("wtModal").hidden=true }
    if(e.target.id==="wtGo"){ document.getElementById("wtModal").hidden=true; if(!$("retryBtn").hidden) $("retryBtn").click(); else { try{ pump() }catch(x){} toast("Upload wird angestoßen.") } }
  },true);
})();
