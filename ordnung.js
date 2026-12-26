"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 9.0: Menü mit sieben Einträgen, Kalendertermine im Balkenplan, Mein Profil, Neues Projekt, Überschrift bei IT. Ändert keine vorhandenen Daten. */
(function(){
  if(typeof v6Start!=="function"||!window.s3api) return;
  var A=window.s3api;
  function byId(x){ return document.getElementById(x) }
  function v(x){ return esc(x==null?"":String(x)) }

  /* ---------- Neues Projekt ---------- */
  /* 9.5: „Neues Projekt“ öffnet gleich das Formular statt der Projektauswahl mit Hinweis */
  window.newProject=function(){
    var m=byId("projModal"), bt=byId("projBtn"), go=byId("projNew"); if(!m||!bt||!go) return;
    bt.click(); m.classList.add("a9neu"); go.click();
    var h=m.querySelector("h2"), y=byId("projNewYes"); h.textContent="Neues Projekt"; y.setAttribute("data-a9t",y.textContent); y.textContent="Anlegen";
    setTimeout(function(){
      var i=byId("projInfo"); i.removeAttribute("data-msg"); i.textContent="";
      if(byId("kdBox")){ byId("projNewWarn").textContent=""; byId("kdPrj").focus() } else m.classList.remove("a9neu");
    },30);
  };
  (function(){
    var m=byId("projModal"); if(!m) return;
    new MutationObserver(function(){
      if(!m.hidden||!m.classList.contains("a9neu")) return;
      m.classList.remove("a9neu"); m.querySelector("h2").textContent="Projekt wählen"; var y=byId("projNewYes"); y.textContent=y.getAttribute("data-a9t")||y.textContent;
    }).observe(m,{attributes:true,attributeFilter:["hidden"]});
    byId("projNewNo").addEventListener("click",function(){ if(m.classList.contains("a9neu")) m.hidden=true });
    var st=document.createElement("style"); st.textContent=
      '#projModal.a9neu #projSearch,#projModal.a9neu #projList,#projModal.a9neu #projInfo,#projModal.a9neu #projClose,#projModal.a9neu #projRefresh,#projModal.a9neu #projNew,#projModal.a9neu #projNewWarn:empty,#projModal.a9neu #gdProjBtn,#projModal.a9neu #ptOpenBtn{display:none!important}'
      +'#projModal.a9neu .acts:not(#projNewBox .acts),#projModal.a9neu button[id$=Trash],#projModal.a9neu #projNewBox~*{display:none!important}';
    document.head.appendChild(st);
  })();

  /* 9.5: Protokoll-Knöpfe lesbar, gesperrte Knöpfe erklärt; Aufgabenliste am Handy nicht verdeckt */
  (function(){
    var st=document.createElement("style"); st.textContent=
      '#protModal .acts.a9pa{flex-wrap:wrap;align-items:center;gap:8px}#protModal .acts.a9pa>button{flex:0 0 auto;width:auto;min-height:44px;height:auto;white-space:nowrap}'
      +'#protModal .acts.a9pa>label{flex:1 0 100%;order:9;margin:0}#a9ph{margin:10px 0 6px;font-weight:600}#a9ph[hidden]{display:none}'
      +'body:has(#stDot) #v6tk .top{padding-right:56px}'
      +'@media (min-width:700px){html[data-design="d"] body:has(#stDot) header .wrap{padding-right:52px!important}}';   /* der Statuspunkt lag auf „Mappe“ */
    document.head.appendChild(st);
    function hook(){
      var pv=byId("protPrevBtn"), ck=byId("protCheck"); if(!pv||!ck||byId("a9ph")) return;
      var box=pv.parentNode; box.classList.add("a9pa");
      var h=document.createElement("div"); h.id="a9ph"; h.textContent="Zuerst „Prüfen“. Danach sind Vorschau, Word, Teilen und Teams frei."; box.parentNode.insertBefore(h,box);
      function upd(){ h.hidden=!pv.disabled; ck.classList.toggle("primary",pv.disabled) }
      new MutationObserver(upd).observe(pv,{attributes:true,attributeFilter:["disabled"]}); upd();
    }
    hook(); window.addEventListener("load",hook);
  })();

  /* ---------- Menü ---------- */
  var rail=byId("rail");
  function hidden(id,label,fn){ if(byId(id)) return; var b=document.createElement("button"); b.type="button"; b.id=id; b.hidden=true; b.textContent=label; b.addEventListener("click",fn); document.body.appendChild(b) }
  hidden("a9tools","Werkzeuge",function(){ A.tools() });
  hidden("a9profile","Mein Profil",function(){ window.profileOpen() });
  var np=document.createElement("button"); np.type="button"; np.id="navProj"; np.setAttribute("aria-label","Projekte"); np.innerHTML="<span>Projekte</span>";
  if(rail&&!byId("navProj")) rail.appendChild(np);
  np.addEventListener("click",function(e){
    e.stopPropagation(); var list=A.projects();
    if(!list.length){ window.newProject(); return }
    navCloseAll(function(){ A.open(list.indexOf(S.project)>=0?S.project:list[0],"ueb") });
  });
  var MORE=[["protBtn","Protokoll","--i-sched"],["notesBtn","Gespräch und Notizen","--i-chat"],["plansBtn","Pläne und Pins","--i-plans"],["floorBtn","Grundriss zeichnen","--i-plans"],["projSetBtn","Projekt: Angaben und Einstellungen","--i-proj"],["itBtn","IT und Technik","--i-set"],["chatBtn","Teams-Chat","--i-chat"],["vlBtn","Verlauf","--i-sched"],["searchBtn","Suche","--i-search"],["ovBtn","Übersicht: Kalender, Berichte, Statistik","--i-stat"],["a9tools","Werkzeuge: Sprache, Listen, Arbeitszeit","--i-home"],["a9profile","Mein Profil","--i-proj"],["settingsBtn","Einstellungen","--i-set"],["lvBtn","Live-Übersicht","--i-home"],["wnBtn","Neues Fenster","--i-home"]];
  function menu(){
    if(typeof V6_MORE==="undefined") return;
    V6_MORE.forEach(function(m){ var b=byId(m[0]); if(b) b.classList.remove("v6more") });
    var keep=MORE.filter(function(m){ return byId(m[0]) });
    V6_MORE.length=0; keep.forEach(function(m){ V6_MORE.push(m) });
    V6_MORE.forEach(function(m){ var b=byId(m[0]); if(b) b.classList.toggle("v6more",v6on()) });
    var s=document.querySelector("#navMore span"); if(s) s.textContent="Mehr";
    var b=byId("navMore"); if(b) b.setAttribute("aria-label","Mehr");
    var t=document.querySelector("#schedBtn span"); if(t) t.textContent="Termine";
  }
  var keepIds=["navStart","navProj","schedBtn","tasksBtn","navHome","dokBtn","navMore"];
  var css=document.createElement("style");
  css.textContent='#navProj{display:none}html[data-design="d"] #rail>button:not(#'+keepIds.concat("protBtn","notesBtn","plansBtn","floorBtn","navSend").join("):not(#")+'){display:none!important}'
    +keepIds.slice(0,6).map(function(id,i){ return 'html[data-design="d"] #rail #'+id+'{display:flex!important;order:'+(i+1)+'}' }).join("")
    +'html[data-design="d"] #navProj::before{content:"";flex:none;display:inline-block;width:22px;height:22px;background:currentColor;-webkit-mask:var(--i-proj) center/contain no-repeat;mask:var(--i-proj) center/contain no-repeat}'
    +'#v6more{max-height:min(80vh,640px);overflow:auto}'
    +'@media (max-width:699px){html[data-design="d"] #rail{gap:0!important;padding-left:2px!important;padding-right:2px!important}html[data-design="d"] #rail>button{flex:1 1 0!important;width:auto!important;min-width:0!important;font-size:14px!important;padding-left:0!important;padding-right:0!important;margin-left:0!important;margin-top:0}}'
    +'#schL .a9-own .sc-n{border:0;background:none}'
    +'body:has(#stDot) #doks .edtop{padding-right:72px!important}';
  document.head.appendChild(css);
  var more4=["protBtn","notesBtn","plansBtn","floorBtn"];
  css.textContent+='@media (max-width:699px){'+more4.map(function(id){ return 'html[data-design="d"] #rail #'+id }).join(",")+'{display:none!important}}';
  css.textContent+='@media (min-width:700px){'+more4.map(function(id,i){ return 'html[data-design="d"] #rail #'+id+'{display:flex!important;order:'+(7+i)+'}' }).join("")
    +more4.map(function(id){ return '#v6more [data-v6m="'+id+'"]' }).join(",")+'{display:none!important}}';
  menu(); setTimeout(menu,700);
  if(typeof V6_TITLE!=="undefined"){ V6_TITLE.schedBtn="Termine"; V6_TITLE.itBtn="IT und Technik"; V6_TITLE.dokBtn="Dokumente" }

  /* ---------- Überschrift bei IT und Technik ---------- */
  var mark=window.v6Mark;
  window.v6Mark=v6Mark=function(){
    mark.apply(this,arguments);
    var m=byId("navMore"); if(m&&window.innerWidth>=700&&["protBtn","notesBtn","plansBtn","floorBtn"].some(function(id){ var b=byId(id); return b&&b.getAttribute("aria-current")==="page" })) m.removeAttribute("aria-current");
    var p=byId("projSet"), h=document.querySelector("header h1");
    if(h&&p&&!p.hidden&&typeof pj!=="undefined"){ var t=pj.itMode?"IT und Technik":"Projekt"; if(h.textContent!==t) h.textContent=t }
    if(window.a9fix) a9fix();   /* Überschrift der Projektseiten sofort setzen, sonst flackert sie kurz auf „Heute“ */
  };

  /* ---------- Raum des Projekts als Foto-Ort: Ordner im Team vormerken ---------- */
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("#chips .chip[data-loc]"); if(!b||!S.project) return;
    var l=b.getAttribute("data-loc");
    if(rmLocs(S.project).indexOf(l)>=0&&DEFAULT_LOCS.indexOf(l)<0&&S.custom.indexOf(l)<0&&typeof ortQueue==="function") try{ ortQueue(S.project,l) }catch(x){}
  });

  /* ---------- Kalendertermine im Balkenplan (nur Anzeige; sie bleiben auf diesem Gerät wie bisher) ---------- */
  var de=function(i){ return i.split("-").reverse().join(".") };
  function ownOf(pr){
    var l=[]; try{ l=(window.k2Own?k2Own():[]).filter(function(x){ return x&&!x.del&&x.pr===pr&&/^\d{4}-\d{2}-\d{2}$/.test(x.d||"") }) }catch(e){}
    return l.sort(function(a,b){ return a.d.localeCompare(b.d) });
  }
  function addOwn(){
    var L=byId("schL"), CB=byId("schCB"); if(!L||!CB||L.querySelector(".a9-own")) return;
    var own=ownOf(S.project); if(!own.length) return;
    var empty=L.querySelector(".empty"); if(empty) empty.remove();
    var rows=sc.rows.length, z=sc.zoom;
    var head=document.createElement("div"); head.className="sc-r a9-own"; head.innerHTML='<span class="sc-tg"></span><span class="sc-n"><b>Aus dem Kalender</b></span>';
    L.appendChild(head);
    own.forEach(function(o,i){
      var end=o.d2&&o.d2>o.d?o.d2:o.d, when=de(o.d)+(end!==o.d?" bis "+de(end):"")+(o.s?" "+o.s:"");
      var r=document.createElement("div"); r.className="sc-r a9-own"; r.style.setProperty("--d",1);
      r.innerHTML='<span class="sc-tg"></span><button type="button" class="sc-n" data-a9cal="'+v(o.id)+'" title="'+v(o.t+" · "+when)+'"><b>'+v(o.t||"Termin")+'</b><span class="sc-m">'+v(when)+'</span></button><span class="sc-g">Kalender</span><span class="sc-s">'+v(de(o.d).slice(0,6))+'</span><span class="sc-e">'+(end!==o.d?v(de(end).slice(0,6)):"")+'</span>';
      L.appendChild(r);
      var a=sdNum(o.d), b=sdNum(end);
      if(b<sc.lo||a>sc.hi) return;
      var bar=document.createElement("div"); bar.className="a9-bar"; bar.title=(o.t||"Termin")+" · "+when; bar.setAttribute("data-a9cal",o.id);
      bar.style.cssText="position:absolute;left:"+(Math.max(a,sc.lo)-sc.lo)*z+"px;width:"+(Math.min(b,sc.hi)-Math.max(a,sc.lo)+1)*z+"px;top:"+((rows+1+i)*SC_RH+9)+"px;height:"+(SC_RH-18)+"px;background:#D97706;border-radius:4px;cursor:pointer;z-index:2";
      CB.appendChild(bar);
    });
    var H=(rows+1+own.length)*SC_RH; CB.style.height=Math.max(H,60)+"px";
    var svg=CB.querySelector("svg.sc-dep"); if(svg) svg.setAttribute("height",Math.max(H,60));
    var sum=byId("schSum"), note=own.length+(own.length===1?" Termin":" Termine")+" aus dem Kalender";
    if(sum) sum.innerHTML=sc.C&&sc.C.n?sum.innerHTML+" · "+note:note+". Eigene Vorgänge mit „+ Vorgang“.";
  }
  var render=window.schRender;
  if(typeof render==="function") window.schRender=schRender=function(){ var r=render.apply(this,arguments); try{ addOwn() }catch(e){} return r };
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("[data-a9cal]"); if(!b) return;
    var o=ownOf(S.project).filter(function(x){ return x.id===b.getAttribute("data-a9cal") })[0];
    if(o&&window.k2Open) k2Open(o);
  });

  /* ---------- Mein Profil ---------- */
  var F=[["name","Name"],["rolle","Funktion"],["mobil","Mobil"],["tel","Telefon"],["mail","E-Mail"],["firma","Firma"],["str","Straße"],["ort","PLZ und Ort"],["web","Internetseite"]], dlg=null;
  window.profileOpen=function(){
    if(!dlg){ dlg=document.createElement("dialog"); dlg.id="a9Prof"; dlg.style.cssText="width:min(520px,94vw);max-height:90vh;border:1px solid rgba(128,128,128,.4);border-radius:12px;padding:16px;background:var(--surface,#fff);color:inherit"; document.body.appendChild(dlg);
      dlg.addEventListener("submit",function(e){ e.preventDefault(); var o={}; F.forEach(function(f){ o[f[0]]=dlg.querySelector('[name="a9_'+f[0]+'"]').value.trim().slice(0,120) }); store.set("bf_profile",o); dlg.close(); toast("Profil gespeichert."); try{ A.paint() }catch(x){} });
      dlg.addEventListener("click",function(e){ if(e.target.hasAttribute("data-a9x")) dlg.close() });
    }
    var p=bfProf();
    dlg.innerHTML='<form><h2 style="margin:0 0 6px">Mein Profil</h2><p style="margin:0 0 10px">Diese Angaben stehen in der Unterschrift von Protokollen. Sie bleiben auf diesem Gerät.</p>'
      +F.map(function(f){ return '<label style="display:block;margin-bottom:8px">'+f[1]+'<input name="a9_'+f[0]+'" value="'+v(p[f[0]])+'" maxlength="120" style="display:block;width:100%;box-sizing:border-box;min-height:40px;font:inherit;padding:0 8px"></label>' }).join("")
      +'<div style="display:flex;gap:8px"><button type="submit" class="primary">Speichern</button><button type="button" data-a9x>Abbrechen</button></div></form>';
    dlg.showModal();
  };

  /* In „Werkzeuge“ nur das zeigen, was es nirgends sonst gibt */
  var t=document.createElement("style");
  t.textContent='body[data-v6] #startView.s3-all>:not(#s3X):not(#cpX):not(#skX):not(#bfX):not(#taX):not(.v6-zt){display:none!important}'
    +'body[data-v6] #startView.s3-all #cpX>:not(.cp-grid),body[data-v6] #startView.s3-all #cpX .cp-grid>:not(.cp-calls){display:none!important}'
    +'body[data-v6] #startView.s3-all #s3X .s3-tree{display:none}body[data-v6] #startView.s3-all #s3X .s3-wrap{grid-template-columns:minmax(0,1fr)}'
    +'body.a9-first[data-v6=start] .alert:not(.bad){display:none}';
  document.head.appendChild(t);
  A.paint();
})();
/* Ein Raum eines anderen Projekts darf beim Projektwechsel nicht ausgewählt bleiben, sonst landen Fotos im falschen Ordner. */
(function(){
  var render=window.renderChips; if(typeof render!=="function") return;
  window.renderChips=renderChips=function(){ if(S.project&&allLocs().indexOf(S.loc)<0){ S.loc=DEFAULT_LOCS[0]; store.set("bf_loc",S.loc) } return render.apply(this,arguments) };
  try{ renderChips() }catch(e){}
})();
/* BauLog 9.1: Die Adresse eines Power-Automate-Flows gehört nur in die Einstellungen.
   Browser speichern Adresse und Schlüssel sonst wie eine Anmeldung und füllen sie in fremde Felder ein. */
