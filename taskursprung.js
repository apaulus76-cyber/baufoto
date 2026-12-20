"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 7.17: Aufgabe verweist auf ihren Ursprung. In der Aufgabenliste steht bei Aufgaben aus einem Protokoll („↗ Protokoll P005“) oder aus dem Notizbuch
   („↗ Notizbuch“) ein Knopf; Antippen öffnet den Ursprung (Notizbuch-Eintrag bzw. das abgelegte Protokoll, auf diesem Gerät gemerkt). Ändert nichts an den Daten.
   Schalter: bf_toff=true. */
(function(){
  if(typeof tkRender!=="function"||typeof tkList!=="function") return;
  if(store.get("bf_toff",false)===true) return;
  function origOf(t){
    if(t.orig) return t.orig;
    var m=/^P?(\d{3})_/.exec(String(t.src||"")); return m?"pt:"+m[1]:"";
  }
  function label(o){ return o.indexOf("pt:")===0?"↗ Protokoll P"+o.slice(3):o.indexOf("nb:")===0?"↗ Notizbuch":"" }
  var _r=tkRender; tkRender=window.tkRender=function(){
    var r=_r.apply(this,arguments);
    try{
      var l=tkList(S.project), by={}; l.forEach(function(t){ by[t.id]=t });
      [].forEach.call(document.querySelectorAll("#tkList .trow"),function(row){
        var t=by[row.getAttribute("data-id")]; if(!t||row.querySelector(".tkorig")) return; var o=origOf(t), lb=o?label(o):""; if(!lb) return;
        var b=document.createElement("button"); b.type="button"; b.className="small tkorig"; b.setAttribute("data-o",o); b.textContent=lb; b.setAttribute("aria-label","Ursprung öffnen: "+lb.slice(2));
        var tx=row.querySelector(".ttxt"); if(tx&&tx.parentNode) tx.parentNode.insertBefore(b,tx.nextSibling); else row.appendChild(b);
      });
    }catch(e){}
    return r;
  };
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest(".tkorig"); if(!b) return; e.preventDefault(); e.stopPropagation(); var o=b.getAttribute("data-o");
    var tk=document.getElementById("tasks");
    if(o.indexOf("nb:")===0){
      var id=o.slice(3), ex=typeof nbAll==="function"&&nbAll().some(function(x){ return x.id===id });
      if(!ex){ toast("Der Notizbuch-Eintrag ist auf diesem Gerät nicht mehr vorhanden."); return }
      if(tk) tk.hidden=true; nbOpen(id); return;
    }
    if(o.indexOf("pt:")===0){
      var nr=o.slice(3), arch=typeof pkArch==="function"?pkArch():[], ix=-1; arch.forEach(function(x,i){ if(ix<0&&String(x.nr)===nr) ix=i });
      if(ix<0){ toast("Protokoll P"+nr+" ist auf diesem Gerät nicht gespeichert. Du findest die Datei im Teams-Ordner „Protokolle“."); return }
      if(tk) tk.hidden=true; var pb=document.getElementById("protBtn"); if(pb) pb.click();
      setTimeout(function(){ var ld=document.querySelector('[data-pk="load"][data-i="'+ix+'"]'); if(ld) ld.click() },350);
    }
  },true);
  window.tkOrigOf=origOf;
})();
