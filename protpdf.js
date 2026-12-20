"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Protokoll als PDF für die E-Mail.
   Der Knopf „PDF für E-Mail“ steht neben „Teilen / Mail“. Das PDF wird aus denselben Protokolldaten gebaut wie die Word-Datei (Teilnehmer, Bautenstand,
   Besprechungspunkte, Aufgaben, Abbildungen, nächster Termin, Verteiler). Auf iPad und Handy öffnet sich das Teilen-Blatt (Mail, Outlook, WhatsApp, Teams),
   sonst wird die Datei geladen und ein Mailentwurf geöffnet. Mit dem Haken „Word-Datei zusätzlich anhängen“ gehen beide Dateien in einer Mail raus.
   Die Word-Datei bleibt die bearbeitbare Fassung: Fehler im Formular korrigieren, dann Word und PDF neu erstellen; für schon abgelegte Protokolle
   gibt es „Abgelegte Protokolle nachträglich ändern“. Es wird nichts automatisch gesendet. Schalter: store bf_ppdfoff = true. */
(function(){
  if(typeof OdPdf!=="function"||typeof protDataOut!=="function"||typeof protItem!=="function") return;
  if(store.get("bf_ppdfoff",false)===true) return;
  var sh=document.getElementById("protShare"), acts=document.getElementById("protDl"); if(!acts) return;
  var W=595, H=842, M=40, CW=W-2*M, FOOT=52;
  function pdfName(){ return String(protFileName()).replace(/\.docx$/i,".pdf") }
  function clean(t){ return String(t==null?"":t).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,"").replace(/\t/g," ") }
  /* Abbildungen vorbereiten: JPEG-Datenadressen mit Größe und Bildunterschrift */
  function images(d){
    var ps=prot.sel.map(protItem).filter(Boolean);
    return Promise.all(ps.map(function(it,i){
      var p=it.p, src=p?Promise.resolve(p.annBlob||p.blob):protFloorBlob(it.fl);
      return src.then(blobToImage).then(function(img){
        var c=scaledCanvas(img,it.fl?1400:1000), cap=(d.bilder&&d.bilder[i]&&d.bilder[i].text)||(p?(p.loc+(p.note?", "+p.note:"")):("Grundriss "+it.fl.name));
        return {u:c.toDataURL("image/jpeg",it.fl?0.85:0.75),w:c.width,h:c.height,text:cap};
      });
    }));
  }
  function build(){
    var d=protDataOut(), nr=pad(parseInt(document.getElementById("protNr").value,10)||1,3);
    return images(prot.data||d).then(function(imgs){
      var P=new OdPdf(), y=0, today=(function(){ var t=new Date(); return pad(t.getDate(),2)+"."+pad(t.getMonth()+1,2)+"."+t.getFullYear() })();
      function np(){ P.page(); y=46 }
      function need(h){ if(y+h>H-FOOT) np() }
      function lines(t,w,sz,b){ return P.wrap(clean(t),w,sz,b) }
      function para(t,sz,b,col,gap,x,w){ lines(t,w||CW,sz,b).forEach(function(l){ need(sz*1.4); P.text(x||M,y+sz,l,sz,b,col); y+=sz*1.4 }); y+=gap||0 }
      function head(t){ need(44); y+=12; P.text(M,y+13,t,13,true,"#14202B"); y+=19; P.line(M,y,W-M,y,"#C8D0DA",0.8); y+=8 }
      function table(cols,hdr,rows){
        var x0=M, hh=18; need(hh+22);
        function rowH(r){ var m=1; r.forEach(function(c,i){ m=Math.max(m,lines(c,cols[i]-8,9,false).length) }); return m*12.5+8 }
        function drawHdr(){ P.rect(M,y,CW,hh,"#EEF2F6",null); var x=x0; hdr.forEach(function(h,i){ P.text(x+4,y+12.5,h,9,true,"#334155"); x+=cols[i] }); y+=hh }
        drawHdr();
        rows.forEach(function(r){
          var rh=rowH(r); if(y+rh>H-FOOT){ np(); drawHdr() }
          var x=x0; r.forEach(function(c,i){ lines(c,cols[i]-8,9,false).forEach(function(l,k){ P.text(x+4,y+10.5+k*12.5,l,9,false,"#14202B") }); x+=cols[i] });
          y+=rh; P.line(M,y,W-M,y,"#E2E8F0",0.5);
        });
        y+=6;
      }
      np();
      P.text(M,y+9,clean(d.art||"Baubesprechung"),9.5,true,"#E2001A"); y+=16;
      P.text(M,y+24,"Besprechungsprotokoll",24,true,"#14202B"); y+=34;
      P.line(M,y,W-M,y,"#0069B2",1.6); y+=8;
      para("Protokoll-Nr.: "+nr+"   ·   Erstellt am "+today+(d.status?"   ·   Status: "+d.status:""),10,false,"#667085",4);
      var k=[["Projekt",S.project],["Adresse",[d.strasse,d.plz_ort].filter(Boolean).join(", ")],["Bauabschnitt",d.bauabschnitt],["Datum",d.datum+(d.uhrzeit?", "+d.uhrzeit+" Uhr":"")],["Anlass",d.anlass],["Ansprechpartner",d.ansprechpartner]].filter(function(r){ return clean(r[1]).trim() });
      k.forEach(function(r){ var ls=lines(r[1],CW-110,10,false); need(14*ls.length+2); P.text(M,y+10,r[0]+":",10,true,"#334155"); ls.forEach(function(l,i){ P.text(M+110,y+10+i*14,l,10,false,"#14202B") }); y+=14*ls.length+2 });
      if(d.teilnehmer&&d.teilnehmer.length){ head("Teilnehmer"); table([190,200,CW-390],["Name","Firma / Abteilung","Funktion"],d.teilnehmer.map(function(t){ return [t.name||"",t.firma||"",t.funktion||""] })) }
      if(d.bautenstand){ head("Bautenstand"); para(d.bautenstand,10,false,"#14202B",4) }
      if(d.punkte&&d.punkte.length){
        head("Besprechungspunkte");
        d.punkte.forEach(function(p,i){
          need(46);
          P.text(M,y+11.5,String(i+1),11.5,true,"#E2001A");
          var tl=lines(p.thema||"",CW-26-(p.status?90:0),11.5,true); tl.forEach(function(l,q){ need(15); P.text(M+22,y+11.5,l,11.5,true,"#14202B"); if(q===0&&p.status) P.text(W-M,y+11.5,clean(p.status),9,false,"#667085","r"); y+=15 });
          if(p.inhalt) para(p.inhalt,10,false,"#14202B",1,M+22,CW-22);
          var meta=[]; if(p.verantwortlich) meta.push("Verantwortlich: "+p.verantwortlich); if(p.bis) meta.push("Bis: "+p.bis); if(p.abb) meta.push("Abb. "+p.abb);
          if(meta.length) para(meta.join("   ·   "),9,false,"#667085",0,M+22,CW-22);
          y+=6;
        });
      }
      if(d.aufgaben&&d.aufgaben.length){ head("Aufgabenliste"); table([30,CW-30-110-70-70,110,70,70],["Nr.","Was","Wer","Bis wann","Status"],d.aufgaben.map(function(a,i){ return [String(i+1),a.was||"",a.wer||"",a.bis||"",a.status||""] })) }
      if(imgs.length){
        head("Bilder"); var gap=10, cw=(CW-2*gap)/3, mh=190;
        for(var i=0;i<imgs.length;i+=3){
          var row=imgs.slice(i,i+3), hs=row.map(function(im){ var w=Math.min(cw,im.w*mh/im.h), h=w*im.h/im.w; return {w:w,h:h} }), rh=Math.max.apply(null,hs.map(function(s){ return s.h }));
          var caps=row.map(function(im,q){ return lines("Abb. "+(i+q+1)+(im.text?": "+im.text:""),cw,8,false).slice(0,3) }), ch=Math.max.apply(null,caps.map(function(c){ return c.length }))*10.5;
          need(rh+ch+14);
          row.forEach(function(im,q){ var x=M+q*(cw+gap)+(cw-hs[q].w)/2; P.img(im.u,im.w,im.h,x,y,hs[q].w,hs[q].h); caps[q].forEach(function(l,z){ P.text(M+q*(cw+gap)+cw/2,y+rh+9+z*10.5,l,8,false,"#667085","c") }) });
          y+=rh+ch+14;
        }
      }
      if(d.naechster_termin||(d.verteiler&&d.verteiler.length)) head("Nächster Termin und Verteiler");
      if(d.naechster_termin){ need(16); P.text(M,y+10,"Nächster Termin:",10,true,"#14202B"); var nt=lines(d.naechster_termin,CW-95,10,false); nt.forEach(function(l,i){ if(i) need(14); P.text(M+95,y+10,l,10,false,"#14202B"); y+=14 }); y+=2 }
      if(d.verteiler&&d.verteiler.length){ need(16); P.text(M,y+10,"Verteiler:",10,true,"#14202B"); var vt=lines(d.verteiler.join(", "),CW-95,10,false); vt.forEach(function(l,i){ if(i) need(14); P.text(M+95,y+10,l,10,false,"#14202B"); y+=14 }); y+=4 }
      var ew=d.einwandsfrist||(typeof protPlus7==="function"?protPlus7(d.datum):"");
      if(ew) para("Einwände gegen dieses Protokoll bitte bis "+ew+" mitteilen, sonst gilt es als akzeptiert.",9,false,"#667085",0);
      return P.build("Protokoll "+nr+" · "+clean(S.project));
    });
  }
  /* ---------- Knopf und Versand ---------- */
  var b=document.createElement("button"); b.type="button"; b.id="protPdf"; b.disabled=true; b.textContent="PDF für E-Mail";
  (sh||acts).parentNode.insertBefore(b,(sh||acts).nextSibling);
  var lab=document.createElement("label"); lab.className="sub"; lab.style.cssText="display:flex;gap:6px;align-items:center;margin:6px 0";
  lab.innerHTML='<input type="checkbox" id="protPdfWord"> Word-Datei zusätzlich anhängen (zum Weiterbearbeiten für den Empfänger)'; b.parentNode.insertBefore(lab,b.nextSibling);
  var old=window.protBtns; window.protBtns=function(){ var r=old.apply(this,arguments); b.disabled=!prot.ok; return r };
  function subject(){ return "Baustellenprotokoll "+(prot.nr?"P"+prot.nr+" ":"")+"– "+S.project }
  function mailBody(){ var t=document.getElementById("protMailTxt"); return t&&t.value.trim()?t.value:"Guten Tag,\n\nanbei das Protokoll"+((prot.data&&prot.data.datum)?" der Besprechung vom "+prot.data.datum:"")+" zum Projekt "+S.project+".\n\nViele Grüße" }
  function msg(t,c){ try{ protMsg(t,c) }catch(e){} }
  b.addEventListener("click",function(){
    if(!prot.ok) return; b.disabled=true; msg("Erstelle PDF …");
    var withWord=!!(document.getElementById("protPdfWord")||{}).checked;
    var to=(document.getElementById("protTo")||{}).value||"";
    build().then(function(pdf){
      var name=pdfName(), files=[], f1=null; try{ f1=new File([pdf],name,{type:"application/pdf"}) }catch(e){}
      var wordP=withWord?protBuild():Promise.resolve(null);
      return wordP.then(function(wb){
        var f2=null; if(wb){ try{ f2=new File([wb],prot.name,{type:wb.type}) }catch(e){} }
        if(f1){ files.push(f1); if(f2) files.push(f2) }
        if(files.length&&navigator.canShare&&navigator.share&&navigator.canShare({files:files})){
          return navigator.share({files:files,title:subject(),text:mailBody()}).then(function(){ msg("PDF „"+esc(name)+"“ bereitgestellt."+(f2?" Word-Datei liegt bei.":""),"ok") },function(e){ if(e&&e.name==="AbortError"){ msg("Teilen abgebrochen."); return } throw e });
        }
        return deliver(pdf,name,"application/pdf").then(function(){ return wb?deliver(wb,prot.name,wb.type):null }).then(function(){
          window.location.href="mailto:"+encodeURIComponent(to).replace(/%2C/gi,",").replace(/%40/g,"@")+"?subject="+encodeURIComponent(subject())+"&body="+encodeURIComponent(mailBody()+"\n\n(Bitte die geladene"+(wb?"n Dateien „":" Datei „")+name+(wb?"“ und „"+prot.name:"")+"“ anhängen.)");
          msg("PDF „"+esc(name)+"“ geladen und Mailentwurf geöffnet.","ok");
        });
      });
    }).catch(function(e){ msg("Fehler beim PDF: "+esc((e&&e.message)||"unbekannt"),"bad") }).then(function(){ protBtns() });
  });
  window.protPdfBuild=build; window.protPdfName=pdfName;
})();
