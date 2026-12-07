"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 7.4d: Auf dem Handy lag „Dokumente“ nur im Menü „Mehr“ am rechten Rand der Leiste und war leicht zu übersehen.
   Jetzt gibt es auf der Startseite zusätzlich einen großen Knopf „Dokumente“ (öffnet dieselbe Ansicht mit gelöschten Dokumenten/Plänen).
   Abschalten: localStorage bf_dkstartoff = true. */
(function(){
  if(typeof v6Start!=="function") return;
  function off(){ return store.get("bf_dkstartoff",false)===true }
  function paint(){
    var old=document.getElementById("dkStartBtn"); if(off()){ if(old) old.remove(); return }
    var t=document.querySelector('#startView [data-v6a="task"]'); if(!t||!t.parentNode) return;
    if(old&&old.parentNode===t.parentNode) return; if(old) old.remove();
    var b=document.createElement("button"); b.type="button"; b.id="dkStartBtn"; b.className="v6-big"; b.textContent="Dokumente"; b.style.setProperty("--ic","var(--i-docs)");
    t.parentNode.insertBefore(b,t.nextSibling);
  }
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("#dkStartBtn"); if(!b) return; e.preventDefault(); e.stopPropagation();
    if(!S.project){ toast("Bitte zuerst ein Projekt wählen."); return }
    var d=document.getElementById("dokBtn"); if(d) d.click(); else if(typeof dkOpen==="function") dkOpen();
  },true);
  /* Kopfzeile: Pille „Dokumente“ neben „Mappe“ (immer sichtbar) */
  if(typeof v6Pills==="function"){ var vp=v6Pills; v6Pills=function(){ vp(); try{ var el=document.getElementById("v6pills"); if(!el) return; var b=document.getElementById("dkPill");
    if(off()){ if(b) b.remove(); return }
    if(!b){ b=document.createElement("button"); b.type="button"; b.id="dkPill"; b.className="pill"; b.textContent="Dokumente"; b.setAttribute("data-dkgo","1") }
    if(b.parentNode!==el) el.insertBefore(b,document.getElementById("mpPill")||null) }catch(e){} }; try{ v6Pills() }catch(e){} }
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("#dkPill"); if(!b) return; e.preventDefault(); e.stopPropagation();
    if(!S.project){ toast("Bitte zuerst ein Projekt wählen."); return }
    var d=document.getElementById("dokBtn"); if(d) d.click(); else if(typeof dkOpen==="function") dkOpen();
  },true);
  var o=window.v6Start; window.v6Start=v6Start=function(){ var r=o.apply(this,arguments); setTimeout(function(){ try{ paint() }catch(e){} },0); return r };
  setTimeout(function(){ try{ paint() }catch(e){} },1200);
})();
