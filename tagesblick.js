/* BauLog: Tagesübersicht „Was ist noch offen?“ beim Öffnen der App, einmal am Tag.
   Du kannst sie auf später oder einen anderen Tag verschieben. Nur Zahlen und Aufgabentitel, keine Arbeitszeiten. */
var tbS={key:"bf_dayrem"};
function tbState(){ try{ return JSON.parse(store.get(tbS.key,"{}"))||{} }catch(e){ return {} } }
function tbPut(o){ store.set(tbS.key,JSON.stringify(o)) }
function tbToday(){ var d=new Date(); return d.getFullYear()+"-"+("0"+(d.getMonth()+1)).slice(-2)+"-"+("0"+d.getDate()).slice(-2) }
function tbDue(){
  var s=tbState(); if(s.off) return false;
  if(s.next&&Date.now()<s.next) return false;
  return s.last!==tbToday();
}
function tbBuild(pr){
  var ot=tkOpenList(pr), late=ot.filter(function(t){return tkIsoLate(t.bis)}), items=[];
  late.sort(function(a,b){return (a.bis||"").localeCompare(b.bis||"")});
  var rest=ot.filter(function(t){return late.indexOf(t)<0});
  var h='<div class="rmc"><b>'+ot.length+' offene Aufgabe'+(ot.length===1?"":"n")+'</b>'+(late.length?' · <span style="color:#B3261E"><b>'+late.length+' überfällig</b></span>':"")+'</div>';
  if(late.length) h+='<h3 style="margin:10px 0 4px">Überfällig</h3>'+late.slice(0,6).map(function(t){ return '<div class="li"><b>'+esc(t.was)+'</b><span class="help"> '+esc(t.wer||"niemand zugeordnet")+' · '+esc(tkDate(t.bis))+'</span></div>' }).join("");
  if(rest.length) h+='<h3 style="margin:10px 0 4px">Weitere offene</h3>'+rest.slice(0,6).map(function(t){ return '<div class="li"><b>'+esc(t.was)+'</b><span class="help"> '+esc(t.wer||"")+(t.bis?" · "+esc(tkDate(t.bis)):"")+'</span></div>' }).join("");
  var un=typeof unsynced==="function"?unsynced():{n:0};
  if(un.n) h+='<div class="rmc" style="margin-top:8px">Noch nicht hochgeladen: <b>'+un.n+'</b></div>';
  try{ if(typeof itOn==="function"&&itOn(pr)){ var m=itMissing(); if(m.length) h+='<div class="rmc" style="margin-top:8px">IT-Checkliste: <b>'+m.length+'</b> wichtige Angabe'+(m.length===1?"":"n")+' fehlen</div>' } }catch(e){}
  try{ var nx=typeof v6NextDate==="function"?v6NextDate(pr):null; if(nx) h+='<div class="rmc" style="margin-top:8px">Nächster Termin: <b>'+esc(nx.n)+'</b> am '+esc(tkDate(nx.s))+'</div>' }catch(e){}
  return {h:h,n:ot.length,late:late.length};
}
function tbShow(force){
  var pr=S.project; if(!pr) return;
  var b=tbBuild(pr); if(!force&&!b.n&&!b.late) { var s=tbState(); s.last=tbToday(); tbPut(s); return }
  var m=$("tbModal"); if(!m){
    m=document.createElement("div"); m.id="tbModal"; m.className="modal"; m.hidden=true; m.style.zIndex="90";
    m.innerHTML='<div class="sheet" role="dialog" aria-modal="true" aria-label="Was ist noch offen?"><h2 style="margin-top:0">Was ist noch offen?</h2><div id="tbBody"></div><div class="field" style="margin-top:12px"><label for="tbWhen">Erinnere mich wieder</label><select id="tbWhen"><option value="tomorrow">Morgen</option><option value="2h">In 2 Stunden</option><option value="mon">Am Montag</option><option value="date">An einem Tag …</option><option value="off">Nicht mehr automatisch</option></select><input type="date" id="tbDate" hidden style="margin-top:6px"></div><div class="acts"><button type="button" id="tbOk" class="primary" style="flex:1">Okay</button><button type="button" id="tbTasks" style="flex:1">Aufgaben öffnen</button></div></div>';
    document.body.appendChild(m);
    $("tbWhen").addEventListener("change",function(){ $("tbDate").hidden=$("tbWhen").value!=="date" });
    $("tbOk").addEventListener("click",function(){ tbClose() });
    $("tbTasks").addEventListener("click",function(){ tbClose(); var t=$("tasksBtn"); if(t) t.click() });
  }
  $("tbBody").innerHTML=b.h; $("tbWhen").value="tomorrow"; $("tbDate").hidden=true; m.hidden=false;
}
function tbClose(){
  var m=$("tbModal"); if(!m||m.hidden) return; var s=tbState(), w=$("tbWhen").value, now=new Date(); m.hidden=true; s.last=tbToday(); s.off=false; s.next=0;
  if(w==="2h") s.next=Date.now()+2*3600e3;
  else if(w==="off") s.off=true;
  else if(w==="mon"){ var d=new Date(now); d.setDate(d.getDate()+((8-d.getDay())%7||7)); d.setHours(6,0,0,0); s.next=d.getTime() }
  else if(w==="date"&&$("tbDate").value){ var x=new Date($("tbDate").value+"T06:00:00"); if(!isNaN(x)) s.next=x.getTime() }
  tbPut(s);
}
setTimeout(function(){ try{ if(navigator.webdriver&&store.get("bf_tbtest","")!=="1") return; if(S.project&&tbDue()&&!document.querySelector(".modal:not([hidden]),.editor:not([hidden])")) tbShow(false) }catch(e){} },2500);
