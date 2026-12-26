"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Word-Formulare (IT, CAD/CAM, Röntgen) für die Abteilungen und Abgleich des Rücklaufs.
   Das Formular ist eine normale .docx mit Ausfüllfeldern (Inhaltssteuerelemente). In der Datei steht, welche Werte BauLog beim Erstellen kannte.
   Kommt die Datei zurück, vergleicht BauLog: neu ausgefüllt, geändert, oder in BauLog zwischenzeitlich anders (Konflikt). Übernommen wird nur, was du ankreuzt. */
var IF_FORMS={it:{t:"IT und Netzwerk",dv:1},cc:{t:"CAD/CAM",dv:0},rx:{t:"Röntgen",dv:0}};
var IF_PLEASE="(bitte wählen)";
function ifBlocks(kind){
  var b=[];
  if(kind==="it") b=IT_SPEC.it.slice();
  else if(kind==="cc") b=IT_SPEC.cc.concat(IT_SPEC.it.filter(function(x){return x.pc}));
  else if(kind==="rx") b=IT_SPEC.rx.slice();
  return b;
}
function ifDevKeys(ids){ var k=[]; ids.forEach(function(id){ [["n","Gerät","t"],["r","Raum","t"],["h","Hostname","t"],["ip","IP-Adresse","t"],["md","Modus","sel"],["mac","MAC-Adresse","t"],["po","Dose / Switch-Port","t"]].forEach(function(c){ k.push({k:"dev."+id+"."+c[0],l:c[1],t:c[2]==="sel"?"sel":"",o:c[2]==="sel"?["","DHCP","DHCP-Reservierung","statisch"]:null,dv:id,dc:c[0]}) }) }); return k }
/* alle Felder eines Formulars, flach (für Erstellen und Vergleich) */
function ifFields(kind,devIds){
  var a=[];
  ifBlocks(kind).forEach(function(blk){
    blk.r.forEach(function(f){
      if(f.c){ a.push({k:f.c+".d",l:f.l+" (erledigt)",t:"chk"},{k:f.c+".w",l:f.l+" (wer)"},{k:f.c+".b",l:f.l+" (bis)",t:"date"}); return }
      var cols=blk.rows?IT_ROWCOLS[blk.rows]:blk.pc?IT_ROWCOLS.pc:null;
      if(cols){ cols.forEach(function(c){ a.push({k:f.k+"."+c[0],l:f.l+" – "+c[1],t:c[2]||"",o:c[3]||null}) }); return }
      a.push({k:f.k,l:f.l,t:f.t||"",o:f.o||null});
    });
  });
  if(IF_FORMS[kind].dv) a=a.concat(ifDevKeys(devIds||[]));
  return a;
}
function ifX(s){ return String(s==null?"":s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;") }
function ifIsoDe(v){ var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v||""); return m?m[3]+"."+m[2]+"."+m[1]:(v||"") }
function ifDeIso(v){ v=String(v||"").trim(); var m=/^(\d{1,2})\.(\d{1,2})\.(\d{2}|\d{4})$/.exec(v); if(!m) return v; var y=m[3].length===2?"20"+m[3]:m[3]; return y+"-"+("0"+m[2]).slice(-2)+"-"+("0"+m[1]).slice(-2) }
var IF_ID=100;
function ifRuns(txt,rpr){
  var parts=String(txt).split("\n"), o="";
  parts.forEach(function(p,i){ if(i) o+="<w:r>"+(rpr||"")+"<w:br/></w:r>"; o+='<w:r>'+(rpr||"")+'<w:t xml:space="preserve">'+ifX(p)+'</w:t></w:r>' });
  return o;
}
function ifSdt(f,val){
  var id=IF_ID++, head='<w:alias w:val="'+ifX(f.l.slice(0,60))+'"/><w:tag w:val="'+ifX(f.k)+'"/><w:id w:val="'+id+'"/>';
  if(f.t==="chk"){
    var on=!!val;
    return '<w:sdt><w:sdtPr>'+head+'<w14:checkbox><w14:checked w14:val="'+(on?1:0)+'"/><w14:checkedState w14:val="2612" w14:font="MS Gothic"/><w14:uncheckedState w14:val="2610" w14:font="MS Gothic"/></w14:checkbox></w:sdtPr><w:sdtContent><w:r><w:rPr><w:rFonts w:ascii="MS Gothic" w:eastAsia="MS Gothic" w:hAnsi="MS Gothic" w:hint="eastAsia"/></w:rPr><w:t>'+(on?"☒":"☐")+'</w:t></w:r></w:sdtContent></w:sdt>';
  }
  if(f.t==="sel"&&f.o){
    var items=f.o.filter(Boolean); items.unshift(IF_PLEASE);
    return '<w:sdt><w:sdtPr>'+head+'<w:dropDownList>'+items.map(function(o){return '<w:listItem w:displayText="'+ifX(o)+'" w:value="'+ifX(o)+'"/>'}).join("")+'</w:dropDownList></w:sdtPr><w:sdtContent>'+ifRuns(val||IF_PLEASE)+'</w:sdtContent></w:sdt>';
  }
  var shown=f.t==="date"?ifIsoDe(val):val;
  return '<w:sdt><w:sdtPr>'+head+'<w:text'+(f.t==="area"?' w:multiLine="1"':'')+'/></w:sdtPr><w:sdtContent>'+ifRuns(shown||" ")+'</w:sdtContent></w:sdt>';
}
var IF_BORDER='<w:tblBorders><w:top w:val="single" w:sz="4" w:color="B8C2CC"/><w:left w:val="single" w:sz="4" w:color="B8C2CC"/><w:bottom w:val="single" w:sz="4" w:color="B8C2CC"/><w:right w:val="single" w:sz="4" w:color="B8C2CC"/><w:insideH w:val="single" w:sz="4" w:color="B8C2CC"/><w:insideV w:val="single" w:sz="4" w:color="B8C2CC"/></w:tblBorders>';
function ifCell(w,inner,shade,bold,color){
  var rpr=(bold||color)?'<w:rPr>'+(bold?'<w:b/>':'')+(color?'<w:color w:val="'+color+'"/>':'')+'</w:rPr>':'';
  return '<w:tc><w:tcPr><w:tcW w:w="'+w+'" w:type="pct"/>'+(shade?'<w:shd w:val="clear" w:color="auto" w:fill="'+shade+'"/>':'')+'</w:tcPr><w:p><w:pPr><w:spacing w:before="40" w:after="40"/></w:pPr>'+inner+'</w:p></w:tc>';
}
function ifTxt(t,bold,color,sz){ return '<w:r><w:rPr>'+(bold?'<w:b/>':'')+(color?'<w:color w:val="'+color+'"/>':'')+(sz?'<w:sz w:val="'+sz+'"/>':'')+'</w:rPr><w:t xml:space="preserve">'+ifX(t)+'</w:t></w:r>' }
function ifTable(rows){ return '<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/>'+IF_BORDER+'<w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr>'+rows.join("")+'</w:tbl><w:p><w:pPr><w:spacing w:after="60"/></w:pPr></w:p>' }
function ifRow(cells,hdr){ return '<w:tr>'+(hdr?'<w:trPr><w:tblHeader/></w:trPr>':'')+cells.join("")+'</w:tr>' }
var IF_Y="FFF8D6", IF_H="12395B", IF_G="EEF2F6";
function ifHeading(t){ return '<w:p><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="80"/></w:pPr>'+ifTxt(t,true,IF_H,26)+'</w:p>' }
function ifBody(pr,kind,ts,devIds,vals){
  IF_ID=100; var f=IF_FORMS[kind], b='';
  b+='<w:p><w:pPr><w:spacing w:after="40"/></w:pPr>'+ifTxt("Formular "+f.t,true,IF_H,36)+'</w:p>';
  b+='<w:p><w:pPr><w:spacing w:after="120"/></w:pPr>'+ifTxt("Projekt: "+pr+(vals["it.kd"]?"  ·  Kd.-Nr. "+vals["it.kd"]:"")+"  ·  Stand "+new Date(ts).toLocaleDateString("de-DE"),false,"555555",20)+'</w:p>';
  b+='<w:p><w:pPr><w:pBdr><w:left w:val="single" w:sz="24" w:space="6" w:color="'+IF_H+'"/></w:pBdr><w:spacing w:after="160"/></w:pPr>'+ifTxt("Bitte die gelb hinterlegten Felder ausfüllen oder prüfen und die Datei an "+(bfProf().name||"den Absender")+(bfProf().mail?" ("+bfProf().mail+")":"")+" zurücksenden. Keine Passwörter oder Zugangsdaten eintragen. Feldnamen und Struktur bitte nicht ändern, damit die Angaben automatisch übernommen werden können. Datum als TT.MM.JJJJ.",false,"333333",20)+'</w:p>';
  ifBlocks(kind).forEach(function(blk){
    b+=ifHeading(blk.h);
    if(blk.hint) b+='<w:p><w:pPr><w:spacing w:after="60"/></w:pPr>'+ifTxt(blk.hint,false,"666666",18)+'</w:p>';
    var rows=[], cols=blk.rows?IT_ROWCOLS[blk.rows]:blk.pc?IT_ROWCOLS.pc:null;
    if(blk.r[0]&&blk.r[0].c){
      rows.push(ifRow([ifCell(8,ifTxt("erl.",true,"FFFFFF"),IF_H),ifCell(54,ifTxt("Aufgabe",true,"FFFFFF"),IF_H),ifCell(20,ifTxt("wer",true,"FFFFFF"),IF_H),ifCell(18,ifTxt("bis (TT.MM.JJJJ)",true,"FFFFFF"),IF_H)],1));
      blk.r.forEach(function(r){ rows.push(ifRow([ifCell(8,ifSdt({k:r.c+".d",l:r.l,t:"chk"},vals[r.c+".d"]),IF_Y),ifCell(54,ifTxt(r.l)),ifCell(20,ifSdt({k:r.c+".w",l:r.l+" (wer)"},vals[r.c+".w"]),IF_Y),ifCell(18,ifSdt({k:r.c+".b",l:r.l+" (bis)",t:"date"},vals[r.c+".b"]),IF_Y)])) });
    } else if(cols){
      var w0=24, wc=Math.floor((100-w0)/cols.length);
      rows.push(ifRow([ifCell(w0,ifTxt("Position",true,"FFFFFF"),IF_H)].concat(cols.map(function(c){ return ifCell(wc,ifTxt(c[1],true,"FFFFFF"),IF_H) })),1));
      blk.r.forEach(function(r){ rows.push(ifRow([ifCell(w0,ifTxt(r.l,true)+(r.ref?ifTxt("  "+r.ref,false,"777777",16):""),IF_G)].concat(cols.map(function(c){ return ifCell(wc,ifSdt({k:r.k+"."+c[0],l:r.l+" – "+c[1],t:c[2]||"",o:c[3]||null},vals[r.k+"."+c[0]]),IF_Y) }))) ) });
    } else {
      blk.r.forEach(function(r){ rows.push(ifRow([ifCell(40,ifTxt(r.l+(r.req?" *":""),true),IF_G),ifCell(60,ifSdt({k:r.k,l:r.l,t:r.t||"",o:r.o||null},vals[r.k]),IF_Y)])) });
    }
    b+=ifTable(rows);
  });
  if(f.dv){
    b+=ifHeading("Geräte und IP-Adressen (statische IP / DHCP-Reservierung)");
    var cols2=[["n","Gerät",20],["r","Raum",12],["h","Hostname",14],["ip","IP-Adresse",14],["md","Modus",14],["mac","MAC-Adresse",14],["po","Dose / Port",12]], rows2=[ifRow(cols2.map(function(c){ return ifCell(c[2],ifTxt(c[1],true,"FFFFFF"),IF_H) }),1)];
    devIds.forEach(function(id){ rows2.push(ifRow(cols2.map(function(c){ return ifCell(c[2],ifSdt({k:"dev."+id+"."+c[0],l:"Gerät "+c[1],t:c[0]==="md"?"sel":"",o:c[0]==="md"?["","DHCP","DHCP-Reservierung","statisch"]:null},vals["dev."+id+"."+c[0]]),IF_Y) }))) });
    b+=ifTable(rows2);
  }
  return b;
}
function ifDocXml(pr,kind,ts,devIds,vals){
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml" xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" mc:Ignorable="w14"><w:body>'+ifBody(pr,kind,ts,devIds,vals)+
   '<w:sectPr><w:footerReference w:type="default" r:id="rId3"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1000" w:right="850" w:bottom="1000" w:left="850" w:header="500" w:footer="500" w:gutter="0"/></w:sectPr></w:body></w:document>';
}
function ifBuild(pr,kind){
  var ts=Date.now(), devIds=itDevs().map(function(d){return d.id}), blanks=[]; for(var i=1;i<=6;i++) blanks.push("new"+i);
  var ids=IF_FORMS[kind].dv?devIds.concat(blanks):[], flds=ifFields(kind,ids), vals={}, base={};
  flds.forEach(function(f){ var v=itV(f.k); vals[f.k]=v; if(v) base[f.k]=v });
  vals["it.kd"]=itV("it.kd");
  var meta=JSON.stringify({v:1,pr:pr,kind:kind,ts:ts,b:base});
  var files=[
   {name:"[Content_Types].xml",data:u8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/><Override PartName="/docProps/custom.xml" ContentType="application/vnd.openxmlformats-officedocument.custom-properties+xml"/></Types>')},
   {name:"_rels/.rels",data:u8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/custom-properties" Target="docProps/custom.xml"/></Relationships>')},
   {name:"word/_rels/document.xml.rels",data:u8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/></Relationships>')},
   {name:"word/styles.xml",data:u8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/><w:sz w:val="20"/><w:szCs w:val="20"/><w:lang w:val="de-DE"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>')},
   {name:"word/footer1.xml",data:u8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="777777"/></w:rPr><w:t xml:space="preserve">'+ifX("BauLog · "+pr+" · "+IF_FORMS[kind].t+" · vertraulich · Seite ")+'</w:t></w:r><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="777777"/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:rPr><w:sz w:val="16"/></w:rPr><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:rPr><w:sz w:val="16"/></w:rPr><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>')},
   {name:"docProps/custom.xml",data:new TextEncoder().encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/custom-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><property fmtid="{D5CDD505-2E9C-101B-9397-08002B2CF9AE}" pid="2" name="BauLogForm"><vt:lpwstr>'+ifX(meta)+'</vt:lpwstr></property></Properties>')},
   {name:"word/document.xml",data:new TextEncoder().encode(ifDocXml(pr,kind,ts,ids,vals))}
  ];
  var blob=makeZip(files);
  return new Blob([blob],{type:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"});
}
/* ---------- Lesen ---------- */
function ifInflate(u8a){
  if(typeof DecompressionStream==="undefined") return Promise.reject(new Error("Dieser Browser kann die Datei nicht entpacken (Chrome, Edge oder Safari 16.4 oder neuer)."));
  var ds=new DecompressionStream("deflate-raw"), w=ds.writable.getWriter(); w.write(u8a); w.close();
  return new Response(ds.readable).arrayBuffer().then(function(b){ return new Uint8Array(b) });
}
function ifUnzip(buf,want){
  var u=new Uint8Array(buf), dv=new DataView(u.buffer), e=-1, i;
  for(i=u.length-22;i>=Math.max(0,u.length-70000);i--){ if(dv.getUint32(i,true)===0x06054b50){ e=i; break } }
  if(e<0) return Promise.reject(new Error("Das ist keine Word-Datei (.docx)."));
  var n=dv.getUint16(e+10,true), p=dv.getUint32(e+16,true), out={}, jobs=[], dec=new TextDecoder();
  for(i=0;i<n;i++){
    if(dv.getUint32(p,true)!==0x02014b50) break;
    var meth=dv.getUint16(p+10,true), csz=dv.getUint32(p+20,true), nl=dv.getUint16(p+28,true), xl=dv.getUint16(p+30,true), cl=dv.getUint16(p+32,true), lo=dv.getUint32(p+42,true), name=dec.decode(u.subarray(p+46,p+46+nl));
    p+=46+nl+xl+cl;
    if(want.indexOf(name)<0) continue;
    (function(name,meth,csz,lo){
      var lnl=dv.getUint16(lo+26,true), lxl=dv.getUint16(lo+28,true), st=lo+30+lnl+lxl, data=u.subarray(st,st+csz);
      jobs.push((meth===0?Promise.resolve(data):meth===8?ifInflate(data):Promise.reject(new Error("Unbekanntes Packformat"))).then(function(d){ out[name]=dec.decode(d) }));
    })(name,meth,csz,lo);
  }
  return Promise.all(jobs).then(function(){ return out });
}
var IF_W="http://schemas.openxmlformats.org/wordprocessingml/2006/main", IF_W14="http://schemas.microsoft.com/office/word/2010/wordml";
function ifRead(buf){
  return ifUnzip(buf,["word/document.xml","docProps/custom.xml"]).then(function(x){
    if(!x["word/document.xml"]) throw new Error("Das ist keine Word-Datei (.docx).");
    if(!x["docProps/custom.xml"]||x["docProps/custom.xml"].indexOf("BauLogForm")<0) throw new Error("Das ist kein BauLog-Formular (oder Word hat die Dokumenteigenschaften entfernt, z. B. beim Speichern als PDF oder in einem anderen Programm).");
    var cx=new DOMParser().parseFromString(x["docProps/custom.xml"],"application/xml"), meta=null;
    Array.prototype.forEach.call(cx.getElementsByTagName("property"),function(p){ if(p.getAttribute("name")==="BauLogForm") meta=JSON.parse(p.textContent) });
    if(!meta||meta.v!==1||!IF_FORMS[meta.kind]) throw new Error("Das Formular ist beschädigt oder aus einer anderen Version.");
    var doc=new DOMParser().parseFromString(x["word/document.xml"],"application/xml"), vals={}, sdts=doc.getElementsByTagNameNS(IF_W,"sdt");
    Array.prototype.forEach.call(sdts,function(s){
      var pr=null, i; for(i=0;i<s.childNodes.length;i++) if(s.childNodes[i].localName==="sdtPr") pr=s.childNodes[i];
      if(!pr) return; var tagEl=pr.getElementsByTagNameNS(IF_W,"tag")[0]; if(!tagEl) return; var k=tagEl.getAttributeNS(IF_W,"val")||tagEl.getAttribute("w:val"); if(!k) return;
      var cb=pr.getElementsByTagNameNS(IF_W14,"checkbox")[0], v="";
      if(cb){ var ch=cb.getElementsByTagNameNS(IF_W14,"checked")[0], c=ch&&(ch.getAttributeNS(IF_W14,"val")||ch.getAttribute("w14:val")); v=(c==="1"||c==="true")?"1":""; vals[k]=v; return }
      if(pr.getElementsByTagNameNS(IF_W,"showingPlcHdr").length){ vals[k]=""; return }
      var cont=null; for(i=0;i<s.childNodes.length;i++) if(s.childNodes[i].localName==="sdtContent") cont=s.childNodes[i];
      var t=""; if(cont){ var walk=function(n){ Array.prototype.forEach.call(n.childNodes,function(c){ if(c.nodeType!==1) return; if(c.localName==="t") t+=c.textContent; else if(c.localName==="br"||c.localName==="cr") t+="\n"; else if(c.localName==="tab") t+="\t"; else if(c.localName==="p"&&t&&!/\n$/.test(t)&&c.previousSibling) t+="\n"; else walk(c) }) }; walk(cont) }
      t=t.replace(/ /g," ").replace(/^\s+|\s+$/g,""); if(t===IF_PLEASE) t=""; vals[k]=t.slice(0,2000);
    });
    return {meta:meta,vals:vals};
  });
}
/* Vergleich: Rücklauf gegen den Stand beim Erstellen (meta.b) und den heutigen Stand in BauLog */
function ifCompare(r){
  var rows=[], lab={}, kind=r.meta.kind;
  ifFields(kind,Object.keys(r.vals).map(function(k){ var m=/^dev\.([a-z0-9]+)\./.exec(k); return m&&m[1] }).filter(function(x,i,a){return x&&a.indexOf(x)===i})).forEach(function(f){ lab[f.k]=f });
  Object.keys(r.vals).forEach(function(k){
    var f=lab[k]; if(!f) return; var ret=f.t==="date"?ifDeIso(r.vals[k]):r.vals[k], base=r.meta.b[k]||"", cur=itV(k);
    if(f.t==="sel"&&f.o&&ret&&f.o.indexOf(ret)<0) return;
    if(ret===base) return;
    if(ret===cur) return;
    var dm=/^dev\.new\d+\./.test(k); if(dm&&!ret) return;
    var kind2=base===cur?(base?"geändert":"neu"):"Konflikt";
    rows.push({k:k,l:dm?"Neues Gerät "+k.replace(/^dev\.new(\d+)\..*/,"$1")+": "+f.l:f.l,cur:cur,ret:ret,kind:kind2,t:f.t,on:kind2!=="Konflikt"});
  });
  return rows;
}
function ifApply(rows,pr){
  var newIds={}, n=0;
  rows.forEach(function(r){
    var k=r.k, m=/^dev\.(new\d+)\.(\w+)$/.exec(k);
    if(m){ if(!newIds[m[1]]){ newIds[m[1]]=Date.now().toString(36)+Math.random().toString(36).slice(2,4)+m[1].slice(3); itSet("dev."+newIds[m[1]],"1") } k="dev."+newIds[m[1]]+"."+m[2] }
    itSet(k,r.ret); n++;
  });
  return n;
}
/* ---------- Bedienung ---------- */
var ifs={rev:null,msg:""};
function ifUiHtml(){
  var h='<div class="rmc"><b>Formular für die Abteilungen (Word)</b><div class="help" style="margin:4px 0 8px">Erzeugt ein Word-Formular mit Ausfüllfeldern und den bekannten Werten, z. B. für CAD/CAM oder die IT. Die Abteilung ergänzt, was fehlt, und schickt die Datei zurück. Unten liest BauLog sie wieder ein und zeigt, was neu ist oder sich geändert hat. Die Datei ist unverschlüsselt, schicke sie nur intern.</div><div class="pjck" style="margin:6px 0">'+Object.keys(IF_FORMS).map(function(k){ return '<label class="chk"><input type="checkbox" data-ifk="'+k+'"'+(k==="it"?" checked":"")+'><span>'+IF_FORMS[k].t+'</span></label>' }).join("")+'</div><div class="acts"><button type="button" class="primary" data-ifa="make">Formular erstellen</button></div>';
  h+='<div style="margin-top:10px"><b>Ausgefülltes Formular einlesen</b></div><div class="row" style="gap:8px;margin-top:6px"><label class="btn" style="min-height:44px;display:inline-flex;align-items:center;padding:0 14px;cursor:pointer">Word-Datei wählen<input type="file" id="ifBack" accept=".docx" hidden></label></div><div class="help" id="ifMsg">'+esc(ifs.msg)+'</div>';
  if(ifs.rev){
    var rows=ifs.rev.rows;
    h+=rows.length?'<div class="help" style="margin:8px 0 4px">Rücklauf „'+esc(IF_FORMS[ifs.rev.meta.kind].t)+'“, Stand beim Versand '+esc(new Date(ifs.rev.meta.ts).toLocaleString("de-DE"))+'. Häkchen = übernehmen. <b>Konflikt</b>: In BauLog wurde der Wert seit dem Versand ebenfalls geändert, deshalb nicht vorgewählt.</div><div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:14px"><tr><th></th><th style="text-align:left">Feld</th><th style="text-align:left">Jetzt in BauLog</th><th style="text-align:left">Rücklauf</th><th style="text-align:left">Art</th></tr>'+rows.map(function(r,i){ return '<tr style="border-top:1px solid var(--line)"><td style="padding:4px"><input type="checkbox" data-ifr="'+i+'"'+(r.on?" checked":"")+' aria-label="übernehmen"></td><td>'+esc(r.l)+'</td><td>'+esc(r.t==="date"?ifIsoDe(r.cur):r.cur||"–")+'</td><td><b>'+esc(r.t==="date"?ifIsoDe(r.ret):r.ret||"(leer)")+'</b></td><td style="color:'+(r.kind==="Konflikt"?"#B3261E":r.kind==="neu"?"#1E7B4F":"#8a5a00")+';font-weight:700">'+r.kind+'</td></tr>' }).join("")+'</table></div><div class="acts"><button type="button" class="primary" data-ifa="apply">Ausgewählte übernehmen</button><button type="button" data-ifa="drop">Verwerfen</button></div>':'<div class="help">Keine Änderungen gegenüber dem Stand von BauLog.</div>';
  }
  return h+'</div>';
}
$("pjBody").addEventListener("change",function(e){
  var t=e.target; if(pj.tab!=="it"||t.id!=="ifBack"||!t.files||!t.files[0]) return; var f=t.files[0], pr=S.project;
  if(!itOn(pr)) return;
  itnFileBytes(f).then(function(u){ return ifRead(u.buffer) }).then(function(r){
    if(r.meta.pr!==pr){ ifs.rev=null; ifs.msg="Dieses Formular gehört zum Projekt „"+r.meta.pr+"“, nicht zu „"+pr+"“. Nichts übernommen."; pjRender(); return }
    var rows=ifCompare(r); ifs.rev={rows:rows,meta:r.meta};
    ifs.msg=rows.length?rows.length+" Änderung(en) im Rücklauf. "+rows.filter(function(x){return x.kind==="Konflikt"}).length+" Konflikt(e).":"Das Formular enthält nichts Neues."; pjRender();
  }).catch(function(er){ ifs.rev=null; ifs.msg=er.message; pjRender() });
  t.value="";
});
$("pjBody").addEventListener("click",function(e){
  var t=e.target.closest("[data-ifa]"); if(!t||pj.tab!=="it") return; var a=t.getAttribute("data-ifa"), pr=S.project; if(!pr||!itOn(pr)) return;
  if(a==="make"){
    var kinds=[]; document.querySelectorAll("[data-ifk]").forEach(function(c){ if(c.checked) kinds.push(c.getAttribute("data-ifk")) });
    if(!kinds.length){ ifs.msg="Bitte mindestens ein Formular wählen."; pjRender(); return }
    kinds.forEach(function(k,i){ setTimeout(function(){ deliver(ifBuild(pr,k),(typeof safeName==="function"?safeName(pr):pr.replace(/[^\w\-]+/g,"_"))+"_Formular_"+IF_FORMS[k].t.replace(/[^\wÄÖÜäöüß]+/g,"_")+"_"+isoToday()+".docx","application/vnd.openxmlformats-officedocument.wordprocessingml.document") },i*700) });
    ifs.msg=kinds.length+" Formular(e) erstellt."; var m=$("ifMsg"); if(m) m.textContent=ifs.msg; return;
  }
  if(a==="drop"){ ifs.rev=null; ifs.msg="Verworfen."; pjRender(); return }
  if(a==="apply"){
    var sel=[]; document.querySelectorAll("[data-ifr]").forEach(function(c){ if(c.checked&&ifs.rev) sel.push(ifs.rev.rows[+c.getAttribute("data-ifr")]) });
    var n=ifApply(sel,pr); ifs.msg=n+" Feld(er) übernommen, "+(ifs.rev.rows.length-n)+" nicht übernommen."; ifs.rev=null; pjRender();
  }
});
