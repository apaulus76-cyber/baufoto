"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 7.5: Behinderungsanzeige als Entwurf (Schreiben mit Fotoanlage).
   Formular (Empfänger, Datum, Art, Ursache, Auswirkung, Frist, Absender, Fotos eines Ortes) → PDF (Schreiben + Fotoseiten) oder Text zum Kopieren.
   Der Text folgt dem üblichen Aufbau einer Anzeige nach § 6 Abs. 1 VOB/B. Er ist ein ENTWURF: Ob VOB/B im Vertrag vereinbart ist, welche Fristen
   gelten und wie die Anzeige zugestellt werden muss, ist vor dem Versand vertraglich/juristisch zu prüfen. Es wird nichts automatisch gesendet.
   Es werden nur Fotos dieses Geräts verwendet. Arbeitszeiten kommen nicht vor. Abschalten: localStorage bf_bhoff = true. */
(function(){
  if(typeof OdPdf!=="function"||typeof bdHead!=="function") return;
  function off(){ return store.get("bf_bhoff",false)===true }
  function iso(d){ return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate()) }
  function de(i){ if(!i) return "–"; var p=i.split("-"); return p[2]+"."+p[1]+"."+p[0] }
  function today(n){ var d=new Date(); d.setDate(d.getDate()+(n||0)); return iso(d) }
  function textOf(f){
    return "Betreff: Behinderungsanzeige gemäß § 6 Abs. 1 VOB/B\nBauvorhaben: "+f.pr+"\n\n"
    +"Sehr geehrte Damen und Herren,\n\n"
    +"hiermit zeigen wir Ihnen gemäß § 6 Abs. 1 VOB/B an, dass wir bei der Ausführung der von uns geschuldeten Leistungen (Montage) am oben genannten Bauvorhaben seit dem "+de(f.datum)+" behindert sind.\n\n"
    +"Art der Behinderung:\n"+(f.art||"–")+"\n\n"
    +"Ursache:\n"+(f.ursache||"–")+"\n\n"
    +"Auswirkung auf den Bauablauf:\n"+(f.wirkung||"–")+"\n\n"
    +"Wir bitten Sie, die Behinderung bis zum "+de(f.frist)+" zu beseitigen und uns den Zeitpunkt zu bestätigen, ab dem wir die Arbeiten fortsetzen können. "
    +"Wir weisen darauf hin, dass sich die Ausführungsfristen nach § 6 Abs. 2 VOB/B verlängern können. Ansprüche, insbesondere nach § 6 Abs. 6 VOB/B sowie nach § 642 BGB, behalten wir uns ausdrücklich vor."
    +(f.fotos?"\n\nDie Behinderung ist durch die beigefügte Fotodokumentation ("+f.fotos+" Foto"+(f.fotos===1?"":"s")+") belegt.":"")
    +"\n\nMit freundlichen Grüßen\n"+(f.abs||"");
  }
  function locs(pr){ var m={}; S.photos.forEach(function(p){ if(p.project===pr&&!p.deleted&&p.blob) m[p.loc]=(m[p.loc]||0)+1 }); return Object.keys(m).sort().map(function(k){ return [k,m[k]] }) }
  function close(){ var o=document.getElementById("bhDlg"); if(o) o.remove() }
  function open(pre){
    if(off()) return; if(!S.project) return toast("Wähle zuerst ein Projekt."); close(); var pr=S.project, L=locs(pr);
    var o=document.createElement("div"); o.id="bhDlg"; o.style.cssText="position:fixed;inset:0;z-index:9100;background:rgba(0,0,0,.45);display:flex;align-items:flex-end;justify-content:center";
    var fld=function(id,lab,inner){ return '<label for="'+id+'" style="display:block;font-size:14px;font-weight:600;margin:8px 0 3px">'+lab+'</label>'+inner };
    var inp=function(id,v,ph,type){ return '<input id="'+id+'" type="'+(type||"text")+'" value="'+esc(v||"")+'" placeholder="'+esc(ph||"")+'" maxlength="300" style="width:100%;min-height:44px;font:inherit">' };
    var ta=function(id,v,ph){ return '<textarea id="'+id+'" rows="3" maxlength="1500" placeholder="'+esc(ph||"")+'" style="width:100%;font:inherit">'+esc(v||"")+'</textarea>' };
    o.innerHTML='<div role="dialog" aria-label="Behinderungsanzeige" style="background:var(--surface,#fff);width:100%;max-width:640px;max-height:92vh;overflow:auto;border-radius:16px 16px 0 0;padding:14px 14px 20px">'
      +'<div style="display:flex;justify-content:space-between;align-items:center"><h2 style="margin:0;font-size:18px">Behinderungsanzeige (Entwurf)</h2><button type="button" data-bh="x" class="small">Schließen</button></div>'
      +'<div class="sub" style="margin:4px 0">Projekt: <b>'+esc(pr)+'</b>. Vor dem Versand bitte vertraglich prüfen (VOB/B vereinbart? Fristen, Zustellweg). Nichts wird automatisch gesendet.</div>'
      +fld("bhEmp","Empfänger (Auftraggeber / Bauleitung)",inp("bhEmp","","Firma, Ansprechpartner"))
      +fld("bhDat","Behindert seit",inp("bhDat",today(0),"","date"))
      +fld("bhArt","Art der Behinderung",ta("bhArt",pre||"","z. B. Behandlungszimmer 2 nicht zugänglich, Estrich nicht belegreif"))
      +fld("bhUr","Ursache / verantwortlich",ta("bhUr","","z. B. Vorleistung Trockenbau nicht fertiggestellt"))
      +fld("bhWi","Auswirkung auf den Bauablauf",ta("bhWi","","z. B. Montagebeginn verschiebt sich, Stillstand ab …"))
      +fld("bhFr","Abhilfe erbeten bis",inp("bhFr",today(3),"","date"))
      +fld("bhAb","Absender",inp("bhAb",store.get("bf_bhabs",[bfProf().name,"Henry Schein Dental"].filter(Boolean).join(", ")),"Name, Firma"))
      +fld("bhLo","Fotos als Anlage",'<select id="bhLo" style="width:100%;min-height:44px;font:inherit"><option value="">keine Fotos</option>'+L.map(function(x){ return '<option value="'+esc(x[0])+'">'+esc(x[0])+' ('+x[1]+' Foto'+(x[1]===1?"":"s")+')</option>' }).join("")+'</select>')
      +'<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button type="button" data-bh="pdf" class="small primary">PDF erstellen</button><button type="button" data-bh="txt" class="small">Text kopieren</button></div></div>';
    document.body.appendChild(o);
  }
  function get(){
    var g=function(i){ return (document.getElementById(i)||{}).value||"" }, loc=g("bhLo");
    var ph=loc?S.photos.filter(function(p){ return p.project===S.project&&p.loc===loc&&!p.deleted&&p.blob }).sort(function(a,b){ return (b.time||0)-(a.time||0) }).slice(0,8).reverse():[];
    return {pr:S.project,emp:g("bhEmp"),datum:g("bhDat"),art:g("bhArt").trim(),ursache:g("bhUr").trim(),wirkung:g("bhWi").trim(),frist:g("bhFr"),abs:g("bhAb").trim(),fotos:ph.length,ph:ph};
  }
  function pdf(f){
    var d=new OdPdf(); d.page(); bdHead(d,"Behinderungsanzeige",f.pr+" · "+new Date().toLocaleDateString("de-DE"));
    var y=80; if(f.emp){ d.text(40,y,"An: "+f.emp,10.5,true); y+=20 }
    textOf(f).split("\n").forEach(function(line){ if(line===""){ y+=8; return } d.wrap(line,515,10.5,/^(Betreff|Art der|Ursache|Auswirkung)/.test(line),6).forEach(function(l){ if(y>800){ d.page(); y=60 } d.text(40,y,l,10.5,/^(Betreff|Art der|Ursache:|Auswirkung auf)/.test(line)); y+=14 }) });
    var chain=Promise.resolve(), n=0;
    for(var i=0;i<f.ph.length;i+=2){ (function(i){ chain=chain.then(function(){ d.page(); bdHead(d,"Anlage Fotodokumentation",f.pr+" · "+(f.ph[i].loc||""));
      return f.ph.slice(i,i+2).reduce(function(ch,p,gi){ return ch.then(function(){ return bdJpeg(p.annBlob||p.blob,1400,0.8) }).then(function(im){ var top=76+gi*352, s=Math.min(515/im.w,250/im.h), w=im.w*s, h=im.h*s; d.rect(40,top,515,h+8,"#FFFFFF","#D5DEE9"); d.img(im.u,im.w,im.h,40+(515-w)/2,top+4,w,h);
        d.text(40,top+h+22,new Date(p.time).toLocaleString("de-DE",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"})+(p.note?"  ·  "+p.note.slice(0,90):""),9.5,true); n++ }) },Promise.resolve()) }) })(i) }
    return chain.then(function(){ return {n:(typeof safeName==="function"?safeName(f.pr):f.pr)+"_Behinderungsanzeige.pdf",b:d.build("BauLog · Behinderungsanzeige · "+f.pr)} });
  }
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("#bhDlg [data-bh]"); if(!b) return; var a=b.getAttribute("data-bh");
    if(a==="x") return close();
    var f=get(); if(!f.art) return toast("Bitte die Art der Behinderung beschreiben.");
    if(f.abs) store.set("bf_bhabs",f.abs);
    if(a==="txt"){ var t=textOf(f); (navigator.clipboard&&navigator.clipboard.writeText?navigator.clipboard.writeText(t):Promise.reject()).then(function(){ toast("Text kopiert.") },function(){ toast("Kopieren nicht möglich. Bitte PDF erstellen.") }) }
    else if(a==="pdf"){ if(b.disabled) return; b.disabled=true; var tx=b.textContent; b.textContent="Wird erstellt …"; pdf(f).then(function(r){ return deliver(r.b,r.n,"application/pdf") }).catch(function(er){ toast(er.message||"Nicht möglich") }).then(function(){ b.disabled=false; b.textContent=tx }) }
  });
  window.bhOpen=open; window.bhText=textOf;
})();
