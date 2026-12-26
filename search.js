"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Suche über Notiztexte, Titel, Foto-Kommentare, Aufgaben, Pläne und Pins des gewählten Projekts (nur, was auf diesem Gerät liegt) */
function srNorm(s){return String(s==null?"":s).toLowerCase()}
function srSnip(text,terms){
  var t=String(text||"").replace(/\s+/g," "), l=t.toLowerCase(), i=-1;
  for(var k=0;k<terms.length;k++){ i=l.indexOf(terms[k]); if(i>=0) break }
  if(i<0) return t.slice(0,90);
  var a=Math.max(0,i-30); return (a>0?"…":"")+t.slice(a,a+100)+(a+100<t.length?"…":"");
}
function srFind(q){
  var terms=srNorm(q).split(/\s+/).filter(Boolean), out=[], pr=S.project;
  if(!terms.length) return out;
  function hit(h){h=srNorm(h); return terms.every(function(t){return h.indexOf(t)>=0})}
  S.notes.forEach(function(n){
    if(n.deleted||n.project!==pr) return;
    var h=(n.title||"")+"\n"+(n.text||"")+"\n"+ntAllTyped(n)+"\n"+(n.loc||"");
    if(hit(h)) out.push({type:"Notiz",title:n.title||"Ohne Titel",sub:srSnip((n.text&&n.text.trim()!==(n.tplText||"").trim()?n.text:"")||n.loc||new Date(n.time).toLocaleDateString("de-DE"),terms),go:function(){ $("notes").hidden=false; renderNoteList(); openNote(n) }});
  });
  S.photos.forEach(function(p){
    if(p.project!==pr) return;
    var h=(p.note||"")+"\n"+p.loc+"\n"+(p.pin?p.pin.label+" "+p.pin.planName:"");
    if(hit(h)) out.push({type:"Foto",title:p.loc+" · "+new Date(p.time).toLocaleString("de-DE",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"}),sub:srSnip(p.note||(p.pin?"Pin „"+p.pin.label+"“ im Plan „"+p.pin.planName+"“":""),terms),go:function(){ openModal(p) }});
  });
  tkList(pr).forEach(function(t){
    if(hit(t.was+"\n"+(t.wer||"")+"\n"+t.status)) out.push({type:"Aufgabe",title:t.was,sub:(t.wer||"niemand")+" · "+(tkDate(t.bis)?"bis "+tkDate(t.bis):"ohne Termin")+" · "+t.status,go:function(){ tkOpen() }});
  });
  plansOf().forEach(function(p){
    if(hit(p.name)) out.push({type:"Plan",title:p.name,sub:pinsOf(p).length+" Pins",go:function(){ $("plans").hidden=false; plView(p) }});
    pinsOf(p).forEach(function(x){
      if(hit(x.label+"\n"+(x.loc||"")+"\n"+p.name)) out.push({type:"Pin",title:x.label,sub:"Plan „"+p.name+"“ · "+(x.loc||""),go:function(){ $("plans").hidden=false; plView(p); plPinOpen(x.id) }});
    });
  });
  if(window.b4More) out=out.concat(window.b4More(terms));
  return out;
}
function srRender(){
  var q=$("srQ").value.trim();
  if(q.length<2){ $("srList").innerHTML='<div class="empty">Mindestens zwei Zeichen eingeben. Gesucht wird in allen Projekten: Geräte, Räume, Dokumente, Änderungen, Anlieferung, Aufgaben, Termine und Notizen. Fotos, Pläne und Pins nur im Projekt „'+esc(S.project)+'“.</div>'; sr.res=[]; return }
  var res=srFind(q); sr.res=res.slice(0,60);
  $("srList").innerHTML=sr.res.length?sr.res.map(function(r,i){
    return '<button type="button" class="nitem" data-i="'+i+'"><span style="min-width:0"><div class="t">'+esc(r.title)+'</div><div class="s">'+esc(r.sub)+'</div></span><span class="badge u" style="position:static;flex:none">'+r.type+'</span></button>';
  }).join("")+(res.length>60?'<div class="help">Es werden 60 von '+res.length+' Treffern gezeigt.</div>':""):'<div class="empty">Keine Treffer. Handschrift wird nicht durchsucht, nur getippter, diktierter oder erkannter Text.</div>';
}
var sr={res:[]};
function srOpen(){
  if(!S.project){toast("Bitte zuerst ein Projekt wählen.");return}
  $("srQ").value=""; srRender(); $("search").hidden=false; $("srQ").focus();
}
$("searchBtn").addEventListener("click",srOpen);
$("srClose").addEventListener("click",function(){$("search").hidden=true});
$("srQ").addEventListener("input",srRender);
$("srList").addEventListener("click",function(e){
  var b=e.target.closest(".nitem"); if(!b) return; var r=sr.res[+b.getAttribute("data-i")]; if(!r) return;
  $("search").hidden=true; r.go();
});
