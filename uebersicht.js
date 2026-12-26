"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Übersicht (Dashboard, Kalender mit bayerischen Feiertagen, Mängelliste aus Planmarkierungen, interner Wochenbericht,
   Sicherung als ZIP), Suche über Räume, Dokumente, Kollegen und Artikelnummern, Hinweise beim Öffnen und Schlüssel-Erinnerung.
   Nichts davon ist für Firmenfremde gedacht: es gibt keinen Kundenbericht und keinen externen Zugriff auf Inhalte. */
var ov={tab:"dash",view:"month",ref:0,mine:false,scope:"auto"};
var OV_TABS=[["dash","Dashboard"],["cal","Kalender"],["mg","Mängel"],["rep","Bericht"],["bak","Sicherung"],["help","Hilfe"]];
function ovMe(){return store.get("bf_me","")}
function ovHas(s,me){return !!me&&String(s||"").toLowerCase().indexOf(me.toLowerCase())>=0}
function ovToday(){return isoToday()}

/* ---------- Daten über alle Projekte ---------- */
function ovProjects(){return tkProjects().filter(function(p){var d=tkData(p); return !d.del}).sort(function(a,b){return a.localeCompare(b,"de")})}
function ovStat(pr){
  var l=tkList(pr), open=l.filter(function(t){return t.status!=="erledigt"}), late=open.filter(function(t){return tkIsoLate(t.bis)});
  var s=schGet(pr), today=sdToday(), C=null, live=schLive(s), next=[], prog=null;
  if(live.length){ try{ C=schCompute(s,today,schTaskMap(pr),pr) }catch(e){} }
  if(C){
    var its=live.filter(function(x){return !x.ph&&C.res[x.id]}), sum=0,n=0;
    its.forEach(function(x){ var r=C.res[x.id]; if(!x.ms){ sum+=r.prog||0; n++ } });
    prog=n?Math.round(sum/n):null;
    next=its.filter(function(x){var r=C.res[x.id]; return r.e>=today&&(r.prog||0)<100}).sort(function(a,b){return C.res[a.id].s-C.res[b.id].s}).slice(0,3).map(function(x){return {n:x.n,s:C.res[x.id].s,ms:!!x.ms}});
  }
  try{ (window.k2Own?k2Own():[]).forEach(function(x){ if(x&&!x.del&&x.pr===pr&&/^\d{4}-\d{2}-\d{2}$/.test(x.d||"")&&sdNum(x.d)>=today) next.push({n:x.t||"Termin",s:sdNum(x.d),ms:false}) });
    next.sort(function(a,b){ return a.s-b.s }); next=next.slice(0,3) }catch(e){}
  var p=pjGet(pr), rl=pjLive(p,"rl").filter(function(x){return x.st==="zur Freigabe"&&x.fr&&x.fr<ovToday()});
  return {pr:pr,open:open.length,late:late.length,next:next,prog:prog,rl:rl.length,rooms:pjLive(p,"rm").length};
}
function ovDash(){
  var all=ov.scope==="all"||(ov.scope==="auto"&&!S.project), list=all?ovProjects():(S.project?[S.project]:[]);
  var h='<div class="row" style="margin-bottom:8px"><button type="button" class="small'+(all?'':' primary')+'" data-ov="scope:one"'+(S.project?'':' disabled')+'>Nur '+esc(S.project||"Projekt")+'</button><button type="button" class="small'+(all?' primary':'')+'" data-ov="scope:all">Alle Projekte</button></div>';
  if(!list.length) return h+'<div class="empty">Noch kein Projekt mit Daten auf diesem Gerät.</div>';
  var me=ovMe();
  h+=list.map(function(pr){
    var x=ovStat(pr);
    var h2='<div class="ovc" style="border:1px solid var(--line);border-radius:12px;padding:10px;margin-bottom:10px;background:var(--surface)"><div class="row" style="justify-content:space-between"><b>'+esc(pr)+'</b><span>'+(x.prog==null?"":x.prog+" % fertig")+'</span></div>'+
      '<div>Offene Aufgaben: <b>'+x.open+'</b>'+(x.late?' · <b style="color:#B3261E">'+x.late+' überfällig</b>':'')+(x.rl?' · <b style="color:#B3261E">'+x.rl+' Planrückläufer überfällig</b>':'')+' · Räume: '+x.rooms+'</div>'+
      (x.next.length?'<div class="help">Als Nächstes: '+x.next.map(function(n){return esc(n.n)+' ('+sdShort(n.s)+')'}).join(" · ")+'</div>':'<div class="help">Keine kommenden Termine.</div>');
    if(!all){
      var p=pjGet(pr), cr=pjLive(p,"cr"), rooms=pjLive(p,"rm");
      if(cr.length){ h2+='<h3 style="margin:10px 0 4px">Einsatz der Kollegen (Zuordnung)</h3>'+cr.map(function(c){ var rs=rooms.filter(function(r){return ovHas(r.tech,c.n)}); return '<div>'+esc(c.n)+(c.f?' ('+esc(c.f)+')':'')+': '+(rs.length?rs.map(function(r){return esc(r.n)+(r.ms?' Montage '+esc(rmDe(r.ms)):'')+(r.ds?' Demontage '+esc(rmDe(r.ds)):'')}).join("; "):'noch keinem Raum zugeordnet')+'</div>' }).join("") }
    }
    return h2+'</div>';
  }).join("");
  if(me) h+='<div class="help">Angemeldet als „'+esc(me)+'“ für den Filter „Meine“.</div>';
  return h;
}