(function(){
  var FLOW=/https?:\/\/[^\s"']*(powerplatform\.com|logic\.azure\.com|powerautomate\/automations)/i;
  var css=document.createElement("style"); css.textContent='input.a9-mask{-webkit-text-security:disc}'; document.head.appendChild(css);

  /* 1) Keine echten Kennwortfelder mehr: verdeckte Textfelder bietet der Browser nicht zum Speichern an. */
  function mask(el){ if(el.type!=="password"||!window.CSS||!CSS.supports("-webkit-text-security","disc")) return; el.type="text"; el.classList.add("a9-mask"); el.setAttribute("autocomplete","off"); el.setAttribute("autocorrect","off"); el.setAttribute("data-lpignore","true"); el.setAttribute("data-1p-ignore","") }
  function scan(n){ if(n.nodeType!==1) return; if(n.tagName==="INPUT") mask(n); else if(n.querySelectorAll) [].forEach.call(n.querySelectorAll('input[type="password"]'),mask) }
  new MutationObserver(function(l){ l.forEach(function(m){ if(m.type==="attributes") scan(m.target); else [].forEach.call(m.addedNodes,scan) }) }).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:["type"]});
  scan(document.body);
  document.addEventListener("change",function(e){ if(e.target&&e.target.id==="cfgShow"){ var k=document.getElementById("cfgKey"); if(k){ k.type="text"; k.classList.toggle("a9-mask",!e.target.checked) } } });

  /* 2) Landet die Flow-Adresse trotzdem in einem anderen Feld, wird sie nicht übernommen. */
  function allowed(el){ return el.type==="url"||/^https/i.test(el.getAttribute("placeholder")||"")||!!(el.closest&&el.closest("#settings,#setup,#setupDlg")) }
  function guard(e){
    var el=e.target; if(!el||!/^(INPUT|TEXTAREA)$/.test(el.tagName)||el.type==="file"||!FLOW.test(el.value)||allowed(el)) return;
    if(el.tagName==="TEXTAREA"&&document.activeElement===el) return;   /* selbst in einen Text eingefügt */
    e.stopImmediatePropagation(); el.value=FLOW.test(el.defaultValue)?"":el.defaultValue;
    if(e.type==="change") toast("Die Flow-Adresse wurde nicht übernommen. Sie gehört nur in die Einstellungen.");
  }
  window.addEventListener("input",guard,true); window.addEventListener("change",guard,true);
  setInterval(function(){ if(!document.hidden) [].forEach.call(document.querySelectorAll('input:not([type=file]):not([type=url])'),function(el){ if(el!==document.activeElement&&FLOW.test(el.value)&&!allowed(el)) el.value=FLOW.test(el.defaultValue)?"":el.defaultValue }) },800);

  /* 3) Schon gespeicherte Flow-Adressen aus den Projektangaben entfernen. */
  function strip(o){ var hit=false; Object.keys(o||{}).forEach(function(k){ var x=o[k]; if(typeof x==="string"&&/^\s*https?:/i.test(x)&&FLOW.test(x)){ o[k]=""; hit=true } }); return hit }
  function clean(){
    var n=0;
    try{ window.s3api.projects().forEach(function(pr){
      var p=pjGet(pr), dirty=false, now=Date.now();
      ["kd","lf"].forEach(function(k){ if(p[k]&&strip(p[k])){ p[k].m=now; dirty=true; n++ } });
      ["ppl","rm","gr","ae","rl","cr","eb"].forEach(function(k){ ((p[k]||{}).l||[]).forEach(function(x){ if(strip(x)){ x.m=now; dirty=true; n++ } }) });
      if(dirty) pjPut(pr,p);
    }) }catch(e){}
    var prof=store.get("bf_profile",null); if(prof&&strip(prof)) store.set("bf_profile",prof);
    ["bf_me","bf_bhabs"].forEach(function(k){ var x=store.get(k,""); if(typeof x==="string"&&FLOW.test(x)) store.del(k) });
    if(n) toast("Flow-Adresse aus "+n+(n===1?" Projektangabe":" Projektangaben")+" entfernt.");
  }
  setTimeout(clean,2500);
})();
/* BauLog 9.2: Überschrift in der Projektansicht, Profil-Knöpfe immer sichtbar, Kopfzeile am Handy schmaler. */
(function(){
  var css=document.createElement("style");
  css.textContent='#a9Prof form>div:last-child{position:sticky;bottom:-16px;background:var(--surface,#fff);padding:10px 0;margin-bottom:-16px}'
    +'@media (max-width:699px){#dkPill{display:none!important}}';
  document.head.appendChild(css);
  function fix(){
    if(!window.v6on||!v6on()||!window.s3api) return;
    var sv=document.getElementById("startView"), h=document.querySelector("header h1"), np=document.getElementById("navProj"), ns=document.getElementById("navStart");
    if(!sv||!h||!np||!ns) return;
    if(h.textContent!=="Start"&&h.textContent!=="Heute"&&h.textContent!=="Projekte"){ np.removeAttribute("aria-current"); return }
    var inProj=!!s3api.sel()&&v6.view==="start";
    var t=inProj?"Projekte":"Heute"; if(h.textContent!==t) h.textContent=t;
    if(inProj){ if(ns.getAttribute("aria-current")) ns.removeAttribute("aria-current"); if(np.getAttribute("aria-current")!=="page") np.setAttribute("aria-current","page") }
    else if(np.getAttribute("aria-current")){ np.removeAttribute("aria-current"); if(v6.view==="start") ns.setAttribute("aria-current","page") }
  }
  window.a9fix=function(){ try{ fix() }catch(e){} };
  setInterval(function(){ if(!document.hidden) try{ fix() }catch(e){} },300);
})();
/* BauLog 9.3: Reiter in wenigen Gruppen, Menü mit Überschriften, Einstellungen in drei Bereichen.
   Nur die Anzeige wird sortiert; alle bisherigen Knöpfe bleiben erhalten. */
