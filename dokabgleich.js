"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 7.4b: Dokumente bleiben auf allen Geräten gleich.
   Bisher wurde die Dokumentliste beim Öffnen nicht mit Teams abgeglichen und nach einem Abgleich im Hintergrund nicht neu gezeichnet.
   Ein auf einem Gerät gelöschtes Dokument (und damit der Bereich „Gelöschte Dokumente“ mit „Wiederherstellen“) erschien deshalb auf anderen
   Geräten erst viel später. Jetzt: Beim Öffnen von „Dokumente“ wird sofort abgeglichen, und jede Änderung von einem anderen Gerät
   zeichnet die offene Dokumentansicht neu. Es werden keine Daten verändert. Abschalten: localStorage bf_dkabgoff = true. */
(function(){
  if(typeof dkOpen!=="function"||typeof dkRender!=="function"||typeof tkSync!=="function") return;
  function off(){ return store.get("bf_dkabgoff",false)===true }
  function vis(){ var e=document.getElementById("doks"); return !!e&&!e.hidden }
  function pull(){ try{ if(!off()&&S.project&&online()){ var pr=S.project; Promise.resolve(tkSync(false)).then(function(){ if(vis()&&S.project===pr) dkRender() },function(){}) } }catch(e){} }
  var o=window.dkOpen; window.dkOpen=dkOpen=function(){ var r=o.apply(this,arguments); pull(); return r };
  var b=document.getElementById("dokBtn"); if(b) b.addEventListener("click",function(){ setTimeout(function(){ if(vis()) pull() },0) });   /* Knopf nutzt die ursprüngliche Funktion direkt */
  window.addEventListener("bf-remote",function(){ try{ if(!off()&&vis()) dkRender() }catch(e){} });
})();
