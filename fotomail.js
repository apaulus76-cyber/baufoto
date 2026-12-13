"use strict";
/* M20: "Fotos für E-Mail" - verkleinerte JPG (mit Markierungen, max. 1600 px, ca. 300-500 KB) des gewählten Umfangs.
   iPad/Handy: Teilen-Blatt (Mail, Outlook, Teams) in Paketen zu je 8 Fotos; sonst ein ZIP. Es wird nichts automatisch gesendet.
   Schalter: bf_fotomailoff=true blendet den Knopf aus. */
(function(){
  if(store.get("bf_fotomailoff",false)===true) return;
  var pdf=document.getElementById("pdfBtn"); if(!pdf||!window.exportList) return;
  var b=document.createElement("button"); b.type="button"; b.id="fotoMailBtn"; b.textContent="Fotos für E-Mail"; pdf.parentNode.insertBefore(b,pdf.nextSibling);
  var PER=8, MAXPX=1600;
  function mk(p){ return blobToImage(p.annBlob||p.blob).then(function(img){ var c=scaledCanvas(img,MAXPX); return canvasBlob(c,0.8) }).then(function(bl){ return {name:(typeof jname==="function"?jname(p):(p.base||"foto")+".jpg"),blob:bl} }) }
  window.fotoMailBuild=function(list){ var out=[]; return list.reduce(function(ch,p,i){ return ch.then(function(){ expMsg("warn","Verkleinere Fotos ("+(i+1)+" von "+list.length+") …"); return mk(p).then(function(f){ out.push(f) }) }) },Promise.resolve()).then(function(){ return out }) };
  b.addEventListener("click",function(){
    var list=exportList(); if(!list.length){ expMsg("warn","Keine Fotos im gewählten Umfang."); return }
    b.disabled=true;
    fotoMailBuild(list).then(function(fs){
      var files=[]; try{ files=fs.map(function(f){ return new File([f.blob],f.name,{type:"image/jpeg"}) }) }catch(e){}
      var canShare=files.length&&navigator.canShare&&navigator.share&&navigator.canShare({files:files.slice(0,PER)})&&/iPad|iPhone|iPod|Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1;
      if(canShare){
        var parts=[]; for(var i=0;i<files.length;i+=PER) parts.push(files.slice(i,i+PER));
        var n=0; return parts.reduce(function(ch,pt,k){ return ch.then(function(){ if(n<0) return; return navigator.share({files:pt,title:S.project+" – Fotos"+(parts.length>1?" ("+(k+1)+"/"+parts.length+")":"")}).then(function(){ n+=pt.length },function(e){ if(e&&e.name==="AbortError"){ n=-1; return } throw e }) }) },Promise.resolve()).then(function(){ expMsg(n<0?"warn":"ok",n<0?"Abgebrochen.":files.length+" Fotos bereitgestellt. Es wurde nichts gesendet.") });
      }
      return Promise.all(fs.map(function(f){ return f.blob.arrayBuffer().then(function(a){ return {name:f.name,data:new Uint8Array(a)} }) })).then(function(zf){
        var name=safeName(S.project)+(($("expLoc").value)?"_"+safeName($("expLoc").value):"")+"_Fotos_fuer_Mail.zip";
        return deliver(makeZip(zf),name,"application/zip").then(function(){ expMsg("ok","ZIP mit "+zf.length+" verkleinerten Fotos erstellt: "+name) }) });
    }).catch(function(){ expMsg("bad","Die Fotos konnten nicht vorbereitet werden (zu wenig Speicher?). Wähle einen einzelnen Ort.") }).then(function(){ b.disabled=false });
  });
})();