(function(){
  var css=document.createElement("style");
  css.textContent='.pjtabs.a9g{flex-wrap:wrap;overflow:visible}.pjtabs.a9g>[data-a9hide]{display:none!important}'
    +'.pjtabs.a9g>button{order:var(--o)}.pjtabs.a9g>.a9gb{font-weight:700}.pjtabs.a9g>.a9gb[aria-expanded=true]{border-color:var(--accent);color:var(--accent)}'
    +'.pjtabs.a9g>.a9br{order:50;flex-basis:100%;height:0}'
    +'.pjtabs.a9g.a9v>.a9br{display:none}.pjtabs.a9g.a9v>button[data-a9sub]{padding-left:28px!important}'
    +'#v6more .a9head{font-size:14px;font-weight:700;opacity:.65;padding:8px 14px 2px;text-transform:uppercase}'
    +'#settings .a9off{display:none!important}#a9sets{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 12px}#a9sets button{flex:1;min-height:42px}#a9sets button[aria-selected=true]{background:var(--accent);border-color:var(--accent);color:#fff}';
  document.head.appendChild(css);

  var PJ=[["Kunde",["ob","ppl","cr","chat"]],["Planung",["rm","pi","ax","rl"]],["Baustelle",["eb","bs"]],["Lieferung",["lf","dc","tf"]],["Verwaltung",["st","tpl","bu"]]];
  var OV=[["Stand",["dash","stat","od","nv"]],["Termine und Zeit",["cal","zeit"]],["Berichte",["rep","bd","mg","logb","bst"]],["Daten",["bak","spei"]]];
  var open={};
  function group(box,attr,def,name){
    var tabs=[].filter.call(box.children,function(b){ return b.hasAttribute(attr) }); if(tabs.length<6) return;
    var sel=tabs.filter(function(b){ return b.getAttribute("aria-selected")==="true" })[0], selKey=sel?sel.getAttribute(attr):"";
    function gi(k){ for(var i=0;i<def.length;i++) if(def[i][1].indexOf(k)>=0) return i; return k==="help"?-1:def.length-1 }
    /* gewählte Gruppe folgt dem gewählten Reiter, außer man hat gerade selbst eine andere aufgeklappt */
    var st=open[name]; if(!st||st.sel!==selKey) st=open[name]={sel:selKey,g:Math.max(0,gi(selKey))};
    box.classList.add("a9g"); var vert=getComputedStyle(box).flexDirection==="column"; box.classList.toggle("a9v",vert);
    def.forEach(function(d,i){
      var h=box.querySelector('[data-a9g="'+i+'"]');
      if(!h){ h=document.createElement("button"); h.type="button"; h.className="a9gb"; h.setAttribute("data-a9g",i); h.setAttribute("data-a9n",name); box.appendChild(h) }
      var has=tabs.some(function(b){ return gi(b.getAttribute(attr))===i }), label=(vert?(st.g===i?"▾ ":"▸ "):"")+d[0];
      if(h.hidden!==!has) h.hidden=!has; if(h.textContent!==label) h.textContent=label; h.setAttribute("aria-expanded",String(st.g===i)); h.style.setProperty("--o",vert?i*100:i);
    });
    if(!box.querySelector(".a9br")){ var br=document.createElement("span"); br.className="a9br"; box.appendChild(br) }
    tabs.forEach(function(b,n){
      var k=b.getAttribute(attr), g=gi(k); b.style.setProperty("--o",g<0?900:vert?g*100+1+Math.max(0,def[g][1].indexOf(k)):100+Math.max(0,def[g][1].indexOf(k)));
      if(g>=0) b.setAttribute("data-a9sub",""); if(g>=0&&g!==st.g) b.setAttribute("data-a9hide",""); else b.removeAttribute("data-a9hide");
    });
  }
  function tabs(){
    var a=document.querySelector("#pjBody>.pjtabs:not(.pjsub)"); if(a&&a.querySelector("[data-tab]")) group(a,"data-tab",PJ,"pj");
    var b=document.getElementById("ovTabs"); if(b&&b.firstElementChild) group(b,"data-ovt",OV,"ov");
  }
  document.addEventListener("click",function(e){
    var h=e.target.closest&&e.target.closest("[data-a9g]"); if(!h) return;
    e.preventDefault(); e.stopPropagation();
    var name=h.getAttribute("data-a9n"), g=+h.getAttribute("data-a9g"), box=h.parentNode, attr=name==="pj"?"data-tab":"data-ovt", def=name==="pj"?PJ:OV;
    var first=null; def[g][1].some(function(k){ first=box.querySelector("["+attr+'="'+k+'"]'); return !!first });
    if(first){ open[name]={sel:first.getAttribute(attr),g:g}; first.click(); tabs() }
  },true);

  /* Menü „Mehr“ */
  var HEADS=[["Dieses Projekt",["protBtn","notesBtn","plansBtn","floorBtn","projSetBtn","itBtn","chatBtn","vlBtn"]],["Suchen und auswerten",["searchBtn","calBtn","ovBtn","statBtn"]],["App",["a9tools","a9profile","settingsBtn","lvBtn","wnBtn"]]];
  function menuHeads(){
    var m=document.getElementById("v6more"); if(!m||m.hidden||m.querySelector(".a9head")) return;
    HEADS.forEach(function(h){
      var first=[].filter.call(m.querySelectorAll("[data-v6m]"),function(b){ return h[1].indexOf(b.getAttribute("data-v6m"))>=0&&getComputedStyle(b).display!=="none" })[0];
      if(first){ var d=document.createElement("div"); d.className="a9head"; d.textContent=h[0]; m.insertBefore(d,first) }
    });
  }

  /* Einstellungen: Alltag, Einrichtung, Sichern */
  var SETS=[["use","Alltag"],["setup","Einrichtung"],["data","Sichern und Speicher"]], cur="", wasHidden=true;
  function kind(h){ var t=h.textContent; if(/Sicherung|Speicher|Löschen/.test(t)) return "data"; if(/Teams|Flow|KI|Outlook|Kalender|Upload|Gerät übertragen|Einricht|Verbind/.test(t)) return "setup"; return "use" }
  function settings(){
    var m=document.getElementById("settings"); if(!m) return;
    if(m.hidden){ wasHidden=true; return }
    var sheet=m.querySelector(".sheet"); if(!sheet) return;
    if(wasHidden){ wasHidden=false; cur=(typeof getCfg==="function"&&getCfg())?"use":"setup" }
    var bar=document.getElementById("a9sets");
    if(!bar){ bar=document.createElement("div"); bar.id="a9sets"; bar.setAttribute("role","tablist"); bar.innerHTML=SETS.map(function(s){ return '<button type="button" role="tab" data-a9s="'+s[0]+'">'+s[1]+'</button>' }).join(""); sheet.insertBefore(bar,sheet.firstChild) }
    [].forEach.call(bar.children,function(b){ b.setAttribute("aria-selected",String(b.getAttribute("data-a9s")===cur)) });
    var k="use";
    (function walk(box){ [].forEach.call(box.children,function(c){
      if(c===bar||c.querySelector("#cfgClose")||c.id==="cfgClose") return;
      if(c.tagName==="H2"){ k=kind(c) } else if(c.querySelector("h2")){ walk(c); return }
      c.classList.toggle("a9off",k!==cur);
    }) })(sheet);
  }
  document.addEventListener("click",function(e){ var b=e.target.closest&&e.target.closest("[data-a9s]"); if(!b) return; cur=b.getAttribute("data-a9s"); settings(); var s=b.closest(".sheet"); if(s) s.scrollTop=0 });

  var due=0;
  function run(){ due=0; try{ tabs(); menuHeads(); settings() }catch(e){ console.error("a9",e) } }
  new MutationObserver(function(){ if(!due) due=setTimeout(run,30) }).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:["hidden","aria-selected"]});
  window.addEventListener("resize",function(){ if(!due) due=setTimeout(run,100) });
})();
/* BauLog 9.4: Ein klarer Ablauf für Gespräche (Mitschreiben → Aufgaben und Termine → Protokoll).
   Notiz, Plan und Grundriss zeigen zuerst nur das Nötige; alles andere liegt unter „Mehr Werkzeuge“. */