/* ---------- Kalender ---------- */
function ovEvents(){
  var ev={}, me=ov.mine?ovMe():"", today=sdToday();
  function add(n,o){ if(isNaN(n)) return; (ev[n]=ev[n]||[]).push(o) }
  ovProjects().forEach(function(pr){
    var s=schGet(pr), live=schLive(s), p=pjGet(pr);
    if(live.length){
      var C=null; try{ C=schCompute(s,today,schTaskMap(pr),pr) }catch(e){}
      if(C) live.forEach(function(x){
        if(x.ph||(x.oe&&window.tlHas&&tlHas(x.oe))||!C.res[x.id]) return; if(me&&!ovHas(x.wv,me)&&!ovHas(x.g,me)) return;
        var r=C.res[x.id], c=x.g?schGColor(s,x.g):"#667085";
        for(var n=r.s;n<=(x.ms?r.s:r.e)&&n-r.s<200;n++) add(n,{t:x.n,pr:pr,c:c,k:x.ms?"ms":"vg"});
      });
    }
    tkList(pr).forEach(function(t){ if(t.status==="erledigt"||!t.bis) return; if(me&&!ovHas(t.wer,me)) return; add(sdNum(t.bis),{t:"Aufgabe: "+t.was,pr:pr,c:"#B4600A",k:"tk"}) });
    pjLive(p,"rm").forEach(function(r){ if(me&&!ovHas(r.tech,me)) return; if(r.ms) add(sdNum(r.ms),{t:"Montagestart "+(r.n||""),pr:pr,c:"#1E5AA8",k:"rm"}); if(r.ds) add(sdNum(r.ds),{t:"Demontagestart "+(r.n||""),pr:pr,c:"#6B2FA0",k:"rm"}) });
    if(!me) pjLive(p,"rl").forEach(function(r){ if(r.st==="zur Freigabe"&&r.fr) add(sdNum(r.fr),{t:"Frist Freigabe: "+r.n,pr:pr,c:"#B3261E",k:"rl"}) });
    if(!me) pjLive(p,"bu").forEach(function(b){ var a=sdNum(b.a), e=sdNum(b.b); if(isNaN(a)||isNaN(e)) return; for(var n=a;n<=e&&n-a<120;n++) add(n,{t:"Betriebsurlaub",pr:pr,c:"#8E24AA",k:"bu"}) });
  });
  return ev;
}
function ovDayHtml(n,ev,full){
  var hol=sdHolName(n), l=ev[n]||[];
  return (hol?'<div class="ovhol">'+esc(hol)+'</div>':'')+l.slice(0,full?99:3).map(function(e){return '<div class="ove" style="border-left:3px solid '+esc(e.c)+'" title="'+esc(e.pr)+'">'+esc(e.t)+(full?' · '+esc(e.pr):'')+'</div>'}).join("")+(!full&&l.length>3?'<div class="ovmore">+'+(l.length-3)+'</div>':'');
}
function ovCal(){
  if(!ov.ref) ov.ref=sdToday();
  var ev=ovEvents(), today=sdToday(), d=new Date(ov.ref*864e5), h='';
  h+='<div class="row" style="margin-bottom:8px;flex-wrap:wrap"><button type="button" class="small" data-ov="prev">‹</button><button type="button" class="small" data-ov="heute">Heute</button><button type="button" class="small" data-ov="next">›</button>'+
    ['agenda|Agenda','day|Tag','week|Woche','month|Monat','year|Jahr'].map(function(v){v=v.split("|"); return '<button type="button" class="small'+(ov.view===v[0]?' primary':'')+'" data-ov="view:'+v[0]+'">'+v[1]+'</button>'}).join("")+
    '<label class="chk" style="margin:0 6px"><input type="checkbox" id="ovMine"'+(ov.mine?' checked':'')+'><span>Nur meine'+(ovMe()?' ('+esc(ovMe())+')':'')+'</span></label></div>';
  if(ov.view==="agenda"){
    /* Agenda: die nächsten 60 Tage ab dem gewählten Tag, nur Tage mit Einträgen */
    var cnt=0, from=ov.ref;
    h+='<h3 style="margin:6px 0">Agenda ab '+esc(sdFmt(from))+'</h3>';
    for(var a=from;a<from+60;a++){ var l2=ev[a]||[], hol2=sdHolName(a); if(!l2.length&&!hol2) continue; cnt++;
      h+='<div class="ovday'+(a===today?' today':'')+'" data-ovd="'+a+'"><b>'+esc(sdLong(a))+'</b>'+ovDayHtml(a,ev,true)+'</div>' }
    if(!cnt) h+='<div class="empty">In den nächsten 60 Tagen gibt es keine Einträge.</div>';
  } else if(ov.view==="year"){
    var yy=d.getUTCFullYear(); h+='<h3 style="margin:6px 0">'+yy+'</h3><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px">';
    for(var mm=0;mm<12;mm++){
      var f1=Math.round(Date.UTC(yy,mm,1)/864e5), l1=Math.round(Date.UTC(yy,mm+1,0)/864e5), st1=f1-((sdDow(f1)+6)%7);
      h+='<div class="ovday" style="padding:6px"><b>'+['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'][mm]+'</b><div style="display:grid;grid-template-columns:repeat(7,1fr);gap:2px;font-size:14px;text-align:center;margin-top:4px">';
      for(var n3=st1;n3<=l1||(n3-st1)%7;n3++){ var inm2=n3>=f1&&n3<=l1, has=inm2&&(ev[n3]||[]).length;
        h+='<span data-ovd="'+n3+'" style="padding:3px 0;border-radius:6px;'+(inm2?'':'opacity:.25;')+(n3===today?'background:#2563EB;color:#fff;':has?'background:#DBE7FF;font-weight:700;':'')+(sdHolName(n3)&&inm2?'color:#B3261E;':'')+'">'+new Date(n3*864e5).getUTCDate()+'</span>' }
      h+='</div></div>';
    }
    h+='</div>';
  } else if(ov.view==="day"){
    h+='<h3 style="margin:6px 0">'+esc(sdLong(ov.ref))+'</h3>'+(ovDayHtml(ov.ref,ev,true)||'<div class="empty">Keine Einträge.</div>');
  } else if(ov.view==="week"){
    var mo=ov.ref-((sdDow(ov.ref)+6)%7);
    h+='<h3 style="margin:6px 0">Woche '+sdWeek(mo)+' · '+sdFmt(mo)+' – '+sdFmt(mo+6)+'</h3>';
    for(var i=0;i<7;i++){ var n=mo+i; h+='<div class="ovday'+(n===today?' today':'')+'" data-ovd="'+n+'"><b>'+esc(sdLong(n))+'</b>'+ovDayHtml(n,ev,true)+'</div>' }
  } else {
    var y=d.getUTCFullYear(), m=d.getUTCMonth(), first=Math.round(Date.UTC(y,m,1)/864e5), last=Math.round(Date.UTC(y,m+1,0)/864e5), start=first-((sdDow(first)+6)%7);
    h+='<h3 style="margin:6px 0">'+['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'][m]+' '+y+'</h3><div class="ovgrid">';
    ['Mo','Di','Mi','Do','Fr','Sa','So'].forEach(function(w){h+='<div class="ovwd">'+w+'</div>'});
    for(var n2=start;n2<=last||(n2-start)%7;n2++){
      var dd=new Date(n2*864e5), inm=n2>=first&&n2<=last;
      h+='<div class="ovcell'+(inm?'':' out')+(n2===today?' today':'')+(sdHolName(n2)||sdDow(n2)===0||sdDow(n2)===6?' off':'')+'" data-ovd="'+n2+'"><span class="ovn">'+dd.getUTCDate()+'</span>'+ovDayHtml(n2,ev,false)+'</div>';
    }
    h+='</div>';
  }
  return h+'<div class="help">Bayerische Feiertage sind eingetragen. Betriebsurlaub und die Regel „Feiertage arbeiten“ stellst du unter Projekt → Feiertage und in den Gewerken ein.</div>';
}

