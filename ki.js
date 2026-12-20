"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Firmen-KI über den eigenen Power-Automate-Flow „BauLog-KI“ (Eingabeaufforderung „BauLog-KI“ im Henry-Schein-Mandanten).
   Anfrage: POST {key, text}  ->  Antwort: {"ok":true,"text":"…"}. Ohne eingetragene Adresse bleibt alles wie bisher (Zwischenablage). */
/* Die Firmen-KI läuft als Fall „ki“ im Flow „BauLog-Kalender“: dieselbe Adresse, kein eigenes Feld nötig */
function kiUrl(){ return store.get("bf_kiurl","")||store.get("bf_calurl","") }
/* Austauschbare KI: jeder Anbieter ist ein Eintrag mit ask(text)->Promise<Text>. Neuer Anbieter (z. B. ChatGPT, sobald die Firma ihn freigibt) = ein weiterer Eintrag,
   der Rest der App ruft nur kiAsk() auf. Bis dahin bleibt „copilot“ der Standard. */
var KI_PROV={
  copilot:{name:"Firmen-Copilot (BauLog-KI)",ready:true,ask:function(text){ return kiFlow("copilot",text) }},
  chatgpt:{name:"ChatGPT (sobald von der Firma freigegeben)",ready:false,ask:function(text){ return kiFlow("chatgpt",text) }}
};
function kiProv(){ var k=store.get("bf_kiprov","copilot"); return KI_PROV[k]&&KI_PROV[k].ready?k:"copilot" }
function kiAsk(text){ return KI_PROV[kiProv()].ask(text) }
function kiFlow(prov,text){
  var c=getCfg(), u=kiUrl(); if(!u) return Promise.reject(new Error("Keine Adresse für „BauLog-KI“ eingetragen."));
  var ctl=window.AbortController?new AbortController():null, to=setTimeout(function(){ if(ctl) ctl.abort() },120000);
  return fetch(u,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({key:c.key,op:"ki",provider:prov,text:String(text).slice(0,60000)}),signal:ctl?ctl.signal:undefined}).then(function(r){
    clearTimeout(to);
    return r.text().then(function(t){ var j=null; try{ j=JSON.parse(t) }catch(e){}
      if(r.status===200&&j&&j.ok&&typeof j.text==="string") return j.text;
      throw new Error(r.status===401?"Schlüssel passt nicht zum Flow (oder der Fall „ki“ fehlt im Kalender-Flow).":r.status===202?"Schlüssel passt nicht zum Flow.":(r.status===400||r.status===502)?"Der KI-Dienst im Flow ist ausgefallen (Status "+r.status+"). Häufigster Grund: das monatliche Copilot-/AI-Builder-Guthaben ist verbraucht. Die Notizen bleiben stehen, die einfache Erkennung ohne KI funktioniert weiter.":"Die KI hat nicht geantwortet (Status "+r.status+")."); });
  },function(e){ clearTimeout(to); throw new Error(e&&e.name==="AbortError"?"Keine Antwort nach 2 Minuten.":"Keine Verbindung zum Flow.") });
}
/* Antwort kann in ```json … ``` stehen: herauslösen */
function kiJson(t){ t=String(t||"").trim(); var m=/```(?:json)?\s*([\s\S]*?)```/i.exec(t); if(m) t=m[1].trim(); var a=t.indexOf("{"),b=t.lastIndexOf("}"); return a>=0&&b>a?t.slice(a,b+1):t }