(function(){
  if(typeof newNote!=="function") return;
  var $=function(i){ return document.getElementById(i) };
  var css=document.createElement("style");
  css.textContent='.a9flow{display:flex;gap:6px;padding:6px 12px;flex:none;align-items:stretch;background:var(--surface,#fff);border-bottom:1px solid var(--line)}'
    +'.a9flow button{flex:1;min-height:44px;display:flex;align-items:center;justify-content:center;gap:8px;font-weight:600;line-height:1.2;padding:2px 8px}'
    +'.a9flow button b{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;flex:none;border-radius:50%;background:var(--line);font-size:14px}'
    +'.a9flow button[aria-current=step]{border-color:var(--accent);color:var(--accent)}.a9flow button[aria-current=step] b{background:var(--accent);color:#fff}'
    +'#protModal .a9flow{padding:0 0 10px;border:0;background:transparent}@media (max-width:699px){.a9flow{padding:6px}.a9flow button{font-size:14px;flex-direction:column;gap:2px}}'
    +'#noteEd>.edtop{flex-wrap:wrap}#noteEd>.edtop>.a9flow{flex:1 0 100%;padding:2px 0 0;border:0;background:transparent}'
    +'.a9start{display:flex;gap:10px;flex-wrap:wrap;padding:12px 16px 0}.a9start button{flex:1 1 240px;min-height:64px;text-align:left;padding:8px 14px}.a9start small{display:block;font-weight:400;opacity:.75}'
    +'body:not(.a9m-note) #noteEd :is(#ntFocus,#nsRec,#ntW,#ntZoomOut,#ntZoomLbl,#ntZoomIn,#ntLkBtn,#ntMp,#bsProt,#bsKi,#ntSel,#ntGap,#ntSelDel,#ntDelPg,#ntInfo,.row.opts,#neOpt,#nsMore,#bsMode){display:none!important}'
    +'body.a9m-note #noteEd #bsMode{margin-top:64px}'
    +'#neListHelp,#prtTabs,#prtNote,#fvCmd{display:none!important}'
    +'body:not(.a9m-prot) #protModal [data-a9x]{display:none!important}'
    +'body:not(.a9m-plan) #planView :is(.pcw,.pcx,#pvVerBtn,#pvMp,#pvMc,#pvDel,#planView .edtop .small){display:none!important}'
    +'body:not(.a9m-floor) #floorView .edtools>:not(#fvSel,#fvDrawB,#fvRoomB,#fvObjB,#fvTxB,#fvMvB,.fvzrow,#fvFitB,#fvBgB,#fvMeasB,[data-a9more],.fvgh:not([data-g=g6])){display:none!important}'
    +'#floorView .edtools>[data-a9more]{grid-column:1 / -1;order:999;width:100%}@media (max-width:699px){#noteEd [data-a9more],#planView [data-a9more],#floorView .edtools>[data-a9more]{order:-1;width:auto;flex:none}}'
    +'[data-a9more]{font-weight:600;border-style:dashed!important}.a9lbl{font-size:14px;font-weight:700;opacity:.65;padding:4px 2px;text-transform:uppercase;align-self:center}'
    +'#a9fg{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(360px,88%);background:var(--surface,#fff);border:1px solid var(--line);border-radius:14px;padding:14px;box-shadow:0 8px 30px rgba(0,0,0,.18);z-index:5;display:flex;flex-direction:column;gap:8px}#a9fg button{min-height:46px}#a9fg[hidden]{display:none}';
  document.head.appendChild(css);

  function shown(id){ var e=$(id); return !!(e&&!e.hidden) }
  /* nur selbst Geschriebenes: Überschriften der Vorlage und die mitgebrachten offenen Punkte zählen nicht (sonst entstehen Aufgaben doppelt) */
  function noteText(){ try{ return String(ntTextForCopy()||"").split("\n").filter(function(l){ l=l.trim(); return !!l&&!/^\[Seite \d+\]$/.test(l)&&!/:$/.test(l)&&!/^-\s.*\([^()]*, bis [^()]*\)$/.test(l)&&!/^[-•]$/.test(l) }).join("\n").trim() }catch(e){ return "" } }
  function press(id){ var b=$(id); if(b) b.click() }
  function toProtocol(){ press("protBtn") }

  /* ---------- Schrittleiste ---------- */
  function step(n){
    var inNote=shown("noteEd");
    if(n===1){ if(!inNote) press("notesBtn"); return }
    if(n===2){
      var own=inNote?noteText():""; if(own&&typeof ftOpen==="function"){ ftOpen(own,false); return }
      var t=document.createElement("button"); t.hidden=true; t.setAttribute("data-b4","neu"); t.setAttribute("data-type","task"); if(S.project) t.setAttribute("data-pr",S.project); document.body.appendChild(t); t.click(); t.remove(); return;
    }
    if(inNote){ if(noteText()) press("ntToProt"); else { press("ntDone"); setTimeout(toProtocol,700); setTimeout(function(){ toast("Die Mitschrift ist gespeichert. Ergänze hier Bautenstand und Punkte.") },900) } return }
    toProtocol();
  }
  function flow(){
    var f=document.createElement("nav"); f.className="a9flow"; f.setAttribute("aria-label","Ablauf Gespräch");
    f.innerHTML=["Mitschreiben","Aufgaben und Termine","Protokoll"].map(function(t,i){ return '<button type="button" data-a9step="'+(i+1)+'"><b>'+(i+1)+'</b>'+t+'</button>' }).join("");
    return f;
  }
  function place(host,after,cur){
    if(!host) return;
    var f=host.querySelector(".a9flow"); if(!f){ f=flow(); if(!after||!after.parentNode) return; if(host.id==="noteEd") after.appendChild(f); else after.parentNode.insertBefore(f,after.nextSibling) }
    [].forEach.call(f.children,function(b){ var on=+b.getAttribute("data-a9step")===cur; if(on){ if(b.getAttribute("aria-current")!=="step") b.setAttribute("aria-current","step") } else b.removeAttribute("aria-current") });
  }

  /* ---------- „Mehr Werkzeuge“ ---------- */
  var MORE={note:"a9m-note",prot:"a9m-prot",plan:"a9m-plan",floor:"a9m-floor"};
  Object.keys(MORE).forEach(function(k){ if(store.get("bf_a9more_"+k,false)) document.body.classList.add(MORE[k]) });
  function toggle(box,k,small){
    if(!box) return;
    var b=box.querySelector('[data-a9more="'+k+'"]');
    if(!b){ b=document.createElement("button"); b.type="button"; b.setAttribute("data-a9more",k); if(small) b.className="small"; box.appendChild(b) }
    var on=document.body.classList.contains(MORE[k]), t=k==="prot"?(on?"Weniger":"Weitere Wege (Copilot)"):(on?"Weniger":"Mehr Werkzeuge");
    if(b.textContent!==t) b.textContent=t; b.setAttribute("aria-expanded",String(on));
  }

  function decorate(){
    var ne=$("noteEd"), nl=$("notes"), pm=$("protModal"), pv=$("planView"), fvv=$("floorView");
    if(ne&&!ne.hidden){
      place(ne,ne.querySelector(".edtop"),1); toggle(ne.querySelector(".edtools"),"note");
      var sm=$("ntCop")&&$("ntCop").querySelector("summary"); if(sm&&sm.textContent!=="Text tippen oder diktieren") sm.textContent="Text tippen oder diktieren";
    }
    if(nl&&!nl.hidden){
      place(nl,nl.querySelector(".edtop"),1);
      if(!nl.querySelector(".a9start")){ var s=document.createElement("div"); s.className="a9start";
        s.innerHTML='<button type="button" class="primary" data-a9new="meeting">Besprechung mitschreiben<small>Vorlage mit Teilnehmern, Themen und offenen Aufgaben</small></button><button type="button" data-a9new="">Kurze Notiz<small>Leere Seite, z. B. für ein Telefonat</small></button>';
        var l=$("noteList"); l.parentNode.insertBefore(s,l) }
    }
    if(pm&&!pm.hidden){
      var h=pm.querySelector("h2"); place(pm,h,3);
      var any=null; [].forEach.call(pm.querySelectorAll("button"),function(b){ if(/^(Copilot-Anweisung|Aus Zwischenablage)/.test(b.textContent.trim())){ if(!b.hasAttribute("data-a9x")) b.setAttribute("data-a9x",""); any=b } });
      if(any) toggle(any.parentNode,"prot",true);
    }
    if(pv&&!pv.hidden){
      var cat=$("pvCat"); if(cat&&!cat.querySelector(".a9lbl")){ var lb=document.createElement("span"); lb.className="a9lbl"; lb.textContent="Art wählen"; cat.insertBefore(lb,cat.firstChild) }
      toggle(pv.querySelector(".edtools"),"plan");
    }
    if(fvv&&!fvv.hidden){
      toggle(fvv.querySelector(".edtools"),"floor");
      var st=$("fvStage"), g=$("a9fg");
      if(st&&!g){ g=document.createElement("div"); g.id="a9fg"; g.hidden=true;
        g.innerHTML='<b>Wie möchtest du beginnen?</b><button type="button" class="primary" data-a9fv="fvRoomB">Raum mit Maßen anlegen</button><button type="button" data-a9fv="fvDrawB">Wände selbst zeichnen</button><button type="button" data-a9fv="fvBgB">Plan als Unterlage laden</button><button type="button" class="small" data-a9fv="">Schließen</button>';
        if(getComputedStyle(st).position==="static") st.style.position="relative"; st.appendChild(g) }
      var f=window.fv&&fv.f, empty=!!f&&!(f.walls||[]).length&&!(f.objs||[]).length&&!f.bg;
      if(g){ var hide=!empty||g.getAttribute("data-off")===f.id; if(g.hidden!==hide) g.hidden=hide }
    }
  }
  document.addEventListener("click",function(e){
    var t=e.target.closest&&e.target.closest("[data-a9step],[data-a9more],[data-a9new],[data-a9fv]"); if(!t) return;
    if(t.hasAttribute("data-a9step")){ step(+t.getAttribute("data-a9step")); return }
    if(t.hasAttribute("data-a9new")){
      var kind=t.getAttribute("data-a9new"); newNote("",null,kind);
      /* 9.6: „Kurze Notiz“ heißt Notiz, nicht Besprechung */
      if(!kind){ var nn=S.notes[S.notes.length-1], ti=$("ntTitle"); if(nn&&ti){ nn.title="Notiz "+new Date(nn.time).toLocaleDateString("de-DE"); ti.value=nn.title; saveNote(nn) } }
      return }
    if(t.hasAttribute("data-a9more")){ e.preventDefault(); var k=t.getAttribute("data-a9more"), on=document.body.classList.toggle(MORE[k]); store.set("bf_a9more_"+k,on); decorate(); window.dispatchEvent(new Event("resize")); return }
    var id=t.getAttribute("data-a9fv"), g=$("a9fg"); if(g&&fv.f){ g.setAttribute("data-off",fv.f.id); g.hidden=true } if(id) press(id);
  });
  var due=0;
  function run(){ due=0; try{ decorate() }catch(e){ console.error("a9",e) } }
  new MutationObserver(function(){ if(!due) due=setTimeout(run,40) }).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:["hidden"]});
  setInterval(function(){ if(!document.hidden&&(shown("floorView"))) run() },700);
  run();
})();

