"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog M15: Projektkopf oben auf der Projekt-Startseite: Ampel mit Gründen, nächster Termin, die 3 wichtigsten offenen Aufgaben,
   letzte Notiz/letztes Foto, Hinweis „nur auf diesem Gerät“. Nutzt nur vorhandene Daten (Cockpit-Ampel cpBuild, Aufgaben, Terminplan).
   Ändert keine Daten. Schalter: bf_pkopfoff=1 blendet die Karte aus. */
(function(){
  if(typeof v6Start!=="function"||typeof tkOpenList!=="function") return;
  function off(){ try{ return localStorage.getItem("bf_pkopfoff")==="1" }catch(e){ return false } }
  var memo={t:0,a:null};
  function stats(){ if(typeof cpBuild!=="function") return {}; if(Date.now()-memo.t>20000||!memo.a){ try{ memo.a=cpBuild() }catch(e){ memo.a={} } memo.t=Date.now() } return memo.a||{} }
  function fmt(t){ try{ var d=new Date(t); return pad(d.getDate())+"."+pad(d.getMonth()+1)+". "+pad(d.getHours())+":"+pad(d.getMinutes()) }catch(e){ return "" } }
  function rank(t,today){ var late=/^\d{4}-\d{2}-\d{2}$/.test(t.bis||"")&&t.bis<today, td=t.bis===today;
    return (late?0:td?1:t.pri?2:t.bis?3:4)*1e13+(t.bis?Date.parse(t.bis+"T00:00:00Z")||0:9e12) }
  function tageszeitOff(){ return store.get("bf_tageszeitoff",false)===true }
  function pm(){ return !tageszeitOff()&&new Date().getHours()>=14 }
  /* M22: „Weiter, wo ich war“ merkt sich je Projekt den zuletzt benutzten Reiter. Schalter bf_weiteroff=true. */
  function weiterOff(){ return store.get("bf_weiteroff",false)===true }
  var oMk=window.v6Mark; if(typeof oMk==="function"&&!weiterOff()) window.v6Mark=v6Mark=function(){ var r=oMk.apply(this,arguments); try{
    var cur=document.querySelector("#rail [aria-current=page]"); var id=cur&&cur.id;
    if(id&&id!=="navStart"&&id!=="navMore"&&S.project) store.set("bf_lastview|"+S.project,id) }catch(e){} return r };
  function build(pr){
    var st=stats()[pr], today=isoToday(), open=tkOpenList(pr).slice().sort(function(a,b){ return rank(a,today)-rank(b,today) });
    var col=st?(st.c==="r"?"#B3261E":st.c==="y"?"#B4600A":"#1E7A3C"):"#667085", lab=st?(st.c==="r"?"Rot":st.c==="y"?"Gelb":"Grün"):"Keine Ampel";
    var h='<div class="v6-lbl" style="display:flex;align-items:center;gap:8px"><span style="width:12px;height:12px;border-radius:50%;background:'+col+';display:inline-block"></span><b style="color:'+col+'">'+lab+'</b> · '+esc(pr)+'</div>';
    if(st&&st.why&&st.why.length) h+='<div class="v6-sub" style="margin-top:4px">'+st.why.slice(0,3).map(esc).join(" · ")+'</div>';
    var nx=null; try{ nx=v6NextDate(pr) }catch(e){}
    h+='<div style="margin-top:8px"><b>Nächster Termin:</b> '+(nx?esc(nx.n)+" · "+esc(v6Fmt(nx.s)):'noch keiner eingetragen')+'</div>';
    var hh=h; h="";
    /* Meine nächsten Termine (eigene Termine aus dem Kalender: Kunde, Baustelle, Meeting, Montage, Anlieferung) */
    try{ if(typeof k2Own==="function"){
      var ev=k2Own().filter(function(o){ return o&&!o.del&&/^\d{4}-\d{2}-\d{2}$/.test(o.d||"")&&(o.d2||o.d)>=today }).sort(function(a,b){ return (a.d+(a.s||"")).localeCompare(b.d+(b.s||"")) }).slice(0,4);
      h+='<div style="margin-top:8px"><b>Meine nächsten Termine</b></div>';
      if(!ev.length) h+='<div class="v6-sub">Keine eigenen Termine eingetragen. <button type="button" class="small" data-pk="newev">+ Termin</button></div>';
      ev.forEach(function(o){ var dt=new Date(o.d+"T00:00:00"), wd=""; try{ wd=dt.toLocaleDateString("de-DE",{weekday:"short"})+" " }catch(e){}
        var ic=o.k==="mo"?"\uD83D\uDD27 ":o.k==="an"?"\uD83D\uDE9A ":((o.a&&window.k2Art&&k2Art[o.a])?k2Art[o.a][1]:"");
        h+='<button type="button" class="v6-rowi" data-pk="ev" data-id="'+esc(o.id)+'"><div><b>'+(o.d===today?'<span style="color:#B4600A">heute</span> ':esc(wd+tkDate(o.d).slice(0,6))+" ")+esc(o.ad?"":(o.s||""))+'</b> '+esc(ic+(o.t||""))+(o.pr&&String(o.t||"").indexOf(o.pr)<0?'<span class="v6-sub"> · '+esc(o.pr)+'</span>':'')+'</div></button>' });
      if(ev.length) h+='<button type="button" class="small" data-pk="newev" style="margin-top:4px">+ Termin</button>';
    } }catch(e){}
    var hT=h; h="";
    h+='<div style="margin-top:8px"><b>Heute / Offen</b> <span class="v6-sub">('+open.length+' offen)</span></div>';
    if(!open.length) h+='<div class="v6-sub">Keine offenen Aufgaben.</div>';
    open.slice(0,3).forEach(function(t){ var late=tkIsoLate(t.bis), td=t.bis===today;
      h+='<button type="button" class="v6-rowi" data-v6a="taskrow" data-id="'+t.id+'"><div><b>'+(t.pri?"★ ":"")+esc(t.was)+'</b><span class="v6-sub"> '+(t.wer?esc(t.wer)+" · ":"")+(t.bis?(late?'<b style="color:#B3261E">überfällig seit ':td?'<b style="color:#B4600A">heute ':'')+esc(tkDate(t.bis))+(late||td?'</b>':''):"ohne Termin")+'</span></div></button>' });
    var hO=h; h=hh+(pm()?hO+hT:hT+hO);   /* M21: ab 14 Uhr stehen Offenes und Aufgaben vor den Terminen, vorher die Termine */
    var ln=0, lp=0; S.notes.forEach(function(n){ if(n.project===pr&&!n.deleted&&!noteEmpty(n)&&n.time>ln) ln=n.time });
    S.photos.forEach(function(p){ if(p.project===pr&&!p.deleted&&p.time>lp) lp=p.time });
    h+='<div class="v6-sub" style="margin-top:8px">Letzte Notiz: '+(ln?fmt(ln):"–")+' · Letztes Foto: '+(lp?fmt(lp):"–")+'</div>';
    if(!weiterOff()){ var lv=store.get("bf_lastview|"+pr,""); if(lv&&lv!=="start") h+='<button type="button" class="small" data-pk="weiter" data-v="'+esc(lv)+'" style="margin-top:6px">\u21A9 Weiter, wo ich war: '+esc((window.V6_TITLE&&V6_TITLE[lv])||lv)+'</button>' }
    var xb=""; try{ if(typeof zlHas==="function"&&zlHas(pr)) xb+='<button type="button" class="small" data-pk="zl">\u21C6 Vorher / Nachher</button> '; if(typeof rgCount==="function"&&rgCount()) xb+='<button type="button" class="small" data-rg="1">Mängelrundgang (PDF)</button>' }catch(e){}
    if(xb) h+='<div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap">'+xb+'</div>';
    var un=0; try{ un=unsynced().n }catch(e){}
    if(un) h+='<button type="button" class="pill p-warn" data-v6a="upl" style="margin-top:6px">⚠ '+un+' Element'+(un===1?"":"e")+' nur auf diesem Gerät, antippen für Details</button>';
    return h;
  }
  function paintK(){
    var el=document.getElementById("startView"), old=document.getElementById("pkX");
    if(off()||!el||!S.project||!window.v6on||!v6on()||v6.view!=="start"){ if(old) old.remove(); return }
    var h=build(S.project);
    if(!old){ old=document.createElement("section"); old.id="pkX"; old.className="v6-card"; old.style.marginBottom="12px"; el.insertBefore(old,el.firstChild) }
    else if(old!==el.firstChild) el.insertBefore(old,el.firstChild);
    if(old._s!==h){ old._s=h; old.innerHTML=h }
  }
  document.addEventListener("click",function(e){ var b=e.target.closest&&e.target.closest("#pkX [data-pk]"); if(!b) return; var a=b.getAttribute("data-pk");
    if(a==="zl"&&typeof zlOpen==="function"){ e.preventDefault(); zlOpen() }
    if(a==="weiter"){ e.preventDefault(); var vid=b.getAttribute("data-v"), t=document.getElementById(vid); if(vid==="navHome"&&typeof v6Go==="function") v6Go("fotos"); else if(t) t.click() }
    if(a==="ev"&&typeof k2Open==="function"){ e.preventDefault(); k2Open(b.getAttribute("data-id")) }
    if(a==="newev"&&typeof k2Open==="function"){ e.preventDefault(); k2Open("") } });
  var o6=window.v6Start; window.v6Start=v6Start=function(){ var r=o6.apply(this,arguments); try{ paintK() }catch(e){} return r };
  window.pkPaint=paintK;
})();
