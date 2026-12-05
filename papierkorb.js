"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Rückgängig und Papierkorb.
   Gelöscht wird nichts sofort: 8 Sekunden „Rückgängig“, danach liegt der Eintrag 30 Tage im Papierkorb dieses Geräts.
   Fotos und Notizen werden im Gerätespeicher (Store „trash“) gehalten, Aufgaben tragen schon ein Löschzeichen (del).
   Dateien im Teams-Kanal werden von hier aus nie gelöscht. */
var PT_DAYS=30, ptT=null;
function ptNow(){ return Date.now() }
function ptSnap(type,obj){
  if(!obj||S.noDb) return Promise.resolve();
  return dbWriteS("trash",function(st){ st.put({id:type+":"+obj.id,type:type,pr:obj.project,t:ptNow(),obj:obj}) }).catch(function(){});
}
function ptUndo(msg,fn){
  var b=$("ptBar"); if(!b) return;
  $("ptMsg").textContent=msg; b.hidden=false; b._fn=fn; clearTimeout(ptT); ptT=setTimeout(function(){ b.hidden=true; b._fn=null },8000);
}
function ptDbGet(key){ return openDB().then(function(db){ return new Promise(function(res){ var q=db.transaction("trash").objectStore("trash").get(key); q.onsuccess=function(){res(q.result)}; q.onerror=function(){res(null)} }) }) }
function ptDbDel(key){ return dbWriteS("trash",function(st){ st.delete(key) }).catch(function(){}) }
function ptRestore(key){
  var type=key.split(":")[0], id=key.slice(type.length+1);
  if(type==="task"){
    var pr=S.project; try{ tkUpdate(pr,id,{del:false}); if($("tasks")&&!$("tasks").hidden) tkRender() }catch(e){}
    ptRender(); toast("Aufgabe wiederhergestellt."); return Promise.resolve();
  }
  return ptDbGet(key).then(function(r){
    if(!r||!r.obj){ toast("Eintrag nicht mehr vorhanden."); return }
    var o=r.obj; o.deleted=false;
    if(type==="photo"){
      if(S.photos.some(function(x){return x.id===o.id})){ return ptDbDel(key) }
      if(o.base&&typeof fmTomb==="function") fmTomb(o.project,o.loc,o.base,false);
      S.photos.push(o); S.photos.sort(function(a,b){return a.time-b.time});
      return savePhoto(o).then(function(){ return ptDbDel(key) }).then(function(){ try{ renderAll(); pump() }catch(e){} ptRender(); toast("Foto wiederhergestellt.") });
    }
    if(type==="note"){
      if(S.notes.some(function(x){return x.id===o.id})){ return ptDbDel(key) }
      S.notes.push(o);
      return saveNote(o).then(function(){ return ptDbDel(key) }).then(function(){ try{ renderNoteList(); renderStatus() }catch(e){} ptRender(); toast("Notiz wiederhergestellt.") });
    }
  });
}
function ptItems(pr){
  var out=[];
  return openDB().then(function(db){ return new Promise(function(res){ var q=db.transaction("trash").objectStore("trash").getAll(); q.onsuccess=function(){res(q.result||[])}; q.onerror=function(){res([])} }) }).then(function(rows){
    rows.forEach(function(r){ if(r.pr===pr) out.push({key:r.id,type:r.type,t:r.t,obj:r.obj}) });
    try{ tkData(pr).list.forEach(function(t){ if(t.del) out.push({key:"task:"+t.id,type:"task",t:t.m||0,obj:t}) }) }catch(e){}
    return out.sort(function(a,b){return b.t-a.t});
  });
}
function ptPurge(){
  var lim=ptNow()-PT_DAYS*864e5;
  openDB().then(function(db){ return new Promise(function(res){ var q=db.transaction("trash").objectStore("trash").getAll(); q.onsuccess=function(){res(q.result||[])}; q.onerror=function(){res([])} }) }).then(function(rows){
    rows.forEach(function(r){ if(r.t<lim) ptDbDel(r.id) });
  }).catch(function(){});
}
function ptDe(t){ var d=new Date(t); return pad(d.getDate(),2)+"."+pad(d.getMonth()+1,2)+". "+pad(d.getHours(),2)+":"+pad(d.getMinutes(),2) }
function ptEsc(s){ return typeof esc==="function"?esc(s):String(s) }
function ptRender(){
  var box=$("ptList"); if(!box||$("ptDlg").hidden) return;
  ptItems(S.project).then(function(list){
    if(!list.length){ box.innerHTML='<p class="muted">Der Papierkorb ist leer.</p>'; return }
    box.innerHTML=list.map(function(it){
      var o=it.obj, label=it.type==="photo"?("Foto · "+ptEsc(o.loc||"")+(o.note?": "+ptEsc(o.note):"")):it.type==="note"?("Notiz · "+ptEsc(o.title||"ohne Titel")):("Aufgabe · "+ptEsc(o.was||""));
      var th=it.type==="photo"&&o.thumb?'<img alt="" src="'+o.thumb+'" style="width:48px;height:48px;object-fit:cover;border-radius:6px">':"";
      return '<div class="mtnrow">'+th+'<span style="flex:1">'+label+'<br><small class="muted">gelöscht '+ptDe(it.t)+'</small></span><button type="button" class="small" data-ptr="'+ptEsc(it.key)+'">Zurückholen</button><button type="button" class="small danger" data-ptx="'+ptEsc(it.key)+'">Endgültig</button></div>';
    }).join("");
  });
}
function ptOpen(){ if(!S.project){ toast("Bitte zuerst ein Projekt wählen."); return } $("ptDlg").hidden=false; ptRender() }
(function(){
  var h=document.createElement("div"); h.innerHTML=
   '<div id="ptBar" hidden><span id="ptMsg"></span><button type="button" id="ptBack">Rückgängig</button></div>'+
   '<div class="modal" id="ptDlg" hidden><div class="sheet"><h2>Papierkorb</h2><p class="muted">Gelöschtes liegt hier 30 Tage, nur auf diesem Gerät. Dateien im Teams-Kanal bleiben immer unberührt.</p><div id="ptList"></div><div class="row"><button type="button" id="ptX">Schließen</button></div></div></div>';
  while(h.firstChild) document.body.appendChild(h.firstChild);
  $("ptBack").addEventListener("click",function(){ var b=$("ptBar"), f=b._fn; b.hidden=true; b._fn=null; clearTimeout(ptT); if(f) f() });
  $("ptX").addEventListener("click",function(){ $("ptDlg").hidden=true });
  $("ptList").addEventListener("click",function(e){
    var r=e.target.closest("[data-ptr]"), x=e.target.closest("[data-ptx]");
    if(r) ptRestore(r.getAttribute("data-ptr"));
    if(x){ var k=x.getAttribute("data-ptx"); if(x.getAttribute("data-sure")!=="1"){ x.setAttribute("data-sure","1"); x.textContent="Sicher?"; return }
      if(k.indexOf("task:")===0){ ptDbDel(k).then(ptRender) } else ptDbDel(k).then(ptRender) }
  });
  var l=$("projList"); if(l){ var b=document.createElement("button"); b.type="button"; b.id="ptOpenBtn"; b.className="small"; b.textContent="Papierkorb …"; b.style.marginTop="8px"; l.parentNode.insertBefore(b,l.nextSibling); b.addEventListener("click",ptOpen) }
  setTimeout(ptPurge,5000);
})();
