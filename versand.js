"use strict";
/* BauLog: Protokoll mit einem Tipp verschicken. „Teilen / Mail“ baut die Word-Datei und öffnet auf dem iPad das Teilen-Blatt
   (Mail, Outlook, Teams, AirDrop). Wo Teilen nicht geht, wird die Datei geladen und ein Mailentwurf mit Betreff und Text geöffnet.
   Empfänger merkt sich die App je Projekt nur auf diesem Gerät. */
(function(){
  var acts=document.querySelector("#protDl"); if(!acts) return;
  function key(){ return "bf_protto|"+(S.project||"") }
  var b=document.createElement("button"); b.type="button"; b.id="protShare"; b.disabled=true; b.textContent="Teilen / Mail";
  acts.parentNode.insertBefore(b,acts.nextSibling);
  var row=document.createElement("div"); row.className="field"; row.id="protToRow";
  row.innerHTML='<label for="protTo" class="sub">Empfänger für „Teilen / Mail“ (optional, mit Komma getrennt; bleibt auf diesem Gerät)</label><input id="protTo" type="email" multiple inputmode="email" autocomplete="off" placeholder="name@firma.de, name2@firma.de">';
  acts.parentNode.parentNode.insertBefore(row,acts.parentNode);
  var old=window.protBtns;
  window.protBtns=function(){ var r=old.apply(this,arguments); b.disabled=!prot.ok; return r };
  var oo=window.openProt;
  window.openProt=function(){ var r=oo.apply(this,arguments); var t=document.getElementById("protTo"); if(t) t.value=store.get(key(),"")||""; return r };
  document.getElementById("protTo").addEventListener("change",function(){ store.set(key(),this.value.trim()) });
  function subject(){ return "Baustellenprotokoll "+(prot.nr?"P"+prot.nr+" ":"")+"– "+S.project }
  /* M18: Anschreiben mit Kurzzusammenfassung, nur aus den Protokolldaten (nichts dazuerfunden). Wird nie automatisch gesendet.
     Schalter bf_mailtxtoff=true -> alter Kurztext. */
  function txtOff(){ return store.get("bf_mailtxtoff",false)===true }
  function oneLine(x,n){ x=String(x||"").replace(/\s+/g," ").trim(); return x.length>n?x.slice(0,n-1)+"…":x }
  function summary(d){
    var L=[], off=(d.punkte||[]).filter(function(p){ return !/erledigt|abgeschlossen|fertig/i.test(p.status||"") }), au=(d.aufgaben||[]).filter(function(a){ return !/erledigt/i.test(a.status||"") });
    if(d.bautenstand) L.push("Bautenstand: "+oneLine(d.bautenstand,300));
    if(d.punkte&&d.punkte.length) L.push("Besprochen wurden "+d.punkte.length+" Punkte, davon "+off.length+" noch offen.");
    off.slice(0,5).forEach(function(p){ L.push("- "+oneLine(p.thema||p.inhalt,110)+(p.verantwortlich?" ("+p.verantwortlich+(p.bis?", bis "+p.bis:"")+")":(p.bis?" (bis "+p.bis+")":""))) });
    if(off.length>5) L.push("- … und "+(off.length-5)+" weitere, siehe Protokoll.");
    if(au.length){ L.push("Aufgaben:"); au.slice(0,5).forEach(function(a){ L.push("- "+oneLine(a.was,110)+(a.wer?" – "+a.wer:"")+(a.bis?", bis "+a.bis:"")) }); if(au.length>5) L.push("- … und "+(au.length-5)+" weitere, siehe Protokoll.") }
    if(d.naechster_termin) L.push("Nächster Termin: "+oneLine(d.naechster_termin,120));
    return L.join("\n");
  }
  function autoBody(){ var d=prot.data||{}; if(txtOff()) return "Hallo,\n\nanbei das Baustellenprotokoll"+(d.datum?" vom "+d.datum:"")+" zum Projekt "+S.project+".\n\nViele Grüße";
    var sm=summary(d); return "Guten Tag,\n\nanbei das Protokoll"+(d.datum?" der Besprechung vom "+d.datum:"")+" zum Projekt "+S.project+" (Anhang: "+(prot.name||"Protokoll")+")."+(sm?"\n\nKurz zusammengefasst:\n"+sm:"")+"\n\nBei Rückfragen oder Korrekturen bitte kurz melden.\n\nViele Grüße" }
  var mt=document.createElement("div"); mt.className="field"; mt.id="protMailRow";
  mt.innerHTML='<label for="protMailTxt" class="sub">Anschreiben (aus dem Protokoll vorbereitet, hier änderbar – wird nicht automatisch gesendet)</label><textarea id="protMailTxt" rows="8" style="width:100%;font:inherit"></textarea>';
  if(!txtOff()) row.parentNode.insertBefore(mt,row.nextSibling);
  var mtDirty=false; mt.querySelector("textarea").addEventListener("input",function(){ mtDirty=true });
  function fill(){ var t=document.getElementById("protMailTxt"); if(!t||!prot.ok||mtDirty) return; t.value=autoBody() }
  var old2=window.protBtns; window.protBtns=function(){ var r=old2.apply(this,arguments); fill(); return r };
  var oo2=window.openProt; window.openProt=function(){ mtDirty=false; var r=oo2.apply(this,arguments); var t=document.getElementById("protMailTxt"); if(t) t.value=""; return r };
  function body(){ var t=document.getElementById("protMailTxt"); return (!txtOff()&&t&&t.value.trim())?t.value:autoBody() }
  function after(){
    var c=0; try{ c=tkFromProtocol(S.project,tkProtItems(prot.data,S.project),prot.name); protTkInfo() }catch(e){}
    protMsg("Protokoll „"+esc(prot.name)+"“ bereitgestellt. Es ist noch nicht in Teams abgelegt."+(c?" "+c+" Aufgabe(n) übernommen.":""),"ok");
  }
  b.addEventListener("click",function(){
    if(!prot.ok) return; var to=document.getElementById("protTo").value.trim(); store.set(key(),to);
    b.disabled=true; protMsg("Erstelle Word-Datei …");
    protBuild().then(function(bl){
      var file=null; try{ file=new File([bl],prot.name,{type:bl.type}) }catch(e){}
      if(file&&navigator.canShare&&navigator.canShare({files:[file]})&&navigator.share){
        return navigator.share({files:[file],title:subject(),text:body()}).then(after,function(e){ if(e&&e.name==="AbortError"){ protMsg("Teilen abgebrochen."); return } throw e });
      }
      return deliver(bl,prot.name,bl.type).then(function(){
        var u="mailto:"+encodeURIComponent(to).replace(/%2C/gi,",").replace(/%40/g,"@")+"?subject="+encodeURIComponent(subject())+"&body="+encodeURIComponent(body()+"\n\n(Bitte die geladene Datei „"+prot.name+"“ anhängen.)");
        window.location.href=u; after();
      });
    }).catch(function(e){ protMsg("Fehler: "+esc(e&&e.message||"unbekannt"),"bad") }).then(function(){ protBtns() });
  });
})();
