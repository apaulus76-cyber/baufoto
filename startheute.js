"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 8.0: Startseite „Heute“ mit drei Listen über alle Projekte (Termine, Fällig, Wartet auf) und aufgeräumtes Menü.
   Die bisherige Startseite bleibt erhalten und ist über „Alle Werkzeuge der Startseite“ erreichbar. Abschalten: localStorage bf_s3off = true. */
(function(){
  if(typeof v6Start!=="function"||typeof tkProjects!=="function"||typeof tkList!=="function") return;
  if(store.get("bf_s3off",false)===true) return;

  var css=document.createElement("style");
  css.textContent='body[data-v6] #startView:not(.s3-all)>:not(#s3X){display:none!important}'
    +'#s3X{display:flex;flex-direction:column;gap:14px;margin-bottom:14px}'
    +'#s3X .s3-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(320px,100%),1fr));gap:14px;align-items:start}'
    +'#s3X section{background:var(--surface,#fff);border:1px solid rgba(128,128,128,.25);border-radius:10px;padding:14px}'
    +'#s3X h2{margin:0 0 6px;font-size:16px}'
    +'#s3X .s3-row{display:flex;gap:8px;align-items:center;border-top:1px solid rgba(128,128,128,.18)}'
    +'#s3X .s3-main{flex:1;min-width:0;text-align:left;background:none;border:0;padding:9px 0;min-height:44px;font:inherit;color:inherit;cursor:pointer}'
    +'#s3X .s3-main b{display:block;font-weight:600}#s3X .s3-main span{display:block;font-size:13px;opacity:.75}'
    +'#s3X .s3-late span{color:var(--bad,#B3261E);opacity:1}'
    +'#s3X .s3-ok{width:44px;height:44px;flex:none}'
    +'#s3X .s3-empty{opacity:.7;padding:8px 0}'
    +'#s3X .s3-bar{display:flex;flex-wrap:wrap;gap:8px}#s3X .s3-bar button{min-height:44px;width:auto}'
    +'#s3X #dkStartBtn{order:5;min-height:44px;width:auto;font-size:inherit}body[data-v6] #rail #navMore{display:flex!important}'
    +'body[data-v6] #rail #vlBtn,body[data-v6] #rail #lvBtn,body[data-v6] #rail #wnBtn,body[data-v6] #rail #statBtn,body[data-v6] #rail #chatBtn,body[data-v6] #rail #ovBtn{display:none!important}';
  document.head.appendChild(css);

  /* Menü: selten genutzte Einträge unter „Werkzeuge“ */
  if(typeof V6_MORE!=="undefined") [["vlBtn","Verlauf","--i-sched"],["lvBtn","Live","--i-home"],["wnBtn","Fenster","--i-home"]].forEach(function(m){
    if(document.getElementById(m[0])&&!V6_MORE.some(function(x){ return x[0]===m[0] })) V6_MORE.push(m) });
  var ms=document.querySelector("#navMore span"); if(ms) ms.textContent="Werkzeuge";
  var mb=document.getElementById("navMore"); if(mb) mb.setAttribute("aria-label","Werkzeuge");

  if(typeof V6_TITLE!=="undefined") V6_TITLE.navStart="Heute";
  var ns=document.querySelector("#navStart span"); if(ns) ns.textContent="Heute";

  var all=false;
  function iso(n){ var d=new Date(); d=new Date(d.getFullYear(),d.getMonth(),d.getDate()+n); return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate()) }
  function de(i){ var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(i||""); return m?m[3]+"."+m[2]+".":"" }
  function projects(){ return tkProjects().filter(function(p){ try{ return !tkData(p).del }catch(e){ return false } }) }
  function row(act,pr,id,title,sub,late,done){
    return '<div class="s3-row'+(late?" s3-late":"")+'">'+(done?'<button type="button" class="s3-ok" data-s3="done" data-pr="'+esc(pr)+'" data-id="'+esc(id)+'" aria-label="Erledigt">✓</button>':"")
      +'<button type="button" class="s3-main" data-s3="'+act+'" data-pr="'+esc(pr)+'" data-id="'+esc(id)+'"><b>'+esc(title)+'</b><span>'+esc(sub)+'</span></button></div>';
  }
  function data(){
    var today=isoToday(), week=iso(7), termine=[], faellig=[], wartet=[];
    try{ if(window.hdEvents){ var ev=hdEvents(today,week); Object.keys(ev).sort().forEach(function(d){ ev[d].forEach(function(e){
      termine.push({d:d,pr:e.pr||"",t:e.t,s:e.s||""}) }) }) } }catch(e){}
    projects().forEach(function(pr){
      try{ tkList(pr).forEach(function(t){
        if(t.status==="erledigt") return;
        if(t.status==="blockiert"){ wartet.push({kind:"task",pr:pr,id:t.id,t:t.was,wer:t.wer||"",m:+t.m||0}); return }
        if(/^\d{4}-\d{2}-\d{2}$/.test(t.bis||"")&&t.bis<=week) faellig.push({pr:pr,id:t.id,t:t.was,bis:t.bis,wer:t.wer||""});
      }) }catch(e){}
      try{ pjLive(pjGet(pr),"rl").forEach(function(x){ if(x.st==="zur Freigabe") wartet.push({kind:"plan",pr:pr,id:x.id,t:"Planfreigabe: "+(x.n||"Plan"),wer:"",m:+x.m||0,fr:x.fr||""}) }) }catch(e){}
    });
    faellig.sort(function(a,b){ return a.bis.localeCompare(b.bis) });
    wartet.sort(function(a,b){ return a.m-b.m });
    return {termine:termine,faellig:faellig,wartet:wartet};
  }
  function box(title,rows,empty){
    var key=title, max=12, more=rows.length>max&&!open[key];
    return '<section><h2>'+title+' ('+rows.length+')</h2>'+(rows.length?(more?rows.slice(0,max):rows).join(""):'<div class="s3-empty">'+empty+'</div>')
      +(more?'<button type="button" class="small" data-s3="more" data-id="'+key+'">Alle '+rows.length+' anzeigen</button>':"")+'</section>';
  }
  var open={};
  function html(){
    var x=data(), today=isoToday(), now=Date.now();
    var a=x.termine.map(function(e){ return row("term",e.pr,"",e.t,(e.d===today?"heute":de(e.d))+(e.s?" "+e.s:"")+(e.pr?" · "+e.pr:""),false,false) });
    var b=x.faellig.map(function(t){ var late=t.bis<today; return row("task",t.pr,t.id,t.t,(late?"überfällig seit "+de(t.bis):t.bis===today?"heute":"bis "+de(t.bis))+" · "+t.pr+(t.wer?" · "+t.wer:""),late,true) });
    var c=x.wartet.map(function(w){ var days=w.m?Math.floor((now-w.m)/864e5):0, late=w.kind==="plan"&&w.fr&&w.fr<today;
      return row(w.kind,w.pr,w.id,w.t,w.pr+(w.wer?" · "+w.wer:"")+(days>0?" · seit "+days+(days===1?" Tag":" Tagen"):"")+(late?" · Frist "+de(w.fr)+" überschritten":""),late,false) });
    return '<div class="s3-bar"><button type="button" class="primary" data-v6a="task">+ Aufgabe</button><button type="button" data-v6a="termin">+ Termin</button><button type="button" data-v6a="note">+ Notiz</button><button type="button" data-v6a="cam">+ Foto</button><button type="button" data-v6a="meeting">Besprechung starten</button></div>'
      +'<div class="s3-grid">'+box("Termine",a,"Keine Termine in den nächsten 7 Tagen.")+box("Fällig",b,"Nichts fällig in den nächsten 7 Tagen.")+box("Wartet auf",c,"Niemand schuldet dir eine Antwort.")+'</div>'
      +'<div class="s3-bar"><button type="button" class="small" data-s3="all" aria-expanded="'+all+'">'+(all?"Werkzeuge ausblenden":"Alle Werkzeuge der Startseite anzeigen")+'</button></div>';
  }
  function paint(){
    var el=document.getElementById("startView"); if(!el||!window.v6on||!v6on()||v6.view!=="start") return;
    var h; try{ h=html() }catch(e){ return }
    var x=document.getElementById("s3X");
    if(!x){ x=document.createElement("div"); x.id="s3X" }
    if(el.firstChild!==x) el.insertBefore(x,el.firstChild);
    if(x._h!==h){ x._h=h; x.innerHTML=h }
    el.classList.toggle("s3-all",all);
  }
  function go(pr){ if(pr&&pr!==S.project&&typeof pickProject==="function") pickProject(pr) }
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("#s3X [data-s3]"); if(!b) return;
    var a=b.getAttribute("data-s3"), pr=b.getAttribute("data-pr"), id=b.getAttribute("data-id");
    if(a==="all"){ all=!all; paint(); return }
    if(a==="more"){ open[id]=true; paint(); return }
    if(a==="done"){ tkUpdate(pr,id,{status:"erledigt"}); try{ tkBar() }catch(x){} paint(); toast("Aufgabe erledigt."); return }
    go(pr);
    if(a==="task"){ try{ v6.tk.sel=id; v6.tk.m="list" }catch(x){} document.getElementById("tasksBtn").click(); return }
    if(a==="term"){ document.getElementById("schedBtn").click(); return }
    if(a==="plan"){ document.getElementById("projSetBtn").click() }
  });
  var o6=window.v6Start; window.v6Start=v6Start=function(){ var r=o6.apply(this,arguments); try{ paint() }catch(e){} return r };
  setInterval(function(){ if(!document.hidden) try{ paint() }catch(e){} },1500);
  setTimeout(function(){ try{ paint() }catch(e){} },300);
  window.s3Paint=paint;
})();
