"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog Design 06 (Auswahl „BauLog 06“ in den Einstellungen): Startseite, Navigationsleiste mit Mehr-Menü, Kopfzeile mit Status,
   Raumauswahl, Aufgaben in zwei Spalten, Live-Vorschau im Protokoll und im Gespräch.
   Dieses Skript ändert keine Daten. Aufgaben bekommen zwei optionale Felder (desc = Beschreibung, att = Foto-Anhänge), alles andere bleibt wie es war. */
var v6={view:"start",all:false,tk:{sel:null,isNew:false,f:"all",q:"",m:"list",draft:null,tm:null,pre:null},lp:{tab:"prot",open:false},timer:null};
function v6on(){ return document.documentElement.getAttribute("data-design")==="d" }
function v6Q(s,r){ return Array.prototype.slice.call((r||document).querySelectorAll(s)) }
function v6Fmt(iso){ var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(iso||""); return m?m[3]+"."+m[2]+"."+m[1]:(iso||"") }

/* ---------- Ansicht: Start oder Fotos ---------- */
function v6Go(view){
  v6.view=view; document.body.setAttribute("data-v6",view); v6Mark(); v6Render();
  if(view==="fotos") window.scrollTo(0,0);
}
function v6Room(){ return v6on()&&!v6.all&&S.loc?S.loc:"" }
function v6Head(room,n){
  var t=room?esc(room):"Alle Fotos", c=n+" Foto"+(n===1?"":"s");
  return '<div class="v6head"><h2>'+t+'</h2><span class="pill">'+c+'</span><span class="v6seg" role="group" aria-label="Anzeige"><button type="button" data-v6a="room" aria-pressed="'+(!v6.all)+'">Dieser Raum</button><button type="button" data-v6a="all" aria-pressed="'+v6.all+'">Alle Fotos</button></span></div>';
}
function v6Mode(){ document.body.setAttribute("data-v6room",v6.all?"all":"room") }

/* ---------- Beschriftung der Leiste und Kopfzeile ---------- */
var V6_TITLE={navStart:"Start",navHome:"Fotos",notesBtn:"Gespräch",protBtn:"Protokoll",floorBtn:"Grundriss",tasksBtn:"Aufgaben",plansBtn:"Pläne",schedBtn:"Terminplan",statBtn:"Statistik",ovBtn:"Übersicht",calBtn:"Kalender",projSetBtn:"Projekt",searchBtn:"Suche",settingsBtn:"Einstellungen",chatBtn:"Chat"};
var V6_MORE=[["plansBtn","Pläne und Pins","--i-plans"],["schedBtn","Terminplan","--i-sched"],["statBtn","Statistik","--i-stat"],["projSetBtn","Projekt: Beteiligte, Status, Vorlagen","--i-proj"],["calBtn","Kalender","--i-sched"],["ovBtn","Übersicht, Berichte, Sicherung","--i-home"],["chatBtn","Teams-Chat","--i-chat"],["searchBtn","Suche","--i-search"],["settingsBtn","Einstellungen","--i-set"]];
function v6Labels(){
  var on=v6on(), set=function(id,t){ var b=$(id); if(!b) return; var s=b.querySelector("span"); if(s) s.textContent=t };
  set("notesBtn",on?"Gespräch":"Notizen");
  var shoot=document.querySelector("label.shoot"); if(shoot) shoot.textContent=on?"Foto aufnehmen":"Foto";
  V6_MORE.forEach(function(m){ var b=$(m[0]); if(b) b.classList.toggle("v6more",on) });
  var h=document.querySelector("header h1"); if(h&&!on) h.textContent="Projekt";
  v6Place();
  if(on){ if(!document.body.getAttribute("data-v6")) document.body.setAttribute("data-v6",v6.view); v6Mode() } else { document.body.removeAttribute("data-v6"); document.body.removeAttribute("data-v6room") }
}
function v6Place(){
  var n=$("note"); if(!n) return;
  if(!n.hasAttribute("data-ph0")) n.setAttribute("data-ph0",n.getAttribute("placeholder")||"");
  n.setAttribute("placeholder",v6on()&&S.loc?"Kommentar zu "+S.loc+" …":n.getAttribute("data-ph0"));
}
function v6Mark(){
  if(!v6on()) return;
  var cur=null, ids=["navHome"].concat(NAV_PANELS.map(function(p){return p[1]}));
  ids.forEach(function(id){ var b=$(id); if(b&&b.getAttribute("aria-current")==="page") cur=id });
  [["floorView","floorBtn"],["noteEd","notesBtn"],["planView","plansBtn"]].forEach(function(x){ var e=$(x[0]); if(e&&!e.hidden) cur=x[1] });
  if(cur==="navHome"&&v6.view==="start") cur="navStart";
  var more=V6_MORE.some(function(x){return x[0]===cur});
  ["navStart","navMore"].concat(ids).forEach(function(id){ var b=$(id); if(!b) return; var want=(id===cur)||(id==="navMore"&&more); if(want) b.setAttribute("aria-current","page"); else b.removeAttribute("aria-current") });
  var h=document.querySelector("header h1"); if(h) h.textContent=V6_TITLE[cur]||"Fotos";
}
new MutationObserver(function(){ setTimeout(v6Mark,0) }).observe(document.body,{subtree:true,attributes:true,attributeFilter:["hidden"]});

