"use strict";
/* Baufoto: Baubesprechungsprotokoll aus Copilot-JSON als Word-Datei erzeugen und im Projektordner "Protokolle" ablegen */
var PROT_AREA="Protokolle";
var prot={nr:"",data:null,sel:[],busy:false,blob:null,name:"",known:false,ok:false,seen:false,urls:[]};
var PROT_PROMPT=[
"Erstelle aus meinen Notizen ein Baustellenprotokoll.","",
"REGELN",
"- Gib NUR gültiges JSON aus (kein Text davor oder danach, keine Erklärung).",
"- Verwende ausschließlich Informationen aus meinen Notizen. Erfinde nichts dazu.",
"- Fehlt eine Angabe, lasse das Feld leer (\"\") oder die Liste leer ([]).",
"- Formuliere sachlich und professionell, in ganzen Sätzen. Namen, Zahlen, Maße und Termine unverändert übernehmen.",
"- Datum immer als TT.MM.JJJJ.",
"- status bei Punkten und Aufgaben: nur \"offen\", \"in Arbeit\" oder \"erledigt\".",
"- art: nur \"Baustellenbesuch\", \"Meeting\" oder \"Abnahme\".",
"- bautenstand: 2 bis 4 Sätze Zusammenfassung des Leistungsstands.",
"- Jede offene Aufgabe aus den Notizen zusätzlich in \"aufgaben\" mit wer und bis.",
"- Zeilenumbrüche innerhalb eines Textes mit \\n schreiben.",
"- bilder: Nur wenn in den Notizen Fotos erwähnt sind, je Foto ein Eintrag mit kurzer Beschriftung in \"text\", in der Reihenfolge der Notizen. Gehört ein Foto zu einem Besprechungspunkt, trage in diesem Punkt bei \"abb\" die Foto-Nr. ein (z. B. \"1\" oder \"1,2\").","",
"FORMAT",
"{",
"  \"projekt\": \"\", \"art\": \"Baustellenbesuch\", \"datum\": \"\", \"uhrzeit\": \"\", \"anlass\": \"\",",
"  \"strasse\": \"\", \"plz_ort\": \"\", \"bauabschnitt\": \"\", \"ansprechpartner\": \"\", \"status\": \"Entwurf\",",
"  \"bautenstand\": \"\",",
"  \"teilnehmer\": [ {\"name\": \"\", \"firma\": \"\", \"funktion\": \"\"} ],",
"  \"punkte\": [ {\"thema\": \"\", \"status\": \"offen\", \"inhalt\": \"\", \"verantwortlich\": \"\", \"bis\": \"\", \"abb\": \"\"} ],",
"  \"aufgaben\": [ {\"was\": \"\", \"wer\": \"\", \"bis\": \"\", \"status\": \"offen\"} ],",
"  \"bilder\": [ {\"text\": \"\"} ],",
"  \"naechster_termin\": \"\", \"verteiler\": []",
"}","",
"NOTIZEN","<hier die OneNote-Notizen einfügen>"].join("\n");

