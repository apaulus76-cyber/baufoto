"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Grundriss aufgeräumt.
   1. Werkzeugleiste: Symbole mit kurzer Beschriftung, in Gruppen (antippen klappt eine Gruppe ein/aus), zwei Spalten.
      Es werden nur Darstellung und Reihenfolge geändert: alle Knöpfe, Kennungen und Funktionen bleiben unverändert.
   2. Eigenschaften-Fenster: wird ein Bauteil gewählt, öffnet sich ein Fenster (verschiebbar, ✕ schließt) mit Skizze und den bekannten Feldern. */
(function(){
  var tl=document.querySelector("#floorView .edtools"); if(!tl||!window.fvPanelHtml) return;
  tl.classList.add("fvgrp");
  var IC={
    fvSel:'<path d="M5 3l14 8-6 2-2 6z"/>',
    fvMultiB:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    fvAreaB:'<rect x="4" y="4" width="16" height="16" rx="1" stroke-dasharray="3 3"/>',
    fvMvB:'<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>',
    fvDrawB:'<path d="M4 20l4-1 11-11-3-3L5 16z"/>',
    fvRoomB:'<rect x="4" y="5" width="16" height="14"/><path d="M4 9h3M4 15h3M17 5v3M17 16v3"/>',
    fvObjB:'<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/>',
    fvPipeB:'<path d="M4 8h9a3 3 0 0 1 0 6H8a3 3 0 0 0 0 6h12"/>',
    fvShB:'<circle cx="8" cy="8" r="4"/><rect x="11" y="11" width="9" height="9" rx="1"/>',
    fvTxB:'<path d="M5 6h14M12 6v13M9 19h6"/>',
    fvUndoB:'<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
    fvRedoB:'<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>',
    fvFitB:'<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    fvCadB:'<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
    fvColB:'<circle cx="8" cy="9" r="2"/><circle cx="14" cy="7" r="2"/><circle cx="17" cy="12" r="2"/><path d="M12 21a9 9 0 1 1 9-9c0 2-1.5 3-3.5 3H15a2 2 0 0 0-1.5 3.3c.7.8.2 2.7-1.5 2.7z"/>',
    fvStyB:'<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/>',
    fvLeg:'<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 9h8M8 13h8M8 17h5"/>',
    fvDimB:'<path d="M3 8v8M21 8v8M3 12h18M7 10l-4 2 4 2M17 10l4 2-4 2"/>',
    fvMkB:'<path d="M3 18h18M5 18v-7M12 18v-7M19 18v-7M5 14h7M12 14h7"/>',
    fvGdB:'<path d="M3 8h18M3 16h18M8 3v18M16 3v18" stroke-dasharray="2 2"/>',
    fvAngB:'<path d="M4 20h16M4 20L16 6"/><path d="M11 20a7 7 0 0 0-2-5"/>',
    fvMeasB:'<path d="M4 16L16 4l4 4L8 20z"/><path d="M8 12l2 2M11 9l2 2M14 6l2 2"/>',
    fvCalB:'<path d="M3 17h18M3 17v-4M7 17v-2M11 17v-4M15 17v-2M19 17v-4"/>',
    fvCheckB:'<path d="M5 12l5 5 9-10"/>',
    fvListB:'<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    fvPinB:'<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    fvBgB:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.5"/><path d="M21 16l-5-5-8 8"/>',
    fvSheetB:'<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4"/>',
    fvDupB:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M4 16V6a2 2 0 0 1 2-2h10"/>',
    fvDelB:'<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'
  };
  var GR=[["g1","Auswahl",["fvSel","fvMultiB","fvAreaB","fvMvB"]],
          ["g2","Zeichnen",["fvDrawB","fvRoomB","fvObjB","fvPipeB","fvShB","fvTxB"]],
          ["g3","Ansicht",["#zoom","fvFitB","fvCadB","fvStyB","fvColB","fvLeg"]],
          ["g4","Maße",["fvDimB","fvMkB","fvGdB","fvAngB","fvMeasB","fvCalB","fvCheckB","fvListB"]],
          ["g5","Einfügen",["fvPinB","fvBgB","fvSheetB"]],
          ["g6","Plan",["fvDupB","fvDelB"]]];
  var closed=[]; try{ closed=JSON.parse(localStorage.getItem("bf_fvgrp")||"[]") }catch(e){}
  function svg(p){ return "url(\"data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+p+'</svg>')+"\")" }
  var z=document.createElement("div"); z.className="fvzrow"; var mi=document.getElementById("fvMinus"), zl=document.getElementById("fvZoom"), pl=document.getElementById("fvPlus");
  if(mi&&zl&&pl){ tl.insertBefore(z,mi); z.appendChild(mi); z.appendChild(zl); z.appendChild(pl) }
  GR.forEach(function(g,gi){
    var h=document.createElement("button"); h.type="button"; h.className="fvgh"; h.setAttribute("data-g",g[0]); h.textContent=g[1]; h.style.order=String((gi+1)*100);
    h.setAttribute("aria-expanded",closed.indexOf(g[0])<0?"true":"false"); tl.appendChild(h);
    g[2].forEach(function(id,i){
      var el=id==="#zoom"?z:document.getElementById(id); if(!el) return;
      el.style.order=String((gi+1)*100+i+1); el.setAttribute("data-grp",g[0]);
      if(IC[id]){ el.classList.add("fvic"); el.style.setProperty("--ic",svg(IC[id])); if(!el.getAttribute("title")) el.setAttribute("title",el.textContent.trim()) }
    });
  });
  /* Rückgängig und Wiederholen: Symbole oben neben dem Namen */
  var top=document.querySelector("#floorView .edtop"), ex=document.getElementById("fvExp");
  ["fvUndoB","fvRedoB"].forEach(function(id){ var el=document.getElementById(id); if(!el||!top) return;
    el.classList.add("fvtopb"); el.style.setProperty("--ic",svg(IC[id])); el.setAttribute("title",id==="fvUndoB"?"Rückgängig":"Wiederholen"); el.setAttribute("aria-label",id==="fvUndoB"?"Rückgängig":"Wiederholen");
    top.insertBefore(el,ex||null) });
  var bf=document.getElementById("fvBgFile"); if(bf) bf.style.order="999";
  function applyClosed(){ tl.setAttribute("data-closed",closed.join(" ")); [].forEach.call(tl.querySelectorAll(".fvgh"),function(h){ h.setAttribute("aria-expanded",closed.indexOf(h.getAttribute("data-g"))<0?"true":"false") }) }
  applyClosed();
  tl.addEventListener("click",function(e){ var h=e.target.closest(".fvgh"); if(!h) return; var g=h.getAttribute("data-g"), i=closed.indexOf(g); if(i<0) closed.push(g); else closed.splice(i,1); try{ localStorage.setItem("bf_fvgrp",JSON.stringify(closed)) }catch(x){} applyClosed() });
  /* ---------- Eigenschaften-Fenster ---------- */
  var pos=null, prev=window.fvPanelHtml;
  function eh(t){ return String(t==null?"":t).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]}) }
  function sketch(o,t){
    var W=360,H=120,w=+o.w||t.w||800,h=+o.h||t.d||t.h||800, wall=!!t.wall, fmt=function(n){ return typeof fvFmt==="function"?fvFmt(n):String(n) };
    if(wall){
      var hh=+o.h||2000, ww=w, sc=Math.min(88/hh,230/ww), rw=ww*sc, rh=hh*sc, x=(W-rw)/2, y=6+(90-rh)/2, s='';
      s+='<rect x="'+(x-18)+'" y="'+y+'" width="'+(rw+36)+'" height="'+rh+'" fill="#e8ebee" stroke="#9aa3ad"/>';
      s+='<rect x="'+x+'" y="'+y+'" width="'+rw+'" height="'+rh+'" fill="#fff" stroke="#1f2a37" stroke-width="1.6"/>';
      if(o.type==="door"){ s+='<path d="M'+x+' '+(y+rh)+'L'+(x+rw)+' '+(y+rh*.5)+'" stroke="#5b6773" stroke-dasharray="4 3"/>' }
      else if(o.type==="window"){ s+='<path d="M'+(x+rw/2)+' '+y+'v'+rh+'M'+x+' '+(y+rh/2)+'h'+rw+'" stroke="#5b6773"/>' }
      s+='<text x="'+(W/2)+'" y="'+(H-1)+'" text-anchor="middle" font-size="11" fill="#1f2a37">Breite '+fmt(ww)+' · Höhe '+fmt(hh)+(o.sill?' · Brüstung '+fmt(o.sill):'')+'</text>';
      return s;
    }
    var d=+o.d||t.d||w, sc2=Math.min(80/d,230/w), rw2=w*sc2, rh2=d*sc2, x2=(W-rw2)/2, y2=10+(90-rh2)/2;
    return '<rect x="'+x2+'" y="'+y2+'" width="'+rw2+'" height="'+rh2+'" fill="#fff" stroke="#1f2a37" stroke-width="1.6" '+(o.rot?'transform="rotate('+o.rot+' '+(W/2)+' '+(y2+rh2/2)+')"':'')+'/><text x="'+(W/2)+'" y="'+(H-1)+'" text-anchor="middle" font-size="11" fill="#1f2a37">'+fmt(w)+' × '+fmt(d)+' mm'+(o.rot?' · '+o.rot+'°':'')+'</text>';
  }
  window.fvPanelHtml=function(){
    var h=prev.apply(this,arguments);
    try{
      if(!window.fv||!fv.f||fv.mode!=="sel"||fv.panel||fv.selO==null) return h;
      var o=fvO(fv.selO); if(!o) return h; var t=fvT(o.type); if(!t) return h;
      var st=pos?' style="left:'+pos.x+'px;top:'+pos.y+'px;right:auto"':'';
      return '<div class="fvdlg" role="dialog" aria-label="Eigenschaften"'+st+'><div class="fvdh"><b>Eigenschaften · '+eh(t.n)+'</b><button type="button" id="fvdX" aria-label="Fenster schließen">✕</button></div>'+
        '<svg class="fvdp" viewBox="0 0 360 120" role="img" aria-label="Skizze des Bauteils">'+sketch(o,t)+'</svg><div class="fvdb">'+h+'</div></div>';
    }catch(e){ return h }
  };
  document.addEventListener("click",function(e){
    var x=e.target.closest&&e.target.closest("#fvdX"); if(!x) return;
    e.preventDefault(); e.stopPropagation(); if(typeof fvSelect==="function") fvSelect(null,null,null,null);
  },true);
  var drag=null;
  document.addEventListener("pointerdown",function(e){
    var hd=e.target.closest&&e.target.closest(".fvdh"); if(!hd||e.target.closest("button")) return;
    var d=hd.parentNode, r=d.getBoundingClientRect(); drag={dx:e.clientX-r.left,dy:e.clientY-r.top,d:d}; try{ hd.setPointerCapture(e.pointerId) }catch(x){}
  });
  document.addEventListener("pointermove",function(e){
    if(!drag) return; var x=Math.max(0,Math.min(window.innerWidth-120,e.clientX-drag.dx)), y=Math.max(0,Math.min(window.innerHeight-60,e.clientY-drag.dy));
    pos={x:x,y:y}; drag.d.style.left=x+"px"; drag.d.style.top=y+"px"; drag.d.style.right="auto";
  });
  document.addEventListener("pointerup",function(){ drag=null });
  try{ if(typeof fvRenderPanel==="function"&&fv&&fv.f) fvRenderPanel() }catch(e){}
})();