/* ---------- Kopfzeile: Status ---------- */
function v6Pills(){
  var el=$("v6pills"); if(!el) return;
  var on=online(), un=0, fail=0;
  try{ un=unsynced().n }catch(e){}
  try{ fail=extraFails() }catch(e){}
  S.photos.forEach(function(p){ if(!p.deleted&&photoState(p)==="f") fail++ });
  var nt=S.project?tkOpenList(S.project).length:0, late=S.project?tkOpenList(S.project).filter(function(t){return tkIsoLate(t.bis)}).length:0;
  var h='<span class="pill '+(on?"p-on":"p-off")+'"><i class="dot"></i>'+(on?"Online":"Offline")+'</span>';
  var sb=true, old1=0; try{ sb=localStorage.getItem("bf_sbaroff")!=="1" }catch(e){}
  if(sb){ try{ var uo=unsynced().oldest; if(uo) old1=Math.floor((Date.now()-uo)/864e5) }catch(e){}
    var lab=fail?"⚠ "+fail+" Fehler"+(un?" · ↑ "+un+" warten":""):(un?"↑ "+un+" warten"+(old1>=1?" · seit "+old1+(old1===1?" Tag":" Tagen"):""):"✓ Alles in Teams");
    if(!getCfg()) h+='<button type="button" class="pill p-warn" data-v6a="upl" title="Teams ist nicht eingerichtet. Deine Daten liegen nur auf diesem Gerät.">⚠ Nur auf diesem Gerät</button>';
    else h+='<button type="button" class="pill'+(fail||old1>=1?" p-bad":(un?" p-warn":" p-on"))+'" data-v6a="upl" title="Antippen: zeigt, was wartet und warum, mit Knopf „Jetzt senden“">'+lab+'</button>';
  } else
  h+='<button type="button" class="pill'+(fail?" p-bad":"")+'" data-v6a="upl" title="'+(fail?"Mit Fehler: antippen für einen neuen Versuch":"Antippen, um den Upload anzustoßen")+'">Uploads: '+un+(fail?" · "+fail+" Fehler":"")+'</button>';
  h+='<button type="button" class="pill '+(nt?(late?"p-bad":"p-warn"):"")+'" data-v6a="tasks">'+(nt?nt+" offene Aufgabe"+(nt===1?"":"n")+(late?" · "+late+" überfällig":""):"Keine offenen Aufgaben")+'</button>';
  if(el._s!==h){ el._s=h; el.innerHTML=h }
}

/* ---------- Mehr-Menü ---------- */
function v6MoreClose(){ var m=$("v6more"); if(m){ m.hidden=true } var b=$("navMore"); if(b) b.setAttribute("aria-expanded","false") }
function v6MoreOpen(){
  var m=$("v6more"); if(!m){ m=document.createElement("div"); m.id="v6more"; m.setAttribute("role","menu"); document.body.appendChild(m) }
  var h=V6_MORE.map(function(x){ return '<button type="button" role="menuitem" data-v6m="'+x[0]+'" style="--ic:var('+x[2]+')">'+esc(x[1])+'</button>' }).join("");
  if(S.simOffline) h+='<div class="sep"></div><button type="button" role="menuitem" data-v6m="netToggle" style="--ic:var(--i-set)">'+esc($("netToggle").textContent)+'</button>';
  if(!$("retryBtn").hidden) h+='<button type="button" role="menuitem" data-v6m="retryBtn" style="--ic:var(--i-set)">Upload erneut versuchen</button>';
  m.innerHTML=h; m.hidden=false; $("navMore").setAttribute("aria-expanded","true");
}
document.addEventListener("click",function(e){
  var m=$("v6more"); if(!m||m.hidden) return;
  if(e.target.closest("#v6more")||e.target.closest("#navMore")) return;
  v6MoreClose();
});
document.addEventListener("keydown",function(e){ if(e.key==="Escape"){ var m=$("v6more"); if(m&&!m.hidden){ v6MoreClose(); e.stopImmediatePropagation(); e.preventDefault() } } },true);

/* Klicks in der Leiste: Start, Fotos und Mehr werden hier behandelt, alle anderen Einträge übernimmt das Hauptmenü wie bisher */
$("rail").addEventListener("click",function(e){
  var b=e.target.closest("button"); if(!b||!v6on()) return;
  if(b.id==="navMore"){ e.stopImmediatePropagation(); e.stopPropagation(); var m=$("v6more"); if(m&&!m.hidden) v6MoreClose(); else v6MoreOpen(); return }
  v6MoreClose();
  if(b.id==="navStart"){ e.stopImmediatePropagation(); e.stopPropagation(); navCloseAll(function(){ v6Go("start") }); return }
  if(b.id==="navHome"){ e.stopImmediatePropagation(); e.stopPropagation(); navCloseAll(function(){ v6Go("fotos") }); return }
},true);
document.addEventListener("click",function(e){
  var b=e.target.closest("[data-v6m]"); if(!b) return;
  var id=b.getAttribute("data-v6m"); v6MoreClose(); var t=$(id); if(t) t.click();
});

