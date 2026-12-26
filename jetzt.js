"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 10.14: „Jetzt dran“ ganz oben auf „Heute“: der Raum, der gerade montiert wird, Geräte zum Abhaken, „Raum fertig“ und Zeit starten. */
(function(){
  var start=document.getElementById("startView");
  if(!start||!window.s3api||typeof pjLive!=="function") return;
  var box=document.createElement("section"); box.id="jt"; box.hidden=true; start.insertBefore(box,start.firstChild);
  var bar=document.createElement("div"); bar.id="jtUndo"; bar.hidden=true; bar.setAttribute("role","status"); document.body.appendChild(bar);
  var pick="", last="", undoFn=null, undoT=0;
  var css=document.createElement("style");
  css.textContent='body[data-v6] #startView>#jt#jt:not([hidden]){display:block!important}#jt{margin:0 0 12px;max-width:760px}'
    +'#jt .jtc{background:var(--surface,#fff);border:3px solid #0b4fd6;border-radius:16px;padding:14px}'
    +'#jt .jtk{font-size:14px;font-weight:800;letter-spacing:.5px;text-transform:uppercase;opacity:.65}#jt h2{margin:4px 0 2px;font-size:23px}#jt p{margin:0;font-size:15px}#jt p a{white-space:nowrap}'
    +'#jt button{min-height:56px;font-size:17px;border-radius:14px;width:100%}'
    +'#jt .jtg{display:flex;gap:12px;align-items:center;text-align:left;border:0!important;border-top:1.5px solid var(--line)!important;border-radius:0!important;box-shadow:none!important;background:transparent!important;min-height:64px;padding:6px 0;color:inherit}'
    +'#jt .jtx{flex:none;width:44px;height:44px;border-radius:12px;border:3px solid #64748b;display:flex;align-items:center;justify-content:center;font-size:26px;font-weight:800}'
    +'#jt .jtg.da .jtx{border-color:#b45309;color:#b45309}#jt .jtg.on .jtx{background:#15803d;border-color:#15803d;color:#fff}#jt .jtg small{display:block;font-size:14px;opacity:.7;font-weight:500}'
    +'#jt .jtbig{background:#0b4fd6!important;color:#fff!important;border:0!important;min-height:72px;font-size:21px;font-weight:800;margin-top:10px}'
    +'#jt .jtzt{margin-top:8px;font-weight:800;border:2px solid #15803d!important;color:#14532d!important;background:#fff!important}#jt .jtzt.run{background:#15803d!important;color:#fff!important}'
    +'#jt .jtq{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}#jt .jtq button{font-weight:700;padding:6px}'
    +'#jt>.jtq{margin-bottom:8px}#jt .jtfa{margin-top:8px;font-weight:800;background:#0f172a!important;color:#fff!important;border:0!important}'
    +'#jt .jtl{display:flex;justify-content:space-between;gap:10px;align-items:center;text-align:left;margin-top:8px;font-size:16px}#jt .jtl span:last-child{opacity:.75;font-size:14px;text-align:right}'
    +'#jtUndo{position:fixed;left:10px;right:10px;bottom:calc(76px + env(safe-area-inset-bottom));max-width:520px;margin:0 auto;z-index:90;background:#0f172a;color:#fff;border-radius:14px;padding:8px 8px 8px 16px;display:flex;gap:10px;align-items:center;justify-content:space-between;font-weight:600}#jtUndo[hidden]{display:none}'
    +'#jtUndo button{min-height:48px;background:#fff;color:#0f172a;border:0;border-radius:10px;padding:0 16px;font-weight:800}'
    +'#noteEd.jt-diktat>.edtools,#noteEd.jt-diktat>#ntStage,#noteEd.jt-diktat .edbot>.row,#noteEd:not(.jt-diktat) #jtVoll{display:none!important}'
    +'#noteEd.jt-diktat>.edbot{flex:1;overflow-y:auto;max-height:none;justify-content:flex-start}#noteEd.jt-diktat #ntText{min-height:34vh;font-size:18px}#noteEd.jt-diktat #ntCop .row{display:flex}#noteEd.jt-diktat #ntCop .row>button:not(#ntDict){display:none}'
    +'#noteEd.jt-diktat #ntDict{width:100%;min-height:64px;font-size:19px;font-weight:700}#noteEd.jt-diktat #jtVoll{display:block;width:100%;min-height:48px;margin-top:12px}'
    +'body:has(#stDot) #noteEd .edtop{padding-right:56px}#noteEd.jt-diktat #ntRecHelp{display:none}'
    +'select[data-b4st]{min-width:132px!important;flex:none}';
  document.head.appendChild(css);
  var DONE=["montiert","in Betrieb"];
  function fertig(g){ return DONE.indexOf(g.st)>=0 }
  function plus(n){ var d=new Date(isoToday()+"T12:00:00"); d.setDate(d.getDate()+n); return d.toLocaleDateString("sv") }
  function wann(iso){ return iso===isoToday()?"heute":iso===plus(1)?"morgen":iso.split("-").reverse().slice(0,2).join(".")+"." }
  function kurz(pr){ return String(pr).replace("/Projekt "," · ") }
  /* Räume aller Projekte: fällig (Montagebeginn erreicht, noch nicht fertig) und demnächst */
  function data(){
    var due=[], soon=[], t=isoToday();
    s3api.projects().forEach(function(pr){
      if(window.lfApi) try{ lfApi.sync(pr) }catch(e){}
      var p=pjGet(pr), gr=pjLive(p,"gr");
      pjLive(p,"rm").forEach(function(r){
        if(!/^\d{4}-\d{2}-\d{2}$/.test(r.ms||"")||r.fertig) return;
        var l=gr.filter(function(g){ return g.rm===r.n }), x={pr:pr,r:r,g:l,key:pr+"|"+r.id};
        if(r.ms>t){ if(r.ms<=plus(14)) soon.push(x); return }
        if(r.ms<plus(-7)&&(!l.length||l.every(fertig))) return;   /* Altbestand nicht ewig anzeigen */
        due.push(x);
      });
    });
    function by(a,b){ return a.r.ms.localeCompare(b.r.ms)||(a.pr===S.project?-1:b.pr===S.project?1:0) }
    due.sort(function(a,b){ return (a.pr===S.project?0:1)-(b.pr===S.project?0:1)||by(a,b) }); soon.sort(by);
    return {due:due,soon:soon,cur:due.filter(function(x){ return x.key===pick })[0]||due[0]||null};
  }
  function ztBtn(pr){
    if(typeof ztRun!=="function") return "";
    var r=ztRun();
    if(r) return '<button type="button" class="jtzt run" data-jt="stop">'+(window.dzIcon?dzIcon("square",24):"")+'<span>Stopp '+ztHm(Date.now()-r.s)+' h</span></button>';
    return '<button type="button" class="jtzt" data-jt="go" data-pr="'+esc(pr)+'">'+(window.dzIcon?dzIcon("timer",24):"")+'<span>Zeit starten</span></button>';
  }
  /* Foto und Diktat direkt zum Raum: ein Tipp öffnet die Kamera bzw. startet die Notiz */
  function quick(pr,room){
    var d=' data-pr="'+esc(pr)+'" data-room="'+esc(room||"")+'"';
    return '<div class="jtq"><button type="button" data-jt="foto"'+d+'>'+(window.dzIcon?dzIcon("camera",24):"")+'<span>Foto</span></button><button type="button" data-jt="notiz"'+d+'>'+(window.dzIcon?dzIcon("mic",24):"")+'<span>Diktieren</span></button>'+ztBtn(pr)+'</div>';
  }
  function ziel(pr,room){ if(pr!==S.project) pickProject(pr); if(room&&allLocs().indexOf(room)>=0) chooseLoc(room) }
  /* Diktatansicht: großes Textfeld oben statt Zeichenblatt; ein Knopf führt zurück zur vollen Notiz */
  function diktatAnsicht(on){
    var ed=$("noteEd"), d=$("ntCop"); ed.classList.toggle("jt-diktat",on); if(!on) return;
    d.open=true;
    if(!$("jtVoll")){ var v=document.createElement("button"); v.type="button"; v.id="jtVoll"; v.className="small"; v.textContent="✎ Mit Stift schreiben, alle Werkzeuge"; d.appendChild(v);
      v.addEventListener("click",function(){ ed.classList.remove("jt-diktat"); d.open=false; sizeNote() }) }
  }
  new MutationObserver(function(){ if($("noteEd").hidden) $("noteEd").classList.remove("jt-diktat") }).observe($("noteEd"),{attributes:true,attributeFilter:["hidden"]});
  function line(a,b,act,extra){ return '<button type="button" class="jtl" data-jt="'+act+'"'+(extra||"")+'><span>'+a+'</span><span>'+b+'</span></button>' }
  /* Telefonat, Gespräch, Notiz: ein Tipp öffnet das Notizbuch mit diesem Projekt */
  function fest(pr){
    if(!window.nbNew) return "";
    return '<div class="jtn" role="group" aria-label="Schnell festhalten"><div class="jtk">Schnell festhalten · '+esc(kurz(pr))+'</div><div class="jtq">'+[["telefonat","Telefonat","phone"],["gespraech","Gespräch","users"],["notiz","Notiz","notebook-pen"]].map(function(a){ return '<button type="button" data-jt="nb" data-k="'+a[0]+'" data-pr="'+esc(pr)+'">'+(window.dzIcon?dzIcon(a[2],24):"")+'<span>'+a[1]+'</span></button>' }).join("")+'</div></div>';
  }
  function html(){
    var D=data(), c=D.cur, h="", pr=c?c.pr:S.project;
    if(c){
      var kd=pjGet(c.pr).kd||{}, offen=c.g.filter(function(g){ return !fertig(g) }).length;
      h+='<div class="jtc"><div class="jtk">Jetzt dran · Montage '+(c.r.ms===isoToday()?"ab heute":"seit "+wann(c.r.ms))+'</div><h2>'+esc(c.r.n)+'</h2><p>'+esc(kurz(c.pr))+(kd.ap?' · '+esc(kd.ap):'')+(kd.tel?' · <a href="tel:'+esc(String(kd.tel).replace(/[^\d+]/g,""))+'">'+esc(kd.tel)+'</a>':'')+'</p>';
      h+=c.g.map(function(g){
        var on=fertig(g), da=g.st==="geliefert";
        return '<button type="button" class="jtg'+(on?" on":da?" da":"")+'" data-jt="dev" data-pr="'+esc(c.pr)+'" data-id="'+esc(g.id)+'"><span class="jtx" aria-hidden="true">'+(on?"✓":da?"▼":"")+'</span><span>'+esc(g.n)+'<small>'
          +(on?esc(g.st):da?"geliefert · antippen = montiert":esc(g.st||"geplant")+" · antippen = geliefert")+'</small></span></button>';
      }).join("");
      if(!c.g.length) h+='<p style="margin-top:8px">Für diesen Raum sind noch keine Geräte erfasst.</p>'+line("Geräte eintragen","›","open",' data-pr="'+esc(c.pr)+'" data-sec="geraete"');
      h+='<button type="button" class="jtbig" data-jt="room">'+(window.dzIcon?dzIcon("check",24):"")+'Raum fertig'+(offen?" · "+offen+(offen===1?" Gerät":" Geräte"):"")+'</button>'+quick(c.pr,c.r.n)+'</div>';
    } else h+=quick(pr,"");
    h+=fest(pr);
    D.due.filter(function(x){ return !c||x.key!==c.key }).slice(0,3).forEach(function(x){ h+=line("Auch offen: <b>"+esc(x.r.n)+"</b>",esc(kurz(x.pr)),"pick",' data-key="'+esc(x.key)+'"') });
    if(D.soon[0]){ var n=D.soon[0]; h+=line("Danach: <b>"+esc(n.r.n)+"</b>","Montage "+wann(n.r.ms)+" · "+esc(kurz(n.pr)),"open",' data-pr="'+esc(n.pr)+'" data-sec="geraete"') }
    if(c){
      var tk=tkList(c.pr).filter(function(k){ return k.status!=="erledigt" }), late=tk.filter(function(k){ return k.bis&&k.bis<isoToday() }).length;
      if(tk.length) h+=line("Offene Punkte",tk.length+(late?' · <b style="color:#B3261E">'+late+" überfällig</b>":"")+" ›","open",' data-pr="'+esc(c.pr)+'" data-sec="aufgaben"');
    }
    if(window.feierabend) h+='<button type="button" class="jtfa" data-jt="ende">'+(window.dzIcon?dzIcon("moon",20):"")+'Feierabend</button>';
    return h;
  }
  function paint(){
    var n=document.getElementById("navStart"), show=!!n&&n.getAttribute("aria-current")==="page"&&!s3api.sel()&&!start.classList.contains("s3-all");
    if(box.hidden===show) box.hidden=!show; if(!show) return;
    if(start.firstChild!==box) start.insertBefore(box,start.firstChild);
    var h=html(); if(h!==last){ box.innerHTML=h; last=h }
  }
  function undo(msg,fn){ undoFn=fn; bar.innerHTML='<span>'+esc(msg)+'</span><button type="button">Rückgängig</button>'; bar.hidden=false; clearTimeout(undoT); undoT=setTimeout(function(){ bar.hidden=true; undoFn=null },10000) }
  bar.addEventListener("click",function(e){ if(!e.target.closest("button")||!undoFn) return; var f=undoFn; undoFn=null; bar.hidden=true; f(); paint() });
  function item(pr,list,id){ return pjLive(pjGet(pr),list).filter(function(x){ return x.id===id })[0] }
  function put(pr,list,obj,ch){ pjSet(pr,list,Object.assign({},obj,ch)) }
  window.jtUndo=undo;
  box.addEventListener("click",function(e){
    var b=e.target.closest("button[data-jt]"); if(!b) return;
    var a=b.getAttribute("data-jt"), pr=b.getAttribute("data-pr");
    if(a==="ende"){ feierabend(); return }
    if(a==="nb"){ nbNew(b.getAttribute("data-k"),pr); return }
    if(a==="foto"){ ziel(pr,b.getAttribute("data-room")); window.bfFotoBlatt=Date.now(); $("cam").click(); return }
    if(a==="notiz"){
      var room=b.getAttribute("data-room"); ziel(pr,room); newNote(room||S.loc||"");
      if(room&&nt.n){ nt.n.title="Notiz "+room+" "+new Date().toLocaleDateString("de-DE"); $("ntTitle").value=nt.n.title }
      diktatAnsicht(true);
      /* noch im selben Tipp, sonst lässt das iPhone weder Mikrofon noch Tastatur zu */
      $("ntText").focus(); if(!$("ntDict").hidden) $("ntDict").click();
      return;
    }
    if(a==="pick"){ pick=b.getAttribute("data-key") }
    else if(a==="open"){ s3api.open(pr,b.getAttribute("data-sec")); return }
    else if(a==="go"){ var acts=ztActs(), act=acts.filter(function(x){ return /montage/i.test(x) })[0]||acts[0]; if(ztStart(pr,act,"","","")) undo("Zeit läuft: "+act,function(){ ztStop(false) }) }
    else if(a==="stop"){ var r=ztRun(), out=ztStop(true); if(r) undo(out?"Zeit gespeichert: "+ztHm(ztDur(out))+" h":"Unter einer Minute, nicht gespeichert",function(){ if(out) ztDel(out.id); store.set("bf_ztrun",r); ztChip() }) }
    else if(a==="dev"){
      var g=item(pr,"gr",b.getAttribute("data-id")); if(!g) return;
      var old=g.st||"geplant", neu=fertig(g)?"geliefert":old==="geliefert"?"montiert":"geliefert", id=g.id;
      pick=data().cur.key; put(pr,"gr",g,{st:neu});
      undo(g.n+": "+neu,function(){ var x=item(pr,"gr",id); if(x) put(pr,"gr",x,{st:old}) });
    }
    else if(a==="room"){
      var c=data().cur; if(!c) return; pr=c.pr;
      var before=c.g.filter(function(g){ return !fertig(g) }).map(function(g){ return {id:g.id,st:g.st||"geplant"} }), rid=c.r.id, rn=c.r.n;
      var sch=typeof schGet==="function"?schGet(pr).items.filter(function(x){ return !x.del&&x.mp==="m"&&x.mr===rn }).map(function(x){ return {id:x.id,pr:x.pr} }):[];
      before.forEach(function(o){ var x=item(pr,"gr",o.id); if(x) put(pr,"gr",x,{st:"montiert"}) });
      var rm=item(pr,"rm",rid); if(rm) put(pr,"rm",rm,{fertig:isoToday()});
      if(window.mont8) try{ mont8(pr,rn,true) }catch(err){}
      pick="";
      undo(rn+" fertig"+(before.length?" · "+before.length+" montiert":""),function(){
        before.forEach(function(o){ var x=item(pr,"gr",o.id); if(x) put(pr,"gr",x,{st:o.st}) });
        var x=item(pr,"rm",rid); if(x) put(pr,"rm",x,{fertig:""});
        if(sch.length){ var s=schGet(pr); s.items.forEach(function(i){ sch.forEach(function(o){ if(i.id===o.id){ i.pr=o.pr; i.m=Date.now() } }) }); schPut(pr,s) }
        pick=pr+"|"+rid;
      });
    }
    paint();
  });
  setInterval(function(){ if(!document.hidden) try{ paint() }catch(e){ console.error("jt",e) } },1200);
})();
