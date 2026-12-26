"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 10.4: EINE Mängelliste. Zusammengeführt werden Plan-Pins (Kategorie „Mangel“) und Aufgaben-Mängel (aus dem Foto-Schnellmodus).
   Es wird nichts kopiert oder umgebaut: Jede Zeile schreibt in ihre Quelle zurück. Außerdem: „Zuständig“ direkt im Pin-Fenster. */
(function(){
  if(typeof tkList!=="function"||typeof ovPins!=="function") return;
  var $=function(i){ return document.getElementById(i) };
  function photo(id){ return S.photos.filter(function(p){ return p.id===id&&!p.deleted })[0]||null }
  function clean(s){ return String(s||"").replace(/^\[(Mangel|Fortschritt|Lieferung)\]\s*/,"") }
  /* Alle Mängel des Projekts, offene zuerst */
  function mgAll(pr){
    var out=[];
    tkList(pr).forEach(function(t){ if(!t.mg) return;
      var w=String(t.was||"").replace(/^Mangel\s*/,""); if(t.lc&&w.indexOf(t.lc+":")===0) w=w.slice(t.lc.length+1).trim();
      out.push({src:"task",id:t.id,ort:t.lc||"",plan:"",text:w,wer:t.wer||"",bis:t.bis||"",st:t.status||"offen",before:photo(t.fv),after:photo(t.fn)});
    });
    if(pr===S.project) ovPins().forEach(function(o){ var x=o.x, ph=[];
      try{ ph=plPinEntries(o.p,x).filter(function(e){ return e.k==="l" }).map(function(e){ return e.ph }).sort(function(a,b){ return a.time-b.time }) }catch(e){}
      out.push({src:"pin",id:x.id,planId:o.p.id,ort:x.loc||"",plan:o.p.name,text:x.kom||clean(ph[0]&&ph[0].note)||x.label||"Pin",label:x.label||"Pin",wer:x.wer||"",bis:x.due||"",st:x.st||"offen",
        before:ph[0]||null,after:(x.st==="erledigt"&&ph.length>1)?ph[ph.length-1]:null});
    });
    return out.sort(function(a,b){ return (a.st==="erledigt")-(b.st==="erledigt")||a.ort.localeCompare(b.ort,"de")||String(a.bis||"9999").localeCompare(String(b.bis||"9999")) });
  }
  window.mgAll=mgAll;

  /* Übersicht → Mängel */
  window.ovMgRows=ovMgRows=function(){ return mgAll(S.project).map(function(m,i){ return [i+1,(m.ort||"–")+(m.plan?" / Plan "+m.plan:""),m.text,m.wer,m.st,m.bis?tkDate(m.bis):""] }) };
  window.ovMg=ovMg=function(){
    if(!S.project) return '<div class="empty">Bitte zuerst ein Projekt wählen.</div>';
    var l=mgAll(S.project), open=l.filter(function(m){ return m.st!=="erledigt" }).length;
    var h='<div class="help" style="margin:0 0 8px">Alle Mängel des Projekts, aus Plan-Pins und aus Fotos. <b>'+open+' offen</b> von '+l.length+'.</div><div class="row" style="margin-bottom:8px"><button type="button" class="small" data-mgpdf="1">Liste mit Fotos (PDF)</button><button type="button" class="small" data-ov="mgCsv">Liste (CSV)</button></div>';
    return h+(l.map(function(m,i){
      var sts=["offen","in Arbeit","erledigt"]; if(sts.indexOf(m.st)<0) sts.push(m.st);
      var img=m.before&&(m.before.thumbAnn||m.before.thumb);
      var attrs=m.src==="pin"?' data-pl="'+esc(m.planId)+'" data-px="'+esc(m.id)+'"':' data-mt="'+esc(m.id)+'"';
      return '<div class="ovc"'+attrs+' style="border:1px solid var(--line);border-radius:12px;padding:8px;margin-bottom:8px;background:var(--surface)'+(m.st==="erledigt"?";opacity:.65":"")+'">'
        +'<div class="row" style="justify-content:space-between;align-items:center">'+(img?'<img alt="" src="'+img+'" style="width:56px;height:42px;object-fit:cover;border-radius:6px">':'')
        +'<b style="flex:1;min-width:0">'+(i+1)+'. '+esc(m.text)+'</b><span class="help" style="margin:0">'+esc(m.ort||"ohne Raum")+' · '+(m.src==="pin"?"Plan "+esc(m.plan)+" · "+esc(m.label):"Foto")+(m.bis?" · Frist "+esc(tkDate(m.bis)):"")+'</span></div>'
        +'<div class="row" style="flex-wrap:wrap">'+(m.src==="pin"?'<input type="text" data-mf="kom" value="'+esc(m.text===m.label?"":m.text)+'" placeholder="Was ist der Mangel?" maxlength="300" style="flex:3;min-width:180px">':'')
        +'<input type="text" '+(m.src==="pin"?'data-mf="wer"':'data-tf="wer"')+' value="'+esc(m.wer)+'" placeholder="Zuständig / Gewerk" list="pjWho" maxlength="60" style="flex:1;min-width:130px">'
        +'<select '+(m.src==="pin"?'data-mf="st"':'data-tf="status"')+' style="flex:1">'+sts.map(function(s){ return '<option'+(s===m.st?' selected':'')+'>'+esc(s)+'</option>' }).join("")+'</select>'+(m.src==="task"&&!m.after&&m.st!=="erledigt"?'<button type="button" class="small" data-mgn="'+esc(m.id)+'">Nachfoto</button>':'')+'</div></div>';
    }).join("")||'<div class="empty">Keine Mängel in diesem Projekt.</div>');
  };
  var body=$("ovBody");
  if(body) body.addEventListener("change",function(e){
    var f=e.target.getAttribute&&e.target.getAttribute("data-tf"); if(!f) return;
    var row=e.target.closest("[data-mt]"); if(!row) return; var o={}; o[f]=e.target.value; tkUpdate(S.project,row.getAttribute("data-mt"),o);
  });

  /* Aufgaben-Ansicht: Zugang zur gemeinsamen Liste (die alte Leiste ist dort ausgeblendet) */
  function bar(){
    var f=$("v6tkF"), b=$("mgBar2"); if(!f) return;
    var l=S.project?mgAll(S.project):[], open=l.filter(function(m){ return m.st!=="erledigt" }).length;
    if(!l.length){ if(b) b.remove(); return }
    if(!b){ b=document.createElement("div"); b.id="mgBar2"; b.className="row"; b.style.cssText="gap:6px;flex-wrap:wrap;margin:0 0 8px"; f.parentNode.insertBefore(b,f.nextSibling) }
    if(b.getAttribute("data-n")===String(open)) return; b.setAttribute("data-n",open);
    b.innerHTML='<button type="button" class="small" data-mgall="1">Alle Mängel ('+open+' offen)</button><button type="button" class="small" data-mgpdf="1">Mängel-PDF</button>';
  }
  var due=0; new MutationObserver(function(){ if(!due) due=setTimeout(function(){ due=0; var t=$("tasks"); if(t&&!t.hidden) bar() },80) }).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:["hidden"]});

  /* Zuständig im Pin-Fenster */
  var st=$("pnSt");
  if(st&&typeof plPinOpen==="function"){
    var row=st.closest(".row"), f=document.createElement("div"); f.className="field"; f.id="pnWerBox";
    f.innerHTML='<label for="pnWer">Zuständig / Gewerk</label><input type="text" id="pnWer" maxlength="60" list="pjWho" autocomplete="off" style="width:100%">';
    row.parentNode.insertBefore(f,row.nextSibling);
    $("pnWer").addEventListener("change",function(){ var pin=pv.pin; if(!pin) return; pin.wer=$("pnWer").value.trim(); pin.m=Date.now(); plPinSaved() });
    var oO=window.plPinOpen; window.plPinOpen=plPinOpen=function(){ var r=oO.apply(this,arguments); if(pv.pin) $("pnWer").value=pv.pin.wer||""; return r };
  }
})();