/* ---------- Start ---------- */
function v6NextDate(pr){
  var out=null, today=isoToday();
  try{ schLive(schGet(pr)).forEach(function(i){ if(i.ph||!/^\d{4}-\d{2}-\d{2}$/.test(i.s||"")||i.s<today) return; var k=(i.ms?"0":"1")+i.s; if(!out||k<out.k) out={k:k,s:i.s,n:i.n||"Termin",ms:!!i.ms} }) }catch(e){}
  return out;
}
function v6Start(){
  var el=$("startView"); if(!el||!v6on()||v6.view!=="start") return;
  var pr=S.project;
  if(!pr){ el.innerHTML='<div class="v6-card"><h2>Willkommen bei BauLog</h2><p class="v6-sub">Wähle oben ein Projekt. Fotos, Besprechungen und Aufgaben gehören immer zu einem Projekt.</p><button type="button" class="primary" data-v6a="proj">Projekt wählen</button></div>'; return }
  var open=tkOpenList(pr), dated=open.filter(function(t){return t.bis}).length;
  var ph=S.photos.filter(function(p){return p.project===pr}).sort(function(a,b){return b.time-a.time});
  var up=ph.filter(function(p){return photoState(p)==="u"}).length, un=0; try{ un=unsynced().n }catch(e){}
  var notes=[];
  S.notes.filter(function(n){return n.project===pr&&!n.deleted&&!noteEmpty(n)}).forEach(function(n){ notes.push({t:n.time,id:n.id,k:"n",a:n.title||"Ohne Titel",b:n.loc||""}) });
  ph.filter(function(p){return p.note}).forEach(function(p){ notes.push({t:p.time,id:p.id,k:"p",a:p.note,b:p.loc}) });
  notes.sort(function(a,b){return b.t-a.t}); notes=notes.slice(0,3);
  var tasks=tkList(pr).slice().sort(function(a,b){return (b.m||0)-(a.m||0)}).slice(0,3);
  var nx=v6NextDate(pr);
  function card(l,n,s){ return '<div class="v6-card"><div class="v6-lbl">'+l+'</div><div class="v6-num">'+n+'</div><div class="v6-sub">'+s+'</div></div>' }
  var h='<div class="v6-g3">'
   +'<button type="button" class="primary v6-big" data-v6a="cam" style="--ic:var(--v6-cam)">Foto aufnehmen</button>'
   +'<button type="button" class="v6-big" data-v6a="note" style="--ic:var(--v6-note)">Notiz erstellen</button>'
   +'<button type="button" class="v6-big" data-v6a="task" style="--ic:var(--v6-task)">Aufgabe anlegen</button></div>'
   +v6ZtTile(pr)
   +'<div class="v6-g3">'+card("Offene Aufgaben",open.length,dated?dated+" mit Termin":"ohne Termin")+card("Hochgeladene Fotos",up,!getCfg()?"Teams nicht eingerichtet":(up===ph.length?"alle synchron":(ph.length-up)+" noch nicht im Team"))+'<button type="button" class="v6-card" data-v6a="upl" style="text-align:left;font:inherit;cursor:pointer;width:100%"><div class="v6-lbl">Uploads ausstehend</div><div class="v6-num">'+un+'</div><div class="v6-sub">'+(!getCfg()?"Teams nicht eingerichtet":(un?"Antippen: Liste anzeigen":"nichts wartet"))+'</div></button>'+'</div>'
   +'<div class="v6-g3">'
   +'<section class="v6-card"><h2>Letzte Fotos</h2>'+(ph.length?'<div class="v6-thumbs">'+ph.slice(0,4).map(function(p){ return '<button type="button" class="v6-th" data-v6a="photo" data-id="'+p.id+'"><div class="im" style="background-image:url('+(p.thumbAnn||p.thumb)+')"></div><b>'+esc(p.note||p.loc)+'</b></button>' }).join("")+'</div>':'<div class="v6-empty">Noch keine Fotos in diesem Projekt.</div>')+'</section>'
   +'<section class="v6-card"><h2>Letzte Notizen</h2>'+(notes.length?notes.map(function(n){ return '<button type="button" class="v6-rowi" data-v6a="note'+n.k+'" data-id="'+n.id+'"><div><b>'+esc(n.a.length>60?n.a.slice(0,58)+"…":n.a)+'</b><span>'+esc(n.b||"ohne Ort")+'</span></div></button>' }).join(""):'<div class="v6-empty">Noch keine Notizen.</div>')+'</section>'
   +'<section class="v6-card"><h2>Letzte Aufgaben</h2>'+(tasks.length?tasks.map(function(t){ var st=pjStOf(pr,t); return '<button type="button" class="v6-rowi" data-v6a="taskrow" data-id="'+t.id+'"><div><b>'+esc(t.was)+'</b><span>'+esc(st.n)+(t.wer?" · "+esc(t.wer):"")+(t.bis?" · "+esc(v6Fmt(t.bis)):"")+'</span></div></button>' }).join(""):'<div class="v6-empty">Noch keine Aufgaben.</div>')+'</section></div>'
   +'<section class="v6-card v6-next"><div class="grow"><div class="v6-lbl">Nächster Termin</div><div class="t">'+(nx?esc(nx.n)+' · '+esc(v6Fmt(nx.s)):'Noch kein Termin eingetragen')+'</div></div>'
   +'<button type="button" class="primary" data-v6a="meeting">Besprechung starten</button><button type="button" data-v6a="termin">'+(nx?"Termin ändern":"Termin anlegen")+'</button></section>';
  if(el._s!==h){ el._s=h; el.innerHTML=h }
}
/* ---------- Kachel Arbeitszeit (nur für dich sichtbar, nie in Berichten) ---------- */
function v6ZtToday(pr){ var d=shDay(Date.now()), t=0; try{ ztLive(pr).forEach(function(x){ if(ztDay(x.s)===d) t+=ztDur(x) }) }catch(e){} var r=ztRun(); if(r&&r.pr===pr) t+=Date.now()-r.s; return t }
function v6ZtClock(ms){ var s=Math.floor(ms/1000); return Math.floor(s/3600)+":"+pad(Math.floor(s/60)%60)+":"+pad(s%60) }
function v6ZtTile(pr){
  if(typeof ztRun!=="function") return "";
  var r=ztRun(), pz=store.get("bf_ztpause",null), run=r&&r.pr===pr, other=r&&r.pr!==pr, paused=!r&&pz&&pz.pr===pr;
  var h='<section class="v6-card v6-zt'+(run?' on':'')+'"><div class="grow"><div class="v6-lbl">Arbeitszeit'+(run?' · läuft':paused?' · Pause':'')+'</div>'
    +'<div class="t"><span id="v6ZtT">'+(run?v6ZtClock(Date.now()-r.s):'heute '+ztHm(v6ZtToday(pr)))+'</span>'+(run?' <span class="v6-sub">heute <span id="v6ZtD">'+ztHm(v6ZtToday(pr))+'</span> h</span>':'')+'</div>'
    +(other?'<div class="v6-sub">Läuft gerade bei „'+esc(r.pr)+'“</div>':'')+'</div>';
  if(run) h+='<button type="button" data-v6a="ztpause">Pause</button><button type="button" class="primary" data-v6a="ztstop">Stopp</button>';
  else if(paused) h+='<button type="button" class="primary" data-v6a="ztgo">Fortsetzen</button><button type="button" data-v6a="ztend">Beenden</button>';
  else if(!other) h+='<button type="button" class="primary" data-v6a="ztgo">Zeit starten</button>';
  else h+='<button type="button" data-v6a="ztstop">Dort stoppen</button>';
  return h+'</section>';
}
var v6ZtTk=bfTick("v6zt",function(){ var el=$("v6ZtT"), r=typeof ztRun==="function"?ztRun():null; if(el&&r&&r.pr===S.project){ el.textContent=v6ZtClock(Date.now()-r.s); var d=$("v6ZtD"); if(d) d.textContent=ztHm(v6ZtToday(r.pr)) } },1000,3000,function(){ var r=typeof ztRun==="function"?ztRun():null; return !!(r&&$("v6ZtT")) });   /* M3: Sekundentakt nur bei laufender Zeit */
document.addEventListener("click",function(e){
  var b=e.target.closest("[data-v6a]"); if(!b) return;
  var za=b.getAttribute("data-v6a");
  if(za==="ztgo"||za==="ztpause"||za==="ztstop"||za==="ztend"){
    var pr=S.project, r=ztRun(), pz=store.get("bf_ztpause",null);
    if(za==="ztgo"){ if(!pr){ toast("Bitte zuerst ein Projekt wählen."); return } var act=(pz&&pz.pr===pr&&pz.act)||store.get("bf_ztlastact","")||"Montage"; if(ztStart(pr,act,(pz&&pz.pr===pr&&pz.nt)||"")){ store.set("bf_ztlastact",act); store.del("bf_ztpause") } }
    else if(za==="ztpause"){ if(r){ store.set("bf_ztpause",{pr:r.pr,act:r.act,nt:r.nt||""}); ztStop(true) } }
    else if(za==="ztstop"){ ztStop(true); store.del("bf_ztpause") }
    else if(za==="ztend"){ store.del("bf_ztpause"); toast("Zeit beendet.") }
    try{ v6Start() }catch(x){} try{ renderAll() }catch(x){}
    if(v6ZtTk) v6ZtTk.wake();
    return;
  }
});
document.addEventListener("click",function(e){
  var b=e.target.closest("[data-v6a]"); if(!b) return;
  var a=b.getAttribute("data-v6a"), id=b.getAttribute("data-id");
  if(a==="room"||a==="all"){ v6.all=(a==="all"); v6Mode(); renderList(); return }
  if(a==="upl"){ if(!$("retryBtn").hidden) $("retryBtn").click(); else { try{ pump() }catch(x){} toast("Upload wird angestoßen.") } return }
  if(a==="tasks"){ $("tasksBtn").click(); return }
  if(a==="proj"){ $("projBtn").click(); return }
  if(!b.closest("#startView")) return;
  if(a==="cam"){ v6Go("fotos"); $("cam").click(); return }
  if(a==="note"){ navCloseAll(function(){ newNote(S.loc||"") }); return }
  if(a==="task"){ v6.tk.pre="new"; $("tasksBtn").click(); return }
  if(a==="taskrow"){ v6.tk.pre=id; $("tasksBtn").click(); return }
  if(a==="photo"){ var p=photoById(id); if(p) openModal(p); return }
  if(a==="notep"){ var q=photoById(id); if(q) openModal(q); return }
  if(a==="noten"){ var n=S.notes.filter(function(x){return x.id===id})[0]; if(n) navCloseAll(function(){ openNote(n) }); return }
  if(a==="meeting"){ navCloseAll(function(){ newNote("",null,"meeting") }); return }
  if(a==="termin"){ $("schedBtn").click(); return }
});