/* ---------- JSON lesen und prüfen ---------- */
function protParse(txt){
  var t=String(txt||"").replace(/```[a-z]*/gi,"").trim(), a=t.indexOf("{"), b=t.lastIndexOf("}");
  if(a<0||b<=a) throw new Error("Kein JSON gefunden. Kopiere die komplette Antwort von Copilot, sie beginnt mit { und endet mit }.");
  var o; try{o=JSON.parse(t.slice(a,b+1))}catch(e){throw new Error("Das JSON ist fehlerhaft ("+e.message+"). Bitte Copilot bitten, es erneut und nur als JSON auszugeben.")}
  if(!o||typeof o!=="object"||Array.isArray(o)) throw new Error("Das JSON hat nicht das erwartete Format.");
  return o;
}
function protStr(v){return v==null?"":String(v).trim()}
function protList(v){return Array.isArray(v)?v:[]}
function protNorm(o){
  var d={}; ["projekt","art","datum","uhrzeit","anlass","strasse","plz_ort","bauabschnitt","ansprechpartner","status","bautenstand","naechster_termin"].forEach(function(k){d[k]=protStr(o[k])});
  d.teilnehmer=protList(o.teilnehmer).map(function(x){return typeof x==="string"?{name:x,firma:"",funktion:""}:{name:protStr(x&&x.name),firma:protStr(x&&x.firma),funktion:protStr(x&&x.funktion)}}).filter(function(x){return x.name});
  d.punkte=protList(o.punkte).map(function(x){x=x||{};return {thema:protStr(x.thema),status:protStr(x.status)||"offen",inhalt:protStr(x.inhalt),verantwortlich:protStr(x.verantwortlich),bis:protStr(x.bis),abb:protStr(x.abb)}}).filter(function(x){return x.thema||x.inhalt});
  d.aufgaben=protList(o.aufgaben).map(function(x){x=x||{};return {was:protStr(x.was),wer:protStr(x.wer),bis:protStr(x.bis),status:protStr(x.status)||"offen"}}).filter(function(x){return x.was});
  d.bilder=protList(o.bilder).map(function(x){return typeof x==="string"?{text:x}:{text:protStr(x&&x.text)}});
  d.verteiler=protList(o.verteiler).map(function(x){return typeof x==="string"?x:[x&&x.name,x&&x.email].filter(Boolean).join(" ")}).filter(Boolean);
  return d;
}
function protIsoDate(s){var m=/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(s||""); return m?m[3]+"-"+pad(+m[2],2)+"-"+pad(+m[1],2):""}
function protProblems(d){
  var w=[];
  if(!protIsoDate(d.datum)) w.push("Datum fehlt oder ist nicht im Format TT.MM.JJJJ.");
  if(d.projekt&&S.project&&d.projekt.toLowerCase().replace(/\s+/g,"")!==S.project.toLowerCase().replace(/\s+/g,"")&&S.project.toLowerCase().indexOf(d.projekt.toLowerCase())<0&&d.projekt.toLowerCase().indexOf(S.project.toLowerCase())<0)
    w.push("Im JSON steht das Projekt „"+d.projekt+"“, gewählt ist „"+S.project+"“. Abgelegt wird im gewählten Projekt.");
  if(!d.bautenstand&&!d.punkte.length) w.push("Weder Bautenstand noch Besprechungspunkte vorhanden.");
  var mx=d.bilder.length; d.punkte.forEach(function(p){String(p.abb).split(/[,;\s]+/).forEach(function(n){if(n&&+n>prot.sel.length&&prot.sel.length>=0&&prot.sel.length<+n) w.push("Punkt „"+(p.thema||"?")+"“ verweist auf Abb. "+n+", es sind aber nur "+prot.sel.length+" Fotos gewählt.")})});
  return w.filter(function(x,i,a){return a.indexOf(x)===i});
}

/* ---------- Word-Datei bauen ---------- */
function xe(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,"")}
function wRun(t,o){
  o=o||{}; var pr=(o.b?"<w:b/>":"")+(o.i?"<w:i/>":"")+(o.color?'<w:color w:val="'+o.color+'"/>':"")+(o.sz?'<w:sz w:val="'+o.sz+'"/><w:szCs w:val="'+o.sz+'"/>':"");
  var parts=String(t==null?"":t).split(/\r?\n/);
  return '<w:r>'+(pr?"<w:rPr>"+pr+"</w:rPr>":"")+parts.map(function(x,i){return (i?"<w:br/>":"")+'<w:t xml:space="preserve">'+xe(x)+"</w:t>"}).join("")+"</w:r>";
}
function wP(t,o){
  o=o||{};
  var pp=(o.keep?"<w:keepNext/>":"")+'<w:spacing w:before="'+(o.before||0)+'" w:after="'+(o.after==null?80:o.after)+'"/>'+(o.jc?'<w:jc w:val="'+o.jc+'"/>':"");
  return "<w:p><w:pPr>"+pp+"</w:pPr>"+(o.raw||wRun(t,o))+"</w:p>";
}
function wH(t){return wP(t,{b:1,sz:26,color:"0B6B5C",before:240,after:100,keep:1})}
function wCell(content,w,o){
  o=o||{};
  return '<w:tc><w:tcPr><w:tcW w:w="'+w+'" w:type="dxa"/>'+(o.fill?'<w:shd w:val="clear" w:color="auto" w:fill="'+o.fill+'"/>':"")+'</w:tcPr>'+(content||wP("",{after:0}))+"</w:tc>";
}
function wTable(rows,widths,o){
  o=o||{};
  var bd='<w:tblBorders>'+["top","left","bottom","right","insideH","insideV"].map(function(s){return '<w:'+s+' w:val="single" w:sz="4" w:space="0" w:color="BFC7C2"/>'}).join("")+"</w:tblBorders>";
  var tot=widths.reduce(function(a,b){return a+b},0);
  var x='<w:tbl><w:tblPr><w:tblW w:w="'+tot+'" w:type="dxa"/>'+bd+'<w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="50" w:type="dxa"/><w:left w:w="90" w:type="dxa"/><w:bottom w:w="50" w:type="dxa"/><w:right w:w="90" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>'+widths.map(function(w){return '<w:gridCol w:w="'+w+'"/>'}).join("")+"</w:tblGrid>";
  rows.forEach(function(r,ri){
    var head=o.head&&ri===0;
    x+="<w:tr><w:trPr><w:cantSplit/>"+(head?"<w:tblHeader/>":"")+"</w:trPr>"+r.map(function(c,ci){
      var cell=typeof c==="object"&&c!==null?c:{t:c};
      var inner=cell.raw||wP(cell.t,{b:head||cell.b,sz:head?19:20,after:0,color:head?"FFFFFF":cell.color});
      return wCell(inner,widths[ci],{fill:head?"0B6B5C":(cell.fill||(o.labelCol&&ci===0?"EEF2EF":""))});
    }).join("")+"</w:tr>";
  });
  return x+"</w:tbl>"+wP("",{after:60});
}
function wImg(rid,id,cx,cy,name){
  return '<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="'+cx+'" cy="'+cy+'"/><wp:docPr id="'+id+'" name="'+xe(name)+'"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="'+id+'" name="'+xe(name)+'"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="'+rid+'"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="'+cx+'" cy="'+cy+'"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>';
}
function protStatusColor(s){s=(s||"").toLowerCase();return s==="erledigt"?"1D7A3E":(s==="offen"?"B3261E":"B4600A")}
function buildDocx(d,nr,project,imgs){
  var W=9864, body="";
  body+=wP("Baubesprechungsprotokoll",{b:1,sz:38,after:40,color:"1B2320"});
  body+=wP((d.art||"Baubesprechung")+" · "+project,{sz:22,color:"5F6B66",after:160});
  var info=[["Protokoll-Nr.",nr],["Projekt",project],["Art",d.art],["Datum",d.datum+(d.uhrzeit?", "+d.uhrzeit+" Uhr":"")],["Anlass",d.anlass],["Ort",[d.strasse,d.plz_ort].filter(Boolean).join(", ")],["Bauabschnitt",d.bauabschnitt],["Ansprechpartner",d.ansprechpartner],["Status",d.status]].filter(function(r){return r[1]});
  body+=wTable(info.map(function(r){return [{t:r[0],b:1},r[1]]}),[2400,W-2400],{labelCol:1});
  if(d.bautenstand){body+=wH("Bautenstand")+wP(d.bautenstand,{sz:21,after:100})}
  if(d.teilnehmer.length){body+=wH("Teilnehmer")+wTable([["Name","Firma","Funktion"]].concat(d.teilnehmer.map(function(t){return [t.name,t.firma,t.funktion]})),[3600,3300,W-6900],{head:1})}
  if(d.punkte.length){
    body+=wH("Besprechungspunkte");
    body+=wTable([["Nr.","Thema und Inhalt","Status","Verantwortlich","Bis","Abb."]].concat(d.punkte.map(function(p,i){
      var raw=(p.thema?wP(p.thema,{b:1,sz:20,after:p.inhalt?40:0}):"")+(p.inhalt?wP(p.inhalt,{sz:20,after:0}):"");
      return [String(i+1),{raw:raw},{t:p.status,b:1,color:protStatusColor(p.status)},p.verantwortlich,p.bis,p.abb];
    })),[520,3900,1000,1650,1300,W-8370],{head:1});
  }
  if(d.aufgaben.length){body+=wH("Aufgaben")+wTable([["Aufgabe","Wer","Bis","Status"]].concat(d.aufgaben.map(function(a){return [a.was,a.wer,a.bis,{t:a.status,b:1,color:protStatusColor(a.status)}]})),[4700,2100,1300,W-8100],{head:1})}
  if(d.naechster_termin){body+=wH("Nächster Termin")+wP(d.naechster_termin,{sz:21})}
  if(d.verteiler.length){body+=wH("Verteiler")+wP(d.verteiler.join(", "),{sz:20})}
  var rels="",media=[];
  if(imgs.length){
    body+=wH("Fotodokumentation");
    var cw=Math.floor(W/2), rows=[];
    for(var i=0;i<imgs.length;i+=2){
      rows.push([0,1].map(function(k){
        var im=imgs[i+k]; if(!im) return {raw:wP("",{after:0})};
        var maxW=cw-220, maxH=3600, wd=im.w, ht=im.h, tw=Math.min(maxW,wd*maxH/ht*1), th=tw*ht/wd; // twips
        var cx=Math.round(tw*635), cy=Math.round(th*635), rid="rIdI"+(i+k+1);
        rels+='<Relationship Id="'+rid+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/img'+(i+k+1)+'.jpg"/>';
        media.push({name:"word/media/img"+(i+k+1)+".jpg",data:im.bytes});
        return {raw:wP("",{raw:wImg(rid,i+k+1,cx,cy,"Abb. "+(i+k+1)),after:40,jc:"center"})+wP("Abb. "+(i+k+1)+(im.text?": "+im.text:""),{sz:18,after:0,jc:"center",color:"5F6B66"})};
      }));
    }
    body+=wTable(rows,[cw,W-cw]);
  }
  var NS='xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
  var doc='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document '+NS+'><w:body>'+body+'<w:sectPr><w:footerReference w:type="default" r:id="rIdF"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1021" w:bottom="1134" w:left="1021" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>';
  var foot='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr '+NS+'><w:p><w:pPr><w:pBdr><w:top w:val="single" w:sz="4" w:space="4" w:color="BFC7C2"/></w:pBdr><w:tabs><w:tab w:val="right" w:pos="'+W+'"/></w:tabs></w:pPr>'+wRun("Protokoll "+nr+" · "+project,{sz:16,color:"5F6B66"})+'<w:r><w:tab/></w:r>'+wRun("Seite ",{sz:16,color:"5F6B66"})+'<w:fldSimple w:instr=" PAGE "><w:r><w:rPr><w:sz w:val="16"/></w:rPr><w:t>1</w:t></w:r></w:fldSimple></w:p></w:ftr>';
  var styles='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/><w:sz w:val="21"/><w:szCs w:val="21"/><w:lang w:val="de-DE"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="80" w:line="259" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>';
  var ct='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>';
  var rr='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>';
  var dr='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdS" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rIdF" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>'+rels+'</Relationships>';
  var enc=new TextEncoder(), files=[{name:"[Content_Types].xml",data:enc.encode(ct)},{name:"_rels/.rels",data:enc.encode(rr)},{name:"word/document.xml",data:enc.encode(doc)},{name:"word/styles.xml",data:enc.encode(styles)},{name:"word/footer1.xml",data:enc.encode(foot)},{name:"word/_rels/document.xml.rels",data:enc.encode(dr)}].concat(media);
  var z=makeZip(files);
  return new Blob([z],{type:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"});
}

/* ---------- Dialog ---------- */
function protFileName(){return "P"+prot.nr+"_Baubesprechung_"+protIsoDate(prot.data.datum)+".docx"}
function protMsg(html,cls){$("protMsg").className="result"+(cls?" "+cls:""); $("protMsg").innerHTML=html; $("protMsg").hidden=!html}
function protRenderPhotos(){
  var ps=S.photos.filter(function(p){return p.project===S.project&&!p.deleted}).sort(function(a,b){return seq(a)-seq(b)});
  $("protPhotos").innerHTML=ps.length?ps.map(function(p){
    var i=prot.sel.indexOf(p.id);
    return '<button type="button" class="rt'+(i>=0?" sel":"")+'" data-id="'+p.id+'" aria-pressed="'+(i>=0)+'"><img alt="" src="'+(p.thumbAnn||p.thumb)+'"><span class="nb">'+(i>=0?"Abb. "+(i+1)+" · ":"")+esc(p.loc)+'</span></button>';
  }).join(""):'<div class="help">In diesem Projekt sind keine Fotos auf dem Gerät.</div>';
}
function protDataOut(){
  var d=Object.assign({},prot.data);
  if($("protTk").checked) d.aufgaben=tkForProtocol(S.project,prot.data.aufgaben);
  return d;
}
function protTkInfo(){
  var o=tkOpenList(S.project); $("protTkN").textContent=String(o.length);
  $("protTkList").textContent=o.length?o.map(function(t){return "• "+t.was+" ("+(t.wer||"niemand")+(t.bis?", bis "+tkDate(t.bis):"")+")"}).join("\n"):"Keine offenen Aufgaben in der Liste.";
}
function protRenderInfo(){
  var el=$("protInfo");
  if(!prot.data){el.textContent="";return}
  el.textContent="Datei: "+protFileName()+" · "+prot.data.punkte.length+" Punkte, "+protDataOut().aufgaben.length+" Aufgaben, "+prot.sel.length+" Fotos";
}
function protNextNumber(){
  var cfg=getCfg();
  prot.known=false;
  if(!cfg||!cfg.listUrl||!online()){ return Promise.resolve(null) }
  return remCall({action:"files",project:projForFlow(S.project),location:"",area:PROT_AREA}).then(function(j){
    var mx=0; (j&&j.files||[]).forEach(function(f){var m=/^P(\d{1,6})_/i.exec(f.name||""); if(m&&+m[1]>mx) mx=+m[1]});
    prot.known=true; return mx+1;
  },function(e){ if(e.code===404){prot.known=true;return 1} return null });
}
function protBtns(){
  $("protPrevBtn").disabled=!prot.ok; $("protDl").disabled=!prot.ok;
  $("protUp").disabled=!(prot.ok&&prot.seen&&online());
  $("protPrevUp").disabled=!(prot.ok&&online());
  $("protUpHint").hidden=!prot.ok||prot.seen;
}
function protChanged(){prot.blob=null;prot.seen=false;protBtns()}
function protCheck(){
  prot.blob=null; prot.ok=false; prot.seen=false; protBtns();
  var o; try{o=protParse($("protJson").value)}catch(e){prot.data=null;protMsg(esc(e.message),"bad");protRenderInfo();return Promise.resolve()}
  prot.data=protNorm(o); store.set("bf_protdraft|"+S.project,$("protJson").value);
  var probs=protProblems(prot.data);
  protMsg("Prüfe Protokollnummer …");
  return protNextNumber().then(function(n){
    if(n!=null){ prot.nr=pad(n,3); $("protNr").value=prot.nr }
    else if(!$("protNr").value){ $("protNr").value="001"; probs.push("Die Nummer konnte nicht aus Teams gelesen werden (offline oder Abfrage-Flow fehlt). Bitte prüfe die Nummer von Hand.") }
    prot.nr=pad(parseInt($("protNr").value,10)||1,3); $("protNr").value=prot.nr;
    var ok=!!protIsoDate(prot.data.datum);
    protMsg((ok?"Protokoll "+esc(prot.nr)+" ist bereit. Prüfe die Daten kurz gegen deine Notizen.":"")+(probs.length?"<br>"+probs.map(esc).join("<br>"):""),ok?(probs.length?"warn":"ok"):"bad");
    protRenderInfo(); prot.ok=ok; protBtns();
  });
}
function protBuild(){
  prot.nr=pad(parseInt($("protNr").value,10)||1,3);
  var ps=prot.sel.map(function(id){return S.photos.filter(function(p){return p.id===id})[0]}).filter(Boolean);
  return Promise.all(ps.map(function(p,i){
    var src=p.annBlob||p.blob;
    return blobToImage(src).then(function(img){
      var c=scaledCanvas(img,1100);
      return canvasBlob(c,0.78).then(function(b){return b.arrayBuffer()}).then(function(ab){
        var cap=(prot.data.bilder[i]&&prot.data.bilder[i].text)||(p.loc+(p.note?", "+p.note:""));
        return {w:c.width,h:c.height,bytes:new Uint8Array(ab),text:cap};
      });
    });
  })).then(function(imgs){
    prot.name=protFileName(); prot.blob=buildDocx(protDataOut(),prot.nr,S.project,imgs); return prot.blob;
  });
}
function protDownload(){
  protBuild().then(function(b){return deliver(b,prot.name,b.type)}).then(function(){var c=tkFromProtocol(S.project,prot.data.aufgaben,prot.name);protTkInfo();protMsg("Word-Datei „"+esc(prot.name)+"“ erstellt. Sie ist noch nicht in Teams abgelegt."+(c?" "+c+" Aufgabe(n) in die Aufgabenliste übernommen.":""),"ok")},function(e){protMsg("Fehler beim Erstellen: "+esc(e.message),"bad")});
}
function protUpload(){
  var cfg=getCfg(); if(!cfg){protMsg("Der Flow ist nicht eingerichtet (Einstellungen).","bad");return}
  if(prot.busy) return; prot.busy=true; $("protUp").disabled=true; $("protPrevUp").disabled=true; protMsg("Erstelle und sende …");
  protBuild().then(function(b){
    if(b.size>9500000) throw new Error("Das Protokoll ist zu groß ("+Math.round(b.size/1048576)+" MB). Wähle weniger Fotos.");
    return toB64(b).then(function(d){return sendFile(cfg,{project:projForFlow(S.project),location:"",filename:prot.name,data:d,area:PROT_AREA})});
  }).then(function(r){
    prot.busy=false; protBtns();
    if(r==="ok"){ var c=tkFromProtocol(S.project,prot.data.aufgaben,prot.name); protTkInfo(); protMsg("Abgelegt: <b>"+esc(S.project)+"/"+PROT_AREA+"/"+esc(prot.name)+"</b>"+(c?"<br>"+c+" Aufgabe(n) in die Aufgabenliste übernommen.":""),"ok"); store.set("bf_protdraft|"+S.project,""); $("protNr").value=pad((parseInt(prot.nr,10)||0)+1,3); }
    else if(r==="dup"){ protMsg("Die Nummer "+esc(prot.nr)+" gibt es im Teams-Ordner schon. Es wurde nichts überschrieben. Tippe „Prüfen“, um die nächste freie Nummer zu holen.","warn") }
    else if(r==="nofolder"){ protMsg("Der Projektordner oder der Unterordner „"+PROT_AREA+"“ fehlt im Team. Es wurde nichts angelegt.","bad") }
    else if(r==="auth"){ protMsg("Der Flow lehnt den Schlüssel ab.","bad") }
    else if(r==="bad"){ protMsg("Der Flow hat die Datei abgelehnt (400). Hast du die Flow-Erweiterung für Protokolle eingebaut? Siehe Anleitung, Flow 1, Abschnitt Protokolle.","bad") }
    else { protMsg("Senden nicht möglich ("+esc(r)+"). Nutze „Word-Datei laden“ und lege sie von Hand ab, oder versuche es später erneut.","bad") }
  }).catch(function(e){prot.busy=false;protBtns();protMsg("Fehler: "+esc(e.message),"bad")});
}
function openProt(){
  $("protProj").textContent=S.project||"(kein Projekt)";
  $("protJson").value=store.get("bf_protdraft|"+S.project,"")||""; try{prot.sel=JSON.parse(store.get("bf_protsel|"+S.project,"[]"))}catch(e){prot.sel=[]} prot.sel=prot.sel.filter(function(id){return S.photos.some(function(p){return p.id===id&&!p.deleted})}); prot.data=null; $("protNr").value="";
  protTkInfo(); protMsg(""); protRenderInfo(); protRenderPhotos(); prot.ok=false; prot.seen=false; protBtns();
  $("protModal").hidden=false;
}
$("protBtn").addEventListener("click",function(){ if(!S.project){toast("Bitte zuerst ein Projekt wählen.");return} openProt() });
$("protClose").addEventListener("click",function(){$("protModal").hidden=true});
$("protCheck").addEventListener("click",protCheck);
$("protTk").addEventListener("change",function(){protChanged();protRenderInfo()});
$("protNr").addEventListener("input",protChanged);
$("protDl").addEventListener("click",protDownload);
$("protUp").addEventListener("click",protUpload);
$("protJson").addEventListener("input",function(){prot.ok=false;protChanged();store.set("bf_protdraft|"+S.project,$("protJson").value)});
$("protPhotos").addEventListener("click",function(e){
  var b=e.target.closest(".rt"); if(!b) return; var id=b.getAttribute("data-id"), i=prot.sel.indexOf(id);
  if(i>=0) prot.sel.splice(i,1); else prot.sel.push(id);
  store.set("bf_protsel|"+S.project,JSON.stringify(prot.sel));
  protRenderPhotos(); protRenderInfo(); protChanged();
});
$("protPaste").addEventListener("click",function(){
  if(!navigator.clipboard||!navigator.clipboard.readText){protMsg("Dein Browser erlaubt das Einfügen per Knopf nicht. Halte im Feld gedrückt und wähle „Einfügen“.","warn");return}
  navigator.clipboard.readText().then(function(t){$("protJson").value=t;protCheck()},function(){protMsg("Zugriff auf die Zwischenablage nicht erlaubt. Halte im Feld gedrückt und wähle „Einfügen“.","warn")});
});
$("protPrompt").addEventListener("click",function(){
  function ok(){protMsg("Copilot-Anweisung kopiert. In Copilot einfügen, darunter deine Notizen, senden, die Antwort hier einfügen.","ok")}
  if(navigator.clipboard&&navigator.clipboard.writeText) navigator.clipboard.writeText(PROT_PROMPT+tkPromptBlock(S.project)).then(ok,function(){$("protJson").value=PROT_PROMPT+tkPromptBlock(S.project);protMsg("Kopieren nicht erlaubt: Die Anweisung steht jetzt im Feld. Markieren und kopieren, danach das Feld leeren.","warn")});
  else {$("protJson").value=PROT_PROMPT+tkPromptBlock(S.project);protMsg("Die Anweisung steht im Feld. Markieren und kopieren, danach das Feld leeren.","warn")}
});

/* ---------- Vorschau (HTML-Darstellung derselben Daten wie die Word-Datei) ---------- */
function pvTable(head,rows,cls){
  return '<table class="pvt'+(cls||"")+'">'+(head?'<thead><tr>'+head.map(function(h){return '<th>'+esc(h)+'</th>'}).join("")+'</tr></thead>':"")+'<tbody>'+rows.map(function(r){
    return '<tr>'+r.map(function(c){ if(c&&typeof c==="object") return '<td'+(c.color?' style="color:#'+c.color+';font-weight:700"':"")+'>'+(c.html!=null?c.html:esc(c.t))+'</td>'; return '<td>'+esc(c)+'</td>' }).join("")+'</tr>';
  }).join("")+'</tbody></table>';
}
function protPreviewHtml(d,nr,project,imgs){
  var h='<h1>Baubesprechungsprotokoll</h1><div class="pvsub">'+esc((d.art||"Baubesprechung")+" · "+project)+'</div>';
  var info=[["Protokoll-Nr.",nr],["Projekt",project],["Art",d.art],["Datum",d.datum+(d.uhrzeit?", "+d.uhrzeit+" Uhr":"")],["Anlass",d.anlass],["Ort",[d.strasse,d.plz_ort].filter(Boolean).join(", ")],["Bauabschnitt",d.bauabschnitt],["Ansprechpartner",d.ansprechpartner],["Status",d.status]].filter(function(r){return r[1]});
  h+=pvTable(null,info.map(function(r){return [{t:r[0],color:"5F6B66"},r[1]]}),"lab");
  if(d.bautenstand) h+='<h2>Bautenstand</h2><p>'+esc(d.bautenstand).replace(/\n/g,"<br>")+'</p>';
  if(d.teilnehmer.length) h+='<h2>Teilnehmer</h2>'+pvTable(["Name","Firma","Funktion"],d.teilnehmer.map(function(t){return [t.name,t.firma,t.funktion]}));
  if(d.punkte.length) h+='<h2>Besprechungspunkte</h2>'+pvTable(["Nr.","Thema und Inhalt","Status","Verantwortlich","Bis","Abb."],d.punkte.map(function(p,i){
    return [String(i+1),{html:(p.thema?'<b>'+esc(p.thema)+'</b>':"")+(p.inhalt?'<div>'+esc(p.inhalt).replace(/\n/g,"<br>")+'</div>':"")},{t:p.status,color:protStatusColor(p.status)},p.verantwortlich,p.bis,p.abb];
  }));
  if(d.aufgaben.length) h+='<h2>Aufgaben</h2>'+pvTable(["Aufgabe","Wer","Bis","Status"],d.aufgaben.map(function(a){return [a.was,a.wer,a.bis,{t:a.status,color:protStatusColor(a.status)}]}));
  if(d.naechster_termin) h+='<h2>Nächster Termin</h2><p>'+esc(d.naechster_termin)+'</p>';
  if(d.verteiler.length) h+='<h2>Verteiler</h2><p>'+esc(d.verteiler.join(", "))+'</p>';
  if(imgs.length) h+='<h2>Fotodokumentation</h2><div class="pvimgs">'+imgs.map(function(im,i){return '<figure><img alt="Abb. '+(i+1)+'" src="'+im.url+'"><figcaption>Abb. '+(i+1)+(im.text?': '+esc(im.text):"")+'</figcaption></figure>'}).join("")+'</div>';
  h+='<div class="pvfoot">Protokoll '+esc(nr)+' · '+esc(project)+'</div>';
  return h;
}
function protPrevClose(){ $("protPrev").hidden=true; prot.urls.forEach(function(u){URL.revokeObjectURL(u)}); prot.urls=[]; $("protPrevBody").innerHTML="" }
function protPreview(){
  if(!prot.ok||!prot.data) return;
  prot.nr=pad(parseInt($("protNr").value,10)||1,3); $("protNr").value=prot.nr;
  var ps=prot.sel.map(function(id){return S.photos.filter(function(p){return p.id===id})[0]}).filter(Boolean);
  prot.urls.forEach(function(u){URL.revokeObjectURL(u)}); prot.urls=[];
  var imgs=ps.map(function(p,i){ var u=URL.createObjectURL(p.annBlob||p.blob); prot.urls.push(u); var cap=(prot.data.bilder[i]&&prot.data.bilder[i].text)||(p.loc+(p.note?", "+p.note:"")); return {url:u,text:cap} });
  var d=protDataOut();
  $("protPrevBody").innerHTML=protPreviewHtml(d,prot.nr,S.project,imgs);
  $("protPrevName").textContent=protFileName()+" · "+d.punkte.length+" Punkte, "+d.aufgaben.length+" Aufgaben, "+imgs.length+" Fotos";
  $("protPrev").hidden=false; $("protPrevScroll").scrollTop=0;
  prot.seen=true; protBtns();
}
$("protPrevBtn").addEventListener("click",protPreview);
$("protPrevClose").addEventListener("click",protPrevClose);
$("protPrevDl").addEventListener("click",protDownload);
$("protPrevUp").addEventListener("click",function(){protPrevClose();protUpload()});
