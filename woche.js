"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 10.8: „Meine Woche“ oben auf „Heute“: Lieferungen, Montagen, offene Gewerke und Mängel aller Projekte, diese und nächste Woche. */
(function(){
  var start=document.getElementById("startView");
  if(!start||!window.s3api||typeof schGet!=="function") return;
  function me(){ return String(bfProf().name||"").trim()||"Ich" }
  function mine(w){ w=String(w||"").toLowerCase(); var n=me().toLowerCase(); return w===n||w==="ich"||w.indexOf(n)>=0||(!!w&&n.indexOf(w)>=0) }
  var who=store.get("bf_wk8","ich"), last="";
  var box=document.createElement("section"); box.id="wk8"; box.hidden=true; start.insertBefore(box,start.firstChild);
  var css=document.createElement("style");
  css.textContent='body[data-v6] #startView>#wk8#wk8:not([hidden]){display:block!important}#wk8{background:var(--surface,#fff);border:1px solid var(--line);border-radius:14px;padding:12px;margin:0 0 12px}'
    +'#wk8 h2{margin:0;font-size:18px}#wk8 h3{margin:12px 0 2px;font-size:14px}.wk8r{display:flex;gap:8px;align-items:center;border-top:1px solid var(--line);min-height:44px}.wk8r>button{flex:1;text-align:left;border:0!important;box-shadow:none!important;background:none!important;padding:6px 0}.wk8d{flex:none;width:64px;font-size:14px;opacity:.75}.wk8r input{width:22px;height:22px;flex:none}'
    +'#wk8 .seg button{font-size:14px;padding:4px 12px}#wk8 .seg button[aria-pressed=true]{background:#1e2a3a;color:#fff}';
  document.head.appendChild(css);
  function data(){
    var t=sdToday(), dow=(new Date(isoToday()+"T12:00:00").getDay()+6)%7, a=t-dow, b=a+13, team=who==="team";
    var ev=[], gw=[], mg=[], fremd=0;
    s3api.projects().forEach(function(pr){
      if(window.lfApi) try{ lfApi.sync(pr) }catch(e){} var s=schGet(pr), live=schLive(s); if(live.length){
        var C=schCompute(s,t,schTaskMap(pr)), crew={}; live.forEach(function(x){ if(x.mp==="m") crew[x.mr]=x.wv||"" });
        live.forEach(function(x){ var r=C.res[x.id]; if(!r) return;
          if(x.mp==="g"){ if(r.prog<100&&r.s<=b) gw.push({pr:pr,t:x.g,s:r.s,e:r.e,late:r.e<t}); return }
          if((x.mp!=="l"&&x.mp!=="m")||r.e<a||r.s>b) return;
          if(!team&&!mine(crew[x.mr])) return;
          ev.push({pr:pr,d:Math.max(r.s,a),k:x.mp,room:x.mr,wv:x.wv||"",done:r.prog>=100}) });
      }
      /* Montagebeginn, der nur am Raum steht (ohne Liefergruppe), zählt auch */
      try{ pjLive(pjGet(pr),"rm").forEach(function(r){ if(!/^\d{4}-\d{2}-\d{2}$/.test(r.ms||"")) return; var d=sdNum(r.ms); if(d<a||d>b||ev.some(function(x){ return x.pr===pr&&x.k==="m"&&x.room===r.n })) return; ev.push({pr:pr,d:d,k:"m",room:r.n,wv:"",done:!!r.fertig}) }) }catch(e){}
      try{ tkList(pr).forEach(function(k){ if(k.mg&&k.status!=="erledigt"&&!(team||!k.wer||mine(k.wer))) fremd++;
        if(k.mg&&k.status!=="erledigt"&&(team||!k.wer||mine(k.wer))) mg.push({pr:pr,t:String(k.was||"").replace(/^Mangel\s*/,""),go:"aufgaben"}) }) }catch(e){}
      S.plans.forEach(function(p){ if(p.project!==pr||p.deleted) return; (p.pins||[]).forEach(function(x){ if(!x.del&&pinCat(x)==="m"&&x.st!=="erledigt"&&!(team||!x.wer||mine(x.wer))) fremd++; if(!x.del&&pinCat(x)==="m"&&x.st!=="erledigt"&&(team||!x.wer||mine(x.wer))) mg.push({pr:pr,t:(x.nr?"Pin "+x.nr:x.label||"Pin")+(x.kom?": "+x.kom:(x.label&&!/^Pin \d+$/.test(x.label)?": "+x.label:""))+(x.loc?" · "+x.loc:"")}) }) });
    });
    ev.sort(function(x,y){ return x.d-y.d||x.pr.localeCompare(y.pr)||x.k.localeCompare(y.k) }); gw.sort(function(x,y){ return x.s-y.s });
    return {a:a,ev:ev,gw:gw,mg:mg,fremd:fremd};
  }
  function html(){
    var D=data(), h='<div class="row" style="justify-content:space-between;align-items:center;gap:8px"><h2>Meine Woche</h2><span class="seg row" style="gap:4px"><button type="button" data-wk="ich" aria-pressed="'+(who==="ich")+'">Ich</button><button type="button" data-wk="team" aria-pressed="'+(who==="team")+'">Team</button></span></div>';
    function row(d,text,pr,chk){ return '<div class="wk8r"><span class="wk8d">'+d+'</span><button type="button" data-pr="'+esc(pr)+'">'+text+'<br><small style="opacity:.7">'+esc(pr)+'</small></button>'+(chk||"")+'</div>' }
    [0,7].forEach(function(o){
      var l=D.ev.filter(function(x){ return x.d>=D.a+o&&x.d<D.a+o+7 });
      h+='<h3>'+(o?"Nächste Woche":"Diese Woche")+' · KW '+sdWeek(D.a+o)+'</h3>'+(l.length?l.map(function(x){
        return row(sdShort(x.d).replace(/\.\d\d$/,"."),(x.k==="l"?"▼ Lieferung ":"Montage ")+"<b>"+esc(x.room)+"</b>"+(x.k==="m"&&x.wv?" · "+esc(x.wv):""),x.pr,
          x.k==="m"&&window.mont8?'<input type="checkbox" data-wkm="'+esc(x.room)+'" data-pr="'+esc(x.pr)+'" aria-label="Fertig montiert: '+esc(x.room)+'"'+(x.done?" checked":"")+'>':"") }).join(""):'<div class="help">Keine Lieferungen oder Montagen.</div>') });
    if(D.gw.length) h+='<h3>Offene Gewerke</h3>'+D.gw.slice(0,8).map(function(g){ return row(sdShort(g.e).replace(/\.\d\d$/,"."),"<b>"+esc(g.t)+"</b>"+(g.late?' <span style="color:#B3261E">überfällig</span>':""),g.pr) }).join("");
    h+='<h3>Offene Mängel ('+D.mg.length+')</h3>'+(D.mg.length?D.mg.slice(0,6).map(function(x){ return row("",esc(x.t),x.pr) }).join("")+(D.mg.length>6?'<div class="help">… und '+(D.mg.length-6)+' weitere.</div>':""):'<div class="help">'+(D.fremd?"Keine bei dir.":"Keine offenen Mängel.")+'</div>');
    if(D.fremd) h+='<div class="help">'+D.fremd+' bei Gewerken und Kollegen: „Team“ zeigt sie.</div>';
    return h;
  }
  function paint(){
    var n=document.getElementById("navStart"), show=!!n&&n.getAttribute("aria-current")==="page"&&!s3api.sel()&&!start.classList.contains("s3-all");
    if(box.hidden===show) box.hidden=!show; if(!show) return;
    var jt=document.getElementById("jt"), vor=jt&&jt.parentNode===start?jt.nextSibling:start.firstChild;
    if(vor!==box) start.insertBefore(box,vor);
    var h=html(); if(h!==last){ box.innerHTML=h; last=h }
  }
  box.addEventListener("click",function(e){ var b=e.target.closest("button"); if(!b) return;
    if(b.hasAttribute("data-wk")){ who=b.getAttribute("data-wk"); store.set("bf_wk8",who); paint() }
    else if(b.hasAttribute("data-pr")&&s3api.open) s3api.open(b.getAttribute("data-pr"),"ueb") });
  box.addEventListener("change",function(e){ var r=e.target.getAttribute("data-wkm"); if(r){ var pr=e.target.getAttribute("data-pr"), on=e.target.checked; mont8(pr,r,on); var rm=pjLive(pjGet(pr),"rm").filter(function(x){ return x.n===r })[0]; if(rm) pjSet(pr,"rm",Object.assign({},rm,{fertig:on?isoToday():""})); paint() } });
  setInterval(function(){ if(!document.hidden) try{ paint() }catch(e){ console.error("wk8",e) } },1200);
})();
