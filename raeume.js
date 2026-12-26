"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Räume, Dokumente, Lieferung, Kollegen, Besprechungen, Erstbegehung, Planrückläufer, Feiertage und der Einsatzbrief (PDF).
   Alles liegt im Projekt-Datensatz (Feld "pj", siehe projekt.js) und wird mit dem Team abgeglichen. Nur die Kollegenliste (bf_staff)
   und die Fotos der Erstbegehung liegen auf diesem Gerät. Dokumente werden nur als Name und Link geführt, die Dateien bleiben in SharePoint. */
var RM_DM=[["","–"],["entsorgen","entsorgen"],["aufheben","aufheben (Kunde behält)"],["vertragen","vertragen (zur Weiterverwendung)"]];
var RM_DK=[["Lieferschein","Lieferschein"],["Auftragsbestätigung","Auftragsbestätigung"],["Angebot","Angebot"],["Plan","Plan"],["Sonstiges","Sonstiges"]];
var RM_HK=[["","–"],["Firmenplan","Firmenplan"],["Möbelplan","Möbelplan (Schreiner)"],["Gewerk","Gewerkeplan"]];
var RM_GW=[["","–"],["Elektro","Elektro"],["Sanitär","Sanitär"],["Lüftung/Klima","Lüftung / Klima"],["Trockenbau","Trockenbau"],["Estrich/Boden","Estrich / Boden"],["Maler","Maler"],["Architekt","Architekt"],["Sonstiges","Sonstiges"]];
var RM_DF={art:"",hk:"",gw:"",rm:"",grp:"art"};
var RM_ST=[["","nicht vorgewählt"],["mon","bei Montagestart"],["dem","bei Demontagestart"],["both","bei Montage und Demontage"]];
var RM_BT=["Planungsbesprechung","Baubesprechung","Abnahme","Sonstige"];
var RM_EB=["Zufahrt und Parken","Türen, Aufzug, Treppenhaus","Lagerplatz","Zugang, Schlüssel, Arbeitszeiten","Sicherheit"];
var RM_PS=[["zur Freigabe","zur Freigabe"],["freigegeben","freigegeben"],["Änderung nötig","Änderung nötig"]];
var rm={bsNew:null,out:"",crV:"pr"};
var RM_EXT={};

