"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Einrichtung zwischen eigenen Geräten übertragen (Code), klare Warnung beim Projekt-Anlegen ohne Teams-Adresse,
   Anzeige der Projekte, die noch auf die Teams-Anlage warten. Die Kalender-Adresse wird bewusst NICHT übertragen
   (nur ein Gerät darf den Kalender abgleichen, sonst entstehen doppelte Termine). */
var EZ_KEYS=[["u","bf_url"],["l","bf_lurl"],["k","bf_key"],["n","bf_nurl"],["ki","bf_kiurl"]];
function ezMake(){
  var o={v:1}; EZ_KEYS.forEach(function(p){ var v=store.get(p[1],""); if(v) o[p[0]]=v });
  return "BAULOG1:"+btoa(unescape(encodeURIComponent(JSON.stringify(o))));
}
function ezRead(code){
  code=String(code||"").replace(/\s+/g,""); if(code.indexOf("BAULOG1:")!==0) throw new Error("Das ist kein BauLog-Einrichtungscode.");
  var o=JSON.parse(decodeURIComponent(escape(atob(code.slice(8)))));
  if(!o||o.v!==1) throw new Error("Unbekannte Code-Version.");
  ["u","l","n","ki"].forEach(function(k){ if(o[k]&&!urlAllowed(o[k])) throw new Error("Im Code steht eine nicht erlaubte Adresse.") });
  return o;
}
function ezApply(o){
  var n=0; EZ_KEYS.forEach(function(p){ if(o[p[0]]){ store.set(p[1],o[p[0]]); n++ } });
  try{ $("cfgUrl").value=store.get("bf_url",""); $("cfgListUrl").value=store.get("bf_lurl",""); $("cfgKey").value=store.get("bf_key",""); $("cfgNewUrl").value=store.get("bf_nurl",""); if($("cfgKiUrl")) $("cfgKiUrl").value=store.get("bf_kiurl","") }catch(e){}
  try{ if(typeof kiBtn==="function") kiBtn() }catch(e){}
  return n;
}
function ezStatus(){
  var miss=[]; if(!store.get("bf_url","")) miss.push("Upload"); if(!store.get("bf_lurl","")) miss.push("Projektliste"); if(!store.get("bf_key","")) miss.push("Schlüssel"); if(!store.get("bf_nurl","")) miss.push("Projekt in Teams anlegen");
  return miss;
}

