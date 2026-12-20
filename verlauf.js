"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 7.17: Verlauf des Projekts. Eine zeitliche Liste von allem, was im gewählten Projekt passiert ist: Fotos (je Tag und Ort zusammengefasst), Notizen,
   Telefonate und Gespräche, Aufgaben, Protokolle und eigene Termine, neueste zuerst, mit Filter nach Art. Zeigt nur vorhandene Daten, ändert nichts.
   Knopf „Verlauf“ in der Navigation. Schalter: bf_vloff=true. */
(function(){
  if(typeof tkList!=="function"||!document.getElementById("schedBtn")) return;
  if(store.get("bf_vloff",false)===true) return;
  var vl={f:"",more:60};
  var KINDS=[["","Alles"],["foto","Fotos"],["notiz","Notizen"],["tel","Telefonate"],["task","Aufgaben"],["prot","Protokolle"],["term","Termine"]];
  function nz(s){ return String(s==null?"":s) }
  function dayOf(t){ var d=new Date(t); return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate()) }
  function dayLabel(i){ var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(i), d=new Date(+m[1],+m[2]-1,+m[3]), n=["So","Mo","Di","Mi","Do","Fr","Sa"][d.getDay()];
    var td=isoToday(), y=dayOf(Date.now()-864e5); return (i===td?"Heute · ":i===y?"Gestern · ":"")+n+" "+m[3]+"."+m[2]+"."+m[1] }
  function rows(){
    var pr=S.project, out=[]; if(!pr) return out;
    var ph={}; (S.photos||[]).forEach(function(p){ if(p.project!==pr||p.deleted) return; var k=dayOf(p.time)+"|"+nz(p.loc); (ph[k]=ph[k]||{t:p.time,n:0,loc:nz(p.loc)}).n++; if(p.time>ph[k].t) ph[k].t=p.time });
    Object.keys(ph).forEach(function(k){ var g=ph[k]; out.push({t:g.t,k:"foto",ic:"📷",ti:g.n+" Foto"+(g.n===1?"":"s"),su:g.loc,go:"foto"}) });
    (S.notes||[]).forEach(function(n){ if(n.project===pr&&!n.deleted) out.push({t:n.time||0,k:"notiz",ic:"📝",ti:nz(n.title)||"Notiz",su:"Notiz",go:"note",id:n.id}) });
    try{ if(typeof nbAll==="function") nbAll().forEach(function(x){ if(x.projectId===pr){ var t=Date.parse(x.createdAt)||0; out.push({t:t,k:"tel",ic:"📞",ti:nz(x.text).split(/\n/)[0].slice(0,80),su:(x.type==="telefonat"?"Telefonat":x.type==="gespraech"?"Gespräch":"Notiz")+(x.contact?" · "+x.contact:""),go:"nb",id:x.id}) } }) }catch(e){}
    try{ tkList(pr).forEach(function(t){ out.push({t:t.m||0,k:"task",ic:t.status==="erledigt"?"✅":"☐",ti:nz(t.was).slice(0,100),su:"Aufgabe"+(t.wer?" · "+t.wer:"")+" · "+(t.status||"offen"),go:"task"}) }) }catch(e){}
    try{ if(typeof pkArch==="function") pkArch().forEach(function(x){ out.push({t:x.t||0,k:"prot",ic:"📄",ti:"Protokoll P"+nz(x.nr)+(x.anlass?" · "+x.anlass:""),su:nz(x.datum),go:"prot",id:x.nr}) }) }catch(e){}
    try{ if(typeof k2Own==="function") k2Own().forEach(function(o){ if(o.del||o.pr!==pr||!/^\d{4}-\d{2}-\d{2}$/.test(o.d||"")) return; var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(o.d); out.push({t:new Date(+m[1],+m[2]-1,+m[3],12).getTime(),k:"term",ic:"📅",ti:nz(o.t)||"Termin",su:"Termin"+(o.s?" · "+o.s:""),go:"cal"}) }) }catch(e){}
    return out.filter(function(r){ return r.t>0 }).sort(function(a,b){ return b.t-a.t });
  }
  function modal(){
    var m=document.getElementById("vlModal"); if(m) return m;
    m=document.createElement("div"); m.id="vlModal"; m.className="modal"; m.hidden=true; m.style.zIndex="60";
    m.innerHTML='<div class="sheet" role="dialog" aria-modal="true" aria-label="Verlauf des Projekts" style="max-height:92vh;overflow:auto"><div class="row" style="align-items:center"><h2 style="margin:0;flex:1" id="vlTitle">Verlauf</h2><button type="button" class="primary small" data-vl="close">Schließen</button></div><div class="row" id="vlF" style="gap:6px;flex-wrap:wrap;margin:8px 0"></div><div id="vlBody"></div></div>';
    document.body.appendChild(m); m.addEventListener("click",function(e){ if(e.target===m) m.hidden=true }); m.addEventListener("click",click); return m;
  }
  function render(){
    modal(); var all=rows(), l=all.filter(function(r){ return !vl.f||r.k===vl.f });
    document.getElementById("vlTitle").textContent="Verlauf · "+(S.project||"kein Projekt");
    document.getElementById("vlF").innerHTML=KINDS.map(function(k){ var n=k[0]?all.filter(function(r){ return r.k===k[0] }).length:all.length; return '<button type="button" class="small'+(vl.f===k[0]?" primary":"")+'" data-vl="f" data-k="'+k[0]+'" aria-pressed="'+(vl.f===k[0])+'">'+k[1]+' ('+n+')</button>' }).join("");
    var h="", last="", shown=l.slice(0,vl.more);
    shown.forEach(function(r,i){ var d=dayOf(r.t); if(d!==last){ last=d; h+='<div class="help" style="margin:10px 0 4px;font-weight:700">'+esc(dayLabel(d))+'</div>' }
      h+='<button type="button" class="rmc" data-vl="go" data-i="'+all.indexOf(r)+'" style="display:block;width:100%;text-align:left"><span aria-hidden="true">'+r.ic+'</span> <b>'+esc(r.ti)+'</b><div class="sub">'+esc(r.su)+'</div></button>' });
    if(!shown.length) h='<div class="empty">'+(S.project?"Noch nichts im Verlauf.":"Wähle zuerst ein Projekt.")+'</div>';
    if(l.length>shown.length) h+='<div class="row" style="margin-top:8px"><button type="button" class="small" data-vl="more">Weitere anzeigen ('+(l.length-shown.length)+')</button></div>';
    document.getElementById("vlBody").innerHTML=h; vl.rows=all;
  }
  function click(e){
    var b=e.target.closest&&e.target.closest("[data-vl]"); if(!b) return; var a=b.getAttribute("data-vl"), m=document.getElementById("vlModal");
    if(a==="close"){ m.hidden=true; return } if(a==="f"){ vl.f=b.getAttribute("data-k"); vl.more=60; render(); return } if(a==="more"){ vl.more+=60; render(); return }
    if(a!=="go") return; var r=(vl.rows||[])[+b.getAttribute("data-i")]; if(!r) return; m.hidden=true;
    try{
      if(r.go==="foto") v6Go("fotos"); else if(r.go==="task") document.getElementById("tasksBtn").click(); else if(r.go==="cal") document.getElementById("calBtn").click();
      else if(r.go==="nb") nbOpen(r.id); else if(r.go==="note"){ var n=(S.notes||[]).filter(function(q){ return q.id===r.id })[0]; if(n) openNote(n) }
      else if(r.go==="prot"){ var ix=-1; pkArch().forEach(function(x,i){ if(ix<0&&String(x.nr)===String(r.id)) ix=i }); document.getElementById("protBtn").click(); setTimeout(function(){ var ld=document.querySelector('[data-pk="load"][data-i="'+ix+'"]'); if(ld&&ix>=0) ld.click() },350) }
    }catch(x){ toast("Öffnen nicht möglich.") }
  }
  var bt=document.createElement("button"); bt.type="button"; bt.id="vlBtn"; bt.setAttribute("aria-label","Verlauf des Projekts"); bt.innerHTML="<span>Verlauf</span>";
  var sb=document.getElementById("schedBtn"); sb.parentNode.insertBefore(bt,sb.nextSibling);
  bt.addEventListener("click",function(){ vl.f=""; vl.more=60; render(); modal().hidden=false });
  window.vlRows=rows;
})();