function rmId(p){return p+Date.now().toString(36)+Math.random().toString(36).slice(2,5)}
function rmRooms(pr){return pjLive(pjGet(pr),"rm").sort(function(a,b){return (a.fl||"").localeCompare(b.fl||"","de")||(a.n||"").localeCompare(b.n||"","de")})}
function rmOpts(a,cur){return a.map(function(o){return '<option value="'+esc(o[0])+'"'+(String(cur||"")===o[0]?" selected":"")+'>'+esc(o[1])+'</option>'}).join("")}
function rmFld(f,v,x){
  var id=' data-rf="'+f.f+'"', lb='<label class="sub">'+esc(f.l)+'</label>';
  if(f.t==="chk") return '<label class="chk" style="margin:6px 0"><input type="checkbox"'+id+(v?" checked":"")+'><span>'+esc(f.l)+'</span></label>';
  if(f.t==="area") return '<div class="field">'+lb+'<textarea'+id+' rows="'+(f.r||3)+'" maxlength="1500" style="width:100%">'+esc(v||"")+'</textarea></div>';
  if(f.t==="sel") return '<div class="field">'+lb+'<select'+id+' style="width:100%">'+rmOpts(typeof f.o==="function"?f.o():f.o,v)+'</select></div>';
  if(f.t==="date") return '<div class="field">'+lb+'<input type="date"'+id+' value="'+esc(v||"")+'" style="width:100%;min-height:46px;font:inherit;border:1px solid var(--line);border-radius:10px;padding:8px;background:var(--surface);color:var(--ink)"></div>';
  return '<div class="field">'+lb+'<input type="text"'+id+(f.dl?' list="'+f.dl+'"':'')+' maxlength="'+(f.mx||120)+'" value="'+esc(v||"")+'" style="width:100%" autocomplete="off"></div>';
}
function rmRoomOpts(pr){return [["","alle Räume"]].concat(rmRooms(pr).map(function(r){return [r.id,r.n||"Raum"]}))}
var RM_SPEC={
  rm:{add:"+ Raum",title:function(x){return x.n||"Neuer Raum"},help:"Räume sind unabhängig vom Grundriss. Hier sammelst du alles, was die Techniker pro Raum brauchen. Daraus entsteht der Einsatzbrief (PDF).",
    f:[{f:"n",l:"Raum",mx:60},{f:"fl",l:"Etage / Bereich",mx:40},{f:"ms",l:"Montagestart",t:"date"},{f:"ds",l:"Demontagestart",t:"date"},{f:"tech",l:"Techniker (Namen, mit Komma)",dl:"rmCrew",mx:200},{f:"fb",l:"Fußbodenheizung vorhanden",t:"chk"},{f:"ori",l:"Ausrichtung der Geräte",mx:160},{f:"dm",l:"Altgerät bei Demontage",t:"sel",o:RM_DM},{f:"dmi",l:"Demontage-Info",t:"area",r:2},{f:"bes",l:"Besonderheiten",t:"area",r:2},{f:"dev",l:"Geräte (eine Zeile je Gerät)",t:"area",r:4},{f:"mat",l:"Material (eine Zeile je Position)",t:"area",r:3}]},
  dc:{add:"+ Dokument",title:function(x){return (x.k||"Dokument")+(x.hk?" · "+x.hk:"")+(x.gw?" "+x.gw:"")+": "+(x.pn?x.pn+" ":"")+(x.n||"ohne Namen")},help:"Dokumente bleiben in SharePoint. Hier trägst du Name und Link ein und wählst vor, wann sie den Technikern im Einsatzbrief angezeigt werden. Angehängte PDFs und Fotos werden sofort in Teams gesichert und erscheinen nach spätestens einer Minute auf deinen anderen Geräten.",
    f:[{f:"n",l:"Name",mx:120},{f:"k",l:"Art",t:"sel",o:RM_DK},{f:"hk",l:"Herkunft (bei Plänen)",t:"sel",o:RM_HK},{f:"gw",l:"Gewerk (bei Gewerkeplänen)",t:"sel",o:RM_GW},{f:"pn",l:"Plannummer",mx:40},{f:"sd",l:"Stand (z. B. 12.11.2026 oder Index C)",mx:30},{f:"u",l:"Link (https, aus SharePoint/Teams)",mx:1500},{f:"rm",l:"Für Raum",t:"sel",o:function(){return rmRoomOpts(S.project)}},{f:"st",l:"Automatisch bereitstellen",t:"sel",o:RM_ST},{f:"ps",l:"Seiten im Einsatzbrief (z. B. 1-3,5; leer = alle)",mx:40},{f:"nt",l:"Hinweis",mx:200}]},
  cr:{add:"+ Kollege",title:function(x){return x.n||"Kollege"},help:"Die Kollegen dieses Projekts. Sie sind getrennt von den Projektbeteiligten (Gewerke, Kunde, IT).",
    f:[{f:"n",l:"Name",mx:80},{f:"f",l:"Funktion",mx:60},{f:"reg",l:"Region",mx:40},{f:"q",l:"Qualifikation",mx:80},{f:"t",l:"Telefon",mx:40}]},
  eb:{add:"+ Punkt",title:function(x){return x.t||"Neuer Punkt"},help:"Checkliste für die Erstbegehung. Punkte kannst du frei ändern, löschen und ergänzen.",
    f:[{f:"t",l:"Punkt",mx:100},{f:"ok",l:"erledigt / geprüft",t:"chk"},{f:"nt",l:"Notiz",t:"area",r:2}]},
  rl:{add:"+ Plan zur Freigabe",title:function(x){return (x.n||"Plan")+" · "+(x.st||"zur Freigabe")},help:"Pläne, die der Kunde oder ein Gewerk freigeben muss. Überfällige Fristen meldet die App beim Öffnen.",
    f:[{f:"n",l:"Plan",mx:100},{f:"st",l:"Status",t:"sel",o:RM_PS},{f:"fr",l:"Frist",t:"date"},{f:"nt",l:"Notiz",mx:200}]},
  bu:{add:"+ Betriebsurlaub",title:function(x){return x.n||"Betriebsurlaub"},help:"Betriebsurlaub zählt in den Terminen wie ein Feiertag, außer bei Gewerken mit „Feiertage arbeiten“ oder 7-Tage-Woche.",
    f:[{f:"n",l:"Bezeichnung",mx:60},{f:"a",l:"von",t:"date"},{f:"b",l:"bis",t:"date"}]}
};
function rmLiveSorted(pr,k){
  var l=pjLive(pjGet(pr),k);
  if(k==="rm") return rmRooms(pr);
  if(k==="bu"||k==="rl") return l.sort(function(a,b){return (a.a||a.fr||"9999").localeCompare(b.a||b.fr||"9999")});
  return l;
}
function rmList(pr,k){
  var S0=RM_SPEC[k], l=rmLiveSorted(pr,k), h='<div class="help" style="margin:0 0 10px">'+S0.help+'</div>';
  if(k==="rm"){
    h+='<div class="row" style="margin-bottom:8px"><select id="rmMode" aria-label="Einsatzbrief für" style="flex:1"><option value="mon">Einsatzbrief Montage</option><option value="dem">Einsatzbrief Demontage</option><option value="both">Einsatzbrief Montage und Demontage</option></select><button type="button" data-r="briefAll"'+(l.length?'':' disabled')+'>Alle Räume (PDF)</button></div>';
    h+='<datalist id="rmCrew">'+pjLive(pjGet(pr),"cr").map(function(x){return '<option value="'+esc(x.n)+'">'}).join("")+'</datalist>';
  }
  if(k==="eb") h+='<div class="row" style="margin-bottom:8px"><button type="button" data-r="ebStd">Standardpunkte laden</button></div>';
  if(k==="bu"){
    var y=new Date().getFullYear(), hol=[]; [y,y+1].forEach(function(yy){ var H=sdHol(yy); Object.keys(H).map(Number).sort(function(a,b){return a-b}).forEach(function(n){ if(n>=sdToday()) hol.push(sdFmt(n).slice(0,6)+yy+" "+H[n]) }) });
    h+='<div class="help" style="margin:0 0 10px"><b>Feiertage in Bayern</b> (zählen als frei): '+esc(hol.slice(0,14).join(" · "))+'</div>';
  }
  var dcG=function(x){ var g=RM_DF.grp; if(g==="hk") return x.hk||"Ohne Herkunft"; if(g==="gw") return x.gw||"Ohne Gewerk"; if(g==="rm"){ if(!x.rm) return "Ohne Raumzuordnung"; var r=(rmRoomOpts(pr).filter(function(o){return o[0]===x.rm})[0]||[]); return r[1]||"Ohne Raum" } return x.k||"Dokument" };
  if(k==="dc"){
    var tot=l.length; l=l.filter(function(x){ return (!RM_DF.art||x.k===RM_DF.art)&&(!RM_DF.hk||x.hk===RM_DF.hk)&&(!RM_DF.gw||x.gw===RM_DF.gw)&&(!RM_DF.rm||x.rm===RM_DF.rm) });
    l=l.slice().sort(function(a,b){ return dcG(a).localeCompare(dcG(b),"de")||String(a.pn||a.n||"").localeCompare(String(b.pn||b.n||""),"de",{numeric:true}) });
    h+='<div class="rmc" style="margin:0 0 10px;padding:8px;border:1px solid var(--line);border-radius:10px"><div class="help" style="margin:0 0 6px"><b>Filter und Gruppierung</b> · '+l.length+' von '+tot+' Einträgen</div><div class="row" style="gap:8px;flex-wrap:wrap">'+
      [["dfArt","Art",[["","alle Arten"]].concat(RM_DK),RM_DF.art],["dfHk","Herkunft",[["","alle"]].concat(RM_HK.slice(1)),RM_DF.hk],["dfGw","Gewerk",[["","alle"]].concat(RM_GW.slice(1)),RM_DF.gw],["dfRm","Raum",[["","alle Räume"]].concat(rmRoomOpts(pr).filter(function(o){return o[0]})),RM_DF.rm],["dfGrp","Gruppieren nach",[["art","Art"],["hk","Herkunft"],["gw","Gewerk"],["rm","Raum"]],RM_DF.grp]].map(function(q){ return '<label class="snap">'+q[1]+' <select id="'+q[0]+'">'+rmOpts(q[2],q[3])+'</select></label>' }).join("")+'</div></div>';
  }
  var dcLast=null;
  h+=l.map(function(x){
    var late=(k==="rl"&&x.st==="zur Freigabe"&&x.fr&&x.fr<isoToday());
    var extra="";
    if(k==="rm") extra='<div class="row"><button type="button" data-r="brief">Einsatzbrief (PDF)</button><button type="button" data-r="geraete">Geräte aus Grundriss übernehmen</button></div>';
    if(k==="cr"){ var rs=rmRooms(pr).filter(function(r){return (r.tech||"").toLowerCase().split(",").map(function(s){return s.trim()}).indexOf((x.n||"").toLowerCase())>=0}).map(function(r){return r.n}); extra='<div class="help">Zugeordnete Räume: '+(rs.length?esc(rs.join(", ")):"keine")+'</div>' }
    if(k==="dc") extra='<div class="row" style="align-items:center;flex-wrap:wrap"><label class="btnlike small" style="cursor:pointer">Datei anhängen (Foto oder PDF)<input type="file" accept="image/*,application/pdf" data-r="dcFile" hidden></label>'+(x.at?'<span class="help" style="margin:0 8px">'+x.at+' Seite(n) lesbar angehängt</span><button type="button" class="small danger" data-r="dcFileDel">Anhang entfernen</button>':'<span class="help" style="margin:0 8px">Ohne Anhang steht nur der Link im Brief.</span>')+'</div>';
    if(k==="rm"){
      var fls=[]; try{ fls=fvFloorsOfProject() }catch(e){}
      extra+='<div class="field"><label class="sub">Bilder im Einsatzbrief (Installationspunkte, Wandverstärkungen mit Maßen)</label>'+(fls.length?fls.map(function(f){return '<label class="chk" style="margin:2px 0"><input type="checkbox" data-rfl="'+esc(f.id)+'"'+((x.fg||[]).indexOf(f.id)>=0?' checked':'')+'><span>Grundriss: '+esc(f.name)+'</span></label>'}).join(""):'<div class="help">Keine Grundrisse in diesem Projekt.</div>')+
        (x.im||[]).map(function(im){return '<div class="row" data-imid="'+esc(im.id)+'" style="align-items:center"><span style="flex:1">'+esc(im.c||"Bild")+'</span><label class="chk" style="margin:0"><input type="checkbox" data-rim="on"'+(im.on!==false?' checked':'')+'><span>im Brief</span></label><button type="button" class="small danger" data-r="imDel">✕</button></div>'}).join("")+
        '<div class="row" style="align-items:center;margin-top:6px"><input type="text" data-imcap placeholder="Beschriftung, z. B. Wandverstärkung 600 mm" maxlength="80" style="flex:1"><label class="btnlike small" style="cursor:pointer">+ Bild<input type="file" accept="image/*,application/pdf" data-r="imAdd" hidden></label></div></div>';
    }
    if(k==="eb") extra='<div class="row" style="align-items:center"><label class="btnlike small" style="cursor:pointer">Foto<input type="file" accept="image/*" capture="environment" data-r="ebPh" hidden></label>'+rmEbThumb(pr,x.id)+'</div>';
    var gh=''; if(k==="dc"){ var gg=dcG(x); if(gg!==dcLast){ dcLast=gg; gh='<h3 style="margin:12px 0 6px">'+esc(gg)+'</h3>' } }
    return gh+'<div class="rmc'+(late?' late':'')+'" data-k="'+k+'" data-id="'+esc(x.id)+'" style="border:1px solid '+(late?'var(--bad,#B3261E)':'var(--line)')+';border-radius:12px;padding:10px;margin:0 0 10px;background:var(--surface)"><div class="row" style="justify-content:space-between;align-items:center"><b>'+esc(S0.title(x))+(late?' · überfällig':'')+'</b><button type="button" class="small danger" data-r="del" aria-label="Löschen">✕</button></div>'+S0.f.map(function(f){return rmFld(f,x[f.f],x)}).join("")+extra+'</div>';
  }).join("")||'<div class="empty">Noch nichts eingetragen.</div>';
  h+='<div class="acts"><button type="button" class="primary" data-r="add">'+esc(S0.add)+'</button></div>';
  return h;
}
function rmEbThumb(pr,id){ var d=null; try{d=store.get("bf_ebph|"+pr+"|"+id,null)}catch(e){} return d?'<img alt="Foto" src="'+esc(d)+'" style="height:56px;border-radius:8px;margin-left:8px">':'' }

