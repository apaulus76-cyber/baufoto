"use strict";
/* M23: Knopf „Transkript einfügen“ in der Notiz (Bereich „Text zur Seite“).
   Gedacht für Transkripte aus Teams oder Sprachmemos: Text einfügen (oder aus der Zwischenablage holen), die App hängt ihn
   unverändert als markierten Block an den Notiztext. Danach läuft der bekannte Weg: „Text + Anweisung kopieren“ → Copilot →
   Protokoll → Prüfansicht mit Quellzeilen. Es wird nichts ausgewertet, ergänzt oder gesendet. Schalter: bf_transkriptoff=true. */
(function(){
  if(store.get("bf_transkriptoff",false)===true) return;
  var anchor=document.getElementById("ntDict"); if(!anchor||!document.getElementById("ntText")) return;
  var b=document.createElement("button"); b.type="button"; b.id="ntTranskript"; b.className="small"; b.textContent="Transkript einfügen"; anchor.parentNode.insertBefore(b,anchor.nextSibling);
  function close(){ var d=document.getElementById("trDlg"); if(d) d.remove() }
  function clean(t){ return String(t||"").replace(/\r\n?/g,"\n").replace(/[ \t]+\n/g,"\n").replace(/\n{3,}/g,"\n\n").trim() }
  function block(title,txt){ var d=new Date().toLocaleDateString("de-DE"); return "TRANSKRIPT"+(title?" – "+title:"")+" ("+d+"), unverändert eingefügt:\n"+txt+"\n--- Ende Transkript ---" }
  window.trBlock=block; window.trClean=clean;
  function open(){
    close(); var el=document.createElement("div"); el.id="trDlg"; el.style.cssText="position:fixed;inset:0;z-index:9300;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:10px";
    el.innerHTML='<div role="dialog" aria-label="Transkript einfügen" style="background:var(--surface,#fff);width:100%;max-width:640px;max-height:94vh;overflow:auto;border-radius:14px;padding:14px">'
      +'<h2 style="margin:0 0 6px;font-size:18px">Transkript einfügen</h2>'
      +'<div class="sub">Text aus Teams oder Sprachmemos hier einfügen. Er wird unverändert an den Notiztext angehängt, nichts wird gekürzt oder ergänzt.</div>'
      +'<label for="trT" class="sub" style="display:block;margin-top:8px">Titel (optional), z. B. „Baubesprechung Praxis X“</label><input id="trT" type="text" maxlength="120" style="width:100%;min-height:44px;font:inherit">'
      +'<label for="trX" class="sub" style="display:block;margin-top:8px">Transkript</label><textarea id="trX" rows="10" style="width:100%;font:inherit" placeholder="Hier einfügen (lange drücken → Einsetzen)"></textarea>'
      +'<div id="trI" class="sub" style="margin-top:4px">Noch nichts eingefügt.</div>'
      +'<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button type="button" class="small" data-tr="clip">Aus Zwischenablage holen</button><button type="button" class="small primary" data-tr="ok">Übernehmen</button><button type="button" class="small" data-tr="x">Abbrechen</button></div></div>';
    document.body.appendChild(el); document.getElementById("trX").focus();
  }
  function info(){ var t=document.getElementById("trX"), i=document.getElementById("trI"); if(!t||!i) return; var n=clean(t.value); i.textContent=n?(n.length+" Zeichen, "+n.split("\n").length+" Zeilen"+(n.length>60000?". Sehr lang: besser in zwei Teilen übernehmen, sonst nimmt Copilot es eventuell nicht komplett auf.":"")):"Noch nichts eingefügt." }
  b.addEventListener("click",function(){ if(!nt.n){ return } open() });
  document.addEventListener("input",function(e){ if(e.target&&e.target.id==="trX") info() });
  document.addEventListener("click",function(e){
    var x=e.target.closest&&e.target.closest("#trDlg [data-tr]"); if(!x) return; var a=x.getAttribute("data-tr");
    if(a==="x") close();
    else if(a==="clip"){ if(navigator.clipboard&&navigator.clipboard.readText) navigator.clipboard.readText().then(function(t){ document.getElementById("trX").value=t||""; info() },function(){ var i=document.getElementById("trI"); if(i) i.textContent="Zugriff auf die Zwischenablage nicht erlaubt. Bitte im Textfeld lange drücken und „Einsetzen“ wählen." }); else { var i=document.getElementById("trI"); if(i) i.textContent="Bitte im Textfeld lange drücken und „Einsetzen“ wählen." } }
    else if(a==="ok"){
      var txt=clean(document.getElementById("trX").value); if(!txt){ var i2=document.getElementById("trI"); if(i2) i2.textContent="Es ist noch nichts eingefügt."; return }
      var ta=document.getElementById("ntText"), v=ta.value; ta.value=(v?v.replace(/\s+$/,"")+"\n\n":"")+block(document.getElementById("trT").value.trim(),txt);
      ta.dispatchEvent(new Event("input",{bubbles:true})); var cop=document.getElementById("ntCop"); if(cop) cop.open=true; close();
      try{ ntInfoMsg("Transkript übernommen ("+txt.length+" Zeichen). Weiter mit „Text + Anweisung kopieren“, in Copilot einfügen, Antwort im Protokoll einfügen und prüfen.") }catch(err){}
    }
  });
})();