/* 9.6: Nach dem Foto erst der Foto-Dialog, die Frage nach der Zeiterfassung wartet, statt sich darüber zu legen */
(function(){
  if(typeof window.ztOffer!=="function") return;
  var orig=window.ztOffer;
  window.ztOffer=function(pr,why){
    setTimeout(function t(){ if(document.getElementById("sqSheet")) return setTimeout(t,1000); var a=document.getElementById("ztAsk"); if(a) a.style.zIndex="50"; orig(pr,why) },1200);
  };
})();

/* 9.7: Ein Weg zur Besprechung. Jeder Knopf öffnet dieselbe Mitschrift (Schritt 1). Alte Einträge bleiben erhalten. */
(function(){
  if(typeof newNote!=="function") return;
  var $=function(i){ return document.getElementById(i) };
  var LBL="Besprechung mitschreiben";
  function start(pr){
    var go=function(){ if(pr&&pr!==S.project){ S.project=pr; store.set("bf_project",pr); renderAll() } newNote("",null,"meeting") };
    ["projSet","protModal","notes"].forEach(function(i){ var e=$(i); if(e) e.hidden=true });
    if(typeof navCloseAll==="function") navCloseAll(go); else go();
  }
  /* Protokoll: statt des zweiten Besprechungsmodus derselbe Weg. Ein schon laufender Modus lässt sich weiter beenden. */
  var old=$("mtStart");
  if(old){ var b=document.createElement("button"); b.type="button"; b.id="a9meet"; b.className="small primary"; b.textContent=LBL; old.parentNode.insertBefore(b,old); old.hidden=true; old.style.display="none"; b.addEventListener("click",function(){ start() }) }
  /* Projekt → Besprechung */
  if(typeof window.rmBsTab==="function"){
    var orig=window.rmBsTab, altOpen=false;
    document.addEventListener("toggle",function(e){ if(e.target&&e.target.id==="a9alt") altOpen=e.target.open },true);
    window.rmBsTab=function(pr){
      var notes=S.notes.filter(function(n){ return n.project===pr&&!n.deleted }).sort(function(a,b){ return b.time-a.time });
      var h='<div class="acts" style="margin-bottom:10px"><button type="button" class="primary" data-a9bs="new" data-pr="'+esc(pr)+'">'+LBL+'</button></div>';
      h+=notes.length?notes.map(function(n){ return '<button type="button" data-a9bs="open" data-id="'+esc(n.id)+'" style="display:block;width:100%;text-align:left;min-height:48px;margin-bottom:6px">'+esc(n.title||"Notiz")+'</button>' }).join("")
        :'<div class="help">Noch keine Mitschrift in diesem Projekt. Offene Aufgaben werden automatisch in die neue Mitschrift übernommen.</div>';
      /* frühere Einträge bleiben voll bearbeitbar (Punkte, Protokolltext, E-Mail); nur „neu“ läuft jetzt über die Mitschrift */
      if(rmBsList(pr).length){
        var box=document.createElement("div"); box.innerHTML=orig(pr);
        [].forEach.call(box.querySelectorAll(":scope>.help, [data-r=bsNew]"),function(el){ (el.matches("[data-r=bsNew]")?el.closest(".acts"):el).remove() });
        h+='<details id="a9alt"'+(altOpen?' open':'')+'><summary style="font-weight:700;margin:14px 0 8px">Frühere Einträge ('+rmBsList(pr).length+')</summary>'+box.innerHTML+'</details>';
      }
      return h;
    };
  }
  document.addEventListener("click",function(e){
    var t=e.target.closest&&e.target.closest("[data-a9bs]"); if(!t) return;
    if(t.getAttribute("data-a9bs")==="new"){ start(t.getAttribute("data-pr")); return }
    var n=S.notes.filter(function(x){ return x.id===t.getAttribute("data-id") })[0]; if(!n) return;
    var go=function(){ if(n.project!==S.project){ S.project=n.project; store.set("bf_project",n.project); renderAll() } openNote(n) };
    $("projSet")&&($("projSet").hidden=true); if(typeof navCloseAll==="function") navCloseAll(go); else go();
  });
  /* gleiche Beschriftung auf „Heute“ und im Projekt */
  function label(){ [].forEach.call(document.querySelectorAll('[data-v6a=meeting]'),function(b){ if(b.textContent==="Besprechung starten") b.textContent=LBL }) }
  new MutationObserver(label).observe(document.body,{childList:true,subtree:true}); label();
})();

