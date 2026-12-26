"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Projekt-Einstellungen: eigene Status je Projekt, Beteiligte (Zuständigkeiten), Teams-Chat-Link und Vorlagen.
   Die Daten liegen im Aufgaben-Datensatz (bf_tasks|<Projekt>, Feld "pj") und werden in Aufgaben_rN.json (Feld "proj") ins Team gesichert.
   Dafür ist keine Änderung am Flow nötig. Eigene Vorlagen liegen nur auf diesem Gerät (bf_tpls). */
var PJ_KINDS=["offen","in Arbeit","erledigt","blockiert"];
var PJ_STD=[{id:"s_offen",n:"Offen",k:"offen",c:"#B3261E"},{id:"s_arbeit",n:"In Arbeit",k:"in Arbeit",c:"#B4600A"},{id:"s_erl",n:"Erledigt",k:"erledigt",c:"#1D7A3E"},{id:"s_block",n:"Blockiert",k:"blockiert",c:"#6B2FA0"}];
var PJ_ROLES=["Kunde","Praxisinhaber","Ansprechpartner Praxis","Montageleiter","Fachberater","Außendienst","Innendienst","Planung","Techniker","CAD/CAM-Techniker","IT-Techniker","Architekt","Bauleitung","Schreinerei (Möbel)","Elektro","Sanitär","Trockenbau","Estrich","Netzwerkfirma","Schreiner","Maler"];
var pj={tab:"chat"};

