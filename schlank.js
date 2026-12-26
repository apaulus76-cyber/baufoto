"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 10.3: „Senden“ im Menü, schlanke Kopfzeile, Termine und Protokoll mit wenigen Hauptknöpfen. */
(function(){
  var rail=document.getElementById("rail"); if(!rail) return;
  function $id(i){ return document.getElementById(i) }
  function svg(p){ return 'url("data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="black" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+p+'</svg>')+'")' }
  var D='html[data-design="d"] body #rail>';
  var css=document.createElement("style");
  css.textContent='#navSend{display:none}'
    +D+'#navSend#navSend{display:flex!important;order:11}'
    +D+'#navSend::before{content:"";flex:none;width:22px;height:22px;background:currentColor;-webkit-mask:var(--ic) center/contain no-repeat;mask:var(--ic) center/contain no-repeat}'
    +'#navSend{--ic:'+svg('<path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/>')+'}'
    /* Kopfzeile: eine Zeile; „Online“ und „Keine offenen Aufgaben“ sind der Normalfall und brauchen keinen Platz */
    +'@media (max-width:1099px){html[data-design="d"] body #v6pills .pill.p-on:not([data-v6a]),html[data-design="d"] body #v6pills [data-v6a=tasks]:not(.p-bad):not(.p-warn){display:none}}'
    +'@media (min-width:700px){html[data-design="d"] body #v6pills{flex-wrap:nowrap;min-width:0}html[data-design="d"] body #v6pills>*{flex:0 0 auto;white-space:nowrap}'
    /* Läuft die Zeit, weicht der Projektname, nicht die Statusfelder (sonst liegen sie übereinander) */
    +'html[data-design="d"] body header .wrap #v6pills{flex-shrink:0}html[data-design="d"] body header .wrap>.row{min-width:0;flex:0 1 auto;overflow:hidden}html[data-design="d"] body header .wrap #projBtn{min-width:0;flex:1 1 40px}}'
    +'#snModal h3{margin:14px 0 4px;font-size:15px}#snModal h2 small{font-weight:400;opacity:.7;font-size:14px}.snseg{display:flex;gap:6px;margin-bottom:10px}.snseg button{flex:1;min-height:44px}.snseg button[aria-pressed=true]{background:#1e2a3a;color:#fff}'
    +'#snModal input:not([type=checkbox]),#snModal textarea{width:100%;box-sizing:border-box;min-height:44px;font:inherit;padding:6px 8px}'
    +'#snModal label.snrow{display:flex;flex-direction:row;gap:10px;align-items:center;min-height:44px;border-top:1px solid rgba(128,128,128,.2)}.snrow input{width:22px;height:22px;flex:none}.snrow small{display:block;opacity:.65}'
    +'.snph{display:flex;gap:8px;overflow:auto}.snph label{position:relative;flex:none}.snph img{width:88px;height:66px;object-fit:cover;border-radius:6px;display:block}.snph input{position:absolute;top:4px;left:4px;width:22px;height:22px}'
    +'.snlog{display:flex;gap:8px;align-items:center;justify-content:space-between;font-size:13px;padding:4px 0}.snlog button{width:auto}.snacts{flex-wrap:wrap;position:sticky;bottom:-16px;background:var(--surface,#fff);padding:10px 0}'
    +'body.snnoteams :is(#tfBtn,#remBtn,.sn-upl,#protUp){display:none!important}'
    /* Termine: selten Genutztes erst unter „Mehr …“ */
    +'body:not(.a10sch) #schTools>:not(#schToday):not(#a10schBtn):not(#schSend){display:none!important}'
    /* Protokoll: zwei Hauptknöpfe, der Rest unter „Mehr …“ */
    +'body:not(.snprot) #protModal :is(#protCheck,#protPrevBtn,#protDl,#protShare,#protPdf){display:none!important}body:not(.snprot) #protModal #a9ph,body:not(.snprot) #protModal label:has(#protPdfWord){display:none!important}';
  document.head.appendChild(css);
  function teams(){ var on=false; try{ on=!!getCfg() }catch(e){} document.body.classList.toggle("snnoteams",!on) }
  teams(); setInterval(teams,3000);

  function mk(id,label){ var b=document.createElement("button"); b.type="button"; b.id=id; b.setAttribute("aria-label",label); b.innerHTML="<span>"+label+"</span>"; rail.appendChild(b); return b }
  mk("navSend","Senden");

  $id("navSend").addEventListener("click",function(e){ e.stopPropagation(); window.sendOpen() });
  var ss=document.createElement("button"); ss.type="button"; ss.id="schSend"; ss.textContent="Senden"; ss.addEventListener("click",function(){ window.sendOpen("gewerk") });
  if($id("schTools")) $id("schTools").appendChild(ss);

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

/* 10.4: „Arbeitest du gerade am Projekt?“ erscheint nur noch auf „Heute“, nie über Fotos, Plänen oder Terminen. */
(function(){
  if(typeof window.ztOffer!=="function") return;
  var orig=window.ztOffer, wait=null;
  window.ztOffer=function(pr,why){ wait={pr:pr,why:why,t:Date.now()} };
  function heute(){ var n=document.getElementById("navStart"); return !!n&&n.getAttribute("aria-current")==="page"&&!document.getElementById("sqSheet") }
  setInterval(function(){
    var a=document.getElementById("ztAsk");
    if(!heute()){ if(a) a.hidden=true; return }
    if(wait){ var w=wait; wait=null; if(Date.now()-w.t<8*36e5) orig(w.pr,w.why) }
  },700);
})();

/* 10.6: Auf dem Handy werden die Namen im Menü nicht mehr abgeschnitten. */
(function(){ var c=document.createElement("style");
  c.textContent='@media (max-width:699px){#rail button{padding-left:0!important;padding-right:0!important;min-width:0}#rail button,#rail button *{font-size:9.5px!important;letter-spacing:-.4px;overflow:visible!important;text-overflow:clip!important}}';
  document.head.appendChild(c);
})();

/* 10.7: eine Kopfzeile, „Protokoll“ als ein Eintrag, am Handy Leiste unten, Warnungen einzeilig, Stift nur bei Fotos und Plänen. */
(function(){
  var rail=document.getElementById("rail"); if(!rail) return;
  function $id(i){ return document.getElementById(i) }
  var D='html[data-design="d"] ';
  /* ---- Menü am Handy: Heute, Fotos, Aufgaben, Pläne, Mehr ---- */
  var low=["navProj","schedBtn","dokBtn","navSend"], NAMES={navProj:"Projekte",schedBtn:"Termine",dokBtn:"Dokumente",navSend:"Senden"};
  function menu(){
    if(typeof V6_MORE==="undefined") return;
    for(var i=V6_MORE.length-1;i>=0;i--) if(V6_MORE[i][0]==="protBtn"||low.indexOf(V6_MORE[i][0])>=0) V6_MORE.splice(i,1);
    V6_MORE.forEach(function(m){ if(m[0]==="notesBtn") m[1]="Protokoll" });
    low.slice().reverse().forEach(function(id){ if($id(id)) V6_MORE.unshift([id,NAMES[id],{navProj:"--i-proj",schedBtn:"--i-sched",dokBtn:"--i-plans",navSend:"--i-chat"}[id]]) });
    var s=document.querySelector("#notesBtn span"); if(s) s.textContent="Protokoll"; $id("notesBtn").setAttribute("aria-label","Protokoll");
    if(typeof V6_TITLE!=="undefined") V6_TITLE.notesBtn="Protokoll";
  }
  menu(); setTimeout(menu,900);
  var c=document.createElement("style");
  c.textContent=D+'body #rail>#protBtn{display:none!important}#v6more [data-v6m=protBtn]{display:none!important}'
    +'@media (min-width:700px){'+low.map(function(i){ return '#v6more [data-v6m='+i+']' }).join(",")+'{display:none!important}}'
    +'@media (max-width:699px){'
      +low.map(function(i){ return D+'body #rail>#'+i+'#'+i }).join(",")+'{display:none!important}'
      +D+'body #rail>#plansBtn#plansBtn{display:flex!important;order:6}'+D+'body #rail>#navMore{order:20}'
      +D+'header{position:static!important;z-index:auto!important;transform:none!important;backdrop-filter:none!important}'
      +D+'body #rail{position:fixed!important;left:0!important;right:0!important;bottom:0!important;top:auto!important;margin:0!important;z-index:55!important;padding-bottom:env(safe-area-inset-bottom)!important;border-radius:0!important}'
      +D+'body{padding-bottom:76px!important}'
      +D+'body:has(#plansBtn[aria-current=page]) #rail>#navMore#navMore{background:transparent!important;box-shadow:none!important}'
      +D+':is(#tasks,#plans,#notes,#floors,#sched,#doks,#protModal,#planView){bottom:calc(64px + env(safe-area-inset-bottom))!important}'
      /* Auch die Eingabe-Fenster enden über der unteren Leiste, sonst liegen „Schließen“ und „Speichern“ dahinter */
      +D+'body .modal{bottom:calc(64px + env(safe-area-inset-bottom))!important}'
      +D+'body #ztAsk{bottom:calc(72px + env(safe-area-inset-bottom))!important}'
      +D+'#v6more{top:auto!important;bottom:calc(70px + env(safe-area-inset-bottom))!important}'
      +D+'body #rail>#navStart{order:1}'+D+'body #rail>#navHome{order:2}'+D+'body #rail>#tasksBtn{order:3}'
      +'#rail button,#rail button *{font-size:11px!important;letter-spacing:0!important}'
    +'}'
    /* Kopfzeile: „Schließen“ und der wiederholte Titel entfallen, das Menü reicht */
    +D+':is(#plans,#notes,#floors,#sched,#doks) .edtop>:is(#plClose,#notesClose,#flClose,#schClose,#dkClose){display:none!important}'
    +'@media (min-width:700px){'+D+':is(#plans,#notes,#floors,#sched,#doks) .edtop>strong{display:none!important}}'
    +D+':is(#plans,#notes,#floors,#sched,#doks) .edtop{justify-content:flex-end!important;gap:8px;padding-right:56px}'
    +D+'#tkClose{display:none!important}'
    +'#hdAct{display:flex;gap:6px;align-items:center;flex-wrap:nowrap}#hdAct>*{width:auto;white-space:nowrap}.edtop.hdmoved{display:none!important}'
    /* Warnungen: eine Zeile, antippen zeigt alles */
    +'#alerts>*:not(.open){white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis;cursor:pointer;padding-top:6px!important;padding-bottom:6px!important}#alerts>*:not(.open)::after{content:""}'
    +'body:not(:has(#navHome[aria-current=page],#plansBtn[aria-current=page])) #nbFab{display:none!important}'
    +'#pvCat .a9lbl{flex:none;white-space:nowrap}#pvCat{flex-wrap:wrap}';
  document.head.appendChild(c);
  var al=$id("alerts"); if(al) al.addEventListener("click",function(e){ if(e.target.closest("button,a")) return; var x=e.target; while(x&&x.parentNode!==al) x=x.parentNode; if(x) x.classList.toggle("open") });
  /* ---- ab Tablet: Knöpfe der Ansicht wandern in die obere Zeile ---- */
  var host=document.createElement("div"); host.id="hdAct"; var at=$id("v6pills"), moved=[], cur=null;
  var IDS=["plans","notes","floors","sched","doks"];
  function back(){ moved.forEach(function(m){ m.from.appendChild(m.el) }); moved=[]; if(cur){ var t=cur.querySelector(".edtop"); if(t) t.classList.remove("hdmoved") } host.remove() }
  /* Kein Platz in der oberen Zeile: Knöpfe bleiben in ihrer eigenen Zeile */
  function eng(){
    var r=0; [].forEach.call(host.children,function(e){ r=Math.max(r,e.getBoundingClientRect().right) });
    var l=at.getBoundingClientRect().left; [].forEach.call(at.children,function(e){ var q=e.getBoundingClientRect(); if(q.width) l=Math.min(l,q.left) });
    return r>0&&(host.scrollWidth>host.clientWidth+1||r>l+1);
  }
  function place(){
    at=$id("v6pills"); if(!at) return;
    var open=null; if(window.innerWidth>=900) IDS.forEach(function(i){ var e=$id(i); if(e&&!e.hidden) open=e });
    if(open===cur){ if(moved.length&&eng()) back(); return }
    back(); cur=open; if(!open) return;
    var top=open.querySelector(".edtop"); if(!top) return;
    at.parentNode.insertBefore(host,at);
    [].slice.call(top.children).forEach(function(el){ if(el.tagName==="STRONG"||/Close$/.test(el.id)) return; moved.push({el:el,from:top}); host.appendChild(el) });
    top.classList.add("hdmoved");
    if(eng()) back();
  }
  setInterval(function(){ var m=$id("navMore"); if(m&&window.innerWidth<700&&$id("plansBtn").getAttribute("aria-current")==="page") m.removeAttribute("aria-current") },400);
  setInterval(place,250); window.addEventListener("resize",function(){ back(); cur=null; place() });
})();