/* 9.7: Protokoll kurz: Pflichtangaben und Punkte zuerst, Anlagen und Nummer zugeklappt. Nichts entfällt. */
(function(){
  var $=function(i){ return document.getElementById(i) };
  var pm=$("protModal"), nr=$("protNr"), ph=$("protPhotos"); if(!pm||!nr||!ph) return;
  var sheet=pm.querySelector(".sheet");
  var d=document.createElement("details"); d.id="a9att"; d.className="pfd"; d.innerHTML="<summary></summary>";
  var first=nr.closest(".field"), parts=[first], x=first; while(x!==ph&&x.nextElementSibling){ x=x.nextElementSibling; parts.push(x) }
  if(x!==ph) return;
  first.parentNode.insertBefore(d,first); parts.forEach(function(el){ d.appendChild(el) });
  /* Erklärtexte und Copilot nur unter „Weitere Wege“ */
  [$("protProj")&&$("protProj").closest(".help"),$("protCopD"),$("pfBox")&&$("pfBox").nextElementSibling].forEach(function(el){ if(el) el.setAttribute("data-a9x","") });
  function upd(){
    var n=ph.querySelectorAll("button[aria-pressed=true],.sel").length, total=ph.querySelectorAll("button[data-id]").length, tk=($("protTkN")||{}).textContent||"0";
    var t="Aufgaben, Fotos, Nummer · "+($("protTk").checked?tk:0)+" Aufgaben, "+n+" von "+total+" Fotos"+(nr.value?", Nr. "+nr.value:"");
    var s=d.querySelector("summary"); if(s.textContent!==t) s.textContent=t;
  }
  new MutationObserver(function(){ upd() }).observe(ph,{childList:true,subtree:true,attributes:true});
  ["protTkN","protMsg","protInfo"].forEach(function(i){ var e=$(i); if(e) new MutationObserver(function(){
    upd(); if(i==="protMsg"&&/Nummer von Hand|Protokollnummer fehlt|Nummer eintragen/.test(e.textContent)) d.open=true;
  }).observe(e,{childList:true,characterData:true,subtree:true}) });
  new MutationObserver(function(){ if(!pm.hidden){ d.open=false; upd() } }).observe(pm,{attributes:true,attributeFilter:["hidden"]});
  d.addEventListener("change",upd); nr.addEventListener("input",upd); upd();
})();

