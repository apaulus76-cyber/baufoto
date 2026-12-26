"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 10.7: Liefertermine an einer Stelle. Eingetragen wird im Anlieferblatt (lf.d, Abweichung je Raum in lf.rd).
   Montageplan, Geräteliste, Heute und Einsatzbrief lesen von dort. */
(function(){
  if(typeof pjGet!=="function"||typeof schGet!=="function") return;
  function lf(pr){ return pjGet(pr).lf||{} }
  /* Als Liste gespeichert, weil lange Raumnamen als Schlüssel gekürzt würden */
  function rd(o){ var m={}; if(Array.isArray(o.rd)) o.rd.forEach(function(x){ if(x&&x.r&&x.d) m[x.r]=x.d }); else if(o.rd) return o.rd; return m }
  function save(pr,o){ var p=pjGet(pr), now=Date.now();
    /* Jeder Raum bekommt einen eigenen Zeitstempel (leeres Datum = entfernt), damit sich zwei Geräte nicht gegenseitig überschreiben */
    if(o.rd&&!Array.isArray(o.rd)){ var nw=o.rd, old={}; [].concat((p.lf||{}).rd||[]).forEach(function(x){ if(x&&x.r) old[x.r]=x }); Object.keys(nw).forEach(function(k){ if(!old[k]||old[k].d!==nw[k]) old[k]={r:k,d:nw[k],m:now} }); Object.keys(old).forEach(function(k){ if(!nw[k]&&old[k].d) old[k]={r:k,d:"",m:now} }); o.rd=Object.keys(old).map(function(k){ return old[k] }) }
    o.m=now; p.lf=o; pjPut(pr,p) }
  function date(pr,room){ var o=lf(pr); return (room&&rd(o)[room])||o.d||"" }
  /* Schreibt ein Datum aus dem Montageplan ins Anlieferblatt */
  function set(pr,room,d){ var o=lf(pr), r=rd(o); if(!o.d) o.d=d; if(d&&d!==o.d) r[room]=d; else delete r[room]; o.rd=r; save(pr,o) }
  /* Gleicht den Montageplan mit dem Anlieferblatt ab. Ältere Einträge mit anderem Datum werden nicht still überschrieben, sondern als Widerspruch zurückgegeben. */
  function sync(pr){
    var s=schGet(pr), o=lf(pr), r=rd(o), ch=false, chO=false, conf=[];
    s.items.forEach(function(x){ if(x.del||x.mp!=="l"||!x.mr) return;
      var have=sdStr(sdNum(x.s)), want=r[x.mr]||o.d||"";
      if(!x.src){
        if(!want){ r[x.mr]=have; chO=true; x.src=1; ch=true; return }
        if(sdStr(sdNext(sdNum(want),5))!==have){ conf.push({room:x.mr,sheet:want,plan:have}); return }
        x.src=1; ch=true; return }
      if(!want) return;
      var n=sdNext(sdNum(want),5), eff=sdStr(n);
      if(eff===have){ if(x.src!==eff){ x.src=eff; ch=true } return }
      /* Anlieferblatt seit dem letzten Abgleich unverändert: dann wurde der Termin in den Terminen verschoben */
      if(x.src===eff){ x.src=have; ch=true; if(have===o.d) delete r[x.mr]; else r[x.mr]=have; chO=true; return }
      x.s=eff; x.src=eff; x.m=Date.now(); ch=true;
      s.items.forEach(function(i){ if(!i.del&&i.mp==="m"&&i.mr===x.mr){ var off=+i.mo||0; i.s=sdStr(off>0?sdAdd(n,off,5):n); i.m=Date.now() } });
    });
    /* Montagebeginn aus dem Plan auch beim Raum eintragen (Raumliste, Einsatzbrief). Nur wenn sich der Plan geändert hat,
       damit eine Änderung von Hand am Raum stehen bleibt. */
    var q=null;
    s.items.forEach(function(i){ if(i.del||i.mp!=="m"||!i.mr||i.rms===i.s) return;
      if(!q) q=pjGet(pr);
      pjLive(q,"rm").forEach(function(m){ if(m.n===i.mr&&m.ms!==i.s){ m.ms=i.s; m.m=Date.now() } });
      i.rms=i.s; ch=true });
    if(q) pjPut(pr,q);
    if(chO){ o.rd=r; save(pr,o) }
    if(ch) schPut(pr,s);
    return conf;
  }
  function choose(pr,room,d){ set(pr,room,d); var s=schGet(pr); s.items.forEach(function(x){ if(!x.del&&x.mp==="l"&&x.mr===room){ x.src=1; x.m=Date.now() } }); schPut(pr,s); sync(pr) }
  /* Nächster anstehender Liefertermin des Projekts, sonst der letzte */
  function next(pr){ var o=lf(pr), r=rd(o), l=Object.keys(r).map(function(k){ return r[k] }); if(o.d) l.push(o.d); l=l.filter(Boolean).sort(); var t=isoToday(), f=l.filter(function(d){ return d>=t }); return f[0]||l[l.length-1]||"" }
  function rooms(pr){ var l=Object.keys(rd(lf(pr))); schLive(schGet(pr)).forEach(function(x){ if(x.mp==="l"&&x.mr&&l.indexOf(x.mr)<0) l.push(x.mr) }); return l.sort(function(a,b){ return a.localeCompare(b,"de",{numeric:true}) }) }
  function de(d){ return d?d.split("-").reverse().join("."):"" }
  window.lfApi={date:date,set:set,sync:sync,choose:choose,next:next,rooms:rooms,de:de};

  /* ---------- Ergänzung im Anlieferblatt ---------- */
  function inner(pr){
    var conf=sync(pr), r=rd(lf(pr)), list=rooms(pr);
    var free=allLocs().filter(function(l){ return list.indexOf(l)<0&&!/^(Flur|Aufzug|Treppenhaus|Parksituation)$/.test(l) });
    return conf.map(function(c){ return '<div style="border:1px solid #F09595;background:#FCEBEB;color:#791F1F;border-radius:10px;padding:8px 10px;margin-bottom:8px"><b>'+esc(c.room)+': zwei verschiedene Liefertermine.</b> Welcher gilt?<div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap"><button type="button" class="small" data-lfc="'+esc(c.room)+'" data-d="'+c.sheet+'">'+de(c.sheet)+' (Anlieferblatt)</button><button type="button" class="small" data-lfc="'+esc(c.room)+'" data-d="'+c.plan+'">'+de(c.plan)+' (Montageplan)</button></div></div>' }).join("")
      +'<div style="font-weight:600;margin-bottom:6px">Abweichende Liefertermine je Raum <span style="font-weight:400;opacity:.7">(leer = Liefertermin oben)</span></div>'
      +list.map(function(k){ return '<div class="row" style="align-items:center;gap:8px;margin-bottom:6px"><span style="flex:1">'+esc(k)+'</span><input type="date" data-lfr="'+esc(k)+'" value="'+esc(r[k]||"")+'" aria-label="Liefertermin '+esc(k)+'" style="width:auto"></div>' }).join("")
      +'<select data-lfadd aria-label="Raum mit eigenem Termin" style="width:100%"><option value="">+ Raum mit eigenem Termin …</option>'+free.map(function(l){ return '<option>'+esc(l)+'</option>' }).join("")+'</select>';
  }
  window.lfApi.box=function(pr){ return '<div data-lfbox="'+esc(pr)+'" style="margin:12px 0">'+inner(pr)+'</div>' };
  function again(pr){ [].forEach.call(document.querySelectorAll("[data-lfbox]"),function(d){ if(d.getAttribute("data-lfbox")===pr) d.innerHTML=inner(pr) }) }
  document.addEventListener("change",function(e){
    var el=e.target; if(!el||!el.getAttribute) return;
    if(el.getAttribute("data-b4f")==="lf.d"){ var p1=el.getAttribute("data-pr"); setTimeout(function(){ again(p1) },60); return }
    if(el.getAttribute("data-lf")==="d"&&S.project){ var p2=S.project; setTimeout(function(){ again(p2) },60); return }
    var box=el.closest&&el.closest("[data-lfbox]"); if(!box) return; var pr=box.getAttribute("data-lfbox"), o=lf(pr), r=rd(o);
    if(el.hasAttribute("data-lfr")){ var k=el.getAttribute("data-lfr"); if(el.value) r[k]=el.value; else delete r[k] }
    else if(el.value) r[el.value]=o.d||isoToday();
    o.rd=r; save(pr,o);
    /* Hier selbst eingetragen: das gilt auch gegen ältere Einträge im Montageplan */
    var room=el.getAttribute("data-lfr")||el.value; if(el.hasAttribute("data-lfr")||el.value){ var s=schGet(pr); s.items.forEach(function(x){ if(!x.del&&x.mp==="l"&&x.mr===room){ x.src=1; x.m=Date.now() } }); schPut(pr,s) }
    sync(pr); el.blur(); again(pr);
  });
  document.addEventListener("click",function(e){ var b=e.target.closest&&e.target.closest("[data-lfc]"), box=b&&b.closest("[data-lfbox]"); if(!box) return; var pr=box.getAttribute("data-lfbox"); choose(pr,b.getAttribute("data-lfc"),b.getAttribute("data-d")); again(pr) });
})();