/* ---------- Lieferung ---------- */
function rmLief(pr,p){
  var x=p.lf||{};
  function f(k,l,t){return '<div class="field"><label class="sub">'+l+'</label><input type="'+(t||"text")+'" data-lf="'+k+'" maxlength="160" value="'+esc(x[k]||"")+'" style="width:100%"></div>'}
  return '<div class="help" style="margin:0 0 10px">Die Anlieferung ist ein eigener Vorgang. Hier stehen die Angaben dazu. Sie erscheinen im Einsatzbrief. Den Vorgang „Anlieferung“ legst du in den Terminen an (oder über die Vorlage).</div>'+f("d","Liefertermin","date")+(window.lfApi?lfApi.box(pr):"")+f("a","Aufzug (Maße, Tragkraft, Nutzung)")+f("l","Lager vor Ort")+f("p","Parken / Zufahrt")+f("c","Ansprechpartner bei der Anlieferung")+'<div class="field"><label class="sub">Sonstiges</label><textarea data-lf="nt" rows="3" maxlength="500" style="width:100%">'+esc(x.nt||"")+'</textarea></div>';
}

/* ---------- Kollegen (globale Liste auf diesem Gerät) ---------- */
function rmStaff(){var l=store.get("bf_staff",[]); return Array.isArray(l)?l.filter(function(x){return x&&x.id&&x.n&&!x.del}):[]}
function rmStaffAll(){var l=store.get("bf_staff",[]); return Array.isArray(l)?l.filter(function(x){return x&&x.id}):[]}
function rmCrewTab(pr,p){
  var st=rmStaff(), me=store.get("bf_me","");
  var h='<div class="row" style="gap:6px;margin-bottom:10px"><button type="button" class="tool" data-r="crV" data-v="pr" aria-pressed="'+(rm.crV==="pr")+'" style="flex:1">Kollegen in diesem Projekt</button><button type="button" class="tool" data-r="crV" data-v="int" aria-pressed="'+(rm.crV==="int")+'" style="flex:1">Interne Kollegenliste ('+st.length+')</button></div>';
  if(rm.crV==="pr") return h+'<div class="help" style="margin:0 0 8px">Wer von deinen Kollegen arbeitet an <b>diesem Projekt</b>? Das wird mit dem Team abgeglichen und kommt in den Einsatzbrief. Neue Kollegen legst du in der internen Liste an und übernimmst sie von dort mit „Ins Projekt“.</div>'+rmList(pr,"cr");
  h+='<h3 style="margin:6px 0 6px">Interne Kollegenliste (alle Projekte)</h3><div class="help">Deine Stammliste für alle Projekte. Sie wird verschlüsselt im Team abgelegt und mit allen deinen Geräten abgeglichen (siehe unten). Hier legst du Kollegen einmal an und übernimmst sie mit einem Tipp ins Projekt.</div>'+(typeof ksHtml==='function'?ksHtml():'');
  h+=st.map(function(x){return '<div class="row" data-sid="'+esc(x.id)+'" style="align-items:center;margin-bottom:6px"><span style="flex:1"><b>'+esc(x.n)+'</b> · '+esc([x.f,x.reg,x.q,x.e].filter(Boolean).join(" · "))+'</span><button type="button" class="small" data-r="stUse">Ins Projekt</button><button type="button" class="small danger" data-r="stDel" aria-label="Entfernen">✕</button></div>'}).join("");
  h+='<div class="row" style="flex-wrap:wrap"><input type="text" id="stN" placeholder="Name" maxlength="60" style="flex:2"><input type="text" id="stF" placeholder="Funktion" maxlength="40" style="flex:1"><input type="text" id="stR" placeholder="Region" maxlength="30" style="flex:1"><input type="text" id="stQ" placeholder="Qualifikation" maxlength="60" style="flex:1"><input type="email" id="stE" placeholder="E-Mail" maxlength="120" style="flex:1"><button type="button" data-r="stAdd">+ Kollege</button></div>';
  h+='<div class="field" style="margin-top:12px"><label class="sub">Ich bin (für den Filter „Meine“ bei Aufgaben)</label><select id="stMe" style="width:100%"><option value="">– niemand –</option>'+st.map(function(x){return '<option'+(x.n===me?' selected':'')+'>'+esc(x.n)+'</option>'}).join("")+'</select></div>';
  return h;
}

/* ---------- Besprechungen ---------- */
function rmBsList(pr){return pjLive(pjGet(pr),"bs").sort(function(a,b){return (b.d||"").localeCompare(a.d||"")||(b.m||0)-(a.m||0)})}
function rmBsTab(pr){
  var h='<div class="help" style="margin:0 0 10px">Besprechungen nach Art. Beim Anlegen übernimmst du offene Punkte und Entscheidungen der letzten Besprechung gleicher Art. Du kannst vorher einzelne abwählen.</div>';
  if(rm.bsNew){
    var n=rm.bsNew, prev=rmBsList(pr).filter(function(b){return b.ty===n.ty})[0], carry=prev?(prev.p||[]).filter(function(q){return q.st!=="erledigt"}):[];
    h+='<div class="rmc" style="border:1px solid var(--accent);border-radius:12px;padding:10px;margin-bottom:10px"><b>Neue Besprechung</b><div class="field"><label class="sub">Art</label><select id="bsTy" style="width:100%">'+RM_BT.map(function(t){return '<option'+(t===n.ty?" selected":"")+'>'+t+'</option>'}).join("")+'</select></div><div class="field"><label class="sub">Datum</label><input type="date" id="bsD" value="'+esc(n.d)+'" style="width:100%;min-height:46px;font:inherit;border:1px solid var(--line);border-radius:10px;padding:8px"></div>'+
      (carry.length?'<div class="help">Aus der letzten Besprechung ('+esc(prev.d||"")+') übernehmen:</div>'+carry.map(function(q,i){return '<label class="chk" style="margin:4px 0"><input type="checkbox" data-cq="'+i+'" checked><span>'+esc(q.t)+(q.w?' ('+esc(q.w)+')':'')+(q.st==="entschieden"?' · Entscheidung':'')+'</span></label>'}).join(""):'<div class="help">Keine offenen Punkte aus einer früheren Besprechung dieser Art.</div>')+
      '<div class="acts"><button type="button" data-r="bsCancel">Abbrechen</button><button type="button" class="primary" data-r="bsCreate">Anlegen</button></div></div>';
  } else h+='<div class="acts" style="margin-bottom:10px"><button type="button" class="primary" data-r="bsNew">+ Neue Besprechung</button></div>';
  h+=rmBsList(pr).map(function(b){
    return '<div class="rmc" data-k="bs" data-id="'+esc(b.id)+'" style="border:1px solid var(--line);border-radius:12px;padding:10px;margin-bottom:10px;background:var(--surface)"><div class="row" style="justify-content:space-between"><b>'+esc(b.ty||"Besprechung")+' · '+esc(b.d||"")+'</b><button type="button" class="small danger" data-r="del">✕</button></div>'+
      '<div class="field"><label class="sub">Teilnehmer</label><input type="text" data-bf="tn" value="'+esc(b.tn||"")+'" maxlength="300" style="width:100%"></div>'+
      (b.p||[]).map(function(q,i){return '<div class="row" data-qi="'+i+'" style="flex-wrap:wrap;margin-bottom:6px"><input type="text" data-qf="t" value="'+esc(q.t||"")+'" placeholder="Punkt" style="flex:3;min-width:160px" maxlength="300"><input type="text" data-qf="w" value="'+esc(q.w||"")+'" placeholder="Zuständig" list="pjWho" style="flex:1;min-width:90px" maxlength="60"><input type="date" data-qf="bis" value="'+esc(q.bis||"")+'" style="flex:1;min-width:130px"><select data-qf="st" style="flex:1">'+rmOpts([["offen","offen"],["entschieden","Entscheidung"],["erledigt","erledigt"]],q.st||"offen")+'</select><button type="button" class="small danger" data-r="qDel">✕</button></div>'}).join("")+
      '<div class="row"><button type="button" class="small" data-r="qAdd">+ Punkt</button><button type="button" class="small" data-r="bsProt">Protokoll (Text)</button><button type="button" class="small" data-r="bsMail">E-Mail-Entwurf</button></div></div>';
  }).join("");
  if(rm.out) h+='<div class="field"><label class="sub">Entwurf zum Kopieren</label><textarea id="bsOut" rows="12" style="width:100%">'+esc(rm.out)+'</textarea></div>';
  return h;
}
function rmBsText(pr,b,mail){
  var L=[], pp=(b.p||[]);
  if(mail){ L.push("Betreff: "+b.ty+" "+pr+" am "+rmDe(b.d)); L.push(""); L.push("Guten Tag,"); L.push(""); L.push("anbei die Ergebnisse der "+b.ty+" vom "+rmDe(b.d)+" zum Projekt "+pr+"."); L.push("") }
  else { L.push(b.ty.toUpperCase()+" · "+pr); L.push("Datum: "+rmDe(b.d)); if(b.tn) L.push("Teilnehmer: "+b.tn); L.push("") }
  [["entschieden","Entscheidungen"],["offen","Offene Punkte"],["erledigt","Erledigt"]].forEach(function(g){
    var a=pp.filter(function(q){return (q.st||"offen")===g[0]}); if(!a.length) return;
    L.push(g[1]+":"); a.forEach(function(q,i){ L.push("  "+(i+1)+". "+q.t+(q.w?" – "+q.w:"")+(q.bis?" – bis "+rmDe(q.bis):"")) }); L.push("");
  });
  if(mail){ L.push("Bitte meldet euch bei Rückfragen."); L.push(""); L.push("Mit freundlichen Grüßen") }
  return L.join("\n");
}
function rmDe(s){var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s||""); return m?m[3]+"."+m[2]+"."+m[1]:(s||"")}