/* ---------- Fotos: Raumauswahl in Gruppen ---------- */
var V6_TS=["Hygiene","Labor","Technik"], V6_AL=["Flur","Aufzug","Treppenhaus","Parksituation"];
var V6_GR=[["BEHANDLUNG","num",function(l){return /^Behandlung \d+$/.test(l)}],["TECHNIK & SERVICE","",function(l){return V6_TS.indexOf(l)>=0}],["ALLGEMEIN","",function(l){return V6_AL.indexOf(l)>=0}]];
function v6Ord(a,b){ var all=V6_TS.concat(V6_AL), i=all.indexOf(a), k=all.indexOf(b); return (i<0?99:i)-(k<0?99:k) }
function v6Chips(){
  var wrap=$("chips"); if(!wrap||!v6on()) return;
  var btn={}; v6Q(".chip[data-loc]",wrap).forEach(function(b){ btn[b.getAttribute("data-loc")]=b });
  var plus=$("plusLoc"), used={}, frag=document.createDocumentFragment();
  function grp(lbl,cls,locs,extra){
    if(!locs.length&&!extra) return;
    var g=document.createElement("div"); g.className="v6grp "+cls; g.innerHTML='<div class="gl">'+esc(lbl)+'</div><div class="gc"></div>';
    var gc=g.lastChild;
    locs.forEach(function(l){
      var b=btn[l]; used[l]=1;
      var n=countAt(S.project,l); b.innerHTML=(cls==="num"?esc(l.replace(/^Behandlung /,"")):esc(l))+(n?' <span class="n">'+n+'</span>':"");
      b.setAttribute("aria-label",l+(n?", "+n+" Fotos":""));
      gc.appendChild(b);
    });
    if(extra) gc.appendChild(extra);
    frag.appendChild(g);
  }
  var own=rmLocs(S.project).filter(function(l){ return btn[l] });
  if(own.length){ own.forEach(function(l){ used[l]=1 }); grp("RÄUME DES PROJEKTS","",own); own.forEach(function(l){ delete btn[l] }) }
  V6_GR.forEach(function(g){ grp(g[0],g[1],Object.keys(btn).filter(g[2]).sort(g[1]==="num"?undefined:v6Ord)) });
  var rest=Object.keys(btn).filter(function(l){return !used[l]});
  rest.forEach(function(l){ var n=countAt(S.project,l); btn[l].innerHTML=esc(l)+(n?' <span class="n">'+n+'</span>':"") });
  grp("EIGENE","",rest,plus);
  wrap.innerHTML=""; wrap.appendChild(frag);
}

