"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 7.5: Befehlsfeld im Cockpit und Sprache zu Aufgabe.
   Ein Eingabefeld für Kurzbefehle, getippt, diktiert (Mikrofonknopf, wo der Browser es erlaubt) oder per Mikrofon der Tastatur (iPhone/iPad):
     „Aufgabe Lüftungskanal prüfen an Gerd bis Freitag“   → Aufgabe mit Zuständigem und Frist
     „Mangel Behandlung 2 Silikonfuge fehlt bis morgen“   → Mangel (Ort wird aus bekannten Räumen/Orten erkannt)
     „Foto“, „Mängelliste“, „Behinderungsanzeige …“, „QR Räume“, „Tagesabschluss“ → öffnet die jeweilige Funktion
     alles andere (z. B. „rot“, „überfällige Aufgaben“, „Rückrufe“) → Fragen an den Cockpit-Assistenten (nur Lesen).
   Zuerst zeigt die App immer eine Vorschau, angelegt wird erst nach „Anlegen“. Es wird nichts gesendet. Das Diktat läuft, wo vorhanden, über den
   Dienst des Browsers (siehe Hinweis beim Diktieren), nicht über Teams. Schalter: bf_bfoff.  */
(function(){
  if(typeof tkAdd!=="function"||typeof v6Start!=="function") return;
  function off(){ return store.get("bf_bfoff",false)===true }
  var WD={montag:1,dienstag:2,mittwoch:3,donnerstag:4,freitag:5,samstag:6,sonntag:0};
  function iso(d){ return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate()) }
  function addD(n,base){ var d=base?new Date(base):new Date(); d=new Date(d.getFullYear(),d.getMonth(),d.getDate()); d.setDate(d.getDate()+n); return d }
  function nextWd(w,strict){ var d=addD(0), diff=(w-d.getDay()+7)%7; if(strict&&diff===0) diff=7; return addD(diff) }
  /* Frist aus Text: gibt {iso,rest} zurück */
  function dateOf(s){
    var m, t=s, R=function(re){ var x=re.exec(t); if(x) t=(t.slice(0,x.index)+" "+t.slice(x.index+x[0].length)).replace(/\s+/g," ").trim(); return x };
    if((m=R(/\b(?:bis|zum|am|spätestens|fällig)\s+(?:den\s+)?(\d{1,2})\.(\d{1,2})\.?(\d{2,4})?(?=\s|$|[,.])/i))){ var y=m[3]?+m[3]:new Date().getFullYear(); if(y<100) y+=2000; var d=new Date(y,+m[2]-1,+m[1]); if(!m[3]&&d<addD(-1)) d=new Date(y+1,+m[2]-1,+m[1]); return {iso:iso(d),rest:t} }
    if((m=R(/\bin\s+(\d{1,2}|einem|einer|zwei|drei|vier|fünf)\s+(tag|tagen|woche|wochen)\b/i))){ var n={einem:1,einer:1,zwei:2,drei:3,vier:4,"fünf":5}[m[1].toLowerCase()]||+m[1]; return {iso:iso(addD(/woche/i.test(m[2])?7*n:n)),rest:t} }
    if((m=R(/\b(?:bis\s+)?(?:ende|schluss)\s+(?:der\s+)?woche\b/i))) return {iso:iso(nextWd(5)),rest:t};
    if((m=R(/\b(?:bis\s+)?(?:nächste|kommende)\s+woche\b/i))) return {iso:iso(nextWd(1,true)),rest:t};
    if((m=R(/\b(?:bis\s+|am\s+)?(nächsten?|kommenden?)\s+(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)\b/i))) return {iso:iso(nextWd(WD[m[2].toLowerCase()],true)),rest:t};
    if((m=R(/\b(?:bis\s+|am\s+)(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)\b/i))) return {iso:iso(nextWd(WD[m[1].toLowerCase()],false)),rest:t};
    if((m=R(/\b(?:bis\s+)?übermorgen\b/i))) return {iso:iso(addD(2)),rest:t};
    if((m=R(/\b(?:bis\s+)?morgen\b/i))) return {iso:iso(addD(1)),rest:t};
    if((m=R(/\b(?:bis\s+)?heute\b/i))) return {iso:iso(addD(0)),rest:t};
    return {iso:"",rest:t};
  }
  function timeOf(s){
    var t=s, m, st="", en="";
    function cut(x){ t=(t.slice(0,x.index)+" "+t.slice(x.index+x[0].length)).replace(/\s+/g," ").trim() }
    function hh(a,b){ a=+a; b=b?+b:0; if(a>23||b>59) return ""; return pad(a)+":"+pad(b) }
    if((m=/\bvon\s+(\d{1,2})(?:[:.](\d{2}))?\s*(?:uhr)?\s+bis\s+(\d{1,2})(?:[:.](\d{2}))?\s*(?:uhr)?/i.exec(t))){ st=hh(m[1],m[2]); en=hh(m[3],m[4]); cut(m) }
    else if((m=/\b(?:um|ab|gegen)\s+(\d{1,2})(?:[:.](\d{2}))?\s*(?:uhr)?(?=\s|$|[,.])/i.exec(t))||(m=/\b(\d{1,2})[:.](\d{2})\s*uhr\b/i.exec(t))||(m=/\b(\d{1,2})\s*uhr\b/i.exec(t))){ st=hh(m[1],m[2]); cut(m) }
    if(st&&!en&&(m=/\bfür\s+(\d+(?:[,.]\d)?|eine[nr]?|zwei|drei)\s*(stunden?|std\.?|minuten?|min\.?)\b/i.exec(t))){ var n={eine:1,einen:1,einer:1,zwei:2,drei:3}[m[1].toLowerCase()]||parseFloat(m[1].replace(",",".")), mins=/^m/i.test(m[2])?n:n*60, a=st.split(":"), tot=+a[0]*60+ +a[1]+Math.round(mins); if(tot<24*60) en=pad(Math.floor(tot/60))+":"+pad(tot%60); cut(m) }
    if(st&&!en){ var b=st.split(":"), tt=+b[0]*60+ +b[1]+60; en=tt<24*60?pad(Math.floor(tt/60))+":"+pad(tt%60):"23:59" }
    return {s:st,e:en,rest:t};
  }
  function wasOf(s){ return s.replace(/^[\s:,\-–]+|[\s:,\-–]+$/g,"").replace(/\s+/g," ") }
  function werOf(s){
    var m=/\b(?:an|für|fuer|@)\s*(@?[A-ZÄÖÜ][\wäöüß.\-]*(?:\s+[A-ZÄÖÜ][\wäöüß.\-]*)?)(?=\s|$|[,.])/.exec(s); if(!m) return {wer:"",rest:s};
    return {wer:m[1].replace(/^@/,""),rest:(s.slice(0,m.index)+" "+s.slice(m.index+m[0].length)).replace(/\s+/g," ").trim()};
  }
  function projectOf(s){
    var best=null; (tkProjects?tkProjects():(S.plist||[])).forEach(function(n){ if(n&&n.length>=4&&s.toLowerCase().indexOf(n.toLowerCase())>=0&&(!best||n.length>best.length)) best=n });
    if(!best) return {pr:S.project,rest:s,explicit:false};
    var re=new RegExp("(?:\\b(?:im\\s+projekt|im|in|bei|für|fuer|zu)\\s+)?"+best.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"),"i"); return {pr:best,rest:s.replace(re," ").replace(/\s+/g," ").trim(),explicit:true};
  }
  function locOf(pr,s){
    var names=[]; try{ names=allLocs().slice() }catch(e){} try{ rmRooms(pr).forEach(function(r){ if(r.n) names.push(r.n) }) }catch(e){}
    var best=null; names.forEach(function(n){ if(n&&n.length>=2&&s.toLowerCase().indexOf(n.toLowerCase())>=0&&(!best||n.length>best.length)) best=n });
    if(!best) return {lc:"",rest:s};
    var re=new RegExp("(?:\\b(?:im|in|raum|bei)\\s+)?"+best.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"),"i"); return {lc:best,rest:s.replace(re," ").replace(/\s+/g," ").trim()};
  }
  function parse(q){
    var s=String(q||"").trim().replace(/\s+/g," "); if(!s) return null; var low=s.toLowerCase(), m;
    if(/^(foto|kamera|fotografier\w*)\b/.test(low)) return {kind:"foto"};
    if(/^m(ä|ae)ngellist\w*/.test(low)) return {kind:"mgpdf"};
    if(/^(tagesabschluss|abschluss)\b/.test(low)) return {kind:"tag"};
    if(/^qr\b/.test(low)) return {kind:"qr"};
    if((m=/^behinderung\w*\s*(.*)$/i.exec(s))) return {kind:"behind",text:m[1]};
    if((m=/^(montage|anlieferung|lieferung)\b[:,\s\-–]*/i.exec(s))&&window.k2Save){
      var kd=/^m/i.test(m[1])?"mo":"an", tb2=s.slice(m[0].length), pj1=projectOf(tb2); tb2=pj1.rest; var rm2=null, d2="", dd2="";
      var rg=/(\d{1,2})\.(\d{1,2})\.?(\d{4})?\s*(?:bis|-|–)\s*(\d{1,2})\.(\d{1,2})\.?(\d{4})?/.exec(tb2);
      if(rg&&kd==="mo"){ var yy=function(y){ y=y?+y:new Date().getFullYear(); return y<100?y+2000:y }; dd2=iso(new Date(yy(rg[3]),+rg[2]-1,+rg[1])); d2=iso(new Date(yy(rg[6]||rg[3]),+rg[5]-1,+rg[4])); tb2=(tb2.slice(0,rg.index)+" "+tb2.slice(rg.index+rg[0].length)).replace(/\s+/g," ").trim() }
      var lc2=locOf(pj1.pr,tb2); tb2=lc2.rest; try{ rmRooms(pj1.pr).forEach(function(r){ if(lc2.lc&&(r.n||"")===lc2.lc) rm2=r }) }catch(e){}
      var tm2=timeOf(tb2); tb2=tm2.rest; var dt2=dateOf(tb2); tb2=dt2.rest;
      return {kind:"termin",k2:kd,pr:pj1.pr||"",rm:rm2?rm2.id:"",t:(kd==="mo"?"Montage":"Anlieferung")+" – "+(pj1.pr||""),d:dd2||dt2.iso||iso(addD(0)),d2:d2,s:tm2.s,e:kd==="mo"?tm2.e:"",ad:!tm2.s,loc:"",nt:wasOf(tb2).slice(0,300),db:/\b(ich\s+bin\s+dabei|dabei)\b/i.test(s)};
    }
    if((m=/^(?:neue[rn]?\s+)?(termin|besprechung|meeting|treffen|kundentermin|baustellenbesuch|baustellentermin)\b[:,\s\-–]*/i.exec(s))){
      var tb=s.slice(m[0].length), pj0=projectOf(tb), pr0=pj0.pr; tb=pj0.rest; var tm=timeOf(tb); tb=tm.rest; var dd=dateOf(tb); tb=dd.rest; var lo="", ml=/\b(?:in|bei|im)\s+([A-ZÄÖÜ][\wäöüß.\-]*(?:\s+[A-ZÄÖÜ][\wäöüß.\-]*)?)\s*$/.exec(tb); if(ml){ lo=ml[1]; tb=tb.slice(0,ml.index) }
      var gr=wasOf(tb); if(!gr) gr=m[1].charAt(0).toUpperCase()+m[1].slice(1).toLowerCase(); else if(/^(besprechung|meeting)$/i.test(m[1])&&!/besprechung|meeting/i.test(gr)) gr=m[1].charAt(0).toUpperCase()+m[1].slice(1).toLowerCase()+" "+gr;
      var art=/^kundentermin/i.test(m[1])?"kd":/^baustellen/i.test(m[1])?"bb":/^(besprechung|meeting)$/i.test(m[1])?"me":""; if(art&&window.k2Art&&k2Art[art]&&gr.toLowerCase()===m[1].toLowerCase()) gr=k2Art[art][0]+(pr0?" – "+pr0:"");
      return {kind:"termin",a:art,pr:pr0,t:gr.slice(0,200),d:dd.iso||iso(addD(0)),s:tm.s,e:tm.e,ad:!tm.s,loc:lo,meet:/^(besprechung|meeting)$/i.test(m[1])};
    }
    var kind=null, body=s;
    if((m=/^(?:bitte\s+)?(?:neue[nr]?\s+|lege\s+(?:eine[ns]?\s+)?)?(aufgabe|todo|to-do|erinnerung|erinnere\s+mich(?:\s+(?:daran|an))?|mangel|mängel)\b[:,\s\-–]*/i.exec(s))){ kind=/mangel|mängel/i.test(m[1])?"mangel":"task"; body=s.slice(m[0].length) }
    if(!kind) return {kind:"ask",text:s};
    var pj=projectOf(body), pr=pj.pr; body=pj.rest;
    var dt=dateOf(body); body=dt.rest; var w=werOf(body); body=w.rest; var lc="";
    if(kind==="mangel"){ var lo=locOf(pr,body); lc=lo.lc; body=lo.rest }
    var was=wasOf(body); if(!was&&kind==="mangel") was="siehe Foto"; if(!was) return {kind:"leer",text:s};
    return {kind:kind,pr:pr,was:(kind==="mangel"?"Mangel "+(lc?lc+": ":"")+was:was).slice(0,300),wer:w.wer,bis:dt.iso,lc:lc,explicit:pj.explicit};
  }
  var st={prev:null,msg:"",art:""};
  var ARTS=[["","Art: automatisch"],["task","Aufgabe"],["term","Termin"],["mo","Montage"],["an","Anlieferung"],["dem","Demontage"],["mangel","Mangel"],["note","Notiz"]];
  function fmtD(i){ if(!i) return "ohne Frist"; var p=i.split("-"); return p[2]+"."+p[1]+"."+p[0] }
  function html(){
    var mic=dictClass(); var h='<section class="cp-card cp-wide" id="bfX"><h2>Befehl</h2>'
      +'<div class="row" style="gap:6px;align-items:stretch"><input id="bfQ" name="bf_befehl_zeile" readonly type="text" maxlength="400" autocomplete="off" data-lpignore="true" data-form-type="other" spellcheck="false" placeholder="z. B. Aufgabe Lüftung prüfen an Gerd bis Freitag" style="flex:1;min-height:46px;font:inherit">'
      +(window.ftParse?'<select id="bfArt" aria-label="Art des Eintrags" style="min-height:46px;font:inherit;max-width:150px">'+ARTS.map(function(a){ return '<option value="'+a[0]+'"'+(st.art===a[0]?' selected':'')+'>'+a[1]+'</option>' }).join("")+'</select>':'')
      +(mic?'<button type="button" id="bfMic" class="small" aria-label="Diktieren">Diktieren</button>':'')
      +'<button type="button" class="small primary" data-bf="go">OK</button></div>'
      +(mic?'':'<div class="sub" style="margin-top:4px">Tipp: Auf iPhone und iPad das Mikrofon der Tastatur zum Sprechen nutzen.</div>');
    if(st.prev&&st.prev.kind==="termin"){ var q=st.prev; h+='<div class="help" style="margin-top:8px"><b>Termin eintragen?</b><div>'+esc(q.t)+'</div><div class="sub">'+esc(fmtD(q.d))+(q.d2?" bis "+esc(fmtD(q.d2)):"")+(q.ad?" · ganztägig":" · "+esc(q.s)+"–"+esc(q.e))+(q.loc?" · "+esc(q.loc):"")+'</div><div class="row" style="gap:8px;margin-top:6px;flex-wrap:wrap"><button type="button" class="small primary" data-bf="ok">Eintragen</button>'+(q.meet?'<button type="button" class="small" data-bf="meet">In Outlook als Besprechung öffnen</button>':'')+'<button type="button" class="small" data-bf="no">Verwerfen</button></div></div>' }
    else if(st.prev){ var p=st.prev; h+='<div class="help" style="margin-top:8px"><b>'+(p.kind==="mangel"?"Mangel anlegen?":"Aufgabe anlegen?")+'</b><div>'+esc(p.was)+'</div><div class="sub">Projekt: '+esc(p.pr||"–")+' · Zuständig: '+esc(p.wer||"niemand")+' · Frist: '+esc(fmtD(p.bis))+'</div><div class="row" style="gap:8px;margin-top:6px"><button type="button" class="small primary" data-bf="ok">Anlegen</button><button type="button" class="small" data-bf="no">Verwerfen</button></div></div>' }
    if(st.msg) h+='<div class="sub" style="margin-top:6px">'+esc(st.msg)+'</div>';
    h+='<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px"><button type="button" class="small" data-bf="mg">Mängelliste (PDF)</button><button type="button" class="small" data-bf="bd">Behinderungsanzeige</button><button type="button" class="small" data-bf="qr">QR-Etiketten</button>'
      +'<label style="display:flex;align-items:center;gap:6px;font-size:14px"><input type="checkbox" id="bfSq"'+(store.get("bf_sqoff",false)===true?"":" checked")+'> Foto-Schnellmodus</label></div></section>';
    return h;
  }
  function paint(keep){
    var el=document.getElementById("startView"), old=document.getElementById("bfX");
    if(off()||!el||!window.v6on||!v6on()||v6.view!=="start"){ if(old&&off()) old.remove(); return }
    var q=old&&document.getElementById("bfQ")?document.getElementById("bfQ").value:"", foc=document.activeElement&&document.activeElement.id==="bfQ";
    var n=document.createElement("div"); n.innerHTML=html(); var nx=n.firstChild; if(keep) nx.querySelector("#bfQ").value=q;
    if(old) old.replaceWith(nx); else { var anchor=document.getElementById("asX")||document.getElementById("cpX"); el.insertBefore(nx,anchor||el.firstChild) }
    if(foc&&keep) document.getElementById("bfQ").focus();
    setTimeout(guard,60); setTimeout(guard,900);
    try{ if(window.ftDecorate) window.ftDecorate() }catch(e){}
  }
  /* Schutz: Eine Flow-Adresse (mit Signatur) darf nie im Befehlsfeld stehen (Browser-Autofill oder versehentliches Einfügen). Schalter bf_bguardoff=1. */
  function urlLike(v){ return /^\s*https?:\/\/\S+/i.test(v||"")&&/(sig=|powerplatform|logic\.azure|workflows\/)/i.test(v) }
  function guard(){
    try{ if(store.get("bf_bguardoff",false)===true) return }catch(e){}
    var i=document.getElementById("bfQ"); if(!i||!urlLike(i.value)) return;
    i.value=""; st.msg="Eine Flow-Adresse gehört nur in die Einstellungen, nicht ins Befehlsfeld. Das Feld wurde geleert."; paint(true);
  }
  document.addEventListener("input",function(e){ if(e.target&&e.target.id==="bfQ") guard() });
  /* Passwort-Manager/Autofill füllen schreibgeschützte Felder nicht: erst beim Antippen beschreibbar machen; zusätzlich alle 3 s prüfen, solange das Feld sichtbar ist */
  function unlock(e){ var t=e.target; if(t&&t.id==="bfQ"&&t.hasAttribute("readonly")) t.removeAttribute("readonly") }
  document.addEventListener("focusin",unlock); document.addEventListener("pointerdown",unlock,true); document.addEventListener("touchstart",unlock,true);
  setInterval(function(){ if(!document.hidden&&document.getElementById("bfQ")) guard() },3000);
  function run(){
    guard(); var inp=document.getElementById("bfQ"), q=inp&&inp.value; var p=parse(q); st.msg=""; st.prev=null;
    if(!p){ paint(true); return }
    if(p.kind==="foto"){ var c=document.getElementById("cam"); if(!S.project) st.msg="Wähle zuerst ein Projekt."; else { v6Go&&v6Go("fotos"); if(c) c.click() } }
    else if(p.kind==="mgpdf"){ if(window.mgPdf) mgPdf(S.project).then(function(f){ return deliver(f.b,f.n,"application/pdf") },function(e){ toast(e.message||"Nicht möglich") }); else st.msg="Mängelfunktion nicht verfügbar." }
    else if(p.kind==="tag"){ var t=document.querySelector('#taX [data-ta="sum"]'); if(t) t.click(); else st.msg="Tagesabschluss nicht verfügbar." }
    else if(p.kind==="qr"){ if(window.rqOpen) rqOpen(); else st.msg="QR-Etiketten nicht verfügbar." }
    else if(p.kind==="behind"){ if(window.bhOpen) bhOpen(p.text); else st.msg="Behinderungsanzeige nicht verfügbar." }
    else if(p.kind==="leer") st.msg="Es fehlt der Text der Aufgabe."
    else if(p.kind==="termin"){ if(!window.k2Save) st.msg="Termine sind nicht verfügbar."; else st.prev=p }
    else if(p.kind==="task"||p.kind==="mangel"){ if(!p.pr){ st.msg="Wähle zuerst ein Projekt." } else st.prev=p }
    else if(p.kind==="ask"){ var a=document.getElementById("asQ"), g=document.querySelector('#asX [data-as="go"]'); if(a&&g){ a.value=p.text; g.click(); st.msg="Antwort im Assistenten darunter." } else st.msg="Nicht verstanden. Beginne mit „Aufgabe“ oder „Mangel“." }
    paint(true);
  }
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("#bfX [data-bf]"); if(!b) return; var a=b.getAttribute("data-bf");
    if(a==="go") run();
    else if(a==="no"){ st.prev=null; st.msg=""; paint(true) }
    else if((a==="ok"||a==="meet")&&st.prev&&st.prev.kind==="termin"){ var q=st.prev; var o={t:q.t,d:q.d,s:q.s,e:q.e,ad:q.ad,c:"gruen",loc:q.loc,pr:q.pr||"",nt:q.nt||""}; if(q.a&&window.k2Art&&k2Art[q.a]&&!store.get("bf_k2artoff",false)){ o.a=q.a; o.c={kd:"lila",bb:"blau",me:"grau"}[q.a]||o.c } if(q.k2){ o.k=q.k2; o.rm=q.rm||""; o.d2=q.d2||""; o.db=!!q.db; if(!o.pr) return toast("Bitte ein Projekt nennen oder wählen.") }
      if(a==="meet"){ o.id="n"; window.open(k2Link(o),"_blank","noopener"); return }
      var sv=k2Save(o); st.prev=null; st.msg="Termin eingetragen: "+q.t; var i2=document.getElementById("bfQ"); if(i2) i2.value=""; paint(true); try{ k2Push() }catch(x){} }
    else if(a==="ok"&&st.prev){ var p=st.prev; st.prev=null; var t=tkAdd(p.pr,{was:p.was,wer:p.wer,bis:p.bis,src:"app"});
      if(t&&p.kind==="mangel") tkUpdate(p.pr,t.id,{mg:1,lc:p.lc});
      st.msg=t&&Date.now()-t.m<5000?(p.kind==="mangel"?"Mangel angelegt.":"Aufgabe angelegt."):"Gibt es schon (gleicher Text und Zuständiger).";
      var i=document.getElementById("bfQ"); if(i) i.value=""; paint(true); try{ v6Pills() }catch(x){} }
    else if(a==="mg"){ document.getElementById("bfQ").value="Mängelliste"; run() }
    else if(a==="bd"){ if(window.bhOpen) bhOpen(""); else toast("Nicht verfügbar") }
    else if(a==="qr"){ if(window.rqOpen) rqOpen(); else toast("Nicht verfügbar") }
  });
  document.addEventListener("change",function(e){ if(e.target&&e.target.id==="bfArt") st.art=e.target.value; if(e.target&&e.target.id==="bfSq") store.set("bf_sqoff",!e.target.checked) });
  document.addEventListener("keydown",function(e){ if(e.key==="Enter"&&e.target&&e.target.id==="bfQ"){ e.preventDefault(); run() } });
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("#bfMic"); if(!b) return; e.preventDefault(); e.stopPropagation(); var i=document.getElementById("bfQ"); if(i) dictToggle(b,i,function(m){ st.msg=m; var h=document.querySelector("#bfX .sub.bfm"); if(!h){ h=document.createElement("div"); h.className="sub bfm"; h.style.marginTop="6px"; document.getElementById("bfX").appendChild(h) } h.textContent=m });
  },true);
  var o6=window.v6Start; window.v6Start=v6Start=function(){ var r=o6.apply(this,arguments); setTimeout(function(){ try{ paint(true) }catch(e){} },0); return r };
  setTimeout(function(){ try{ paint(false) }catch(e){} },1150);
  window.bfParse=parse; window.bfDate=dateOf; window.bfArtReset=function(){ st.art=""; var a=document.getElementById("bfArt"); if(a) a.value="" };
  window.bfH={projectOf:projectOf,locOf:locOf,timeOf:timeOf,werOf:werOf,wasOf:wasOf,dateOf:dateOf,iso:iso,addD:addD};   /* Hilfen für freitext.js */
})();
