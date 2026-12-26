"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 7.6: Eigene Termine und Outlook im BauLog-Kalender.
   1) Eigene Termine: Grund, Datum, Uhrzeit (oder ganztägig), Farbe, Ort, Projekt, Notiz. Sie erscheinen im Reiter „Kalender“. Mit dem erweiterten Kalender-Flow
      (Version 2, siehe Flow_Kalender_v2.md) landen sie automatisch im Outlook-Kalender „BauLog“ mit Farbkategorie „BauLog Blau/Grün/…“.
   2) Outlook lesen: Der Flow liefert die Termine des Hauptkalenders (und des Kalenders „BauLog“). Sie werden im Kalender angezeigt und nach Regeln sortiert:
      Henry Schein (Montagen), Schreiner/Möbel, Gewerke (standardmäßig ausgeblendet), Sonstige. Die Regeln (Stichwörter) lassen sich ändern.
   3) Besprechung: „In Outlook öffnen“ öffnet das Outlook-Formular mit Betreff, Datum, Uhrzeit, Ort und Text vorausgefüllt (Teilnehmer trägst du dort ein),
      alternativ eine .ics-Datei.
   Datenschutz: Termine aus Outlook und eigene Termine bleiben auf diesem Gerät und im Outlook-Konto. Sie gehen NIE in Projektdaten oder Teams-Projektordner.
   Private/vertrauliche Outlook-Termine werden nur als „Privat“ ohne Titel angezeigt. Ohne Flow Version 2 funktionieren eigene Termine lokal weiter.
   Schalter: bf_k2off. */
