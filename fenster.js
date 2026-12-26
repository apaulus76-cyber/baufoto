"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 7.21: Mehrere Fenster und Live-Projektübersicht.
   „Fenster“ öffnet BauLog in einem neuen Fenster für das gewählte Projekt (Adresse ?w=Projekt). Das Fenster merkt sich sein Projekt nur für sich;
   das Projekt in den anderen Fenstern bleibt unverändert. Alle Fenster teilen dieselben Daten auf dem Gerät und halten sich gegenseitig aktuell:
   Änderungen an Fotos, Notizen und Plänen werden einzeln an die anderen Fenster gemeldet (BroadcastChannel), Änderungen an Aufgaben, Terminen und
   Projektdaten kommen über das Speicher-Ereignis. Das Hochladen übernimmt immer nur ein Fenster (Web Locks); schließt du es, springt ein anderes ein.
   „Live“ zeigt eine Projektübersicht wie ein Protokollkopf (Kunde, Ansprechpartner, offene Aufgaben, Termine, Räume, letzte Ereignisse, Protokolle) und
   aktualisiert sich selbst; mit ?w=Projekt&live=1 öffnet sie sich in einem eigenen Fenster (z. B. auf dem zweiten Bildschirm).
   Schalter: bf_fsoff=true schaltet alles ab. */
