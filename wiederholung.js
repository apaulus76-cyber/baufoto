"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 7.4: Wiederkehrende Aufgaben. Im Aufgabenformular wählbar: täglich, wöchentlich, alle 2 Wochen, monatlich (Feld rep an der Aufgabe).
   Wird eine solche Aufgabe auf „erledigt“ gesetzt, legt die App die nächste an: gleicher Text und Zuständiger, Frist = bisherige Frist plus Abstand
   (bei verspätetem Erledigen so weit weiter, bis die Frist nicht mehr in der Vergangenheit liegt). Die ID der Folgeaufgabe ist fest
   (tr-rp-… plus Datum), dadurch entstehen auf mehreren Geräten keine doppelten Folgeaufgaben. Ohne Wiederholung bleibt alles wie bisher.
   Die erledigte Aufgabe bleibt unverändert. Abschalten: localStorage bf_repoff = true. */
(function(){
  if(typeof tkUpdate!=="function"||typeof tkData!=="function"||typeof tkWrite!=="function") return;
  var R=[["","keine Wiederholung"],["d","täglich"],["w","wöchentlich"],["w2","alle 2 Wochen"],["m","monatlich"]];
  function off(){ return store.get("bf_repoff",false)===true }
  function lab(v){ for(var i=0;i<R.length;i++) if(R[i][0]===v) return R[i][1]; return "" }
  function iso(d){ return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate()) }
  function parse(s){ var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s||""); return m?new Date(+m[1],+m[2]-1,+m[3]):null }
  function step(d,r){ var x=new Date(d.getFullYear(),d.getMonth(),d.getDate()); if(r==="d") x.setDate(x.getDate()+1); else if(r==="w") x.setDate(x.getDate()+7); else if(r==="w2") x.setDate(x.getDate()+14); else { var day=d.getDate(); x.setDate(1); x.setMonth(x.getMonth()+1); var last=new Date(x.getFullYear(),x.getMonth()+1,0).getDate(); x.setDate(Math.min(day,last)) } return x }
  function next(t){
    var t1=new Date(), t0=new Date(t1.getFullYear(),t1.getMonth(),t1.getDate()), d=parse(t.bis)||t0, n=step(d,t.rep), g=0;
    while(n<t0&&g++<400) n=step(n,t.rep); return iso(n);
  }
  function follow(pr,id){
    if(off()) return null; var d=tkData(pr), t=d.list.filter(function(x){ return x.id===id })[0]; if(!t||t.del||!t.rep||!lab(t.rep)) return null;
    var due=next(t), nid=("tr-rp-"+String(id).slice(0,18)+"-"+due.replace(/-/g,"")).slice(0,40);
    if(d.list.some(function(x){ return x.id===nid })) return null;
    var n={id:nid,was:t.was,wer:t.wer||"",bis:due,status:"offen",m:Date.now(),src:"wiederholung",rep:t.rep}; if(t.pri) n.pri=t.pri; d.list.push(n); tkWrite(pr,d); return n;
  }
  var oU=window.tkUpdate; window.tkUpdate=tkUpdate=function(pr,id,f){
    var sel=document.getElementById("tkRep"), isForm=f&&Object.prototype.hasOwnProperty.call(f,"was")&&!Object.prototype.hasOwnProperty.call(f,"rep");
    if(isForm&&sel&&!off()) f.rep=sel.value||"";
    var r=oU.apply(this,arguments);
    try{ if(f&&f.status==="erledigt"){ var n=follow(pr,id); if(n){ toast("Nächste Aufgabe angelegt: "+n.was+" (bis "+tkDate(n.bis)+")"); try{ if(!$("tasks").hidden) tkRender() }catch(e){} } } }catch(e){}
    return r;
  };
  var oA=window.tkAdd; window.tkAdd=tkAdd=function(pr,o){
    var t=oA.apply(this,arguments), sel=document.getElementById("tkRep");
    try{ if(t&&sel&&sel.value&&!off()&&!t.rep&&(!o||o.src===undefined||o.src==="app")){ var d=tkData(pr), x=d.list.filter(function(q){ return q.id===t.id })[0]; if(x&&Date.now()-x.m<5000){ x.rep=sel.value; tkWrite(pr,d) } sel.value="" } }catch(e){}
    return t;
  };
  var lastEdit=null, oR=window.tkRender; window.tkRender=function(){
    var r=oR.apply(this,arguments);
    try{ if(off()) return r; var bis=document.getElementById("tkBis"), box=document.getElementById("tkRepF");
      if(!box&&bis){ var anc=bis.parentNode.parentNode; box=document.createElement("div"); box.id="tkRepF"; box.style.marginBottom="10px";
        box.innerHTML='<label for="tkRep" style="font-size:13px;color:var(--muted);font-weight:600">Wiederholung</label><select id="tkRep" style="width:100%;min-height:46px;font:inherit">'+R.map(function(q){ return '<option value="'+q[0]+'">'+q[1]+'</option>' }).join("")+'</select>'; anc.parentNode.insertBefore(box,anc.nextSibling) }
      var sel=document.getElementById("tkRep"); if(sel){ var t=tk.edit?tkList(S.project).filter(function(x){ return x.id===tk.edit })[0]:null; sel.value=t&&t.rep?t.rep:""; if(!tk.edit&&lastEdit) sel.value=""; lastEdit=tk.edit }
      [].forEach.call(document.querySelectorAll("#tkList .trow[data-id]"),function(row){ var t2=tkList(S.project).filter(function(x){ return x.id===row.getAttribute("data-id") })[0]; if(!t2||!t2.rep||row.querySelector(".tkrep")) return; var b=row.querySelector(".ttxt b"); if(!b) return;
        var sp=document.createElement("span"); sp.className="tkrep"; sp.textContent=" ↻ "+lab(t2.rep); sp.style.cssText="font-size:11px;font-weight:600;color:var(--muted,#667085);margin-left:6px"; b.appendChild(sp) });
    }catch(e){}
    return r;
  };
  window.repFollow=follow; window.repNext=next;
})();
