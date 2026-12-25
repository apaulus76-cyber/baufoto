"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 10.2: Menü auf Heute, Projekte, Erfassen, Aufgaben, Senden, Mehr. Umschalter Aufgaben/Termine und Pläne/Grundriss,
   schlanke Kopfzeile, Protokoll mit „Vorschau“ und „Senden“. Alle bisherigen Funktionen bleiben erreichbar. */
(function(){
  var rail=document.getElementById("rail"); if(!rail) return;
  function $id(i){ return document.getElementById(i) }
  function svg(p){ return 'url("data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="black" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+p+'</svg>')+'")' }
  var D='html[data-design="d"] body #rail>';
  var css=document.createElement("style");
  var hide=["schedBtn","navHome","dokBtn","protBtn","notesBtn","plansBtn","floorBtn"], order=["navStart","navProj","navNew","tasksBtn","navSend","navMore"];
  css.textContent='#navNew,#navSend{display:none}'
    +hide.map(function(id){ return D+'#'+id+'#'+id }).join(",")+'{display:none!important}'
    +order.map(function(id,i){ return D+'#'+id+'#'+id+'{display:flex!important;order:'+(i+1)+'}' }).join("")
    +D+'#navNew::before,'+D+'#navSend::before{content:"";flex:none;width:22px;height:22px;background:currentColor;-webkit-mask:var(--ic) center/contain no-repeat;mask:var(--ic) center/contain no-repeat}'
    +'#navNew{--ic:'+svg('<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>')+'}#navSend{--ic:'+svg('<path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/>')+'}'
    /* „Mehr“ zeigt Pläne und Gespräch auch am breiten Bildschirm, weil sie nicht mehr in der Leiste stehen */
    +'html[data-design="d"] body #v6more [data-v6m]{display:block!important}'
    /* Kopfzeile: eine Zeile; „Online“ und „Keine offenen Aufgaben“ sind der Normalfall und brauchen keinen Platz */
    +'@media (max-width:1099px){html[data-design="d"] body #v6pills .pill.p-on:not([data-v6a]),html[data-design="d"] body #v6pills [data-v6a=tasks]:not(.p-bad):not(.p-warn){display:none}}'
    +'@media (min-width:700px){html[data-design="d"] body #v6pills{flex-wrap:nowrap;min-width:0}html[data-design="d"] body #v6pills>*{flex:0 0 auto;white-space:nowrap}}'
    +'#snTabs{display:flex;gap:4px}#snTabs[hidden]{display:none}#snTabs button{width:auto;min-height:36px;padding:0 10px;font-size:14px}#snTabs button[aria-pressed=true]{background:#1e2a3a;color:#fff;border-color:#1e2a3a}'
    +'#snAdd{max-width:420px;width:100%}#snAdd .sngrid{display:grid;grid-template-columns:1fr 1fr;gap:8px}#snAdd button{min-height:56px}#snAdd .wide{grid-column:1/-1;min-height:44px}'
    +'#snModal h3{margin:14px 0 4px;font-size:15px}#snModal h2 small{font-weight:400;opacity:.7;font-size:14px}.snseg{display:flex;gap:6px;margin-bottom:10px}.snseg button{flex:1;min-height:44px}.snseg button[aria-pressed=true]{background:#1e2a3a;color:#fff}'
    +'#snModal input:not([type=checkbox]),#snModal textarea{width:100%;box-sizing:border-box;min-height:44px;font:inherit;padding:6px 8px}'
    +'#snModal label.snrow{display:flex;flex-direction:row;gap:10px;align-items:center;min-height:44px;border-top:1px solid rgba(128,128,128,.2)}.snrow input{width:22px;height:22px;flex:none}.snrow small{display:block;opacity:.65}'
    +'.snph{display:flex;gap:8px;overflow:auto}.snph label{position:relative;flex:none}.snph img{width:88px;height:66px;object-fit:cover;border-radius:6px;display:block}.snph input{position:absolute;top:4px;left:4px;width:22px;height:22px}'
    +'.snlog{display:flex;gap:8px;align-items:center;justify-content:space-between;font-size:13px;padding:4px 0}.snlog button{width:auto}.snacts{flex-wrap:wrap;position:sticky;bottom:-16px;background:var(--surface,#fff);padding:10px 0}'
    +'body.snnoteams :is(#tfBtn,#remBtn,.sn-upl,#protUp){display:none!important}'
    /* Heute: „+ Neu“ steckt jetzt in „Erfassen“ */
    +'html[data-design="d"] body #s3X [data-b4="neu"]:not([data-type]){display:none}'
    /* Termine: selten Genutztes erst unter „Mehr …“ */
    +'body:not(.a10sch) #schTools>:not(#schToday):not(#a10schBtn):not(#schSend){display:none!important}'
    /* Protokoll: zwei Hauptknöpfe, der Rest unter „Mehr …“ */
    +'body:not(.snprot) #protModal :is(#protCheck,#protPrevBtn,#protDl,#protShare,#protPdf){display:none!important}body:not(.snprot) #protModal #a9ph,body:not(.snprot) #protModal label:has(#protPdfWord){display:none!important}';
  document.head.appendChild(css);
  function teams(){ var on=false; try{ on=!!getCfg() }catch(e){} document.body.classList.toggle("snnoteams",!on) }
  teams(); setInterval(teams,3000);

  function mk(id,label){ var b=document.createElement("button"); b.type="button"; b.id=id; b.setAttribute("aria-label",label); b.innerHTML="<span>"+label+"</span>"; rail.appendChild(b); return b }
  mk("navNew","Erfassen"); mk("navSend","Senden");

  /* ---------- Erfassen ---------- */
  var add=document.createElement("div"); add.className="modal"; add.id="snAddM"; add.hidden=true; add.style.zIndex="44";
  add.innerHTML='<div class="sheet" id="snAdd" role="dialog" aria-modal="true" aria-label="Erfassen"><h2 style="margin-top:0">Erfassen</h2><div class="sngrid">'
    +[["cam","Foto"],["note","Notiz"],["task","Aufgabe"],["term","Termin"],["meeting","Besprechung"],["file","PDF / E-Mail ablegen"]].map(function(x){ return '<button type="button" data-add="'+x[0]+'">'+x[1]+'</button>' }).join("")
    +'<button type="button" class="wide" data-add="more">Gerät, Änderung, Projekt …</button><button type="button" class="wide" data-add="close">Schließen</button></div></div>';
  document.body.appendChild(add);
  function proxy(attrs){ var b=document.createElement("button"); b.type="button"; b.hidden=true; Object.keys(attrs).forEach(function(k){ b.setAttribute(k,attrs[k]) }); document.body.appendChild(b); b.click(); b.remove() }
  add.addEventListener("click",function(e){
    var b=e.target.closest("[data-add]"); if(!b){ if(e.target===add) add.hidden=true; return }
    var a=b.getAttribute("data-add"); add.hidden=true;
    if(a==="close") return;
    if(a==="task"||a==="term") proxy({"data-b4":"neu","data-type":a});
    else if(a==="more") proxy({"data-b4":"neu"});
    else if(!S.project) toast("Bitte zuerst ein Projekt wählen.");
    else if(a==="cam"){ v6Go("fotos"); $id("cam").click() }
    else if(a==="note") navCloseAll(function(){ newNote(S.loc||"") });
    else if(a==="meeting") navCloseAll(function(){ newNote("",null,"meeting") });
    else { var f=document.querySelector("[data-eabl]"); if(f) f.click(); else $id("dokBtn").click() }
  });
  $id("navNew").addEventListener("click",function(e){ e.stopPropagation(); add.hidden=false });
  $id("navSend").addEventListener("click",function(e){ e.stopPropagation(); window.sendOpen() });
  var ss=document.createElement("button"); ss.type="button"; ss.id="schSend"; ss.textContent="Senden"; ss.addEventListener("click",function(){ window.sendOpen("gewerk") });
  if($id("schTools")) $id("schTools").appendChild(ss);

  /* ---------- Umschalter in der Kopfzeile ---------- */
  var h1=document.querySelector("header h1"), tabs=document.createElement("div"); tabs.id="snTabs"; tabs.hidden=true;
  h1.parentNode.insertBefore(tabs,h1.nextSibling);
  var PAIRS=[[["tasksBtn","Aufgaben"],["schedBtn","Termine"]],[["plansBtn","Pläne"],["floorBtn","Grundriss"]]];
  tabs.addEventListener("click",function(e){ var b=e.target.closest("[data-go]"); if(!b||b.getAttribute("aria-pressed")==="true") return; var t=$id(b.getAttribute("data-go")); navCloseAll(function(){ t.click() }) });
  function sync(){
    var t=h1.textContent, pair=PAIRS.filter(function(p){ return p.some(function(x){ return x[1]===t||(t==="Terminplan"&&x[0]==="schedBtn") }) })[0];
    var key=pair?t:""; if(tabs.getAttribute("data-k")!==key){ tabs.setAttribute("data-k",key); tabs.hidden=!pair; h1.style.display=pair?"none":"";
      tabs.innerHTML=pair?pair.map(function(x){ return '<button type="button" data-go="'+x[0]+'" aria-pressed="'+(x[1]===t||(t==="Terminplan"&&x[0]==="schedBtn"))+'">'+x[1]+'</button>' }).join(""):"" }
    var sch=$id("tasksBtn"); if(t==="Termine"||t==="Terminplan"){ if(sch.getAttribute("aria-current")!=="page") sch.setAttribute("aria-current","page") }
  }
  new MutationObserver(sync).observe(h1,{childList:true,characterData:true,subtree:true}); setInterval(function(){ if(!document.hidden) sync() },400); sync();

  /* ---------- Protokoll: Vorschau und Senden prüfen selbst ---------- */
  var chk=$id("protCheck");
  if(chk){
    var bar=chk.parentNode;
    function act(label,target,cls){ var b=document.createElement("button"); b.type="button"; b.textContent=label; if(cls) b.className=cls; b.id="sn_"+target;
      b.addEventListener("click",function(){ if(prot.ok){ $id(target).click(); return } protCheck().then(function(){ if(!prot.ok) return;
        if(target==="protPdf"&&protProblems(prot.data).length){ toast("Bitte die Hinweise prüfen. Ein zweiter Tipp auf „Senden“ schickt es trotzdem."); return }
        $id(target).click() }) }); return b }
    var more=document.createElement("button"); more.type="button"; more.id="snProtMore"; more.textContent="Mehr …"; more.setAttribute("aria-expanded","false");
    more.addEventListener("click",function(){ var on=document.body.classList.toggle("snprot"); more.textContent=on?"Weniger":"Mehr …"; more.setAttribute("aria-expanded",String(on)) });
    bar.insertBefore(more,bar.firstChild); bar.insertBefore(act("Senden","protPdf","primary"),bar.firstChild); bar.insertBefore(act("Vorschau","protPrevBtn"),bar.firstChild);
  }
})();