/* ---------- Mängelliste aus Planmarkierungen ---------- */
function ovPins(){
  var out=[]; try{ plansOf().forEach(function(p){ pinsOf(p).forEach(function(x){ if(typeof pinIsMangel!=='function'||pinIsMangel(x)) out.push({p:p,x:x}) }) }) }catch(e){}
  return out.sort(function(a,b){return a.p.name.localeCompare(b.p.name,"de")||(a.x.label||"").localeCompare(b.x.label||"","de",{numeric:true})});
}
var OV_MS=[["offen","offen"],["in Arbeit","in Arbeit"],["erledigt","erledigt"]];
function ovMg(){
  if(!S.project) return '<div class="empty">Bitte zuerst ein Projekt wählen.</div>';
  var l=ovPins(), h='<div class="help" style="margin:0 0 8px">Jeder Pin der Kategorie „Mangel“ in deinen Plänen ist hier eine Zeile (Hinweise und Foto-Standorte nicht). Kommentar, Zuständig und Status trägst du direkt ein. Daraus entsteht die Liste als PDF oder CSV.</div><div class="row" style="margin-bottom:8px"><button type="button" class="small" data-ov="mgPdf">Liste (PDF)</button><button type="button" class="small" data-ov="mgCsv">Liste (CSV)</button></div>';
  h+=l.map(function(o,i){
    var x=o.x;
    return '<div class="ovc" data-pl="'+esc(o.p.id)+'" data-px="'+esc(x.id)+'" style="border:1px solid var(--line);border-radius:12px;padding:8px;margin-bottom:8px;background:var(--surface)"><div class="row" style="justify-content:space-between"><b>'+(i+1)+'. '+esc(x.label||"Pin")+'</b><span class="help" style="margin:0">'+esc(o.p.name)+(x.loc?' · '+esc(x.loc):'')+'</span></div>'+
      '<div class="row" style="flex-wrap:wrap"><input type="text" data-mf="kom" value="'+esc(x.kom||"")+'" placeholder="Kommentar" maxlength="300" style="flex:3;min-width:180px"><input type="text" data-mf="wer" value="'+esc(x.wer||"")+'" placeholder="Zuständig" list="pjWho" maxlength="60" style="flex:1;min-width:100px"><select data-mf="st" style="flex:1">'+rmOpts(OV_MS,x.st||"offen")+'</select><button type="button" class="small" data-ov="mgTask" title="Als Aufgabe anlegen">→ Aufgabe</button></div></div>';
  }).join("")||'<div class="empty">In den Plänen dieses Projekts gibt es noch keine Markierungen.</div>';
  return h;
}
function ovMgRows(){return ovPins().map(function(o,i){return [i+1,o.p.name+(o.x.loc?" / "+o.x.loc:""),o.x.kom||o.x.label||"",o.x.wer||"",o.x.st||"offen"]})}