(function(){
  /* Einstellungen */
  var key=$("cfgKey"), fld=key&&key.closest(".field");
  if(fld){ var d=document.createElement("div"); d.className="field";
    d.innerHTML='<label for="cfgKiUrl">Adresse „BauLog-KI“ (nur falls abweichend, sonst leer lassen)</label><input type="url" id="cfgKiUrl" placeholder="https://…powerplatform.com/…" autocomplete="off" autocapitalize="off" spellcheck="false"><div class="help" style="margin:4px 0 0">Leer lassen: Die Firmen-KI nutzt automatisch die Adresse „BauLog-Kalender“. Ohne beide Adressen bleibt es beim Weg über die Zwischenablage.</div>';
    fld.parentNode.insertBefore(d,fld); $("cfgKiUrl").value=kiUrl() }
  var sv=$("cfgSave"); if(sv) sv.addEventListener("click",function(){ var el=$("cfgKiUrl"); if(!el) return; var u=el.value.trim();
    if(u&&!(typeof urlAllowed!=="function"||urlAllowed(u))){ showResult("bad","Die Adresse des KI-Flows ist nicht erlaubt."); return }
    if(u) store.set("bf_kiurl",u); else store.del("bf_kiurl"); kiBtn() });
  var bt=$("settingsBtn"); if(bt) bt.addEventListener("click",function(){ var el=$("cfgKiUrl"); if(el) el.value=kiUrl() });

  /* Protokoll: Notizen direkt auswerten lassen */
  var pp=$("protPrompt"); if(!pp) return;
  var b=document.createElement("button"); b.type="button"; b.className="small"; b.id="kiProt"; b.textContent="Notizen mit Firmen-KI auswerten";
  pp.parentNode.insertBefore(b,pp);
  var box=document.createElement("div"); box.id="kiBox"; box.hidden=true; box.className="kibox";
  box.innerHTML='<label for="kiNotes">Deine Notizen (Stichpunkte reichen)</label><textarea id="kiNotes" rows="6" placeholder="z. B. Tragschienen Raum 4 fertig, Material Raum 5 fehlt, Meier klärt bis Freitag"></textarea><div class="row"><button type="button" class="primary small" id="kiGo">Auswerten</button><button type="button" class="small" id="kiNo">Abbrechen</button><span class="help" id="kiSt"></span></div>';
  pp.parentNode.parentNode.insertBefore(box,pp.parentNode.nextSibling);
  window.kiBtn=function(){ b.hidden=!kiUrl(); if(!kiUrl()) box.hidden=true };
  kiBtn();
  b.addEventListener("click",function(){ box.hidden=!box.hidden; if(!box.hidden){ var n=$("kiNotes"); if(!n.value) n.value=store.get("bf_kinotes|"+S.project,""); n.focus() } });
  $("kiNo").addEventListener("click",function(){ box.hidden=true });
  $("kiNotes").addEventListener("input",function(){ store.set("bf_kinotes|"+S.project,this.value) });
  $("kiGo").addEventListener("click",function(){
    var n=$("kiNotes").value.trim(), go=this; if(!n){ $("kiSt").textContent="Bitte Notizen eintragen."; return }
    go.disabled=true; $("kiSt").textContent="Die KI wertet aus … (bis zu einer Minute)";
    kiAsk(PROT_PROMPT+tkPromptBlock(S.project)+"\n\nMEINE NOTIZEN\n"+n).then(function(t){
      $("protJson").value=kiJson(t); pf.dirty=false; box.hidden=true; store.del("bf_kinotes|"+S.project); $("kiNotes").value="";
      protCheck(); toast("Die Firmen-KI hat das Formular ausgefüllt. Bitte prüfen, dann ablegen.");
    },function(e){ $("kiSt").textContent=e.message+" Die Notizen bleiben stehen." }).then(function(){ go.disabled=false });
  });

  /* Notiz direkt von der KI auswerten lassen: Text der Notiz -> Protokollformular -> Protokoll öffnen */
  window.kiNote=function(){
    var tx=(typeof ntTextForCopy==="function"&&ntTextForCopy())||""; tx=String(tx).trim();
    if(!tx){ toast("In der Notiz steht noch kein getippter Text. Handschrift kann die KI hier nicht lesen: bitte „Ganze Notiz als Bild kopieren“ nutzen."); return }
    if(!kiUrl()){ toast("Keine KI-Adresse eingetragen (Optionen)."); return }
    var btn=$("bsKi"); if(btn) btn.disabled=true; toast("Die KI wertet die Notiz aus … (bis zu einer Minute)");
    kiAsk(PROT_PROMPT+tkPromptBlock(S.project)+"\n\nMEINE NOTIZEN\n"+tx).then(function(t){
      if(typeof openProt==="function") openProt();
      setTimeout(function(){ $("protJson").value=kiJson(t); pf.dirty=false; protCheck(); toast("Die KI hat das Protokoll ausgefüllt. Bitte prüfen.") },400);
    },function(e){ toast(e.message) }).then(function(){ if(btn) btn.disabled=false });
  };
  /* Auswahl des Anbieters in den Einstellungen */
  var kf=$("cfgKiUrl"), kfl=kf&&kf.closest(".field");
  if(kfl){ var pd=document.createElement("div"); pd.className="field";
    pd.innerHTML='<label for="cfgKiProv">KI-Anbieter</label><select id="cfgKiProv">'+Object.keys(KI_PROV).map(function(k){ return '<option value="'+k+'"'+(KI_PROV[k].ready?"":" disabled")+'>'+KI_PROV[k].name+'</option>' }).join("")+'</select>';
    kfl.parentNode.insertBefore(pd,kfl); $("cfgKiProv").value=kiProv();
    $("cfgKiProv").addEventListener("change",function(){ store.set("bf_kiprov",this.value) }) }
})();