(function(){
  if(typeof tkList!=="function"||typeof pump!=="function"||!document.getElementById("schedBtn")) return;
  if(store.get("bf_fsoff",false)===true) return;
  function nz(s){ return String(s==null?"":s) }
  var q=location.search||"", mw=/[?&]w=([^&]*)/.exec(q), WP="", LIVE=/[?&]live=1/.test(q);
  try{ WP=mw?decodeURIComponent(mw[1].replace(/\+/g," ")):"" }catch(e){ WP="" }
  /* ---------- Fenster mit eigenem Projekt ---------- */
  if(WP&&(S.projects.indexOf(WP)>=0||(S.plist||[]).indexOf(WP)>=0)){
    S.project=WP;
    var _ss=store.set; store.set=function(k,v){ if(k==="bf_project") return; _ss.call(store,k,v) };
    try{ document.title="BauLog · "+WP }catch(e){}
    try{ renderAll() }catch(e){}
  } else WP="";
  /* ---------- Ein Fenster lädt hoch ---------- */
  var leader=!(navigator.locks&&navigator.locks.request), _pump=pump;
  pump=function(){ if(!leader) return Promise.resolve(); return _pump.apply(this,arguments) };
  if(!leader){
    try{ navigator.locks.request("baulog-leader",function(){ leader=true; reloadAll().then(function(){ _pump() }); return new Promise(function(){}) }) }catch(e){ leader=true }
  }
  /* ---------- Fenster halten sich aktuell ---------- */
  var me=Math.random().toString(36).slice(2), bc=null, queue={}, tm=0;
  try{ bc=window.BroadcastChannel?new BroadcastChannel("baulog-sync"):null }catch(e){ bc=null }
  function editing(){
    try{
      var a=document.activeElement; if(a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)&&!(a.closest&&a.closest("#lvModal"))) return true;
      if(a&&a.isContentEditable) return true;
      var ed=document.getElementById("noteEd"); if(ed&&!ed.hidden) return true;
      if(typeof bfPenBusy==="function"&&bfPenBusy()) return true;
    }catch(e){}
    return false;
  }
  function openNoteId(){ try{ return (typeof nt!=="undefined"&&nt&&nt.n)?nt.n.id:"" }catch(e){ return "" } }
  function merge(s,id,rec){
    var a=S[s]; if(!Array.isArray(a)) return; var i=-1; a.forEach(function(x,k){ if(x.id===id) i=k });
    if(s==="notes"&&id===openNoteId()) return;
    if(!rec||rec.deleted){ if(i>=0) a.splice(i,1); return }
    if(i>=0) a[i]=rec; else a.push(rec);
    a.sort(function(x,y){ return (x.time||0)-(y.time||0) });
  }
  function refresh(){ try{ renderAll() }catch(e){} try{ renderNoteList() }catch(e){} try{ if(typeof tkRender==="function"&&document.getElementById("tasks")&&!document.getElementById("tasks").hidden) tkRender() }catch(e){} paintLive() }
  function apply(){
    if(editing()){ tm=setTimeout(apply,2000); return }
    var qq=queue; queue={}; var keys=Object.keys(qq); if(!keys.length) return;
    openDB().then(function(db){
      return Promise.all(keys.map(function(k){ var m=qq[k];
        return new Promise(function(res){
          if(m.d){ merge(m.s,m.id,null); res(); return }
          try{ var r=db.transaction(m.s).objectStore(m.s).get(m.id); r.onsuccess=function(){ merge(m.s,m.id,r.result); res() }; r.onerror=function(){ res() } }catch(e){ res() }
        }) }));
    }).then(function(){ refresh(); if(leader) _pump() }).catch(function(){});
  }
  function reloadAll(){
    return openDB().then(function(){ return Promise.all([dbAll(),dbAllS("plans"),dbAllS("notes")]) }).then(function(r){
      function srt(l){ return l.sort(function(a,b){ return (a.time||0)-(b.time||0) }) }
      S.photos=srt(r[0]); S.plans=srt(r[1]); var on=openNoteId(); S.notes=srt(r[2].map(function(n){ return n.id===on?((S.notes||[]).filter(function(x){ return x.id===on })[0]||n):n })); refresh();
    }).catch(function(){});
  }
  if(bc&&window.IDBObjectStore){
    try{
      ["put","delete"].forEach(function(fn){
        var o=IDBObjectStore.prototype[fn];
        IDBObjectStore.prototype[fn]=function(a){
          try{ var st=this.name; if(st==="photos"||st==="notes"||st==="plans"){ var id=fn==="put"?(a&&a.id):a; if(typeof id==="string") this.transaction.addEventListener("complete",function(){ try{ bc.postMessage({f:me,s:st,id:id,d:fn==="delete"}) }catch(e){} }) } }catch(e){}
          return o.apply(this,arguments);
        };
      });
      bc.onmessage=function(e){ var m=e.data; if(!m||m.f===me||!m.s) return; queue[m.s+"|"+m.id]=m; clearTimeout(tm); tm=setTimeout(apply,500) };
    }catch(e){}
  }
  var st=0; function stDo(){ if(editing()){ st=setTimeout(stDo,2500); return } refresh() }
  window.addEventListener("storage",function(e){
    if(!e.key||e.key.indexOf("bf_")!==0||e.key==="bf_project") return; clearTimeout(st); st=setTimeout(stDo,1500);
  });
  /* ---------- Live-Übersicht ---------- */
  function dayLbl(iso){ var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(iso||""); if(!m) return nz(iso); var d=new Date(+m[1],+m[2]-1,+m[3]); return ["So","Mo","Di","Mi","Do","Fr","Sa"][d.getDay()]+" "+m[3]+"."+m[2]+"." }
  function timeLbl(t){ var d=new Date(t); return pad(d.getHours())+":"+pad(d.getMinutes())+":"+pad(d.getSeconds()) }
  function sec(t,body,n){ return '<div class="lvs"><div class="lvh">'+esc(t)+(n!=null?' <span class="lvn">'+n+'</span>':"")+'</div>'+body+'</div>' }
  function line(a,b,c){ return '<div class="lvr"><span class="lvt">'+a+'</span>'+(b?'<span class="lvm">'+b+'</span>':"")+(c?'<span class="lvx">'+c+'</span>':"")+'</div>' }
  function liveHtml(pr){
    if(!pr) return '<div class="empty">Wähle zuerst ein Projekt.</div>';
    var today=isoToday(), p=null, kd={}, h="";
    try{ p=pjGet(pr); kd=p.kd||{} }catch(e){}
    var tasks=[]; try{ tasks=tkOpenList(pr) }catch(e){}
    var late=tasks.filter(function(t){ return tkIsoLate(t.bis) }), wait=tasks.filter(function(t){ return t.status==="blockiert" });
    var notes=(S.notes||[]).filter(function(n){ return n.project===pr&&!n.deleted }), photos=(S.photos||[]).filter(function(x){ return x.project===pr&&!x.deleted }), pToday=photos.filter(function(x){ var d=new Date(x.time); return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())===today }).length;
    /* Kopf wie im Protokoll */
    var adr=[kd.s,kd.o].filter(Boolean).join(", ");
    h+='<div class="lvk"><div><b style="font-size:19px">'+esc(pr)+'</b><div class="sub">'+(kd.k?esc(kd.k):"Kunde nicht erfasst")+(adr?" · "+esc(adr):"")+'</div></div><div class="sub" style="text-align:right"><span class="lvlive">● live</span><br>Stand '+timeLbl(Date.now())+'</div></div>';
    h+='<div class="lvc"><span class="lvc1">'+tasks.length+' offen</span><span class="lvc1'+(late.length?" bad":"")+'">'+late.length+' überfällig</span><span class="lvc1'+(wait.length?" warn":"")+'">'+wait.length+' warten</span><span class="lvc1">'+pToday+' Fotos heute</span><span class="lvc1">'+notes.length+' Notizen</span></div>';
    /* Ansprechpartner */
    try{ var pp=pjLive(p,"ppl").slice(0,8); if(pp.length) h+=sec("Ansprechpartner",pp.map(function(x){ return line(esc(x.n||""),esc([x.r,x.f].filter(Boolean).join(" · ")),esc([x.mo||x.t,x.e].filter(Boolean).join(" · "))) }).join(""),pp.length) }catch(e){}
    /* Offene Aufgaben */
    tasks=tasks.slice().sort(function(a,b){ return (a.bis||"9999").localeCompare(b.bis||"9999") });
    h+=sec("Offene Aufgaben",tasks.length?tasks.slice(0,30).map(function(t){ var l=tkIsoLate(t.bis); return '<div class="lvr'+(l?" lvbad":"")+'"><span class="lvt">'+(t.status==="blockiert"?"⏸ ":"☐ ")+esc(nz(t.was).slice(0,120))+'</span><span class="lvm">'+esc([t.wer,t.status==="blockiert"?"wartet":""].filter(Boolean).join(" · "))+'</span><span class="lvx">'+(t.bis?esc(dayLbl(t.bis)):"")+'</span></div>' }).join("")+(tasks.length>30?'<div class="sub">… und '+(tasks.length-30)+' weitere</div>':""):'<div class="sub">Keine offenen Aufgaben.</div>',tasks.length);
    /* Termine der nächsten 3 Wochen */
    var ev=[]; try{
      var evs=ovEvents(), n0=sdToday(); for(var n=n0;n<n0+21;n++){ (evs[n]||[]).forEach(function(e){ if(e.pr===pr&&e.k!=="tk") ev.push({n:n,t:e.t}) }) }
      if(typeof k2Own==="function") k2Own().forEach(function(o){ if(o.del||o.pr!==pr||!/^\d{4}-\d{2}-\d{2}$/.test(o.d||"")||o.d<today) return; var s=sdNum(o.d); if(s>=n0&&s<n0+21&&!ev.some(function(x){ return x.n===s&&x.t===o.t })) ev.push({n:s,t:nz(o.t||o.ti||o.title||"Termin")+(o.v?" "+o.v:"")}) });
    }catch(e){}
    ev.sort(function(a,b){ return a.n-b.n });
    h+=sec("Termine (3 Wochen)",ev.length?ev.slice(0,20).map(function(e){ var d=new Date(e.n*864e5), iso=d.getUTCFullYear()+"-"+pad(d.getUTCMonth()+1)+"-"+pad(d.getUTCDate()); return line(esc(e.t),"",esc(dayLbl(iso))) }).join(""):'<div class="sub">Keine Termine in den nächsten 3 Wochen.</div>',ev.length);
    /* Räume und Montage */
    try{ var rm=pjLive(p,"rm"); if(rm.length) h+=sec("Räume und Montage",rm.slice(0,24).map(function(r){ return line(esc(r.n||""),esc([r.fl,r.tech].filter(Boolean).join(" · ")),esc([r.ms?"Montage "+r.ms:"",r.ds?"Demontage "+r.ds:""].filter(Boolean).join(" · "))) }).join(""),rm.length) }catch(e){}
    /* Protokolle */
    try{ var pa=typeof pkArch==="function"?pkArch():[]; if(pa.length) h+=sec("Protokolle",pa.slice(0,5).map(function(x){ return line("Protokoll P"+esc(nz(x.nr))+(x.anlass?" · "+esc(x.anlass):""),"",esc(nz(x.datum))) }).join(""),pa.length) }catch(e){}
    /* Maßprüfung */
    try{ var pl=(S.plans||[]).filter(function(x){ return x.project===pr&&!x.deleted&&x.dims&&x.dims.length }); if(pl.length) h+=sec("Maßprüfung",pl.map(function(x){ var d=0,n=0,b=0; x.dims.forEach(function(m){ var s=typeof mcState==="function"?mcState(x,m):"o"; n++; if(s!=="o") d++; if(s==="r") b++ }); return line(esc(x.name),"",d+" von "+n+(b?" · "+b+" Abw.":"")) }).join(""),pl.length) }catch(e){}
    /* Letzte Ereignisse */
    try{ var rows=typeof vlRows==="function"?vlRows():[]; h+=sec("Letzte Ereignisse",rows.slice(0,12).map(function(r){ var d=new Date(r.t); return '<div class="lvr"><span class="lvt">'+r.ic+" "+esc(r.ti)+'</span><span class="lvm">'+esc(r.su||"")+'</span><span class="lvx">'+pad(d.getDate())+"."+pad(d.getMonth()+1)+". "+pad(d.getHours())+":"+pad(d.getMinutes())+'</span></div>' }).join("")||'<div class="sub">Noch nichts.</div>') }catch(e){}
    return h;
  }
  var css=document.createElement("style");
  css.textContent="#lvModal .lvk{display:flex;justify-content:space-between;gap:10px;align-items:flex-start;border-bottom:2px solid #0069B2;padding-bottom:8px;margin-bottom:8px}.lvlive{color:#2e7d32;font-weight:700}"
    +".lvc{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0 10px}.lvc1{border:1px solid #cbd5e1;border-radius:999px;padding:3px 10px;font-size:14px;font-weight:600}.lvc1.bad{border-color:#b3261e;color:#b3261e}.lvc1.warn{border-color:#a15c00;color:#a15c00}"
    +".lvs{margin:12px 0}.lvh{font-weight:700;font-size:14px;color:#0069B2;border-bottom:1px solid #e2e8f0;padding-bottom:3px;margin-bottom:4px}.lvn{font-weight:600;color:#667085;font-size:14px}"
    +".lvr{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr) auto;gap:8px;padding:4px 0;border-bottom:1px solid #f1f5f9;font-size:14px}.lvr .lvm{color:#667085;font-size:14px}.lvr .lvx{color:#334155;font-size:14px;white-space:nowrap}.lvbad .lvx,.lvbad .lvt{color:#b3261e;font-weight:600}"
    +"#lvModal.lvwin .sheet{max-width:none!important;width:100%!important;height:100vh;max-height:100vh!important;border-radius:0!important}";
  document.head.appendChild(css);
  function lvModal(){
    var m=document.getElementById("lvModal"); if(m) return m;
    m=document.createElement("div"); m.id="lvModal"; m.className="modal"; m.hidden=true; m.style.zIndex="61";
    m.innerHTML='<div class="sheet" role="dialog" aria-modal="true" aria-label="Live-Übersicht des Projekts" style="max-height:92vh;overflow:auto;max-width:780px"><div class="row" style="align-items:center;gap:6px"><h2 style="margin:0;flex:1">Live-Übersicht</h2><button type="button" class="small" data-lv="win">In eigenem Fenster</button>'+(LIVE?"":'<button type="button" class="small" data-lv="x">Schließen</button>')+'</div><div id="lvBody"></div></div>';
    document.body.appendChild(m); m.addEventListener("click",function(e){ var b=e.target.closest&&e.target.closest("[data-lv]"); if(!b){ if(e.target===m&&!LIVE) m.hidden=true; return }
      var a=b.getAttribute("data-lv"); if(a==="x") m.hidden=true; else if(a==="win") openWin(true) });
    if(LIVE) m.classList.add("lvwin");
    return m;
  }
  function paintLive(){ var m=document.getElementById("lvModal"); if(!m||m.hidden) return; var b=document.getElementById("lvBody"); if(b) b.innerHTML=liveHtml(S.project) }
  setInterval(function(){ if(!document.hidden) paintLive() },5000);
  document.addEventListener("visibilitychange",function(){ if(!document.hidden) paintLive() });
  function openWin(live){
    if(!S.project){ toast("Bitte zuerst ein Projekt wählen."); return }
    var u=location.pathname+"?w="+encodeURIComponent(S.project)+(live?"&live=1":"");
    var w=null; try{ w=window.open(u,live?"baulog-live-"+S.project:"_blank") }catch(e){}
    if(!w) toast("Das Fenster wurde vom Browser blockiert. Erlaube Pop-ups für BauLog.");
  }
  /* ---------- Knöpfe ---------- */
  var sb=document.getElementById("vlBtn")||document.getElementById("schedBtn");
  function mk(id,label,aria,fn){ var b=document.createElement("button"); b.type="button"; b.id=id; b.setAttribute("aria-label",aria); b.innerHTML="<span>"+label+"</span>"; b.addEventListener("click",fn); return b }
  var bl=mk("lvBtn","Live","Live-Übersicht des Projekts",function(){ lvModal().hidden=false; paintLive() }), bw=mk("wnBtn","Fenster","Projekt in neuem Fenster öffnen",function(){ openWin(false) });
  sb.parentNode.insertBefore(bl,sb.nextSibling); sb.parentNode.insertBefore(bw,bl.nextSibling);
  if(LIVE){ lvModal().hidden=false; paintLive() }
  window.lvHtml=liveHtml; window.fsLeader=function(){ return leader };
})();