/* ---------- Bericht ---------- */
function ovRep(){
  return '<div class="help" style="margin:0 0 10px">Der Wochenbericht ist nur für den internen Gebrauch. Er enthält den Stand der laufenden Woche für das gewählte Projekt'+(S.project?' („'+esc(S.project)+'“)':'')+'. Es gibt bewusst keinen Kundenbericht und keinen Zugriff für Firmenfremde.</div><div class="acts"><button type="button" class="primary" data-ov="weekPdf"'+(S.project?'':' disabled')+'>Wochenbericht (PDF)</button></div>';
}
function ovWeekLines(pr){
  var today=sdToday(), mo=today-((sdDow(today)+6)%7), L=[], H=function(t){L.push({t:t,b:1,g:8})}, P=function(t){L.push({t:t})};
  L.push({t:"Wochenbericht · "+pr,s:15,b:1}); L.push({t:"Woche "+sdWeek(mo)+": "+sdFmt(mo)+" – "+sdFmt(mo+6)+" · intern",g:2});
  var x=ovStat(pr); H("Stand"); P("Fortschritt Termine: "+(x.prog==null?"keine Termine":x.prog+" %")); P("Offene Aufgaben: "+x.open+" · überfällig: "+x.late);
  var s=schGet(pr), C=null; try{ C=schCompute(s,today,schTaskMap(pr),pr) }catch(e){}
  if(C){
    var wk=schLive(s).filter(function(i){return !i.ph&&C.res[i.id]&&C.res[i.id].e>=mo&&C.res[i.id].s<=mo+6});
    H("Termine dieser Woche"); if(wk.length) wk.forEach(function(i){P("- "+i.n+" ("+sdShort(C.res[i.id].s)+(i.ms?"":" – "+sdShort(C.res[i.id].e))+")"+(i.g?" · "+i.g:"")+" · "+(C.res[i.id].prog||0)+" %")}); else P("keine");
    var nx=schLive(s).filter(function(i){return !i.ph&&C.res[i.id]&&C.res[i.id].s>mo+6&&C.res[i.id].s<=mo+13});
    H("Nächste Woche"); if(nx.length) nx.forEach(function(i){P("- "+i.n+" ("+sdShort(C.res[i.id].s)+")"+(i.g?" · "+i.g:""))}); else P("keine");
  }
  var l=tkList(pr), dn=l.filter(function(t){return t.status==="erledigt"&&Date.now()-(t.m||0)<7*864e5});
  H("In den letzten 7 Tagen erledigt"); if(dn.length) dn.forEach(function(t){P("- "+t.was+(t.wer?" ("+t.wer+")":""))}); else P("keine");
  var lt=l.filter(function(t){return t.status!=="erledigt"&&tkIsoLate(t.bis)});
  H("Überfällige Aufgaben"); if(lt.length) lt.forEach(function(t){P("- "+t.was+(t.wer?" ("+t.wer+")":"")+" · bis "+tkDate(t.bis))}); else P("keine");
  var rl=pjLive(pjGet(pr),"rl").filter(function(r){return r.st==="zur Freigabe"});
  H("Pläne zur Freigabe"); if(rl.length) rl.forEach(function(r){P("- "+r.n+(r.fr?" · Frist "+rmDe(r.fr):"")+(r.fr&&r.fr<ovToday()?" (überfällig)":""))}); else P("keine");
  var mg=ovPins().filter(function(o){return (o.x.st||"offen")!=="erledigt"}); H("Offene Markierungen/Mängel"); P(mg.length+" offen");
  mg.slice(0,25).forEach(function(o){P("- "+(o.x.kom||o.x.label)+(o.x.wer?" ("+o.x.wer+")":"")+" · "+o.p.name)});
  var cr=pjLive(pjGet(pr),"cr"), rooms=pjLive(pjGet(pr),"rm");
  if(cr.length){ H("Einsatz der Kollegen"); cr.forEach(function(c){ var rs=rooms.filter(function(r){return ovHas(r.tech,c.n)}).map(function(r){return r.n}); P("- "+c.n+": "+(rs.join(", ")||"keinem Raum zugeordnet")) }) }
  return L;
}

