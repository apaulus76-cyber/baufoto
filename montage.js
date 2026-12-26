"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 10.5: Montageplan in den Terminen. Oben die Zeitfenster der Gewerke (Was passiert, Fertig-Häkchen), darunter je Raum Anlieferung und Montage je Kollege.
   Alles sind normale Termine (Phasen „Gewerke“ und „Meine Montage“) und laufen damit in Gantt, Abgleich, PDF und „Heute“ mit. */
(function(){
  if(typeof schGet!=="function"||typeof schCompute!=="function"||!document.getElementById("sched")) return;
  var $=function(i){ return document.getElementById(i) }, CW=32, LW=104, PG="mpG", PM="mpM";
  var COL=[["#B5D4F4","#042C53"],["#9FE1CB","#04342C"],["#CECBF6","#26215C"],["#F5C4B3","#4A1B0C"],["#F4C0D1","#4B1528"],["#C0DD97","#173404"]];
  function esc2(s){ return esc(String(s==null?"":s)) }
  function me(){ return String(bfProf().name||"").trim()||"Ich" }
  function data(){
    var pr=S.project, conf=window.lfApi?lfApi.sync(pr):[], s=schGet(pr), C=schCompute(s,sdToday(),schTaskMap(pr)), live=schLive(s), gw=[], rm={};
    live.forEach(function(x){ var r=C.res[x.id]; if(!r) return;
      if(x.mp==="g") gw.push({it:x,s:r.s,e:r.e,done:r.prog>=100});
      else if((x.mp==="l"||x.mp==="m")&&x.mr){ var o=rm[x.mr]=rm[x.mr]||{name:x.mr}; o[x.mp]={it:x,s:r.s,e:r.e} } });
    var rooms=Object.keys(rm).map(function(k){ return rm[k] }).sort(function(a,b){ return ((a.l||a.m).s-(b.l||b.m).s)||a.name.localeCompare(b.name,"de",{numeric:true}) });
    gw.sort(function(a,b){ return a.s-b.s });
    return {s:s,conf:conf,gw:gw,rooms:rooms,other:live.filter(function(x){ return !x.mp&&x.id!==PG&&x.id!==PM }).length};
  }
  /* Warnungen: Gewerk nicht abgehakt und deine Montage steht an */
  function warns(D){
    var first=null, who=""; D.rooms.forEach(function(r){ if(r.m&&(first===null||r.m.s<first)){ first=r.m.s; who=r.name } });
    var t=sdToday(), out=[];
    D.gw.forEach(function(g){ if(g.done) return;
      if(first!==null&&g.e>=first) out.push({id:g.it.id,t:g.it.g+" ist bis "+sdShort(g.e)+" geplant, deine Montage beginnt "+sdShort(first)+" ("+who+")."});
      else if(g.e<t) out.push({id:g.it.id,t:g.it.g+" sollte seit "+sdShort(g.e)+" fertig sein und ist nicht abgehakt."});
      else if(first!==null&&first-t<=5&&first>=t) out.push({id:g.it.id,t:g.it.g+" ist noch nicht abgehakt, Montage ab "+sdShort(first)+"."}) });
    return out;
  }

  /* ---------- Speichern ---------- */
  function phase(s,id,name,o){
    var p=s.items.filter(function(x){ return x.id===id })[0];
    if(!p){ p={id:id,p:"",n:name,g:"",s:sdStr(sdToday()),d:1,md:"f",dp:[],pr:0,tk:[],nt:"",ph:true,o:o,m:Date.now()}; s.items.push(p) }
    else if(p.del){ delete p.del; p.m=Date.now() }
  }
  function upsert(s,match,fields){
    var x=s.items.filter(function(i){ return !i.del&&match(i) })[0];
    if(!x){ x={id:schNewId(),n:"",g:"",d:1,md:"f",dp:[],pr:0,tk:[],nt:"",o:s.items.length+1}; s.items.push(x) }
    for(var k in fields) x[k]=fields[k]; x.m=Date.now(); return x;
  }
  function saveRoom(s,name,date,off,days,who){
    phase(s,PM,"Meine Montage",9001);
    var ls=sdNext(sdNum(date),5), ms=off>0?sdAdd(ls,off,5):ls;
    upsert(s,function(i){ return i.mp==="l"&&i.mr===name },{p:PM,mp:"l",mr:name,src:1,ms:true,n:"Anlieferung "+name,s:sdStr(ls),d:1});
    upsert(s,function(i){ return i.mp==="m"&&i.mr===name },{p:PM,mp:"m",mr:name,n:"Montage "+name,s:sdStr(ms),d:days,wv:who,mo:off});
  }
  function commit(s){ schPut(S.project,s); render(); try{ tkSync(false).then(function(){ if(on()) render() }) }catch(e){} }

  /* ---------- Ansicht ---------- */
  var view=document.createElement("div"); view.id="moView"; view.hidden=true; view.style.cssText="flex:1;overflow:auto;padding:10px 12px 90px;min-height:0";
  $("schTools").parentNode.insertBefore(view,$("schTools").nextSibling);
  var css=document.createElement("style");
  css.textContent='#sched[data-moon]>:is(#schTools,#schSum,#schBody,#schMsg,#tplBar),#sched[data-moon] #schAdd{display:none!important}'
    +'body:not(.a10sch) #schTools>#moBtn{display:inline-block!important}'
    +'#moView .mor{display:flex;border-bottom:1px solid var(--line);position:relative}#moView .mol{position:sticky;left:0;z-index:2;background:var(--surface,#fff);width:'+LW+'px;flex:none;padding:4px 6px;font-size:13px;font-weight:600;overflow:hidden;border:0;text-align:left;color:inherit;min-height:44px}'
    +'#moView .mot{position:relative;flex:none}#moView .mob{position:absolute;min-height:0!important;line-height:1.2;margin:0;border:0;border-radius:6px;font:600 12px system-ui;padding:0 5px;white-space:nowrap;overflow:hidden;text-align:left;cursor:pointer}'
    +'#moView .mog{border:1.5px dashed #8a94a6;background:var(--bg,#eef1f5);color:inherit}#moView .mog.ok{border-style:solid;border-color:#1E7B4B;background:#DDF1E4;color:#14532D}#moView .mog.bad{border-color:#B3261E}';
  document.head.appendChild(css);
  function on(){ return !$("sched").hidden&&$("sched").hasAttribute("data-moon") }
  function show(v){ $("sched").toggleAttribute("data-moon",v); view.hidden=!v; if(v) render(); else schRender() }

  function render(){
    var D=data(), W=warns(D), bad={}; W.forEach(function(w){ bad[w.id]=1 });
    var h='<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:8px"><button type="button" class="primary" data-mo="grp">+ Liefergruppe</button><button type="button" data-mo="gw">+ Gewerk</button><button type="button" data-mo="gantt" style="margin-left:auto">Alle Termine'+(D.other?" ("+D.other+")":"")+'</button></div>';
    h+=D.conf.map(function(c){ return '<div style="margin-bottom:6px;background:#FCEBEB;color:#791F1F;border:1px solid #F09595;border-radius:10px;padding:8px 10px">'+esc2(c.room)+': Anlieferblatt '+lfApi.de(c.sheet)+', Montageplan '+lfApi.de(c.plan)+'. <button type="button" class="small" data-mo="lfs" data-r="'+esc2(c.room)+'" data-d="'+c.sheet+'">'+lfApi.de(c.sheet)+' gilt</button> <button type="button" class="small" data-mo="lfs" data-r="'+esc2(c.room)+'" data-d="'+c.plan+'">'+lfApi.de(c.plan)+' gilt</button></div>' }).join("");
    h+=W.map(function(w){ return '<button type="button" data-mo="eg" data-id="'+w.id+'" style="display:block;width:100%;text-align:left;margin-bottom:6px;background:#FCEBEB;color:#791F1F;border:1px solid #F09595;border-radius:10px;padding:8px 10px;font:inherit">⚠ '+esc2(w.t)+'</button>' }).join("");
    var all=[]; D.gw.forEach(function(g){ all.push(g.s,g.e) }); D.rooms.forEach(function(r){ if(r.l) all.push(r.l.s); if(r.m) all.push(r.m.s,r.m.e) });
    if(!all.length){ view.innerHTML=h+'<div class="empty">Noch kein Montageplan. Lege mit „+ Liefergruppe“ die Räume an, die zusammen geliefert werden, und mit „+ Gewerk“ die Zeitfenster der Gewerke.</div>'; return }
    var lo=Math.min.apply(null,all), hi=Math.max.apply(null,all), days=[];
    for(var n=lo-1;n<=hi+5&&days.length<200;n++) if(sdWork(n,5)) days.push(n);
    CW=Math.max(32,Math.min(72,Math.floor((view.clientWidth-LW-4)/days.length)||32));   /* breite Bildschirme ausnutzen */
    var idx=function(d){ for(var i=0;i<days.length;i++) if(days[i]>=d) return i; return days.length-1 }, W2=days.length*CW, td=sdToday();
    var line=days.indexOf(td)>=0?'<div style="position:absolute;top:0;bottom:0;left:'+(days.indexOf(td)*CW+CW/2)+'px;width:2px;background:#B3261E;opacity:.45"></div>':'';
    var row=function(label,inner,hgt){ return '<div class="mor">'+label+'<div class="mot" style="width:'+W2+'px;height:'+hgt+'px">'+line+inner+'</div></div>' };
    var kw=days.map(function(d,i){ return (!i||sdWeek(d)!==sdWeek(days[i-1]))?'<span style="position:absolute;top:2px;left:'+(i*CW+2)+'px;font-size:11px;font-weight:700;white-space:nowrap">KW '+sdWeek(d)+'</span>':'' }).join("")
      +days.map(function(d,i){ return '<span style="position:absolute;top:18px;left:'+(i*CW)+'px;width:'+CW+'px;text-align:center;font-size:11px;'+(d===td?'color:#B3261E;font-weight:700':'opacity:.7')+'">'+sdShort(d).slice(0,-1).replace(/\.\d\d$/,"")+'.</span>' }).join("");
    var t='<div style="overflow-x:auto;border:1px solid var(--line);border-radius:12px;background:var(--surface,#fff)"><div style="width:'+(LW+W2)+'px">'+row('<div class="mol" style="min-height:36px"></div>',kw,36);
    if(D.gw.length) t+=D.gw.map(function(g){ var a=idx(g.s), b=idx(g.e);
      return row('<button type="button" class="mol" data-mo="eg" data-id="'+g.it.id+'">'+(g.done?"✓ ":"")+esc2(g.it.g)+'</button>','<button type="button" class="mob mog'+(g.done?" ok":bad[g.it.id]?" bad":"")+'" data-mo="eg" data-id="'+g.it.id+'" style="top:9px;height:28px;left:'+(a*CW+1)+'px;width:'+((b-a+1)*CW-2)+'px">'+esc2(g.it.nt||g.it.g)+'</button>',46) }).join("");
    if(D.rooms.length) t+='<div style="height:6px;background:var(--line)"></div>';
    var names=[]; D.rooms.forEach(function(r){ var w=r.m&&r.m.it.wv||""; if(w&&names.indexOf(w)<0) names.push(w) }); names.sort();
    t+=D.rooms.map(function(r){ var inner="", w=r.m&&r.m.it.wv||"", c=w?COL[names.indexOf(w)%COL.length]:["#e2e6ec","#222"];
      if(r.l) inner+='<span title="Anlieferung '+sdFmt(r.l.s)+'" style="position:absolute;top:3px;left:'+(idx(r.l.s)*CW+4)+'px;width:'+(CW-8)+'px;height:16px;border-radius:4px;background:#FAC775;color:#412402;font-size:10px;line-height:16px;text-align:center">▼</span>';
      if(r.m){ var a=idx(r.m.s), b=idx(r.m.e); inner+='<button type="button" class="mob" data-mo="er" data-r="'+esc2(r.name)+'" style="top:22px;height:22px;left:'+(a*CW+1)+'px;width:'+((b-a+1)*CW-2)+'px;background:'+c[0]+';color:'+c[1]+'">'+esc2((b-a+1)*CW>=w.length*8+10?w:w.split(" ")[0])+'</button>' }
      return row('<button type="button" class="mol" data-mo="er" data-r="'+esc2(r.name)+'">'+esc2(r.name)+'</button>',inner,48) }).join("");
    t+='</div></div>';
    var list=D.gw.map(function(g){ return '<label class="chk" style="display:flex;gap:10px;align-items:flex-start;padding:8px 0;border-bottom:1px solid var(--line)"><input type="checkbox" data-mod="'+g.it.id+'"'+(g.done?" checked":"")+'><span><b>'+esc2(g.it.g)+'</b> · '+sdShort(g.s)+' bis '+sdShort(g.e)+(g.it.nt?'<br><span class="help" style="margin:0">'+esc2(g.it.nt)+'</span>':'')+'</span></label>' }).join("");
    view.innerHTML=h+t+'<div class="help">▼ Anlieferung · farbig: Montage je Kollege · gestrichelt: Gewerk offen · grün: fertig. Antippen zum Ändern.</div>'+(list?'<h3 style="margin:14px 0 4px">Gewerke fertig?</h3>'+list:'');
  }

  /* ---------- Eingabefenster ---------- */
  var m=document.createElement("div"); m.className="modal"; m.id="moModal"; m.hidden=true; m.style.zIndex="60"; document.body.appendChild(m);
  function fld(l,inner){ return '<div class="field"><label>'+l+inner+'</label></div>' }
  function sel(id,list,cur){ return '<select id="'+id+'" style="width:100%">'+list.map(function(o){ return '<option value="'+esc2(o[0])+'"'+(String(o[0])===String(cur)?" selected":"")+'>'+esc2(o[1])+'</option>' }).join("")+'</select>' }
  var DAYS=[[1,"1 Tag"],[2,"2 Tage"],[3,"3 Tage"],[4,"4 Tage"],[5,"5 Tage"],[10,"10 Tage"]], OFF=[[0,"ab Liefertag"],[1,"1 Arbeitstag später"],[2,"2 Arbeitstage später"],[3,"3 Arbeitstage später"],[5,"1 Woche später"]];
  function opts(a,cur){ return a.some(function(o){ return o[0]===cur })?a:a.concat([[cur,cur+(a===DAYS?" Tage":" Arbeitstage später")]]) }
  function open(title,body,onSave,onDel){
    m.innerHTML='<div class="sheet" role="dialog" aria-modal="true" aria-label="'+esc2(title)+'"><h3 style="margin:0 0 8px">'+esc2(title)+'</h3>'+body+'<div class="help" id="moMsg" style="color:#B3261E"></div><div class="acts">'+(onDel?'<button type="button" class="danger" id="moDel">Löschen</button>':'')+'<button type="button" id="moNo">Abbrechen</button><button type="button" class="primary" id="moOk">Speichern</button></div></div>';
    m.hidden=false; $("moNo").onclick=function(){ m.hidden=true };
    $("moOk").onclick=function(){ var err=onSave(); if(err) $("moMsg").textContent=err; else m.hidden=true };
    if(onDel) $("moDel").onclick=function(){ if(this.getAttribute("data-sure")){ onDel(); m.hidden=true } else { this.setAttribute("data-sure","1"); this.textContent="Wirklich löschen?" } };
  }
  var last={date:"",days:2,who:""};
  function group(){
    var D=data(), have={}; D.rooms.forEach(function(r){ have[r.name]=r });
    var locs=allLocs().filter(function(l){ return !/^(Flur|Aufzug|Treppenhaus|Parksituation)$/.test(l) });
    var d=last.date||sdStr(sdNext(sdToday()+7,5));
    open("Liefergruppe",'<div class="help">Welche Räume werden gleichzeitig geliefert?</div><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:2px 8px;margin-bottom:8px">'
      +locs.map(function(l){ return '<label class="chk" style="min-height:40px"><input type="checkbox" class="moR" value="'+esc2(l)+'"><span>'+esc2(l)+(have[l]?' <small>('+sdShort((have[l].l||have[l].m).s)+')</small>':'')+'</span></label>' }).join("")+'</div>'
      +fld("Weitere Räume (mit Komma)",'<input type="text" id="moNew" maxlength="200" style="width:100%" placeholder="z. B. Röntgen">')
      +fld("Liefertag",'<input type="date" id="moDate" value="'+d+'" style="width:100%">')
      +fld("Montage beginnt",sel("moOff",OFF,0))+fld("Dauer je Raum",sel("moDays",DAYS,last.days))
      +fld("Kollege",'<input type="text" id="moWho" list="pjWho" maxlength="60" style="width:100%" value="'+esc2(last.who||me())+'">'),
      function(){
        var rooms=[].map.call(m.querySelectorAll(".moR:checked"),function(c){ return c.value }).concat($("moNew").value.split(",").map(function(x){ return x.trim().slice(0,60) }).filter(Boolean));
        if(!rooms.length) return "Bitte mindestens einen Raum wählen."; if(isNaN(sdNum($("moDate").value))) return "Bitte den Liefertag wählen.";
        var s=schGet(S.project), days=+$("moDays").value, who=$("moWho").value.trim(), off=+$("moOff").value;
        rooms.forEach(function(r){ saveRoom(s,r,$("moDate").value,off,days,who); if(window.lfApi) lfApi.set(S.project,r,sdStr(sdNext(sdNum($("moDate").value),5))) });
        var eff=sdNext(sdNum($("moDate").value),5), moved=eff!==sdNum($("moDate").value)?" Liefertag ist kein Arbeitstag, verschoben auf "+sdLong(eff)+".":"";
        last={date:sdStr(sdNum($("moDate").value)+7),days:days,who:who}; commit(s); toast(rooms.length+" "+(rooms.length===1?"Raum":"Räume")+" eingeplant."+moved) });
  }
  function room(name){
    var D=data(), r=D.rooms.filter(function(x){ return x.name===name })[0]; if(!r) return;
    var l=r.l||r.m, x=r.m&&r.m.it, off=x&&x.mo!=null?x.mo:0, days=x?(+x.d||1):2;
    open(name,fld("Liefertag",'<input type="date" id="moDate" value="'+sdStr(l.s)+'" style="width:100%">')+fld("Montage beginnt",sel("moOff",opts(OFF,off),off))+fld("Dauer (Arbeitstage)",sel("moDays",opts(DAYS,days),days))+fld("Kollege",'<input type="text" id="moWho" list="pjWho" maxlength="60" style="width:100%" value="'+esc2(x&&x.wv||"")+'">'),
      function(){ if(isNaN(sdNum($("moDate").value))) return "Bitte den Liefertag wählen."; var s=schGet(S.project); saveRoom(s,name,$("moDate").value,+$("moOff").value,+$("moDays").value,$("moWho").value.trim()); if(window.lfApi) lfApi.set(S.project,name,sdStr(sdNext(sdNum($("moDate").value),5))); commit(s); var eff=sdNext(sdNum($("moDate").value),5); if(eff!==sdNum($("moDate").value)) toast("Kein Arbeitstag, verschoben auf "+sdLong(eff)+".") },
      function(){ var s=schGet(S.project); s.items.forEach(function(i){ if((i.mp==="l"||i.mp==="m")&&i.mr===name){ i.del=true; i.m=Date.now() } }); if(window.lfApi) lfApi.set(S.project,name,""); commit(s) });
  }
  function trade(id){
    var D=data(), g=D.gw.filter(function(x){ return x.it.id===id })[0];
    var names=schGwDef().map(function(x){ return x.n }); if(g&&names.indexOf(g.it.g)<0) names.push(g.it.g);
    var from=g?sdStr(g.s):sdStr(sdNext(sdToday(),5)), to=g?sdStr(g.e):sdStr(sdAdd(sdNext(sdToday(),5),4,5));
    open(g?g.it.g:"Zeitfenster Gewerk",fld("Gewerk",'<input type="text" id="moG" list="moGl" maxlength="40" style="width:100%" value="'+esc2(g?g.it.g:"")+'" placeholder="wählen oder eintippen">')+'<datalist id="moGl">'+names.map(function(n){ return '<option value="'+esc2(n)+'">' }).join("")+'</datalist>'
      +fld("Von",'<input type="date" id="moVon" value="'+from+'" style="width:100%">')+fld("Bis",'<input type="date" id="moBis" value="'+to+'" style="width:100%">')
      +fld("Was passiert",'<textarea id="moNt" rows="3" maxlength="500" style="width:100%" placeholder="z. B. Druckluft und Absaugung verlegen">'+esc2(g&&g.it.nt||"")+'</textarea>')
      +'<label class="chk"><input type="checkbox" id="moDone"'+(g&&g.done?" checked":"")+'><span>Fertig</span></label>',
      function(){
        var tr=$("moG").value.trim().slice(0,40), a=sdNum($("moVon").value), b=sdNum($("moBis").value);
        if(!tr) return "Bitte ein Gewerk eintragen."; if(isNaN(a)||isNaN(b)) return "Bitte Von und Bis wählen."; if(b<a) return "„Bis“ liegt vor „Von“.";
        var s=schGet(S.project); phase(s,PG,"Gewerke",9000); a=sdNext(a,5);
        upsert(s,function(i){ return !!g&&i.id===g.it.id },{p:PG,mp:"g",g:tr,n:tr,nt:$("moNt").value.trim(),s:sdStr(a),d:Math.max(1,sdCount(a,b,5)),pr:$("moDone").checked?100:0}); commit(s) },
      g?function(){ var s=schGet(S.project); s.items.forEach(function(i){ if(i.id===g.it.id){ i.del=true; i.m=Date.now() } }); commit(s) }:null);
  }
  view.addEventListener("click",function(e){ var b=e.target.closest("[data-mo]"); if(!b) return; var a=b.getAttribute("data-mo");
    if(a==="grp") group(); else if(a==="gw") trade(); else if(a==="eg") trade(b.getAttribute("data-id")); else if(a==="er") room(b.getAttribute("data-r")); else if(a==="lfs"){ lfApi.choose(S.project,b.getAttribute("data-r"),b.getAttribute("data-d")); render() } else if(a==="gantt") show(false) });
  view.addEventListener("change",function(e){ var id=e.target.getAttribute("data-mod"); if(!id) return; var s=schGet(S.project); s.items.forEach(function(i){ if(i.id===id){ i.pr=e.target.checked?100:0; i.m=Date.now() } }); commit(s) });

  /* Einstieg: Termine öffnen direkt den Montageplan, wenn es einen gibt oder noch gar keine Termine da sind */
  var btn=document.createElement("button"); btn.type="button"; btn.id="moBtn"; btn.textContent="Montageplan"; btn.addEventListener("click",function(){ show(true) }); $("schTools").insertBefore(btn,$("schTools").firstChild);
  var was=true;
  new MutationObserver(function(){
    var h=$("sched").hidden; if(h===was) return; was=h;
    if(h){ $("sched").removeAttribute("data-moon"); view.hidden=true; m.hidden=true; return }
    if(S.project){ var D=data(); if(D.gw.length||D.rooms.length||!D.other) show(true) }
  }).observe($("sched"),{attributes:true,attributeFilter:["hidden"]});
})();
