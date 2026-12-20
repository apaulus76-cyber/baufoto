"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Termine automatisch in den eigenen Outlook-Kalender „BauLog“ (nicht den Hauptkalender) über den Flow „BauLog-Kalender“.
   Alle Vorgänge und Meilensteine eines Projekts als ganztägige Termine, Phasen nicht. Einweg: BauLog → Outlook.
   Die Outlook-ID je Termin liegt im Terminplan (wird mit Teams abgeglichen), damit ein zweites Gerät keine Doppel anlegt.
   Arbeitszeiten und interne Daten gehen nie in den Kalender. */
var kal={busy:false,last:0,msg:""};
function kalUrl(){ return store.get("bf_calurl","") }
function kalOn(){ var c=getCfg(); return !!(kalUrl()&&c&&c.key&&online()) }
function kalHash(o){ return shHash(JSON.stringify(o)) }
function kalPayload(pr,it,r){
  var p=null; try{ p=pjGet(pr) }catch(e){}
  var body=[]; if(it.g) body.push("Gewerk: "+it.g); if(it.nt) body.push("Notiz: "+String(it.nt).slice(0,400)); body.push("(aus BauLog, Änderungen bitte in BauLog)");
  return {subject:"["+pr+"] "+(it.n||"(ohne Namen)")+(it.ms?" (Meilenstein)":""),start:sdStr(r.s)+"T00:00:00",end:sdStr((it.ms?r.s:r.e)+1)+"T00:00:00",
    location:String((p&&p.adr)||"").slice(0,200),body:body.map(function(l){return esc(l)}).join("<br>")};
}
function kalPost(b){
  var c=getCfg(); b.key=c.key;
  return fetch(kalUrl(),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(b)}).then(function(r){
    return r.text().then(function(t){ var j=null; try{ j=JSON.parse(t) }catch(e){} return {s:r.status,j:j} });
  });
}
/* Abgleich eines Projekts: neue anlegen, geänderte aktualisieren, gelöschte entfernen */
function kalSyncPr(pr){
  var s=schGet(pr), C=null; try{ C=schCompute(s,sdToday(),schTaskMap(pr),pr) }catch(e){ return Promise.resolve(0) }
  var ol=s.ol&&typeof s.ol==="object"?s.ol:{}, live=schLive(s).filter(function(i){return !i.ph&&!i.oe&&C.res[i.id]}), jobs=[], seen={};
  live.forEach(function(it){ seen[it.id]=1; var pl=kalPayload(pr,it,C.res[it.id]), h=kalHash(pl), e=ol[it.id];
    if(!e||!e.id||e.x) jobs.push({op:"create",it:it.id,pl:pl,h:h}); else if(e.h!==h) jobs.push({op:"update",it:it.id,pl:pl,h:h,id:e.id}) });
  Object.keys(ol).forEach(function(k){ if(!seen[k]&&ol[k]&&ol[k].id&&!ol[k].x) jobs.push({op:"delete",it:k,id:ol[k].id}) });
  if(!jobs.length) return Promise.resolve(0);
  var done=0, changed=false;
  return jobs.slice(0,40).reduce(function(ch,j){ return ch.then(function(){
    if(j.op==="delete") return kalPost({op:"delete",id:j.id}).then(function(r){ if(r.s===200){ ol[j.it]={x:1,t:Date.now()}; changed=true; done++ } });
    var b=Object.assign({op:j.op,id:j.id||""},j.pl);
    return kalPost(b).then(function(r){
      if(j.op==="update"&&r.s!==200){ b.op="create"; return kalPost(b) }   /* in Outlook gelöscht: neu anlegen */
      return r;
    }).then(function(r){
      if(r.s===200){ ol[j.it]={id:(r.j&&r.j.id)||j.id,h:j.h,t:Date.now()}; changed=true; done++ }
      else if(r.s===401){ kal.msg="Kalender: Schlüssel abgelehnt (401)."; throw new Error("auth") }
    });
  }) },Promise.resolve()).catch(function(){}).then(function(){
    if(changed){ var s2=schGet(pr); s2.ol=ol; schPut(pr,s2) }
    return done;
  });
}
function kalSync(force){
  if(kal.busy||!kalOn()) return Promise.resolve();
  if(!force&&Date.now()-kal.last<300000) return Promise.resolve();
  kal.busy=true; kal.last=Date.now();
  var prs=(S.plist||[]).filter(function(pr){ try{ return schLive(schGet(pr)).length||(schGet(pr).ol&&Object.keys(schGet(pr).ol).length) }catch(e){ return false } });
  var n=0;
  return prs.reduce(function(ch,pr){ return ch.then(function(){ return kalSyncPr(pr).then(function(d){ n+=d }) }) },Promise.resolve())
    .catch(function(){}).then(function(){ kal.busy=false; if(n) kal.msg=n+" Termin"+(n===1?"":"e")+" mit dem Outlook-Kalender „BauLog“ abgeglichen." });
}
(function(){
  /* nach dem Speichern eines Termins zeitnah abgleichen */
  var _ss=schSave; schSave=function(){ var r=_ss.apply(this,arguments); if(r) setTimeout(function(){ kal.last=0; kalSync(true) },1500); return r };
  setInterval(function(){ if(document.visibilityState!=="hidden") kalSync(false) },60000);
  window.addEventListener("online",function(){ setTimeout(function(){ kalSync(true) },5000) });
  setTimeout(function(){ kalSync(true) },20000);
  /* Einstellungen: Adresse des Kalender-Flows */
  var key=$("cfgKey"), fld=key&&key.closest(".field");
  if(fld){ var d=document.createElement("div"); d.className="field";
    d.innerHTML='<label for="cfgCalUrl">Adresse „BauLog-Kalender“ (Termine in eigenen Outlook-Kalender, optional)</label><input type="url" id="cfgCalUrl" placeholder="https://…powerplatform.com/…" autocomplete="off" autocapitalize="off" spellcheck="false"><div class="help" style="margin:4px 0 0">Nur auf einem Gerät eintragen (z. B. am Laptop), dann entstehen keine doppelten Termine. Power Automate → BauLog-Kalender → Auslöser „manual“ → HTTP-URL kopieren.</div>';
    fld.parentNode.insertBefore(d,fld); $("cfgCalUrl").value=kalUrl() }
  var sv=$("cfgSave"); if(sv) sv.addEventListener("click",function(){ var el=$("cfgCalUrl"); if(!el) return; var u=el.value.trim();
    if(u&&!(typeof urlAllowed!=="function"||urlAllowed(u))){ showResult("bad","Die Adresse des Kalender-Flows ist nicht erlaubt."); return }
    if(u) store.set("bf_calurl",u); else store.del("bf_calurl"); kal.last=0; setTimeout(function(){ kalSync(true) },1000) });
  var bt=$("settingsBtn"); if(bt) bt.addEventListener("click",function(){ var el=$("cfgCalUrl"); if(el) el.value=kalUrl() });
})();