(function(){
  /* Einstellungen: Abschnitt „Auf weiteres Gerät übertragen“ */
  var anchor=$("cfgResult"); if(!anchor) return;
  var acts=anchor.nextElementSibling;
  var box=document.createElement("div"); box.className="field ezbox";
  box.innerHTML='<h2 class="sec">Auf ein weiteres Gerät übertragen</h2>'+
    '<div class="help" id="ezState"></div>'+
    '<div class="help">Damit iPad, Handy und Laptop gleich eingerichtet sind: Hier den Code erzeugen und auf dem anderen Gerät unten einfügen. Der Code enthält Adressen und Schlüssel. Nur an <b>eigene</b> Geräte schicken (z. B. AirDrop oder Mail an dich selbst), nie an andere. Die Kalender-Adresse ist nicht enthalten, weil sie nur auf einem Gerät stehen darf.</div>'+
    '<div class="acts"><button type="button" id="ezMake">Code erzeugen und kopieren</button></div>'+
    '<textarea id="ezOut" rows="3" readonly hidden style="width:100%;font-size:12px"></textarea>'+
    '<label for="ezIn" class="sub" style="margin-top:8px;display:block">Code von einem anderen Gerät einfügen</label>'+
    '<textarea id="ezIn" rows="3" style="width:100%;font-size:14px" placeholder="BAULOG1:…" autocapitalize="off" spellcheck="false"></textarea>'+
    '<div class="acts"><button type="button" id="ezUse" class="primary">Code übernehmen</button></div><div class="help" id="ezMsg"></div>';
  acts.parentNode.insertBefore(box,acts.nextSibling);
  function state(){ var m=ezStatus(); $("ezState").innerHTML=m.length?'<span style="color:#b3261e">Auf diesem Gerät fehlt: '+esc(m.join(", "))+'.</span>':'Dieses Gerät ist vollständig eingerichtet.' }
  state(); $("settingsBtn")&&$("settingsBtn").addEventListener("click",function(){ setTimeout(state,50) }); $("cfgSave").addEventListener("click",function(){ setTimeout(state,50) });
  $("ezMake").addEventListener("click",function(){
    if(!store.get("bf_key","")){ $("ezMsg").textContent="Auf diesem Gerät ist noch nichts eingerichtet, es gibt nichts zu übertragen."; return }
    var c=ezMake(), o=$("ezOut"); o.hidden=false; o.value=c; o.select();
    var done=function(t){ $("ezMsg").textContent=t };
    if(navigator.clipboard&&navigator.clipboard.writeText) navigator.clipboard.writeText(c).then(function(){ done("Code kopiert. Jetzt auf dem anderen Gerät unter Einstellungen einfügen.") },function(){ done("Code markiert, bitte kopieren.") });
    else done("Code markiert, bitte kopieren.");
  });
  $("ezUse").addEventListener("click",function(){
    try{ var o=ezRead($("ezIn").value), n=ezApply(o); $("ezIn").value=""; $("ezMsg").textContent=n+" Einstellungen übernommen. Die Projektliste wird neu geladen."; state(); toast("Einrichtung übernommen."); try{ refreshList(true) }catch(e){} try{ pnRetry() }catch(e){} setTimeout(function(){ try{ pnAfterCode() }catch(e){} },2500) }
    catch(e){ $("ezMsg").textContent=e.message||"Der Code ist unvollständig. Bitte komplett kopieren." }
  });

  /* Neues Projekt ohne Teams-Adresse: deutlich warnen statt still nur lokal anzulegen */
  var _start=window.startNewProject;
  function warnNoTeams(){
    var box=$("projNewBox"); if(!box||box.hidden) return;
    var w=$("pnNoTeams"); if(!w){ w=document.createElement("div"); w.id="pnNoTeams"; w.className="result bad"; box.insertBefore(w,box.firstChild) }
    var miss=!store.get("bf_nurl","");
    w.hidden=!miss;
    if(miss) w.innerHTML="<b>Auf diesem Gerät kann BauLog keinen Teams-Kanal anlegen.</b> Die Adresse „Projekt in Teams anlegen“ fehlt in den Einstellungen dieses Geräts. Am schnellsten: auf dem Laptop unter Einstellungen „Code erzeugen“ und hier einfügen. „Nur auf diesem Gerät anlegen“ legt das Projekt ohne Teams an.";
    var y=$("projNewYes"); if(y) y.textContent=miss?"Nur auf diesem Gerät anlegen":"Trotzdem anlegen";
  }
  new MutationObserver(warnNoTeams).observe($("projNewBox"),{attributes:true,attributeFilter:["hidden"]});

  /* Projekte, die noch auf die Teams-Anlage warten, sichtbar machen */
  function waitInfo(){
    var q=[]; try{ q=store.get("bf_pnew",[])||[] }catch(e){}
    var el=$("pnWait"); if(!el){ el=document.createElement("div"); el.id="pnWait"; el.className="result warn"; var info=$("projInfo"); if(info) info.parentNode.insertBefore(el,info.nextSibling); else return }
    var qn=q.map(function(x){return x.name});
    var loc=(S.projects||[]).filter(function(p){ return S.plist.length&&S.plist.indexOf(p)<0&&qn.indexOf(p)<0&&p!=="Mein Projekt" });
    el.hidden=!q.length&&!loc.length; var h="";
    if(q.length) h+="Noch nicht in Teams angelegt: <b>"+esc(qn.join(", "))+"</b>. BauLog versucht es jede Minute erneut. <button type=\"button\" class=\"small\" id=\"pnWaitGo\">Jetzt versuchen</button>";
    if(loc.length) h+=(h?"<br>":"")+"Nur auf diesem Gerät: "+loc.map(function(p){ return "<b>"+esc(p)+"</b> <button type=\"button\" class=\"small\" data-pnmake=\""+esc(p)+"\">In Teams anlegen</button>" }).join(" ");
    el.innerHTML=h;
  }
  /* Projekt, das nur auf diesem Gerät existiert, in Teams anlegen lassen (Warteschlange, wird jede Minute wiederholt) */
  function pnMake(mk){
    var url=store.get("bf_nurl",""), cfg=getCfg();
    if(!url||!cfg){ toast("Auf diesem Gerät fehlt die Adresse „Projekt in Teams anlegen“ (Einstellungen → Code einfügen)."); return false }
    if(!ovNameOk(mk)){ toast("Der Projektname enthält Zeichen, die Teams nicht erlaubt."); return false }
    var body={key:cfg.key,action:"createProject",name:mk,project:mk,standard:"dent",folders:OV_FOLDERS,fotoOrte:DEFAULT_LOCS,outlook:OV_OUTLOOK};
    var q=pnQueue(); if(!q.some(function(x){return x.name===mk})){ q.push({name:mk,url:url,body:body}); store.set("bf_pnew",q) }
    return true;
  }
  function localOnly(){ var q=pnQueue().map(function(x){return x.name}); return (S.projects||[]).filter(function(p){ return S.plist.length&&S.plist.indexOf(p)<0&&q.indexOf(p)<0&&p!=="Mein Projekt" }) }
  window.pnLocalOnly=localOnly; window.pnMake=pnMake;
  /* nach dem Einfügen eines Codes: Projekte, die bisher nur auf diesem Gerät liegen, anbieten */
  window.pnAfterCode=function(){
    var l=localOnly(); if(!l.length||!store.get("bf_nurl","")) return;
    if(window.confirm("Diese Projekte gibt es bisher nur auf diesem Gerät, nicht in Teams:\n\n"+l.join("\n")+"\n\nJetzt in Teams anlegen (Kanal und Ordner)?")){
      l.forEach(pnMake); toast("Wird in Teams angelegt …"); try{ pnRetry() }catch(x){} setTimeout(waitInfo,300); setTimeout(function(){ try{ refreshList(true) }catch(x){} waitInfo() },15000);
    }
  };
  document.addEventListener("click",function(e){
    var mk=e.target&&e.target.getAttribute&&e.target.getAttribute("data-pnmake");
    if(mk){
      if(!pnMake(mk)) return;
      toast("„"+mk+"“ wird in Teams angelegt …"); try{ pnRetry() }catch(x){} setTimeout(waitInfo,300); setTimeout(function(){ try{ refreshList(true) }catch(x){} waitInfo() },15000); return;
    }
    if(e.target&&e.target.id==="pnWaitGo"){ try{ pnRetry() }catch(x){} toast("Wird erneut versucht …"); setTimeout(waitInfo,4000) } });
  new MutationObserver(function(){ if(!$("projModal").hidden) waitInfo() }).observe($("projModal"),{attributes:true,attributeFilter:["hidden"]});
  setInterval(function(){ if(!$("projModal").hidden) waitInfo() },15000);
})();