/* ---------- Sicherung ---------- */
function ovKeyDays(){var d=store.get("bf_keydate",0); return d?Math.floor((Date.now()-d)/864e5):null}
function ovBak(){
  var kd=ovKeyDays(), lb=store.get("bf_lastbak",0);
  return '<div class="help" style="margin:0 0 10px">Die Vollsicherung enthält Aufgaben, Termine, Projektdaten (Räume, Dokumentenlinks, Kollegen, Besprechungen), Notizen, Grundrisse, Pläne-Pins, Symbole und Einstellungen. <b>Nicht enthalten:</b> der Flow-Schlüssel, die Flow-Adressen und die Bilder der Fotos und Pläne (die liegen in SharePoint).</div>'+
    '<div class="acts"><button type="button" class="primary" data-ov="backup">Vollsicherung (ZIP)</button><label class="chk" style="margin:0 8px"><input type="checkbox" id="ovAtt" checked><span>mit Anhängen (Dokumente, Raumbilder, Ausschnitte)</span></label></div><div class="help">'+(lb?'Letzte Sicherung: '+new Date(lb).toLocaleString("de-DE"):'Noch keine Sicherung auf diesem Gerät.')+'</div>'+
    '<h3 style="margin:16px 0 6px">Flow-Schlüssel</h3><div class="help">'+(kd==null?'Noch kein Datum gespeichert. Es wird gesetzt, sobald du einen Schlüssel in den Optionen speicherst.':'Der Schlüssel ist seit '+kd+' Tagen im Einsatz. '+(kd>=90?'<b style="color:#B3261E">Bitte erneuern (alle 90 Tage empfohlen).</b>':'Erinnerung nach 90 Tagen.'))+'</div><div class="acts"><button type="button" data-ov="keyDone">Schlüssel wurde erneuert</button></div>';
}
function ovBackup(){
  var files=[], enc=new TextEncoder();
  function add(n,o){ try{ files.push({name:n,data:enc.encode(JSON.stringify(o,null,1))}) }catch(e){} }
  var ls={}; try{ for(var i=0;i<localStorage.length;i++){ var k=localStorage.key(i); if(!k||k.indexOf("bf_")!==0) continue; if(SH_EXCL.test(k)||k.indexOf("bf_ebph|")===0) continue; ls[k]=localStorage.getItem(k) } }catch(e){}
  add("einstellungen_und_projektdaten.json",ls);
  add("info.json",{app:"BauLog "+VERSION,erstellt:new Date().toISOString(),hinweis:"Ohne Flow-Schlüssel, Flow-Adressen und Fotos. Zurückspielen: in BauLog unter Übersicht, Sicherung, Aus Sicherungsdatei wiederherstellen."});
  var withAtt=!$("ovAtt")||$("ovAtt").checked, pre=withAtt?dbAllS("docs").catch(function(){return []}):Promise.resolve([]);
  /* Notizen, Grundrisse und Pläne vollständig (samt Plan- und Hintergrundbildern) direkt aus dem Gerätespeicher, damit sie sich zurückspielen lassen */
  var full=[["notizen.json","notes"],["grundrisse.json","floors"],["plaene_pins.json","plans"]].reduce(function(ch,x){
    return ch.then(function(){ return dbAllS(x[1]).catch(function(){ return [] }) }).then(function(l){ return shPack(l) }).then(function(l){ add(x[0],l) }) },Promise.resolve());
  return full.then(function(){ return pre }).then(function(docs){
    docs.forEach(function(r,i){ if(!r||!r.id) return;
      var nm="anhaenge/"+String(r.id).replace(/[^A-Za-z0-9_-]+/g,"_")+"_"+i+".json";   /* Nummer: „d|…“ und „o|…“ ergäben sonst denselben Dateinamen */
      if(r.pages&&r.pages.length) add(nm,{id:r.id,time:r.time,pages:r.pages});
      else if(r.b64) add(nm,r);   /* abgelegte Originaldatei (PDF) */
    });
    return ovZipOut(files,docs.length);
  });
}
function ovZipOut(files,nAtt){
  var d=new Date(), name="BauLog_Sicherung_"+d.getFullYear()+("0"+(d.getMonth()+1)).slice(-2)+("0"+d.getDate()).slice(-2)+".zip";
  return deliver(makeZip(files),name,"application/zip").then(function(){ store.set("bf_lastbak",Date.now()); toast("Sicherung erstellt: "+name+(nAtt?" (mit "+nAtt+" Anhängen)":"")); if(!$("overview").hidden) ovRender() });
}

/* ---------- Dialog ---------- */
var OV_EXT={};
function ovRender(){
  $("ovTabs").innerHTML=OV_TABS.map(function(t){return '<button type="button" role="tab" data-ovt="'+t[0]+'" aria-selected="'+(ov.tab===t[0])+'">'+t[1]+'</button>'}).join("");
  $("ovBody").innerHTML='<div style="padding:12px">'+(OV_EXT[ov.tab]?OV_EXT[ov.tab]():ov.tab==="dash"?ovDash():ov.tab==="cal"?ovCal():ov.tab==="mg"?ovMg():ov.tab==="rep"?ovRep():ov.tab==="help"?hlTab():ovBak()+(typeof shBox==="function"?shBox():""))+'</div>';
}
function ovOpen(tab){ ov.tab=tab||ov.tab; $("overview").hidden=false; ovRender() }
$("ovBtn").addEventListener("click",function(){ovOpen()});
$("calBtn").addEventListener("click",function(){ ovOpen("cal") });
$("ovClose").addEventListener("click",function(){$("overview").hidden=true});
document.addEventListener("keydown",function(e){ if(e.key==="Escape"&&!$("overview").hidden){ e.stopImmediatePropagation(); $("overview").hidden=true } },true);
$("ovTabs").addEventListener("click",function(e){ var b=e.target.closest("[data-ovt]"); if(!b) return; ov.tab=b.getAttribute("data-ovt"); ovRender() });
$("ovBody").addEventListener("click",function(e){
  var cell=e.target.closest("[data-ovd]"); if(cell&&!e.target.closest("[data-ov]")){ ov.ref=+cell.getAttribute("data-ovd"); ov.view="day"; ovRender(); return }
  var b=e.target.closest("[data-ov]"); if(!b) return; var a=b.getAttribute("data-ov"), pr=S.project;
  if(a==="scope:all"||a==="scope:one"){ ov.scope=a==="scope:all"?"all":"one"; ovRender(); return }
  if(a==="prev"||a==="next"){ var s=a==="next"?1:-1, d=new Date(ov.ref*864e5); ov.ref=ov.view==="day"?ov.ref+s:ov.view==="week"?ov.ref+7*s:ov.view==="agenda"?ov.ref+30*s:ov.view==="year"?Math.round(Date.UTC(d.getUTCFullYear()+s,0,1)/864e5):Math.round(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+s,1)/864e5); ovRender(); return }
  if(a==="heute"){ ov.ref=sdToday(); ovRender(); return }
  if(a.indexOf("view:")===0){ ov.view=a.slice(5); ovRender(); return }
  if(a==="mgCsv"){ deliver(csvBlob([["Nr.","Bereich","Kommentar","Zuständig","Status"]].concat(ovMgRows())),safeName("Maengelliste_"+pr)+".csv","text/csv"); return }
  if(a==="mgPdf"){
    var L=[{t:"Mängel- und Kommentarliste · "+pr,s:14,b:1,g:2}]; ovMgRows().forEach(function(r){ L.push({t:r[0]+". "+r[1],b:1,g:6}); L.push({t:"   "+r[2]}); L.push({t:"   Zuständig: "+(r[3]||"-")+" · Status: "+r[4]}) });
    deliver(rmTextPdf(rmPaginate([L])),safeName("Maengelliste_"+pr)+".pdf","application/pdf").then(function(){toast("Liste erstellt.")}); return;
  }
  if(a==="mgTask"){
    var row=b.closest("[data-pl]"), p=plansOf().filter(function(x){return x.id===row.getAttribute("data-pl")})[0]; if(!p) return;
    var pin=pinsOf(p).filter(function(x){return x.id===row.getAttribute("data-px")})[0]; if(!pin) return;
    var t=tkAdd(pr,{was:(pin.label||"Pin")+": "+(pin.kom||"Markierung prüfen")+" ("+p.name+")",wer:pin.wer||"",bis:""}); toast(t?"Aufgabe angelegt.":"Aufgabe gibt es schon."); return;
  }
  if(a==="weekPdf"){ deliver(rmTextPdf(rmPaginate([ovWeekLines(pr)])),"Wochenbericht_"+safeName(pr)+".pdf","application/pdf").then(function(){toast("Wochenbericht erstellt.")}); return }
  if(a==="backup"){ ovBackup(); return }
  if(a==="keyDone"){ store.set("bf_keydate",Date.now()); toast("Datum gespeichert."); ovRender(); return }
});
$("ovBody").addEventListener("change",function(e){
  var el=e.target;
  if(el.id==="ovMine"){ ov.mine=el.checked; ovRender(); return }
  var f=el.getAttribute&&el.getAttribute("data-mf"); if(!f) return;
  var row=el.closest("[data-pl]"), p=plansOf().filter(function(x){return x.id===row.getAttribute("data-pl")})[0]; if(!p) return;
  var pin=(p.pins||[]).filter(function(x){return x.id===row.getAttribute("data-px")})[0]; if(!pin) return;
  pin[f]=el.value; pin.m=Date.now(); plTouch(p);
});
$("tkMine").addEventListener("change",function(e){ store.set("bf_mine",e.target.checked); tkRender() });

