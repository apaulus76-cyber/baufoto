"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Projekt-Logbuch (Zeitleiste aus Fotos, Notizen, Aufgaben, Besprechungen, Mängeln, Begehungen), Tagesbericht (PDF),
   Wetter (STANDARD AUS, von Hand oder auf Wunsch aus open-meteo.com), Textbausteine und Firmenlogo für PDFs. Alles liegt auf dem Gerät. */
var lb={days:14,kinds:{},zt:false,msg:""};
var LB_KINDS=[["foto","Fotos"],["notiz","Notizen"],["aufg","Aufgaben"],["bes","Besprechungen"],["mang","Mängel"],["beg","Begehungen"],["plan","Planfreigaben"]];
var LB_WX=["sonnig","heiter","bewölkt","Regen","Schauer","Schnee","Nebel","Gewitter","Wind","Frost"];
var TB_DEF=["Steckdose fehlt","Wand nicht tragfähig, Verstärkung nötig","Fußboden uneben","Wasseranschluss undicht","Zugang eingeschränkt","Kunde nicht vor Ort","Material fehlt oder beschädigt","Freigabe durch den Kunden steht aus","Maß weicht vom Plan ab","Rückfrage an die Planung","Nachbesserung durch das Gewerk nötig","erledigt und abgenommen"];

function lbDay(t){ return shDay(t) }
function lbEntries(pr){
  var out=[];
  S.photos.forEach(function(p){ if(p.project===pr&&!p.deleted) out.push({t:p.time,k:"foto",x:"Foto · "+p.loc+(p.note?": "+p.note:"")}) });
  S.notes.forEach(function(n){ if(n.project===pr&&!n.deleted) out.push({t:n.time,k:"notiz",x:"Notiz: "+(n.title||"ohne Titel")}) });
  try{ tkList(pr).forEach(function(t){ out.push({t:t.m||0,k:"aufg",x:"Aufgabe ("+(t.status||"offen")+"): "+t.was+(t.wer?" · "+t.wer:"")}) }) }catch(e){}
  try{ var p=pjGet(pr);
    pjLive(p,"bs").forEach(function(b){ var t=b.d?new Date(b.d+"T09:00").getTime():b.m; out.push({t:t,k:"bes",x:(b.t||"Besprechung")+(b.o?" · "+b.o:"")}) });
    pjLive(p,"rl").forEach(function(r){ out.push({t:r.m||0,k:"plan",x:"Planfreigabe: "+(r.n||"Plan")+" · "+(r.st||"zur Freigabe")}) });
    pjLive(p,"bg").forEach(function(g){ var a=pjLive(p,"ax").filter(function(x){return x.id===g.ax})[0]; var t=g.d?new Date(g.d+"T10:00").getTime():g.m; out.push({t:t,k:"beg",x:"Begehung: "+(a?a.n:"Ausschnitt")+(g.nt?" · "+g.nt:"")}) });
  }catch(e){}
  try{ plansOf().filter(function(pl){return pl.project===pr}).forEach(function(pl){ pinsOf(pl).forEach(function(pin){ if(pin.kom&&(typeof pinIsMangel!=='function'||pinIsMangel(pin))) out.push({t:pin.t||pin.m||pl.time||0,k:"mang",x:"Mangel: "+(pin.label||"Pin")+" – "+pin.kom+" ("+pl.name+")"}) }) }) }catch(e){}
  return out.filter(function(x){return x.t>0}).sort(function(a,b){return b.t-a.t});
}
function lbWx(pr,day){ return store.get("bf_wx|"+pr+"|"+day,"") }
function lbRange(){ var from=lb.days?Date.now()-lb.days*864e5:0; return function(x){ return x.t>=from } }
function lbList(pr,noZt){
  var inR=lbRange(), on=Object.keys(lb.kinds).filter(function(k){return lb.kinds[k]}), l=lbEntries(pr).filter(function(x){ return inR(x)&&(!on.length||on.indexOf(x.k)>=0) });
  if(lb.zt&&!noZt){ try{ ztLive(pr).forEach(function(z){ if(inR({t:z.s})&&(!on.length)) l.push({t:z.s,k:"zeit",x:"Eigene Zeit: "+ztHm(ztDur(z))+" h · "+z.act+(z.nt?" · "+z.nt:"")}) }) }catch(e){} l.sort(function(a,b){return b.t-a.t}) }
  return l;
}
function lbDays(l){ var m={},o=[]; l.forEach(function(x){ var d=lbDay(x.t); if(!m[d]){ m[d]=[]; o.push(d) } m[d].push(x) }); return o.map(function(d){return {d:d,l:m[d]}}) }
function lbTime(t){ var d=new Date(t); return pad(d.getHours())+":"+pad(d.getMinutes()) }

