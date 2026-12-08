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
  var DEF=[{n:"Henry Schein",c:"#0B6E4F",kw:"henry schein,schein,montage"},{n:"Schreiner / Möbel",c:"#8A5A00",kw:"schreiner,tischler,möbel,moebel,küche"},{n:"Gewerke",c:"#667085",kw:"elektro,sanitär,trockenbau,maler,fliesen,boden,estrich,lüftung,heizung,gewerk,bauleit",hid:true}];
  function rules(){ var r=store.get("bf_calrules",null); return Array.isArray(r)&&r.length?r:DEF }
  function hidden(){ var h=store.get("bf_calhid",null); if(h&&typeof h==="object") return h; var o={}; DEF.forEach(function(d){ if(d.hid) o[d.n]=1 }); return o }
  function own(){ var l=store.get("bf_ownev",[]); return Array.isArray(l)?l:[] }
  function ownPut(l){ store.set("bf_ownev",l) }
  function cache(){ var c=store.get("bf_olcache",null); return c&&Array.isArray(c.ev)?c:{ev:[],t:0,v2:false} }
  var K={msg:"",busy:false,lastErr:0};
  function rdUrl(){ var u=store.get("bf_calrdurl",""); return (typeof u==="string"&&/^https:\/\//.test(u))?u:"" }
  function rdOn(){ var c=getCfg(); return !!((rdUrl()||kalUrl())&&c&&c.key&&online()) }
  function rdPost(b){ var c=getCfg(); b.key=c.key;
    return fetch(rdUrl()||kalUrl(),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(b)}).then(function(r){ return r.text().then(function(t){ var j=null; try{ j=JSON.parse(t) }catch(e){} return {s:r.status,j:j} }) }) }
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
    own().forEach(function(o){ if(o.del) return; var c=COL[o.c]||COL.blau, a=sdNum(o.d); add(a,{t:(o.ad?"":o.s+" ")+o.t,pr:o.pr||"",c:c[0],k:"own",oe:o.id,tm:o.ad?"":o.s,cat:"Eigene"}) });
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
  window.ovDayHtml=ovDayHtml=function(n,ev,full){
    var hol=sdHolName(n), l=ev[n]||[];
    return (hol?'<div class="ovhol">'+esc(hol)+'</div>':'')+l.slice(0,full?99:3).map(function(e){ return '<div class="ove" style="border-left:3px solid '+esc(e.c)+(e.oe?";cursor:pointer":"")+'" title="'+esc(e.pr)+'"'+(e.oe?' data-oe="'+esc(e.oe)+'"':'')+'>'+esc(e.t)+(full&&e.pr?' · '+esc(e.pr):'')+'</div>' }).join("")+(!full&&l.length>3?'<div class="ovmore">+'+(l.length-3)+'</div>':'');
  };
  /* ---------- Werkzeugleiste ---------- */
  var oC=window.ovCal; window.ovCal=ovCal=function(){
    var h=oC.apply(this,arguments); if(off()) return h; setTimeout(function(){ refresh(false) },50);
    var hid=hidden(), cats=["Eigene","Henry Schein","Schreiner / Möbel","Gewerke","Sonstige Outlook-Termine","Terminplan","Aufgaben","Montage (Räume)"];
    var rs=rules().map(function(r){ return r.n }); cats=["Eigene"].concat(rs,["Sonstige Outlook-Termine","Terminplan","Aufgaben","Montage (Räume)"]).filter(function(c,i,a){ return a.indexOf(c)===i });
    var bar='<div id="k2Bar" style="margin:0 0 10px"><div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:6px"><button type="button" class="small primary" data-k2="new">+ Termin</button><button type="button" class="small" data-k2="sync">Outlook aktualisieren</button><button type="button" class="small" data-k2="rules">Regeln</button></div>'
      +'<div class="row" style="gap:10px;flex-wrap:wrap;font-size:13px">'+cats.map(function(c){ var col=c==="Eigene"?"#2563EB":(rules().filter(function(r){ return r.n===c })[0]||{}).c||"#667085"; return '<label style="display:flex;align-items:center;gap:4px"><input type="checkbox" data-k2f="'+esc(c)+'"'+(hid[c]?"":" checked")+'><i style="width:10px;height:10px;border-radius:3px;background:'+esc(col)+';display:inline-block"></i>'+esc(c)+'</label>' }).join("")+'</div>'
      +'<div class="sub" id="k2Msg" style="margin-top:4px">'+esc(K.msg||statusText())+'</div></div>';
    return bar+h;
  };
  function statusText(){ var c=cache(); if(!rdOn()) return "Outlook nicht verbunden: Adresse des Lese-Flows unter „Regeln“ eintragen."; if(!c.t) return "Outlook-Termine werden geladen …"; if(!c.v2) return "Outlook lesen nicht möglich. Adresse des Lese-Flows prüfen („Regeln“)."; var d=new Date(c.t); return "Outlook gelesen: "+c.ev.length+" Termine, Stand "+pad2(d.getHours())+":"+pad2(d.getMinutes())+"." }
  function rerender(){ try{ var o=document.getElementById("overview"); if(o&&!o.hidden&&ov.tab==="cal") ovRender() }catch(e){} }
  /* ---------- Outlook lesen / eigene Termine schreiben ---------- */
  function payload(o){
    var c=COL[o.c]||COL.blau, st=o.ad?o.d+"T00:00:00":o.d+"T"+o.s+":00", en;
    if(o.ad) en=sdStr(sdNum(o.d)+1)+"T00:00:00"; else en=o.d+"T"+(o.e&&o.e>o.s?o.e:pad2(Math.min(23,+o.s.slice(0,2)+1))+o.s.slice(2))+":00";
    var body=[]; if(o.pr) body.push("Projekt: "+o.pr); if(o.nt) body.push(String(o.nt).slice(0,500)); body.push("[BL:own:"+o.id+"]");
    return {subject:o.t,start:st,end:en,allDay:!!o.ad,location:String(o.loc||"").slice(0,200),categories:c[1],tz:"Europe/Berlin",body:body.map(function(l){ return esc(l) }).join("<br>")};
  }
  function push(){
    var c=cache(); if(!kalOn()||!c.v2) return Promise.resolve(0); var l=own(), n=0;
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
  function openDlg(id,pre){
    closeDlg(); var o=id?own().filter(function(x){ return x.id===id })[0]:null; if(id&&!o) return;
    var d0=new Date(), h0=d0.getHours()+1; if(h0>20) h0=20;
    var v=o||Object.assign({id:"",t:"",d:sdStr((typeof ov!=="undefined"&&ov.ref)||sdToday()),s:pad2(h0)+":00",e:pad2(h0+1)+":00",ad:false,c:"blau",loc:"",pr:S.project||"",nt:""},pre||{});
    var el=document.createElement("div"); el.id="oeDlg"; el.style.cssText="position:fixed;inset:0;z-index:9200;background:rgba(0,0,0,.45);display:flex;align-items:flex-end;justify-content:center";
    var lab=function(i,t){ return '<label for="'+i+'" style="display:block;font-size:13px;font-weight:600;margin:8px 0 3px">'+t+'</label>' }, inp=function(i,val,type,ph){ return '<input id="'+i+'" type="'+(type||"text")+'" value="'+esc(val||"")+'" placeholder="'+esc(ph||"")+'" maxlength="200" style="width:100%;min-height:44px;font:inherit">' };
    var prs=(S.plist||[]).slice().sort();
    el.innerHTML='<div role="dialog" aria-label="Termin" style="background:var(--surface,#fff);width:100%;max-width:560px;max-height:92vh;overflow:auto;border-radius:16px 16px 0 0;padding:14px 14px 22px">'
      +'<div style="display:flex;justify-content:space-between;align-items:center"><h2 style="margin:0;font-size:18px">'+(o?"Termin bearbeiten":"Neuer Termin")+'</h2><button type="button" class="small" data-oe2="x">Schließen</button></div>'
      +lab("oeT","Grund")+inp("oeT",v.t,"text","z. B. Besprechung Bauleitung")+lab("oeD","Datum")+inp("oeD",v.d,"date")
      +'<label style="display:flex;align-items:center;gap:6px;margin:8px 0"><input type="checkbox" id="oeAd"'+(v.ad?" checked":"")+'> ganztägig</label>'
      +'<div class="row" id="oeTm" style="gap:8px"><div style="flex:1">'+lab("oeS","von")+inp("oeS",v.s,"time")+'</div><div style="flex:1">'+lab("oeE","bis")+inp("oeE",v.e,"time")+'</div></div>'
      +lab("oeC","Farbe")+'<div id="oeC" style="display:flex;gap:8px;flex-wrap:wrap">'+Object.keys(COL).map(function(k){ return '<button type="button" data-oec="'+k+'" aria-label="'+k+'" style="width:40px;height:40px;border-radius:50%;border:3px solid '+(v.c===k?"#111":"transparent")+';background:'+COL[k][0]+'"></button>' }).join("")+'</div>'
      +lab("oeL","Ort")+inp("oeL",v.loc)+lab("oeP","Projekt (optional)")+'<select id="oeP" style="width:100%;min-height:44px;font:inherit"><option value="">kein Projekt</option>'+prs.map(function(p){ return '<option'+(p===v.pr?" selected":"")+'>'+esc(p)+'</option>' }).join("")+'</select>'
      +lab("oeN","Notiz")+'<textarea id="oeN" rows="3" maxlength="500" style="width:100%;font:inherit">'+esc(v.nt||"")+'</textarea>'
      +'<div id="oeMsg" class="sub" style="margin-top:6px">'+(cache().v2&&kalOn()?"Wird automatisch in Outlook („BauLog“) eingetragen.":"Wird auf diesem Gerät gespeichert. Der Outlook-Eintrag braucht den Flow Version 2.")+'</div>'
      +'<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button type="button" class="small primary" data-oe2="save">Speichern</button><button type="button" class="small" data-oe2="meet">In Outlook als Besprechung öffnen</button><button type="button" class="small" data-oe2="ics">.ics-Datei</button>'+(o?'<button type="button" class="small danger" data-oe2="del">Löschen</button>':"")+'</div></div>';
    el.dataset.id=id||""; el.dataset.c=v.c||"blau"; document.body.appendChild(el); tmToggle();
  }
  function tmToggle(){ var a=document.getElementById("oeAd"), t=document.getElementById("oeTm"); if(a&&t) t.style.display=a.checked?"none":"flex" }
  function read(){
    var g=function(i){ return (document.getElementById(i)||{}).value||"" }, d=document.getElementById("oeDlg"), ad=document.getElementById("oeAd").checked;
    return {id:d.dataset.id,t:g("oeT").trim(),d:g("oeD"),ad:ad,s:ad?"":g("oeS"),e:ad?"":g("oeE"),c:d.dataset.c||"blau",loc:g("oeL").trim(),pr:g("oeP"),nt:g("oeN").trim()};
  }
  function save(v){
    var l=own(), i=-1; if(v.id) l.forEach(function(x,k){ if(x.id===v.id) i=k });
    var o=i>=0?Object.assign({},l[i],v):Object.assign({},v,{id:nid()}); o.m=Date.now(); if(i>=0) l[i]=o; else l.push(o); ownPut(l); return o;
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
    var c=t.closest("#oeDlg [data-oec]"); if(c){ var d=document.getElementById("oeDlg"); d.dataset.c=c.getAttribute("data-oec"); [].forEach.call(d.querySelectorAll("[data-oec]"),function(x){ x.style.borderColor=x===c?"#111":"transparent" }); return }
    var q=t.closest("#oeDlg [data-oe2]"); if(q){ var k=q.getAttribute("data-oe2"); if(k==="x") return closeDlg(); var v=read();
      if(k==="del"){ var l=own(); l.forEach(function(x){ if(x.id===v.id){ x.del=true; x.m=Date.now(); if(!(x.ol&&x.ol.id)) x.ol={x:1} } }); ownPut(l.filter(function(x){ return !(x.del&&x.ol&&x.ol.x) })); closeDlg(); rerender(); push().then(rerender); return toast("Termin gelöscht.") }
      if(!v.t) return toast("Bitte einen Grund eingeben."); if(!/^\d{4}-\d{2}-\d{2}$/.test(v.d)) return toast("Bitte ein Datum wählen."); if(!v.ad&&!/^\d{2}:\d{2}$/.test(v.s)) return toast("Bitte eine Uhrzeit wählen.");
      if(k==="save"){ save(v); closeDlg(); rerender(); push().then(rerender); toast("Termin gespeichert."); return }
      if(k==="meet"){ window.open(meetLink(v),"_blank","noopener"); return }
      if(k==="ics"){ deliver(new Blob([icsLines(v)],{type:"text/calendar"}),(typeof safeName==="function"?safeName(v.t):"Termin")+".ics","text/calendar"); return } }
  },true);
  document.addEventListener("change",function(e){
    var t=e.target; if(t&&t.id==="oeAd") tmToggle();
    if(t&&t.hasAttribute&&t.hasAttribute("data-k2f")){ var h=hidden(), n=t.getAttribute("data-k2f"); if(t.checked) delete h[n]; else h[n]=1; store.set("bf_calhid",h); rerender() }
  });
  function rulesDlg(){
    closeDlg(); var el=document.createElement("div"); el.id="oeDlg"; el.dataset.id=""; el.style.cssText="position:fixed;inset:0;z-index:9200;background:rgba(0,0,0,.45);display:flex;align-items:flex-end;justify-content:center";
    el.innerHTML='<div role="dialog" style="background:var(--surface,#fff);width:100%;max-width:560px;max-height:92vh;overflow:auto;border-radius:16px 16px 0 0;padding:14px 14px 22px"><h2 style="margin:0 0 6px;font-size:18px">Regeln für Outlook-Termine</h2><div class="sub">Ein Termin kommt in die erste Gruppe, deren Stichwort im Betreff, Ort oder Veranstalter vorkommt. Stichwörter mit Komma trennen.</div>'
      +'<label style="display:block;font-size:13px;font-weight:600;margin:10px 0 3px">Adresse des Lese-Flows (Outlook lesen)</label><input id="k2Rd" type="password" autocomplete="off" value="'+esc(rdUrl())+'" placeholder="https://…" style="width:100%;min-height:44px;font:inherit"><div class="sub">Vertraulich, wie die Adresse des Kalender-Flows. Wird nur auf diesem Gerät gespeichert.</div>'
      +rules().map(function(r,i){ return '<label style="display:block;font-size:13px;font-weight:600;margin:8px 0 3px">'+esc(r.n)+'</label><input data-rk="'+i+'" type="text" value="'+esc(r.kw)+'" maxlength="300" style="width:100%;min-height:44px;font:inherit">' }).join("")
      +'<div style="display:flex;gap:8px;margin-top:12px"><button type="button" class="small primary" data-rs="save">Speichern</button><button type="button" class="small" data-rs="def">Standard</button><button type="button" class="small" data-rs="x">Abbrechen</button></div></div>';
    document.body.appendChild(el);
  }
  document.addEventListener("click",function(e){ var b=e.target.closest&&e.target.closest("#oeDlg [data-rs]"); if(!b) return; var a=b.getAttribute("data-rs");
    if(a==="save"){ var r=rules().map(function(x){ return Object.assign({},x) }); [].forEach.call(document.querySelectorAll("#oeDlg [data-rk]"),function(i){ r[+i.getAttribute("data-rk")].kw=i.value }); store.set("bf_calrules",r); var u=document.getElementById("k2Rd"); if(u){ var uv=u.value.trim(); if(!uv) store.del("bf_calrdurl"); else if(/^https:\/\//.test(uv)) { store.set("bf_calrdurl",uv); store.del("bf_olcache") } else toast("Die Adresse muss mit https:// beginnen.") } } else if(a==="def"){ store.del("bf_calrules"); store.del("bf_calhid") }
    closeDlg(); rerender() });
  /* Beim Start: Outlook lesen und eigene Termine hochladen */
  setTimeout(function(){ if(!off()) refresh(false).then(function(){ return push() }) },25000);
  setInterval(function(){ if(!off()&&document.visibilityState!=="hidden") refresh(false) },900000);
  window.k2Norm=norm; window.k2Open=openDlg; window.k2Own=own; window.k2Payload=payload; window.k2Refresh=refresh; window.k2Cat=cat; window.k2Link=meetLink; window.k2Ics=icsLines; window.k2Save=save; window.k2Push=push;
})();