/* ---------- Suche: Räume, Dokumente, Kollegen, Besprechungen, Artikelnummern ---------- */
var ovFindBase=srFind;
srFind=function(q){
  var out=ovFindBase(q), pr=S.project, terms=srNorm(q).split(/\s+/).filter(Boolean); if(!terms.length||!pr) return out;
  function hit(h){h=srNorm(h); return terms.every(function(t){return h.indexOf(t)>=0})}
  var p=pjGet(pr);
  pjLive(p,"rm").forEach(function(r){ if(hit([r.n,r.fl,r.tech,r.bes,r.dev,r.mat,r.ori,r.dmi].join(" "))) out.push({type:"Raum",title:r.n||"Raum",sub:srSnip([r.dev,r.bes,r.tech].filter(Boolean).join(" · ")||r.fl,terms),go:function(){pjOpen("rm")}}) });
  pjLive(p,"dc").forEach(function(d){ if(hit([d.n,d.k,d.nt,d.u].join(" "))) out.push({type:"Dokument",title:d.n||d.k,sub:(d.k||"")+(d.st?" · vorgewählt":""),go:function(){pjOpen("dc")}}) });
  pjLive(p,"cr").concat(pjLive(p,"ppl")).forEach(function(c){ if(hit([c.n,c.f,c.r,c.q,c.reg,c.e,c.t].join(" "))) out.push({type:"Beteiligte/r",title:c.n,sub:[c.r||c.f,c.q,c.t].filter(Boolean).join(" · "),go:function(){pjOpen(c.reg!==undefined||c.q!==undefined?"cr":"ppl")}}) });
  pjLive(p,"bs").forEach(function(b){ var txt=(b.p||[]).map(function(x){return x.t}).join(" "); if(hit([b.ty,b.d,b.tn,txt].join(" "))) out.push({type:"Besprechung",title:(b.ty||"")+" "+rmDe(b.d),sub:srSnip(txt,terms),go:function(){pjOpen("bs")}}) });
  var rows=[]; try{ rows=fvObjRows() }catch(e){}
  rows.forEach(function(o){ if(hit([o.name,o.art,o.mf,o.room,o.fl,o.bm].join(" "))) out.push({type:"Objekt",title:o.name+(o.art?" · "+o.art:""),sub:"Grundriss "+o.fl+(o.room?" · "+o.room:""),go:function(){ $("floors").hidden=false }}) });
  ovPins().forEach(function(o){ if(hit([o.x.kom,o.x.wer].join(" "))) out.push({type:"Mangel",title:o.x.label||"Pin",sub:srSnip(o.x.kom,terms)+" · "+o.p.name,go:function(){ ovOpen("mg") }}) });
  return out;
};

