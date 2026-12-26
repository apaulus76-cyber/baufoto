"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 10.4: Fotobuch als PDF. Titel, Überblick, Pläne, je Raum Vorher/Nachher und Zwischenstände, behobene Mängel.
   Auswahl (Titelbild, Vorher, Nachher) und Raumtexte merkt sich das Gerät je Projekt. Es wird nichts hochgeladen. */
(function(){
  if(typeof OdPdf!=="function"||typeof bdJpeg!=="function"||typeof bdHead!=="function") return;
  var $=function(i){ return document.getElementById(i) };
  function key(pr){ return "bf_buch|"+pr }
  function cfg(pr){ var c=store.get(key(pr),null)||{}; c.r=c.r||{}; return c }
  function clean(s){ return String(s||"").replace(/^\[(Mangel|Fortschritt|Lieferung)\]\s*/,"").replace(/^Nachfoto:\s*/,"") }
  function day(t){ return new Date(t).toLocaleDateString("de-DE",{day:"2-digit",month:"2-digit",year:"numeric"}) }
  function rooms(pr){
    var g={}; S.photos.filter(function(p){ return p.project===pr&&!p.deleted&&!p.fail&&p.blob }).forEach(function(p){ var l=p.loc||"Ohne Ort"; (g[l]=g[l]||[]).push(p) });
    return Object.keys(g).sort(function(a,b){ return a.localeCompare(b,"de",{numeric:true}) }).map(function(l){ return {name:l,list:g[l].sort(function(a,b){ return a.time-b.time })} });
  }
  /* Vorschlag: erstes und letztes Foto, ohne Mangel- und Lieferfotos, wenn es andere gibt */
  function pick(room,c){
    var good=room.list.filter(function(p){ return !/^(\[(Mangel|Lieferung)\]|Nachfoto:|\[Fortschritt\] Nachfoto)/.test(p.note||"") }); if(!good.length) good=room.list;
    var by=function(id){ return room.list.filter(function(p){ return p.id===id })[0] };
    var v=by(c.v)||good[0], n=by(c.n)||good[good.length-1];
    return {v:v,n:n===v?null:n,text:c.t||""};
  }
  function label(p){ var t=clean(p.note); return day(p.time)+" "+new Date(p.time).toLocaleTimeString("de-DE",{hour:"2-digit",minute:"2-digit"})+(t?" · "+t.slice(0,40):"") }

  function open(){
    var pr=S.project; if(!pr) return toast("Bitte zuerst ein Projekt wählen.");
    var rs=rooms(pr); if(!rs.length) return toast("Noch keine Fotos in diesem Projekt.");
    var c=cfg(pr), m=$("fbModal");
    if(!m){ m=document.createElement("div"); m.className="modal"; m.id="fbModal"; m.style.zIndex="60"; document.body.appendChild(m) }
    var opt=function(list,sel){ return list.map(function(p){ return '<option value="'+p.id+'"'+(sel&&p.id===sel.id?' selected':'')+'>'+esc(label(p))+'</option>' }).join("") };
    var all=[]; rs.forEach(function(r){ all=all.concat(r.list) }); var newest=all.slice().sort(function(a,b){ return b.time-a.time });
    var cover=all.filter(function(p){ return p.id===c.cover })[0]||pick(rs[0],c.r[rs[0].name]||{}).n||newest[0];
    m.innerHTML='<div class="sheet" role="dialog" aria-modal="true" aria-label="Fotobuch"><h3 style="margin:0 0 8px">Fotobuch · '+esc(pr)+'</h3>'
      +'<div class="field"><label for="fbTitle">Titel</label><input type="text" id="fbTitle" maxlength="70" style="width:100%" value="'+esc(c.title||pr.split("/Projekt ")[0])+'"></div>'
      +'<div class="field"><label for="fbSub">Untertitel (Praxis, Ort)</label><input type="text" id="fbSub" maxlength="90" style="width:100%" value="'+esc(c.sub!=null?c.sub:[pr.split("/Projekt ")[1]||"",(pjGet(pr).kd||{}).o||""].filter(Boolean).join(" · "))+'"></div>'
      +'<div class="field"><label for="fbCover">Titelbild</label><select id="fbCover" style="width:100%">'+opt(newest,cover)+'</select></div>'
      +rs.map(function(r){ var k=pick(r,c.r[r.name]||{}); return '<details class="fbR" data-r="'+esc(r.name)+'" style="border:1px solid var(--line);border-radius:10px;padding:8px;margin-bottom:6px"><summary style="min-height:32px;cursor:pointer"><b>'+esc(r.name)+'</b> · '+r.list.length+' Foto'+(r.list.length===1?"":"s")+'</summary>'
        +'<div class="field"><label>Vorher<select class="fbV" style="width:100%">'+opt(r.list,k.v)+'</select></label></div><div class="field"><label>Nachher<select class="fbN" style="width:100%">'+opt(r.list,k.n||k.v)+'</select></label></div>'
        +'<div class="field"><label>Text zum Raum<textarea class="fbT" rows="3" maxlength="600" style="width:100%" placeholder="z. B. Druckluft und Absaugung verlegt, Einheit am 28.05. in Betrieb.">'+esc(k.text)+'</textarea></label></div></details>' }).join("")
      +'<label class="chk"><input type="checkbox" id="fbPl"'+(c.noPlans?"":" checked")+'><span>Pläne mit Pins</span></label><label class="chk"><input type="checkbox" id="fbMg"'+(c.noMg?"":" checked")+'><span>Behobene Mängel (vorher/nachher)</span></label>'
      +'<div class="help" id="fbMsg"></div><div class="acts"><button type="button" id="fbClose">Schließen</button><button type="button" class="primary" id="fbGo">Fotobuch erstellen</button></div></div>';
    m.hidden=false;
    var save=function(){
      var o=cfg(pr); o.title=$("fbTitle").value.trim(); o.sub=$("fbSub").value.trim(); o.cover=$("fbCover").value; o.noPlans=!$("fbPl").checked; o.noMg=!$("fbMg").checked;
      [].forEach.call(m.querySelectorAll(".fbR"),function(d){ var n=d.getAttribute("data-r"); o.r[n]=o.r[n]||{}; var q=function(s){ return d.querySelector(s) };
        q(".fbT").value.trim()?o.r[n].t=q(".fbT").value.trim():delete o.r[n].t; if(q(".fbV").dataset.set) o.r[n].v=q(".fbV").value; if(q(".fbN").dataset.set) o.r[n].n=q(".fbN").value });
      store.set(key(pr),o); return o };
    m.onchange=function(e){ if(e.target.matches(".fbV,.fbN")) e.target.dataset.set="1"; save() };
    $("fbClose").onclick=function(){ save(); m.hidden=true };
    $("fbGo").onclick=function(){ var b=this; b.disabled=true; var o=save(); $("fbMsg").textContent="Wird erstellt …";
      build(pr,o).then(function(f){ return deliver(f.b,f.n,"application/pdf").then(function(){ $("fbMsg").textContent="Fotobuch erstellt: "+f.pages+" Seiten." }) })
        .catch(function(e){ $("fbMsg").textContent="Nicht möglich: "+((e&&e.message)||e) }).then(function(){ b.disabled=false }) };
  }

  /* Bild mittig in ein Feld setzen, nichts abschneiden */
  function put(d,p,x,y,w,h,max){ return bdJpeg(p.annBlob||p.blob,max||1600,0.84).then(function(im){ var s=Math.min(w/im.w,h/im.h), iw=im.w*s, ih=im.h*s; d.img(im.u,im.w,im.h,x+(w-iw)/2,y+(h-ih)/2,iw,ih) }) }
  function build(pr,c){
    var rs=rooms(pr), all=[]; rs.forEach(function(r){ all=all.concat(r.list) });
    if(!all.length) return Promise.reject(new Error("Keine Fotos."));
    var d=new OdPdf(), pages=0, page=function(){ d.page(); pages++ }, chain=Promise.resolve(), then=function(f){ chain=chain.then(f) };
    var from=Math.min.apply(null,all.map(function(p){ return p.time })), to=Math.max.apply(null,all.map(function(p){ return p.time }));
    var period=day(from)===day(to)?day(from):day(from)+" bis "+day(to);
    var mg=(window.mgAll?mgAll(pr):[]).filter(function(m){ return m.st==="erledigt"&&m.before&&m.before.blob&&m.after&&m.after.blob });
    then(function(){ page(); var cv=all.filter(function(p){ return p.id===c.cover })[0]||all[all.length-1];
      d.rect(0,600,595,242,BD_H); d.rect(0,596,595,4,"#2B7BF0");
      d.wrap(c.title||pr,515,28,true,2).forEach(function(l,i){ d.text(40,656+i*34,l,28,true,"#FFFFFF") });
      if(c.sub) d.text(40,732,d.fit(c.sub,515,14),14,false,"#FFFFFF"); d.text(40,760,"Baudokumentation · "+period,11,false,"#C9D6E6");
      return put(d,cv,24,24,547,550,2400) });
    then(function(){ page(); bdHead(d,"Das Projekt",pr); var y=100;
      [["Zeitraum",period],["Räume",String(rs.length)],["Fotos",String(all.length)],["Behobene Mängel",String(mg.length)]].forEach(function(k){ d.text(40,y,k[0],11,false,"#667085"); d.text(200,y,k[1],12,true); y+=24 });
      y+=20; d.text(40,y,"Räume",13,true,BD_H); y+=22;
      rs.forEach(function(r){ if(y>780) return; d.text(40,y,d.fit(r.name,200,10,true),10,true); d.text(260,y,r.list.length+" Foto"+(r.list.length===1?"":"s"),10); d.text(360,y,day(r.list[0].time)+" bis "+day(r.list[r.list.length-1].time),10,false,"#667085"); y+=18 }) });
    if(!c.noPlans) plansOf().forEach(function(pl){ then(function(){ pages++; return bdPlanPage(d,pl,0,pinsOf(pl)) }) });
    rs.forEach(function(r){
      var k=pick(r,(c.r||{})[r.name]||{});
      then(function(){ page(); bdHead(d,r.name,pr); var y=84;
        if(k.text){ d.wrap(k.text,515,11,false,6).forEach(function(l){ d.text(40,y,l,11); y+=15 }); y+=4 }
        var shots=k.n?[["Vorher",k.v],["Nachher",k.n]]:[["Stand",k.v]], h=Math.min(330,(800-y)/shots.length-40);
        return shots.reduce(function(ch,s){ return ch.then(function(){ var top=y; y+=h+40; d.text(40,top+10,s[0]+" · "+day(s[1].time),11,true,BD_H);
          var t=clean(s[1].note); if(t) d.text(40,top+h+30,d.fit(t,515,9),9,false,"#667085"); return put(d,s[1],40,top+16,515,h) }) },Promise.resolve()) });
      var mid=r.list.filter(function(p){ return p!==k.v&&p!==k.n });
      if(mid.length>12){ var step=mid.length/12, few=[]; for(var j=0;j<12;j++) few.push(mid[Math.floor(j*step)]); mid=few }
      for(var i=0;i<mid.length;i+=6) (function(g){ then(function(){ page(); bdHead(d,r.name+" · Der Weg dahin",pr);
        return g.reduce(function(ch,p,n){ return ch.then(function(){ var x=40+(n%2)*263, y=80+Math.floor(n/2)*244;
          d.text(x,y+212,day(p.time),9,true); var t=clean(p.note); if(t) d.text(x,y+225,d.fit(t,250,8.5),8.5,false,"#667085"); return put(d,p,x,y,252,198,1000) }) },Promise.resolve()) }) })(mid.slice(i,i+6));
    });
    if(!c.noMg) mg.forEach(function(m,i){ then(function(){
      if(i%3===0){ page(); bdHead(d,"Behobene Mängel",pr) }
      var top=80+(i%3)*240; d.text(40,top+10,d.fit((m.ort?m.ort+" · ":"")+m.text,515,11,true),11,true);
      d.text(40,top+26,"Vorher · "+day(m.before.time),8.5,false,"#667085"); d.text(303,top+26,"Nachher · "+day(m.after.time),8.5,false,"#667085");
      return put(d,m.before,40,top+32,252,190,1000).then(function(){ return put(d,m.after,303,top+32,252,190,1000) }) }) });
    return chain.then(function(){ return {pages:pages,n:(typeof safeName==="function"?safeName(pr):pr)+"_Fotobuch.pdf",b:d.build("BauLog · Fotobuch · "+pr)} });
  }
  window.fbOpen=open; window.fbBuild=build;

  /* Einstieg: in den Fotos neben „Auswählen“ und in den Berichten */
  function place(){
    var t=$("mfTog"); if(t&&!$("fbBtn")){ var b=document.createElement("button"); b.type="button"; b.id="fbBtn"; b.className=t.className; b.textContent="Fotobuch"; b.style.marginLeft="8px"; b.addEventListener("click",open); t.parentNode.insertBefore(b,t.nextSibling) }
  }
  new MutationObserver(place).observe(document.body,{subtree:true,childList:true}); place();
  if(typeof OV_EXT!=="undefined"&&OV_EXT.bd){ var o=OV_EXT.bd; OV_EXT.bd=function(){ return o.apply(this,arguments)+'<div class="rmc"><b>Fotobuch (PDF)</b><div class="help" style="margin:4px 0 8px">Titelbild, je Raum Vorher/Nachher mit Text, Zwischenstände, Pläne und behobene Mängel.</div><div class="acts"><button type="button" class="primary" data-fb="1">Fotobuch gestalten</button></div></div>' };
    var bd=$("ovBody"); if(bd) bd.addEventListener("click",function(e){ if(e.target.closest("[data-fb]")) open() }) }
})();