(function(){
  if(typeof ovEvents!=="function"||typeof ovCal!=="function"||typeof kalPost!=="function") return;
  function off(){ return store.get("bf_k2off",false)===true }
  var COL={blau:["#2563EB","BauLog Blau"],gruen:["#1E7B4B","BauLog Grün"],rot:["#B3261E","BauLog Rot"],orange:["#B4600A","BauLog Orange"],lila:["#7B3FA0","BauLog Lila"],grau:["#667085","BauLog Grau"]};
  /* M16: Terminarten für eigene Termine (Feld a) und Geräteliste (Feld gt) bei Montage/Anlieferung. Schalter bf_k2artoff=true blendet die Zusätze aus. */
  var ART={kd:["Kundentermin","\uD83D\uDC64 ","lila","Kundentermine","#7B3FA0"],bb:["Baustellenbesuch","\uD83C\uDFD7 ","blau","Baustellenbesuche","#2563EB"],me:["Meeting","\uD83D\uDC65 ","grau","Meetings","#667085"]};
  function artOff(){ return store.get("bf_k2artoff",false)===true }
  function gtShort(t){ var l=String(t||"").split(/\r?\n|;/).map(function(x){ return x.trim() }).filter(Boolean); return l.length?(l.length<=2?l.join(", "):l.slice(0,2).join(", ")+" +"+(l.length-2)):"" }
  var DEF=[{n:"Henry Schein",c:"#D97706",kw:"henry schein,schein,montage"},{n:"Schreiner / Möbel",c:"#8A5A00",kw:"schreiner,tischler,möbel,moebel,küche"},{n:"Gewerke",c:"#667085",kw:"elektro,sanitär,trockenbau,maler,fliesen,boden,estrich,lüftung,heizung,gewerk,bauleit",hid:true}];
  function rules(){ var r=store.get("bf_calrules",null); r=Array.isArray(r)&&r.length?r:DEF; return r.map(function(x){ return x.n==="Henry Schein"&&x.c==="#0B6E4F"?Object.assign({},x,{c:"#D97706"}):x }) }
  function hidden(){ var h=store.get("bf_calhid",null); if(h&&typeof h==="object") return h; var o={}; DEF.forEach(function(d){ if(d.hid) o[d.n]=1 }); return o }
  function own(){ var l=store.get("bf_ownev",[]); return Array.isArray(l)?l:[] }
  function ownPut(l){ store.set("bf_ownev",l) }
  function cache(){ var c=store.get("bf_olcache",null); return c&&Array.isArray(c.ev)?c:{ev:[],t:0,v2:false} }
  var K={msg:"",busy:false,lastErr:0};
  function rdUrl(){ var u=store.get("bf_calrdurl",""); return (typeof u==="string"&&/^https:\/\//.test(u))?u:"" }
  function rdOn(){ var c=getCfg(); return !!(rdUrl()&&c&&c.key&&online()) }
  function rdPost(b){ var c=getCfg(); b.key=c.key;
    return fetch(rdUrl(),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(b)}).then(function(r){ return r.text().then(function(t){ var j=null; try{ j=JSON.parse(t) }catch(e){} return {s:r.status,j:j} }) }) }
  function locIso(x){ var d=new Date(String(x).slice(0,19)+"Z"); if(isNaN(d)) return String(x).slice(0,19); return d.getFullYear()+"-"+pad2(d.getMonth()+1)+"-"+pad2(d.getDate())+"T"+pad2(d.getHours())+":"+pad2(d.getMinutes())+":00" }
  /* Rohtermin aus Outlook (Flow Version 2) in das schlanke BauLog-Format bringen. Nur nötige Felder, kein Text und keine Teilnehmer. */
  function norm(e,cal){
    if(e&&e.subject!==undefined&&e.start&&typeof e.start==="string"&&e.allDay!==undefined&&e.isAllDay===undefined) return e; /* schon schlank */
    var ad=!!e.isAllDay, st=ad?String(e.start).slice(0,10)+"T00:00:00":locIso(e.start), en=ad?String(e.end).slice(0,10)+"T00:00:00":locIso(e.end);
    var m=/\[BL:own:([\w-]{3,24})\]/.exec(String(e.body||e.bodyPreview||"")), org=e.organizer; if(org&&typeof org==="object") org=(org.emailAddress&&org.emailAddress.name)||"";
    var loc=e.location; if(loc&&typeof loc==="object") loc=loc.displayName||"";
    return {id:String(e.id||""),cal:cal,subject:String(e.subject||""),start:st,end:en,allDay:ad,location:String(loc||""),organizer:String(org||""),categories:Array.isArray(e.categories)?e.categories.join(";"):String(e.categories||""),sensitivity:String(e.sensitivity||""),cancelled:!!e.isCancelled,bodyPreview:m?"[BL:own:"+m[1]+"]":""};
  }
  function pad2(n){ return (n<10?"0":"")+n }
  function nid(){ return "o"+Date.now().toString(36)+Math.random().toString(36).slice(2,5) }
  function cat(e){ var s=((e.subject||"")+" "+(e.location||"")+" "+(e.organizer||"")).toLowerCase(), r=rules();
    for(var i=0;i<r.length;i++){ var kws=String(r[i].kw||"").split(",").map(function(x){ return x.trim().toLowerCase() }).filter(Boolean); for(var j=0;j<kws.length;j++) if(s.indexOf(kws[j])>=0) return r[i] }
    return {n:"Sonstige Outlook-Termine",c:"#475569"} }
  function ymd(s){ return String(s||"").slice(0,10) } function hm(s){ return String(s||"").slice(11,16) }
  /* ---------- Ereignisse in den Kalender einspeisen ---------- */
  var oE=window.ovEvents; window.ovEvents=ovEvents=function(){
    var ev=oE.apply(this,arguments); if(off()) return ev; var hid=hidden();
    function add(n,o){ if(isNaN(n)||hid[o.cat]) return; (ev[n]=ev[n]||[]).push(o) }
    ["Terminplan","Aufgaben","Montage (Räume)"]; /* Kategorien der BauLog-Einträge */
    Object.keys(ev).forEach(function(k){ ev[k]=ev[k].filter(function(e){ var c=e.k==="tk"?"Aufgaben":e.k==="rm"?"Montage (Räume)":"Terminplan"; e.cat=c; return !hid[c] }) });
    own().forEach(function(o){ if(o.del) return; var c=COL[o.c]||COL.blau, a=sdNum(o.d), z=o.d2?sdNum(o.d2):a, ic=o.k==="mo"?"\uD83D\uDD27 ":o.k==="an"?"\uD83D\uDE9A ":((!o.k&&o.a&&ART[o.a]&&!artOff())?ART[o.a][1]:""), ct=o.k?"Montage / Anlieferung":((!o.k&&o.a&&ART[o.a]&&!artOff())?ART[o.a][3]:"Eigene"); if(isNaN(z)||z<a) z=a;
      if(o.k==="mo"&&o.rm&&o.rn){ var dd=sdNum(o.d); if(ev[dd]) ev[dd]=ev[dd].filter(function(e){ return !(e.k==="rm"&&e.pr===o.pr&&e.t==="Montagestart "+o.rn) }) }
      for(var n=a;n<=z&&n-a<60;n++) add(n,{t:(o.ad||n!==a?"":o.s+" ")+ic+o.t,pr:o.pr||"",c:c[0],k:"own",oe:o.id,tm:o.ad||n!==a?"":o.s,cat:ct}) });
    var me2="", prc={}; try{ me2=ovMe() }catch(e){}
    Object.keys(ev).forEach(function(k){ ev[k].forEach(function(e){ if(e.k!=="rm"||!e.pr) return; var nm=String(e.t).replace(/^(Montage|Demontage)start /,""), r=null;
      try{ if(!prc[e.pr]) prc[e.pr]=pjLive(pjGet(e.pr),"rm"); r=prc[e.pr].filter(function(x){ return (x.n||"")===nm })[0] }catch(x){}
      e.c=(r&&me2&&ovHas(r.tech,me2))?COL.gruen[0]:COL.orange[0] }) });
    var oc=cache(), seen={}; (oc.ev||[]).forEach(function(e){
      if(e.cancelled||seen[e.id]) return; seen[e.id]=1; if(/\[BL:own:/.test(e.bodyPreview||"")) return; if(e.cal==="baulog"&&planOl()[e.id]) return;
      var priv=/private|confidential/i.test(e.sensitivity||""), c=priv?{n:"Sonstige Outlook-Termine",c:"#475569"}:cat(e), s=sdNum(ymd(e.start)), en=sdNum(ymd(e.end)); if(isNaN(s)) return;
      if(e.allDay) en=en-1; if(isNaN(en)||en<s) en=s; var tm=e.allDay?"":hm(e.start);
      for(var n=s;n<=en&&n-s<60;n++) add(n,{t:(tm&&n===s?tm+" ":"")+(priv?"Privat":(e.subject||"(ohne Betreff)")),pr:"Outlook",c:c.c,k:"ol",tm:n===s?tm:"",cat:c.n});
    });
    Object.keys(ev).forEach(function(k){ ev[k].sort(function(a,b){ return (a.tm?0:1)-(b.tm?0:1)||String(a.tm||"").localeCompare(String(b.tm||"")) }) });
    return ev;
  };
  function planOl(){ var m={}; try{ (S.plist||[]).forEach(function(pr){ var o=schGet(pr).ol||{}; Object.keys(o).forEach(function(k){ if(o[k]&&o[k].id) m[o[k].id]=1 }) }) }catch(e){} return m }
  /* 9.7: in der engen Monatsansicht steht vorn das Projekt, sonst sind gleiche Aufgaben nicht zu unterscheiden */
  function a9short(e){
    var t=String(e.t), pr=e.pr&&e.pr!=="Outlook"?String(e.pr).split("/").pop():""; if(!pr||t.indexOf(pr)>=0) return t;
    var m=/^(\d\d:\d\d )?(?:Aufgabe: )?([\s\S]*)$/.exec(t); return (m[1]||"")+pr+": "+m[2];
  }
  window.ovDayHtml=ovDayHtml=function(n,ev,full){
    var hol=sdHolName(n), l=ev[n]||[];
    return (hol?'<div class="ovhol">'+esc(hol)+'</div>':'')+l.slice(0,full?99:3).map(function(e){ var ib=!e.oe&&/^(vg|ms|rm|ol)$/.test(e.k||"");
      return '<div class="ove" style="border-left:3px solid '+esc(e.c)+(e.oe||ib?";cursor:pointer":"")+'" title="'+esc(e.pr)+'"'+(e.oe?' data-oe="'+esc(e.oe)+'"':"")+(ib?' data-ibd="'+esc(sdStr(n))+'" data-ibt="'+esc(String(e.t).replace(/^\d\d:\d\d /,""))+'" data-ibp="'+esc(e.pr==="Outlook"?"":(e.pr||""))+'" data-ibm="'+esc(e.tm||"")+'"':"")+'>'+esc(full?e.t+(e.pr?' · '+e.pr:''):a9short(e))+'</div>' }).join("")+(!full&&l.length>3?'<div class="ovmore">+'+(l.length-3)+'</div>':'');
  };
  /* ---------- Werkzeugleiste ---------- */
  var oC=window.ovCal; window.ovCal=ovCal=function(){
    var h=oC.apply(this,arguments); if(off()) return h; setTimeout(function(){ refresh(false) },50);
    var hid=hidden(), cats=["Eigene","Henry Schein","Schreiner / Möbel","Gewerke","Sonstige Outlook-Termine","Terminplan","Aufgaben","Montage (Räume)"];
    var rs=rules().map(function(r){ return r.n }); cats=["Eigene"].concat(artOff()?[]:["Kundentermine","Baustellenbesuche","Meetings"],["Montage / Anlieferung"],rs,["Sonstige Outlook-Termine","Terminplan","Aufgaben","Montage (Räume)"]).filter(function(c,i,a){ return a.indexOf(c)===i });
    var bar='<div id="k2Bar" style="margin:0 0 10px"><div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:6px"><button type="button" class="small primary" data-k2="new">+ Termin</button><button type="button" class="small" data-k2="sync">Outlook aktualisieren</button><button type="button" class="small" data-k2="rules">Regeln</button></div>'
      +'<div class="row" style="gap:10px;flex-wrap:wrap;font-size:14px">'+cats.map(function(c){ var col=c==="Eigene"?"#1E7B4B":c==="Kundentermine"?"#7B3FA0":c==="Baustellenbesuche"?"#2563EB":c==="Meetings"?"#667085":c==="Montage / Anlieferung"?"#B4600A":(rules().filter(function(r){ return r.n===c })[0]||{}).c||"#667085"; return '<label style="display:flex;align-items:center;gap:4px"><input type="checkbox" data-k2f="'+esc(c)+'"'+(hid[c]?"":" checked")+'><i style="width:10px;height:10px;border-radius:3px;background:'+esc(col)+';display:inline-block"></i>'+esc(c)+'</label>' }).join("")+'</div>'
      +'<div class="sub" id="k2Msg" style="margin-top:4px">'+esc(K.msg||statusText())+'</div></div>';
    return bar+h;
  };
  function statusText(){ var c=cache(); if(!rdOn()) return "Outlook nicht verbunden: Adresse des Lese-Flows unter „Regeln“ eintragen."; if(!c.t) return "Outlook-Termine werden geladen …"; if(!c.v2) return "Outlook lesen nicht möglich. Adresse des Lese-Flows prüfen („Regeln“)."; var d=new Date(c.t); return "Outlook gelesen: "+c.ev.length+" Termine, Stand "+pad2(d.getHours())+":"+pad2(d.getMinutes())+"." }
  function rerender(){ try{ var o=document.getElementById("overview"); if(o&&!o.hidden&&ov.tab==="cal") ovRender() }catch(e){} }
  /* ---------- Outlook lesen / eigene Termine schreiben ---------- */
  function payload(o){
    var c=COL[o.c]||COL.blau, st=o.ad?o.d+"T00:00:00":o.d+"T"+o.s+":00", en, d2=o.d2&&o.d2>=o.d?o.d2:o.d;
    if(o.ad) en=sdStr(sdNum(d2)+1)+"T00:00:00"; else en=d2+"T"+(o.e&&(d2>o.d||o.e>o.s)?o.e:pad2(Math.min(23,+o.s.slice(0,2)+1))+o.s.slice(2))+":00";
    var body=[]; if(o.k==="mo") body.push("Art: Montage"); if(o.k==="an") body.push("Art: Anlieferung"); if(!o.k&&o.a&&ART[o.a]) body.push("Art: "+ART[o.a][0]); if(o.k&&o.gt) body.push("Geräte: "+String(o.gt).replace(/\r?\n/g,", ").slice(0,300)); if(o.pr) body.push("Projekt: "+o.pr); if(o.rn) body.push("Raum: "+o.rn); if(o.nt) body.push(String(o.nt).slice(0,500)); body.push("[BL:own:"+o.id+"]");
    return {subject:o.t,start:st,end:en,allDay:!!o.ad,location:String(o.loc||"").slice(0,200),categories:c[1],tz:"Europe/Berlin",body:body.map(function(l){ return esc(l) }).join("<br>")};
  }
  function push(){
    if(!kalOn()) return Promise.resolve(0); var l=own(), n=0;
    return l.reduce(function(ch,o){ return ch.then(function(){
      if(o.del){ if(o.ol&&o.ol.id&&!o.ol.x) return kalPost({op:"delete",id:o.ol.id}).then(function(r){ if(r.s===200||r.s===404){ o.ol.x=1; n++ } }); return }
      var pl=payload(o), h=shHash(JSON.stringify(pl)); if(o.ol&&o.ol.id&&o.ol.h===h) return;
      var b=Object.assign({op:o.ol&&o.ol.id?"update":"create",id:(o.ol&&o.ol.id)||""},pl);
      return kalPost(b).then(function(r){ if(b.op==="update"&&r.s!==200){ b.op="create"; return kalPost(b) } return r }).then(function(r){ if(r.s===200){ o.ol={id:(r.j&&r.j.id)||(o.ol&&o.ol.id)||"",h:h}; n++ } });
    }) },Promise.resolve()).catch(function(){}).then(function(){ ownPut(l.filter(function(o){ return !(o.del&&o.ol&&o.ol.x) })); return n });
  }
  function refresh(force){
    if(off()||K.busy||!rdOn()) return Promise.resolve(); var c=cache();
    if(!force&&Date.now()-(c.t||0)<600000) return Promise.resolve(); if(!force&&!c.v2&&Date.now()-K.lastErr<1800000&&c.t) return Promise.resolve();
    K.busy=true; var today=sdToday(), from=sdStr(today-14), to=sdStr(today+150);
    return rdPost({op:"list",from:from,to:to}).then(function(r){
      var J=r.j, raw=null; if(r.s===200&&J){ if(Array.isArray(J.events)) raw=J.events.map(function(e){ return norm(e,e.cal==="baulog"?"baulog":"main") }); else if(Array.isArray(J.main)||Array.isArray(J.baulog)) raw=(J.main||[]).map(function(e){ return norm(e,"main") }).concat((J.baulog||[]).map(function(e){ return norm(e,"baulog") })) }
      if(raw){ var ev=raw.slice(0,1500).map(function(e){ return {id:e.id.slice(0,300),cal:e.cal,subject:e.subject.slice(0,200),start:e.start,end:e.end,allDay:e.allDay,location:e.location.slice(0,120),organizer:e.organizer.slice(0,120),categories:e.categories.slice(0,120),sensitivity:e.sensitivity.slice(0,20),cancelled:e.cancelled,bodyPreview:e.bodyPreview} });
        store.set("bf_olcache",{t:Date.now(),v2:true,from:from,to:to,ev:ev}); K.msg=""; sync2own(ev,from,to); return push() }
      K.lastErr=Date.now(); var cc=cache(); cc.t=Date.now(); cc.v2=false; store.set("bf_olcache",cc); K.msg="Outlook lesen nicht möglich (Antwort "+r.s+"). Adresse des Lese-Flows prüfen („Regeln“)."; return 0;
    }).catch(function(){ K.lastErr=Date.now(); K.msg="Outlook nicht erreichbar."; }).then(function(){ K.busy=false; rerender() });
  }
  /* Eigene Termine von anderen Geräten übernehmen, in Outlook gelöschte entfernen */
  function sync2own(ev,from,to){
    var l=own(), byOl={}, ids={}; l.forEach(function(o){ ids[o.id]=o; if(o.ol&&o.ol.id) byOl[o.ol.id]=o }); var ch=false;
    ev.forEach(function(e){ var m=/\[BL:own:([\w-]{3,24})\]/.exec(e.bodyPreview||""); if(!m||e.cancelled) return; var id=m[1];
      if(ids[id]||byOl[e.id]) return; var cn=Object.keys(COL).filter(function(k){ return e.categories.indexOf(COL[k][1])>=0 })[0]||"blau";
      l.push({id:id,t:e.subject,d:ymd(e.start),s:e.allDay?"":hm(e.start),e:e.allDay?"":hm(e.end),ad:e.allDay,c:cn,loc:e.location,pr:"",nt:"",m:Date.now(),ol:{id:e.id,h:""}}); ch=true });
    var live={}; ev.forEach(function(e){ live[e.id]=1 });
    l.forEach(function(o){ if(!o.del&&o.ol&&o.ol.id&&!live[o.ol.id]&&o.d>=from&&o.d<=to&&Date.now()-(o.m||0)>180000){ o.del=true; o.ol.x=1; ch=true } });
    if(ch) ownPut(l.filter(function(o){ return !(o.del&&o.ol&&o.ol.x) }));
  }
  /* ---------- Dialog ---------- */
  function closeDlg(){ var d=document.getElementById("oeDlg"); if(d) d.remove() }
  function roomsOf(pr){ try{ return pr?pjLive(pjGet(pr),"rm").slice().sort(function(a,b){ return (a.n||"").localeCompare(b.n||"","de") }):[] }catch(e){ return [] } }
  function roomOpts(pr,cur){ return '<option value="">ganzes Projekt</option>'+roomsOf(pr).map(function(r){ return '<option value="'+esc(r.id)+'"'+(r.id===cur?" selected":"")+'>'+esc(r.n||"Raum")+'</option>' }).join("") }
  function openDlg(id,pre){
    closeDlg(); var o=id?own().filter(function(x){ return x.id===id })[0]:null; if(id&&!o) return;
    var d0=new Date(), h0=d0.getHours()+1; if(h0>20) h0=20;
    var v=o||Object.assign({id:"",t:"",d:sdStr((typeof ov!=="undefined"&&ov.ref)||sdToday()),s:pad2(h0)+":00",e:pad2(h0+1)+":00",ad:false,c:"gruen",loc:"",pr:S.project||"",nt:"",k:""},pre||{});
    var k=v.k||"";
    var el=document.createElement("div"); el.id="oeDlg"; el.style.cssText="position:fixed;inset:0;z-index:9200;background:rgba(0,0,0,.45);display:flex;align-items:flex-end;justify-content:center";
    var kk=function(w,inner){ return '<div data-kk="'+w+'">'+inner+'</div>' };
    var lab=function(i,t){ return '<label for="'+i+'" style="display:block;font-size:14px;font-weight:600;margin:8px 0 3px">'+t+'</label>' }, inp=function(i,val,type,ph){ return '<input id="'+i+'" type="'+(type||"text")+'" value="'+esc(val||"")+'" placeholder="'+esc(ph||"")+'" maxlength="200" style="width:100%;min-height:44px;font:inherit">' };
    var prs=(S.plist||[]).slice().sort();
    var tb=function(t,l){ return '<button type="button" data-oek="'+t+'" style="flex:1;min-height:52px;font:inherit;font-weight:700;border-radius:12px;border:2px solid var(--line,#ccc);background:var(--surface,#fff)">'+l+'</button>' };
    el.innerHTML='<div role="dialog" aria-label="Termin" style="background:var(--surface,#fff);width:100%;max-width:560px;max-height:92vh;overflow:auto;border-radius:16px 16px 0 0;padding:14px 14px 22px">'
      +'<div style="display:flex;justify-content:space-between;align-items:center"><h2 style="margin:0;font-size:18px">'+(o?"Termin bearbeiten":"Neuer Termin")+'</h2><button type="button" class="small" data-oe2="x">Schließen</button></div>'
      +(o?"":'<div id="oeK" style="display:flex;gap:8px;margin-top:10px">'+tb("","Eigener Termin")+tb("mo","\uD83D\uDD27 Montage")+tb("an","\uD83D\uDE9A Anlieferung")+'</div>')
      +(artOff()?"":kk("ei",lab("oeA","Art")+'<div id="oeA" style="display:flex;gap:6px;flex-wrap:wrap">'+Object.keys(ART).map(function(q){ return '<button type="button" data-oea="'+q+'" style="flex:1;min-width:92px;min-height:44px;font:inherit;font-weight:600;border-radius:10px;border:2px solid '+((v.a===q)?"#111":"var(--line,#ccc)")+';background:var(--surface,#fff)">'+ART[q][1]+ART[q][0]+'</button>' }).join("")+'</div>'))
      +kk("ei",lab("oeT","Grund")+inp("oeT",v.k?"":v.t,"text","z. B. Besprechung Bauleitung"))
      +lab("oeP",'Projekt <span data-kk="ei" style="font-weight:400">(optional)</span>')+'<select id="oeP" style="width:100%;min-height:44px;font:inherit"><option value="">kein Projekt</option>'+prs.map(function(p){ return '<option'+(p===v.pr?" selected":"")+'>'+esc(p)+'</option>' }).join("")+'</select>'
      +kk("mo",lab("oeR","Raum")+'<select id="oeR" style="width:100%;min-height:44px;font:inherit">'+roomOpts(v.pr,v.rm)+'</select>')
      +lab("oeD",'<span data-kk="ei an">Datum</span><span data-kk="mo">von (Datum)</span>')+inp("oeD",v.d,"date")
      +kk("mo",lab("oeD2","bis (Datum)")+inp("oeD2",v.d2||v.d,"date"))
      +'<label style="display:flex;align-items:center;gap:6px;margin:8px 0"><input type="checkbox" id="oeAd"'+(v.ad?" checked":"")+'> ganztägig</label>'
      +'<div class="row" id="oeTm" style="gap:8px"><div style="flex:1">'+lab("oeS",'<span data-kk="ei mo">von</span><span data-kk="an">Uhrzeit</span>')+inp("oeS",v.s,"time")+'</div><div style="flex:1" data-kk="ei mo">'+lab("oeE","bis")+inp("oeE",v.e,"time")+'</div></div>'
      +kk("ei",lab("oeC","Farbe")+'<div id="oeC" style="display:flex;gap:8px;flex-wrap:wrap">'+Object.keys(COL).map(function(q){ return '<button type="button" data-oec="'+q+'" aria-label="'+q+'" style="width:40px;height:40px;border-radius:50%;border:3px solid '+(v.c===q?"#111":"transparent")+';background:'+COL[q][0]+'"></button>' }).join("")+'</div>'+lab("oeL","Ort")+inp("oeL",v.loc))
      +(artOff()?"":kk("mo an",lab("oeG","Geräte (eines oder mehrere, je Zeile eines)")+'<textarea id="oeG" rows="3" maxlength="400" placeholder="z. B. Behandlungseinheit Teneo&#10;Röntgen Orthophos&#10;Absaugung" style="width:100%;font:inherit">'+esc(v.gt||"")+'</textarea>'))
      +kk("mo an",'<label style="display:flex;align-items:center;gap:6px;margin:10px 0"><input type="checkbox" id="oeDb"'+(o&&v.c==="gruen"?" checked":"")+'> Ich bin dabei (dann grün, sonst orange)</label>')
      +lab("oeN",'<span data-kk="ei">Notiz</span><span data-kk="mo">Hinweis</span><span data-kk="an">Hinweis (z. B. nicht auspacken, retour nehmen)</span>')+'<textarea id="oeN" rows="3" maxlength="500" style="width:100%;font:inherit">'+esc(v.nt||"")+'</textarea>'
      +'<div id="oeMsg" class="sub" style="margin-top:6px">'+(kalOn()?"Wird automatisch in Outlook („BauLog“) eingetragen.":"Wird nur auf diesem Gerät gespeichert (Kalender-Flow nicht verbunden).")+'</div>'
      +'<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button type="button" class="small primary" data-oe2="save">Speichern</button><span data-kk="ei"><button type="button" class="small" data-oe2="meet">In Outlook als Besprechung öffnen</button> <button type="button" class="small" data-oe2="ics">.ics-Datei</button></span>'+(o?'<button type="button" class="small danger" data-oe2="del">Löschen</button>':"")+'</div></div>';
    el.dataset.id=id||""; el.dataset.c=v.c||"gruen"; el.dataset.k=k; el.dataset.a=v.a||""; document.body.appendChild(el); kindApply(k); tmToggle();
  }
  function kindApply(k){
    var d=document.getElementById("oeDlg"); if(!d) return; d.dataset.k=k||"";
    [].forEach.call(d.querySelectorAll("[data-kk]"),function(x){ var on=(x.getAttribute("data-kk")||"").split(" ").indexOf(k||"ei")>=0; x.style.display=on?(x.tagName==="SPAN"?"inline":(x.id==="oeTm"?"flex":"")):"none" });
    [].forEach.call(d.querySelectorAll("[data-oek]"),function(b){ var on=b.getAttribute("data-oek")===(k||""); b.style.borderColor=on?"#111":"var(--line,#ccc)"; b.style.background=on?"#E5E7EB":"var(--surface,#fff)" });
  }
  function tmToggle(){ var a=document.getElementById("oeAd"), t=document.getElementById("oeTm"); if(a&&t) t.style.display=a.checked?"none":"flex" }
  function read(){
    var g=function(i){ return (document.getElementById(i)||{}).value||"" }, d=document.getElementById("oeDlg"), ad=document.getElementById("oeAd").checked, k=d.dataset.k||"", db=document.getElementById("oeDb");
    var r={id:d.dataset.id,t:k?"":g("oeT").trim(),d:g("oeD"),ad:ad,s:ad?"":g("oeS"),e:(ad||k==="an")?"":g("oeE"),c:d.dataset.c||"gruen",loc:k?"":g("oeL").trim(),pr:g("oeP"),nt:g("oeN").trim(),k:k};
    if(k==="mo"){ r.d2=g("oeD2"); r.rm=g("oeR") } if(k) r.db=!!(db&&db.checked);
    if(!artOff()){ if(k) r.gt=g("oeG").trim(); else { r.a=d.dataset.a||""; if(!r.t&&r.a&&ART[r.a]) r.t=ART[r.a][0]+(r.pr?" – "+r.pr:"") } }
    return r;
  }
  function save(v){
    var l=own(), i=-1; if(v.id) l.forEach(function(x,q){ if(x.id===v.id) i=q });
    v=Object.assign({},v);
    if(v.k==="mo"||v.k==="an"){
      var rn=""; if(v.rm&&v.pr){ var r=roomsOf(v.pr).filter(function(x){ return x.id===v.rm })[0]; if(r){ rn=r.n||""; if(v.k==="mo"&&r.ms!==v.d){ try{ r.ms=v.d; pjSet(v.pr,"rm",r) }catch(e){} } } else v.rm="" }
      v.rn=rn; v.t=(v.k==="mo"?"Montage":"Anlieferung")+" – "+v.pr+(rn?" · "+rn:"")+(v.gt&&!artOff()?" · "+gtShort(v.gt):""); v.c=v.db?"gruen":"orange"; v.d2=(v.k==="mo"&&v.d2&&v.d2>v.d)?v.d2:""; delete v.db; if(v.k==="an") v.rm="";
    }
    var o=i>=0?Object.assign({},l[i],v):Object.assign({},v,{id:nid()}); if(!v.d2) delete o.d2; o.m=Date.now(); if(i>=0) l[i]=o; else l.push(o); ownPut(l); return o;
  }
  function icsLines(o){
    var p=payload(o), z=function(s){ return s.replace(/[-:]/g,"") }, esc2=function(s){ return String(s||"").replace(/\\/g,"\\\\").replace(/;/g,"\;").replace(/,/g,"\\,").replace(/\r?\n/g,"\\n") };
    var u=new Date().toISOString().replace(/[-:]/g,"").replace(/\.\d+/,"");
    var L=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//BauLog//DE","BEGIN:VEVENT","UID:"+(o.id||nid())+"@baulog","DTSTAMP:"+u];
    if(o.ad){ L.push("DTSTART;VALUE=DATE:"+o.d.replace(/-/g,""),"DTEND;VALUE=DATE:"+p.end.slice(0,10).replace(/-/g,"")) } else { L.push("DTSTART:"+utc(p.start),"DTEND:"+utc(p.end)) }
    L.push("SUMMARY:"+esc2(o.t),"LOCATION:"+esc2(o.loc),"DESCRIPTION:"+esc2([o.pr?"Projekt: "+o.pr:"",o.nt].filter(Boolean).join("\n")),"END:VEVENT","END:VCALENDAR"); return L.join("\r\n");
  }
  function utc(local){ var d=new Date(local); return d.toISOString().replace(/[-:]/g,"").replace(/\.\d+/,"") }
  function utcIso(local){ return new Date(local).toISOString().replace(/\.\d+/,"") }
  function meetLink(o){
    var p=payload(o), q=["path="+encodeURIComponent("/calendar/action/compose"),"rru=addevent","subject="+encodeURIComponent(o.t),"location="+encodeURIComponent(o.loc||""),"body="+encodeURIComponent([o.pr?"Projekt: "+o.pr:"",o.nt].filter(Boolean).join("\n"))];
    if(o.ad) q.push("allday=true","startdt="+encodeURIComponent(o.d+"T00:00:00"),"enddt="+encodeURIComponent(sdStr(sdNum(o.d)+1)+"T00:00:00")); else q.push("startdt="+encodeURIComponent(utcIso(p.start)),"enddt="+encodeURIComponent(utcIso(p.end)));
    return "https://outlook.office.com/calendar/0/deeplink/compose?"+q.join("&");
  }
  document.addEventListener("click",function(e){
    var t=e.target; if(!t.closest) return;
    var ev=t.closest("[data-oe]"); if(ev&&t.closest("#ovBody")){ e.stopPropagation(); e.preventDefault(); openDlg(ev.getAttribute("data-oe")); return }
    var b=t.closest("#k2Bar [data-k2]"); if(b){ var a=b.getAttribute("data-k2"); if(a==="new") openDlg(""); else if(a==="sync"){ K.msg="Wird aktualisiert …"; rerender(); refresh(true) } else if(a==="rules") rulesDlg(); return }
    var kb=t.closest("#oeDlg [data-oek]"); if(kb){ kindApply(kb.getAttribute("data-oek")); var dd=document.getElementById("oeDlg"); if(dd.dataset.k&&document.getElementById("oeP")&&!document.getElementById("oeP").value&&S.project) document.getElementById("oeP").value=S.project; if(dd.dataset.k==="mo") projChg(); return }
    var ib=t.closest("#ovBody [data-ibd]"); if(ib&&!t.closest("[data-oe]")){ e.stopPropagation(); e.preventDefault(); ibDlg({d:ib.getAttribute("data-ibd"),t:ib.getAttribute("data-ibt"),pr:ib.getAttribute("data-ibp"),tm:ib.getAttribute("data-ibm")}); return }
    var ix=t.closest("#oeDlg [data-ibx]"); if(ix){ var dl=document.getElementById("oeDlg"), a2=ix.getAttribute("data-ibx"); if(a2==="yes"){ var r=ibSave({d:dl.dataset.ibd,t:dl.dataset.ibt,pr:dl.dataset.ibp,tm:dl.dataset.ibm}); closeDlg(); rerender(); if(r) { push().then(rerender); toast("Eingetragen: Ich bin dabei.") } else toast("Schon eingetragen.") } else closeDlg(); return }
    var ab=t.closest("#oeDlg [data-oea]"); if(ab){ var da=document.getElementById("oeDlg"), av=ab.getAttribute("data-oea"); da.dataset.a=(da.dataset.a===av)?"":av;
      [].forEach.call(da.querySelectorAll("[data-oea]"),function(x){ x.style.borderColor=x.getAttribute("data-oea")===da.dataset.a?"#111":"var(--line,#ccc)" });
      if(da.dataset.a&&!da.dataset.cm){ var cc=ART[da.dataset.a][2]; da.dataset.c=cc; [].forEach.call(da.querySelectorAll("[data-oec]"),function(x){ x.style.borderColor=x.getAttribute("data-oec")===cc?"#111":"transparent" }) } return }
    var c=t.closest("#oeDlg [data-oec]"); if(c){ var d=document.getElementById("oeDlg"); d.dataset.c=c.getAttribute("data-oec"); d.dataset.cm="1"; [].forEach.call(d.querySelectorAll("[data-oec]"),function(x){ x.style.borderColor=x===c?"#111":"transparent" }); return }
    var q=t.closest("#oeDlg [data-oe2]"); if(q){ var k=q.getAttribute("data-oe2"); if(k==="x") return closeDlg(); var v=read();
      if(k==="del"){ var l=own(); l.forEach(function(x){ if(x.id===v.id){ x.del=true; x.m=Date.now(); if(!(x.ol&&x.ol.id)) x.ol={x:1} } }); ownPut(l.filter(function(x){ return !(x.del&&x.ol&&x.ol.x) })); closeDlg(); rerender(); push().then(rerender); return toast("Termin gelöscht.") }
      if(v.k&&!v.pr) return toast("Bitte ein Projekt wählen."); if(!v.k&&!v.t) return toast("Bitte einen Grund eingeben."); if(v.k==="mo"&&v.d2&&v.d2<v.d) return toast("Das Ende liegt vor dem Start."); if(!/^\d{4}-\d{2}-\d{2}$/.test(v.d)) return toast("Bitte ein Datum wählen."); if(!v.ad&&!/^\d{2}:\d{2}$/.test(v.s)) return toast("Bitte eine Uhrzeit wählen.");
      if(k==="save"){ save(v); closeDlg(); rerender(); push().then(rerender); toast("Termin gespeichert."); return }
      if(k==="meet"){ window.open(meetLink(v),"_blank","noopener"); return }
      if(k==="ics"){ deliver(new Blob([icsLines(v)],{type:"text/calendar"}),(typeof safeName==="function"?safeName(v.t):"Termin")+".ics","text/calendar"); return } }
  },true);
  function projChg(){ var p=document.getElementById("oeP"), r=document.getElementById("oeR"); if(p&&r) r.innerHTML=roomOpts(p.value,"") }
  /* „Ich bin dabei“: eigener grüner Eintrag zum Termin eines anderen (Gewerk, Kollege, Outlook) */
  function ibKey(q){ return [q.pr||"",q.d,q.t].join("|") }
  function ibSave(q){ var l=own(), key=ibKey(q); if(l.some(function(o){ return !o.del&&o.ibk===key })) return null;
    return save({id:"",t:("Dabei: "+q.t).slice(0,190),d:q.d,ad:!q.tm,s:q.tm||"",e:q.tm?pad2(Math.min(23,+q.tm.slice(0,2)+1))+q.tm.slice(2):"",c:"gruen",loc:"",pr:q.pr||"",nt:"Ich bin dabei: "+q.t,ibk:key,k:""}) }
  function ibDlg(q){
    closeDlg(); var el=document.createElement("div"); el.id="oeDlg"; el.dataset.id=""; el.dataset.ibd=q.d; el.dataset.ibt=q.t; el.dataset.ibp=q.pr; el.dataset.ibm=q.tm; el.style.cssText="position:fixed;inset:0;z-index:9200;background:rgba(0,0,0,.45);display:flex;align-items:flex-end;justify-content:center";
    el.innerHTML='<div role="dialog" aria-label="Ich bin dabei" style="background:var(--surface,#fff);width:100%;max-width:560px;border-radius:16px 16px 0 0;padding:14px 14px 22px"><h2 style="margin:0 0 6px;font-size:18px">'+esc(q.t)+'</h2><div class="sub">'+esc(q.d.split("-").reverse().join("."))+(q.tm?" · "+esc(q.tm):"")+(q.pr?" · "+esc(q.pr):"")+'</div><div class="sub" style="margin-top:8px">Bist du bei diesem Termin dabei? Dann wird er zusätzlich in deiner Farbe (grün) für dich eingetragen und geht nach Outlook. Das Original bleibt unverändert.</div><div style="display:flex;gap:8px;margin-top:12px"><button type="button" class="small primary" data-ibx="yes">Ich bin dabei</button><button type="button" class="small" data-ibx="no">Schließen</button></div></div>';
    document.body.appendChild(el);
  }
  document.addEventListener("change",function(e){
    var t=e.target; if(t&&t.id==="oeP"&&document.getElementById("oeR")) projChg(); if(t&&t.id==="oeAd") tmToggle();
    if(t&&t.hasAttribute&&t.hasAttribute("data-k2f")){ var h=hidden(), n=t.getAttribute("data-k2f"); if(t.checked) delete h[n]; else h[n]=1; store.set("bf_calhid",h); rerender() }
  });
  function rulesDlg(){
    closeDlg(); var el=document.createElement("div"); el.id="oeDlg"; el.dataset.id=""; el.style.cssText="position:fixed;inset:0;z-index:9200;background:rgba(0,0,0,.45);display:flex;align-items:flex-end;justify-content:center";
    el.innerHTML='<div role="dialog" style="background:var(--surface,#fff);width:100%;max-width:560px;max-height:92vh;overflow:auto;border-radius:16px 16px 0 0;padding:14px 14px 22px"><h2 style="margin:0 0 6px;font-size:18px">Regeln für Outlook-Termine</h2><div class="sub">Ein Termin kommt in die erste Gruppe, deren Stichwort im Betreff, Ort oder Veranstalter vorkommt. Stichwörter mit Komma trennen.</div>'
      +'<label style="display:block;font-size:14px;font-weight:600;margin:10px 0 3px">Adresse des Lese-Flows (Outlook lesen)</label><input id="k2Rd" type="password" autocomplete="off" value="'+esc(rdUrl())+'" placeholder="https://…" style="width:100%;min-height:44px;font:inherit"><div class="sub">Vertraulich, wie die Adresse des Kalender-Flows. Wird nur auf diesem Gerät gespeichert.</div>'
      +rules().map(function(r,i){ return '<label style="display:block;font-size:14px;font-weight:600;margin:8px 0 3px">'+esc(r.n)+'</label><input data-rk="'+i+'" type="text" value="'+esc(r.kw)+'" maxlength="300" style="width:100%;min-height:44px;font:inherit">' }).join("")
      +'<div style="display:flex;gap:8px;margin-top:12px"><button type="button" class="small primary" data-rs="save">Speichern</button><button type="button" class="small" data-rs="def">Standard</button><button type="button" class="small" data-rs="x">Abbrechen</button></div></div>';
    document.body.appendChild(el);
  }
  document.addEventListener("click",function(e){ var b=e.target.closest&&e.target.closest("#oeDlg [data-rs]"); if(!b) return; var a=b.getAttribute("data-rs");
    if(a==="save"){ var r=rules().map(function(x){ return Object.assign({},x) }); [].forEach.call(document.querySelectorAll("#oeDlg [data-rk]"),function(i){ r[+i.getAttribute("data-rk")].kw=i.value }); store.set("bf_calrules",r); var u=document.getElementById("k2Rd"); if(u){ var uv=u.value.trim(); if(!uv) store.del("bf_calrdurl"); else if(/^https:\/\//.test(uv)) { store.set("bf_calrdurl",uv); store.del("bf_olcache") } else toast("Die Adresse muss mit https:// beginnen.") } } else if(a==="def"){ store.del("bf_calrules"); store.del("bf_calhid") }
    closeDlg(); rerender() });
  /* Beim Start: Outlook lesen und eigene Termine hochladen */
  setTimeout(function(){ if(!off()) refresh(false).then(function(){ return push() }) },25000);
  setInterval(function(){ if(!off()&&document.visibilityState!=="hidden") refresh(false) },900000);
  window.k2Ib=ibSave; window.k2Norm=norm; window.k2Open=openDlg; window.k2Own=own; window.k2Payload=payload; window.k2Refresh=refresh; window.k2Cat=cat; window.k2Link=meetLink; window.k2Ics=icsLines; window.k2Save=save; window.k2Push=push; window.k2Art=ART;
})();