/* 9.8: Statistik ist ein Reiter in der Übersicht (bei Kalender und Berichten). Der alte Bildschirm bleibt für Verweise bestehen. */
(function(){
  if(typeof OV_TABS==="undefined"||typeof OV_EXT==="undefined"||typeof stRender!=="function") return;
  OV_TABS.push(["stat","Statistik"]);
  OV_EXT.stat=function(){
    var b=document.getElementById("stBody"); if(!S.project) return '<div class="empty">Bitte zuerst ein Projekt wählen.</div>';
    stRender(); var h=b.innerHTML; b.innerHTML="";
    return '<div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:8px"><b style="flex:1">Statistik · '+esc(S.project)+'</b><button type="button" class="small" data-a9csv="t">Aufgaben CSV</button><button type="button" class="small" data-a9csv="s">Termine CSV</button></div>'+h;
  };
  document.addEventListener("click",function(e){
    var t=e.target.closest&&e.target.closest("[data-a9csv]"); if(!t) return;
    if(t.getAttribute("data-a9csv")==="t") stCsvTasks(); else schCsv();
  });
})();

/* 9.8: Werkzeuge in Plan und Grundriss nach Arbeitsschritten überschrieben */
(function(){
  var tl=document.querySelector("#planView .edtools"), $=function(i){ return document.getElementById(i) };
  if(tl&&!tl.querySelector(".a9grp")){
    [["Pins",["pvAdd","pvCat","pvProg"]],["Ansicht",["pvMinus","pvZoom","pvPlus","pvFit"]],["Weitergeben",["pvRep","pvMp"]],["Plan",["pvVerBtn","pvMc","pvDel"]]].forEach(function(g){
      var h=document.createElement("div"); h.className="a9grp"; h.textContent=g[0]; h.setAttribute("data-g",g[0]); tl.appendChild(h);
      g[1].forEach(function(id){ var el=$(id); if(el) tl.appendChild(el) });
    });
    [].forEach.call(tl.querySelectorAll(":scope>[data-a9more]"),function(el){ tl.appendChild(el) });
  }
  var st=document.createElement("style"); st.textContent=
    '#planView .a9grp{font-size:14px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;opacity:.65;border-bottom:1px solid var(--line);padding:8px 2px 2px;align-self:stretch;flex:0 0 100%;width:100%;grid-column:1/-1;box-sizing:border-box}'
    +'body:not(.a9m-plan) #planView .a9grp[data-g=Plan]{display:none}'
    +'@media (max-width:699px){#planView .a9grp{display:none}}'
    +'';
  document.head.appendChild(st);
})();