/* ---------- Aufgaben in zwei Spalten ---------- */
function v6tkBuild(){
  var sh=document.querySelector("#tasks>.sheet"); if(!sh||$("v6tk")) return;
  var d=document.createElement("div"); d.id="v6tk"; d.setAttribute("data-m","list");
  d.innerHTML='<div class="l"><div class="top"><h2>Aufgabenliste</h2><button type="button" class="primary v6-ic" data-k="new" style="--ic:var(--v6-plus)">Neu</button></div>'
   +'<input type="search" id="v6tkQ" placeholder="Aufgaben suchen …" aria-label="Aufgaben suchen" autocomplete="off">'
   +'<div class="fl" id="v6tkF"></div><div class="items" id="v6tkI"></div>'
   +'<div class="foot"><button type="button" class="small" data-k="sync">Abgleich mit Teams</button><button type="button" class="small" data-k="close">Schließen</button></div><div class="help" id="v6tkMsg" style="margin:0"></div></div>'
   +'<div class="r" id="v6tkR"></div>';
  sh.insertBefore(d,sh.firstChild);
  d.addEventListener("click",v6tkClick); d.addEventListener("input",v6tkInput); d.addEventListener("change",v6tkInput);
}
function v6tkTask(){ return v6.tk.sel?tkData(S.project).list.filter(function(x){return x.id===v6.tk.sel&&!x.del})[0]||null:null }
function v6tkVisible(){
  var pr=S.project, me=store.get("bf_me",""), mine=!!store.get("bf_mine",false)&&!!me, q=v6.tk.q.toLowerCase(), f=v6.tk.f;
  var l=tkList(pr).slice().sort(function(a,b){
    var da=a.status==="erledigt", db=b.status==="erledigt"; if(da!==db) return da?1:-1;
    return (a.bis||"9999").localeCompare(b.bis||"9999")||a.m-b.m;
  });
  return l.filter(function(t){
    if(f==="open"&&t.status==="erledigt") return false;
    if(f==="done"&&t.status!=="erledigt") return false;
    if(f==="mine"&&me&&(t.wer||"").toLowerCase().indexOf(me.toLowerCase())<0) return false;
    if(q&&((t.was||"")+" "+(t.wer||"")+" "+(t.desc||"")).toLowerCase().indexOf(q)<0) return false;
    return true;
  });
}
function v6tkList(){
  var pr=S.project, vis=v6tkVisible(), me=store.get("bf_me","");
  var chips=[["all","Alle"],["open","Offen"],["done","Erledigt"]]; if(me) chips.push(["mine","Meine"]);
  $("v6tkF").innerHTML=chips.map(function(c){ return '<button type="button" class="chip" data-k="f" data-f="'+c[0]+'" aria-pressed="'+(v6.tk.f===c[0])+'">'+c[1]+'</button>' }).join("");
  $("v6tkI").innerHTML=vis.length?vis.map(function(t){
    var st=pjStOf(pr,t), late=t.status!=="erledigt"&&tkIsoLate(t.bis);
    return '<button type="button" class="it'+(t.status==="erledigt"?" done":"")+'" data-k="pick" data-id="'+t.id+'" aria-selected="'+(t.id===v6.tk.sel)+'"><span class="r1"><b>'+esc(t.was)+'</b><span class="stp" style="--sc:'+esc(st.c)+'">'+esc(st.n)+'</span></span><span class="r2">'+(t.wer?esc(t.wer):"niemand zugeordnet")+(t.bis?' · <span class="'+(late?"late":"")+'">'+esc(v6Fmt(t.bis))+'</span>':"")+'</span></button>';
  }).join(""):'<div class="v6-empty">'+(v6.tk.q||v6.tk.f!=="all"?"Keine Aufgabe passt zum Filter.":"Noch keine Aufgaben. Mit „Neu“ legst du die erste an.")+'</div>';
}
function v6tkDetail(){
  var R=$("v6tkR"), pr=S.project, t=v6tkTask(), dr=v6.tk.draft;
  if(!t&&!v6.tk.isNew){ R.innerHTML='<div class="nopick">Wähle links eine Aufgabe oder lege mit „Neu“ eine an.</div>'; return }
  var o=t||dr||{was:"",wer:"",bis:"",desc:"",status:"offen",sx:"",att:[]}, cur=t?pjStOf(pr,t):null, sl=pjStatuses(pr);
  var curId=t?cur.id:(o.sx||(sl.filter(function(s){return s.k==="offen"})[0]||{}).id);
  var att=(o.att||[]).map(function(a){ var p=photoById(a.id); return '<button type="button" class="a" data-k="att" data-id="'+esc(a.id)+'"><div class="im" style="'+(p?'background-image:url('+(p.thumbAnn||p.thumb)+')':"")+'">'+(p?"":"Foto")+'</div><b>'+esc(a.b||(p&&p.loc)||"Foto")+'</b></button>' }).join("");
  R.innerHTML='<div><button type="button" class="small v6back" data-k="back">‹ Liste</button></div>'
   +'<div><span class="lb">Aufgabe</span><div class="ttlrow"><input type="text" class="ttl" id="v6tkT" maxlength="300" placeholder="Was ist zu tun?" aria-label="Aufgabe" value="'+esc(o.was)+'" autocomplete="off"><button type="button" class="small" id="v6tkDict" data-k="dict" '+($("tkDict")&&$("tkDict").hidden?"hidden":"")+'>Diktieren</button></div></div>'
   +'<div><span class="lb">Status</span><div class="segw" role="group" aria-label="Status">'+sl.map(function(s){ return '<button type="button" data-k="st" data-sid="'+esc(s.id)+'" aria-pressed="'+(s.id===curId)+'">'+esc(s.n)+'</button>' }).join("")+'</div></div>'
   +'<div class="g2"><div><label class="lb" for="v6tkW">Verantwortlicher</label><input type="text" id="v6tkW" maxlength="80" list="pjWho" value="'+esc(o.wer||"")+'" autocomplete="off"></div><div><label class="lb" for="v6tkB">Termin</label><input type="date" id="v6tkB" value="'+(/^\d{4}-\d{2}-\d{2}$/.test(o.bis||"")?o.bis:"")+'"></div></div>'
   +'<div><label class="lb" for="v6tkD">Beschreibung</label><textarea id="v6tkD" maxlength="2000" placeholder="Details, Absprachen, Ergebnis …">'+esc(o.desc||"")+'</textarea></div>'
   +'<div><span class="lb">Anhänge</span><div class="att">'+att+'<button type="button" class="add v6-ic" data-k="addatt" style="--ic:var(--v6-plus)">Foto</button></div></div>'
   +(t?'<div><button type="button" class="danger" data-k="del">Aufgabe löschen</button></div>':'')
   +'<div class="note" id="v6tkS">'+(t?"Änderungen werden automatisch gespeichert.":"Trage einen Titel ein, dann wird die Aufgabe angelegt.")+'</div>';
}
function v6tkRender(){
  if(!$("v6tk")) return;
  if(!S.project){ $("v6tkI").innerHTML=""; $("v6tkR").innerHTML='<div class="nopick">Bitte zuerst ein Projekt wählen.</div>'; return }
  v6tkList();
}
function v6tkOpened(){
  v6tkBuild(); var T=v6.tk; T.q=""; T.f="all"; T.draft=null; T.isNew=false; if($("v6tkQ")) $("v6tkQ").value="";
  var wide=window.matchMedia("(min-width:900px)").matches, vis=S.project?v6tkVisible():[];
  if(T.pre==="new"){ T.sel=null; T.isNew=true; T.draft={was:"",wer:"",bis:"",desc:"",status:"offen",sx:"",att:[]}; T.m="detail" }
  else if(T.pre){ T.sel=T.pre; T.m="detail" }
  else { var first=vis.filter(function(t){return t.status!=="erledigt"})[0]||vis[0]; T.sel=wide&&first?first.id:null; T.m=wide?"detail":"list" }
  T.pre=null; $("v6tk").setAttribute("data-m",T.m); v6tkRender(); v6tkDetail();
  if(T.isNew){ var i=$("v6tkT"); if(i) i.focus() }
}
function v6tkSaveNow(){
  var pr=S.project; if(!pr||!$("v6tkT")) return;
  var f={was:$("v6tkT").value.trim().slice(0,300),wer:$("v6tkW").value.trim().slice(0,80),bis:$("v6tkB").value,desc:$("v6tkD").value.slice(0,2000)}, T=v6.tk, t=v6tkTask(), msg=$("v6tkS");
  if(t){
    if(!f.was){ if(msg) msg.textContent="Der Titel darf nicht leer sein."; return }
    if(t.was!==f.was||t.wer!==f.wer||t.bis!==f.bis||(t.desc||"")!==f.desc){ tkUpdate(pr,t.id,f); if(msg) msg.textContent="Gespeichert."; v6tkList() }
    return;
  }
  var dr=T.draft||(T.draft={att:[]}); Object.keys(f).forEach(function(k){dr[k]=f[k]});
  if(!f.was) return;
  var nt=tkAdd(pr,{was:f.was,wer:f.wer,bis:f.bis,status:dr.status||"offen"});
  if(!nt) return;
  var ex={desc:f.desc}; if(dr.sx) ex.sx=dr.sx; if(dr.att&&dr.att.length) ex.att=dr.att.slice();
  tkUpdate(pr,nt.id,ex); T.sel=nt.id; T.isNew=false; T.draft=null; v6tkList(); v6tkDetail();
  var m2=$("v6tkS"); if(m2) m2.textContent="Angelegt und gespeichert.";
}
function v6tkInput(e){
  var id=e.target.id; if(id==="v6tkQ"){ v6.tk.q=e.target.value.trim(); v6tkList(); return }
  if(id==="v6tkT"||id==="v6tkW"||id==="v6tkB"||id==="v6tkD"){ clearTimeout(v6.tk.tm); v6.tk.tm=setTimeout(v6tkSaveNow,id==="v6tkB"?0:500) }
}
function v6tkClick(e){
  var b=e.target.closest("[data-k]"); if(!b) return; var k=b.getAttribute("data-k"), T=v6.tk, pr=S.project;
  if(k==="close"){ clearTimeout(T.tm); v6tkSaveNow(); $("tkClose").click(); return }
  if(k==="sync"){ $("v6tkMsg").textContent="Gleiche mit Teams ab …"; tkSync(true).then(function(){ $("v6tkMsg").textContent=$("tkMsg").textContent||"" }); return }
  if(k==="f"){ T.f=b.getAttribute("data-f"); v6tkList(); return }
  if(k==="new"){ clearTimeout(T.tm); v6tkSaveNow(); T.sel=null; T.isNew=true; T.draft={was:"",wer:"",bis:"",desc:"",status:"offen",sx:"",att:[]}; T.m="detail"; $("v6tk").setAttribute("data-m","detail"); v6tkList(); v6tkDetail(); var i=$("v6tkT"); if(i) i.focus(); return }
  if(k==="pick"){ clearTimeout(T.tm); v6tkSaveNow(); T.sel=b.getAttribute("data-id"); T.isNew=false; T.draft=null; T.m="detail"; $("v6tk").setAttribute("data-m","detail"); v6tkList(); v6tkDetail(); return }
  if(k==="back"){ clearTimeout(T.tm); v6tkSaveNow(); T.m="list"; $("v6tk").setAttribute("data-m","list"); return }
  if(k==="dict"){ dictToggle(b,$("v6tkT"),function(t){ var m=$("v6tkS"); if(m) m.textContent=t }); return }
  if(k==="st"){
    var it=pjStatuses(pr).filter(function(s){return s.id===b.getAttribute("data-sid")})[0]; if(!it) return;
    var t=v6tkTask();
    if(t){ tkUpdate(pr,t.id,{status:it.k,sx:it.id}); v6tkList(); v6tkDetail() }
    else { (T.draft||(T.draft={att:[]})).status=it.k; T.draft.sx=it.id; v6Q(".segw button",$("v6tkR")).forEach(function(x){ x.setAttribute("aria-pressed",String(x===b)) }) }
    return;
  }
  if(k==="del"){
    if(b.getAttribute("data-sure")!=="1"){ b.setAttribute("data-sure","1"); b.textContent="Wirklich löschen?"; setTimeout(function(){ if(b.isConnected){ b.removeAttribute("data-sure"); b.textContent="Aufgabe löschen" } },3500); return }
    var t2=v6tkTask(); if(t2){ tkUpdate(pr,t2.id,{del:true}); T.sel=null; var f=v6tkVisible()[0]; T.sel=f?f.id:null; v6tkList(); v6tkDetail() }
    return;
  }
  if(k==="att"){ var p=photoById(b.getAttribute("data-id")); if(p) openModal(p); else toast("Dieses Foto liegt nicht auf diesem Gerät."); return }
  if(k==="addatt"){
    var cur=(v6tkTask()||T.draft||{}).att||[];
    v6Pick(cur.map(function(a){return a.id}),function(ids){
      var ph=ids.map(function(id){ var p=photoById(id); return {id:id,b:p?(p.note||p.loc):"Foto"} });
      var t3=v6tkTask(); if(t3) tkUpdate(pr,t3.id,{att:ph}); else (T.draft||(T.draft={})).att=ph;
      v6tkDetail();
    });
  }
}
/* Foto-Auswahl für Anhänge */
function v6Pick(sel,cb){
  var ph=S.photos.filter(function(p){return p.project===S.project}).sort(function(a,b){return b.time-a.time}).slice(0,60), on={}; sel.forEach(function(i){on[i]=1});
  var d=document.createElement("div"); d.className="v6pick";
  d.innerHTML='<div class="box" role="dialog" aria-label="Fotos auswählen"><b>Fotos als Anhang wählen</b><div class="gr">'+(ph.length?ph.map(function(p){ return '<button type="button" data-id="'+p.id+'" aria-pressed="'+(!!on[p.id])+'" title="'+esc(p.note||p.loc)+'" style="background-image:url('+(p.thumbAnn||p.thumb)+')"></button>' }).join(""):'<div class="v6-empty">Noch keine Fotos im Projekt.</div>')+'</div><div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" data-x="0">Abbrechen</button><button type="button" class="primary" data-x="1">Übernehmen</button></div></div>';
  document.body.appendChild(d);
  d.addEventListener("click",function(e){
    var b=e.target.closest("button"); if(!b){ if(e.target===d) d.remove(); return }
    if(b.hasAttribute("data-id")){ var id=b.getAttribute("data-id"); on[id]=!on[id]; b.setAttribute("aria-pressed",String(!!on[id])); return }
    if(b.getAttribute("data-x")==="1") cb(Object.keys(on).filter(function(i){return on[i]}));
    d.remove();
  });
}

