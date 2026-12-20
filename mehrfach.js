"use strict";
/* BauLog: Mehrfachauswahl in der Fotogalerie. Mehrere Fotos antippen, dann gemeinsam den Ort ändern oder löschen.
   Löschen gilt nur für dieses Gerät und ist 8 Sekunden (und danach 30 Tage im Papierkorb) rückgängig zu machen. Teams-Dateien bleiben unberührt. */
(function(){
  var M={on:false,sel:{}};
  function ids(){ return Object.keys(M.sel).filter(function(k){ return M.sel[k] }) }
  function photos(){ var s=M.sel; return S.photos.filter(function(p){ return s[p.id] }) }
  function bar(){
    var b=document.getElementById("mfBar");
    if(!b){ b=document.createElement("div"); b.id="mfBar"; b.hidden=true;
      b.innerHTML='<span id="mfN">0 ausgewählt</span><button type="button" data-mf="all">Alle</button><button type="button" data-mf="loc">Ort ändern</button><button type="button" data-mf="pj">Anderes Projekt</button><button type="button" data-mf="share">Teilen</button><button type="button" data-mf="del" class="mf-del">Löschen</button><button type="button" data-mf="end">Fertig</button>';
      document.body.appendChild(b);
      b.addEventListener("click",function(e){ var a=e.target.closest("[data-mf]"); if(!a) return; var k=a.getAttribute("data-mf");
        if(k==="all") selAll(); else if(k==="end") stop(); else if(k==="loc") pickLoc(); else if(k==="pj"){ if(window.vsPhotosMove) vsPhotosMove(photos()) } else if(k==="share"){ if(window.vsPhotosShare) vsPhotosShare(photos()) } else if(k==="del") del(); });
    }
    return b;
  }
  function paint(){
    var n=ids().length; bar().hidden=!M.on; document.getElementById("mfN").textContent=n+" ausgewählt";
    document.body.classList.toggle("mf-on",M.on);
    Array.prototype.forEach.call(document.querySelectorAll("#list .ph"),function(el){ el.classList.toggle("mf-sel",!!M.sel[el.getAttribute("data-id")]) });
    var tg=document.getElementById("mfTog"); if(tg) tg.textContent=M.on?"Auswahl beenden":"Auswählen";
    ["loc","del","pj","share"].forEach(function(k){ var x=document.querySelector('#mfBar [data-mf="'+k+'"]'); if(x){ x.disabled=!n; if(k==="pj"||k==="share") x.hidden=!(k==="pj"?window.vsPhotosMove:window.vsPhotosShare) } });
  }
  function start(){ M.on=true; M.sel={}; paint() }
  function stop(){ M.on=false; M.sel={}; paint() }
  function selAll(){ var vis=Array.prototype.map.call(document.querySelectorAll("#list .ph"),function(e){ return e.getAttribute("data-id") }); var all=vis.every(function(i){ return M.sel[i] }); vis.forEach(function(i){ M.sel[i]=!all }); paint() }
  function del(){
    var ps=photos(); if(!ps.length) return;
    var list=ps.map(function(p){ return p.id });
    ps.forEach(function(p){
      if(typeof ptSnap==="function") ptSnap("photo",p);
      p.deleted=true;
      if(p.base){ try{ var tb=store.get("bf_tpdel",{}); tb[p.project+"|"+p.loc+"|"+p.base]=Date.now(); store.set("bf_tpdel",tb) }catch(e){} }
    });
    S.photos=S.photos.filter(function(x){ return list.indexOf(x.id)<0 });
    Promise.all(list.map(removePhoto)).then(function(){ stop(); renderAll();
      if(typeof ptUndo==="function") ptUndo(list.length+" Foto"+(list.length===1?"":"s")+" gelöscht (nur auf diesem Gerät)",function(){ list.reduce(function(pr,id){ return pr.then(function(){ return ptRestore("photo:"+id) }) },Promise.resolve()) });
    });
  }
  function pickLoc(){
    var ps=photos(); if(!ps.length) return;
    var d=document.getElementById("mfLoc"); if(d) d.remove();
    d=document.createElement("div"); d.id="mfLoc"; d.className="mf-dlg";
    d.innerHTML='<div class="mf-box"><h3>'+ps.length+' Foto'+(ps.length===1?"":"s")+' verschieben nach:</h3><div class="mf-locs">'+allLocs().map(function(l){ return '<button type="button" data-l="'+String(l).replace(/"/g,"&quot;")+'">'+String(l).replace(/[&<>]/g,"")+'</button>' }).join("")+'</div><button type="button" data-l="" class="mf-x">Abbrechen</button></div>';
    document.body.appendChild(d);
    d.addEventListener("click",function(e){ var b=e.target.closest("button"); if(!b&&e.target!==d) return; var l=b?b.getAttribute("data-l"):""; d.remove(); if(l) move(ps,l) });
  }
  function move(ps,nl){
    var ch=ps.filter(function(p){ return p.loc!==nl });
    ch.forEach(function(p){ if(typeof fmMove==="function") fmMove(p,nl); p.loc=nl; p.up={jpg:false,ann:false,json:false}; p.vk={}; p.vchk=false; p.fail=null });
    Promise.all(ch.map(savePhoto)).then(function(){ stop(); renderStatus(); renderList(); pump(); toast(ch.length+" Foto"+(ch.length===1?"":"s")+" nach „"+nl+"“ verschoben.") });
  }
  /* Antippen im Auswahlmodus markiert statt zu öffnen; Ziehen ist dann aus */
  var L=document.getElementById("list");
  L.addEventListener("click",function(e){
    if(!M.on) return; var b=e.target.closest(".ph"); if(!b) return;
    e.stopPropagation(); e.preventDefault(); var id=b.getAttribute("data-id"); M.sel[id]=!M.sel[id]; paint();
  },true);
  L.addEventListener("pointerdown",function(e){ if(M.on&&e.target.closest(".ph")) e.stopImmediatePropagation() },true);
  L.addEventListener("click",function(e){ var t=e.target.closest("#mfTog"); if(t){ e.preventDefault(); if(M.on) stop(); else start() } });
  var rl=window.renderList;
  window.renderList=function(){
    var r=rl.apply(this,arguments); var l=document.getElementById("list"); if(!l) return r;
    var n=S.photos.filter(function(p){ return p.project===S.project&&!p.deleted }).length;
    if(n>=2&&!document.getElementById("mfTog")){ var b=document.createElement("button"); b.id="mfTog"; b.type="button"; b.className="small mf-tog"; l.insertBefore(b,l.firstChild) }
    if(M.on){ var live={}; S.photos.forEach(function(p){ live[p.id]=1 }); Object.keys(M.sel).forEach(function(k){ if(!live[k]) delete M.sel[k] }) }
    paint(); return r;
  };
  window.mfStop=stop; window.mfActive=function(){ return M.on };
})();