/* ---------- Wetter ---------- */
function lbWxText(code){
  if(code===0) return "sonnig"; if(code<=2) return "heiter"; if(code===3) return "bewölkt"; if(code===45||code===48) return "Nebel";
  if(code>=51&&code<=57) return "Nieselregen"; if(code>=61&&code<=67) return "Regen"; if(code>=71&&code<=77) return "Schnee"; if(code>=80&&code<=82) return "Schauer"; if(code>=85&&code<=86) return "Schneeschauer"; if(code>=95) return "Gewitter"; return "wechselhaft";
}
function lbWxFetch(pr){
  return new Promise(function(res,rej){
    if(!navigator.geolocation) return rej(new Error("Standort wird von diesem Gerät nicht angeboten."));
    navigator.geolocation.getCurrentPosition(function(p){ res({la:Math.round(p.coords.latitude*10)/10,lo:Math.round(p.coords.longitude*10)/10}) },function(){ rej(new Error("Standort nicht freigegeben.")) },{timeout:15000,maximumAge:600000});
  }).then(function(c){
    return fetch("https://api.open-meteo.com/v1/forecast?latitude="+c.la+"&longitude="+c.lo+"&current=temperature_2m,weather_code,wind_speed_10m&timezone=auto",{cache:"no-store",credentials:"omit",referrerPolicy:"no-referrer"}).then(function(r){ if(!r.ok) throw new Error("Wetterdienst antwortet mit "+r.status); return r.json() });
  }).then(function(j){
    var c=j&&j.current; if(!c||typeof c.temperature_2m!=="number") throw new Error("Unerwartete Antwort des Wetterdienstes.");
    var txt=lbWxText(+c.weather_code)+", "+Math.round(c.temperature_2m)+" °C"+(c.wind_speed_10m>=30?", windig":""); store.set("bf_wx|"+pr+"|"+lbDay(Date.now()),txt); return txt;
  });
}

/* ---------- PDF ---------- */
function lbPdf(day){
  var pr=S.project, l=lbList(pr,true), L=[{t:(day?"Tagesbericht ":"Logbuch ")+"· "+pr,s:15,b:1,g:2},{t:"Erstellt am "+new Date().toLocaleDateString("de-DE")+(day?"":" · letzte "+(lb.days||"alle")+(lb.days?" Tage":" Einträge")),s:9,g:2}];
  var groups=lbDays(day?l.filter(function(x){return lbDay(x.t)===day}):l);
  if(!groups.length) L.push({t:"Keine Einträge.",g:6});
  groups.forEach(function(g){ var wx=lbWx(pr,g.d); L.push({t:ztDe(g.d)+(wx?" · Wetter: "+wx:""),b:1,g:9}); g.l.slice().sort(function(a,b){return a.t-b.t}).forEach(function(x){ L.push({t:lbTime(x.t)+"  "+x.x}) }) });
  return rmTextPdf(rmPaginate([L]));
}

