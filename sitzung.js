"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Besprechungsmodus. Ergänzt nur, ändert keine vorhandene Funktion.
   Start: Knopf „Besprechung starten“ (Protokoll-Fenster), Teilnehmer und Anlass.
   Läuft: Schnellleiste oben (Foto-Serie, Notiz, Aufgabe, Grundriss, Termin) und ein Verlauf.
   Ende: Entwurf fürs Protokoll aus dem Verlauf (Teilnehmer, Fotos, Aufgaben), du prüfst und sendest wie gewohnt. */
var mt={peek:false,logOpen:false,log:[],on:false,start:0,anlass:"",teiln:[],ser:[]};
function mtKey(){ return "bf_mt|"+(S.project||"") }
function mtLoad(){
  var d=null; try{ d=JSON.parse(store.get(mtKey(),"")||"null") }catch(e){}
  if(d&&d.on){ mt.log=d.log||[]; mt.on=true; mt.start=d.start||Date.now(); mt.anlass=d.anlass||""; mt.teiln=d.teiln||[] }
  else { mt.log=[]; mt.on=false; mt.start=0; mt.anlass=""; mt.teiln=[] }
}
function mtSave(){ if(!S.project) return; store.set(mtKey(),mt.on?JSON.stringify({on:true,log:mt.log,start:mt.start,anlass:mt.anlass,teiln:mt.teiln}):"") }
function mtHM(t){ var d=new Date(t); return pad(d.getHours(),2)+":"+pad(d.getMinutes(),2) }
function mtAdd(k,txt,id){ mt.log.push({t:Date.now(),k:k,txt:txt,id:id||""}); mtSave(); mtRender() }
function mtEsc(s){ return typeof esc==="function"?esc(s):String(s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]}) }
var MT_ICO={foto:"Foto",notiz:"Notiz",aufgabe:"Aufgabe",grund:"Grundriss",termin:"Termin"};
function mtRender(){
  var bar=$("mtBar"); if(!bar) return;
  var tab=$("mtTab"); bar.hidden=!mt.on||!S.project; if(tab) tab.hidden=bar.hidden; if(bar.hidden) return;
  var min=mtPanelOpen()&&!mt.peek; bar.classList.toggle("mtmin",min); if(tab) tab.hidden=!min; if(min) return;
  var mins=Math.max(0,Math.round((Date.now()-mt.start)/60000));
  $("mtInfo").textContent=(mt.anlass||"Besprechung")+" · seit "+mtHM(mt.start)+" ("+mins+" min) · "+mt.log.length+" Einträge";
  var l=$("mtLog"); l.hidden=!mt.logOpen; l.innerHTML=mt.log.slice(-6).reverse().map(function(e){ return '<div class="mtrow"><span>'+mtHM(e.t)+'</span><b>'+mtEsc(MT_ICO[e.k]||e.k)+'</b> '+mtEsc(e.txt)+'</div>' }).join("");
}
var MT_PANELS=["notes","noteEd","protModal","plans","floors","tasks","sched","stats","overview","projSet","search","settings","modal","docs","it","chat"];
function mtPanelOpen(){ return MT_PANELS.some(function(id){ var e=document.getElementById(id); return e&&!e.hidden&&e.getClientRects().length>0 }) }
function mtNames(){ return (mt.teiln||[]).map(function(n){return n.trim()}).filter(Boolean) }
/* ---------- Start ---------- */
function mtOpenStart(){
  if(!S.project){ toast("Bitte zuerst ein Projekt wählen."); return }
  if(mt.on){ mtRender(); return }
  var pm=$("protModal"); if(pm&&!pm.hidden) pm.hidden=true;
  var m=$("mtDlg"); $("mtAnl").value=mt.anlass||"Baubesichtigung";
  var last=[]; try{ var f=JSON.parse(store.get("bf_protform|"+S.project,"")||"null"); if(f&&f.teilnehmer) last=f.teilnehmer.map(function(x){return x.name}).filter(Boolean) }catch(e){}
  $("mtTn").value=last.join(", "); m.hidden=false;
}
function mtGo(){
  mt.on=true; mt.start=Date.now(); mt.log=[]; mt.anlass=$("mtAnl").value.trim()||"Besprechung";
  mt.teiln=$("mtTn").value.split(/[,;\n]/).map(function(s){return s.trim()}).filter(Boolean);
  $("mtDlg").hidden=true; mtSave(); mtRender(); if(window.mtWake) window.mtWake(); toast("Besprechung läuft. Alles wird im Verlauf mitgeschrieben.");
}
/* ---------- Foto-Serie ---------- */
function mtLoc(){ return typeof bsLoc==="function"?bsLoc():"Protokoll" }
function mtShot(files){
  var arr=Array.prototype.slice.call(files||[]); if(!arr.length||!S.project) return;
  var loc=mtLoc();
  arr.reduce(function(ch,f){ return ch.then(function(){ return addBlob(f,"",{loc:loc}) }).catch(function(){ toast("Ein Foto konnte nicht gelesen werden.") }) },Promise.resolve()).then(function(){
    var ps=S.photos.filter(function(p){ return p.project===S.project&&p.loc===loc&&!p.deleted }).sort(function(a,b){ return b.time-a.time });
    ps.slice(0,arr.length).reverse().forEach(function(p){ mt.ser.push(p.id); mtAdd("foto","Foto "+(mt.ser.length)+" (noch ohne Namen)",p.id); if(typeof bsProtSel==="function") bsProtSel(p.id) });
    mtSerBar();
  });
}
function mtSerBar(){ var b=$("mtNameBtn"); if(!b) return; b.hidden=!mt.ser.length; b.textContent="Fotos benennen ("+mt.ser.length+")" }
function mtNameOpen(){
  var box=$("mtNames"); if(!mt.ser.length){ toast("Keine neuen Fotos zum Benennen."); return }
  box.innerHTML=""; var SR=(typeof dictClass==="function")&&dictClass();
  mt.ser.forEach(function(id,i){
    var p=photoById(id); if(!p) return;
    var r=document.createElement("div"); r.className="mtnrow";
    r.innerHTML='<img alt="" src="'+(p.thumb||"")+'"><input type="text" maxlength="120" data-pid="'+id+'" placeholder="Foto '+(i+1)+': Name oder Anmerkung" value="'+mtEsc(p.note||"")+'">'+(SR?'<button type="button" class="small" data-mic="'+id+'">Sprechen</button>':"");
    box.appendChild(r);
  });
  $("mtNameDlg").hidden=false;
}
function mtNameSave(){
  var any=0, jobs=[];
  [].forEach.call($("mtNames").querySelectorAll("input[data-pid]"),function(inp){
    var p=photoById(inp.getAttribute("data-pid")); if(!p) return; var v=inp.value.trim();
    if(v!==(p.note||"")){ p.note=v; bumpRev(p); jobs.push(savePhoto(p)); any++; if(v) mtAdd("foto","Foto benannt: "+v,p.id) }
  });
  Promise.all(jobs).then(function(){ mt.ser=[]; mtSerBar(); $("mtNameDlg").hidden=true; try{ renderList(); pump() }catch(e){} if(any) toast("Namen gespeichert.") });
}
function mtMic(btn){
  var id=btn.getAttribute("data-mic"), inp=$("mtNames").querySelector('input[data-pid="'+id+'"]'); if(!inp) return;
  var SR=dictClass(); if(!SR) return;
  var r=new SR(); r.lang="de-DE"; r.continuous=false; r.interimResults=false;
  btn.textContent="Höre zu …";
  r.onresult=function(ev){ var t=""; for(var i=ev.resultIndex;i<ev.results.length;i++) t+=ev.results[i][0].transcript+" "; inp.value=(inp.value+" "+t).trim().slice(0,120) };
  r.onerror=r.onend=function(){ btn.textContent="Sprechen" };
  try{ r.start() }catch(e){ btn.textContent="Sprechen" }
}
/* ---------- Aufgabe schnell ---------- */
function mtTask(){
  var was=($("mtTkWas").value||"").trim(); if(!was){ $("mtTkWas").focus(); return }
  var wer=($("mtTkWer").value||"").trim(), bis=$("mtTkBis").value||"";
  var t=typeof tkAdd==="function"?tkAdd(S.project,{was:was,wer:wer,bis:bis,src:"besprechung"}):null;
  if(!t){ toast("Aufgabe konnte nicht angelegt werden."); return }
  mtAdd("aufgabe",was+(wer?" · "+wer:"")+(bis?" · bis "+(typeof tkDate==="function"?tkDate(bis):bis):""),t.id);
  $("mtTkWas").value=""; $("mtTkBis").value=""; $("mtTkDlg").hidden=true;
  try{ if(typeof tkSync==="function") tkSync() }catch(e){}
}
/* ---------- Ende: Entwurf fürs Protokoll ---------- */
function mtEnd(){
  if(!mt.on) return;
  var b=$("mtEnd");
  if(b.getAttribute("data-sure")!=="1"){ b.setAttribute("data-sure","1"); b.textContent="Ja, beenden und Protokoll erstellen"; setTimeout(function(){ b.removeAttribute("data-sure"); b.textContent="Beenden" },5000); return }
  b.removeAttribute("data-sure"); b.textContent="Beenden";
  var f=null; try{ f=JSON.parse(store.get("bf_protform|"+S.project,"")||"null") }catch(e){} f=f||(typeof pfDefaults==="function"?pfDefaults():{});
  var d=new Date(mt.start); f.datum=pad(d.getDate(),2)+"."+pad(d.getMonth()+1,2)+"."+d.getFullYear(); f.anlass=mt.anlass;
  var have={}; (f.teilnehmer||[]).forEach(function(x){ have[(x.name||"").toLowerCase()]=1 });
  f.teilnehmer=f.teilnehmer||[]; mtNames().forEach(function(n){ if(!have[n.toLowerCase()]) f.teilnehmer.push({name:n,firma:"",funktion:""}) });
  f.aufgaben=f.aufgaben||[];
  mt.log.filter(function(e){return e.k==="aufgabe"}).forEach(function(e){
    var t=null; try{ t=tkList(S.project).filter(function(x){return x.id===e.id})[0] }catch(x){}
    if(t&&!f.aufgaben.some(function(a){return a.was===t.was&&a.wer===t.wer})) f.aufgaben.push({was:t.was,wer:t.wer||"",bis:t.bis||"",status:"offen"});
  });
  f.punkte=f.punkte||[];
  mt.log.filter(function(e){return e.k==="foto"&&/benannt/.test(e.txt)}).forEach(function(e){ var n=e.txt.replace(/^Foto benannt: /,""); if(!f.punkte.some(function(p){return p.thema===n})) f.punkte.push({thema:n,status:"offen",inhalt:"",verantwortlich:"",bis:"",abb:""}) });
  store.set("bf_protform|"+S.project,JSON.stringify(f));
  var n=mt.log.length; mt.on=false; mtSave(); mt.log=[]; mt.ser=[]; mtRender(); mtSerBar();
  toast("Besprechung beendet ("+n+" Einträge). Der Protokollentwurf ist vorbereitet.");
  if(typeof openProt==="function") openProt();
}
/* ---------- Aufbau ---------- */
(function(){
  if(!$("protModal")) return;
  var host=document.createElement("div"); host.innerHTML=
   '<div id="mtTab" hidden>Besprechung</div><div id="mtBar" hidden><div class="mtinfo" id="mtInfo"></div><div class="mtbtns">'+
   '<button type="button" id="mtFoto">Foto-Serie</button><button type="button" id="mtNameBtn" hidden>Fotos benennen</button>'+
   '<button type="button" id="mtNote">Notiz</button><button type="button" id="mtTk">Aufgabe</button>'+
   '<button type="button" id="mtGr">Grundriss</button><button type="button" id="mtTm">Termin</button>'+
   '<button type="button" id="mtEnd" class="primary">Beenden</button></div><div id="mtLog"></div>'+
   '<input type="file" id="mtCam" accept="image/*" capture="environment" hidden></div>'+
   '<div class="modal" id="mtDlg" hidden><div class="sheet"><h2>Besprechung starten</h2>'+
   '<label>Anlass<input type="text" id="mtAnl" maxlength="80"></label>'+
   '<label>Teilnehmer, mit Komma getrennt<input type="text" id="mtTn" maxlength="300" placeholder="Müller, Weber"></label>'+
   '<div class="row"><button type="button" class="primary" id="mtGo">Starten</button><button type="button" id="mtDlgX">Abbrechen</button></div></div></div>'+
   '<div class="modal" id="mtTkDlg" hidden><div class="sheet"><h2>Aufgabe</h2>'+
   '<label>Was<input type="text" id="mtTkWas" maxlength="300"></label>'+
   '<label>Wer<input type="text" id="mtTkWer" maxlength="80"></label>'+
   '<label>Bis<input type="date" id="mtTkBis"></label>'+
   '<div class="row"><button type="button" class="primary" id="mtTkOk">Anlegen</button><button type="button" id="mtTkX">Abbrechen</button></div></div></div>'+
   '<div class="modal" id="mtNameDlg" hidden><div class="sheet"><h2>Fotos benennen</h2><div id="mtNames"></div>'+
   '<div class="row"><button type="button" class="primary" id="mtNameOk">Speichern</button><button type="button" id="mtNameX">Später</button></div></div></div>';
  while(host.firstChild) document.body.appendChild(host.firstChild);
  var anchor=$("bsRow"); if(anchor){ var sb=document.createElement("button"); sb.type="button"; sb.className="small primary"; sb.id="mtStart"; sb.textContent="Besprechung starten"; anchor.insertBefore(sb,anchor.firstChild); sb.addEventListener("click",mtOpenStart) }
  $("mtGo").addEventListener("click",mtGo); $("mtDlgX").addEventListener("click",function(){ $("mtDlg").hidden=true });
  $("mtFoto").addEventListener("click",function(){ $("mtCam").click() });
  $("mtCam").addEventListener("change",function(e){ var f=e.target.files; mtShot(f); e.target.value="" });
  $("mtNameBtn").addEventListener("click",mtNameOpen); $("mtNameOk").addEventListener("click",mtNameSave); $("mtNameX").addEventListener("click",function(){ $("mtNameDlg").hidden=true });
  $("mtNames").addEventListener("click",function(e){ var b=e.target.closest("[data-mic]"); if(b) mtMic(b) });
  $("mtNote").addEventListener("click",function(){ mt.peek=false; var b=$("notesBtn"); if(b) b.click(); mtAdd("notiz","Notiz geöffnet") });
  $("mtGr").addEventListener("click",function(){ mt.peek=false; var b=$("floorBtn"); if(b) b.click(); mtAdd("grund","Grundriss geöffnet") });
  $("mtTm").addEventListener("click",function(){ mt.peek=false; var b=$("schedBtn"); if(b) b.click(); mtAdd("termin","Terminplan geöffnet") });
  $("mtTk").addEventListener("click",function(){ $("mtTkDlg").hidden=false; setTimeout(function(){ $("mtTkWas").focus() },50) });
  $("mtTkOk").addEventListener("click",mtTask); $("mtTkX").addEventListener("click",function(){ $("mtTkDlg").hidden=true });
  $("mtEnd").addEventListener("click",mtEnd);
  $("mtTab").addEventListener("click",function(){ mt.peek=true; mtRender(); mtTk.wake() });
  $("mtInfo").addEventListener("click",function(){ mt.logOpen=!mt.logOpen; mtRender() });
  var mtTk=bfTick("tmsitz",function(){ if(mt.peek&&!mtPanelOpen()) mt.peek=false; if(mt.on) mtRender() },500,3000,function(){ return mt.on||mt.peek });   /* M3: schnell nur bei laufender Besprechung */
  window.mtWake=function(){ mtTk.wake() };
  mtLoad(); mtRender(); 
  var lastP=S.project;
  bfTick("tmsitzp",function(){ if(S.project!==lastP){ lastP=S.project; mtLoad(); mt.ser=[]; mtSerBar(); mtRender() } },1000,2000,function(){ return true });   /* M3: Projektwechsel alle 2 s statt 1 s */
})();
