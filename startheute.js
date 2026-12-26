"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 8.7: Baum lässt sich einklappen. BauLog 8.6: Zurück zu „Heute“, kurze Formulare, offene Aufgaben in der Übersicht. BauLog 8.5: Räume im Baum, Projekttabelle. BauLog 8.4: Projekte eines Kunden stehen im Baum beim Kunden. BauLog 8.3: Projektsuche bleibt leer, Projekte mit offenen Aufgaben unter „Meine Projekte“. BauLog 8.2: eigene Projekte, Anlieferung und Geräte im Baum. BauLog 8.1: Projektbaum mit Projektübersicht. BauLog 8.0: Startseite „Heute“ mit drei Listen über alle Projekte (Termine, Fällig, Wartet auf) und aufgeräumtes Menü.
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
    +'#s3X .s3-main b{display:block;font-weight:600}#s3X .s3-main span{display:block;font-size:14px;opacity:.75}'
    +'#s3X .s3-late span{color:var(--bad,#B3261E);opacity:1}'
    +'#s3X .s3-ok{width:44px;height:44px;flex:none}'
    +'#s3X .s3-empty{opacity:.7;padding:8px 0}'
    +'#s3X .s3-bar{display:flex;flex-wrap:wrap;gap:8px}#s3X .s3-bar button{min-height:44px;width:auto}'
    +'#s3X #dkStartBtn{order:5;min-height:44px;width:auto;font-size:inherit}body[data-v6] #rail #navMore{display:flex!important}'
    +'body[data-v6] #rail #vlBtn,body[data-v6] #rail #lvBtn,body[data-v6] #rail #wnBtn,body[data-v6] #rail #statBtn,body[data-v6] #rail #chatBtn,body[data-v6] #rail #ovBtn,body[data-v6] #rail #calBtn{display:none!important}';
  css.textContent+='#s3X .s3-wrap{display:grid;grid-template-columns:minmax(0,1fr);gap:14px;align-items:start}'
    +'@media (min-width:900px){#s3X .s3-wrap{grid-template-columns:260px minmax(0,1fr)}#s3X .s3-toggle{display:none}#s3X.s3-notree .s3-wrap{grid-template-columns:minmax(0,1fr)}#s3X.s3-notree .s3-tree{display:none}#s3X.s3-notree .s3-toggle{display:flex}}@media (max-width:899px){#s3X .s3-hide{display:none!important}}'
    +'@media (max-width:899px){#s3X .s3-tree:not(.s3-show){display:none}}'
    +'#s3X .s3-pane{display:flex;flex-direction:column;gap:14px;min-width:0}'
    +'#s3X .s3-tree{padding:10px;max-height:calc(100vh - 110px);overflow:auto}'
    +'#s3X .s3-tree button{display:block;width:100%;min-height:38px;text-align:left;background:none;border:0;border-radius:6px;padding:6px 8px;font:inherit;color:inherit;cursor:pointer}'
    +'#s3X .s3-tree button:hover,#s3X .s3-tree button[aria-current=true]{background:rgba(30,90,168,.12)}'
    +'#s3X .s3-kids{padding-left:18px}#s3X .s3-tree input{width:100%;box-sizing:border-box;min-height:38px;margin:6px 0;padding:0 8px;font:inherit}'
    +'#s3X dl{display:grid;grid-template-columns:minmax(110px,170px) minmax(0,1fr);gap:6px 12px;margin:0}#s3X dt{opacity:.7}#s3X dd{margin:0;overflow-wrap:anywhere}';
  css.textContent+='@media (min-width:900px){body[data-v6] #v6pills{margin-right:52px}}';
  css.textContent+='#s3X .s3-tree button.primary{background:#1e2a3a;color:#fff;margin-bottom:6px}#s3X .s3-pane .b4-form+.s3-bar{margin-top:12px}';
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
    projects().forEach(function(p){
      live(p,"ae").forEach(function(a){ if(a.st==="an Planung gesendet") wartet.push({kind:"sec",pr:p,id:"plan",t:a.n,wer:"Planung",m:+a.m||0}) });
      live(p,"gr").forEach(function(g){ if(g.st==="bestellt") wartet.push({kind:"sec",pr:p,id:"geraete",t:g.n,wer:"Auftragsbestätigung",m:+g.m||0}) });
    });
    if(window.sendWaiting) sendWaiting(projects()).forEach(function(x){ wartet.push({kind:"send",pr:x.pr,id:x.id,t:"Rückmeldung zu "+x.n+(x.n===1?" Punkt":" Punkten"),wer:x.wer,m:x.m}) });
    return {termine:termine,faellig:faellig,wartet:wartet};
  }
  function box(title,rows,empty){
    var key=title, max=12, more=rows.length>max&&!open[key];
    return '<section><h2>'+title+(rows.length?' ('+rows.length+')':'')+'</h2>'+(rows.length?(more?rows.slice(0,max):rows).join(""):'<div class="s3-empty">'+empty+'</div>')
      +(more?'<button type="button" class="small" data-s3="more" data-id="'+key+'">Alle '+rows.length+' anzeigen</button>':"")+'</section>';
  }
  var open={};
  function welcome(){
    var l=[]; try{ l=window.a9?a9.rows():[] }catch(e){}
    var empty=!l.some(function(r){ return r.data });
    document.body.classList.toggle("a9-first",empty);
    if(!empty) return bfProf().name?"":'<section><b>Profil fehlt.</b> Ohne deinen Namen bleibt die Unterschrift in Protokollen leer. <button type="button" class="small" data-s3="profile">Mein Profil eintragen</button></section>';
    var cfg=false; try{ cfg=!!getCfg() }catch(e){}
    var prof=(store.get("bf_profile",{})||{}).name;
    /* 10.1: erledigte Schritte abhaken; Kasten verschwindet, wenn alles Nötige da ist oder man ihn ausblendet */
    var hasPr=(S.projects||[]).concat(projects()).some(function(p){ return p&&p!=="Mein Projekt" });
    if(store.get("bf_a10steps",false)||(hasPr&&prof)) return "";
    function step(done,text,btn){ return '<li>'+(done?'<b style="color:#2E7D32">✓</b> ':"")+text+(done?"":btn)+'</li>' }
    return '<section><h2>Erste Schritte</h2><ol style="margin:0;padding-left:20px;line-height:2.6">'
      +step(hasPr,"Projekt anlegen ",'<button type="button" class="small primary" data-s3="newp">Neues Projekt</button>')
      +'<li>Kunde und Ansprechpartner eintragen: Projekt antippen, dann „Übersicht“</li>'
      +step(!!prof,"Eigene Daten für Protokolle ",'<button type="button" class="small" data-s3="profile">Mein Profil</button>')
      +'<li>'+(cfg?'<b style="color:#2E7D32">✓</b> ':"")+'Für das Team (freiwillig): „Mehr → Einstellungen → Einrichtung“</li></ol><button type="button" class="small" data-a10="steps">Hinweis ausblenden</button></section>';
  }
  function html(){
    var x=data(), today=isoToday(), now=Date.now();
    var a=spans(x.termine.map(function(e){ return {d:e.d,t:e.t,s:e.s,pr:e.pr} })).map(function(e){ return row("term",e.pr,"",e.t,(e.d===today?"heute":de(e.d))+(e.e?" bis "+de(e.e):"")+(e.s?" "+e.s:"")+(e.pr?" · "+e.pr:""),false,false) });
    var b=x.faellig.map(function(t){ var late=t.bis<today; return row("task",t.pr,t.id,t.t,(late?"überfällig seit "+de(t.bis):t.bis===today?"heute":"bis "+de(t.bis))+" · "+t.pr+(t.wer?" · "+t.wer:""),late,true) });
    var c=x.wartet.map(function(w){ var days=w.m?Math.floor((now-w.m)/864e5):0, late=w.kind==="plan"&&w.fr&&w.fr<today;
      return row(w.kind,w.pr,w.id,w.t,w.pr+(w.wer?" · "+w.wer:"")+(days>0?" · seit "+days+(days===1?" Tag":" Tagen"):"")+(late?" · Frist "+de(w.fr)+" überschritten":""),late,false) });
    var home='<div class="s3-bar"><button type="button" class="primary" data-b4="neu" data-type="task">+ Aufgabe</button><button type="button" data-b4="neu" data-type="term">+ Termin</button><button type="button" data-v6a="note">+ Notiz</button><button type="button" data-v6a="cam">+ Foto</button><button type="button" data-v6a="meeting">Besprechung starten</button></div>'
      +welcome()
      +((window.s3api.views||{}).table?window.s3api.views.table():"")
      +'<div class="s3-grid">'+box("Termine",a,"Keine Termine in den nächsten 7 Tagen.")+box("Fällig",b,"Nichts fällig in den nächsten 7 Tagen.")+box("Wartet auf",c,"Niemand schuldet dir eine Antwort.")+'</div>';
    if(all) home='<div class="s3-bar"><button type="button" class="small" data-s3="home">← Heute</button></div><h2 style="margin:0;font-size:20px">Werkzeuge</h2><div class="s3-empty">Spracheingabe, Befehle, Listen, Arbeitszeit und Tagesabschluss.</div>';
    return '<div class="s3-bar s3-toggle"><button type="button" data-s3="tree" aria-expanded="'+showTree+'">Projekte</button><button type="button" class="primary" data-b4="neu">+ Neu</button></div><div class="s3-wrap">'+tree()+'<div class="s3-pane">'+(sel?pane():home)+'</div></div>';
  }
  var sel=null, exp={}, grp={}, filter="", showTree=false;
  function pinned(){ var l=store.get("bf_s3pin",[]); return Array.isArray(l)?l:[] }
  var SEC=[["ueb","Übersicht"],["plan","Planung"],["einr","Einrichtung"],["liefer","Anlieferung"],["raum","Räume"],["geraete","Geräte"],["check","Checklisten"],["doks","Dokumente"],["termine","Termine"],["aufgaben","Aufgaben"],["fotos","Fotos"],["protokoll","Protokoll"]];
  /* "Kunde/Projekt …" gehört zum Kunden, sofern der Kunde selbst in der Liste steht */
  function parentOf(n,list){ var i=n.indexOf("/"); if(i<1) return ""; var k=n.slice(0,i); return list.indexOf(k)>=0?k:"" }
  function expand(pr){ exp={}; exp["_"+pr]=true; var k=parentOf(pr,allProjects()); if(k) exp["_"+k]=true }
  function allProjects(){
    var seen={}, out=[];
    function add(n){ n=typeof n==="string"?n:(n&&(n.n||n.name))||""; if(!n||seen["_"+n]) return; seen["_"+n]=1;
      try{ if(tkData(n).del) return }catch(e){} out.push(n) }
    (S.projects||[]).forEach(add); (S.plist||[]).forEach(add); projects().forEach(add);
    return out.sort(function(a,b){ return a.localeCompare(b,"de") });
  }
  function live(pr,k){ try{ return pjLive(pjGet(pr),k) }catch(e){ return [] } }
  function node(act,pr,sec,label,cur,extra){
    return '<button type="button" data-s3="'+act+'" data-pr="'+esc(pr)+'" data-id="'+sec+'"'+(cur?' aria-current="true"':"")+(extra||"")+'>'+label+'</button>';
  }
  function tree(){
    var list=allProjects(), starred=pinned();
    function busy(n){ try{ return tkList(n).some(function(t){ return t.status!=="erledigt" }) }catch(e){ return false } }
    var pins=list.filter(function(n){ return !parentOf(n,list)&&(starred.indexOf(n)>=0||busy(n)||list.some(function(k){ return parentOf(k,list)===n&&busy(k) })) });
    var kids={}; list.forEach(function(n){ var k=parentOf(n,list); if(k) (kids["_"+k]=kids["_"+k]||[]).push(n) });
    /* Kundenprojekte ("Kunde/Projekt …") sind echte Projekte, keine sonstigen Ordner */
    function folder(n){ return !parentOf(n,list)&&!/\/Projekt /.test(n)&&(/^\d/.test(n)||/^apps$/i.test(n)||n.indexOf("/")>=0) }
    var rest=list.filter(function(n){ return pins.indexOf(n)<0&&!folder(n)&&!parentOf(n,list) }), other=list.filter(function(n){ return pins.indexOf(n)<0&&folder(n) });
    function item(pr,label){
        var o=!!exp["_"+pr], sub=kids["_"+pr]||[];
        var text=esc(label||pr)+(sub.length?" ("+sub.length+(sub.length===1?" Projekt)":" Projekte)"):"")+(label&&parentOf(pr,list)&&pins.indexOf(pr)>=0?" ★":"");
        return '<div class="s3-p" data-name="'+esc([pr].concat(sub).join(" ").toLowerCase())+'">'+node("toggle",pr,"",(o?"▾ ":"▸ ")+text,sel&&sel.pr===pr,' aria-expanded="'+o+'"')
          +(o?'<div class="s3-kids">'+sub.map(function(n){ return item(n,n.slice(pr.length+1)) }).join("")+SEC.map(function(c){
              var on=sel&&sel.pr===pr&&sel.sec===c[0], h=node("sec",pr,c[0],c[1],on&&!sel.rid);
              if(c[0]==="raum"&&on) h+='<div class="s3-kids">'+live(pr,"rm").map(function(r){ return node("room",pr,esc(r.id),esc(r.n||"Raum"),sel.rid===r.id) }).join("")+'</div>';
              return h }).join("")+'</div>':"")+'</div>';
    }
    function nice(n){ return n.replace(/\/Projekt /," · ") }
    function group(key,title,items,openDefault){
      if(!items.length) return "";
      var o=grp[key]===undefined?openDefault:grp[key];
      return '<div class="s3-g" data-open="'+o+'"><button type="button" data-s3="group" data-id="'+key+'" data-o="'+o+'" aria-expanded="'+o+'" style="opacity:.7">'+(o?"▾ ":"▸ ")+title+" ("+items.length+')</button><div class="s3-items"'+(o?"":" hidden")+'>'+items.map(function(n){ return item(n,nice(n)===n?"":nice(n)) }).join("")+'</div></div>';
    }
    return '<nav class="s3-tree'+(showTree?" s3-show":"")+'" aria-label="Projektbaum" style="border:1px solid rgba(128,128,128,.25);border-radius:10px;background:var(--surface,#fff)">'
      +'<button type="button" class="primary" data-b4="neu" style="text-align:center">+ Neu</button>'
      +'<button type="button" class="s3-hide" data-s3="hidetree" style="opacity:.7">« Baum ausblenden</button>'+node("home","","",'<b>Heute</b>',!sel)
      +'<input type="search" data-s3f name="projektfilter" autocomplete="off" data-lpignore="true" data-1p-ignore readonly placeholder="Projekt suchen …" aria-label="Projekt suchen" value="'+esc(filter)+'">'
      +group("mine","Meine Projekte",pins,true)+group("all",pins.length?"Weitere Projekte":"Projekte",rest,!pins.length)+group("other","Sonstige Ordner",other,false)+'</nav>';
  }
  /* Mehrtägige Vorgänge einmal mit Zeitraum zeigen statt einmal je Tag (Lücken durch Wochenende/Feiertag zählen mit) */
  function spans(l){ var last={}, out=[];
    l.forEach(function(e){ var k="_"+(e.pr||"")+"|"+e.t+"|"+e.s, x=last[k];
      if(x&&(Date.parse(e.d)-Date.parse(x.e||x.d))<=4*864e5){ if(e.d!==x.d) x.e=e.d; return }
      out.push(last[k]={d:e.d,t:e.t,s:e.s,pr:e.pr}) });
    return out }
  function dl(pairs){ var f=pairs.filter(function(p){ return p[1] }); if(!f.length) return '<div class="s3-empty">Noch nichts erfasst.</div>';
    return '<dl>'+f.map(function(p){ return '<dt>'+p[0]+'</dt><dd>'+esc(p[1])+'</dd>' }).join("")+'</dl>' }
  function card(t,body){ return '<section><h2>'+t+'</h2>'+body+'</section>' }
  function edit(pr,tab,label){ return '<button type="button" class="small" data-s3="pj" data-pr="'+esc(pr)+'" data-id="'+tab+'">'+label+'</button>' }
  function docRows(pr,list,empty){
    if(!list.length) return '<div class="s3-empty">'+empty+'</div>';
    return list.map(function(d){ return row("docs",pr,d.id,d.n||"Dokument ohne Namen",[d.k,d.pn,d.sd?"Stand "+d.sd:""].filter(Boolean).join(" · "),false,false) }).join("");
  }
  function full(i){ var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(i||""); return m?m[3]+"."+m[2]+"."+m[1]:"" }
  function stand(pr,p,te){
    var kd=p.kd||{}, g=live(pr,"gr"), dc=live(pr,"dc"), GS=["geplant","bestellt","bestätigt","geliefert","montiert","in Betrieb"];
    function atLeast(i){ return g.filter(function(x){ return GS.indexOf(x.st)>=i }).length }
    var ph=window.a9?a9.phases:[], auto=window.a9?a9.phase(pr):"";
    var h='<label style="display:flex;gap:8px;align-items:center;margin-bottom:8px">Phase <select data-b4f="kd.phase" data-pr="'+esc(pr)+'" style="min-height:40px;flex:1"><option value="">automatisch: '+esc(kd.phase?"":auto)+'</option>'
      +ph.map(function(x){ return '<option'+(kd.phase===x?" selected":"")+'>'+x+'</option>' }).join("")+'</select></label>';
    var docs=["Plan","Angebot","Auftragsbestätigung","Lieferschein"].map(function(k){ var n=dc.filter(function(d){ return d.k===k }).length; return [k,n?"✓ "+n:"fehlt"] });
    h+=dl([["Geräte",g.length?atLeast(1)+" bestellt · "+atLeast(3)+" geliefert · "+atLeast(4)+" montiert (von "+g.length+")":"keine erfasst"]].concat(docs));
    return h+node("sec",pr,"geraete","Geräte",false,' class="small"')+' '+node("sec",pr,"einr","Dokumente",false,' class="small"');
  }
  function nextStep(pr,lf){
    function inp(k,label,type){ return '<label style="display:block;margin-bottom:6px">'+label+'<input type="'+type+'" data-b4f="lf.'+k+'" data-pr="'+esc(pr)+'" value="'+esc(lf[k]||"")+'" maxlength="120" autocomplete="off" style="display:block;width:100%;box-sizing:border-box;min-height:40px;font:inherit;padding:0 8px"></label>' }
    return inp("ns","Was ist als Nächstes zu tun?","text")+inp("nsw","Wer","text")+inp("nsd","Bis","date")
      +(lf.ns?'<button type="button" class="small" data-a9done="'+esc(pr)+'">✓ Erledigt</button>':'<div class="s3-empty">Leer: die Tabelle zeigt die erste offene Aufgabe.</div>');
  }
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("[data-a9done]"); if(!b) return;
    var pr=b.getAttribute("data-a9done"), p=pjGet(pr), o=p.lf||{}; o.ns=o.nsw=o.nsd=""; o.m=Date.now(); p.lf=o; pjPut(pr,p); b.blur(); toast("Nächster Schritt erledigt."); paint();
  });
  function tel(n){ var t=String(n||"").replace(/[^0-9+]/g,""); return t.length>5?'<a href="tel:'+t+'" style="display:inline-block;min-height:32px;line-height:32px">'+esc(n)+'</a>':esc(n||"") }
  function contacts(pr,p){
    var kd=p.kd||{}, lf=p.lf||{};
    function inp(k,label,type){ return '<label style="display:block;margin-bottom:6px">'+label+'<input type="'+type+'" data-b4f="kd.'+k+'" data-pr="'+esc(pr)+'" value="'+esc(kd[k]||"")+'" maxlength="120" autocomplete="off" style="display:block;width:100%;box-sizing:border-box;min-height:40px;font:inherit;padding:0 8px"></label>' }
    var h=inp("ap","Ansprechpartner beim Kunden","text")+inp("tel","Telefon","tel")+(kd.tel?'<div>Anrufen: '+tel(kd.tel)+'</div>':"")+(lf.c?'<div>Bei Anlieferung: '+esc(lf.c)+'</div>':"");
    h+=live(pr,"ppl").slice(0,6).map(function(x){ return '<div style="border-top:1px solid rgba(128,128,128,.18);padding:4px 0"><b>'+esc(x.n||"")+'</b> '+esc([x.r,x.f].filter(Boolean).join(" · "))+'<br>'+tel(x.mo||x.t)+'</div>' }).join("");
    return h+edit(pr,"ppl","Beteiligte bearbeiten");
  }
  function find(pr,rid){ return live(pr,"rm").some(function(r){ return r.id===rid }) }
  function pane(){
    var pr=sel.pr, p={}; try{ p=pjGet(pr) }catch(e){}
    var kd=p.kd||{}, lf=p.lf||{}, h='<h2 style="margin:0;font-size:20px">'+esc(pr)+" · "+SEC.filter(function(c){ return c[0]===sel.sec })[0][1]+'</h2>';
    var isPin=pinned().indexOf(pr)>=0, V=window.s3api.views||{};
    if(sel.sec==="geraete"&&window.v6on&&v6on()&&V.geraete) return V.geraete(pr);   /* eigener Kopf mit Zurück-Pfeil */
    h+='<div class="s3-bar"><button type="button" class="small" data-s3="home">← Heute</button><button type="button" class="small" data-s3="pin" data-pr="'+esc(pr)+'" aria-pressed="'+isPin+'">'+(isPin?"★ In „Meine Projekte“":"☆ Zu „Meine Projekte“")+'</button></div>';
    if(sel.sec==="ueb"){
      var x=data(), mine=function(a){ return a.filter(function(y){ return y.pr===pr }) };
      var wa=mine(x.wartet), te=[], op=[];
      try{ var ev=window.hdEvents?hdEvents(isoToday(),iso(365)):{}; Object.keys(ev).sort().forEach(function(d){ ev[d].forEach(function(e){ if(e.pr===pr) te.push({d:d,t:e.t,s:e.s||""}) }) }) }catch(e){}
      try{ op=tkList(pr).filter(function(t){ return t.status!=="erledigt" }).sort(function(a,b){ return String(a.bis||"9999").localeCompare(String(b.bis||"9999")) }) }catch(e){}
      h+='<div class="s3-grid">'
        +card("Nächster Schritt",nextStep(pr,lf))
        +card("Stand",stand(pr,p,te))
        +card("Kontakt",contacts(pr,p))
        +card("Kunde",dl([["Kunde",kd.k],["Straße",kd.s],["Ort",kd.o]])+edit(pr,"ob","Kunde bearbeiten"))
        +card("Anlieferung",dl([["Liefertermin",full(lf.d)],["Ansprechpartner",lf.c],["Zufahrt / Parken",lf.p],["Aufzug",lf.a],["Lager",lf.l],["Sonstiges",lf.nt]])+node("sec",pr,"liefer","Anlieferblatt öffnen",false,' class="small"'))
        +card("Nächste Termine",te.length?spans(te).slice(0,5).map(function(e){ return row("term",pr,"",e.t,de(e.d)+(e.e?" bis "+de(e.e):"")+(e.s?" "+e.s:""),false,false) }).join(""):'<div class="s3-empty">Keine Termine.</div>')
        +card("Offene Aufgaben",op.length?op.map(function(t){ var d=/^\d{4}-\d{2}-\d{2}$/.test(t.bis||"")?"bis "+de(t.bis):(t.bis||""); return row("task",pr,t.id,t.was,[d,t.wer,t.status!=="offen"?t.status:""].filter(Boolean).join(" · "),tkIsoLate(t.bis),true) }).join(""):'<div class="s3-empty">Keine offenen Aufgaben.</div>')
        +card("Wartet auf",wa.length?wa.map(function(w){ return row(w.kind,pr,w.id,w.t,w.wer,false,false) }).join(""):'<div class="s3-empty">Nichts offen.</div>')
        +'</div>';
    } else if(sel.sec==="plan"){
      h+=card("Pläne",docRows(pr,live(pr,"dc").filter(function(d){ return d.k==="Plan" }),"Noch keine Pläne abgelegt.")+edit(pr,"dc","Plan eintragen"))
        +card("Freigaben",live(pr,"rl").length?live(pr,"rl").map(function(r){ return row("plan",pr,r.id,r.n||"Plan",(r.st||"zur Freigabe")+(r.fr?" · Frist "+de(r.fr):""),false,false) }).join(""):'<div class="s3-empty">Keine Planfreigaben.</div>');
      if(V.changes) h+=V.changes(pr);
    } else if((sel.sec==="liefer"||sel.sec==="geraete")&&V[sel.sec]){
      h+=V[sel.sec](pr);
    } else if(sel.sec==="check"){
      var eb=live(pr,"eb"), n=eb.filter(function(x){ return x.ok }).length;
      h+='<div class="s3-grid">'+card("Montage",'<div class="s3-empty">17 Punkte in 3 Schritten. Verschlüsselt unter „IT & Technik“.</div>'+edit(pr,"it","Checkliste öffnen"))
        +card("Erstbegehung",'<div class="s3-empty">'+(eb.length?n+" von "+eb.length+" geprüft":"Noch keine Punkte.")+'</div>'+edit(pr,"eb","Checkliste öffnen"))+'</div>';
    } else if(sel.sec==="einr"){
      var dc=live(pr,"dc");
      h+='<div class="s3-grid">'+["Angebot","Auftragsbestätigung","Lieferschein"].map(function(k){ return card(k,docRows(pr,dc.filter(function(d){ return d.k===k }),"Noch nichts abgelegt.")) }).join("")+'</div>'
        +'<div class="s3-bar">'+edit(pr,"dc","Dokument eintragen")+node("docs",pr,"","PDF ablegen",false,' class="small"')+'</div>';
    } else if(sel.sec==="raum"&&sel.rid&&V.room&&find(pr,sel.rid)){
      h=V.room(pr,sel.rid);
    } else if(sel.sec==="raum"){
      var rm=live(pr,"rm");
      h+='<div class="s3-grid">'+rm.map(function(r){ return card(esc(r.n||"Raum"),node("room",pr,esc(r.id),"Geräte, Aufgaben, Fotos öffnen",false,' class="small"')+dl([["Etage",r.fl],["Montagestart",de(r.ms)],["Geräte",r.dev],["Besonderheiten",r.bes]]).replace(/<dd>/g,'<dd style="white-space:pre-line">')) }).join("")+'</div>'
        +(rm.length?"":'<div class="s3-empty">Noch keine Räume.</div>')+'<div class="s3-bar">'+edit(pr,"rm","Räume bearbeiten")+'</div>';
    }
    return h;
  }
  document.addEventListener("focusin",function(e){ if(e.target&&e.target.hasAttribute&&e.target.hasAttribute("data-s3f")) e.target.removeAttribute("readonly") });
  function cleanFilter(x){ var i=x.querySelector("[data-s3f]"); if(i&&document.activeElement!==i&&i.value!==filter){ i.value=filter; applyFilter(x) } }
  function applyFilter(x){ var q=filter.trim().toLowerCase(); [].forEach.call(x.querySelectorAll(".s3-p"),function(p){ p.hidden=!!q&&p.getAttribute("data-name").indexOf(q)<0 }) }

  function openSec(pr,s){
    all=false; expand(pr); sel={pr:pr,sec:s};
    if(S.project!==pr) pickProject(pr);   /* Kopfzeile und Leiste zeigen dasselbe Projekt wie die Übersicht */
    paint(); window.scrollTo(0,0);
  }
  window.s3api={ tools:function(){ var n=document.getElementById("navStart"); if(n) n.click(); setTimeout(function(){ sel=null; all=true; paint(); window.scrollTo(0,0) },120) }, projects:allProjects, sel:function(){ return sel }, paint:function(){ paint() }, de:de,
    open:function(pr,s){ var n=document.getElementById("navStart"); if(n) n.click(); setTimeout(function(){ openSec(pr,s) },120) } };
  function paint(){
    var el=document.getElementById("startView"); if(!el||!window.v6on||!v6on()||v6.view!=="start") return;
    var h; try{ h=html() }catch(e){ console.error("s3", e); return }
    var x=document.getElementById("s3X");
    if(!x){ x=document.createElement("div"); x.id="s3X" }
    /* „Jetzt dran“ und „Meine Woche“ bleiben darüber: gleich hinter sie setzen, egal was sonst noch oben eingefügt wurde */
    var kopf=document.getElementById("wk8")||document.getElementById("jt");
    if(kopf&&kopf.parentNode===el){ if(kopf.nextSibling!==x) el.insertBefore(x,kopf.nextSibling) }
    else if(el.firstChild!==x) el.insertBefore(x,el.firstChild);
    if(x._h!==h&&!x.contains(document.activeElement&&document.activeElement.matches("input,select,textarea")?document.activeElement:null)){
      var t=x.querySelector(".s3-tree"), top=t?t.scrollTop:0; x._h=h; x.innerHTML=h; var t2=x.querySelector(".s3-tree"); if(t2) t2.scrollTop=top; applyFilter(x) }
    cleanFilter(x);
    x.classList.toggle("s3-notree",!!store.get("bf_notree",false));
    x.classList.toggle("s3-dz",!!x.querySelector(".dz-dev"));
    el.classList.toggle("s3-all",all&&!sel);
  }
  function go(pr){ if(pr&&pr!==S.project&&typeof pickProject==="function") pickProject(pr) }
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("#s3X [data-s3]"); if(!b) return;
    var a=b.getAttribute("data-s3"), pr=b.getAttribute("data-pr"), id=b.getAttribute("data-id");
    if(a==="newp"){ window.newProject(); return }
    if(a==="profile"){ window.profileOpen(); return }
    if(a==="tree"){ if(window.matchMedia("(min-width:900px)").matches) store.set("bf_notree",false); else showTree=!showTree; paint(); return }
    if(a==="hidetree"){ store.set("bf_notree",true); paint(); return }
    if(a==="home"){ sel=null; all=false; showTree=false; paint(); return }
    if(a==="group"){ grp[id]=b.getAttribute("data-o")!=="true"; paint(); return }
    if(a==="pin"){ var l=pinned(), i=l.indexOf(pr); if(i<0) l.push(pr); else l.splice(i,1); store.set("bf_s3pin",l); paint(); return }
    if(a==="toggle"){ if(!exp["_"+pr]) openSec(pr,"ueb"); else { var k=parentOf(pr,allProjects()); exp={}; if(k) exp["_"+k]=true; paint() } return }
    if(a==="sec"&&["ueb","plan","einr","liefer","raum","geraete","check"].indexOf(id)>=0){ showTree=false; openSec(pr,id); return }
    if(a==="room"){ showTree=false; openSec(pr,"raum"); sel.rid=id; paint(); return }
    if(a==="prow"){ showTree=false; openSec(pr,"ueb"); return }
    if(a==="more"){ open[id]=true; paint(); return }
    if(a==="done"){ tkUpdate(pr,id,{status:"erledigt"}); try{ tkBar() }catch(x){} paint(); toast("Aufgabe erledigt."); return }
    go(pr);
    if(a==="task"){ try{ v6.tk.sel=id; v6.tk.m="list" }catch(x){} document.getElementById("tasksBtn").click(); return }
    if(a==="send"){ pickProject(pr); window.sendOpen(); return }
    if(a==="term"){ document.getElementById("schedBtn").click(); return }
    if(a==="plan"){ pjOpen("rl"); return }
    if(a==="pj"){ pjOpen(id); return }
    if(a==="docs"){ document.getElementById("dokBtn").click(); return }
    if(a==="sec"){
      if(id==="doks") document.getElementById("dokBtn").click();
      else if(id==="termine") document.getElementById("schedBtn").click();
      else if(id==="aufgaben") document.getElementById("tasksBtn").click();
      else if(id==="protokoll") document.getElementById("protBtn").click();
      else if(id==="fotos") v6Go("fotos");
    }
  });
  document.addEventListener("input",function(e){ if(e.target&&e.target.hasAttribute&&e.target.hasAttribute("data-s3f")){
    if(document.activeElement!==e.target||/^https?:/i.test(e.target.value)){ e.target.value=filter; return }   /* vom Browser eingetragen, nicht getippt */
    filter=e.target.value; applyFilter(document.getElementById("s3X")) } });
  window.addEventListener("click",function(e){ if(e.target&&e.target.closest&&e.target.closest("#navStart")){ all=false; sel=null; showTree=false; setTimeout(paint,60) } },true);
  var o6=window.v6Start; window.v6Start=v6Start=function(){ var r=o6.apply(this,arguments); try{ paint() }catch(e){} return r };
  setInterval(function(){ if(!document.hidden) try{ paint() }catch(e){} },1500);
  setTimeout(function(){ try{ paint() }catch(e){} },300);
  window.s3Paint=paint;
})();