/* ---------- Oberfläche ---------- */
OV_TABS.push(["logb","Logbuch"],["bst","Bausteine"]);
function lbTab(){
  var pr=S.project; if(!pr) return '<div class="help">Bitte zuerst ein Projekt wählen.</div>';
  var l=lbList(pr), days=lbDays(l), wxOn=!!store.get("bf_wxon",false);
  var h='<div class="help" style="margin:0 0 8px">Alles, was im Projekt „'+esc(pr)+'“ passiert ist, in zeitlicher Reihenfolge. Die Liste entsteht aus Fotos, Notizen, Aufgaben, Besprechungen, Mängeln und Begehungen, du musst nichts doppelt eintragen.</div>'+
   '<div class="row" style="gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:6px"><select id="lbDays" aria-label="Zeitraum">'+[[7,"Letzte 7 Tage"],[14,"Letzte 14 Tage"],[30,"Letzte 30 Tage"],[0,"Alles"]].map(function(o){return '<option value="'+o[0]+'"'+(lb.days===o[0]?' selected':'')+'>'+o[1]+'</option>'}).join("")+'</select>'+
   '<button type="button" data-lb="pdf">Logbuch (PDF)</button><button type="button" data-lb="day">Tagesbericht heute (PDF)</button></div>'+
   '<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:8px">'+LB_KINDS.map(function(k){return '<label class="chk" style="margin:0"><input type="checkbox" data-lbk="'+k[0]+'"'+(lb.kinds[k[0]]?' checked':'')+'><span>'+k[1]+'</span></label>'}).join("")+'<label class="chk" style="margin:0"><input type="checkbox" id="lbZt"'+(lb.zt?' checked':'')+'><span>meine Zeiten zeigen (nur hier, nie im PDF)</span></label></div>'+
   '<div class="rmc"><label class="chk" style="margin:0"><input type="checkbox" id="lbWxOn"'+(wxOn?' checked':'')+'><span><b>Wetter automatisch abrufen</b> (aus; sendet einen ungefähren Standort, auf etwa 10 km gerundet, an open-meteo.com)</span></label>'+(wxOn?'<div class="row" style="gap:8px;margin-top:6px"><button type="button" data-lb="wxnow">Wetter jetzt eintragen</button></div>':'')+'<div class="help" style="margin:6px 0 0">Von Hand geht immer: bei jedem Tag unten „Wetter“ antippen.</div></div>'+
   '<div id="lbMsg" class="help" role="status" style="min-height:20px">'+esc(lb.msg)+'</div>';
  if(!days.length) return h+'<div class="help">Keine Einträge im gewählten Zeitraum.</div>';
  return h+days.map(function(g){ var wx=lbWx(pr,g.d);
    return '<div class="rmc" data-lbd="'+g.d+'"><div class="row" style="justify-content:space-between;align-items:center;gap:8px"><b>'+ztDe(g.d)+'</b><span class="help" style="margin:0">'+(wx?esc(wx)+' · ':'')+'<button type="button" class="small" data-lb="wx">Wetter</button></span></div>'+g.l.map(function(x){ return '<div style="margin:3px 0;word-break:break-word"><span class="help" style="margin:0">'+lbTime(x.t)+'</span> '+esc(x.x)+'</div>' }).join("")+'</div>' }).join("");
}
OV_EXT.logb=lbTab;
document.addEventListener("click",function(e){
  var b=e.target.closest&&e.target.closest("[data-lb]"); if(!b) return; var a=b.getAttribute("data-lb"), pr=S.project;
  if(a==="pdf"){ deliver(lbPdf(null),"Logbuch_"+safeName(pr)+".pdf","application/pdf"); return }
  if(a==="day"){ deliver(lbPdf(lbDay(Date.now())),"Tagesbericht_"+safeName(pr)+"_"+lbDay(Date.now())+".pdf","application/pdf"); return }
  if(a==="wxnow"){ lb.msg="Hole Wetter …"; ovRender(); lbWxFetch(pr).then(function(t){ lb.msg="Eingetragen: "+t },function(err){ lb.msg="Nicht möglich: "+err.message }).then(function(){ ovRender() }); return }
  if(a==="wx"){ var d=b.closest("[data-lbd]").getAttribute("data-lbd"), cur=lbWx(pr,d); var h='<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px">'+LB_WX.map(function(w){return '<button type="button" class="small" data-lb="wxset" data-w="'+w+'">'+w+'</button>'}).join("")+'<input type="text" inputmode="numeric" data-lbt placeholder="°C" maxlength="4" style="width:70px"><button type="button" class="small danger" data-lb="wxdel">entfernen</button></div>'; var c=b.closest("[data-lbd]"); if(!c.querySelector("[data-lbt]")) c.insertAdjacentHTML("beforeend",h); return }
  if(a==="wxset"||a==="wxdel"){ var c2=b.closest("[data-lbd]"), d2=c2.getAttribute("data-lbd"), key="bf_wx|"+pr+"|"+d2; if(a==="wxdel"){ store.del(key) } else { var t=(c2.querySelector("[data-lbt]").value||"").replace(",",".").trim(), tn=parseFloat(t); store.set(key,b.getAttribute("data-w")+(isFinite(tn)?", "+Math.round(tn)+" °C":"")) } ovRender(); return }
});
document.addEventListener("change",function(e){
  var el=e.target; if(!el) return;
  if(el.id==="lbDays"){ lb.days=+el.value; ovRender(); return }
  if(el.id==="lbZt"){ lb.zt=el.checked; ovRender(); return }
  if(el.id==="lbWxOn"){ store.set("bf_wxon",el.checked); ovRender(); return }
  var k=el.getAttribute&&el.getAttribute("data-lbk"); if(k){ lb.kinds[k]=el.checked; ovRender() }
});