/* ---------- Hinweise beim Öffnen und Schlüssel-Erinnerung ---------- */
function ovHints(){
  var late=0, rl=0, me=ovMe(), mylate=0;
  ovProjects().forEach(function(pr){
    tkList(pr).forEach(function(t){ if(t.status!=="erledigt"&&tkIsoLate(t.bis)){ late++; if(ovHas(t.wer,me)) mylate++ } });
    pjLive(pjGet(pr),"rl").forEach(function(r){ if(r.st==="zur Freigabe"&&r.fr&&r.fr<ovToday()) rl++ });
  });
  var kd=ovKeyDays(), msg=[];
  if(late) msg.push(late+" Aufgabe(n) überfällig"+(me&&mylate?" ("+mylate+" davon bei dir)":""));
  if(rl) msg.push(rl+" Planrückläufer überfällig");
  if(kd!=null&&kd>=90) msg.push("Flow-Schlüssel seit "+kd+" Tagen im Einsatz, bitte erneuern");
  if(msg.length&&store.get("bf_hintday","")!==ovToday()&&(store.set("bf_hintday",ovToday()),true)) toast("Hinweis: "+msg.join(" · ")+".");
}
/* Schlüsseldatum: wird gesetzt, wenn ein neuer Schlüssel gespeichert wird */
function ovKeyHash(k){var h=5381; for(var i=0;i<k.length;i++) h=((h<<5)+h+k.charCodeAt(i))|0; return String(h)}
document.getElementById("cfgSave")&&document.getElementById("cfgSave").addEventListener("click",function(){
  var k=$("cfgKey").value; if(!k) return; var h=ovKeyHash(k); if(store.get("bf_keyh","")!==h){ store.set("bf_keyh",h); store.set("bf_keydate",Date.now()) }
});
(function(){ var c=null; try{c=getCfg()}catch(e){} if(c&&c.key&&!store.get("bf_keydate",0)){ store.set("bf_keyh",ovKeyHash(c.key)); store.set("bf_keydate",Date.now()) } })();
setTimeout(ovHints,2500);

/* ---------- Neues Projekt in Teams anlegen lassen (dritter Flow, optional) ----------
   Gesendet wird: {key, action:"createProject", project, standard, folders:[…], outlook:[…]}. Der Flow legt Kanal-Ordner und Outlook-Ordner an
   und antwortet mit 2xx. Ob dein bestehender Flow genau diese Felder annimmt, hängt von seinem Trigger ab (Anleitung liegt bei). */
