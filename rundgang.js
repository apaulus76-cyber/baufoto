"use strict";
/* M27: Mängelrundgang als PDF. Zu jeder Mangel-Markierung in den Plänen (Kategorie „Mangel“) eine Karte: Planausschnitt mit rot markierter
   Stelle, Kommentar, Zuständig, Status und das neueste Foto dieses Pins (nur Fotos dieses Geräts). Offene Mängel zuerst.
   Das PDF wird zur Weitergabe bereitgestellt, nichts wird gesendet. Zugang: Startseite → Projektkarte → „Mängelrundgang (PDF)“
   und in der Mängelliste. Schalter: bf_rundgangoff=true. */
(function(){
  if(store.get("bf_rundgangoff",false)===true) return;
  if(typeof OdPdf!=="function"||typeof bdHead!=="function"||typeof bdJpeg!=="function") return;
  var MAXP=60;
  function pins(){ var l=(typeof ovPins==="function")?ovPins():[]; return l.slice().sort(function(a,b){ return ((a.x.st||"offen")==="erledigt")-((b.x.st||"offen")==="erledigt") }) }
  window.rgCount=function(){ try{ return pins().length }catch(e){ return 0 } };
  function crop(plan,pin,num){
    return blobToImage(plan.blob).then(function(im){
      var S0=Math.round(Math.min(im.width,im.height)*0.32), cx=pin.x*im.width, cy=pin.y*im.height, x0=Math.max(0,Math.min(im.width-S0,Math.round(cx-S0/2))), y0=Math.max(0,Math.min(im.height-S0,Math.round(cy-S0/2)));
      var c=document.createElement("canvas"); c.width=c.height=600; var x=c.getContext("2d"); x.fillStyle="#fff"; x.fillRect(0,0,600,600); x.drawImage(im,x0,y0,S0,S0,0,0,600,600);
      var px=(cx-x0)*600/S0, py=(cy-y0)*600/S0; x.lineWidth=6; x.strokeStyle="#B3261E"; x.beginPath(); x.arc(px,py,34,0,6.2832); x.stroke();
      x.fillStyle="#B3261E"; x.beginPath(); x.arc(px+34,py-34,20,0,6.2832); x.fill(); x.fillStyle="#fff"; x.font="bold 24px sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.fillText(String(num),px+34,py-34);
      return canvasBlob(c,0.8);
    }).then(function(b){ return bdJpeg(b,700,0.8) });
  }
  function photoOf(plan,pin){ var l=(S.photos||[]).filter(function(p){ return p.project===plan.project&&!p.deleted&&p.blob&&p.pin&&p.pin.plan===plan.id&&p.pin.id===pin.id }).sort(function(a,b){ return b.time-a.time }); return l[0] }
  function make(pr){
    var l=pins(); if(!l.length) return Promise.reject(new Error("Keine Mangel-Markierungen in den Plänen."));
    var d=new OdPdf(), chain=Promise.resolve(), per=2, open=l.filter(function(o){ return (o.x.st||"offen")!=="erledigt" }).length, cut=l.length>MAXP; if(cut) l=l.slice(0,MAXP);
    l.forEach(function(o,i){ chain=chain.then(function(){
      if(i%per===0){ d.page(); bdHead(d,"Mängelrundgang",pr+" · "+open+" offen von "+l.length+" · Stand "+new Date().toLocaleDateString("de-DE")) }
      var top=76+(i%per)*350; d.rect(40,top,515,340,"#FFFFFF","#D5DEE9");
      var st=(o.x.st||"offen"); d.text(50,top+16,d.fit((i+1)+".  "+o.p.name+" · "+(o.x.label||"Pin")+(o.x.loc?" · "+o.x.loc:""),495,11,true),11,true);
      d.text(50,top+31,"Zuständig: "+(o.x.wer||"niemand")+"   Status: "+st,9,false,st==="erledigt"?"#1E7B4B":"#B3261E");
      var y=top+46; if(o.x.kom) d.wrap(o.x.kom,240,9.5,false,5).forEach(function(t){ d.text(305,y,t,9.5); y+=12 });
      var ph=photoOf(o.p,o.x);
      return crop(o.p,o.x,i+1).then(function(im){ d.img(im.u,im.w,im.h,50,top+46,240,240*im.h/im.w) },function(){ d.text(50,top+120,"Planausschnitt nicht verfügbar",9,false,"#667085") }).then(function(){
        if(!ph){ d.text(305,Math.max(y+8,top+200),"kein Foto auf diesem Gerät",9,false,"#667085"); return }
        return bdJpeg(ph.annBlob||ph.blob,900,0.75).then(function(im){ var s=Math.min(240/im.w,150/im.h), w=im.w*s, h=im.h*s; var yy=top+340-h-24; d.text(305,yy-4,"Foto vom "+new Date(ph.time).toLocaleDateString("de-DE"),8.5,true); d.img(im.u,im.w,im.h,305,yy,w,h) }) });
    }) });
    return chain.then(function(){ if(cut){ d.page(); bdHead(d,"Hinweis",pr); d.text(40,96,"Es sind die ersten "+MAXP+" Mängel enthalten.",11,false,"#B3261E") }
      return {n:(typeof safeName==="function"?safeName(pr):pr)+"_Maengelrundgang.pdf",b:d.build("BauLog · Mängelrundgang · "+pr),count:l.length} });
  }
  window.rgMake=make;
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("[data-rg]"); if(!b) return; e.preventDefault(); if(b.disabled) return; b.disabled=true; var t=b.textContent; b.textContent="Wird erstellt …";
    make(S.project).then(function(f){ return deliver(f.b,f.n,"application/pdf").then(function(){ toast("Mängelrundgang: "+f.count+" Markierung(en).") }) },function(er){ toast(er.message||"Nicht möglich") }).then(function(){ b.disabled=false; b.textContent=t });
  });
  var om=window.ovMg; if(typeof om==="function") window.ovMg=ovMg=function(){ var h=om.apply(this,arguments); try{ if(rgCount()) h='<div style="margin:0 0 8px"><button type="button" class="small primary" data-rg="1">Mängelrundgang (PDF mit Planausschnitt)</button></div>'+h }catch(e){} return h };
})();