function pjId(p){return p+Date.now().toString(36)+Math.random().toString(36).slice(2,5)}
function pjColor(c){return /^#[0-9a-fA-F]{6}$/.test(c||"")?c:"#667085"}
function pjStdList(){
  var l=store.get("bf_stdef",null);
  if(Array.isArray(l)&&l.length){ l=pjCleanSt(l); if(pjValidSt(l)) return l }
  return JSON.parse(JSON.stringify(PJ_STD));
}
function pjCleanSt(l){
  return (l||[]).filter(function(x){return x&&typeof x==="object"&&typeof x.id==="string"&&x.id}).map(function(x,i){
    return {id:x.id.slice(0,40),n:String(x.n==null?"":x.n).trim().slice(0,30)||"Status",k:PJ_KINDS.indexOf(x.k)>=0?x.k:"offen",c:pjColor(x.c),o:typeof x.o==="number"?x.o:i,m:x.m||0,del:x.del?true:undefined};
  });
}
function pjValidSt(l){
  var a=l.filter(function(x){return !x.del});
  return a.some(function(x){return x.k==="offen"})&&a.some(function(x){return x.k==="erledigt"});
}
function pjNorm(p){
  p=p&&typeof p==="object"?p:{};
  var stl=p.stl&&Array.isArray(p.stl.l)?{l:pjCleanSt(p.stl.l),m:p.stl.m||0}:{l:[],m:0};
  var ppl=p.ppl&&Array.isArray(p.ppl.l)?p.ppl.l.filter(function(x){return x&&typeof x==="object"&&typeof x.id==="string"&&x.id}).map(function(x){
    return {id:x.id.slice(0,40),n:String(x.n||"").slice(0,80),r:String(x.r||"").slice(0,60),f:String(x.f||"").slice(0,80),t:String(x.t||"").slice(0,40),e:String(x.e||"").slice(0,120),mo:String(x.mo||"").slice(0,40)||undefined,fx:String(x.fx||"").slice(0,40)||undefined,w:String(x.w||"").slice(0,120)||undefined,a:String(x.a||"").slice(0,160)||undefined,c:/^#[0-9a-fA-F]{6}$/.test(x.c||"")?x.c:"",m:x.m||0,del:x.del?true:undefined}
  }):[];
  var ch=p.chat&&typeof p.chat==="object"?{u:pjUrl(p.chat.u),m:p.chat.m||0}:{u:"",m:0};
  var o={stl:stl,ppl:{l:ppl},chat:ch};
  PJ_LISTS.forEach(function(k){ o[k]={l:pjCleanList(p[k]&&p[k].l)} });
  o.lf=pjCleanObj(p.lf);
  o.kd=pjCleanObj(p.kd);   /* Objekt: Kunde und Einsatzadresse (Montagebrief), optional */
  return o;
}
/* weitere Listen des Projekts (Räume, Dokumente, Betriebsurlaub, Kollegen, Besprechungen, Erstbegehung, Planrückläufer):
   je Eintrag gewinnt die neuere Änderung (Feld m), gelöschte Einträge bleiben als Marke (del) */
var PJ_LISTS=["rm","dc","bu","cr","bs","eb","rl","ax","bg","gr","ae"];
function pjCleanVal(v,d){
  if(v==null) return v;
  if(typeof v==="string") return v.slice(0,4000);
  if(typeof v==="number"||typeof v==="boolean") return v;
  if(d>3) return undefined;
  if(Array.isArray(v)) return v.slice(0,300).map(function(x){return pjCleanVal(x,d+1)}).filter(function(x){return x!==undefined});
  if(typeof v==="object"){ var o={}; Object.keys(v).slice(0,60).forEach(function(k){ var r=pjCleanVal(v[k],d+1); if(r!==undefined) o[k.slice(0,20)]=r }); return o }
  return undefined;
}
function pjCleanList(l){
  return (Array.isArray(l)?l:[]).filter(function(x){return x&&typeof x==="object"&&typeof x.id==="string"&&x.id}).map(function(x){ var o=pjCleanVal(x,0); o.id=x.id.slice(0,40); o.m=+x.m||0; if(x.del) o.del=true; else delete o.del; return o });
}
function pjCleanObj(x){ if(!x||typeof x!=="object") return {m:0}; var o=pjCleanVal(x,0)||{}; o.m=+x.m||0; return o }
/* Hilfen für die Listen */
function pjLive(p,k){return p[k].l.filter(function(x){return !x.del})}
function pjSet(pr,k,item){
  var p=pjGet(pr), now=Date.now(), l=p[k].l, hit=false; item.m=now;
  l.forEach(function(x,i){ if(x.id===item.id){ l[i]=item; hit=true } }); if(!hit) l.push(item);
  pjPut(pr,p); return item;
}
function pjRemove(pr,k,id){ var p=pjGet(pr), now=Date.now(); p[k].l.forEach(function(x){ if(x.id===id){x.del=true;x.m=now} }); pjPut(pr,p) }
function pjUrl(u){u=String(u||"").trim().slice(0,1500); return /^https:\/\/[^\s]+$/i.test(u)?u:""}
function pjGet(pr){return pjNorm(tkData(pr).pj)}
function pjPut(pr,p){var d=tkData(pr); d.pj=p; tkWrite(pr,d)}
function pjMerge(a,b){
  a=pjNorm(a); b=pjNorm(b);
  var st=tkMerge(a.stl.l,b.stl.l), pp=tkMerge(a.ppl.l,b.ppl.l);
  var o={stl:{l:st,m:Math.max(a.stl.m,b.stl.m)},ppl:{l:pp},chat:(b.chat.m>a.chat.m?b.chat:a.chat)};
  PJ_LISTS.forEach(function(k){ o[k]={l:tkMerge(a[k].l,b[k].l)} });
  o.lf=(b.lf.m>a.lf.m?b.lf:a.lf);
  /* Termine je Raum (rd) und Raumflächen (pr) einzeln zusammenführen */
  [["rd",function(x){return x.r}],["pr",function(x){return x.p+"|"+x.r}]].forEach(function(k){
    var m={}, l=[].concat(a.lf[k[0]]||[],b.lf[k[0]]||[]); if(!l.length) return;
    l.forEach(function(x){ if(!x||!x.r) return; var id=k[1](x); if(!m[id]||(+x.m||0)>(+m[id].m||0)) m[id]=x });
    var c={}; Object.keys(o.lf).forEach(function(n){ c[n]=o.lf[n] }); c[k[0]]=Object.keys(m).sort().map(function(n){return m[n]}); o.lf=c;
  });
  o.kd=(b.kd.m>a.kd.m?b.kd:a.kd);
  return o;
}
function pjSig(p){
  p=pjNorm(p); var ex=PJ_LISTS.map(function(k){return plSig(p[k].l)}).join("|");
  if(!p.stl.l.length&&!p.ppl.l.length&&!p.chat.u&&!p.chat.m&&!p.lf.m&&!p.kd.m&&!/[^|\[\]]/.test(ex)) return "";
  return plSig(p.stl.l)+"|"+plSig(p.ppl.l)+"|"+p.chat.u+"|"+p.chat.m+"|"+ex+"|"+p.lf.m+(p.kd.m?"|"+p.kd.m:"");
}
/* aktive Status eines Projekts (ohne eigene Liste: die Standardliste) */
function pjStatuses(pr){
  var l=pjGet(pr).stl.l.filter(function(x){return !x.del});
  if(!l.length||!pjValidSt(l)) l=pjStdList();
  return l.slice().sort(function(a,b){return (a.o||0)-(b.o||0)});
}
function pjStOf(pr,t){
  var l=pjStatuses(pr), x=null;
  if(t.sx) x=l.filter(function(s){return s.id===t.sx&&PJ_KINDS.indexOf(s.k)>=0})[0];
  if(x&&x.k!==t.status) x=null;            // wurde der Status anderswo geändert (z. B. im Protokoll), gilt die Art
  if(!x) x=l.filter(function(s){return s.k===t.status})[0];
  return x||{id:"",n:t.status,k:t.status,c:"#667085"};
}
/* Farbe einer Person: eigene Farbe, sonst die Farbe des gleichnamigen Gewerks, sonst eine feste Farbe aus dem Namen */
function pjColorOf(pr,name){
  name=String(name||"").trim(); if(!name) return "";
  var x=pjGet(pr).ppl.l.filter(function(p){return !p.del&&p.n.toLowerCase()===name.toLowerCase()})[0];
  if(x&&x.c) return x.c;
  var s=typeof schGet==="function"?schGet(pr):null;
  if(x){ var g=x.r||x.f; if(g&&s&&((s.tc&&s.tc[g])||schGwDef().some(function(d){return d.n===g}))) return schGColor(s,g) }
  return x?schGColor(s,x.n):"";
}
function pjWho(pr){return pjGet(pr).ppl.l.filter(function(x){return !x.del&&x.n}).sort(function(a,b){return a.n.localeCompare(b.n,"de")})}
function pjWhoRefresh(){
  var el=$("pjWho"); if(!el) return;
  var G=["Elektriker","Sanitär","Heizung/Lüftung","Schreiner","Trockenbauer","Maler","Fliesenleger","Bodenleger","Schlosser/Metallbau","Montageleiter","IT-Techniker","Bauleitung","Kunde"], seen={};
  var ppl=S.project?pjWho(S.project):[]; ppl.forEach(function(x){seen[x.n.toLowerCase()]=1});
  el.innerHTML=(S.project?ppl.map(function(x){return '<option value="'+esc(x.n)+'" label="'+esc(x.r||x.f||"")+'">'}).join(""):"")+G.filter(function(g){return !seen[g.toLowerCase()]}).map(function(g){return '<option value="'+esc(g)+'" label="Gewerk">'}).join("");
}

/* ---------- Teams-Chat ---------- */
function pjChat(){
  var pr=S.project; if(!pr){toast("Bitte zuerst ein Projekt wählen.");return}
  var u=pjGet(pr).chat.u;
  if(u){ var w=window.open(u,"_blank","noopener"); if(!w) toast("Das Fenster wurde blockiert. Der Link steht unter „Projekt“."); return }
  pjOpen("chat");
  toast("Noch kein Chat-Link. Hier den Link zum Teams-Kanal oder Chat eintragen.");
}

/* ---------- Dialog ---------- */
function pjOpen(tab){
  if(!S.project){toast("Bitte zuerst ein Projekt wählen.");return}
  pj.itMode=tab==="it";
  if(pj.itMode) pj.tab="it";
  else { tab=tab||pj.ptab||"ob"; if(tab==="it") tab="ob"; pj.tab=pj.ptab=tab }
  $("projSet").hidden=false; pjRender();
}
function pjClose(){$("projSet").hidden=true; pjWhoRefresh()}
function pjTabs(){
  if(pj.itMode) return "";   /* IT und Technik: eigene Ansicht ohne Projekt-Reiter */
  var T=[["chat","Chat"],["ppl","Beteiligte"],["st","Status"],["tpl","Vorlagen"]].concat(Object.keys(RM_TABS).filter(function(k){return k!=="it"}).map(function(k){return [k,RM_TABS[k]]}));
  var ORDER=["ob","ppl","rm","lf","dc","eb","bs","rl","cr","pi","chat","tpl","st","bu"];
  T.sort(function(a,b){ var i=ORDER.indexOf(a[0]), k=ORDER.indexOf(b[0]); return (i<0?99:i)-(k<0?99:k) });
  return '<div class="pjtabs" role="tablist">'+T.map(function(t){return '<button type="button" role="tab" data-tab="'+t[0]+'" aria-selected="'+(pj.tab===t[0])+'">'+t[1]+'</button>'}).join("")+'</div>';
}
function pjRender(){
  var pr=S.project; if(!pr) return;
  $("pjTitle").textContent=(pj.itMode?"IT und Technik · ":"Projekt · ")+pr;
  var p=pjGet(pr), h=pjTabs();
  if(pj.tab==="chat"){
    h+='<div class="help" style="margin:0 0 10px">Der Chat läuft in Microsoft Teams. Hier hinterlegst du den Link zum Kanal oder Chat dieses Projekts. Der Knopf „Chat“ in der Seitenleiste öffnet ihn.</div>'+
      '<div class="field"><label for="pjChatU">Link zum Teams-Kanal oder Chat (https)</label><input type="url" id="pjChatU" maxlength="1500" value="'+esc(p.chat.u)+'" placeholder="https://teams.microsoft.com/…" autocomplete="off" style="width:100%"></div>'+
      '<div class="acts"><button type="button" data-act="chatOpen"'+(p.chat.u?'':' disabled')+'>Chat öffnen</button><button type="button" class="primary" data-act="chatSave">Speichern</button></div><div class="help" id="pjMsg"></div>'+
      '<p class="help">So findest du den Link: In Teams beim Kanal „⋯“ → „Link zum Kanal abrufen“ (bei einem Gruppenchat über die Chat-Optionen). Der Link wird mit dem Projekt im Team gesichert, die anderen Geräte bekommen ihn beim Abgleich.</p>'+'<div class="field" style="margin-top:14px"><label class="chk"><input type="checkbox" id="pjClosed"'+((p.lf&&p.lf.closed==="1")?' checked':'')+'><span>Projekt ist abgeschlossen (erscheint nicht mehr in der Übersicht offener Projekte)</span></label></div>';
  } else if(pj.tab==="ppl"){
    var l=p.ppl.l.filter(function(x){return !x.del}).sort(function(a,b){return (a.r||"").localeCompare(b.r||"","de")||a.n.localeCompare(b.n,"de")});
    h+='<div class="help" style="margin:0 0 10px">Wer ist am Projekt beteiligt? Aus dieser Liste wählst du die Zuständigen bei Aufgaben und Terminen. Du kannst dort auch jederzeit einen anderen Namen frei eintippen. Hier stehen Kunden, Gewerke und Fremdfirmen. Deine eigenen Kollegen findest du im Reiter „Kollegen“ (dort auch die interne Kollegenliste).</div><div id="pjPpl">'+
      (l.length?l.map(function(x){return '<div class="pjp" data-id="'+esc(x.id)+'"><input type="color" class="gcol" data-f="c" value="'+esc(pjColorOf(pr,x.n)||"#667085")+'" aria-label="Farbe"><div class="pjg"><input type="text" data-f="n" value="'+esc(x.n)+'" placeholder="Name" aria-label="Name" maxlength="80"><input type="text" data-f="r" list="pjRoles" value="'+esc(x.r)+'" placeholder="Rolle" aria-label="Rolle" maxlength="60"><input type="text" data-f="f" value="'+esc(x.f)+'" placeholder="Firma" aria-label="Firma" maxlength="80"><input type="tel" data-f="t" value="'+esc(x.t)+'" placeholder="Telefon" aria-label="Telefon" maxlength="40"><input type="tel" data-f="mo" value="'+esc(x.mo||"")+'" placeholder="Mobil" aria-label="Mobil" maxlength="40"><input type="email" data-f="e" value="'+esc(x.e)+'" placeholder="E-Mail" aria-label="E-Mail" maxlength="120"><input type="tel" data-f="fx" value="'+esc(x.fx||"")+'" placeholder="Fax" aria-label="Fax" maxlength="40"><input type="text" data-f="w" value="'+esc(x.w||"")+'" placeholder="Internet" aria-label="Internet" maxlength="120"><input type="text" data-f="a" value="'+esc(x.a||"")+'" placeholder="Adresse (Straße, PLZ Ort)" aria-label="Adresse" maxlength="160" style="grid-column:1/-1"></div><button type="button" class="small danger" data-act="pDel" aria-label="Entfernen">✕</button></div>'}).join(""):'<div class="empty">Noch niemand eingetragen.</div>')+
      '</div><datalist id="pjRoles">'+PJ_ROLES.map(function(r){return '<option value="'+esc(r)+'">'}).join("")+'</datalist><div class="acts"><button type="button" class="primary" data-act="pAdd">+ Person</button></div>';
  } else if(pj.tab==="st"){
    var own=p.stl.l.filter(function(x){return !x.del}).length>0, sl=pjStatuses(pr);
    h+='<div class="help" style="margin:0 0 10px">Die Status gelten für die Aufgaben dieses Projekts. Jeder Status gehört zu einer Art: „offen“, „in Arbeit“, „erledigt“ oder „blockiert“. Die Art bestimmt, wie er in Statistik, Termin-Fortschritt und Protokoll zählt. '+(own?'Dieses Projekt hat eine eigene Liste.':'Dieses Projekt nutzt noch die Standardliste, jede Änderung legt eine eigene an.')+'</div><div id="pjSt">'+
      sl.map(function(x,i){return '<div class="pjs" data-id="'+esc(x.id)+'"><input type="color" data-f="c" value="'+esc(pjColor(x.c))+'" aria-label="Farbe"><input type="text" data-f="n" value="'+esc(x.n)+'" maxlength="30" aria-label="Name"><select data-f="k" aria-label="Art">'+PJ_KINDS.map(function(k){return '<option'+(k===x.k?' selected':'')+'>'+k+'</option>'}).join("")+'</select><button type="button" class="small" data-act="sUp"'+(i?'':' disabled')+' aria-label="nach oben">↑</button><button type="button" class="small danger" data-act="sDel" aria-label="Entfernen">✕</button></div>'}).join("")+
      '</div><div class="acts"><button type="button" data-act="sStd">Als Standard für neue Projekte speichern</button><button type="button" data-act="sReset">Auf Standard zurücksetzen</button><button type="button" class="primary" data-act="sAdd">+ Status</button></div><div class="help" id="pjMsg"></div>';
  } else if(RM_TABS[pj.tab]){
    h+=rmRenderTab(pr,p);
  } else {
    var tp=pjTpls();
    h+='<div class="help" style="margin:0 0 10px">Vorlagen füllen ein Projekt mit Status, Beteiligten, Terminen und Aufgaben. Es wird nur hinzugefügt, nichts gelöscht.</div>'+
      '<div class="field"><label for="pjTpl">Vorlage</label><select id="pjTpl" style="width:100%"><option value="dent">Dental/Montage (Praxis)</option>'+tp.map(function(t){return '<option value="'+esc(t.id)+'">Eigene: '+esc(t.n)+'</option>'}).join("")+'</select></div>'+
      '<div class="field"><label for="pjTplStart">Startdatum für die Termine</label><input type="date" id="pjTplStart" value="'+sdStr(sdNext(sdToday(),5))+'" style="width:100%;min-height:46px;font:inherit;border:1px solid var(--line);border-radius:10px;padding:8px;background:var(--surface);color:var(--ink)"></div>'+
      '<div class="pjck"><label class="chk"><input type="checkbox" id="pjTA" checked><span>Status</span></label><label class="chk"><input type="checkbox" id="pjTB" checked><span>Beteiligte (Rollen)</span></label><label class="chk"><input type="checkbox" id="pjTC" checked><span>Termine und Gewerke</span></label><label class="chk"><input type="checkbox" id="pjTD" checked><span>Aufgaben (Checklisten)</span></label></div>'+
      '<div class="acts"><button type="button" class="primary" data-act="tApply">Vorlage anwenden</button><button type="button" class="danger" data-act="tDel"'+(tp.length?'':' disabled')+'>Eigene Vorlage löschen</button></div>'+
      '<h3 style="margin:16px 0 6px">Aktuelles Projekt als Vorlage speichern</h3><div class="row"><input type="text" id="pjTplName" maxlength="40" placeholder="Name der Vorlage" autocomplete="off" style="flex:1"><button type="button" data-act="tSave">Speichern</button></div>'+
      '<div class="help" id="pjMsg"></div><p class="help">Gespeichert werden Status, Beteiligte, Gewerke, Termine (mit Abständen zum ersten Termin) und Aufgaben ohne Datum. Eigene Vorlagen liegen auf diesem Gerät. Grundriss-Vorlagen findest du bei „Grundriss“ unter „+ aus Vorlage“.</p>';
  }
  $("pjBody").innerHTML=h;
}
function pjMsg(t,bad){var m=$("pjMsg"); if(m){m.textContent=t||""; m.className="help"+(bad?" bad":"")}}

/* ---------- Vorlagen ---------- */
function pjTpls(){var l=store.get("bf_tpls",[]); return Array.isArray(l)?l.filter(function(t){return t&&t.id&&t.n}):[]}
/* eingebaute Vorlage nach dem Ablauf eines Dentalprojekts (Montageleiter) */
var PJ_DENT={
  stl:[{n:"Offen",k:"offen",c:"#B3261E"},{n:"Rückfrage offen",k:"offen",c:"#1565C0"},{n:"In Arbeit",k:"in Arbeit",c:"#B4600A"},{n:"Wartet auf Freigabe",k:"in Arbeit",c:"#8D6E00"},{n:"Blockiert",k:"blockiert",c:"#6B2FA0"},{n:"Erledigt",k:"erledigt",c:"#1D7A3E"}],
  ppl:["Kunde","Praxisinhaber","Ansprechpartner Praxis","Montageleiter","Fachberater","Außendienst","Innendienst","Planung","Techniker","CAD/CAM-Techniker","IT-Techniker","Architekt","Bauleitung","Elektro","Sanitär","Trockenbau","Estrich","Netzwerkfirma","Schreiner","Maler"],
  tr:{"Henry Schein":5,"Fa. Denk":5,"Mann Möbel":5,"Praxis":5,"Elektro":5,"Sanitär":5,"Trockenbau":5,"Estrich":5,"Maler":5,"Netzwerk / IT":5},
  /* Phase, dann Vorgänge: [Name, Arbeitstage, Gewerk, Vorgänger (Namen)]; Meilenstein: Tage 0 */
  sch:[
    ["Grundlagen",[["Objektaufnahme",2,"Henry Schein"],["Erstbegehungsprotokoll",1,"Henry Schein",["Objektaufnahme"]],["Grundlagenbericht",2,"Henry Schein",["Erstbegehungsprotokoll"]]]],
    ["Planung",[["Planungsbesprechung",1,"Henry Schein",["Grundlagenbericht"]],["Installationsplan erstellen",5,"Henry Schein",["Planungsbesprechung"]],["Planfreigabe Kunde",5,"Praxis",["Installationsplan erstellen"]]]],
    ["Vorbereitung",[["Auftrag und Pläne prüfen",2,"Henry Schein",["Planfreigabe Kunde"]],["Baustelle besichtigen",1,"Henry Schein",["Auftrag und Pläne prüfen"]],["Elektro Rohinstallation",5,"Elektro",["Baustelle besichtigen"]],["Sanitär Rohinstallation",5,"Sanitär",["Baustelle besichtigen"]],["Trockenbau",5,"Trockenbau",["Elektro Rohinstallation","Sanitär Rohinstallation"]],["Estrich",3,"Estrich",["Trockenbau"]],["Maler",3,"Maler",["Estrich"]],["Netzwerk und IT vorbereiten",2,"Netzwerk / IT",["Maler"]],["Techniker einplanen",1,"Henry Schein",["Baustelle besichtigen"]]]],
    ["Montage",[["Anlieferung",1,"Henry Schein",["Netzwerk und IT vorbereiten","Techniker einplanen"]],["Montage Behandlungseinheiten",5,"Henry Schein",["Anlieferung"]],["Funktionsprüfung",2,"Henry Schein",["Montage Behandlungseinheiten"]],["Einweisung",1,"Henry Schein",["Funktionsprüfung"]]]],
    ["Abschluss",[["Restpunkte abarbeiten",3,"Henry Schein",["Einweisung"]],["Abnahme",0,"",["Restpunkte abarbeiten"]],["Dokumentation fertigstellen",2,"Henry Schein",["Abnahme"]]]]
  ],
  tasks:["Vor Montage: Auftrag geprüft","Vor Montage: Pläne geprüft","Vor Montage: Baustelle besucht","Vor Montage: Elektro fertig","Vor Montage: Sanitär fertig","Vor Montage: Techniker eingeplant","Montage: Lieferung vollständig","Montage: Montage abgeschlossen","Montage: Funktionsprüfung abgeschlossen","Montage: Einweisung durchgeführt","Abschluss: Restpunkte dokumentiert","Abschluss: Übergabe erfolgt","Abschluss: Dokumentation fertig"]
};
function pjDentAsTpl(start){
  var items=[], byName={}, o=0;
  PJ_DENT.sch.forEach(function(ph){
    var pid=pjId("s"); items.push({id:pid,p:"",n:ph[0],g:"",s:start,d:1,ph:true,md:"a",dp:[],pr:0,tk:[],nt:"",o:++o,m:Date.now()});
    ph[1].forEach(function(v){
      var id=pjId("s"); byName[v[0]]=id;
      var it={id:id,p:pid,n:v[0],g:v[2]||"",s:start,d:Math.max(1,v[1]),md:"a",dp:(v[3]||[]).map(function(n){return byName[n]}).filter(Boolean),pr:0,tk:[],nt:"",o:++o,m:Date.now()};
      if(v[1]===0){it.ms=true;it.d=1}
      items.push(it);
    });
  });
  return items;
}
function pjApply(tplId){
  var pr=S.project, doDo=function(id){return $(id)&&$(id).checked}, start=$("pjTplStart").value, sn=sdNum(start);
  if(isNaN(sn)){pjMsg("Bitte ein Startdatum wählen.",true);return}
  var tpl=tplId==="dent"?null:pjTpls().filter(function(t){return t.id===tplId})[0];
  if(tplId!=="dent"&&!tpl){pjMsg("Die Vorlage wurde nicht gefunden.",true);return}
  var n={st:0,pp:0,it:0,tk:0}, d=tkData(pr), p=pjGet(pr);
  if(doDo("pjTA")){
    var src=tpl?tpl.stl:PJ_DENT.stl, now=Date.now();
    var old=p.stl.l.map(function(x){ var c=JSON.parse(JSON.stringify(x)); c.del=true; c.m=now; return c });
    var nl=pjCleanSt(src.map(function(x,i){return {id:pjId("st"),n:x.n,k:x.k,c:x.c,o:i,m:now}}));
    if(pjValidSt(nl)){ p.stl.l=old.concat(nl); p.stl.m=now; n.st=nl.length }
  }
  if(doDo("pjTB")){
    var have={}; p.ppl.l.forEach(function(x){ if(!x.del) have[(x.r||"")+"|"+(x.n||"")]=1 });
    var people=tpl?tpl.ppl:PJ_DENT.ppl.map(function(r){return {n:r,r:r,f:"",t:"",e:""}});
    people.forEach(function(x){ var k=(x.r||"")+"|"+(x.n||""); if(have[k]) return; p.ppl.l.push({id:pjId("p"),n:String(x.n||x.r||"").slice(0,80),r:String(x.r||"").slice(0,60),f:String(x.f||"").slice(0,80),t:String(x.t||"").slice(0,40),e:String(x.e||"").slice(0,120),m:Date.now()}); n.pp++ });
  }
  d.pj=p;
  if(doDo("pjTC")){
    var s=schGet(pr), items;
    if(tpl){
      var idm={}; tpl.items.forEach(function(x){idm[x.id]=pjId("s")});
      items=tpl.items.map(function(x){ var c=JSON.parse(JSON.stringify(x)); c.id=idm[x.id]; c.p=x.p?(idm[x.p]||""):""; c.dp=(x.dp||[]).map(function(q){return idm[q]}).filter(Boolean); c.tk=[]; c.s=sdStr(sn+(x.so||0)); c.pr=0; delete c.so; delete c.as; delete c.ae; delete c.hi; c.m=Date.now(); return c });
      Object.keys(tpl.tr||{}).forEach(function(g){ if(!Object.prototype.hasOwnProperty.call(s.tr,g)) s.tr[g]=sdWdN(tpl.tr[g]) });
    } else {
      items=pjDentAsTpl(sdStr(sn)); Object.keys(PJ_DENT.tr).forEach(function(g){ if(!Object.prototype.hasOwnProperty.call(s.tr,g)) s.tr[g]=PJ_DENT.tr[g] });
    }
    var top=schLive(s).filter(function(x){return !x.p}).reduce(function(m,x){return Math.max(m,x.o||0)},0);
    items.forEach(function(x){ if(!x.p) x.o=(x.o||0)+top });
    s.items=s.items.concat(items); s.trm=Date.now(); d.sch=s; n.it=items.length;
  }
  if(doDo("pjTD")){
    var list=tpl?tpl.tasks:PJ_DENT.tasks.map(function(w){return {was:w,wer:""}});
    list.forEach(function(t){ var was=String(t.was||"").trim().slice(0,300); if(!was||tkFind(d.list,was,t.wer)) return; d.list.push({id:tkNewId(),was:was,wer:String(t.wer||"").trim().slice(0,80),bis:"",status:"offen",m:Date.now(),src:"vorlage"}); n.tk++ });
  }
  tkWrite(pr,d); if(typeof schRefresh==="function") schRefresh(); tkBar(); pjWhoRefresh();
  pjMsg("Angewendet: "+n.st+" Status, "+n.pp+" Beteiligte, "+n.it+" Termine, "+n.tk+" Aufgaben.");
}
function pjSaveTpl(){
  var pr=S.project, name=$("pjTplName").value.trim().slice(0,40); if(!name){pjMsg("Bitte einen Namen eintragen.",true);return}
  var p=pjGet(pr), s=schGet(pr), live=schLive(s), mn=null;
  live.forEach(function(x){ var n=sdNum(x.s); if(!isNaN(n)&&(mn===null||n<mn)) mn=n });
  var items=live.map(function(x){ var c=JSON.parse(JSON.stringify(x)); c.so=isNaN(sdNum(x.s))||mn===null?0:sdNum(x.s)-mn; delete c.s; c.s=""; delete c.m; delete c.as; delete c.ae; delete c.hi; c.tk=[]; c.pr=0; return c });
  var tp={id:pjId("tp"),n:name,stl:pjStatuses(pr).map(function(x){return {n:x.n,k:x.k,c:x.c}}),ppl:p.ppl.l.filter(function(x){return !x.del}).map(function(x){return {n:x.n,r:x.r,f:x.f,t:x.t,e:x.e}}),tr:JSON.parse(JSON.stringify(s.tr||{})),items:items,tasks:tkList(pr).map(function(t){return {was:t.was,wer:t.wer||""}})};
  var all=pjTpls(); all.push(tp); store.set("bf_tpls",all.slice(-30)); pj.tab="tpl"; pjRender(); pjMsg("Vorlage „"+name+"“ gespeichert.");
}

/* ---------- Bedienung ---------- */
$("projSetBtn").addEventListener("click",function(){pjOpen()});
$("pjClose").addEventListener("click",pjClose);
$("pjBody").addEventListener("click",function(e){
  var t=e.target.closest("button"); if(!t) return; var pr=S.project; if(!pr) return;
  if(t.getAttribute("data-tab")){ pj.tab=t.getAttribute("data-tab"); if(pj.tab!=="it") pj.ptab=pj.tab; pjRender(); return }
  var a=t.getAttribute("data-act"); if(!a) return;
  var p=pjGet(pr), now=Date.now(), row=t.closest(".pjp,.pjs"), id=row?row.getAttribute("data-id"):"";
  if(a==="chatOpen"){ pjChat(); return }
  if(a==="chatSave"){
    var raw=$("pjChatU").value.trim(), u=pjUrl(raw);
    if(raw&&!u){pjMsg("Der Link muss mit https:// beginnen und darf keine Leerzeichen enthalten.",true);return}
    p.chat={u:u,m:now}; pjPut(pr,p); pjRender(); pjMsg(u?"Gespeichert.":"Link entfernt."); return;
  }
  if(a==="pAdd"){ p.ppl.l.push({id:pjId("p"),n:"",r:"",f:"",t:"",e:"",c:SC_PAL[p.ppl.l.length%SC_PAL.length],m:now}); pjPut(pr,p); pjRender(); var ins=$("pjPpl").querySelectorAll(".pjp"); var last=ins[ins.length-1]; if(last){ var f=last.querySelector("input"); if(f) f.focus() } return }
  if(a==="pDel"){
    if(t.getAttribute("data-sure")!=="1"){t.setAttribute("data-sure","1");t.textContent="Löschen?";setTimeout(function(){if(t.isConnected){t.removeAttribute("data-sure");t.textContent="✕"}},3500);return}
    p.ppl.l.forEach(function(x){ if(x.id===id){x.del=true;x.m=now} }); pjPut(pr,p); pjRender(); pjWhoRefresh(); return;
  }
  if(a==="sAdd"||a==="sUp"||a==="sDel"){
    var cur=pjStatuses(pr).map(function(x){return JSON.parse(JSON.stringify(x))});
    if(a==="sAdd") cur.push({id:pjId("st"),n:"Neuer Status",k:"offen",c:"#667085",o:cur.length,m:now});
    if(a==="sUp"){ var i=cur.map(function(x){return x.id}).indexOf(id); if(i>0){ var tmp=cur[i]; cur[i]=cur[i-1]; cur[i-1]=tmp } }
    if(a==="sDel"){
      var rest=cur.filter(function(x){return x.id!==id});
      if(!pjValidSt(rest)){pjMsg("Es muss mindestens einen Status der Art „offen“ und einen der Art „erledigt“ geben.",true);return}
      cur=rest;
    }
    pjSaveSt(pr,p,cur); pjRender(); return;
  }
  if(a==="sStd"){ store.set("bf_stdef",pjStatuses(pr).map(function(x){return {id:x.id,n:x.n,k:x.k,c:x.c}})); pjMsg("Gespeichert. Neue Projekte starten mit dieser Liste."); return }
  if(a==="sReset"){ pjSaveSt(pr,p,pjStdList()); pjRender(); pjMsg("Auf die Standardliste gesetzt."); return }
  if(a==="tApply"){ pjApply($("pjTpl").value); return }
  if(a==="tSave"){ pjSaveTpl(); return }
  if(a==="tDel"){
    var sel=$("pjTpl").value; if(sel==="dent"){pjMsg("Die eingebaute Vorlage lässt sich nicht löschen.",true);return}
    store.set("bf_tpls",pjTpls().filter(function(x){return x.id!==sel})); pjRender(); pjMsg("Vorlage gelöscht."); return;
  }
});
/* Status der Projektliste speichern: alte Einträge werden als gelöscht markiert, damit der Abgleich sie nicht zurückholt */
function pjSaveSt(pr,p,cur){
  var now=Date.now(), keep={}; cur.forEach(function(x,i){ x.o=i; x.m=now; keep[x.id]=1 });
  var gone=p.stl.l.filter(function(x){return !keep[x.id]&&!x.del}).map(function(x){ var c=JSON.parse(JSON.stringify(x)); c.del=true; c.m=now; return c });
  var oldDel=p.stl.l.filter(function(x){return !keep[x.id]&&x.del});
  p.stl={l:pjCleanSt(cur).concat(gone,oldDel),m:now}; pjPut(pr,p);
}
$("pjBody").addEventListener("change",function(e){
  var el=e.target, pr=S.project; if(!pr||!el.getAttribute) return; var f=el.getAttribute("data-f"); if(!f) return;
  var p=pjGet(pr), now=Date.now();
  var rowP=el.closest(".pjp"), rowS=el.closest(".pjs");
  if(rowP){
    var id=rowP.getAttribute("data-id");
    p.ppl.l.forEach(function(x){ if(x.id===id){ x[f]=el.value.trim(); x.m=now } });
    pjPut(pr,p); pjWhoRefresh();
  } else if(rowS){
    var cur=pjStatuses(pr).map(function(x){return JSON.parse(JSON.stringify(x))}), sid=rowS.getAttribute("data-id");
    cur.forEach(function(x){ if(x.id===sid){ x[f]=f==="n"?(el.value.trim()||x.n):el.value } });
    if(!pjValidSt(cur)){pjMsg("Es muss mindestens einen Status der Art „offen“ und einen der Art „erledigt“ geben.",true);pjRender();return}
    pjSaveSt(pr,p,cur); if(f==="k") pjRender();
  }
});
document.addEventListener("keydown",function(e){ if(e.key==="Escape"&&!$("projSet").hidden&&$("schEdit").hidden){ e.stopImmediatePropagation(); pjClose() } },true);
