"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 7.5: Foto-Schnellmodus, Mängel mit Vorher/Nachher und Mängelliste.
   (1) Nach jedem neuen Foto erscheint unten ein kleines Blatt: Mangel / Fortschritt / Lieferung, optional Kurztext, Zuständiger und Frist.
       „Mangel“ legt eine Aufgabe an (Felder mg=1, fv=Vorher-Foto, lc=Raum/Ort), „Fortschritt“ und „Lieferung“ markieren nur die Fotonotiz.
   (2) Bei Mängeln gibt es „Nachfoto“: das nächste Foto wird nach Rückfrage als Nachher-Foto verknüpft und der Mangel erledigt.
   (3) „Mängelliste (PDF)“: je Mangel Ort, Text, Zuständiger, Frist, Status, Vorher- und Nachher-Foto (nur Fotos dieses Geräts).
   Es wird nichts hochgeladen oder gesendet; Aufgaben laufen über den normalen Abgleich. Arbeitszeiten sind nicht beteiligt.
   Schalter: bf_sqoff (Schnellmodus), bf_mgoff (Mängelfunktionen). */
(function(){
  if(typeof addFiles!=="function"||typeof tkAdd!=="function"||typeof OdPdf!=="function") return;
  function sqOff(){ return store.get("bf_sqoff",false)===true }
  function mgOff(){ return store.get("bf_mgoff",false)===true }
  function iso(d){ return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate()) }
  function plus(n){ var d=new Date(); d.setDate(d.getDate()+n); return iso(d) }
  var vnWait=null, sheetT=0;
  document.addEventListener("pointerdown",function(e){ var s=document.getElementById("sqSheet"); if(s&&!e.target.closest("#sqSheet")&&!e.target.closest("label.shoot,#cam")) closeSheet() },true);
  function closeSheet(){ var s=document.getElementById("sqSheet"); if(s) s.remove(); clearTimeout(sheetT) }
  function openSheet(html,onClick){
    closeSheet(); var s=document.createElement("div"); s.id="sqSheet"; s.setAttribute("role","dialog");
    s.style.cssText="position:fixed;left:8px;right:8px;bottom:8px;z-index:9000;background:var(--surface,#fff);border:1px solid var(--line,#d5dee9);border-radius:16px;box-shadow:0 8px 30px rgba(0,0,0,.25);padding:12px;max-width:560px;margin:0 auto;font:inherit;pointer-events:none";
    s.innerHTML=html; [].forEach.call(s.querySelectorAll("button,input,select"),function(x){ x.style.pointerEvents="auto" }); document.body.appendChild(s); s.addEventListener("focusin",function(){ clearTimeout(sheetT) }); s.addEventListener("click",function(e){ var b=e.target.closest("[data-sq]"); if(b) onClick(b.getAttribute("data-sq"),s) }); return s;
  }
  var BTN='border:1px solid var(--line,#d5dee9);border-radius:12px;padding:10px 12px;min-height:46px;font:inherit;font-weight:600;background:var(--surface,#fff);color:inherit;flex:1;';
  function tag(p,label,text){
    var n=(p.note||"").replace(/^\[(Mangel|Fortschritt|Lieferung)\]\s*/,""); p.note=("["+label+"] "+(text||n)).trim().slice(0,500);
    try{ bumpRev(p) }catch(e){ p.rev=(p.rev||1)+1 } p.up.json=false; return savePhoto(p).then(function(){ try{ pump() }catch(e){} try{ renderList() }catch(e){} });
  }
  function shortSheet(ps){
    var p=ps[0], pr=S.project, loc=p.loc||"Ort";
    var s=openSheet('<div style="font-weight:700;margin-bottom:6px">Foto gespeichert · '+esc(loc)+(ps.length>1?" · "+ps.length+" Fotos":"")+'</div>'
      +'<input id="sqTxt" type="text" maxlength="200" placeholder="Kurztext (optional), z. B. Silikonfuge fehlt" style="width:100%;min-height:44px;margin-bottom:6px;font:inherit">'
      +'<div style="display:flex;gap:6px;margin-bottom:6px"><input id="sqWer" type="text" maxlength="60" placeholder="Zuständig (optional)" style="flex:1;min-height:44px;font:inherit"><select id="sqBis" style="min-height:44px;font:inherit"><option value="">ohne Frist</option><option value="1">morgen</option><option value="3">in 3 Tagen</option><option value="7">in 1 Woche</option></select></div>'
      +'<div style="display:flex;gap:6px"><button type="button" data-sq="mg" style="'+BTN+'background:#B3261E;color:#fff;border-color:#B3261E">Mangel</button><button type="button" data-sq="fo" style="'+BTN+'">Fortschritt</button><button type="button" data-sq="li" style="'+BTN+'">Lieferung</button></div>'
      +'<div style="display:flex;justify-content:space-between;margin-top:8px"><button type="button" data-sq="x" style="border:0;background:none;color:var(--muted,#667085);font:inherit;padding:8px">Schließen</button><button type="button" data-sq="off" style="border:0;background:none;color:var(--muted,#667085);font:inherit;padding:8px">Nicht mehr zeigen</button></div>',
      function(a){
        var txt=(document.getElementById("sqTxt").value||"").trim(), wer=(document.getElementById("sqWer").value||"").trim(), bis=document.getElementById("sqBis").value;
        if(a==="x") return closeSheet(); if(a==="off"){ store.set("bf_sqoff",true); closeSheet(); return toast("Schnellmodus aus. Wieder einschalten im Cockpit unter „Befehl“.") }
        if(a==="mg"){ if(mgOff()) return;
          var was="Mangel "+(loc?loc+": ":"")+(txt||"siehe Foto"), t=tkAdd(pr,{was:was,wer:wer,bis:bis?plus(+bis):"",src:"app"});
          if(t){ tkUpdate(pr,t.id,{mg:1,fv:p.id,lc:loc}); var alt=p.note||""; return tag(p,"Mangel",txt).then(function(){ closeSheet(); toast("Mangel angelegt."); if(window.jtUndo) jtUndo("Mangel angelegt",function(){ tkUpdate(pr,t.id,{del:true}); p.note=alt; try{ bumpRev(p) }catch(e){} p.up.json=false; savePhoto(p).then(function(){ try{ renderList() }catch(e){} }) }); try{ if(!document.getElementById("tasks").hidden) tkRender() }catch(e){} }) }
          return toast("Mangel gibt es schon (gleicher Text und Zuständiger).") }
        var l=a==="fo"?"Fortschritt":"Lieferung"; Promise.all(ps.map(function(q){ return tag(q,l,txt) })).then(function(){ closeSheet(); toast(l+" vermerkt.") });
      });
    sheetT=setTimeout(closeSheet,25000); return s;
  }
  function nachSheet(ps,w){
    var d=tkData(w.pr).list.filter(function(x){ return x.id===w.id })[0]; if(!d) return;
    openSheet('<div style="font-weight:700;margin-bottom:6px">Nachfoto zu „'+esc(d.was)+'“?</div><div style="display:flex;gap:6px"><button type="button" data-sq="ja" style="'+BTN+'background:#1E7B4B;color:#fff;border-color:#1E7B4B">Ja, Mangel erledigt</button><button type="button" data-sq="nein" style="'+BTN+'">Nein, normales Foto</button></div>',function(a){
      if(a==="ja"){ tkUpdate(w.pr,w.id,{fn:ps[0].id,status:"erledigt"}); tag(ps[0],"Fortschritt","Nachfoto: "+d.was.slice(0,80)).then(function(){ closeSheet(); toast("Nachfoto verknüpft, Mangel erledigt."); try{ if(!document.getElementById("tasks").hidden) tkRender() }catch(e){} }) }
      else { closeSheet(); if(!sqOff()) shortSheet(ps) } });
    sheetT=setTimeout(closeSheet,25000);
  }
  var o=window.addFiles; window.addFiles=addFiles=function(){
    var before={}; S.photos.forEach(function(p){ before[p.id]=1 }); var pr=S.project, r=o.apply(this,arguments);
    return Promise.resolve(r).then(function(x){ try{
      var ps=S.photos.filter(function(p){ return !before[p.id]&&p.project===pr&&!p.deleted }); if(!ps.length) return x;
      if(vnWait&&Date.now()-vnWait.t<180000&&vnWait.pr===pr){ var w=vnWait; vnWait=null; nachSheet(ps,w) } else if((!sqOff()||Date.now()-(window.bfFotoBlatt||0)<180000)&&ps.length<=4&&!ps[0].pin){ window.bfFotoBlatt=0; shortSheet(ps) }   /* Foto an einem Plan-Pin ist schon zugeordnet */
    }catch(e){} return x });
  };
  /* Aufgabenliste: Nachfoto-Knopf, Kennzeichnung, PDF-Knopf */
  var oR=window.tkRender; window.tkRender=tkRender=function(){
    var r=oR.apply(this,arguments);
    try{ if(mgOff()) return r; var pr=S.project, l=tkList(pr), any=false;
      [].forEach.call(document.querySelectorAll("#tkList .trow[data-id]"),function(row){ var t=l.filter(function(x){ return x.id===row.getAttribute("data-id") })[0]; if(!t||!t.mg) return; any=true;
        var b=row.querySelector(".ttxt b"); if(b&&!row.querySelector(".mgtag")){ var sp=document.createElement("span"); sp.className="mgtag"; sp.textContent=t.fn?" · Vorher/Nachher":" · Mangel"; sp.style.cssText="font-size:14px;font-weight:700;color:#B3261E;margin-left:6px"; b.appendChild(sp) }
        if(t.status!=="erledigt"&&!t.fn&&!row.querySelector("[data-mgn]")){ var nb=document.createElement("button"); nb.type="button"; nb.className="small"; nb.setAttribute("data-mgn",t.id); nb.textContent="Nachfoto"; nb.style.marginLeft="6px"; row.appendChild(nb) } });
      var lst=document.getElementById("tkList"), bar=document.getElementById("mgBar"), all=window.mgAll?mgAll(pr):[], open=all.filter(function(m){ return m.st!=="erledigt" }).length; if(all.length) any=true;
      if(bar) { bar.remove(); bar=null }
      if(lst&&any&&!bar){ bar=document.createElement("div"); bar.id="mgBar"; bar.style.margin="0 0 8px"; bar.innerHTML='<div class="row" style="gap:6px;flex-wrap:wrap"><button type="button" class="small" data-mgall="1">Alle Mängel ('+open+' offen)</button><button type="button" class="small" data-mgpdf="1">Mängelliste (PDF)</button></div>'; lst.parentNode.insertBefore(bar,lst) }
    }catch(e){}
    return r;
  };
  document.addEventListener("click",function(e){
    var n=e.target.closest&&e.target.closest("[data-mgn]"); if(n){ e.preventDefault(); e.stopPropagation(); vnWait={pr:S.project,id:n.getAttribute("data-mgn"),t:Date.now()}; toast("Jetzt das Nachfoto aufnehmen."); var c=document.getElementById("cam"); if(c) c.click(); return }
    var al=e.target.closest&&e.target.closest("[data-mgall]"); if(al){ e.preventDefault(); e.stopPropagation(); var op=function(){ ovOpen("mg") }; if(typeof navCloseAll==="function") navCloseAll(op); else op(); return }
    var p=e.target.closest&&e.target.closest("[data-mgpdf]"); if(p){ e.preventDefault(); e.stopPropagation(); if(p.disabled) return; p.disabled=true; var t=p.textContent; p.textContent="Wird erstellt …";
      mgPdf(S.project).then(function(f){ return deliver(f.b,f.n,"application/pdf").then(function(){ toast("Mängelliste: "+f.count+" Mangel/Mängel.") }) },function(er){ toast(er.message||"Nicht möglich") }).then(function(){ p.disabled=false; p.textContent=t }) }
  },true);
  /* PDF */
  function mgPdf(pr){
    var l=mgAll(pr);
    if(!l.length) return Promise.reject(new Error("Keine Mängel im Projekt."));
    var d=new OdPdf(), chain=Promise.resolve(), per=3, open=l.filter(function(t){ return t.st!=="erledigt" }).length;
    l.forEach(function(t,i){ chain=chain.then(function(){
      if(i%per===0){ d.page(); bdHead(d,"Mängelliste",pr+" · "+open+" offen von "+l.length+" · Stand "+new Date().toLocaleDateString("de-DE")) }
      var top=76+(i%per)*236; d.rect(40,top,515,226,"#FFFFFF","#D5DEE9");
      d.text(50,top+16,d.fit((i+1)+".  "+(t.ort?t.ort+" · ":"")+t.text,495,11,true),11,true);
      d.text(50,top+31,d.fit("Zuständig: "+(t.wer||"niemand")+"   Frist: "+(t.bis?tkDate(t.bis):"–")+"   Status: "+t.st+(t.src==="pin"?"   Plan: "+t.plan+" ("+t.label+")":""),495,9),9,false,t.st==="erledigt"?"#1E7B4B":"#B3261E");
      var v=t.before&&t.before.blob?t.before:null, n=t.after&&t.after.blob?t.after:null;
      function put(p,x,lab){ d.text(x,top+47,lab+(p?" · "+new Date(p.time).toLocaleDateString("de-DE"):""),8.5,true);
        if(!p){ d.text(x,top+120,"kein Foto auf diesem Gerät",9,false,"#667085"); return Promise.resolve() }
        return bdJpeg(p.annBlob||p.blob,1000,0.75).then(function(im){ var s=Math.min(240/im.w,165/im.h), w=im.w*s, h=im.h*s; d.img(im.u,im.w,im.h,x+(240-w)/2,top+52,w,h) }) }
      return put(v,50,"VORHER").then(function(){ return put(n,305,"NACHHER") });
    }) });
    return chain.then(function(){ return {n:(typeof safeName==="function"?safeName(pr):pr)+"_Maengelliste.pdf",b:d.build("BauLog · Mängelliste · "+pr),count:l.length} });
  }
  window.mgPdf=mgPdf; window.sqShort=shortSheet;
})();
