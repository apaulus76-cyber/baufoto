"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Baubesprechungsprotokoll aus Copilot-JSON als Word-Datei erzeugen und im Projektordner "Protokolle" ablegen */
var PROT_AREA="Protokolle";
var pf={t:[],p:[],a:[],dirty:false,fromForm:false};
var prot={floors:[],nr:"",data:null,sel:[],busy:false,blob:null,name:"",known:false,ok:false,seen:false,urls:[]};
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
  var d={}; ["projekt","art","datum","uhrzeit","anlass","strasse","plz_ort","bauabschnitt","ansprechpartner","status","bautenstand","naechster_termin","einwandsfrist"].forEach(function(k){d[k]=protStr(o[k])});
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
  return '<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><wp:extent cx="'+cx+'" cy="'+cy+'"/><wp:docPr id="'+id+'" name="'+xe(name)+'"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="'+id+'" name="'+xe(name)+'"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="'+rid+'"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="'+cx+'" cy="'+cy+'"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>';
}
function protStatusColor(s){s=(s||"").toLowerCase();return s==="erledigt"?"1D7A3E":(s==="offen"?"B3261E":"B4600A")}
/* Aufbau nach der Word-Vorlage des Nutzers (VORLAGE aus vorlage.js): Logo, Seitenleiste und Signatur stammen aus Kopfzeile bzw. Seitenleiste der Vorlage */
var TW=7106;
function vF(k,v){ return v }
function vTpl(xml,vals){ return xml.replace(/\{\{\s*(\w+)\s*\}\}/g,function(m,k){return xe(vals[k]==null?"":vals[k])}) }
function vRuns(text,rpr){
  return String(text==null?"":text).split("\n").map(function(l,i){return (i?'<w:r><w:br/></w:r>':"")+'<w:r><w:rPr>'+rpr+'</w:rPr><w:t xml:space="preserve">'+xe(l)+'</w:t></w:r>'}).join("");
}
function vP(text,ppr,rpr){ return '<w:p><w:pPr>'+ppr+'</w:pPr>'+(text===""?"":vRuns(text,rpr))+'</w:p>' }
var V_SP='<w:spacing w:after="10" w:line="260" w:lineRule="auto"/>', V_TXT='<w:color w:val="14202B"/>', V_GRAY='<w:color w:val="4A5866"/>';
var V_FH='<w:rFonts w:ascii="Cambria" w:eastAsia="Cambria" w:hAnsi="Cambria" w:cs="Cambria"/>';
function vH(t){ return vP(t,'<w:keepNext/><w:spacing w:before="300" w:after="100" w:line="260" w:lineRule="auto"/>',V_FH+'<w:b/><w:bCs/><w:color w:val="0A3556"/><w:sz w:val="30"/><w:szCs w:val="30"/>') }
var V_B='<w:tcBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="C9D1D9"/><w:left w:val="single" w:sz="4" w:space="0" w:color="C9D1D9"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="C9D1D9"/><w:right w:val="single" w:sz="4" w:space="0" w:color="C9D1D9"/></w:tcBorders>';
var V_TB='<w:tblBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="auto"/><w:left w:val="single" w:sz="4" w:space="0" w:color="auto"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="auto"/><w:right w:val="single" w:sz="4" w:space="0" w:color="auto"/><w:insideH w:val="single" w:sz="4" w:space="0" w:color="auto"/><w:insideV w:val="single" w:sz="4" w:space="0" w:color="auto"/></w:tblBorders>';
function vTable(widths,head,rows){
  var h='<w:tbl><w:tblPr><w:tblW w:w="'+TW+'" w:type="dxa"/>'+V_TB+'<w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="10" w:type="dxa"/><w:right w:w="10" w:type="dxa"/></w:tblCellMar><w:tblLook w:val="04A0" w:firstRow="1" w:lastRow="0" w:firstColumn="1" w:lastColumn="0" w:noHBand="0" w:noVBand="1"/></w:tblPr><w:tblGrid>'+widths.map(function(w){return '<w:gridCol w:w="'+w+'"/>'}).join("")+'</w:tblGrid>';
  function cell(w,txt,hd){ return '<w:tc><w:tcPr><w:tcW w:w="'+w+'" w:type="dxa"/>'+V_B+(hd?'<w:shd w:val="clear" w:color="auto" w:fill="EEF3F7"/>':"")+'<w:tcMar><w:top w:w="50" w:type="dxa"/><w:left w:w="90" w:type="dxa"/><w:bottom w:w="50" w:type="dxa"/><w:right w:w="90" w:type="dxa"/></w:tcMar></w:tcPr>'+vP(txt,'<w:spacing w:line="260" w:lineRule="auto"/>',(hd?'<w:b/><w:bCs/>':"")+V_TXT+'<w:sz w:val="19"/><w:szCs w:val="19"/>')+'</w:tc>' }
  h+='<w:tr><w:trPr><w:cantSplit/><w:tblHeader/></w:trPr>'+head.map(function(t,i){return cell(widths[i],t,1)}).join("")+'</w:tr>';
  rows.forEach(function(r){ h+='<w:tr><w:trPr><w:cantSplit/></w:trPr>'+r.map(function(t,i){return cell(widths[i],t,0)}).join("")+'</w:tr>' });
  return h+'</w:tbl><w:p><w:pPr><w:spacing w:after="0" w:line="120" w:lineRule="auto"/></w:pPr></w:p>';
}
function protPlus7(de){
  var m=/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(de||""); if(!m) return "";
  var d=new Date(+m[3],+m[2]-1,+m[1]+7); return pad(d.getDate(),2)+"."+pad(d.getMonth()+1,2)+"."+d.getFullYear();
}
function buildDocx(d,nr,project,imgs){
  var today=(function(){var t=new Date();return pad(t.getDate(),2)+"."+pad(t.getMonth()+1,2)+"."+t.getFullYear()})();
  var vals={projekt:project,strasse:d.strasse,plz_ort:d.plz_ort,bauabschnitt:d.bauabschnitt,datum:d.datum,uhrzeit:d.uhrzeit?d.uhrzeit+" Uhr":"",anlass:d.anlass,ansprechpartner:d.ansprechpartner,nummer:nr};
  var body="";
  body+=vP(d.art||"Baubesprechung",'<w:spacing w:after="40" w:line="260" w:lineRule="auto"/>','<w:b/><w:bCs/><w:color w:val="E2001A"/><w:sz w:val="19"/><w:szCs w:val="19"/>');
  body+=vP("Besprechungsprotokoll",'<w:spacing w:before="120" w:after="60" w:line="340" w:lineRule="auto"/>',V_FH+'<w:b/><w:bCs/><w:color w:val="14202B"/><w:sz w:val="56"/><w:szCs w:val="56"/>');
  body+=vP("Protokoll-Nr.: "+nr+"   ·   Erstellt am "+today+(d.status?"   ·   Status: "+d.status:""),'<w:pBdr><w:bottom w:val="single" w:sz="18" w:space="6" w:color="0069B2"/></w:pBdr><w:spacing w:after="60" w:line="260" w:lineRule="auto"/>',V_GRAY+'<w:sz w:val="20"/><w:szCs w:val="20"/>');
  if(d.teilnehmer.length) body+=vH("Teilnehmer")+vTable([2626,2723,1757],["Name","Firma / Abteilung","Funktion"],d.teilnehmer.map(function(t){return [t.name,t.firma,t.funktion]}));
  if(d.bautenstand) body+=vH("Bautenstand")+vP(d.bautenstand,V_SP,V_TXT);
  if(d.punkte.length){
    body+=vH("Besprechungspunkte");
    d.punkte.forEach(function(p,i){
      body+='<w:p><w:pPr><w:keepNext/><w:spacing w:before="120" w:after="20" w:line="260" w:lineRule="auto"/></w:pPr><w:r><w:rPr><w:b/><w:bCs/><w:color w:val="E2001A"/><w:sz w:val="23"/><w:szCs w:val="23"/></w:rPr><w:t xml:space="preserve">'+(i+1)+'  </w:t></w:r><w:r><w:rPr><w:b/><w:bCs/><w:color w:val="14202B"/><w:sz w:val="23"/><w:szCs w:val="23"/></w:rPr><w:t xml:space="preserve">'+xe(p.thema)+'</w:t></w:r>'+(p.status?'<w:r><w:rPr>'+V_GRAY+'<w:sz w:val="19"/><w:szCs w:val="19"/></w:rPr><w:t xml:space="preserve">   (Status: '+xe(p.status)+')</w:t></w:r>':"")+'</w:p>';
      if(p.inhalt) body+=vP(p.inhalt,V_SP,V_TXT);
      var meta=[]; if(p.verantwortlich) meta.push("Verantwortlich: "+p.verantwortlich); if(p.bis) meta.push("Bis: "+p.bis); if(p.abb) meta.push("Abb. "+p.abb);
      if(meta.length) body+=vP(meta.join("   ·   "),'<w:spacing w:after="60" w:line="260" w:lineRule="auto"/>',V_GRAY+'<w:sz w:val="19"/><w:szCs w:val="19"/>');
    });
  }
  if(d.aufgaben.length) body+=vH("Aufgabenliste")+vTable([476,3223,1358,1199,850],["Nr.","Was","Wer","Bis wann","Status"],d.aufgaben.map(function(a,i){return [String(i+1),a.was,a.wer,a.bis,a.status]}));
  var rels="",media=[];
  if(imgs.length){
    body+=vH("Bilder");
    var cw=[2252,177,2251,176,2250], mw=[2252,0,2251,0,2250], rows="";
    for(var i=0;i<imgs.length;i+=3){
      var r1="",r2="";
      [0,2,4].forEach(function(ci,k){
        var im=imgs[i+k], w=cw[ci];
        if(!im){ r1+='<w:tc><w:tcPr><w:tcW w:w="'+w+'" w:type="dxa"/></w:tcPr><w:p><w:pPr><w:keepNext/></w:pPr></w:p></w:tc>'; r2+='<w:tc><w:tcPr><w:tcW w:w="'+w+'" w:type="dxa"/></w:tcPr><w:p/></w:tc>'; }
        else {
          var maxW=w-40, maxH=2900, tw=Math.min(maxW,im.w*maxH/im.h), th=tw*im.h/im.w, rid="rIdI"+(i+k+1);
          rels+='<Relationship Id="'+rid+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/img'+(i+k+1)+'.jpg"/>';
          media.push({name:"word/media/img"+(i+k+1)+".jpg",data:im.bytes});
          r1+='<w:tc><w:tcPr><w:tcW w:w="'+w+'" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr><w:p><w:pPr><w:keepNext/><w:spacing w:line="260" w:lineRule="auto"/><w:jc w:val="center"/></w:pPr>'+wImg(rid,i+k+1,Math.round(tw*635),Math.round(th*635),"Abb. "+(i+k+1))+'</w:p></w:tc>';
          r2+='<w:tc><w:tcPr><w:tcW w:w="'+w+'" w:type="dxa"/><w:tcMar><w:top w:w="40" w:type="dxa"/></w:tcMar></w:tcPr>'+vP("Abb. "+(i+k+1)+(im.text?": "+im.text:""),'<w:spacing w:line="260" w:lineRule="auto"/><w:jc w:val="center"/>',V_GRAY+'<w:sz w:val="17"/><w:szCs w:val="17"/>')+'</w:tc>';
        }
        if(ci<4){ r1+='<w:tc><w:tcPr><w:tcW w:w="'+cw[ci+1]+'" w:type="dxa"/></w:tcPr><w:p><w:pPr><w:keepNext/></w:pPr></w:p></w:tc>'; r2+='<w:tc><w:tcPr><w:tcW w:w="'+cw[ci+1]+'" w:type="dxa"/></w:tcPr><w:p/></w:tc>'; }
      });
      rows+='<w:tr><w:trPr><w:cantSplit/></w:trPr>'+r1+'</w:tr><w:tr><w:trPr><w:cantSplit/></w:trPr>'+r2+'</w:tr>';
    }
    body+='<w:tbl><w:tblPr><w:tblW w:w="'+TW+'" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="10" w:type="dxa"/><w:right w:w="10" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>'+cw.map(function(w){return '<w:gridCol w:w="'+w+'"/>'}).join("")+'</w:tblGrid>'+rows+'</w:tbl><w:p><w:pPr><w:spacing w:after="0" w:line="120" w:lineRule="auto"/></w:pPr></w:p>';
  }
  if(d.naechster_termin||d.verteiler.length) body+=vH("Nächster Termin und Verteiler");
  if(d.naechster_termin) body+='<w:p><w:pPr><w:spacing w:after="30" w:line="260" w:lineRule="auto"/></w:pPr><w:r><w:rPr><w:b/><w:bCs/>'+V_TXT+'</w:rPr><w:t xml:space="preserve">Nächster Termin: </w:t></w:r><w:r><w:rPr>'+V_TXT+'</w:rPr><w:t xml:space="preserve">'+xe(d.naechster_termin)+'</w:t></w:r></w:p>';
  if(d.verteiler.length) body+='<w:p><w:pPr><w:spacing w:after="80" w:line="260" w:lineRule="auto"/></w:pPr><w:r><w:rPr><w:b/><w:bCs/>'+V_TXT+'</w:rPr><w:t xml:space="preserve">Verteiler: </w:t></w:r><w:r><w:rPr>'+V_TXT+'</w:rPr><w:t xml:space="preserve">'+xe(d.verteiler.join(", "))+'</w:t></w:r></w:p>';
  var ew=d.einwandsfrist||protPlus7(d.datum);
  if(ew) body+=vP("Einwände gegen dieses Protokoll bitte bis "+ew+" mitteilen, sonst gilt es als akzeptiert.",'<w:spacing w:line="260" w:lineRule="auto"/>','<w:i/><w:iCs/>'+V_GRAY+'<w:sz w:val="18"/><w:szCs w:val="18"/>');
  var doc=vTpl(VORLAGE.head,vals)+body+VORLAGE.sect+'</w:body></w:document>';
  var enc=new TextEncoder(), T=VORLAGE.text, files=[];
  var ct='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="png" ContentType="image/png"/><Default Extension="jpg" ContentType="image/jpeg"/><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/footnotes.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footnotes+xml"/><Override PartName="/word/endnotes.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.endnotes+xml"/><Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/><Override PartName="/word/header2.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/><Override PartName="/word/footer2.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/><Override PartName="/word/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/webSettings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.webSettings+xml"/><Override PartName="/word/fontTable.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.fontTable+xml"/></Types>';
  var rr='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>';
  var R="http://schemas.openxmlformats.org/officeDocument/2006/relationships/";
  var dr='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId2" Type="'+R+'numbering" Target="numbering.xml"/><Relationship Id="rId3" Type="'+R+'styles" Target="styles.xml"/><Relationship Id="rId4" Type="'+R+'settings" Target="settings.xml"/><Relationship Id="rId5" Type="'+R+'webSettings" Target="webSettings.xml"/><Relationship Id="rId6" Type="'+R+'footnotes" Target="footnotes.xml"/><Relationship Id="rId7" Type="'+R+'endnotes" Target="endnotes.xml"/><Relationship Id="rId8" Type="'+R+'header" Target="header1.xml"/><Relationship Id="rId9" Type="'+R+'footer" Target="footer1.xml"/><Relationship Id="rId10" Type="'+R+'header" Target="header2.xml"/><Relationship Id="rId11" Type="'+R+'footer" Target="footer2.xml"/><Relationship Id="rId12" Type="'+R+'fontTable" Target="fontTable.xml"/><Relationship Id="rId13" Type="'+R+'theme" Target="theme/theme1.xml"/>'+rels+'</Relationships>';
  files.push({name:"[Content_Types].xml",data:enc.encode(ct)},{name:"_rels/.rels",data:enc.encode(rr)},{name:"word/document.xml",data:enc.encode(doc)},{name:"word/_rels/document.xml.rels",data:enc.encode(dr)});
  Object.keys(T).forEach(function(n){ var t=T[n]; if(/footer\d\.xml$/.test(n)) t=vTpl(t,vals); files.push({name:n,data:enc.encode(t)}) });
  var bin=atob(VORLAGE.png), u=new Uint8Array(bin.length); for(var q=0;q<bin.length;q++) u[q]=bin.charCodeAt(q);
  files.push({name:"word/media/image1.png",data:u}); files=files.concat(media);
  var z=makeZip(files);
  return new Blob([z],{type:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"});
}

/* ---------- Dialog ---------- */
function protFileName(){return "P"+prot.nr+"_Baubesprechung_"+protIsoDate(prot.data.datum)+".docx"}
function protMsg(html,cls){$("protMsg").className="result"+(cls?" "+cls:""); $("protMsg").innerHTML=html; $("protMsg").hidden=!html}
/* Grundrisse des Projekts: wählbar wie Fotos, erscheinen als Abbildung im Protokoll */
function protItem(id){
  var p=S.photos.filter(function(x){return x.id===id&&!x.deleted})[0]; if(p) return {p:p};
  var f=prot.floors.filter(function(x){return x.id===id})[0]; return f?{fl:f}:null;
}
function protLoadFloors(){
  return openDB().then(function(){return dbAllS("floors")}).then(function(l){
    prot.floors=l.filter(function(f){return f.project===S.project&&f.walls&&f.walls.length}).sort(function(a,b){return a.name.localeCompare(b.name,"de",{numeric:true})}).map(function(f){
      var c=fvRenderFloor(f); return {id:"fl:"+f.id,name:f.name,f:f,thumb:c?scaledCanvas(c,360).toDataURL("image/jpeg",0.7):""};
    });
  }).catch(function(){prot.floors=[]});
}
function protFloorBlob(it){var c=fvRenderFloor(it.f); return c?canvasBlob(c,0.9):Promise.reject(new Error("Grundriss "+it.name+" ist leer."))}
function protRenderPhotos(){
  var ps=S.photos.filter(function(p){return p.project===S.project&&!p.deleted}).sort(function(a,b){return seq(a)-seq(b)});
  var fl=prot.floors.map(function(f){
    var i=prot.sel.indexOf(f.id);
    return '<button type="button" class="rt'+(i>=0?" sel":"")+'" data-id="'+f.id+'" aria-pressed="'+(i>=0)+'"><img alt="" src="'+f.thumb+'" style="background:#fff;object-fit:contain"><span class="nb">'+(i>=0?"Abb. "+(i+1)+" · ":"")+'Grundriss: '+esc(f.name)+'</span></button>';
  }).join("");
  $("protPhotos").innerHTML=(fl?'<div class="help" style="grid-column:1/-1;margin:0">Grundrisse aus diesem Projekt (antippen = ins Protokoll)</div>'+fl+(ps.length?'<div class="help" style="grid-column:1/-1;margin:6px 0 0">Fotos</div>':''):'')+(ps.length?ps.map(function(p){
    var i=prot.sel.indexOf(p.id);
    return '<button type="button" class="rt'+(i>=0?" sel":"")+'" data-id="'+p.id+'" aria-pressed="'+(i>=0)+'"><img alt="" src="'+(p.thumbAnn||p.thumb)+'"><span class="nb">'+(i>=0?"Abb. "+(i+1)+" · ":"")+esc(p.loc)+'</span></button>';
  }).join(""):(fl?'':'<div class="help">In diesem Projekt sind keine Fotos und keine Grundrisse auf dem Gerät.</div>'));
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
  el.textContent="Datei: "+protFileName()+" · "+prot.data.punkte.length+" Punkte, "+protDataOut().aufgaben.length+" Aufgaben, "+prot.sel.length+" Abbildungen";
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
  $("protUp").disabled=!(prot.ok&&online());
  $("protPrevUp").disabled=!(prot.ok&&online());
  $("protUpHint").hidden=!prot.ok||prot.seen;
}
function protChanged(){prot.blob=null;prot.seen=false;protBtns()}
function protCheck(){
  prot.blob=null; prot.ok=false; prot.seen=false; protBtns();
  var fromForm=false;
  if(pf.dirty||!$("protJson").value.trim()){ $("protJson").value=JSON.stringify(pfGet(),null,1); pf.dirty=false; fromForm=true }
  var o; try{o=protParse($("protJson").value)}catch(e){prot.data=null;protMsg(esc(e.message),"bad");protRenderInfo();return Promise.resolve()}
  prot.data=protNorm(o); store.set("bf_protdraft|"+S.project,$("protJson").value); if(!fromForm) pfSet(prot.data);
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
  var ps=prot.sel.map(protItem).filter(Boolean);
  return Promise.all(ps.map(function(it,i){
    var p=it.p, src=p?Promise.resolve(p.annBlob||p.blob):protFloorBlob(it.fl);
    return src.then(blobToImage).then(function(img){
      var c=scaledCanvas(img,it.fl?1500:1100);
      return canvasBlob(c,it.fl?0.88:0.78).then(function(b){return b.arrayBuffer()}).then(function(ab){
        var cap=(prot.data.bilder[i]&&prot.data.bilder[i].text)||(p?(p.loc+(p.note?", "+p.note:"")):("Grundriss "+it.fl.name));
        return {w:c.width,h:c.height,bytes:new Uint8Array(ab),text:cap};
      });
    });
  })).then(function(imgs){
    prot.name=protFileName(); prot.blob=buildDocx(protDataOut(),prot.nr,S.project,imgs); return prot.blob;
  });
}
function protDownload(){
  protBuild().then(function(b){return deliver(b,prot.name,b.type)}).then(function(){var c=tkFromProtocol(S.project,tkProtItems(prot.data,S.project),prot.name);protTkInfo();protMsg("Word-Datei „"+esc(prot.name)+"“ erstellt. Sie ist noch nicht in Teams abgelegt."+(c?" "+c+" Aufgabe(n) in die Aufgabenliste übernommen.":""),"ok")},function(e){protMsg("Fehler beim Erstellen: "+esc(e.message),"bad")});
}
function protUpload(){
  var cfg=getCfg(); if(!cfg){protMsg("Der Flow ist nicht eingerichtet (Einstellungen).","bad");return}
  if(prot.busy) return; prot.busy=true; $("protUp").disabled=true; $("protPrevUp").disabled=true; protMsg("Erstelle und sende …");
  protBuild().then(function(b){
    if(b.size>9500000) throw new Error("Das Protokoll ist zu groß ("+Math.round(b.size/1048576)+" MB). Wähle weniger Fotos.");
    return toB64(b).then(function(d){return sendFile(cfg,{project:projForFlow(S.project),location:"",filename:prot.name,data:d,area:PROT_AREA})});
  }).then(function(r){
    prot.busy=false; protBtns();
    if(r==="ok"){ var c=tkFromProtocol(S.project,prot.data.aufgaben,prot.name); protTkInfo(); protMsg("Abgelegt: <b>"+esc(S.project)+"/"+PROT_AREA+"/"+esc(prot.name)+"</b>"+(c?"<br>"+c+" Aufgabe(n) in die Aufgabenliste übernommen.":""),"ok"); store.set("bf_protdraft|"+S.project,""); pfAfterDone(); $("protNr").value=pad((parseInt(prot.nr,10)||0)+1,3); }
    else if(r==="dup"){ protMsg("Die Nummer "+esc(prot.nr)+" gibt es im Teams-Ordner schon. Es wurde nichts überschrieben. Tippe „Prüfen“, um die nächste freie Nummer zu holen.","warn") }
    else if(r==="nofolder"){ protMsg("Der Projektordner oder der Unterordner „"+PROT_AREA+"“ fehlt im Team. Es wurde nichts angelegt.","bad") }
    else if(r==="auth"){ protMsg("Der Flow lehnt den Schlüssel ab.","bad") }
    else if(r==="bad"){ protMsg("Der Flow hat die Datei abgelehnt (400). Hast du die Flow-Erweiterung für Protokolle eingebaut? Siehe Anleitung, Flow 1, Abschnitt Protokolle.","bad") }
    else { protMsg("Senden nicht möglich ("+esc(r)+"). Nutze „Word-Datei laden“ und lege sie von Hand ab, oder versuche es später erneut.","bad") }
  }).catch(function(e){prot.busy=false;protBtns();protMsg("Fehler: "+esc(e.message),"bad")});
}
function openProt(){
  $("protProj").textContent=S.project||"(kein Projekt)";
  $("protJson").value=store.get("bf_protdraft|"+S.project,"")||""; try{prot.sel=JSON.parse(store.get("bf_protsel|"+S.project,"[]"))}catch(e){prot.sel=[]} prot.sel=prot.sel.filter(function(id){return /^fl:/.test(id)||S.photos.some(function(p){return p.id===id&&!p.deleted})}); prot.data=null; $("protNr").value="";
  protTkInfo(); protMsg(""); protRenderInfo(); protRenderPhotos(); prot.ok=false; prot.seen=false; pfOpen(); protBtns();
  $("protModal").hidden=false;
  protLoadFloors().then(function(){ prot.sel=prot.sel.filter(function(id){return !/^fl:/.test(id)||prot.floors.some(function(f){return f.id===id})}); store.set("bf_protsel|"+S.project,JSON.stringify(prot.sel)); protRenderPhotos(); protRenderInfo() });
}
$("protBtn").addEventListener("click",function(){ if(!S.project){toast("Bitte zuerst ein Projekt wählen.");return} openProt() });
$("protClose").addEventListener("click",function(){$("protModal").hidden=true});
$("protCheck").addEventListener("click",protCheck);
$("protTk").addEventListener("change",function(){protChanged();protRenderInfo()});
$("protNr").addEventListener("input",protChanged);
$("protDl").addEventListener("click",protDownload);
$("protUp").addEventListener("click",function(){ if(!prot.seen){ protPreview(); return } protUpload() });   /* erst Vorschau zeigen, dort „In Teams ablegen“ */
$("protJson").addEventListener("input",function(){pf.dirty=false;prot.ok=false;protChanged();store.set("bf_protdraft|"+S.project,$("protJson").value)});
$("protPhotos").addEventListener("click",function(e){
  var b=e.target.closest(".rt"); if(!b) return; var id=b.getAttribute("data-id"), i=prot.sel.indexOf(id);
  if(i>=0) prot.sel.splice(i,1); else prot.sel.push(id);
  store.set("bf_protsel|"+S.project,JSON.stringify(prot.sel));
  protRenderPhotos(); protRenderInfo(); protChanged();
});
$("protPaste").addEventListener("click",function(){
  if(!navigator.clipboard||!navigator.clipboard.readText){protMsg("Dein Browser erlaubt das Einfügen per Knopf nicht. Halte im Feld gedrückt und wähle „Einfügen“.","warn");return}
  navigator.clipboard.readText().then(function(t){$("protJson").value=t;pf.dirty=false;protCheck()},function(){protMsg("Zugriff auf die Zwischenablage nicht erlaubt. Halte im Feld gedrückt und wähle „Einfügen“.","warn")});
});
$("protPrompt").addEventListener("click",function(){
  function ok(){protMsg("Copilot-Anweisung kopiert. In Copilot einfügen, darunter deine Notizen, senden, die Antwort hier einfügen.","ok")}
  if(navigator.clipboard&&navigator.clipboard.writeText) navigator.clipboard.writeText(PROT_PROMPT+tkPromptBlock(S.project)).then(ok,function(){$("protJson").value=PROT_PROMPT+tkPromptBlock(S.project);protMsg("Kopieren nicht erlaubt: Die Anweisung steht jetzt im Feld. Markieren und kopieren, danach das Feld leeren.","warn")});
  else {$("protJson").value=PROT_PROMPT+tkPromptBlock(S.project);protMsg("Die Anweisung steht im Feld. Markieren und kopieren, danach das Feld leeren.","warn")}
});

/* ---------- Vorschau (HTML-Darstellung derselben Daten wie die Word-Datei) ---------- */
function pvTable(head,rows,cls){
  return '<table class="pvt'+(cls||"")+'">'+(head?'<thead><tr>'+head.map(function(h){return '<th>'+esc(h)+'</th>'}).join("")+'</tr></thead>':"")+'<tbody>'+rows.map(function(r){
    return '<tr>'+r.map(function(c){ if(c&&typeof c==="object") return '<td>'+(c.html!=null?c.html:esc(c.t))+'</td>'; return '<td>'+esc(c)+'</td>' }).join("")+'</tr>';
  }).join("")+'</tbody></table>';
}
function pvLab(l,v){ return v?'<div class="pvl">'+esc(l)+'</div><div class="pvv">'+esc(v)+'</div>':"" }
/* Vorschau im Aufbau der Word-Vorlage: Seitenleiste (Logo, Projektdaten, Signatur) links, Inhalt rechts */
function protPreviewHtml(d,nr,project,imgs){
  var today=pfToday(), strasse=[d.strasse].filter(Boolean).join(""), side='<aside class="pvside"><img class="pvlogo" alt="Henry Schein Dental" src="data:image/png;base64,'+VORLAGE.png+'">'
   +'<div class="pvbl"><div class="pvl">PROJEKT</div><div class="pvv pvp">'+esc(project)+'</div>'
   +(d.strasse||d.plz_ort?'<div class="pvl">ADRESSE</div><div class="pvv">'+esc(d.strasse)+'<br>'+esc(d.plz_ort)+'</div>':"")
   +(d.bauabschnitt?'<div class="pvl">BAUABSCHNITT / STOCKWERK</div><div class="pvv">'+esc(d.bauabschnitt)+'</div>':"")
   +(d.datum?'<div class="pvl">DATUM</div><div class="pvv">'+esc(d.datum)+(d.uhrzeit?'<br>'+esc(d.uhrzeit)+' Uhr':"")+'</div>':"")
   +(d.anlass?'<div class="pvl">ANLASS</div><div class="pvv">'+esc(d.anlass)+'</div>':"")
   +(d.ansprechpartner?'<div class="pvl">ANSPRECHPARTNER VOR ORT</div><div class="pvv">'+esc(d.ansprechpartner)+'</div>':"")
   +'</div><div class="pvsg">'+(function(){ var p=bfProf(); function l(t,x){ return x?'<span>'+t+'</span> '+esc(x)+'<br>':"" }
      return '<b>'+esc(p.name||"Name fehlt (Mehr → Mein Profil)")+'</b><div class="pvsm">'+[p.rolle,p.firma,p.str,p.ort].filter(Boolean).map(esc).join("<br>")+'</div><div class="pvsm">'+l("MOBIL",p.mobil)+l("TEL.",p.tel)+l("MAIL",p.mail)+l("WEB",p.web)+'</div>' })()+'</div></aside>';
  var m='<div class="pvmain"><div class="pvart">'+esc(d.art||"Baubesprechung")+'</div><h1>Besprechungsprotokoll</h1><div class="pvmeta">Protokoll-Nr.: '+esc(nr)+' &nbsp;·&nbsp; Erstellt am '+esc(today)+(d.status?' &nbsp;·&nbsp; Status: '+esc(d.status):"")+'</div>';
  if(d.teilnehmer.length) m+='<h2>Teilnehmer</h2>'+pvTable(["Name","Firma / Abteilung","Funktion"],d.teilnehmer.map(function(t){return [t.name,t.firma,t.funktion]}));
  if(d.bautenstand) m+='<h2>Bautenstand</h2><p>'+esc(d.bautenstand).replace(/\n/g,"<br>")+'</p>';
  if(d.punkte.length){ m+='<h2>Besprechungspunkte</h2>'; d.punkte.forEach(function(p,i){
    var meta=[]; if(p.verantwortlich) meta.push("Verantwortlich: "+p.verantwortlich); if(p.bis) meta.push("Bis: "+p.bis); if(p.abb) meta.push("Abb. "+p.abb);
    m+='<div class="pvpt"><span class="pvn">'+(i+1)+'</span> <b>'+esc(p.thema)+'</b>'+(p.status?' <span class="pvst">(Status: '+esc(p.status)+')</span>':"")+'</div>'+(p.inhalt?'<p>'+esc(p.inhalt).replace(/\n/g,"<br>")+'</p>':"")+(meta.length?'<div class="pvmt">'+esc(meta.join("   ·   "))+'</div>':"");
  }) }
  if(d.aufgaben.length) m+='<h2>Aufgabenliste</h2>'+pvTable(["Nr.","Was","Wer","Bis wann","Status"],d.aufgaben.map(function(a,i){return [String(i+1),a.was,a.wer,a.bis,a.status]}));
  if(imgs.length) m+='<h2>Bilder</h2><div class="pvimgs">'+imgs.map(function(im,i){return '<figure><img alt="Abb. '+(i+1)+'" src="'+im.url+'"><figcaption>Abb. '+(i+1)+(im.text?': '+esc(im.text):"")+'</figcaption></figure>'}).join("")+'</div>';
  if(d.naechster_termin||d.verteiler.length) m+='<h2>Nächster Termin und Verteiler</h2>';
  if(d.naechster_termin) m+='<p><b>Nächster Termin:</b> '+esc(d.naechster_termin)+'</p>';
  if(d.verteiler.length) m+='<p><b>Verteiler:</b> '+esc(d.verteiler.join(", "))+'</p>';
  var ew=d.einwandsfrist||protPlus7(d.datum); if(ew) m+='<p class="pvew">Einwände gegen dieses Protokoll bitte bis '+esc(ew)+' mitteilen, sonst gilt es als akzeptiert.</p>';
  m+='<div class="pvfoot">'+esc(nr)+' · '+esc(project)+' &nbsp;&nbsp; Seite 1</div></div>';
  return '<div class="pvdoc">'+side+m+'</div>';
}
function protPrevClose(){ $("protPrev").hidden=true; prot.urls.forEach(function(u){URL.revokeObjectURL(u)}); prot.urls=[]; $("protPrevBody").innerHTML="" }
function protPreview(){
  if(!prot.ok||!prot.data) return;
  prot.nr=pad(parseInt($("protNr").value,10)||1,3); $("protNr").value=prot.nr;
  var ps=prot.sel.map(protItem).filter(Boolean);
  prot.urls.forEach(function(u){URL.revokeObjectURL(u)}); prot.urls=[];
  Promise.all(ps.map(function(it,i){
    var p=it.p; return (p?Promise.resolve(p.annBlob||p.blob):protFloorBlob(it.fl)).then(function(bl){
      var u=URL.createObjectURL(bl); prot.urls.push(u); var cap=(prot.data.bilder[i]&&prot.data.bilder[i].text)||(p?(p.loc+(p.note?", "+p.note:"")):("Grundriss "+it.fl.name)); return {url:u,text:cap};
    });
  })).then(function(imgs){
    var nTk=tkFromProtocol(S.project,tkProtItems(prot.data,S.project),prot.name||"protokoll",true);   // neue Aufgaben aus dem Protokoll sofort in die Aufgabenliste (vorhandene bleiben unverändert)
    if(nTk){ try{ protTkInfo(); tkBar(); if(typeof tkRender==="function") tkRender() }catch(e){} protMsg(nTk+" neue Aufgabe"+(nTk>1?"n":"")+" aus dem Protokoll in die Aufgabenliste übernommen.","ok") }
    var d=protDataOut();
    $("protPrevBody").innerHTML=protPreviewHtml(d,prot.nr,S.project,imgs);
    $("protPrevName").textContent=protFileName()+" · "+d.punkte.length+" Punkte, "+d.aufgaben.length+" Aufgaben, "+imgs.length+" Abbildungen";
    $("protPrev").hidden=false; $("protPrevScroll").scrollTop=0;
    prot.seen=true; protBtns();
  }).catch(function(e){protMsg("Vorschau nicht möglich: "+esc(e.message),"bad")});
}
$("protPrevBtn").addEventListener("click",protPreview);
$("protPrevClose").addEventListener("click",protPrevClose);
$("protPrevDl").addEventListener("click",protDownload);
$("protPrevUp").addEventListener("click",function(){protPrevClose();protUpload()});

/* ---------- Formular: Eingabe direkt statt Copilot (oder Copilot-Ergebnis vervollständigen) ---------- */
var PF_ART=["Baustellenbesuch","Meeting","Abnahme"], PF_ST=["offen","in Arbeit","erledigt"], PF_IDS={art:"pfArt",datum:"pfDatum",uhrzeit:"pfUhr",anlass:"pfAnlass",strasse:"pfStr",plz_ort:"pfPlz",bauabschnitt:"pfBA",ansprechpartner:"pfAP",status:"pfStatus",bautenstand:"pfBS",naechster_termin:"pfNT",einwandsfrist:"pfEW"};
function pfToday(){var d=new Date();return pad(d.getDate(),2)+"."+pad(d.getMonth()+1,2)+"."+d.getFullYear()}
function pfGet(){
  var o={projekt:S.project||""}; Object.keys(PF_IDS).forEach(function(k){o[k]=$(PF_IDS[k]).value.trim()});
  o.teilnehmer=pf.t.filter(function(x){return (x.name||"").trim()});
  o.punkte=pf.p.filter(function(x){return (x.thema||"").trim()||(x.inhalt||"").trim()});
  o.aufgaben=pf.a.filter(function(x){return (x.was||"").trim()});
  o.bilder=[]; o.verteiler=$("pfVT").value.split(/[,;\n]+/).map(function(x){return x.trim()}).filter(Boolean);
  return o;
}
function pfLast(){ try{return JSON.parse(store.get("bf_protlast|"+S.project,"{}"))||{}}catch(e){return {}} }
function pfDefaults(){
  var l=pfLast(), o={art:"Baustellenbesuch",datum:pfToday(),status:"Entwurf"};
  ["strasse","plz_ort","bauabschnitt","ansprechpartner"].forEach(function(k){o[k]=l[k]||""});
  o.teilnehmer=l.teilnehmer||[]; o.verteiler=l.verteiler||[]; return o;
}
function pfSet(d){
  d=d||{}; Object.keys(PF_IDS).forEach(function(k){ var el=$(PF_IDS[k]); var v=d[k]==null?"":String(d[k]); if(el.tagName==="SELECT"&&v&&![].some.call(el.options,function(op){return op.value===v})){ el.appendChild(new Option(v,v)) } el.value=v; if(el.tagName==="SELECT"&&!el.value) el.selectedIndex=0 });
  pf.t=(d.teilnehmer||[]).map(function(x){return {name:x.name||"",firma:x.firma||"",funktion:x.funktion||""}});
  pf.p=(d.punkte||[]).map(function(x){return {thema:x.thema||"",status:x.status||"offen",inhalt:x.inhalt||"",verantwortlich:x.verantwortlich||"",bis:x.bis||"",abb:x.abb||""}});
  pf.a=(d.aufgaben||[]).map(function(x){return {was:x.was||"",wer:x.wer||"",bis:x.bis||"",status:x.status||"offen"}});
  $("pfVT").value=(d.verteiler||[]).join(", ");
  pfRender(); pf.dirty=false; pfMarks();
  /* Bereiche mit Inhalt offen anzeigen, leere eingeklappt */
  try{ $("pfMoreT").open=pf.t.length>0&&pf.t.length<=3; $("pfMoreA").open=pf.a.length>0; $("pfMoreV").open=!!($("pfNT").value||"").trim() }catch(e){}
}
function pfSel(opts,v){ return opts.map(function(o){return '<option'+(o===v?" selected":"")+'>'+esc(o)+'</option>'}).join("")+(opts.indexOf(v)<0&&v?'<option selected>'+esc(v)+'</option>':"") }
function pfRender(){
  $("pfTeil").innerHTML=pf.t.map(function(x,i){return '<div class="pfrow" data-l="t" data-i="'+i+'"><input data-f="name" placeholder="Name" value="'+esc(x.name)+'"><input data-f="firma" placeholder="Firma" value="'+esc(x.firma)+'"><input data-f="funktion" placeholder="Funktion" value="'+esc(x.funktion)+'"><button type="button" class="small danger" data-del aria-label="Zeile entfernen">×</button></div>'}).join("");
  $("pfPunkte").innerHTML=pf.p.map(function(x,i){return '<div class="pfrow pfpunkt" data-l="p" data-i="'+i+'"><input data-f="thema" placeholder="Thema" value="'+esc(x.thema)+'"><select data-f="status" aria-label="Status">'+pfSel(PF_ST,x.status)+'</select><textarea data-f="inhalt" rows="2" placeholder="Inhalt / Beschluss">'+esc(x.inhalt)+'</textarea><input data-f="verantwortlich" placeholder="Verantwortlich" value="'+esc(x.verantwortlich)+'"><input data-f="bis" placeholder="Bis (TT.MM.JJJJ)" value="'+esc(x.bis)+'"><input data-f="abb" placeholder="Abb. (z. B. 1,2)" value="'+esc(x.abb)+'"><button type="button" class="small danger" data-del aria-label="Zeile entfernen">×</button></div>'}).join("");
  $("pfAufg").innerHTML=pf.a.map(function(x,i){return '<div class="pfrow" data-l="a" data-i="'+i+'"><input data-f="was" placeholder="Aufgabe" value="'+esc(x.was)+'"><input data-f="wer" placeholder="Wer" value="'+esc(x.wer)+'"><input data-f="bis" placeholder="Bis (TT.MM.JJJJ)" value="'+esc(x.bis)+'"><select data-f="status" aria-label="Status">'+pfSel(PF_ST,x.status)+'</select><button type="button" class="small danger" data-del aria-label="Zeile entfernen">×</button></div>'}).join("");
}
function pfSave(){ if(S.project){ store.set("bf_protform|"+S.project,JSON.stringify(pfGet())); var e=$("pfSt"); if(e){ var d=new Date(); e.textContent="Entwurf gesichert "+pad(d.getHours(),2)+":"+pad(d.getMinutes(),2) } pfMarks() } }
/* Pflichtangaben markieren, Zähler in den eingeklappten Bereichen */
function pfMarks(){
  try{
    var dt=$("pfDatum"), bs=$("pfBS"), okD=!!protIsoDate((dt.value||"").trim()), okB=!!(bs.value||"").trim()||pf.p.some(function(p){return (p.thema||p.inhalt||"").trim()});
    dt.classList.toggle("pfmiss",!okD); bs.classList.toggle("pfmiss",!okB);
    [].forEach.call(document.querySelectorAll("#pfBox .pfn"),function(x){ var n=$(x.getAttribute("data-n")).children.length; x.textContent=n?"("+n+")":"" });
  }catch(e){}
}
function pfTouched(){ pf.dirty=true; pf.fromForm=true; prot.ok=false; protChanged(); pfSave() }
function pfOpen(){
  var raw=store.get("bf_protform|"+S.project,""), d=null;
  try{ d=raw?JSON.parse(raw):null }catch(e){ d=null }
  if(!d){ var dr=store.get("bf_protdraft|"+S.project,""); if(dr){ try{ d=protNorm(protParse(dr)) }catch(e){ d=null } } }
  pfSet(d||pfDefaults()); pf.dirty=false; pf.fromForm=false;
  /* Einsatzadresse und Ansprechpartner stehen schon beim Projekt: leere Felder damit füllen */
  try{ var kd=pjGet(S.project).kd||{};
    if(!$("pfStr").value&&!$("pfPlz").value){ $("pfStr").value=kd.s||""; $("pfPlz").value=kd.o||"" }
    if(!$("pfAP").value) $("pfAP").value=kd.ap||"" }catch(e){}
  $("protCopD").open=!!$("protJson").value.trim()&&!d;
}
function pfAfterDone(){
  var o=pfGet(); store.set("bf_protlast|"+S.project,JSON.stringify({strasse:o.strasse,plz_ort:o.plz_ort,bauabschnitt:o.bauabschnitt,ansprechpartner:o.ansprechpartner,teilnehmer:o.teilnehmer,verteiler:o.verteiler}));
  store.set("bf_protform|"+S.project,""); pfSet(pfDefaults());
}
$("pfBox").addEventListener("input",function(e){
  var el=e.target, row=el.closest(".pfrow");
  if(row&&el.getAttribute("data-f")){ pf[row.getAttribute("data-l")][+row.getAttribute("data-i")][el.getAttribute("data-f")]=el.value }
  pfTouched();
});
$("pfBox").addEventListener("change",function(e){ var el=e.target, row=el.closest(".pfrow"); if(row&&el.getAttribute("data-f")){ pf[row.getAttribute("data-l")][+row.getAttribute("data-i")][el.getAttribute("data-f")]=el.value } pfTouched() });
$("pfBox").addEventListener("click",function(e){
  var add=e.target.closest("[data-add]"), del=e.target.closest("[data-del]");
  if(add){ var k=add.getAttribute("data-add"); pf[k].push(k==="t"?{name:"",firma:"",funktion:""}:k==="p"?{thema:"",status:"offen",inhalt:"",verantwortlich:"",bis:"",abb:""}:{was:"",wer:"",bis:"",status:"offen"}); pfRender(); pfTouched(); var rows=$("pfBox").querySelectorAll('.pfrow[data-l="'+k+'"]'); var last=rows[rows.length-1]; if(last){ var f=last.querySelector("input,textarea"); if(f) f.focus() } return }
  if(del){ var row=del.closest(".pfrow"); pf[row.getAttribute("data-l")].splice(+row.getAttribute("data-i"),1); pfRender(); pfTouched() }
});
$("pfClear").addEventListener("click",function(){
  var b=$("pfClear"); if(b.getAttribute("data-sure")!=="1"){ b.setAttribute("data-sure","1"); b.textContent="Wirklich leeren?"; setTimeout(function(){b.removeAttribute("data-sure");b.textContent="Formular leeren"},4000); return }
  b.removeAttribute("data-sure"); b.textContent="Formular leeren"; pfSet(pfDefaults()); $("protJson").value=""; store.set("bf_protdraft|"+S.project,""); store.set("bf_protform|"+S.project,""); prot.ok=false; protChanged(); protMsg("");
});

/* ---------- Notiz-Text ins Formular sortieren (einfache Regeln, kein Copilot noetig) ---------- */
function pfDate(t){
  var m=/(\d{1,2})\.(\d{1,2})\.(\d{4}|\d{2})?/.exec(t||""); if(!m) return "";
  var y=m[3]?(m[3].length===2?"20"+m[3]:m[3]):String(new Date().getFullYear());
  return pad(+m[1],2)+"."+pad(+m[2],2)+"."+y;
}
function pfTakeMeta(t){   // Wer / Bis / Status aus einer Zeile herausloesen
  var o={wer:"",bis:"",status:"offen",text:t};
  var m=/\bbis\s+(?:zum\s+)?(\d{1,2}\.\d{1,2}\.(?:\d{4}|\d{2})?)/i.exec(o.text); if(m){ o.bis=pfDate(m[1]); o.text=o.text.replace(m[0],"") }
  m=/\bwer\s*:\s*([^,;()]+)/i.exec(o.text); if(m){ o.wer=m[1].trim(); o.text=o.text.replace(m[0],"") }
  else if((m=/@([A-Za-zÄÖÜäöüß][\wÄÖÜäöüß.-]*)/.exec(o.text))){ o.wer=m[1]; o.text=o.text.replace(m[0],"") }
  else if((m=/\(([^()]{2,40})\)\s*$/.exec(o.text))&&!/status/i.test(m[1])){ o.wer=m[1].trim(); o.text=o.text.replace(m[0],"") }
  if(/\b(erledigt|fertig)\b|[✓✔]/i.test(o.text)){ o.status="erledigt"; o.text=o.text.replace(/\b(erledigt|fertig)\b|[✓✔]/ig,"") }
  else if(/in arbeit/i.test(o.text)){ o.status="in Arbeit"; o.text=o.text.replace(/in arbeit/ig,"") }
  o.text=o.text.replace(/\s{2,}/g," ").replace(/[\s,;–-]+$/,"").trim(); return o;
}
function pfParseText(txt){
  var d={art:"",datum:"",uhrzeit:"",anlass:"",strasse:"",plz_ort:"",bauabschnitt:"",ansprechpartner:"",bautenstand:"",naechster_termin:"",einwandsfrist:"",teilnehmer:[],punkte:[],aufgaben:[],verteiler:[]};
  var sec="", LAB={datum:"datum",uhrzeit:"uhrzeit",zeit:"uhrzeit",anlass:"anlass",thema:"anlass",ort:"ort",adresse:"ort",straße:"strasse",strasse:"strasse",plz:"plz_ort",bauabschnitt:"bauabschnitt",stockwerk:"bauabschnitt",geschoss:"bauabschnitt",ansprechpartner:"ansprechpartner","ansprechpartner vor ort":"ansprechpartner",teilnehmer:"teilnehmer",anwesend:"teilnehmer",bautenstand:"bautenstand",stand:"bautenstand",aufgabe:"aufgabe",aufgaben:"aufgaben",todo:"aufgabe","to-do":"aufgabe",punkt:"punkt",punkte:"punkte",besprechungspunkte:"punkte",verteiler:"verteiler","nächster termin":"naechster_termin","naechster termin":"naechster_termin","nächste besprechung":"naechster_termin",art:"art",einwandsfrist:"einwandsfrist"};
  function addAufgabe(t){ var o=pfTakeMeta(t); if(o.text) d.aufgaben.push({was:o.text,wer:o.wer,bis:o.bis,status:o.status}) }
  function addPunkt(t){ var o=pfTakeMeta(t), i=o.text.search(/\s*[:–]\s+|:\s*/), th=o.text, inh="";
    if(i>0&&i<=70){ th=o.text.slice(0,i).trim(); inh=o.text.slice(i).replace(/^\s*[:–]\s*/,"").trim() } else if(th.length>70){ inh=th; th=th.slice(0,60).replace(/\s+\S*$/,"")+" …" }
    if(th||inh) d.punkte.push({thema:th,status:o.status,inhalt:inh,verantwortlich:o.wer,bis:o.bis,abb:""}) }
  function addPerson(t){ t=t.trim(); if(!t) return; var m=/^(.+?)\s*[\(,–-]\s*([^()]+?)\)?$/.exec(t); d.teilnehmer.push(m?{name:m[1].trim(),firma:m[2].trim(),funktion:""}:{name:t,firma:"",funktion:""}) }
  String(txt||"").split(/\r?\n/).forEach(function(line){
    var raw=line.replace(/\s+$/,""); if(!raw.trim()||/^\[Seite \d+\]$/.test(raw.trim())) return;
    var bm=/^\s*(?:[-–•*·]|\d+[.)])\s+(.*)$/.exec(raw), lm=bm?null:/^\s*([A-Za-zÄÖÜäöüß .\/-]{2,30}?)\s*:\s*(.*)$/.exec(raw), key=lm?LAB[lm[1].trim().toLowerCase()]:null;
    if(lm&&key){
      var v=lm[2].trim();
      if(key==="ort"){ var pm=/^(.*?),?\s*(\d{5}\s+.+)$/.exec(v); if(pm){ if(!d.strasse) d.strasse=pm[1].trim(); d.plz_ort=pm[2].trim() } else if(!d.strasse) d.strasse=v; sec=""; return }
      if(key==="aufgabe"){ if(v) addAufgabe(v); sec=v?"":"aufgaben"; return }
      if(key==="punkt"){ if(v) addPunkt(v); sec=v?"":"punkte"; return }
      if(key==="teilnehmer"){ sec=v?"":"teilnehmer"; v.split(/[;,]\s*(?![^()]*\))/).forEach(addPerson); return }
      if(key==="verteiler"){ sec=v?"":"verteiler"; v.split(/[;,]\s*/).forEach(function(x){ if(x.trim()) d.verteiler.push(x.trim()) }); return }
      if(key==="aufgaben"||key==="punkte"){ sec=v?"":key; if(v) (key==="aufgaben"?addAufgabe:addPunkt)(v); return }
      if(key==="bautenstand"){ sec="bautenstand"; if(v) d.bautenstand=v; return }
      if(key==="datum"){ d.datum=pfDate(v)||d.datum; sec=""; return }
      if(key==="art"){ var a=PF_ART.filter(function(x){return x.toLowerCase()===v.toLowerCase()})[0]; if(a) d.art=a; sec=""; return }
      if(key==="einwandsfrist"){ d.einwandsfrist=pfDate(v); sec=""; return }
      if(v) d[key]=v; sec=""; return;
    }
    if(bm){
      var t=bm[1].trim();
      if(sec==="aufgaben") addAufgabe(t); else if(sec==="teilnehmer") addPerson(t); else if(sec==="verteiler") d.verteiler.push(t);
      else if(sec==="bautenstand") d.bautenstand+=(d.bautenstand?"\n":"")+t; else addPunkt(t);
      return;
    }
    if(sec==="bautenstand"||!sec) d.bautenstand+=(d.bautenstand?"\n":"")+raw.trim();
    else if(sec==="punkte") addPunkt(raw.trim()); else if(sec==="aufgaben") addAufgabe(raw.trim());
  });
  return d;
}
function pfImportText(txt){
  var cur; try{ cur=JSON.parse(store.get("bf_protform|"+S.project,"")||"null") }catch(e){ cur=null }
  cur=cur||pfDefaults(); var n=pfParseText(txt), c={punkte:0,aufgaben:0,teilnehmer:0};
  ["art","datum","uhrzeit","anlass","strasse","plz_ort","bauabschnitt","ansprechpartner","naechster_termin","einwandsfrist"].forEach(function(k){ if(n[k]&&(!cur[k]||(k==="datum"&&cur[k]===pfToday()))) cur[k]=n[k] });
  if(n.bautenstand) cur.bautenstand=(cur.bautenstand?cur.bautenstand+"\n":"")+n.bautenstand;
  cur.punkte=cur.punkte||[]; cur.aufgaben=cur.aufgaben||[]; cur.teilnehmer=cur.teilnehmer||[]; cur.verteiler=cur.verteiler||[];
  n.punkte.forEach(function(p){ if(!cur.punkte.some(function(x){return x.thema===p.thema&&x.inhalt===p.inhalt})){ cur.punkte.push(p); c.punkte++ } });
  n.aufgaben.forEach(function(a){ if(!cur.aufgaben.some(function(x){return x.was===a.was})){ cur.aufgaben.push(a); c.aufgaben++ } });
  n.teilnehmer.forEach(function(t){ if(!cur.teilnehmer.some(function(x){return (x.name||"").toLowerCase()===t.name.toLowerCase()})){ cur.teilnehmer.push(t); c.teilnehmer++ } });
  n.verteiler.forEach(function(v){ if(cur.verteiler.indexOf(v)<0) cur.verteiler.push(v) });
  cur.projekt=S.project; store.set("bf_protform|"+S.project,JSON.stringify(cur)); store.set("bf_protdraft|"+S.project,"");
  return c;
}