var OV_FOLDERS=["01 Projektinfo und Kontakte","02 Planung und Grundrisse","03 Pläne zur Freigabe","04 Fotos Baustelle","05 Protokolle und Besprechungen","06 Aufträge und Lieferscheine","07 Montage und Einsatzbriefe","08 Demontage und Altgeräte","09 Abnahme und Mängel","10 Technik und Netzwerk","99 BauLog-Daten"];
var OV_OUTLOOK=["Kunde","Lieferanten","Gewerke","Intern","Termine und Einladungen"];
function ovNewUrl(){return store.get("bf_nurl","")}
$("cfgNewUrl").value=ovNewUrl();
$("cfgSave").addEventListener("click",function(){
  var u=$("cfgNewUrl").value.trim(); if(u&&!urlAllowed(u)){ showResult("bad","Die Adresse zum Anlegen von Projekten ist nicht erlaubt."); store.del("bf_nurl"); return }
  if(u) store.set("bf_nurl",u); else store.del("bf_nurl");
});
function ovNameOk(n){return n&&n.length<=50&&!/[\\\/:*?"<>|#%~&{}]/.test(n)&&!/^[.\s]|[.\s]$/.test(n)}
function ovNewBox(){
  var on=!!ovNewUrl()&&!$("projNewBox").hidden; $("projNewTeams").hidden=!on;
  if(on&&!$("pnFolders").value) $("pnFolders").value=($("pnStd").value==="leer"?OV_FOLDERS.filter(function(x){return /^(04|99)/.test(x)}):OV_FOLDERS).join("\n");
}
$("projNew").addEventListener("click",function(){ $("pnFolders").value=""; ovNewBox() });
$("pnStd").addEventListener("change",function(){ $("pnFolders").value=""; ovNewBox() });
$("pnGo").addEventListener("click",function(){
  var name=(pendingNew||$("projSearch").value).trim(), cfg=getCfg(), url=ovNewUrl();
  if(!ovNameOk(name)){ $("pnTMsg").textContent="Der Name enthält unerlaubte Zeichen (\\ / : * ? \" < > | # % ~ & { }) oder beginnt/endet mit Punkt oder Leerzeichen, oder ist länger als 50 Zeichen (Grenze von Teams)."; return }
  if(!cfg||!url){ $("pnTMsg").textContent="Adresse oder Schlüssel fehlen in den Optionen."; return }
  var folders=$("pnFolders").value.split(/\n/).map(function(s){return s.trim()}).filter(Boolean).slice(0,60);
  var body={key:cfg.key,action:"createProject",name:name,project:name,standard:$("pnStd").value,folders:folders,fotoOrte:DEFAULT_LOCS,outlook:$("pnOutlook").checked?OV_OUTLOOK:[]};
  $("pnGo").disabled=true; $("pnTMsg").textContent="Wird in Teams angelegt …";
  pnSend(url,body).then(function(r){
    $("pnGo").disabled=false;
    if(r==="auth"){ $("pnTMsg").textContent="Schlüssel abgelehnt."; return }
    if(r==="dup"){ $("pnTMsg").textContent="Das Projekt gibt es in Teams schon. Liste aktualisieren und auswählen."; return }
    if(r==="ok"){ pnDone(name); $("pnTMsg").textContent=""; pendingNew=null; pickProject(name); toast("Projekt „"+name+"“ wurde in Teams angelegt. Unter Projekt → Vorlagen kannst du den Standard anwenden."); return }
    /* kein Netz oder Flow-Fehler: Projekt lokal anlegen, Teams-Ordner wird im Hintergrund nachgeholt */
    var q=pnQueue(); if(!q.some(function(x){return x.name===name})){ q.push({name:name,url:url,body:body}); store.set("bf_pnew",q) }
    $("pnTMsg").textContent=""; pendingNew=null; pickProject(name);
    toast("Projekt „"+name+"“ ist lokal angelegt. Der Teams-Ordner wird automatisch nachgeholt, sobald es klappt. Bis dahin bleiben Fotos und Dateien auf diesem Gerät.");
  });
});
/* Projektanlage in Teams: ok | dup | auth | fail */
function pnSend(url,body){
  var ctrl=new AbortController(), to=setTimeout(function(){ctrl.abort()},120000);
  return fetch(url,{method:"POST",headers:{"Content-Type":"text/plain;charset=UTF-8"},body:JSON.stringify(body),mode:"cors",credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer",signal:ctrl.signal}).then(function(r){
    clearTimeout(to);
    if(r.status===401||r.status===403) return "auth";
    if(r.status===409) return "dup";
    return r.ok?"ok":"fail";
  },function(){ clearTimeout(to); return "fail" });
}
function pnDone(name){
  if(S.plist.indexOf(name)<0){ S.plist.push(name); S.plist.sort(function(a,b){return a.localeCompare(b,"de",{numeric:true,sensitivity:"base"})}); store.set("bf_plist",S.plist) }
  DEFAULT_LOCS.forEach(function(l){ ortQueue(name,l) });
  store.set("bf_pnew",pnQueue().filter(function(x){return x.name!==name}));
}
var pnBusy=false;
/* Warteliste: jedes Projekt wird einzeln versucht, der Grund des letzten Fehlschlags wird gemerkt (it.err) */
var PN_WHY={nourl:"Die Adresse zum Anlegen von Projekten fehlt auf diesem Gerät. Am PC: Optionen → „Code erzeugen und kopieren“, hier „Code übernehmen“.",nocfg:"Adresse oder Schlüssel fehlen in den Optionen.",offline:"Kein Internet.",auth:"Der Schlüssel wurde abgelehnt (passt nicht zum Flow).",fail:"Der Flow hat nicht geantwortet oder meldet einen Fehler. Es wird automatisch weiter versucht.",name:"Der Projektname ist für Teams nicht zulässig (Sonderzeichen oder länger als 50 Zeichen)."};
function pnTry(it){
  var cfg=getCfg();
  it.url=it.url||ovNewUrl();
  if(!ovNameOk(it.name)) return Promise.resolve("name");
  if(!cfg) return Promise.resolve("nocfg");
  if(!it.url) return Promise.resolve("nourl");
  if(!online()) return Promise.resolve("offline");
  it.body.key=cfg.key;
  return pnSend(it.url,it.body);
}
function pnRetry(force){
  var cfg=getCfg(); if(pnBusy||!pnQueue().length) return Promise.resolve(); pnBusy=true;
  var names=pnQueue().map(function(x){return x.name});
  return names.reduce(function(ch,nm){ return ch.then(function(){
    var q=pnQueue(), it=q.filter(function(x){return x.name===nm})[0]; if(!it) return;
    if(!force&&it.next&&it.next>Date.now()) return;
    return pnTry(it).then(function(r){
      q=pnQueue(); it=q.filter(function(x){return x.name===nm})[0]; if(!it) return;   /* inzwischen entfernt */
      if(r==="ok"||r==="dup"){ pnDone(nm); toast("Projekt „"+nm+"“ ist jetzt in Teams angelegt. Wartende Fotos und Dateien werden gesendet."); try{ pump() }catch(e){} return }
      it.err=r; it.n=(it.n||0)+1; it.last=Date.now(); it.next=Date.now()+Math.min(60000*it.n,600000); store.set("bf_pnew",q);
    });
  }) },Promise.resolve()).then(function(){ pnBusy=false; try{ if(typeof renderAll==="function") renderAll(); if(typeof pnWaitRender==="function") pnWaitRender() }catch(e){} },function(){ pnBusy=false });
}
setInterval(function(){ pnRetry() },60000); window.addEventListener("online",function(){ setTimeout(function(){ pnRetry(true) },2000) }); setTimeout(function(){ pnRetry() },6000);
/* Hinweis, wenn das gewählte Projekt noch nicht in der Teams-Projektliste steht */
var ovWarned={};
function ovNotInTeam(){
  if(!S.project||!S.plist||!S.plist.length||S.plist.indexOf(S.project)>=0||ovWarned[S.project]||pnPending(S.project)) return;
  ovWarned[S.project]=1; toast("Das Projekt „"+S.project+"“ ist noch nicht in deiner Teams-Projektliste."+(ovNewUrl()?" Unter „Projekt wählen → Neues Projekt …“ kannst du es in Teams anlegen lassen.":""));
}
var ovRefreshBase=refreshList;
refreshList=function(m){ var r=ovRefreshBase(m); if(r&&r.then) r.then(function(){ setTimeout(ovNotInTeam,400) }); return r };

/* Kalender: nach links/rechts wischen blättert (Tag, Woche oder Monat, je nach Ansicht) */
(function(){
  var sx=0, sy=0, t0=0, on=false, b=$("ovBody"); if(!b) return;
  b.addEventListener("touchstart",function(e){ if(ov.tab!=="cal"||e.touches.length!==1||e.target.closest("input,select,textarea")){on=false;return} on=true; sx=e.touches[0].clientX; sy=e.touches[0].clientY; t0=Date.now() },{passive:true});
  b.addEventListener("touchend",function(e){
    if(!on) return; on=false; var t=e.changedTouches[0], dx=t.clientX-sx, dy=t.clientY-sy;
    if(Date.now()-t0>800||Math.abs(dx)<70||Math.abs(dx)<Math.abs(dy)*2) return;
    var btn=b.querySelector('[data-ov="'+(dx<0?"next":"prev")+'"]'); if(btn) btn.click();
  },{passive:true});
})();