/* ---------- Protokoll: A4-Vorschau neben dem Formular ---------- */
function v6ppData(){
  var o; try{ o=pfGet() }catch(e){ o=null } if(!o) return null;
  try{ var d=protNorm(o); if($("protTk")&&$("protTk").checked) d.aufgaben=tkForProtocol(S.project,d.aufgaben); return d }catch(e){ return null }
}
function v6ppRender(){
  var box=$("v6pp"); if(!box||!v6on()||$("protModal").hidden) return;
  var d=v6ppData(); if(!d) return;
  var nr=$("protNr")&&$("protNr").value?$("protNr").value:"001";
  box.innerHTML='<div class="cap">Live-Vorschau des Protokolls</div>'+protPreviewHtml(d,nr,S.project,[]);
}
function v6ppBuild(){
  var sh=document.querySelector("#protModal>.sheet"); if(!sh||$("v6pp")) return;
  var d=document.createElement("aside"); d.id="v6pp"; d.setAttribute("aria-label","Vorschau"); sh.insertBefore(d,sh.firstChild);
}

/* ---------- Gespräch: Live-Protokoll neben der Notiz ---------- */
function v6lpBuild(){
  var ed=$("noteEd"); if(!ed||$("v6lp")) return;
  var d=document.createElement("aside"); d.id="v6lp"; d.setAttribute("aria-label","Live-Protokoll");
  d.innerHTML='<div class="tabs" role="tablist"></div><div class="pane" id="v6lpP"></div><div class="add" id="v6lpA"></div>';
  ed.appendChild(d);
  d.addEventListener("click",v6lpClick);
}
function v6lpForm(){ var raw=store.get("bf_protform|"+S.project,""), o=null; try{ o=raw?JSON.parse(raw):null }catch(e){} return o||pfDefaults() }
function v6lpSave(o){ store.set("bf_protform|"+S.project,JSON.stringify(o)) }
function v6lpRender(){
  var d=$("v6lp"); if(!d||!v6on()||$("noteEd").hidden) return;
  var T=v6.lp.tab, tabs=[["prot","Protokoll"],["task","Aufgaben"],["foto","Fotos"],["anl","Anlagen"]];
  d.querySelector(".tabs").innerHTML=tabs.map(function(x){ return '<button type="button" role="tab" data-lp="tab" data-t="'+x[0]+'" aria-pressed="'+(T===x[0])+'">'+x[1]+'</button>' }).join("");
  var P=$("v6lpP"), A=$("v6lpA"), pr=S.project, h="", add="";
  if(T==="prot"){
    var f=v6lpForm(), dd; try{ dd=protNorm(f); dd.aufgaben=tkForProtocol(pr,dd.aufgaben) }catch(e){ dd=null }
    h=dd?protPreviewHtml(dd,"001",pr,[]):'<div class="v6-empty">Noch kein Protokoll-Inhalt.</div>';
    add='<input type="text" id="v6lpTn" placeholder="Teilnehmer hinzufügen (Name)" aria-label="Teilnehmer" maxlength="80"><button type="button" class="small" data-lp="addt">+ Teilnehmer</button>';
  } else if(T==="task"){
    var ot=tkOpenList(pr); h=ot.length?ot.map(function(t){ return '<div class="li"><b>'+esc(t.was)+'</b><span class="v6-sub">'+esc(t.wer||"")+(t.bis?" · "+esc(v6Fmt(t.bis)):"")+'</span></div>' }).join(""):'<div class="v6-empty">Keine offenen Aufgaben.</div>';
    add='<input type="text" id="v6lpTk" placeholder="Neue Aufgabe" aria-label="Neue Aufgabe" maxlength="300"><button type="button" class="small" data-lp="addk">+ Aufgabe</button>';
  } else if(T==="foto"){
    var ph=S.photos.filter(function(p){return p.project===pr}).sort(function(a,b){return b.time-a.time}).slice(0,18);
    h=ph.length?'<div class="ph3">'+ph.map(function(p){ return '<img alt="'+esc(p.note||p.loc)+'" data-pid="'+p.id+'" draggable="true" title="Auf die Seite ziehen oder antippen" src="'+(p.thumbAnn||p.thumb)+'">' }).join("")+'</div>':'<div class="v6-empty">Noch keine Fotos im Projekt.</div>';
  } else {
    var n=nt&&nt.n; h='<div class="li"><b>Notiz: '+esc(n&&n.title||"")+'</b><span class="v6-sub">'+(n?n.pages.length+" Seite"+(n.pages.length===1?"":"n"):"")+'</span></div>'+(n&&n.photoName?'<div class="li"><b>Foto: '+esc(n.photoName)+'</b></div>':"");
  }
  if(P._s!==T+"|"+h){ P._s=T+"|"+h; P.innerHTML=h }
  if(A._s!==add){ A._s=add; A.innerHTML=add }
}
function v6lpClick(e){
  var im=e.target.closest("img[data-pid]");
  if(im){ var ph=photoById(im.getAttribute("data-pid")); if(ph&&typeof ntInsertImg==="function"){ ntInsertImg(ph.annBlob||ph.blob).catch(function(){}); toast("Foto auf die Seite gelegt.") } return }
  var b=e.target.closest("[data-lp]"); if(!b) return; var k=b.getAttribute("data-lp");
  if(k==="tab"){ v6.lp.tab=b.getAttribute("data-t"); v6lpRender(); return }
  if(k==="addt"){
    var i=$("v6lpTn"), nm=i&&i.value.trim(); if(!nm) return;
    var f=v6lpForm(); f.teilnehmer=(f.teilnehmer||[]).concat([{name:nm,firma:"",funktion:""}]); v6lpSave(f); i.value=""; v6lpRender(); return
  }
  if(k==="addk"){
    var j=$("v6lpTk"), w=j&&j.value.trim(); if(!w) return;
    tkAdd(S.project,{was:w,wer:"",bis:"",status:"offen",src:"gespraech"}); j.value=""; v6lpRender(); return
  }
}
function v6lpShow(){
  var ed=$("noteEd"); if(!ed) return;
  var on=v6on()&&!ed.hidden; ed.classList.toggle("v6live",on);
  if(on){ v6lpBuild(); v6lpRender() }
  try{ if(nt&&nt.n&&!ed.hidden) sizeNote() }catch(e){}
}

