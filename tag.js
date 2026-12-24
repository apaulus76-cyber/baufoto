"use strict";
/* BauLog: Arbeitstag. (1) Status-Punkt oben rechts und Kachel „Heute im Blick“ auf der Startseite,
   (2) Randreiter am rechten Rand auf allen Seiten: Foto, Aufgabe, Notiz, zurück zur Startseite. */
(function(){
  function E(s){ return String(s==null?"":s).replace(/[&<>"]/g,function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c] }) }
  function today(){ return isoToday() }
  function fmt(s){ var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s||""); return m?m[3]+"."+m[2]+".":(s||"") }
  /* ---------- Status-Punkt ---------- */
  function counts(){
    var un=0,fail=0; try{ un=unsynced().n }catch(e){} try{ fail=extraFails() }catch(e){}
    S.photos.forEach(function(p){ if(!p.deleted&&photoState(p)==="f") fail++ });
    return {un:un,fail:fail,on:online()};
  }
  function dot(){
    var b=document.getElementById("stDot");
    if(!b){ b=document.createElement("button"); b.id="stDot"; b.type="button"; b.setAttribute("data-v6a","upl"); document.body.appendChild(b) }
    var ed=document.querySelector(".editor:not([hidden]),#live:not([hidden])"); b.style.display=ed?"none":"";
    var c=counts(),k=c.fail?"bad":(c.un?(c.on?"warn":"off"):(c.on?"ok":"off"));
    var t=c.fail?c.fail+" Übertragung(en) mit Fehler. Antippen für Details.":(c.un?c.un+" Datei(en) warten auf Übertragung"+(c.on?"":" (offline)")+". Antippen für Details.":(!getCfg()?"Teams nicht eingerichtet. Daten liegen nur auf diesem Gerät.":(c.on?"Alles übertragen, online.":"Offline, nichts wartet.")));
    if(b._k!==k+c.un+c.fail){ b._k=k+c.un+c.fail; b.className="st-"+k; b.title=t; b.setAttribute("aria-label",t); b.innerHTML='<i></i>'+(c.un?'<span>'+c.un+'</span>':'') }
  }
  setInterval(dot,2500); setTimeout(dot,600);
  /* ---------- Heute im Blick (Startseite) ---------- */
  function extra(){
    var pr=S.project; if(!pr) return "";
    var h='<section class="v6-card tg-card" id="tgX"><h2>Heute im Blick</h2>';
    try{ if(window.vsHtml) h+=vsHtml() }catch(e){}
    var pend=[]; S.photos.forEach(function(p){ if(p.project===pr&&!p.deleted&&photoState(p)!=="u") pend.push(p) });
    var pn=0; S.notes.forEach(function(n){ if(n.project===pr&&!n.deleted&&!noteEmpty(n)&&(!n.ready||!noteAllUp(n))) pn++ });
    h+='<div class="tg-sec"><div class="v6-lbl">Noch nicht übertragen</div>';
    if(pend.length||pn){ h+='<button type="button" class="v6-rowi" data-v6a="upl"><div><b>'+pend.length+' Foto'+(pend.length===1?"":"s")+(pn?' und '+pn+' Notiz'+(pn===1?"":"en"):"")+'</b><span>'+(online()?"Antippen: Liste ansehen und jetzt senden":"Offline: wird gesendet, sobald Netz da ist")+'</span></div></button>' }
    else h+='<div class="v6-sub">'+(getCfg()?"Alles ist im Team.":"Teams ist nicht eingerichtet. Deine Daten liegen nur auf diesem Gerät.")+'</div>';
    h+='</div>';
    try{ if(window.sp2Warn&&sp2Warn()) h+='<div class="tg-sec"><button type="button" class="v6-rowi tg-late" data-tg="spei"><div><b>Speicher auf dem Gerät wird knapp</b><span>Antippen: Übersicht und Aufräumen</span></div></button></div>' }catch(e){}
    var dates=[]; try{ schLive(schGet(pr)).forEach(function(i){ if(i.ph||!/^\d{4}-\d{2}-\d{2}$/.test(i.s||"")||i.s<today()) return; dates.push(i) }) }catch(e){}
    dates.sort(function(a,b){ return a.s<b.s?-1:a.s>b.s?1:0 });
    h+='<div class="tg-sec"><div class="v6-lbl">Nächste Termine</div>'+(dates.length?dates.slice(0,3).map(function(i){ return '<button type="button" class="v6-rowi" data-tg="cal"><div><b>'+E(i.n||"Termin")+'</b><span>'+E(fmt(i.s))+(i.s===today()?" · heute":"")+'</span></div></button>' }).join(""):'<div class="v6-sub">Keine kommenden Termine.</div>')+'</div>';
    var tk=tkOpenList(pr).filter(function(t){ return /^\d{4}-\d{2}-\d{2}$/.test(t.bis||"") }).sort(function(a,b){ return a.bis<b.bis?-1:1 });
    h+='<div class="tg-sec"><div class="v6-lbl">Offene Aufgaben mit Frist</div>'+(tk.length?tk.slice(0,5).map(function(t){ var late=tkIsoLate(t.bis); return '<button type="button" class="v6-rowi'+(late?' tg-late':'')+'" data-tg="task" data-id="'+E(t.id)+'"><div><b>'+E(t.was.length>60?t.was.slice(0,58)+"…":t.was)+'</b><span>'+(late?"überfällig seit ":"bis ")+E(tkDate(t.bis))+(t.wer?" · "+E(t.wer):"")+'</span></div></button>' }).join(""):'<div class="v6-sub">Keine offenen Aufgaben mit Frist.</div>')+'</div>';
    return h+'</section>';
  }
  var o=window.v6Start;
  if(typeof o==="function") window.v6Start=function(){
    var r=o.apply(this,arguments), el=document.getElementById("startView"); if(!el||!window.v6on||!v6on()) return r;
    var h=""; try{ h=extra() }catch(e){}
    var x=document.getElementById("tgX");
    if(!h){ if(x) x.remove(); return r }
    if(!x||x._h!==h){ var w=document.createElement("div"); w.innerHTML=h; var n=w.firstChild; n._h=h; if(x) x.replaceWith(n); else el.insertBefore(n,el.firstChild?el.firstChild.nextSibling:null) }
    return r;
  };
  document.addEventListener("click",function(e){
    var b=e.target.closest("#tgX [data-tg]"); if(!b) return; var k=b.getAttribute("data-tg");
    if(k==="spei"||k==="cal") ovOpen(k);
    else if(k==="task"){ try{ v6.tk.sel=b.getAttribute("data-id"); v6.tk.m="list" }catch(x){} document.getElementById("tasksBtn").click() }
  });
  /* ---------- Randreiter ---------- */
  function tab(){
    var t=document.getElementById("qkTab"); if(t) return t;
    t=document.createElement("div"); t.id="qkTab"; t.hidden=false;
    t.innerHTML='<button type="button" class="qk-h" id="qkH" aria-label="Schnellzugriff öffnen" aria-expanded="false"><i class="qk-c"></i></button><div class="qk-b" id="qkB" hidden>'
      +'<button type="button" data-qk="cam"><b>Foto</b></button><button type="button" data-qk="task"><b>Aufgabe</b></button><button type="button" data-qk="note"><b>Notiz</b></button><button type="button" data-qk="mic"><b>Sprechen</b></button><button type="button" data-qk="start"><b>Start</b></button></div>';
    document.body.appendChild(t);
    t.addEventListener("click",function(e){
      var h=e.target.closest("#qkH"); if(h){ var b=document.getElementById("qkB"); b.hidden=!b.hidden; h.setAttribute("aria-expanded",b.hidden?"false":"true"); return }
      var a=e.target.closest("[data-qk]"); if(!a) return; var k=a.getAttribute("data-qk");
      if(k==="cam"){ var c=document.getElementById("cam"); if(c) c.click(); if(!S.project) toast("Wähle zuerst ein Projekt."); }
      else if(k==="task"){ if(!S.project){ toast("Wähle zuerst ein Projekt."); return } try{ v6.tk.pre="new" }catch(x){} document.getElementById("tasksBtn").click() }
      else if(k==="note"||k==="mic"){ if(!S.project){ toast("Wähle zuerst ein Projekt."); return } navCloseAll(function(){ newNote(S.loc||""); if(k==="mic") setTimeout(function(){ var d=document.getElementById("ntDict"),t=document.getElementById("ntText"); if(d&&!d.hidden){ d.click(); return } if(t){ try{ t.focus() }catch(x){} } toast("Tippe ins Textfeld und dann auf das Mikrofon der Tastatur, um zu sprechen.") },350) }) }
      else if(k==="start"){ navCloseAll(function(){ v6Go("start") }) }
      document.getElementById("qkB").hidden=true; document.getElementById("qkH").setAttribute("aria-expanded","false");
    });
    document.addEventListener("pointerdown",function(e){ var b=document.getElementById("qkB"); if(b&&!b.hidden&&!e.target.closest("#qkTab")){ b.hidden=true; document.getElementById("qkH").setAttribute("aria-expanded","false") } },true);
    return t;
  }
  function vis(){
    var t=tab(),hide=false;
    if(!S.project) hide=true;
    var bl=document.querySelectorAll(".editor:not([hidden]),.modal:not([hidden]):not(#tasks),#live:not([hidden]),#csDlg:not([hidden]),#impDlg:not([hidden]),#ptDlg:not([hidden])"); if(bl.length) hide=true;
    var mt=document.getElementById("mtTab"); if(mt&&!mt.hidden&&mt.getClientRects().length) hide=true;
    var mb=document.getElementById("mtBar"); if(mb&&!mb.hidden&&mb.getClientRects().length) hide=true;
    t.style.display=hide?"none":"";
  }
  /* M3: Sichtbarkeit sofort, wenn sich ein hidden-Attribut ändert; sonst nur alle 5 s als Sicherung (statt alle 700 ms) */
  var tagOff=false; try{ tagOff=store.get("bf_tagvisoff",false)===true }catch(e){}
  if(tagOff) setInterval(vis,700); else { var tgT=0; new MutationObserver(function(){ clearTimeout(tgT); tgT=setTimeout(vis,60) }).observe(document.body,{subtree:true,attributes:true,attributeFilter:["hidden"]}); setInterval(vis,5000) }
  setTimeout(vis,500);
})();
