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
  function build(pr){
    var st=stats()[pr], today=isoToday(), open=tkOpenList(pr).slice().sort(function(a,b){ return rank(a,today)-rank(b,today) });
    var col=st?(st.c==="r"?"#B3261E":st.c==="y"?"#B4600A":"#1E7A3C"):"#667085", lab=st?(st.c==="r"?"Rot":st.c==="y"?"Gelb":"Grün"):"Keine Ampel";
    var h='<div class="v6-lbl" style="display:flex;align-items:center;gap:8px"><span style="width:12px;height:12px;border-radius:50%;background:'+col+';display:inline-block"></span><b style="color:'+col+'">'+lab+'</b> · '+esc(pr)+'</div>';
    if(st&&st.why&&st.why.length) h+='<div class="v6-sub" style="margin-top:4px">'+st.why.slice(0,3).map(esc).join(" · ")+'</div>';
    var nx=null; try{ nx=v6NextDate(pr) }catch(e){}
    h+='<div style="margin-top:8px"><b>Nächster Termin:</b> '+(nx?esc(nx.n)+" · "+esc(v6Fmt(nx.s)):'noch keiner eingetragen')+'</div>';
    h+='<div style="margin-top:8px"><b>Heute / Offen</b> <span class="v6-sub">('+open.length+' offen)</span></div>';
    if(!open.length) h+='<div class="v6-sub">Keine offenen Aufgaben.</div>';
    open.slice(0,3).forEach(function(t){ var late=tkIsoLate(t.bis), td=t.bis===today;
      h+='<button type="button" class="v6-rowi" data-v6a="taskrow" data-id="'+t.id+'"><div><b>'+(t.pri?"★ ":"")+esc(t.was)+'</b><span class="v6-sub"> '+(t.wer?esc(t.wer)+" · ":"")+(t.bis?(late?'<b style="color:#B3261E">überfällig seit ':td?'<b style="color:#B4600A">heute ':'')+esc(tkDate(t.bis))+(late||td?'</b>':''):"ohne Termin")+'</span></div></button>' });
    var ln=0, lp=0; S.notes.forEach(function(n){ if(n.project===pr&&!n.deleted&&!noteEmpty(n)&&n.time>ln) ln=n.time });
    S.photos.forEach(function(p){ if(p.project===pr&&!p.deleted&&p.time>lp) lp=p.time });
    h+='<div class="v6-sub" style="margin-top:8px">Letzte Notiz: '+(ln?fmt(ln):"–")+' · Letztes Foto: '+(lp?fmt(lp):"–")+'</div>';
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
  var o6=window.v6Start; window.v6Start=v6Start=function(){ var r=o6.apply(this,arguments); try{ paintK() }catch(e){} return r };
  window.pkPaint=paintK;
})();
