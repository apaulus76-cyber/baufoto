"use strict";
/* M28: Seitenleiste (links) verschwindet nicht mehr dauerhaft.
   Ursache: Die Leiste wird per CSS ausgeblendet, solange Plan-, Foto-, Grundriss- oder Notiz-Editor „offen“ ist. Bleibt so ein Fenster
   unsichtbar offen (nicht als hidden markiert), kam die Leiste nicht zurück.
   - Ist kein Editor sichtbar, wird die Leiste erzwungen eingeblendet.
   - Ist die Leiste wegen eines sichtbaren Editors weg, erscheint am linken Rand ein kleiner Knopf „☰“, der sie vorübergehend zeigt.
   Es wird nichts geschlossen oder gelöscht. Schalter: bf_leisteoff=true. */
(function(){
  if(store.get("bf_leisteoff",false)===true) return;
  var rail=document.getElementById("rail"); if(!rail) return;
  var css=document.createElement("style"); css.textContent="html.bf-rail #rail{display:flex !important}html.bf-rail-peek #rail{display:flex !important;z-index:9000;box-shadow:4px 0 18px rgba(0,0,0,.45)}#bfTab{position:fixed;left:0;top:45%;z-index:8000;width:30px;height:60px;border:0;border-radius:0 12px 12px 0;background:#1F2A37;color:#fff;font-size:18px;opacity:.85;display:none}html.bf-tab #bfTab{display:block}";
  document.head.appendChild(css);
  var tab=document.createElement("button"); tab.type="button"; tab.id="bfTab"; tab.setAttribute("aria-label","Menü zeigen"); tab.textContent="☰"; document.body.appendChild(tab);
  var root=document.documentElement;
  function shown(id){ var e=document.getElementById(id); if(!e||e.hidden) return false; var r=e.getBoundingClientRect(), cs=getComputedStyle(e); return r.width>20&&r.height>20&&cs.display!=="none"&&cs.visibility!=="hidden" }
  function wide(){ return getComputedStyle(rail).position==="fixed" }
  function check(){
    try{
      if(!wide()){ root.classList.remove("bf-rail","bf-tab"); return }
      var full=shown("planView")||shown("editor")||shown("floorView")||shown("noteEd");
      var vis=rail.getBoundingClientRect().width>20&&getComputedStyle(rail).display!=="none";
      if(!full){ root.classList.add("bf-rail"); root.classList.remove("bf-tab","bf-rail-peek") }
      else { root.classList.remove("bf-rail"); if(!vis&&!root.classList.contains("bf-rail-peek")) root.classList.add("bf-tab"); else if(vis&&!root.classList.contains("bf-rail-peek")) root.classList.remove("bf-tab") }
    }catch(e){}
  }
  tab.addEventListener("click",function(){ root.classList.add("bf-rail-peek"); root.classList.remove("bf-tab") });
  rail.addEventListener("click",function(){ setTimeout(function(){ root.classList.remove("bf-rail-peek"); check() },50) });
  document.addEventListener("pointerdown",function(e){ if(root.classList.contains("bf-rail-peek")&&!(e.target.closest&&e.target.closest("#rail"))){ root.classList.remove("bf-rail-peek"); setTimeout(check,50) } },true);
  new MutationObserver(function(){ setTimeout(check,30) }).observe(document.body,{subtree:true,attributes:true,attributeFilter:["hidden","class","style"]});
  window.addEventListener("resize",check); document.addEventListener("visibilitychange",check); setInterval(check,2000); setTimeout(check,500);
  window.leisteCheck=check;
})();
