"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Cockpit auf der Startseite (innerhalb der bestehenden Oberfläche, keine eigenen Fenster).
   Es nutzt nur vorhandene Daten: Aufgaben (Frist, Zuständig), Terminplan (Vorgänge, Phasen, Meilensteine) und das Notizbuch (offene Rückrufe).
   Neu sind zwei optionale Felder, die bei Bedarf gesetzt werden: Aufgabe „Priorität hoch“ (Stern, Feld pri) und Termin „Terminart“ (Feld ta).
   Ampel eines Projekts: Rot = Meilenstein überfällig, Terminverzug über 14 Tage oder offene kritische Aufgabe (Stern).
   Gelb = Terminverzug 1 bis 14 Tage, Meilenstein innerhalb von 7 Tagen fällig oder überfällige Aufgaben. Grün = keine Risiken. */
(function(){
  if(typeof v6Start!=="function"||typeof tkProjects!=="function"||typeof schCompute!=="function") return;
  var CAT=[["ba","Baustelle","#1E5AA8"],["ku","Kunde","#6B2FA0"],["in","Intern","#667085"],["li","Lieferant","#B4600A"],["ab","Abnahme","#1E7A3C"],["be","Besprechung","#0E7490"]];
  var cp={tf:"week",dj:"recent",mine:false,all:{}};
  function cat(k){ for(var i=0;i<CAT.length;i++) if(CAT[i][0]===k) return CAT[i]; return CAT[0] }
  function guess(x){ var n=(x.n||"")+" "+(x.g||"");
    if(/abnahme/i.test(n)) return "ab"; if(/besprech|jour.?fixe|\bjf\b|planungs?gespr|baubespr/i.test(n)) return "be"; if(/liefer|anlieferung|material/i.test(n)) return "li"; if(/kunde|bauherr|eröffnung/i.test(n)) return "ku"; if(/intern|urlaub|schulung|büro|buero/i.test(n)) return "in"; return "ba" }
  function artOf(x){ return x.ta&&cat(x.ta)[0]===x.ta?x.ta:guess(x) }
  function recent(){ var a=store.get("bf_recent",[]); return Array.isArray(a)?a:[] }
  function favs(){ var a=store.get("bf_favs",[]); return Array.isArray(a)?a:[] }
  function dd(d){ return d>0?d+" Tag"+(d===1?"":"e"):"heute" }
  function lateT(t){ return /^\d{4}-\d{2}-\d{2}$/.test(t.bis||"")&&t.bis<isoToday() }
  function todayT(t){ return t.bis===isoToday() }
  function me(){ return store.get("bf_me","") }
  function mineF(t){ return !cp.mine||!me()||String(t.wer||"").toLowerCase().indexOf(me().toLowerCase())>=0 }

  /* ---- Erweiterte Ampel (7.1): Inaktivität und überfällige Planrückläufer. Abschalten: localStorage bf_cpext = false ---- */
  function ext(){ return store.get("bf_cpext",true)!==false }
  function thr(){ var t=store.get("bf_cpth",null), d={inaktivGelb:7,inaktivRot:30,rlRot:14}; if(t&&typeof t==="object") Object.keys(d).forEach(function(k){ var v=parseInt(t[k],10); if(v>=1&&v<=999) d[k]=v }); if(d.inaktivRot<d.inaktivGelb) d.inaktivRot=d.inaktivGelb; return d }
  function lastChange(pr){
    var mx=0; function up(m){ m=+m||0; if(m>mx) mx=m }
    try{ var d=tkData(pr); (d.list||[]).forEach(function(t){ up(t.m) });
      var s=d.sch; if(s){ (s.items||[]).forEach(function(x){ up(x&&x.m) }); up(s.trm); if(s.bl) up(s.bl.m) }
      var p=d.pj; if(p&&typeof p==="object"){ ["rm","dc","bu","cr","bs","eb","rl","ax","bg"].forEach(function(k){ if(p[k]&&Array.isArray(p[k].l)) p[k].l.forEach(function(x){ up(x&&x.m) }) }); if(p.lf) up(p.lf.m); if(p.kd) up(p.kd.m) }
    }catch(e){}
    try{ (S.photos||[]).forEach(function(f){ if(f&&f.project===pr) up(f.time) }) }catch(e){}
    return mx;
  }
  function daysSince(iso){ var a=Date.parse(iso+"T00:00:00Z"), b=Date.parse(isoToday()+"T00:00:00Z"); return isNaN(a)?null:Math.floor((b-a)/864e5) }
  function extSignals(pr,red,yel){
    var th=thr(), last=lastChange(pr), note="";
    if(last>0){ var days=Math.floor((Date.now()-last)/864e5);
      if(days>=th.inaktivRot) red.push(days+" Tage ohne Änderung"); else if(days>=th.inaktivGelb) yel.push(days+" Tage ohne Änderung") }
    else note="Keine Daten auf diesem Gerät";
    try{ if(typeof pjGet==="function"){ var late=pjLive(pjGet(pr),"rl").filter(function(x){ return x.st==="zur Freigabe"&&/^\d{4}-\d{2}-\d{2}$/.test(x.fr||"")&&x.fr<isoToday() });
      if(late.length){ var mxd=0; late.forEach(function(x){ var n=daysSince(x.fr); if(n>mxd) mxd=n }); var t=late.length+" Planrückläufer überfällig"; if(mxd>=th.rlRot) red.push(t); else yel.push(t) } } }catch(e){}
    return note;
  }

  /* ---- Daten ---- */
  function projects(){ return tkProjects().filter(function(p){ try{ return !tkData(p).del }catch(e){ return false } }).sort(function(a,b){ return a.localeCompare(b,"de") }) }
  function stat(pr){
    var today=sdToday(), s=schGet(pr), live=schLive(s), C=null, red=[], yel=[], verz=0, next=null, items=[], phases=[], mss=[];
    if(live.length){ try{ C=schCompute(s,today,schTaskMap(pr),pr) }catch(e){} }
    if(C) live.forEach(function(x){
      var r=C.res[x.id]; if(!r) return;
      if(x.ph){ phases.push({n:x.n||"Phase",o:x.o||0,p:r.prog||0,id:x.id}); return }
      var done=(r.prog||0)>=100, late=r.e<today&&!done;
      if(x.ms){
        mss.push({id:x.id,n:x.n||"Meilenstein",s:r.s,done:done,late:late,wv:x.wv||x.g||""});
        if(late) red.push("Meilenstein überfällig: "+(x.n||"")); else if(!done&&r.s>=today&&r.s-today<=7) yel.push("Meilenstein in "+dd(r.s-today)+": "+(x.n||""));
        if(!done&&(!next||r.s<next.s)) next={n:x.n||"Meilenstein",s:r.s,wv:x.wv||x.g||""};
      }
      if(late) verz=Math.max(verz,today-r.e);
      if(!done&&r.e>=today) items.push({id:x.id,n:x.n||"Termin",s:r.s,e:r.e,ms:!!x.ms,a:artOf(x),wv:x.wv||""});
    });
    if(verz>14) red.push("Terminverzug "+verz+" Tage"); else if(verz>=1) yel.push("Terminverzug "+verz+" Tage");
    var ot=tkOpenList(pr), crit=ot.filter(function(t){ return t.pri }), od=ot.filter(function(t){ return !t.pri&&lateT(t) });
    if(crit.length) red.push(crit.length+" offene kritische Aufgabe"+(crit.length===1?"":"n"));
    if(od.length) yel.push(od.length+" überfällige Aufgabe"+(od.length===1?"":"n"));
    var note=ext()?extSignals(pr,red,yel):"";
    phases.sort(function(a,b){ return a.o-b.o }); mss.sort(function(a,b){ return a.s-b.s });
    return {pr:pr,c:red.length?"r":yel.length?"y":"g",why:red.concat(yel).concat(note&&!red.length&&!yel.length?[note]:[]),verz:verz,next:next,items:items,phases:phases,mss:mss,open:ot};
  }
  function build(){ var a={}; projects().forEach(function(p){ try{ a[p]=stat(p) }catch(e){} }); cp.all=a; return a }

  /* ---- Darstellung ---- */
  function trow(pr,t,kind){
    var col=kind==="late"?"#B3261E":kind==="today"?"#C2570C":"#1E7A3C";
    return '<div class="cp-row" style="border-left-color:'+col+'"><button type="button" class="cp-ok" data-cp="done" data-pr="'+esc(pr)+'" data-id="'+t.id+'" aria-label="Erledigt">✓</button>'
      +'<button type="button" class="cp-main" data-cp="task" data-pr="'+esc(pr)+'" data-id="'+t.id+'"><b>'+esc(t.was)+'</b><span>'+esc(pr)+(t.wer?" · "+esc(t.wer):"")+(t.bis?" · fällig "+tkDate(t.bis):"")+'</span></button>'
      +'<button type="button" class="cp-star'+(t.pri?" on":"")+'" data-cp="pri" data-pr="'+esc(pr)+'" data-id="'+t.id+'" aria-label="Priorität hoch" aria-pressed="'+(t.pri?"true":"false")+'">'+(t.pri?"★":"☆")+'</button></div>';
  }
  function secDay(all){
    var late=[], today=[], done=0, noDate=0, iso=isoToday();
    Object.keys(all).forEach(function(pr){
      all[pr].open.forEach(function(t){ if(!mineF(t)) return; if(lateT(t)) late.push([pr,t]); else if(todayT(t)) today.push([pr,t]); else if(!t.bis) noDate++ });
      try{ tkList(pr).forEach(function(t){ if(t.status==="erledigt"&&t.m&&shDay(t.m)===iso&&mineF(t)) done++ }) }catch(e){}
    });
    function srt(a,b){ return (b[1].pri?1:0)-(a[1].pri?1:0)||String(a[1].bis||"").localeCompare(String(b[1].bis||"")) }
    late.sort(srt); today.sort(srt);
    var h='<section class="cp-card"><h2>Heute</h2><div class="cp-chips"><span class="cp-chip r">'+late.length+' überfällig</span><span class="cp-chip o">'+today.length+' heute fällig</span><span class="cp-chip g">'+done+' heute erledigt</span></div>';
    if(me()) h+='<label class="cp-mine"><input type="checkbox" data-cp="mine"'+(cp.mine?" checked":"")+'> nur meine Aufgaben ('+esc(me())+')</label>';
    h+=late.slice(0,6).map(function(x){ return trow(x[0],x[1],"late") }).join("")+today.slice(0,6).map(function(x){ return trow(x[0],x[1],"today") }).join("");
    if(late.length>6||today.length>6) h+='<div class="cp-more">… und '+(Math.max(0,late.length-6)+Math.max(0,today.length-6))+' weitere. Öffne ein Projekt für die ganze Liste.</div>';
    if(!late.length&&!today.length) h+='<div class="cp-empty">Nichts überfällig und heute nichts fällig.</div>';
    if(noDate) h+='<div class="cp-more">'+noDate+' Aufgabe'+(noDate===1?"":"n")+' ohne Frist.</div>';
    return h+'</section>';
  }
  function secRc(){
    var l=[]; try{ l=nbRueckrufe() }catch(e){}
    l.sort(function(a,b){ return Date.parse(a.createdAt)-Date.parse(b.createdAt) });
    var h='<section class="cp-card cp-calls"><h2>Offene Rückrufe <span class="cp-chip '+(l.length?"r":"g")+'">'+l.length+'</span></h2>';
    h+=l.slice(0,6).map(function(x){ var d=new Date(x.createdAt); return '<div class="cp-row" style="border-left-color:#B3261E"><div class="cp-main" style="cursor:default"><b>'+esc(x.contact||"Ohne Namen")+'</b><span>'+pad(d.getDate())+"."+pad(d.getMonth()+1)+". · "+esc(x.title||"")+'</span></div><button type="button" class="cp-btn" data-cp="rcdone" data-id="'+x.id+'">Erledigt</button><button type="button" class="cp-btn" data-cp="rcopen" data-id="'+x.id+'">Notiz öffnen</button></div>' }).join("");
    if(!l.length) h+='<div class="cp-empty">Keine offenen Rückrufe.</div>'; else if(l.length>6) h+='<div class="cp-more">… und '+(l.length-6)+' weitere im Notizbuch.</div>';
    return h+'</section>';
  }
  function secCrit(all){
    var ps=Object.keys(all).map(function(k){ return all[k] }), ord={r:0,y:1,g:2};
    ps.sort(function(a,b){ return ord[a.c]-ord[b.c]||b.verz-a.verz||a.pr.localeCompare(b.pr,"de") });
    var nr=ps.filter(function(p){return p.c==="r"}).length, ny=ps.filter(function(p){return p.c==="y"}).length;
    var h='<section class="cp-card cp-wide"><h2>Projekte <span class="cp-chip r">'+nr+' rot</span> <span class="cp-chip y">'+ny+' gelb</span></h2><div class="cp-cards">';
    h+=ps.map(function(p){
      var fav=favs().indexOf(p.pr)>=0;
      return '<div class="cp-pc c'+p.c+'"><button type="button" class="cp-pmain" data-cp="proj" data-pr="'+esc(p.pr)+'"><span class="cp-dot"></span><b>'+esc(p.pr)+'</b>'
        +'<span>'+(p.next?"Nächster Meilenstein: "+esc(p.next.n)+" · "+sdShort(p.next.s)+(p.next.wv?" · "+esc(p.next.wv):""):"Kein offener Meilenstein")+'</span>'
        +'<span>'+(p.verz?"Verzug: "+p.verz+" Tag"+(p.verz===1?"":"e"):"Kein Terminverzug")+'</span>'+(p.why.length?'<span class="cp-why">'+p.why.slice(0,3).map(esc).join(" · ")+'</span>':"")+'</button>'
        +'<button type="button" class="cp-star'+(fav?" on":"")+'" data-cp="fav" data-pr="'+esc(p.pr)+'" aria-label="Favorit" aria-pressed="'+fav+'">'+(fav?"★":"☆")+'</button></div>';
    }).join("");
    if(!ps.length) h+='<div class="cp-empty">Noch kein Projekt mit Daten auf diesem Gerät.</div>';
    h+='</div>';
    if(ext()){ var th=thr();
      h+='<div class="cp-more">Ampel nach den Daten auf diesem Gerät. Gelb ab '+th.inaktivGelb+', Rot ab '+th.inaktivRot+' Tagen ohne Änderung; Planrückläufer rot ab '+th.rlRot+' Tagen überfällig.</div>'
        +'<details class="cp-more"><summary>Schwellen ändern</summary><div class="row" style="gap:8px;flex-wrap:wrap;margin-top:6px">'
        +[["inaktivGelb","Gelb ab (Tage)"],["inaktivRot","Rot ab (Tage)"],["rlRot","Rückläufer rot ab (Tage)"]].map(function(q){ return '<label class="sub" style="display:flex;gap:6px;align-items:center">'+q[1]+'<input type="number" min="1" max="999" inputmode="numeric" data-cpth="'+q[0]+'" value="'+th[q[0]]+'" style="width:72px"></label>' }).join("")+'</div></details>';
    }
    return h+'</section>';
  }
  function secJump(all){
    var m=cp.dj, list=[];
    if(m==="recent") list=recent(); else if(m==="fav") list=favs(); else list=Object.keys(all).filter(function(p){ return all[p].c==="r" });
    list=list.filter(function(p){ return all[p]||S.plist.indexOf(p)>=0||(S.projects||[]).indexOf(p)>=0 }).slice(0,10);
    var h='<section class="cp-card"><h2>Direktsprung</h2><div class="cp-tabs">'+[["recent","Zuletzt"],["fav","Favoriten"],["crit","Kritisch"]].map(function(a){ return '<button type="button" class="cp-tab'+(m===a[0]?" on":"")+'" data-cp="dj" data-m="'+a[0]+'" aria-pressed="'+(m===a[0])+'">'+a[1]+'</button>' }).join("")+'</div><div class="cp-jump">';
    h+=list.map(function(p){ var c=all[p]?all[p].c:"g"; return '<button type="button" class="cp-j c'+c+'" data-cp="proj" data-pr="'+esc(p)+'"><span class="cp-dot"></span>'+esc(p)+'</button>' }).join("");
    if(!list.length) h+='<div class="cp-empty">'+(m==="fav"?"Noch keine Favoriten. Tippe bei einem Projekt auf ☆.":m==="crit"?"Kein Projekt ist rot.":"Noch keine Projekte geöffnet.")+'</div>';
    return h+'</div></section>';
  }
  function secTerm(all){
    var today=sdToday(), wk0=today-((sdDow(today)+6)%7), wk1=wk0+6, rows=[];
    Object.keys(all).forEach(function(pr){ all[pr].items.forEach(function(x){ rows.push({pr:pr,x:x}) }) });
    var f=cp.tf; rows=rows.filter(function(r){ var x=r.x; return f==="all"||(f==="today"?(x.s<=today&&x.e>=today):(x.s<=wk1&&x.e>=today)) }).sort(function(a,b){ return a.x.s-b.x.s||a.pr.localeCompare(b.pr,"de") });
    var h='<section class="cp-card"><h2>Termine</h2><div class="cp-tabs">'+[["today","Heute"],["week","Diese Woche"],["all","Alle"]].map(function(a){ return '<button type="button" class="cp-tab'+(f===a[0]?" on":"")+'" data-cp="tf" data-m="'+a[0]+'" aria-pressed="'+(f===a[0])+'">'+a[1]+'</button>' }).join("")+'</div>';
    h+=rows.slice(0,14).map(function(r){ var c=cat(r.x.a), x=r.x;
      return '<button type="button" class="cp-row cp-t" style="border-left-color:'+c[2]+'" data-cp="term" data-pr="'+esc(r.pr)+'" data-id="'+x.id+'"><span class="cp-main"><b>'+(x.ms?"◆ ":"")+esc(x.n)+'</b><span>'+(x.s===x.e?sdShort(x.s):sdShort(x.s)+"–"+sdShort(x.e))+" · "+esc(r.pr)+'</span></span><span class="cp-cat" style="background:'+c[2]+'">'+c[1]+'</span></button>' }).join("");
    if(!rows.length) h+='<div class="cp-empty">Keine Termine in diesem Zeitraum.</div>'; else if(rows.length>14) h+='<div class="cp-more">… und '+(rows.length-14)+' weitere.</div>';
    h+='<div class="cp-leg">'+CAT.map(function(c){ return '<span><i style="background:'+c[2]+'"></i>'+c[1]+'</span>' }).join("")+'</div>';
    return h+'</section>';
  }
  function secPhase(all){
    var pr=S.project, p=pr&&all[pr]; var h='<section class="cp-card"><h2>Phasen und Meilensteine'+(pr?' · '+esc(pr):'')+'</h2>';
    if(!p){ return h+'<div class="cp-empty">Wähle ein Projekt, um Phasen und Meilensteine zu sehen.</div></section>' }
    if(!p.phases.length&&!p.mss.length) return h+'<div class="cp-empty">Im Terminplan sind noch keine Phasen oder Meilensteine angelegt.</div></section>';
    h+='<div class="cp-phases">'+p.phases.map(function(f){ var st=f.p>=100?"■":f.p>0?"◧":"□"; return '<span class="cp-ph'+(f.p>=100?" d":f.p>0?" r":"")+'">'+st+' '+esc(f.n)+'</span>' }).join("")+'</div>';
    var today=sdToday();
    h+=p.mss.slice(0,8).map(function(m){ var rest=m.s-today, st=m.done?"erreicht":m.late?"überfällig":"offen"; var col=m.done?"#1E7A3C":m.late?"#B3261E":"#667085";
      return '<button type="button" class="cp-row" style="border-left-color:'+col+'" data-cp="ms" data-pr="'+esc(pr)+'" data-id="'+m.id+'"><span class="cp-main"><b>◆ '+esc(m.n)+'</b><span>'+sdShort(m.s)+' · '+st+(m.done?"":" · "+(rest<0?Math.abs(rest)+" Tage überfällig":rest===0?"heute":"noch "+rest+" Tag"+(rest===1?"":"e")))+(m.wv?" · "+esc(m.wv):"")+'</span></span></button>' }).join("");
    return h+'</section>';
  }
  function html(){
    var all=build(), d=new Date();
    return '<div class="cp-head"><h1>Cockpit</h1><span>'+["So","Mo","Di","Mi","Do","Fr","Sa"][d.getDay()]+", "+pad(d.getDate())+"."+pad(d.getMonth()+1)+"."+d.getFullYear()+'</span></div><div class="cp-grid">'+secDay(all)+secRc()+secCrit(all)+secJump(all)+secTerm(all)+secPhase(all)+'</div>';
  }
  function paint(){
    var el=document.getElementById("startView"); if(!el||!window.v6on||!v6on()||v6.view!=="start") return;
    var h; try{ h=html() }catch(e){ h="" }
    var x=document.getElementById("cpX");
    if(!h){ if(x) x.remove(); return }
    if(x&&x._h===h) return;
    var n=document.createElement("div"); n.id="cpX"; n.className="cp"; n.innerHTML=h; n._h=h;
    if(x) x.replaceWith(n); else el.insertBefore(n,el.firstChild);
  }
  var o6=window.v6Start;
  window.v6Start=function(){ var r=o6.apply(this,arguments); try{ paint() }catch(e){} return r };

  /* ---- Bedienung ---- */
  function go(pr){ if(pr&&pr!==S.project&&typeof pickProject==="function") pickProject(pr) }
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("#cpX [data-cp]"); if(!b) return;
    var a=b.getAttribute("data-cp"), pr=b.getAttribute("data-pr"), id=b.getAttribute("data-id");
    if(a==="mine"){ cp.mine=!cp.mine; paint(); return }
    if(a==="tf"){ cp.tf=b.getAttribute("data-m"); paint(); return }
    if(a==="dj"){ cp.dj=b.getAttribute("data-m"); paint(); return }
    if(a==="proj"){ go(pr); setTimeout(function(){ try{ v6Go("start") }catch(x){} },0); return }
    if(a==="fav"){ var f=favs(), i=f.indexOf(pr); if(i>=0) f.splice(i,1); else f.unshift(pr); store.set("bf_favs",f.slice(0,30)); paint(); return }
    if(a==="done"){ tkUpdate(pr,id,{status:"erledigt"}); try{ tkBar() }catch(x){} paint(); toast("Aufgabe erledigt."); return }
    if(a==="pri"){ var t=tkList(pr).filter(function(q){return q.id===id})[0]; if(t){ tkUpdate(pr,id,{pri:t.pri?0:1}); paint() } return }
    if(a==="task"){ go(pr); try{ v6.tk.sel=id; v6.tk.m="list" }catch(x){} document.getElementById("tasksBtn").click(); return }
    if(a==="term"||a==="ms"){ go(pr); try{ schOpen(); sc.sel=id; schRender() }catch(x){ document.getElementById("schedBtn").click() } return }
    if(a==="rcdone"){ try{ nbRcDone(id) }catch(x){} paint(); toast("Rückruf erledigt."); return }
    if(a==="rcopen"){ try{ nbOpen(id) }catch(x){} return }
  });
  document.addEventListener("change",function(e){
    var i=e.target&&e.target.getAttribute&&e.target.getAttribute("data-cpth"); if(!i||!e.target.closest("#cpX")) return;
    var t=store.get("bf_cpth",null); if(!t||typeof t!=="object") t={}; var v=parseInt(e.target.value,10); if(v>=1&&v<=999) t[i]=v; else delete t[i]; store.set("bf_cpth",t); paint();
  });
  /* zuletzt geöffnete Projekte */
  function note(n){ if(!n) return; var r=recent().filter(function(x){ return x!==n }); r.unshift(n); store.set("bf_recent",r.slice(0,10)) }
  var opk=window.pickProject;
  if(typeof opk==="function") window.pickProject=function(n){ try{ note(n) }catch(e){} return opk.apply(this,arguments) };
  setTimeout(function(){ try{ note(S.project) }catch(e){} paint() },800);
  document.addEventListener("nbchange",function(){ try{ paint() }catch(e){} });
  setInterval(function(){ if(document.visibilityState==="visible") try{ paint() }catch(e){} },20000);
  document.addEventListener("visibilitychange",function(){ if(document.visibilityState==="visible") try{ paint() }catch(e){} });

  /* ---- Terminart im Termin-Dialog (optional, bei „automatisch“ wird sie aus dem Namen erkannt) ---- */
  var so=window.schOpenEdit;
  if(typeof so==="function") window.schOpenEdit=function(it,isNew){
    var r=so.apply(this,arguments);
    try{
      var old=document.getElementById("cpTaF"); if(old) old.remove();
      var g=$("schEG"), e=sc.edit&&sc.edit.it; if(!g||!e||e.ph) return r;
      var box=document.createElement("div"); box.id="cpTaF"; box.className="field";
      box.innerHTML='<label class="sub" for="cpTa">Terminart (Cockpit)</label><select id="cpTa" style="width:100%"><option value="">automatisch erkennen</option>'+CAT.map(function(c){ return '<option value="'+c[0]+'"'+(e.ta===c[0]?" selected":"")+'>'+c[1]+'</option>' }).join("")+'</select>';
      var anchor=g.closest(".field")||g.parentNode; anchor.parentNode.insertBefore(box,anchor.nextSibling);
      box.querySelector("select").addEventListener("change",function(ev){ if(!sc.edit) return; if(ev.target.value) sc.edit.it.ta=ev.target.value; else delete sc.edit.it.ta });
    }catch(x){}
    return r;
  };
  window.cpBuild=build; window.cpPaint=paint; window.cpLast=lastChange;
})();