/* ---------- Textbausteine und Logo ---------- */
function tbList(){ var a=store.get("bf_tb",null); return Array.isArray(a)&&a.length?a:TB_DEF }
function tbTab(){
  var lg=store.get("bf_logo",null);
  return '<div class="help" style="margin:0 0 8px">Textbausteine sind Standardsätze, die du neben Kommentarfeldern mit „Bausteine“ antippst, statt sie zu tippen. Eine Zeile pro Baustein.</div>'+
    '<textarea id="tbText" rows="12" maxlength="4000" style="width:100%" aria-label="Textbausteine">'+esc(tbList().join("\n"))+'</textarea><div class="acts"><button type="button" class="primary" data-tb="save">Speichern</button><button type="button" data-tb="reset">Standard wiederherstellen</button></div><div id="tbMsg" class="help" style="min-height:18px"></div>'+
    '<h3 style="margin:16px 0 6px">Firmenlogo für PDFs</h3><div class="help" style="margin:0 0 8px">Das Logo erscheint oben rechts auf Textseiten der PDFs: Einsatzbrief, Mängelliste, Wochenbericht, Zeitnachweis, Logbuch und Tagesbericht. Nicht im Word-Protokoll. Wähle dein eigenes Logo (PNG oder JPG). Es bleibt auf diesem Gerät.</div>'+
    (lg?'<div style="margin:6px 0"><img alt="Logo" src="'+lg.u+'" style="max-height:60px;background:#fff;border:1px solid var(--line);padding:4px;border-radius:6px"></div>':'')+
    '<div class="acts"><label class="btnlike" style="cursor:pointer">'+(lg?'Anderes Logo wählen':'Logo wählen')+'<input type="file" id="tbLogo" accept="image/png,image/jpeg" style="display:none"></label>'+(lg?'<button type="button" class="danger" data-tb="logoDel">Logo entfernen</button>':'')+'</div>';
}
OV_EXT.bst=tbTab;
document.addEventListener("click",function(e){
  var b=e.target.closest&&e.target.closest("[data-tb]"); if(!b) return; var a=b.getAttribute("data-tb");
  if(a==="save"){ var l=$("tbText").value.split("\n").map(function(x){return x.trim().slice(0,200)}).filter(Boolean).slice(0,60); store.set("bf_tb",l.length?l:TB_DEF); $("tbMsg").textContent=(l.length||TB_DEF.length)+" Bausteine gespeichert."; return }
  if(a==="reset"){ store.del("bf_tb"); ovRender(); return }
  if(a==="logoDel"){ store.del("bf_logo"); ovRender(); return }
});
document.addEventListener("change",function(e){
  var el=e.target; if(!el||el.id!=="tbLogo"||!el.files||!el.files[0]) return; var f=el.files[0]; el.value="";
  blobToImage(f).then(function(img){
    var c=scaledCanvas(img,500), x=document.createElement("canvas"); x.width=c.width; x.height=c.height; var g=x.getContext("2d"); g.fillStyle="#fff"; g.fillRect(0,0,x.width,x.height); g.drawImage(c,0,0);
    store.set("bf_logo",{u:x.toDataURL("image/jpeg",0.85),w:x.width,h:x.height}); ovRender(); toast("Logo gespeichert.");
  },function(){ toast("Das Logo konnte nicht gelesen werden.") });
});
/* Auswahl neben Kommentarfeldern */
function tbPick(el){
  var d=$("tbPop"); if(!d){ d=document.createElement("div"); d.id="tbPop"; d.setAttribute("role","dialog"); d.setAttribute("aria-label","Textbausteine"); d.style.cssText="position:fixed;left:8px;right:8px;bottom:8px;max-height:60vh;overflow:auto;z-index:99;background:var(--surface,#fff);color:var(--ink,#111);border:1px solid var(--line,#ccc);border-radius:14px;padding:10px;box-shadow:0 6px 24px rgba(0,0,0,.35)"; document.body.appendChild(d);
    d.addEventListener("click",function(e){ var b=e.target.closest("[data-tbi]"); if(b&&tb.el){ var el2=tb.el, v=el2.value, s=el2.selectionStart==null?v.length:el2.selectionStart, add=b.getAttribute("data-tbi"); el2.value=(v.slice(0,s)+(s&&!/[\s]$/.test(v.slice(0,s))?" ":"")+add+" "+v.slice(s)).slice(0,el2.maxLength>0?el2.maxLength:5000); el2.dispatchEvent(new Event("input",{bubbles:true})); } if(e.target.closest("[data-tbi],[data-tbx]")) d.hidden=true }) }
  tb.el=el; d.hidden=false; d.innerHTML='<div class="row" style="justify-content:space-between;align-items:center;margin-bottom:6px"><b>Textbaustein wählen</b><button type="button" data-tbx class="small">Schließen</button></div>'+tbList().map(function(t){return '<button type="button" data-tbi="'+esc(t)+'" style="display:block;width:100%;text-align:left;margin:4px 0;min-height:44px">'+esc(t)+'</button>'}).join("");
}
var tb={el:null};
["note","mNote","pnNote","ntText","tkWas"].forEach(function(id){
  var el=$(id); if(!el||el.parentNode.querySelector('[data-tbb="'+id+'"]')) return;
  var b=document.createElement("button"); b.type="button"; b.className="small"; b.setAttribute("data-tbb",id); b.textContent="Bausteine"; b.setAttribute("aria-label","Textbaustein einfügen");
  b.addEventListener("click",function(ev){ ev.preventDefault(); tbPick(el) }); el.parentNode.insertBefore(b,el.nextSibling);
});
