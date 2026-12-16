/* BauLog: Personen ins Protokoll übernehmen. Im Protokoll-Formular wählst du Teilnehmer und E-Mail-Verteiler aus
   den Beteiligten des Projekts, den Kollegen im Projekt und deiner internen Kollegenliste, statt sie jedes Mal neu einzutippen.
   Fehlt eine Mail-Adresse, trägst du sie einmal im Dialog ein, sie bleibt bei der Person gespeichert.
   Die letzte Auswahl wird je Projekt gemerkt und beim nächsten Mal vorgewählt. Es wird nur hinzugefügt, nichts überschrieben.
   Ausschalten: localStorage bf_ppoff=1. */
(function(){
  "use strict";
  function off(){ try{ return localStorage.getItem("bf_ppoff")==="1" }catch(e){ return false } }
  function $$(id){ return document.getElementById(id) }
  function mailOk(m){ return /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]{2,}$/.test(m) }
  function lc(s){ return String(s||"").trim().toLowerCase() }
  var pp={rows:[]};

  /* Quellen einsammeln. Reihenfolge: Beteiligte, Kollegen im Projekt, interne Liste. Gleiche Namen nur einmal. */
  function collect(){
    var pr=window.S&&S.project, seen={}, out=[];
    function add(src,label,x,role){
      var n=String(x.n||"").trim(); if(!n||seen[lc(n)]) return; seen[lc(n)]=1;
      out.push({src:src,grp:label,id:x.id,n:n,f:String(x.f||"").trim(),r:String(role||"").trim(),e:String(x.e||"").trim(),item:x});
    }
    try{ if(pr&&typeof pjLive==="function"){ var p=pjGet(pr);
      pjLive(p,"ppl").forEach(function(x){ add("ppl","Beteiligte in diesem Projekt",x,x.r) });
      pjLive(p,"cr").forEach(function(x){ add("cr","Kollegen in diesem Projekt",x,x.f||x.q) });
    } }catch(e){}
    try{ if(typeof rmStaff==="function") rmStaff().forEach(function(x){ add("st","Meine interne Kollegenliste",x,x.f||x.q) }) }catch(e){}
    return out;
  }
  function memKey(){ return "bf_ppsel|"+(window.S&&S.project||"") }
  function mem(){ try{ var o=JSON.parse(store.get(memKey(),"")||"null"); return o&&typeof o==="object"?o:{t:[],v:[]} }catch(e){ return {t:[],v:[]} } }

  /* Mail-Adresse bei der Person speichern (dort, wo sie herkommt) */
  function saveMail(r,mail){
    var pr=window.S&&S.project;
    try{
      if(r.src==="st"){
        var l=rmStaffAll().map(function(x){ if(x.id!==r.id) return x; var o={}; Object.keys(x).forEach(function(k){ o[k]=x[k] }); o.e=mail; o.m=Date.now(); return o });
        store.set("bf_staff",l); if(typeof ksSoon==="function") ksSoon();
      } else if(pr&&typeof pjSet==="function"){
        var it={}; Object.keys(r.item).forEach(function(k){ it[k]=r.item[k] }); it.e=mail; pjSet(pr,r.src,it);
      }
      r.e=mail; r.item.e=mail;
    }catch(e){ if(window.console) console.warn("protpersonen",e) }
  }

  function close(){ var d=$$("ppDlg"); if(d) d.remove() }
  function rowHtml(r,i,m){
    var tOn=m.t.indexOf(lc(r.n))>=0, vOn=m.v.indexOf(lc(r.n))>=0&&!!r.e;
    return '<div class="ppr" data-i="'+i+'" style="border:1px solid var(--line,#d5dee9);border-radius:10px;padding:8px;margin:6px 0">'+
      '<div style="display:flex;gap:8px;align-items:baseline;flex-wrap:wrap"><b style="flex:1;min-width:140px">'+esc(r.n)+'</b><span class="sub">'+esc([r.r,r.f].filter(Boolean).join(" · "))+'</span></div>'+
      '<div style="display:flex;gap:14px;flex-wrap:wrap;align-items:center;margin-top:6px">'+
      '<label class="chk"><input type="checkbox" data-pp="t"'+(tOn?" checked":"")+'><span>Teilnehmer</span></label>'+
      '<label class="chk"><input type="checkbox" data-pp="v"'+(vOn?" checked":"")+(r.e?"":" disabled")+'><span>Verteiler</span></label>'+
      '<input type="email" inputmode="email" data-pp="e" value="'+esc(r.e)+'" placeholder="E-Mail ergänzen" aria-label="E-Mail von '+esc(r.n)+'" style="flex:1;min-width:180px;font:inherit;border:1px solid var(--line,#ccc);border-radius:8px;padding:6px 8px;background:var(--surface,#fff);color:inherit"></div></div>';
  }
  function render(){
    var d=$$("ppDlg"); if(!d) return; var m=mem(), q=lc($$("ppQ")&&$$("ppQ").value), last="", h="";
    pp.rows.forEach(function(r,i){
      if(q&&lc([r.n,r.f,r.r,r.e].join(" ")).indexOf(q)<0) return;
      if(r.grp!==last){ last=r.grp; h+='<h3 style="margin:12px 0 2px;font-size:14px">'+esc(r.grp)+'</h3>' }
      h+=rowHtml(r,i,pp.sel||m);
    });
    $$("ppList").innerHTML=h||'<div class="help">Keine Personen gefunden. Beteiligte legst du unter Projekt → Beteiligte an, Kollegen unter Projekt → Kollegen.</div>';
  }
  /* Auswahl zwischen Suche/Neuzeichnen festhalten */
  function readSel(){
    var s={t:[],v:[]}; var keep=pp.sel||mem();
    pp.rows.forEach(function(r,i){
      var row=$$("ppList").querySelector('.ppr[data-i="'+i+'"]');
      if(!row){ if(keep.t.indexOf(lc(r.n))>=0) s.t.push(lc(r.n)); if(keep.v.indexOf(lc(r.n))>=0) s.v.push(lc(r.n)); return }
      if(row.querySelector('[data-pp="t"]').checked) s.t.push(lc(r.n));
      if(row.querySelector('[data-pp="v"]').checked&&r.e) s.v.push(lc(r.n));
    });
    pp.sel=s; return s;
  }
  function open(){
    if(off()||!window.S||!S.project){ return }
    close(); pp.rows=collect(); pp.sel=null;
    var d=document.createElement("div"); d.id="ppDlg"; d.setAttribute("role","dialog"); d.setAttribute("aria-modal","true"); d.setAttribute("aria-label","Personen für das Protokoll wählen");
    d.style.cssText="position:fixed;inset:0;z-index:9000;background:rgba(15,23,42,.5);display:flex;align-items:flex-start;justify-content:center;padding:max(12px,env(safe-area-inset-top)) 12px 12px;overflow:auto";
    d.innerHTML='<div style="background:var(--surface,#fff);color:var(--ink,#1a1a1a);border-radius:16px;max-width:720px;width:100%;padding:16px;box-shadow:0 12px 40px rgba(0,0,0,.3)">'+
      '<h2 style="margin:0 0 6px;font-size:18px">Personen für das Protokoll</h2>'+
      '<div class="help">Hake an, wer als <b>Teilnehmer</b> ins Protokoll soll und wer in den <b>E-Mail-Verteiler</b>. Fehlt eine Mail-Adresse, trage sie hier einmal ein, sie bleibt bei der Person gespeichert. Deine Auswahl merkt sich BauLog für dieses Projekt.</div>'+
      '<input type="search" id="ppQ" placeholder="Suchen (Name, Firma, Rolle)" aria-label="Suchen" style="width:100%;margin:8px 0;font:inherit;border:1px solid var(--line,#ccc);border-radius:10px;padding:8px 10px;background:var(--surface,#fff);color:inherit">'+
      '<div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="small" data-pp="allt">Alle als Teilnehmer</button><button type="button" class="small" data-pp="allv">Alle mit Mail in den Verteiler</button><button type="button" class="small" data-pp="none">Alle abwählen</button></div>'+
      '<div id="ppList"></div>'+
      '<div style="display:flex;gap:8px;flex-wrap:wrap;position:sticky;bottom:0;background:var(--surface,#fff);padding-top:8px;margin-top:8px"><button type="button" class="primary" data-pp="ok">Übernehmen</button><button type="button" data-pp="cancel">Abbrechen</button></div>'+
      '<div class="help" id="ppMsg"></div></div>';
    document.body.appendChild(d); render();
    d.addEventListener("input",function(e){ if(e.target&&e.target.id==="ppQ"){ readSel(); render() } });
    d.addEventListener("change",function(e){
      var t=e.target; if(!t||t.getAttribute("data-pp")!=="e") return;
      var row=t.closest(".ppr"), r=pp.rows[+row.getAttribute("data-i")], v=t.value.trim();
      if(v&&!mailOk(v)){ $$("ppMsg").textContent="Das ist keine gültige E-Mail-Adresse."; t.value=r.e; return }
      $$("ppMsg").textContent=""; saveMail(r,v);
      var cb=row.querySelector('[data-pp="v"]'); cb.disabled=!v; if(!v) cb.checked=false; else cb.checked=true;
    });
    d.addEventListener("click",function(e){
      var b=e.target.closest&&e.target.closest("button[data-pp]"); if(!b) return; var a=b.getAttribute("data-pp");
      if(a==="cancel"){ close(); return }
      if(a==="allt"||a==="allv"||a==="none"){
        [].forEach.call($$("ppList").querySelectorAll(".ppr"),function(row){
          var t=row.querySelector('[data-pp="t"]'), v=row.querySelector('[data-pp="v"]');
          if(a==="allt") t.checked=true; else if(a==="allv"){ if(!v.disabled) v.checked=true } else { t.checked=false; v.checked=false }
        }); return;
      }
      if(a==="ok") apply();
    });
    var q=$$("ppQ"); if(q&&q.focus) try{ q.focus() }catch(e){}
  }

  function apply(){
    var s=readSel(), nT=0, nV=0;
    try{
      var haveT={}; (pf.t||[]).forEach(function(x){ haveT[lc(x.name)]=1 });
      var vt=$$("pfVT"), cur=(vt.value||"").split(/[,;\n]+/).map(function(x){return x.trim()}).filter(Boolean), haveV={}; cur.forEach(function(x){ haveV[lc(x)]=1 });
      pp.rows.forEach(function(r){
        if(s.t.indexOf(lc(r.n))>=0&&!haveT[lc(r.n)]){ pf.t.push({name:r.n,firma:r.f,funktion:r.r}); haveT[lc(r.n)]=1; nT++ }
        if(s.v.indexOf(lc(r.n))>=0&&r.e&&!haveV[lc(r.e)]){ cur.push(r.e); haveV[lc(r.e)]=1; nV++ }
      });
      vt.value=cur.join(", ");
      pfRender(); pfTouched();
      try{ $$("pfMoreT").open=pf.t.length>0; if(nV) $$("pfMoreV").open=true }catch(e){}
      store.set(memKey(),JSON.stringify(s));
    }catch(e){ $$("ppMsg").textContent="Konnte nicht übernommen werden: "+e.message; return }
    close();
    try{ toast(nT+" Teilnehmer und "+nV+" Verteiler-Adresse"+(nV===1?"":"n")+" hinzugefügt.") }catch(e){}
  }

  function decorate(){
    if(off()) return;
    var a=$$("pfMoreT"), b=$$("pfMoreV");
    if(a&&!$$("ppBtnT")){ var x=document.createElement("button"); x.type="button"; x.className="small"; x.id="ppBtnT"; x.setAttribute("data-ppopen","1"); x.textContent="Aus Beteiligten / Kollegen wählen"; x.style.marginLeft="6px"; var add=a.querySelector('[data-add="t"]'); if(add&&add.parentNode) add.parentNode.insertBefore(x,add.nextSibling); else a.appendChild(x) }
    if(b&&!$$("ppBtnV")){ var y=document.createElement("button"); y.type="button"; y.className="small"; y.id="ppBtnV"; y.setAttribute("data-ppopen","1"); y.textContent="Verteiler aus Beteiligten / Kollegen wählen"; y.style.margin="6px 0"; b.insertBefore(y,b.children[1]||null) }
  }
  document.addEventListener("click",function(e){
    var t=e.target.closest&&e.target.closest("[data-ppopen]"); if(t&&!e.target.closest("#ppDlg")){ e.preventDefault(); open() }
  });
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",decorate); else decorate();
  window.ppOpen=open; window.ppCollect=collect;
})();