/* 10.1: Ruhigere Oberfläche – Termine, Einrichtung, Protokoll, Kopfzeile und Handy. Ändert keine Daten. */
(function(){
  function byId(x){ return document.getElementById(x) }
  var st=document.createElement("style"); st.textContent=
    'input[type=tel],input[type=email]{font:inherit;color:var(--ink);background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:11px 12px;min-height:46px;width:100%;box-sizing:border-box}'
    +'#dkPill{display:none!important}'
    /* Termine: seltene Knöpfe erst unter „Mehr“ */
    +'body:not(.a10sch) :is(#schTr,#schView,#schAll,#schBl,#schPdf,#schPdfT,#schCsv){display:none!important}'
    +'body.a10empty:not(.a10sch) :is(#schAddM,#schToday,#schMinus,#schZoom,#schPlus){display:none!important}'
    /* Protokoll: ein Einstieg oben, die übrigen unter „Weitere Wege“ */
    +'body:not(.a10prot) .a10x{display:none!important}'
    +'#a10tech>summary{cursor:pointer;padding:12px 0;font-weight:600}'
    +'@media (max-width:699px){#netPill.on,#v6pills .p-on,#v6pills [data-v6a=tasks],#mpPill:not(.a10full){display:none!important}'
    +'#s3X .s3-bar:has([data-v6a=meeting]){display:grid;grid-template-columns:repeat(3,1fr);gap:8px}#s3X .s3-bar:has([data-v6a=meeting])>button{width:100%;margin:0;min-width:0;padding-left:4px;padding-right:4px;line-height:1.25}}';
  document.head.appendChild(st);
  document.addEventListener("click",function(e){
    var t=e.target.closest&&e.target.closest("[data-a10]"); if(!t) return;
    var a=t.getAttribute("data-a10");
    if(a==="steps"){ store.set("bf_a10steps",true); var s=t.closest("section"); if(s) s.remove() }
    if(a==="sch"){ document.body.classList.toggle("a10sch"); run() }
  });
  /* Protokoll: „Weitere Wege“ öffnet auch die übrigen Einstiege */
  document.addEventListener("click",function(e){ var t=e.target.closest&&e.target.closest('[data-a9more="prot"]'); if(t) setTimeout(function(){ document.body.classList.toggle("a10prot",t.getAttribute("aria-expanded")==="true") },0) });
  function schedule(){
    var bar=byId("schTools"), body=byId("schBody"); if(!bar||!body) return;
    var b=byId("a10schBtn");
    if(!b){ b=document.createElement("button"); b.type="button"; b.id="a10schBtn"; b.setAttribute("data-a10","sch"); bar.appendChild(b) }
    var on=document.body.classList.contains("a10sch"), l=on?"Weniger":"Mehr …";
    if(b.textContent!==l) b.textContent=l; if(b.getAttribute("aria-expanded")!==String(on)) b.setAttribute("aria-expanded",String(on));
    document.body.classList.toggle("a10empty",typeof sc!=="undefined"&&!!sc.rows&&!sc.rows.length);
  }
  function protocol(){
    var pm=byId("protModal"); if(!pm) return;
    [].forEach.call(pm.querySelectorAll("button"),function(b){ var t=b.textContent.trim(); if((t==="Alle Notizen und Gespräche"||t==="Foto aufnehmen")&&!b.classList.contains("a10x")) b.classList.add("a10x") });
  }
  /* Einstellungen: Code einfügen zuerst, Adressen und Schlüssel eingeklappt */
  function setup(){
    var box=document.querySelector("#settings .ezbox"); if(!box||byId("a10tech")) return;
    var sheet=box.parentNode, h=[].filter.call(sheet.children,function(c){ return c.tagName==="H2"&&/Teams-Projektordner/.test(c.textContent) })[0]; if(!h) return;
    var d=document.createElement("details"); d.id="a10tech"; d.innerHTML="<summary>Technische Angaben: Adressen und Schlüssel (für die IT)</summary>";
    var x=h.nextElementSibling; while(x&&x!==box){ var n=x.nextElementSibling; d.appendChild(x); x=n }
    h.textContent="Teams einrichten";
    sheet.insertBefore(box,h.nextSibling); sheet.insertBefore(d,box.nextSibling);
    var bh=box.querySelector("h2"); if(bh) bh.textContent="Einrichtung per Code übernehmen";
    var has=false; try{ has=!!getCfg() }catch(e){}
    var lab=box.querySelector("label[for=ezIn]"), make=byId("ezMake");
    if(!has&&lab&&make){ var first=box.querySelector("#ezState"); [lab,byId("ezIn"),byId("ezUse").parentNode,byId("ezMsg")].forEach(function(el){ box.insertBefore(el,first.nextSibling); first=el }) }
  }
  function mappe(){ var m=byId("mpPill"); if(m) m.classList.toggle("a10full",/\(/.test(m.textContent)) }
  var due=0;
  function run(){ due=0; try{ schedule(); protocol(); setup(); mappe() }catch(e){ console.error("a10",e) } }
  new MutationObserver(function(){ if(!due) due=setTimeout(run,60) }).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:["hidden"]});
  run();
})();

/* 10.0: Startbild erst entfernen, wenn die neue Startansicht wirklich aufgebaut ist (spätestens 4 s nach dem letzten Skript). */
(function(){ var t0=Date.now(), iv=setInterval(function(){ var x=document.getElementById("s3X"), d=Date.now()-t0;
  if((x&&x.children.length&&d>=200)||d>4000){ clearInterval(iv); var b=document.getElementById("bootScreen"); if(b) b.remove() } },100) })();
