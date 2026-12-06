"use strict";
/* BauLog: Speicher-Übersicht mit Balken und Ein-Tipp-Aufräumen.
   Ergänzt den Reiter „Speicher“: Belegung laut Browser, Warnung bei knappem Platz und
   „Hochgeladene Fotos vom Gerät entfernen“ (nur Fotos, die vollständig in Teams liegen). */
(function(){
  var X={est:null,sure:false,msg:""};
  function pct(){ return X.est&&X.est.quota?Math.round(100*X.est.usage/X.est.quota):null }
  function load(cb){ if(navigator.storage&&navigator.storage.estimate) navigator.storage.estimate().then(function(e){ X.est=e; if(cb) cb() }).catch(function(){}) }
  function done(){ try{ return doneList() }catch(e){ return [] } }
  function size(l){ var s=0; l.forEach(function(p){ s+=(p.blob?p.blob.size:0)+(p.annBlob?p.annBlob.size:0) }); return s }
  function head(){
    var p=pct(), d=done(), h='<div class="rmc" id="sp2"><div class="row" style="justify-content:space-between"><b>Platz auf diesem Gerät</b><span>'+(p==null?"wird ermittelt …":mb(X.est.usage)+" von "+mb(X.est.quota)+" ("+p+" %)")+'</span></div>';
    if(p!=null) h+='<div class="sp2bar" role="progressbar" aria-valuenow="'+p+'" aria-valuemin="0" aria-valuemax="100"><i style="width:'+Math.max(2,Math.min(100,p))+'%" class="'+(p>=85?"bad":p>=65?"warn":"ok")+'"></i></div>';
    if(p!=null&&p>=65) h+='<div class="help" style="margin:4px 0;color:#b3261e">Der Platz wird knapp. Entferne Fotos, die schon in Teams liegen.</div>';
    h+='<div class="help" style="margin:4px 0">'+d.length+' Foto'+(d.length===1?"":"s")+' sind vollständig in Teams ('+mb(size(d))+'). Dort bleiben sie erhalten.</div>';
    h+='<div class="acts"><button type="button" data-sp2="clean"'+(d.length?"":" disabled")+'>'+(X.sure?"Wirklich "+d.length+" Fotos vom Gerät entfernen?":"Hochgeladene Fotos vom Gerät entfernen")+'</button>'+(X.sure?'<button type="button" data-sp2="no">Abbrechen</button>':"")+'</div>';
    if(X.msg) h+='<div class="help" role="status" style="margin:4px 0">'+X.msg+'</div>';
    return h+'</div>';
  }
  var o=OV_EXT.spei;
  OV_EXT.spei=function(){ if(!X.est) load(function(){ try{ ovRender() }catch(e){} }); return head()+o.apply(this,arguments) };
  document.addEventListener("click",function(e){
    var b=e.target.closest("[data-sp2]"); if(!b) return; var a=b.getAttribute("data-sp2");
    if(a==="no"){ X.sure=false; ovRender(); return }
    if(a!=="clean") return;
    var d=done(); if(!d.length) return;
    if(!X.sure){ X.sure=true; ovRender(); return }
    X.sure=false; var ids=d.map(function(p){ return p.id });
    dbWrite(function(st){ ids.forEach(function(id){ st.delete(id) }) }).then(function(){
      S.photos=S.photos.filter(function(p){ return ids.indexOf(p.id)<0 });
      X.msg=ids.length+" Foto"+(ids.length===1?"":"s")+" vom Gerät entfernt. Sie bleiben im Teams-Ordner."; X.est=null; renderAll(); ovRender();
    }).catch(function(){ X.msg="Entfernen ist fehlgeschlagen."; ovRender() });
  });
  /* Warnung auf der Startseite, wenn der Platz knapp wird */
  window.sp2Warn=function(){ return pct()!=null&&pct()>=80 };
  setTimeout(function(){ load() },3000);
})();
