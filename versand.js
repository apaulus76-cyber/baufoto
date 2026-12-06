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
  function body(){ var d=prot.data||{}; return "Hallo,\n\nanbei das Baustellenprotokoll"+(d.datum?" vom "+d.datum:"")+" zum Projekt "+S.project+".\n\nViele Grüße" }
  function after(){
    var c=0; try{ c=tkFromProtocol(S.project,prot.data.aufgaben,prot.name); protTkInfo() }catch(e){}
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