/* ---------- Einsatzbrief (PDF) ---------- */
function rmBriefLines(pr,r,mode){
  var p=pjGet(pr), L=[], H=function(t){L.push({t:t,b:1,g:8})}, P=function(t){L.push({t:t})}, mn=mode==="mon"?"Montage":mode==="dem"?"Demontage":"Montage und Demontage";
  L.push({t:"Einsatzbrief "+mn,s:15,b:1}); L.push({t:pr+" · Raum: "+(r.n||"")+(r.fl?" ("+r.fl+")":""),s:12,b:1,g:2});
  H("Termine"); if(mode!=="dem") P("Montagestart: "+(rmDe(r.ms)||"offen")); if(mode!=="mon") P("Demontagestart: "+(rmDe(r.ds)||"offen"));
  var lf=p.lf||{}; if(lf.d) P("Anlieferung: "+rmDe(lf.d));
  H("Techniker"); P(r.tech||"noch nicht zugeordnet (mehrere Techniker möglich, Reihenfolge der Räume frei)");
  H("Besonderheiten"); P("Fußbodenheizung: "+(r.fb?"JA, Vorsicht beim Bohren":"nein")); if(r.ori) P("Ausrichtung der Geräte: "+r.ori); if(r.bes) P(r.bes);
  if(mode!=="mon"){ H("Demontage"); P("Altgerät: "+(r.dm||"nicht festgelegt")); if(r.dmi) P(r.dmi) }
  H("Geräte"); var dv=(r.dev||"").split(/\n/).filter(function(s){return s.trim()}); if(dv.length) dv.forEach(function(s){P("- "+s.trim())}); else P("keine Angaben");
  H("Material"); var mt=(r.mat||"").split(/\n/).filter(function(s){return s.trim()}); if(mt.length) mt.forEach(function(s){P("- "+s.trim())}); else P("keine Angaben");
  var low=(r.n||"").toLowerCase(), tk=low?tkList(pr).filter(function(t){return t.status!=="erledigt"&&(t.was+" "+(t.wer||"")).toLowerCase().indexOf(low)>=0}):[];
  H("Aufgaben (offen, mit dem Raumnamen)"); if(tk.length) tk.forEach(function(t){P("- "+t.was+(t.wer?" ("+t.wer+")":"")+(t.bis?" bis "+tkDate(t.bis):""))}); else P("keine");
  var ph=low?S.photos.filter(function(x){return x.project===pr&&(x.loc||"").toLowerCase()===low}):[]; H("Fotos"); P(ph.length+" Foto(s) unter dem Ort „"+(r.n||"")+"“ in BauLog (siehe Teams-Ablage).");
  H("Pläne (aktueller Stand)"); var pls=[]; try{ plansOf().forEach(function(x){pls.push(x.name+" · Stand "+new Date(x.time).toLocaleDateString("de-DE"))}) }catch(e){} try{ (fv.list||[]).filter(function(f){return f.project===pr}).forEach(function(f){pls.push("Grundriss "+f.name+" · Stand "+new Date(f.time).toLocaleDateString("de-DE"))}) }catch(e){} if(pls.length) pls.forEach(function(s){P("- "+s)}); else P("keine");
  var docs=rmDocSel(p,mode,r.id);
  H("Dokumente (vorgewählt)"); if(docs.length) docs.forEach(function(d){P("- "+d.k+(d.hk?" ("+d.hk+(d.gw?" "+d.gw:"")+")":"")+": "+(d.pn?d.pn+" ":"")+d.n+(d.sd?" · Stand "+d.sd:"")+(d.at?" (als Bild im Anhang dieses Briefs)":"")+(d.u&&!d.at?" · "+d.u:""))}); else P("keine vorgewählt");
  var an=[lf.a&&"Aufzug: "+lf.a, lf.l&&"Lager: "+lf.l, lf.p&&"Parken: "+lf.p, lf.c&&"Ansprechpartner: "+lf.c, lf.nt].filter(Boolean);
  if(an.length&&mode!=="dem"){ H("Anlieferung"); an.forEach(function(s){P(s)}) }
  var pp=pjLive(p,"ppl"); H("Kontakte Gewerke und Projektbeteiligte"); if(pp.length) pp.forEach(function(x){P("- "+x.n+" ("+(x.r||x.f||"")+")"+(x.t?" Tel. "+x.t:"")+(x.e?" "+x.e:""))}); else P("keine");
  var cr=pjLive(p,"cr"); if(cr.length){ H("Beteiligte Kollegen"); cr.forEach(function(x){P("- "+x.n+(x.f?" ("+x.f+")":"")+(x.t?" Tel. "+x.t:""))}) }
  return L;
}
function rmTextPdf(pages){   /* pages: Array von Zeilenlisten */
  var objs=[null,null,null,null], pageIds=[], logo=null, logoId=0;
  function add(b){objs.push(b);return objs.length}
  function stream(data){return cat([u8("<< /Length "+data.length+" >>\nstream\n"),data,u8("\nendstream")])}
  function streamD(dict,data){return cat([u8(dict.replace("LEN",String(data.length))+"\nstream\n"),data,u8("\nendstream")])}
  try{ logo=rmLogoGet() }catch(e){ logo=null }
  if(logo) logoId=add(streamD("<< /Type /XObject /Subtype /Image /Width "+logo.w+" /Height "+logo.h+" /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length LEN >>",logo.jpeg));
  pages.forEach(function(lines,pi){
    var cs="", y=800, xo="";
    if(!Array.isArray(lines)){
      var im=lines.img, imId=add(streamD("<< /Type /XObject /Subtype /Image /Width "+im.w+" /Height "+im.h+" /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length LEN >>",im.jpeg));
      xo="/Im1 "+imId+" 0 R ";
      cs+="BT /F2 11 Tf 40 810 Td ("+pdfText(String(lines.cap||"").slice(0,95))+") Tj ET\n";
      var sc=Math.min(515/im.w,740/im.h), iw=im.w*sc, ih=im.h*sc;
      cs+="q "+iw.toFixed(1)+" 0 0 "+ih.toFixed(1)+" 40 "+(795-ih).toFixed(1)+" cm /Im1 Do Q\n";
      lines=[];
    } else if(logo){
      var ls=Math.min(130/logo.w,38/logo.h), lw=logo.w*ls, lh=logo.h*ls;
      cs+="q "+lw.toFixed(1)+" 0 0 "+lh.toFixed(1)+" "+(555-lw).toFixed(1)+" "+(800-lh+30).toFixed(1)+" cm /Im9 Do Q\n"; xo="/Im9 "+logoId+" 0 R "; y=782;
    }
    lines.forEach(function(ln){
      var sz=ln.s||10, wrapN=Math.floor(96*10/sz), parts=wrapText(ln.t,wrapN,40);
      y-=(ln.g||0);
      parts.forEach(function(w){ y-=sz+3; cs+="BT /F"+(ln.b?2:1)+" "+sz+" Tf 40 "+y.toFixed(1)+" Td ("+pdfText(w)+") Tj ET\n" });
    });
    cs+="BT /F1 8 Tf 40 24 Td (BauLog · Seite "+(pi+1)+" von "+pages.length+" · nur für den internen Gebrauch) Tj ET\n";
    var cId=add(stream(u8(cs)));
    pageIds.push(add(u8("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents "+cId+" 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >> "+(xo?"/XObject << "+xo+">> ":"")+">> >>")));
  });
  objs[0]=u8("<< /Type /Catalog /Pages 2 0 R >>");
  objs[1]=u8("<< /Type /Pages /Kids ["+pageIds.map(function(x){return x+" 0 R"}).join(" ")+"] /Count "+pageIds.length+" >>");
  objs[2]=u8("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  objs[3]=u8("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  var out=[u8("%PDF-1.4\n")], pos=9, xref="xref\n0 "+(objs.length+1)+"\n0000000000 65535 f \n";
  objs.forEach(function(o,idx){ var head=u8((idx+1)+" 0 obj\n"), tail=u8("\nendobj\n"); xref+=("0000000000"+pos).slice(-10)+" 00000 n \n"; out.push(head,o,tail); pos+=head.length+o.length+tail.length });
  out.push(u8(xref+"trailer\n<< /Size "+(objs.length+1)+" /Root 1 0 R >>\nstartxref\n"+pos+"\n%%EOF"));
  return new Blob([cat(out)],{type:"application/pdf"});
}
/* Zeilen auf Seiten verteilen: je Raum beginnt eine neue Seite */
function rmPaginate(groups){
  var pages=[];
  groups.forEach(function(lines){
    var cur=[], h=0;
    lines.forEach(function(ln){
      var sz=ln.s||10, n=Math.max(1,Math.ceil(String(ln.t).length/Math.floor(96*10/sz))), add=(ln.g||0)+n*(sz+3);
      if(h+add>760&&cur.length){ pages.push(cur); cur=[]; h=0 }
      cur.push(ln); h+=add;
    });
    if(cur.length) pages.push(cur);
  });
  return pages;
}
function rmBrief(pr,ids,mode){
  var rooms=rmRooms(pr).filter(function(r){return !ids||ids.indexOf(r.id)>=0});
  if(!rooms.length){toast("Es gibt noch keinen Raum.");return Promise.resolve()}
  var p=pjGet(pr), out=[], seen={}, missing=[], floors=[]; try{ floors=fvFloorsOfProject() }catch(e){}
  function addDoc(d){
    if(seen[d.id]||!d.at) return Promise.resolve(); seen[d.id]=1;
    return rmDocGet("d|"+pr+"|"+d.id).then(function(rec){ if(!rec||!rec.pages||!rec.pages.length){ missing.push(d.n||d.k); return } rmPagesImgs(rmPageSel(d.ps,rec.pages.length).map(function(k){return rec.pages[k-1]}),"Anlage: "+d.k+" · "+(d.n||"")).forEach(function(x){out.push(x)}) });
  }
  var chain=Promise.resolve();
  rooms.forEach(function(r){
    chain=chain.then(function(){
      rmPaginate([rmBriefLines(pr,r,mode)]).forEach(function(pg){out.push(pg)});
      (r.fg||[]).forEach(function(fid){ var f=floors.filter(function(x){return x.id===fid})[0]; if(!f) return; var c=null; try{ c=fvRenderFloor(f) }catch(e){} if(c&&c.width) out.push({img:{jpeg:u8(atob(c.toDataURL("image/jpeg",0.82).split(",")[1])),w:c.width,h:c.height},cap:"Raum "+(r.n||"")+" · Grundriss "+f.name+" (Installationspunkte, Maße)"}) });
      var ims=(r.im||[]).filter(function(im){return im.on!==false}), ic=Promise.resolve();
      ims.forEach(function(im){ ic=ic.then(function(){ return rmDocGet("r|"+pr+"|"+r.id+"|"+im.id).then(function(rec){ if(rec&&rec.pages) rmPagesImgs(rec.pages,"Raum "+(r.n||"")+" · "+(im.c||"Bild")).forEach(function(x){out.push(x)}); else missing.push(im.c||"Raumbild") }) }) });
      var dc=Promise.resolve(); rmDocSel(p,mode,r.id).filter(function(d){return d.rm===r.id}).forEach(function(d){ dc=dc.then(function(){return addDoc(d)}) });
      return ic.then(function(){return dc});
    });
  });
  chain=chain.then(function(){ var g=Promise.resolve(); rmDocSel(p,mode,null).filter(function(d){return !d.rm}).forEach(function(d){ g=g.then(function(){return addDoc(d)}) }); return g });
  return chain.then(function(){
    var blob=rmTextPdf(out), name="Einsatzbrief_"+safeName(pr)+(rooms.length===1?"_"+safeName(rooms[0].n||"Raum"):"")+".pdf";
    return deliver(blob,name,"application/pdf").then(function(){ toast("Einsatzbrief erstellt: "+name+(missing.length?". Auf diesem Gerät fehlen Anhänge: "+missing.slice(0,3).join(", ")+".":"")) });
  });
}
/* Geräte eines Raums aus den Grundrissen übernehmen (Raumname muss gleich lauten) */
function rmDevFromPlans(pr,r){
  var rows=[]; try{ rows=fvObjRows() }catch(e){}
  var low=(r.n||"").toLowerCase(), hit=rows.filter(function(o){return o.room&&o.room.toLowerCase()===low});
  return hit.map(function(o){return (o.q>1?o.q+" x ":"")+o.name+(o.art?" · Art.-Nr. "+o.art:"")+(o.z?" · +"+o.z+" mm":"")});
}

/* ---------- Anhänge und Raumbilder (nur auf diesem Gerät, im IndexedDB-Speicher "docs") ---------- */
function rmDocPut(id,pages){ return dbWriteS("docs",function(st){st.put({id:id,pages:pages,time:Date.now()})}) }
function rmDocGet(id){ return openDB().then(function(db){return new Promise(function(res){ var q=db.transaction("docs").objectStore("docs").get(id); q.onsuccess=function(){res(q.result||null)}; q.onerror=function(){res(null)} })}).catch(function(){return null}) }
function rmDocDel(id){ return dbWriteS("docs",function(st){st.delete(id)}).catch(function(){}) }
/* Foto oder PDF in lesbare Seitenbilder umwandeln (PDF: bis zu RM_MAXP Seiten, ab vielen Seiten etwas kleiner, damit der Speicher reicht) */
var RM_MAXP=60;
function rmPage(c,q){ return {u:c.toDataURL("image/jpeg",q||0.72),w:c.width,h:c.height} }
function rmFilePages(file,onProg){
  var isPdf=/pdf/i.test(file.type||"")||/\.pdf$/i.test(file.name||"");
  if(!isPdf) return blobToImage(file).then(function(img){ return [rmPage(scaledCanvas(img,1500))] });
  return plPdfLoad().then(function(L){return file.arrayBuffer().then(function(ab){return L.getDocument({data:ab,isEvalSupported:false,standardFontDataUrl:"pdfjs/standard_fonts/",useSystemFonts:false}).promise})}).then(function(doc){
    var n=Math.min(doc.numPages,RM_MAXP), out=[], i=1, big=n<=10, mid=n<=25, side=big?1500:mid?1250:1050, q=big?0.72:mid?0.68:0.62;
    return (function next(){ if(i>n) return out; if(onProg) onProg(i,n); return plRenderPage(doc,i++).then(function(c){ out.push(rmPage(scaledCanvas(c,side),q)); return next() }) })();
  });
}
/* "1-3,5" -> [1,2,3,5] (nur vorhandene Seiten); leer = alle */
function rmPageSel(spec,n){
  var all=[]; for(var i=1;i<=n;i++) all.push(i);
  spec=String(spec||"").replace(/\s+/g,""); if(!spec) return all;
  var set={}; spec.split(/[,;]/).forEach(function(part){ var m=/^(\d+)(?:-(\d+))?$/.exec(part); if(!m) return; var a=+m[1], b=m[2]?+m[2]:a; if(a>b){var t=a;a=b;b=t} for(var k=a;k<=b&&k<=n;k++) if(k>=1) set[k]=1 });
  var r=all.filter(function(k){return set[k]}); return r.length?r:all;
}
function rmPagesImgs(pages,cap){ return (pages||[]).map(function(pg,i){ return {img:{jpeg:u8(atob(pg.u.split(",")[1])),w:pg.w,h:pg.h},cap:cap+((pages.length>1)?" (Seite "+(i+1)+" von "+pages.length+")":"")} }) }
function rmDocSel(p,mode,roomId){
  return pjLive(p,"dc").filter(function(d){ if(roomId!==null&&d.rm&&d.rm!==roomId) return false; if(!d.st) return false; return mode==="both"||d.st==="both"||d.st===mode });
}

/* ---------- Dialog-Anbindung ---------- */
var RM_TABS={pi:"Plan lesen",rm:"Räume & Einsatzbrief",dc:"Dokumente",lf:"Anlieferung",cr:"Kollegen",bs:"Besprechung",eb:"Erstbegehung",rl:"Planrückläufer",bu:"Feiertage"};
function rmRenderTab(pr,p){
  if(RM_EXT[pj.tab]) return RM_EXT[pj.tab](pr,p);
  if(pj.tab==="pi") return rmPlanTab(pr,p);
  if(pj.tab==="lf") return rmLief(pr,p);
  if(pj.tab==="cr") return rmCrewTab(pr,p);
  if(pj.tab==="bs") return rmBsTab(pr);
  return rmList(pr,pj.tab);
}
function rmGoAfter(){ pjRender() }
function rmCopy(txt){
  try{ if(navigator.clipboard&&navigator.clipboard.writeText){ navigator.clipboard.writeText(txt).then(function(){toast("Kopiert.")},function(){toast("Bitte den Text unten markieren und kopieren.")}); return } }catch(e){}
  toast("Bitte den Text unten markieren und kopieren.");
}
$("pjBody").addEventListener("click",function(e){
  var t=e.target.closest("[data-r]"); if(!t||t.tagName==="INPUT") return; var pr=S.project; if(!pr) return;
  var a=t.getAttribute("data-r"), card=t.closest(".rmc"), k=card?card.getAttribute("data-k"):pj.tab, id=card?card.getAttribute("data-id"):"", p=pjGet(pr);
  if(a==="add"){
    var it={id:rmId(k)}; if(k==="eb") it.t=""; if(k==="rl") it.st="zur Freigabe"; if(k==="dc") it.k="Lieferschein";
    pjSet(pr,k,it); pjRender(); return;
  }
  if(a==="del"){
    if(t.getAttribute("data-sure")!=="1"){ t.setAttribute("data-sure","1"); t.textContent="Löschen?"; setTimeout(function(){ if(t.isConnected){t.removeAttribute("data-sure"); t.textContent="✕"} },3500); return }
    pjRemove(pr,k,id); pjRender(); return;
  }
  if(a==="dcFileDel"){ var dd=pjLive(p,"dc").filter(function(x){return x.id===id})[0]; if(!dd) return; rmDocDel("d|"+pr+"|"+id); dd.at=0; pjSet(pr,"dc",dd); pjRender(); toast("Anhang entfernt."); return }
  if(a==="imDel"){ var rr0=pjLive(p,"rm").filter(function(x){return x.id===id})[0]; if(!rr0) return; var iid=t.closest("[data-imid]").getAttribute("data-imid"); rr0.im=(rr0.im||[]).filter(function(im){return im.id!==iid}); rmDocDel("r|"+pr+"|"+id+"|"+iid); pjSet(pr,"rm",rr0); pjRender(); return }
  if(a==="brief"){ var r=pjLive(p,"rm").filter(function(x){return x.id===id})[0]; if(r) rmBrief(pr,[id],($("rmMode")||{}).value||"mon"); return }
  if(a==="briefAll"){ rmBrief(pr,null,($("rmMode")||{}).value||"mon"); return }
  if(a==="geraete"){
    var rr=pjLive(p,"rm").filter(function(x){return x.id===id})[0]; if(!rr) return;
    var rows=rmDevFromPlans(pr,rr); if(!rows.length){ toast("Kein Grundriss-Raum mit dem Namen „"+(rr.n||"")+"“ gefunden. Der Raumname muss gleich lauten."); return }
    rr.dev=rows.join("\n").slice(0,1500); pjSet(pr,"rm",rr); pjRender(); toast(rows.length+" Geräte übernommen."); return;
  }
  if(a==="ebStd"){ var have={}; pjLive(p,"eb").forEach(function(x){have[x.t]=1}); if(["Zufahrt","Aufzug","Treppenhaus","Parken","Lager","Schlüssel"].some(function(s){return have[s]})){ toast("Die bisherigen Standardpunkte sind schon vorhanden."); return } RM_EB.forEach(function(s){ if(!have[s]) pjSet(pr,"eb",{id:rmId("eb"),t:s}) }); pjRender(); return }
  if(a==="crV"){ rm.crV=t.getAttribute("data-v"); pjRender(); return }
  if(a==="stAdd"){
    var n=$("stN").value.trim(); if(!n){toast("Bitte einen Namen eintragen.");return}
    var l=rmStaffAll(); l.push({id:rmId("st"),n:n.slice(0,60),f:$("stF").value.trim(),reg:$("stR").value.trim(),q:$("stQ").value.trim(),e:($("stE")?$("stE").value.trim():""),m:Date.now()}); store.set("bf_staff",l); if(typeof ksSoon==="function") ksSoon(); pjRender(); return;
  }
  if(a==="stDel"){ var sid=t.closest("[data-sid]").getAttribute("data-sid"); store.set("bf_staff",rmStaffAll().map(function(x){ return x.id===sid?{id:x.id,n:x.n,f:x.f,reg:x.reg,q:x.q,e:x.e,m:Date.now(),del:true}:x })); if(typeof ksSoon==="function") ksSoon(); pjRender(); return }
  if(a==="stUse"){
    var s1=rmStaff().filter(function(x){return x.id===t.closest("[data-sid]").getAttribute("data-sid")})[0]; if(!s1) return;
    if(pjLive(p,"cr").some(function(x){return x.n===s1.n})){ toast("Ist schon im Projekt."); return }
    pjSet(pr,"cr",{id:rmId("cr"),n:s1.n,f:s1.f,reg:s1.reg,q:s1.q,e:s1.e||""}); pjRender(); return;
  }
  if(a==="bsNew"){ rm.bsNew={ty:RM_BT[0],d:isoToday()}; rm.out=""; pjRender(); return }
  if(a==="bsCancel"){ rm.bsNew=null; pjRender(); return }
  if(a==="bsCreate"){
    var ty=$("bsTy").value, d=$("bsD").value||isoToday();
    var prev=rmBsList(pr).filter(function(b){return b.ty===ty})[0], carry=prev?(prev.p||[]).filter(function(q){return q.st!=="erledigt"}):[], pts=[];
    var boxes=$("pjBody").querySelectorAll("[data-cq]"); [].forEach.call(boxes,function(c){ if(c.checked){ var q=carry[+c.getAttribute("data-cq")]; if(q) pts.push({t:q.t,w:q.w||"",bis:q.bis||"",st:q.st==="entschieden"?"entschieden":"offen"}) } });
    pjSet(pr,"bs",{id:rmId("bs"),ty:ty,d:d,tn:prev?prev.tn:"",p:pts}); rm.bsNew=null; pjRender(); return;
  }
  if(a==="qAdd"){ var b=pjLive(p,"bs").filter(function(x){return x.id===id})[0]; if(!b) return; b.p=(b.p||[]).concat([{t:"",w:"",bis:"",st:"offen"}]); pjSet(pr,"bs",b); pjRender(); return }
  if(a==="qDel"){ var b2=pjLive(p,"bs").filter(function(x){return x.id===id})[0]; if(!b2) return; var qi=+t.closest("[data-qi]").getAttribute("data-qi"); b2.p.splice(qi,1); pjSet(pr,"bs",b2); pjRender(); return }
  if(a==="bsProt"||a==="bsMail"){ var b3=pjLive(p,"bs").filter(function(x){return x.id===id})[0]; if(!b3) return; rm.out=rmBsText(pr,b3,a==="bsMail"); pjRender(); rmCopy(rm.out); return }
});
$("pjBody").addEventListener("change",function(e){
  var el=e.target, pr=S.project; if(!pr||!el.getAttribute) return; var p=pjGet(pr);
  var DFM={dfArt:"art",dfHk:"hk",dfGw:"gw",dfRm:"rm",dfGrp:"grp"}; if(DFM[el.id]){ RM_DF[DFM[el.id]]=el.value; pjRender(); return }
  if(el.id==="stMe"){ store.set("bf_me",el.value); toast(el.value?"Filter „Meine“ gilt für "+el.value+".":"Filter „Meine“ ist aus."); return }
  if(el.id==="bsTy"&&rm.bsNew){ rm.bsNew.ty=el.value; rm.bsNew.d=$("bsD").value; pjRender(); return }
  if(el.hasAttribute("data-lf")){ var lf=p.lf||{}; lf[el.getAttribute("data-lf")]=el.value; lf.m=Date.now(); p.lf=lf; pjPut(pr,p); return }
  var card=el.closest(".rmc"); if(!card) return; var k=card.getAttribute("data-k"), id=card.getAttribute("data-id"); if(!k){ if(el.id==="bsD"&&rm.bsNew) rm.bsNew.d=el.value; return }
  var it=pjLive(p,k).filter(function(x){return x.id===id})[0]; if(!it) return;
  if(el.hasAttribute("data-rfl")){ var fg=it.fg||[], fid=el.getAttribute("data-rfl"), ix=fg.indexOf(fid); if(el.checked&&ix<0) fg.push(fid); if(!el.checked&&ix>=0) fg.splice(ix,1); it.fg=fg; pjSet(pr,k,it); return }
  if(el.hasAttribute("data-rim")){ var iid2=el.closest("[data-imid]").getAttribute("data-imid"); (it.im||[]).forEach(function(im){ if(im.id===iid2) im.on=el.checked }); pjSet(pr,k,it); return }
  if(el.getAttribute("data-r")==="dcFile"&&el.files&&el.files[0]){
    toast("Datei wird gelesen …"); rmFilePages(el.files[0],function(i,n){ if(n>6) toast("Lese Seite "+i+" von "+n+" …") }).then(function(pages){ return rmDocPut("d|"+pr+"|"+id,pages).then(function(){ it.at=pages.length; pjSet(pr,k,it); pjRender(); toast(pages.length+" Seite(n) angehängt, wird für alle Geräte gesichert …"); if(typeof sySync==="function") setTimeout(function(){ sySync(true) },300); if(typeof dkKeepOriginal==="function") return dkKeepOriginal(pr,id,el.files&&el.files[0]||{},it.n||"Dokument",pages) }) }).catch(function(e){ toast("Die Datei konnte nicht gelesen werden: "+(e&&e.message||e)) }); return;
  }
  if(el.getAttribute("data-r")==="imAdd"&&el.files&&el.files[0]){
    var cap=(card.querySelector("[data-imcap]")||{}).value||"", iid3=rmId("im");
    toast("Bild wird gelesen …"); rmFilePages(el.files[0]).then(function(pages){ return rmDocPut("r|"+pr+"|"+id+"|"+iid3,pages).then(function(){ it.im=(it.im||[]).concat([{id:iid3,c:cap.trim().slice(0,80),on:true}]); pjSet(pr,k,it); pjRender(); toast("Bild gespeichert, wird für alle Geräte gesichert …"); if(typeof sySync==="function") setTimeout(function(){ sySync(true) },300) }) }).catch(function(e){ toast("Das Bild konnte nicht gelesen werden: "+(e&&e.message||e)) }); return;
  }
  if(el.hasAttribute("data-rf")){ var f=el.getAttribute("data-rf"); it[f]=el.type==="checkbox"?el.checked:el.value; pjSet(pr,k,it); if(k==="rl"||k==="dc") pjRender(); return }
  if(el.hasAttribute("data-bf")){ it[el.getAttribute("data-bf")]=el.value; pjSet(pr,k,it); return }
  if(el.hasAttribute("data-qf")){ var qi=+el.closest("[data-qi]").getAttribute("data-qi"); if(it.p&&it.p[qi]){ it.p[qi][el.getAttribute("data-qf")]=el.value; pjSet(pr,k,it) } return }
  if(el.getAttribute("data-r")==="ebPh"&&el.files&&el.files[0]) rmEbPhoto(pr,id,el.files[0]);
});
function rmEbPhoto(pr,id,file){
  var img=new Image(), url=URL.createObjectURL(file);
  img.onload=function(){
    var s=Math.min(1,480/Math.max(img.width,img.height)), c=document.createElement("canvas"); c.width=Math.round(img.width*s); c.height=Math.round(img.height*s);
    c.getContext("2d").drawImage(img,0,0,c.width,c.height); URL.revokeObjectURL(url);
    try{ store.set("bf_ebph|"+pr+"|"+id,c.toDataURL("image/jpeg",0.6)); toast("Foto gespeichert (nur auf diesem Gerät).") }catch(e){ toast("Das Foto ist zu groß für den Gerätespeicher.") }
    pjRender();
  };
  img.onerror=function(){URL.revokeObjectURL(url); toast("Das Foto konnte nicht gelesen werden.")};
  img.src=url;
}

/* ---------- Plan lesen: Plankopf, Räume und Hinweise aus dem Text eines Planungs-PDFs vorschlagen ---------- */
var RM_ROOMRE=/^(Warten|Vorwarten|Empfang|Röntgen|Sozial(raum)?|Labor|Aufwachraum|Chefbüro|Back-?Office|Umkleide|Lager|Server\/Lager|Flur(\s\w+)?|Assistenzbüro|PMR\/Wäsche|Arzt\/Schleuse|Steri\s?(rein|unrein|lager)|SteriLager|Sterilisation.*|WC\s.+|Beh\.?\s?\d.*|Behandlung\s?\d.*|Technikraum.*|Zahntechnik.*|Küche.*|Besprechung.*|Büro.*|Archiv|Technik\/Lager.*|Garderobe|Eingang|Aufenthalt.*)$/i;
var RM_NOTERE=/Aufzug|KONE|Kompressor|Saugmaschine|Fußboden|Fussboden|Wasserhärte|Raumtemperatur|Technikraum|Schallschutz|Strahlenschutz|Wandverstärkung/i;
function rmPdfStrings(file){
  return plPdfLoad().then(function(L){return file.arrayBuffer().then(function(ab){return L.getDocument({data:ab,isEvalSupported:false,standardFontDataUrl:"pdfjs/standard_fonts/",useSystemFonts:false}).promise})}).then(function(doc){
    var n=Math.min(doc.numPages,10), out=[], i=1;
    return (function next(){ if(i>n) return out; return doc.getPage(i++).then(function(pg){return pg.getTextContent()}).then(function(tc){ tc.items.forEach(function(it){ var s=String(it.str||"").replace(/\s+/g," ").trim(); if(s) out.push(s) }); return next() }) })();
  });
}
function rmPlanParse(S0){
  var res={contacts:[],rooms:[],notes:[],aufzug:"",plan:{},cust:null}, seen={};
  var mailRe=/^Mail:\s*(\S+@\S+)/i, telRe=/^Mobil:\s*([\d +\/()-]{6,})/i;
  S0.forEach(function(s,i){
    var m=mailRe.exec(s); if(m){ var tel="",nm=""; if(telRe.test(S0[i-1]||"")){ tel=telRe.exec(S0[i-1])[1].trim(); nm=S0[i-2]||"" } if(nm&&!/^(Mobil|Mail)/i.test(nm)&&!seen[m[1]]){ seen[m[1]]=1; res.contacts.push({n:nm,t:tel,e:m[1],f:/henryschein/i.test(m[1])?"Henry Schein":"",r:""}) } }
  });
  S0.forEach(function(s,i){
    if(!res.cust&&/^(Dr\.|Prof\.|Herr|Frau)\s/.test(s)&&s.length<50&&!/@/.test(s)){
      var addr=""; for(var j=0;j<S0.length;j++){ if(/^\d{5}\s+\S+/.test(S0[j])&&!/Unterschleißheim/.test(S0[j])&&S0[j].length<40){ var st=""; var bd=1e9; for(var q=0;q<S0.length;q++){ if(Math.abs(q-j)<bd&&/^[A-Za-zÄÖÜäöüß][A-Za-zÄÖÜäöüß.\- ]{3,40}\s\d{1,3}[a-z]?$/.test(S0[q])&&!/^(Mobil|Mail|Datum|Seite|Details|Ansicht|Schema|Beh)/.test(S0[q])){ st=S0[q]; bd=Math.abs(q-j) } } addr=(st?st+", ":"")+S0[j]; break } }
      res.cust={n:s,f:addr,t:"",e:"",r:"Kunde"};
    }
    var z=/^[A-Z]{2}_\d{6}_[A-Za-z0-9_]+$/.exec(s); if(z&&!res.plan.nr) res.plan.nr=s;
    var d=/^(\d{2}\.\d{2}\.\d{4})$/.exec(s); if(d&&!res.plan.d) res.plan.d=d[1];
    var ms=/^1:(\d+)$/.exec(s); if(ms&&!res.plan.ms) res.plan.ms=s;
    if(RM_ROOMRE.test(s)&&s.length<42){ var k=s.replace(/\s+/g," "); if(!seen["r|"+k.toLowerCase()]){ seen["r|"+k.toLowerCase()]=1; res.rooms.push(k) } }
    if(/KONE|Aufzug/i.test(s)&&s.length<60&&!res.aufzug) res.aufzug=s;
    if(RM_NOTERE.test(s)&&s.length>=28&&!seen["n|"+s]){ seen["n|"+s]=1; res.notes.push(s) }
  });
  res.notes=res.notes.slice(0,25); return res;
}
var rmPI=null;
function rmPlanTab(pr,p){
  var h='<div class="help" style="margin:0 0 10px">Wähle ein Planungs-PDF (zum Beispiel den Installationsplan als Archicad-Export). BauLog liest den Text und schlägt Beteiligte, Räume, Aufzug und Hinweise vor. Du hakst an, was übernommen werden soll. Nichts wird ohne dein Zutun geändert. Die Datei wird nicht hochgeladen.</div>'+
    '<div class="row"><label class="btnlike" style="cursor:pointer">PDF wählen<input type="file" accept="application/pdf" data-r="piFile" hidden></label></div><div class="help" id="piMsg"></div>';
  if(!rmPI) return h;
  var x=rmPI, rl=PJ_ROLES;
  function ck(id,l,on){return '<label class="chk" style="margin:3px 0"><input type="checkbox" data-pi="'+id+'"'+(on?' checked':'')+'><span>'+l+'</span></label>'}
  h+='<h3 style="margin:12px 0 4px">Plankopf</h3><div class="help">'+(x.plan.nr?esc(x.plan.nr):"Keine Zeichnungsnummer gefunden")+(x.plan.d?" · Stand "+esc(x.plan.d):"")+(x.plan.ms?" · Maßstab "+esc(x.plan.ms):"")+'</div>'+(x.plan.nr?ck("plan","Als Dokument „Plan“ eintragen",true):"");
  h+='<h3 style="margin:12px 0 4px">Beteiligte</h3>'+(x.cust?ck("cust","<b>"+esc(x.cust.n)+"</b> · Kunde"+(x.cust.f?" · "+esc(x.cust.f):""),true):"")+
    x.contacts.map(function(c,i){return '<div class="row" style="align-items:center;flex-wrap:wrap;margin:3px 0"><label class="chk" style="margin:0;flex:2;min-width:200px"><input type="checkbox" data-pi="c'+i+'" checked><span><b>'+esc(c.n)+'</b> · '+esc(c.t)+' · '+esc(c.e)+'</span></label><select data-pr="'+i+'" style="flex:1;min-width:140px"><option value="">Rolle wählen</option>'+rl.map(function(r){return '<option'+(c.r===r?' selected':'')+'>'+esc(r)+'</option>'}).join("")+'</select></div>'}).join("")||(x.cust?'':'<div class="help">Keine Kontakte gefunden.</div>');
  h+='<h3 style="margin:12px 0 4px">Räume (aus den Beschriftungen)</h3>'+(x.rooms.length?x.rooms.map(function(r,i){return ck("r"+i,esc(r),true)}).join(""):'<div class="help">Keine Raumnamen erkannt. Räume kannst du im Reiter „Räume“ selbst anlegen.</div>');
  h+='<h3 style="margin:12px 0 4px">Aufzug (für die Lieferung)</h3>'+(x.aufzug?ck("auf","Aufzug: "+esc(x.aufzug),true):'<div class="help">Kein Aufzug im Plan gefunden.</div>');
  h+='<h3 style="margin:12px 0 4px">Hinweise aus dem Plan (landen unter Lieferung → Sonstiges)</h3>'+(x.notes.length?x.notes.map(function(n,i){return ck("n"+i,esc(n),false)}).join(""):'<div class="help">Keine passenden Hinweise erkannt.</div>');
  return h+'<div class="acts"><button type="button" class="primary" data-r="piApply">Auswahl übernehmen</button></div>';
}
$("pjBody").addEventListener("change",function(e){
  var el=e.target;
  if(el.getAttribute&&el.getAttribute("data-r")==="piFile"&&el.files&&el.files[0]){
    var m=$("piMsg"); if(m) m.textContent="Plan wird gelesen …";
    rmPdfStrings(el.files[0]).then(function(S0){ rmPI=rmPlanParse(S0); pjRender(); var mm=$("piMsg"); if(mm) mm.textContent=S0.length+" Textstellen gelesen." }).catch(function(err){ var mm=$("piMsg"); if(mm) mm.textContent="Das PDF konnte nicht gelesen werden: "+(err&&err.message||err) });
    return;
  }
  if(el.getAttribute&&el.hasAttribute("data-pr")&&rmPI){ rmPI.contacts[+el.getAttribute("data-pr")].r=el.value; return }
});
$("pjBody").addEventListener("click",function(e){
  var t=e.target.closest("[data-r=piApply]"); if(!t||!rmPI) return; var pr=S.project; if(!pr) return;
  var x=rmPI, p=pjGet(pr), n=0, add={}, sel=function(id){var b=$("pjBody").querySelector('[data-pi="'+id+'"]'); return b&&b.checked};
  var names={}; pjLive(p,"ppl").forEach(function(q){names[(q.n||"").toLowerCase()]=1});
  function person(c){ if(names[c.n.toLowerCase()]) return; names[c.n.toLowerCase()]=1; pjSet(pr,"ppl",{id:pjId("p"),n:c.n.slice(0,80),r:c.r||"",f:c.f||"",t:c.t||"",e:c.e||"",c:SC_PAL[pjLive(pjGet(pr),"ppl").length%SC_PAL.length]}); n++ }
  if(x.cust&&sel("cust")) person(x.cust);
  x.contacts.forEach(function(c,i){ if(sel("c"+i)) person(c) });
  var have={}; pjLive(pjGet(pr),"rm").forEach(function(r){have[(r.n||"").toLowerCase()]=1});
  var nr=0; x.rooms.forEach(function(r,i){ if(sel("r"+i)&&!have[r.toLowerCase()]){ pjSet(pr,"rm",{id:rmId("rm"),n:r.slice(0,60)}); nr++ } });
  var lf=pjGet(pr).lf||{}, ch=false;
  if(x.aufzug&&sel("auf")&&!lf.a){ lf.a=x.aufzug; ch=true }
  var notes=x.notes.filter(function(s,i){return sel("n"+i)}); if(notes.length){ lf.nt=((lf.nt?lf.nt+"\n":"")+notes.join("\n")).slice(0,1500); ch=true }
  if(ch){ lf.m=Date.now(); var q=pjGet(pr); q.lf=lf; pjPut(pr,q) }
  var nd=0; if(x.plan.nr&&sel("plan")&&!pjLive(pjGet(pr),"dc").some(function(d){return d.n===x.plan.nr})){ pjSet(pr,"dc",{id:rmId("dc"),k:"Plan",n:x.plan.nr,nt:("Stand "+(x.plan.d||"?")+(x.plan.ms?" · "+x.plan.ms:"")).slice(0,200)}); nd=1 }
  rmPI=null; pjRender(); var mm=$("piMsg"); if(mm) mm.textContent="Übernommen: "+n+" Beteiligte, "+nr+" Räume"+(ch?", Lieferung ergänzt":"")+(nd?", Plan als Dokument":"")+".";
});

/* Firmenlogo für PDFs (einmal wählen, liegt als kleines JPEG auf diesem Gerät, Schlüssel bf_logo) */
var rmLogoCache=null;
function rmLogoGet(){
  var d=store.get("bf_logo",null); if(!d||!d.u) return null;
  if(rmLogoCache&&rmLogoCache.u===d.u) return rmLogoCache.v;
  var v={jpeg:u8(atob(d.u.split(",")[1])),w:d.w,h:d.h}; rmLogoCache={u:d.u,v:v}; return v;
}