/* ---------- Anbindung an vorhandene Funktionen (ohne deren Dateien zu ändern) ---------- */
function v6Render(){ v6Mode(); v6Pills(); v6Place(); v6Start(); v6Mark(); if(typeof v6ZtTk!=="undefined"&&v6ZtTk) v6ZtTk.wake() }
(function(){
  function wrap(name,after){ var f=window[name]; if(typeof f!=="function") return; window[name]=function(){ var r=f.apply(this,arguments); try{ after() }catch(e){ if(window.console) console.warn("v06",e) } return r } }
  wrap("renderStatus",function(){ v6Pills(); if(v6.view==="start") v6Start() });
  wrap("tkBar",function(){ v6Pills(); if(v6.view==="start") v6Start(); if(!$("tasks").hidden&&v6on()) v6tkRender(); v6lpRender() });
  wrap("renderChips",function(){ v6Chips(); v6Place() });
  wrap("renderAll",function(){ v6Start() });
  wrap("tkRender",function(){ if(v6on()&&!$("tasks").hidden) v6tkRender() });
  wrap("renderNoteList",function(){ v6Start() });
  /* Panels, die als Seite unter der Kopfzeile erscheinen */
  ["tasks","protModal","sched","stats","overview","projSet"].forEach(function(id){ var m=$(id); if(m) m.classList.add("v6page") });
  var hw=document.querySelector("header .wrap"); if(hw&&!$("v6pills")){ var pl=document.createElement("div"); pl.id="v6pills"; pl.setAttribute("aria-label","Status"); hw.appendChild(pl) }
  v6tkBuild(); v6ppBuild(); v6lpBuild();
  new MutationObserver(function(){ if(!$("tasks").hidden) { if(v6on()) v6tkOpened() } }).observe($("tasks"),{attributes:true,attributeFilter:["hidden"]});
  new MutationObserver(function(){ if(!$("protModal").hidden) setTimeout(v6ppRender,60) }).observe($("protModal"),{attributes:true,attributeFilter:["hidden"]});
  new MutationObserver(function(){ setTimeout(v6lpShow,30) }).observe($("noteEd"),{attributes:true,attributeFilter:["hidden"]});
  var pb=$("pfBox"); if(pb){ pb.addEventListener("input",function(){ clearTimeout(v6.timer); v6.timer=setTimeout(v6ppRender,200) }); pb.addEventListener("click",function(){ clearTimeout(v6.timer); v6.timer=setTimeout(v6ppRender,200) }) }
  var tk2=$("protTk"); if(tk2) tk2.addEventListener("change",v6ppRender);
  var ne=$("noteEd"); if(ne){ ne.addEventListener("pointerup",function(){ clearTimeout(v6.timer); v6.timer=setTimeout(v6lpRender,400) }); ne.addEventListener("input",function(){ clearTimeout(v6.timer); v6.timer=setTimeout(v6lpRender,400) }) }
  var sel=$("designSel"); if(sel) sel.addEventListener("change",function(){ setTimeout(function(){ v6Labels(); v6Render(); v6Chips(); renderChips(); renderList(); v6lpShow() },0) });
  v6Labels();
})();
window.addEventListener("online",v6Pills); window.addEventListener("offline",v6Pills);

/* Fotos aus der rechten Spalte auf die Notizseite ziehen */
(function(){
  var st=$("ntStage"); if(!st) return;
  document.addEventListener("dragstart",function(e){ var im=e.target&&e.target.closest&&e.target.closest("img[data-pid]"); if(im&&e.dataTransfer){ e.dataTransfer.setData("text/x-baulog-photo",im.getAttribute("data-pid")); e.dataTransfer.effectAllowed="copy" } });
  st.addEventListener("dragover",function(e){ if(e.dataTransfer&&Array.prototype.indexOf.call(e.dataTransfer.types||[],"text/x-baulog-photo")>=0){ e.preventDefault(); e.dataTransfer.dropEffect="copy" } });
  st.addEventListener("drop",function(e){
    var id=e.dataTransfer&&e.dataTransfer.getData("text/x-baulog-photo"); if(!id) return; e.preventDefault();
    var ph=photoById(id); if(ph&&typeof ntInsertImg==="function") ntInsertImg(ph.annBlob||ph.blob).catch(function(){});
  });
})();

$("itBtn")&&$("itBtn").addEventListener("click",function(){ if(typeof pjOpen==="function") pjOpen("it") });
