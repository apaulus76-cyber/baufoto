"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 7.4: Fotomappe je Raum. Die Fotos dieses Geräts werden anhand der Raum-Verortung (Feld vo am Raum) nach Räumen geordnet
   und als ein PDF ausgegeben (zwei Fotos je Seite, Raumname in der Kopfzeile). Fotos ohne Raum-Zuordnung stehen am Ende unter „Nicht zugeordnet“.
   Ein Foto, dessen Verortung zu mehreren Räumen gehört, erscheint in jedem dieser Räume. Es werden höchstens 150 Fotos aufgenommen.
   Zugang: Knopf „Fotomappe je Raum (PDF)“ unter Projekt → Räume, und in der Sammelmappe (zusammen mit Einsatzbrief) für den Versand.
   Arbeitszeiten kommen nie hinein. Abschalten: localStorage bf_rfoff = true. */
(function(){
  if(typeof rmRooms!=="function"||typeof OdPdf!=="function"||typeof bdHead!=="function"||typeof bdJpeg!=="function") return;
  var MAXP=150;
  function off(){ return store.get("bf_rfoff",false)===true }
  function vos(r){ return (Array.isArray(r.vo)?r.vo:[]).filter(function(x){ return typeof x==="string"&&x }) }
  function groups(pr){
    var ph=(S.photos||[]).filter(function(p){ return p&&p.project===pr&&!p.fail&&p.blob }).sort(function(a,b){ return (a.time||0)-(b.time||0) }), used={}, g=[];
    /* Fotos gehören zum Raum über die angehakte Verortung oder schlicht über den gleichen Namen */
    rmRooms(pr).forEach(function(r){ var v=vos(r); if(r.n&&v.indexOf(r.n)<0) v=v.concat(r.n); if(!v.length) return; var l=ph.filter(function(p){ return v.indexOf(p.loc)>=0 }); l.forEach(function(p){ used[p.id]=1 }); if(l.length) g.push({n:r.n||"Raum",sub:v.length===1&&v[0]===r.n?"Fotos am Ort "+r.n:"Verortung: "+v.join(", "),l:l}) });
    var rest=ph.filter(function(p){ return !used[p.id] }); if(rest.length) g.push({n:"Nicht zugeordnet",sub:"Fotos ohne Raum-Zuordnung",l:rest});
    return g;
  }
  function make(pr){
    var g=groups(pr), total=g.reduce(function(s,x){ return s+x.l.length },0); if(!total) return Promise.reject(new Error("Keine Fotos auf diesem Gerät. Verortungen den Räumen zuordnen und Fotos aufnehmen oder laden."));
    var d=new OdPdf(), n=0, chain=Promise.resolve(), cut=false;
    g.forEach(function(gr){
      for(var i=0;i<gr.l.length;i+=2){ (function(gr,i){ chain=chain.then(function(){
        if(n>=MAXP){ cut=true; return }
        var grp=gr.l.slice(i,i+2); d.page(); bdHead(d,"Raum: "+gr.n,pr+" · "+gr.sub);
        return grp.reduce(function(ch,p,gi){ return ch.then(function(){ if(n>=MAXP){ cut=true; return null } return bdJpeg(p.annBlob||p.blob,1400,0.8) }).then(function(im){
          if(!im) return; var top=76+gi*352, s=Math.min(515/im.w,250/im.h), w=im.w*s, h=im.h*s; d.rect(40,top,515,h+8,"#FFFFFF","#D5DEE9"); d.img(im.u,im.w,im.h,40+(515-w)/2,top+4,w,h);
          var y=top+h+22; d.text(40,y,d.fit((p.loc||"")+"  ·  "+new Date(p.time).toLocaleString("de-DE",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"}),515,9.5,true),9.5,true); y+=14;
          if(p.note) d.wrap("Kommentar: "+p.note,515,9,false,3).forEach(function(l){ d.text(40,y,l,9); y+=12 }); n++ }) },Promise.resolve());
      }) })(gr,i) }
    });
    return chain.then(function(){ if(cut){ d.page(); bdHead(d,"Hinweis",pr); d.text(40,96,"Es sind die ersten "+MAXP+" Fotos enthalten. Für den Rest bitte die Fotodokumentation je Ort nutzen.",11,false,"#B3261E") }
      return {n:(typeof safeName==="function"?safeName(pr):pr)+"_Fotomappe_je_Raum.pdf",b:d.build("BauLog · Fotomappe je Raum · "+pr),count:n,rooms:g.length} });
  }
  window.rfMake=make; window.rfGroups=groups;
  /* Knopf im Räume-Reiter */
  var oP=window.pjRender; window.pjRender=function(){ var r=oP.apply(this,arguments);
    try{ if(!off()&&typeof pj!=="undefined"&&pj.tab==="rm"&&!document.getElementById("rfBtn")){ var a=document.querySelector('#pjBody [data-r="briefAll"]'), row=a&&a.parentNode;
      if(row){ var b=document.createElement("button"); b.type="button"; b.id="rfBtn"; b.setAttribute("data-rf","go"); b.textContent="Fotomappe je Raum (PDF)"; row.parentNode.insertBefore(b,row.nextSibling); b.style.marginBottom="8px" } } }catch(e){}
    return r };
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest('[data-rf="go"]'); if(!b) return; e.stopImmediatePropagation(); e.preventDefault();
    if(b.disabled) return; b.disabled=true; var t=b.textContent; b.textContent="Fotomappe wird erstellt …"; var pr=S.project;
    make(pr).then(function(f){ return deliver(f.b,f.n,"application/pdf").then(function(){ toast("Fotomappe fertig: "+f.count+" Fotos in "+f.rooms+" Gruppe(n).") }) },function(er){ toast(er.message||"Nicht möglich") }).then(function(){ b.disabled=false; b.textContent=t });
  },true);
  /* Sammelmappe: neue Arten „Fotomappe je Raum“ und „Einsatzbrief“ */
  if(typeof MP_KIND!=="undefined"){ MP_KIND.rfoto="Fotomappe je Raum (PDF)"; MP_KIND.brief="Einsatzbrief Montage (PDF)" }
  if(typeof mpMake==="function"){ var oM=mpMake; window.mpMake=mpMake=function(it){
    if(it&&it.k==="rfoto") return make(S.project).then(function(f){ return {n:f.n,b:f.b} });
    if(it&&it.k==="brief"){ var keep=window.deliver, got=null; window.deliver=function(bl,nm){ got={n:nm,b:bl}; return Promise.resolve() };
      return Promise.resolve().then(function(){ return rmBrief(S.project,null,"mon") }).then(function(){ window.deliver=keep; if(!got) throw new Error("Kein Einsatzbrief (es gibt noch keinen Raum)"); return got },function(e){ window.deliver=keep; throw e }) }
    return oM.apply(this,arguments);
  } }
})();
