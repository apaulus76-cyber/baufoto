"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 7.15: „Mein Tag“ oben im Cockpit. Ein Blick: Termine heute, überfällige und heute fällige Aufgaben, „wartet“ (mit Hinweis nach 3 Tagen ohne Änderung),
   Termine der nächsten 7 Tage. Jede Zeile hat die nächste Aktion (Erledigt, Öffnen). Optional „Tagesbriefing“: die Firmen-KI fasst die Liste in wenigen Sätzen zusammen
   (gesendet werden dann die sichtbaren Titel und Projektnamen; nur auf Knopfdruck). Nutzt nur vorhandene Daten, ändert nichts an ihnen außer „Erledigt“.
   Ersetzt die ältere Karte „Heute“ im Cockpit (sie wird nur ausgeblendet). Schalter: bf_hdoff=true. */
(function(){
  if(typeof v6Start!=="function"||typeof tkProjects!=="function") return;
  function off(){ return store.get("bf_hdoff",false)===true }
  var WD=["Sonntag","Montag","Dienstag","Mittwoch","Donnerstag","Freitag","Samstag"];
  var hd={brief:"",busy:false,mine:store.get("bf_hdmine",false)===true};
  function nz(s){ return String(s==null?"":s) }
  function isoAdd(n){ var d=new Date(); d=new Date(d.getFullYear(),d.getMonth(),d.getDate()+n); return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate()) }
  function de(i){ var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(i||""); return m?m[3]+"."+m[2]+".":"" }
  function wd(i){ var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(i||""); return m?WD[new Date(+m[1],+m[2]-1,+m[3]).getDay()].slice(0,2):"" }
  function me(){ return nz(store.get("bf_me","")).toLowerCase() }
  function mineOk(t){ return !hd.mine||!me()||nz(t.wer).toLowerCase().indexOf(me())>=0 }
  function projects(){ return tkProjects().filter(function(p){ try{ return !tkData(p).del }catch(e){ return false } }).sort(function(a,b){ return a.localeCompare(b,"de") }) }
  /* Termine je Tag (ISO) aus eigenen Kalendereinträgen und dem Terminplan */
  function events(from,to){
    var out={}, seen={}; function add(day,o){ var k=day+"|"+o.t+"|"+o.pr; if(seen[k]) return; seen[k]=1; (out[day]=out[day]||[]).push(o) }
    try{ if(window.k2Own) k2Own().forEach(function(x){ if(!x||x.del||!/^\d{4}-\d{2}-\d{2}$/.test(x.d||"")) return;
      var end=/^\d{4}-\d{2}-\d{2}$/.test(x.d2||"")&&x.d2>=x.d?x.d2:x.d;
      var a=x.d>from?x.d:from, z=end<to?end:to, p0=a.split("-"), dd=new Date(+p0[0],+p0[1]-1,+p0[2]);
      for(var i=0;i<400;i++){ var day=dd.getFullYear()+"-"+pad(dd.getMonth()+1)+"-"+pad(dd.getDate()); if(day>z) break; add(day,{t:nz(x.t)||"Termin",pr:nz(x.pr),s:x.ad?"":nz(x.s),e:x.ad?"":nz(x.e),k:"own"}); dd.setDate(dd.getDate()+1) }
    }) }catch(e){}
    try{ if(typeof ovEvents==="function"&&typeof sdNum==="function"){ var ev=ovEvents(), a=sdNum(from), z=sdNum(to);
      Object.keys(ev).forEach(function(k){ var n=+k; if(n<a||n>z) return; var day=isoAdd(n-a);
        ev[k].forEach(function(e){ if(e.k==="vg"||e.k==="ms"||e.k==="rm") add(day,{t:nz(e.t),pr:nz(e.pr),s:"",e:"",k:e.k}) }) }) } }catch(e){}
    Object.keys(out).forEach(function(d){ out[d].sort(function(a,b){ return nz(a.s).localeCompare(nz(b.s)) }) });
    return out;
  }
  function tasks(){
    var today=isoToday(), late=[], due=[], wait=[], open=0;
    projects().forEach(function(pr){ try{ tkList(pr).forEach(function(t){
      if(t.status==="erledigt"||!mineOk(t)) return; open++;
      if(t.status==="blockiert"){ wait.push([pr,t]); return }
      if(/^\d{4}-\d{2}-\d{2}$/.test(t.bis||"")){ if(t.bis<today) late.push([pr,t]); else if(t.bis===today) due.push([pr,t]) }
    }) }catch(e){} });
    function srt(a,b){ return (b[1].pri?1:0)-(a[1].pri?1:0)||nz(a[1].bis).localeCompare(nz(b[1].bis)) }
    late.sort(srt); due.sort(srt); wait.sort(function(a,b){ return (+a[1].m||0)-(+b[1].m||0) });
    return {late:late,due:due,wait:wait,open:open};
  }
  function trow(pr,t,col,extra){
    return '<div class="cp-row" style="border-left-color:'+col+'"><button type="button" class="cp-ok" data-cp="done" data-pr="'+esc(pr)+'" data-id="'+t.id+'" aria-label="Erledigt">✓</button>'
      +'<button type="button" class="cp-main" data-cp="task" data-pr="'+esc(pr)+'" data-id="'+t.id+'"><b>'+esc(t.was)+'</b><span>'+esc(pr)+(t.wer?" · "+esc(t.wer):"")+(t.bis?" · fällig "+de(t.bis):"")+(extra?" · "+esc(extra):"")+'</span></button></div>';
  }
  function erow(e,col){
    var tm=e.s?e.s+(e.e?"–"+e.e:""):"ganztägig";
    return '<div class="cp-row" style="border-left-color:'+col+'"><button type="button" class="cp-main" data-cp="proj" data-pr="'+esc(e.pr)+'" style="width:100%"><b>'+esc(e.t)+'</b><span>'+esc(tm)+(e.pr?" · "+esc(e.pr):"")+'</span></button></div>';
  }
  function waitNote(t){ var m=+t.m||0; if(!m) return "wartet"; var n=Math.floor((Date.now()-m)/864e5); return n>=3?"wartet seit "+n+" Tagen, nachfragen?":"wartet" }
  function html(){
    var today=isoToday(), ev=events(today,isoAdd(7)), tk=tasks(), now=ev[today]||[], d=new Date();
    var nWeek=0; Object.keys(ev).forEach(function(k){ if(k!==today) nWeek+=ev[k].length });
    var h='<section class="cp-card cp-wide" id="hdX"><h2>Mein Tag · '+WD[d.getDay()]+', '+pad(d.getDate())+'.'+pad(d.getMonth()+1)+'.</h2>'
      +'<div class="cp-chips"><span class="cp-chip '+(now.length?"o":"g")+'">'+now.length+' Termin'+(now.length===1?"":"e")+' heute</span>'
      +'<span class="cp-chip '+(tk.late.length?"r":"g")+'">'+tk.late.length+' überfällig</span><span class="cp-chip o">'+tk.due.length+' heute fällig</span>'
      +'<span class="cp-chip '+(tk.wait.length?"y":"g")+'">'+tk.wait.length+' wartet</span><span class="cp-chip g">'+tk.open+' offen gesamt</span></div>';
    if(me()) h+='<label class="cp-mine"><input type="checkbox" data-hd="mine"'+(hd.mine?" checked":"")+'> nur meine Aufgaben</label>';
    if(now.length) h+=now.slice(0,6).map(function(e){ return erow(e,"#1E5AA8") }).join("");
    h+=tk.late.slice(0,5).map(function(x){ return trow(x[0],x[1],"#B3261E","überfällig") }).join("")+tk.due.slice(0,5).map(function(x){ return trow(x[0],x[1],"#C2570C","") }).join("");
    h+=tk.wait.slice(0,4).map(function(x){ return trow(x[0],x[1],"#B88700",waitNote(x[1])) }).join("");
    if(!now.length&&!tk.late.length&&!tk.due.length&&!tk.wait.length) h+='<div class="cp-empty">Heute ist nichts offen. Nutze „Mit der KI sprechen“, um etwas einzutragen.</div>';
    var days=Object.keys(ev).filter(function(k){ return k!==today }).sort();
    if(days.length) h+='<div class="cp-more" style="margin-top:8px"><b>Nächste 7 Tage ('+nWeek+')</b></div>'+days.slice(0,4).map(function(k){ return '<div class="cp-more">'+wd(k)+' '+de(k)+' · '+ev[k].slice(0,3).map(function(e){ return esc((e.s?e.s+" ":"")+e.t+(e.pr?" ("+e.pr+")":"")) }).join(" · ")+(ev[k].length>3?" · …":"")+'</div>' }).join("");
    if(typeof kiAsk==="function"&&typeof kiUrl==="function"&&kiUrl()) h+='<div class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap"><button type="button" class="small" data-hd="brief"'+(hd.busy?" disabled":"")+'>Tagesbriefing von der KI</button><span class="sub">sendet nur die oben sichtbaren Titel und Projektnamen</span></div>';
    if(hd.brief) h+='<div class="help" style="margin-top:6px;white-space:pre-wrap">'+esc(hd.brief)+'</div>';
    return h+'</section>';
  }
  function briefText(){
    var today=isoToday(), ev=events(today,isoAdd(7)), tk=tasks(), L=[];
    (ev[today]||[]).slice(0,8).forEach(function(e){ L.push("Termin heute: "+(e.s?e.s+" ":"")+e.t+(e.pr?" ("+e.pr+")":"")) });
    tk.late.slice(0,8).forEach(function(x){ L.push("Überfällig: "+x[1].was+" ("+x[0]+(x[1].wer?", "+x[1].wer:"")+", bis "+de(x[1].bis)+")") });
    tk.due.slice(0,8).forEach(function(x){ L.push("Heute fällig: "+x[1].was+" ("+x[0]+")") });
    tk.wait.slice(0,5).forEach(function(x){ L.push("Wartet: "+x[1].was+" ("+x[0]+", "+waitNote(x[1])+")") });
    Object.keys(ev).filter(function(k){ return k!==today }).sort().slice(0,4).forEach(function(k){ ev[k].slice(0,3).forEach(function(e){ L.push("Später "+wd(k)+" "+de(k)+": "+e.t+(e.pr?" ("+e.pr+")":"")) }) });
    return L;
  }
  function paint(){
    var cx=document.getElementById("cpX"), old=document.getElementById("hdX");
    if(off()||!cx||!window.v6on||!v6on()||v6.view!=="start"){ if(old&&off()) old.remove(); return }
    var h; try{ h=html() }catch(e){ return }
    if(old&&old._h===h) { hideOld(cx); return }
    var n=document.createElement("div"); n.innerHTML=h; var nx=n.firstChild; nx._h=h;
    if(old) old.replaceWith(nx); else cx.insertBefore(nx,cx.firstChild);
    hideOld(cx);
  }
  /* alte Karte „Heute“ ausblenden, damit nichts doppelt erscheint */
  function hideOld(cx){ [].forEach.call(cx.querySelectorAll("section.cp-card"),function(s){ if(s.id==="hdX") return; var t=s.querySelector("h2"); if(t&&/^Heute$/.test(t.textContent.trim())) s.hidden=true }) }
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("#hdX [data-hd]"); if(!b) return; var a=b.getAttribute("data-hd");
    if(a==="mine"){ hd.mine=b.checked; store.set("bf_hdmine",hd.mine); paint(); return }
    if(a==="brief"&&!hd.busy){
      var L=briefText(); if(!L.length){ hd.brief="Heute liegt nichts an."; paint(); return }
      hd.busy=true; hd.brief="Die KI fasst zusammen …"; paint();
      window.kiAsk("Du bist mein Assistent als Montageleiter. Fasse meinen Tag in höchstens 4 kurzen deutschen Sätzen zusammen: was ist heute am wichtigsten, was ist überfällig, wo sollte ich nachfassen. Erfinde nichts, nutze nur diese Liste:\n"+L.join("\n")).then(function(t){ hd.brief=nz(t).replace(/```[a-z]*/g,"").trim().slice(0,800) },function(er){ hd.brief=(er&&er.message)||"Die KI hat nicht geantwortet." }).then(function(){ hd.busy=false; paint() });
    }
  });
  var o6=window.v6Start; window.v6Start=v6Start=function(){ var r=o6.apply(this,arguments); setTimeout(function(){ try{ paint() }catch(e){} },40); return r };
  /* Das Cockpit baut seine Karten bei Änderungen neu auf: Karte „Mein Tag“ bei Bedarf wieder einsetzen */
  setInterval(function(){ if(!document.hidden) try{ paint() }catch(e){} },1500);
  setTimeout(function(){ try{ paint() }catch(e){} },1300);
  window.hdPaint=paint; window.hdEvents=events; window.hdTasks=tasks;
})();
