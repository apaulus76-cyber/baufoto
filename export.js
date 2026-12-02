"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Export (PDF, ZIP), Speicher aufräumen, Löschen (klassisches Skript, gemeinsamer Scope mit den anderen Dateien) */
/* ---------- Export: PDF und ZIP ---------- */
function u8(s){var a=new Uint8Array(s.length);for(var i=0;i<s.length;i++)a[i]=s.charCodeAt(i)&255;return a}
function cat(parts){
  var n=0,i;for(i=0;i<parts.length;i++)n+=parts[i].length;
  var o=new Uint8Array(n),off=0;for(i=0;i<parts.length;i++){o.set(parts[i],off);off+=parts[i].length}return o;
}
function pdfText(s){
  s=String(s).replace(/[„“”]/g,'"').replace(/[‚‘’]/g,"'").replace(/[–—]/g,"-").replace(/Σ/g,"Summe").replace(/…/g,"...").replace(/[\u0080-\u009f]/g,"?").replace(/€/g,"\x80");   /* € steht in WinAnsi auf 0x80 */
  var o="";for(var i=0;i<s.length;i++){var c=s.charCodeAt(i);o+=c>255?"?":s.charAt(i)}
  return o.replace(/\\/g,"\\\\").replace(/\(/g,"\\(").replace(/\)/g,"\\)");
}
function wrapText(t,n,maxLines){
  var words=String(t).replace(/\s+/g," ").trim().split(" "),lines=[],cur="";
  words.forEach(function(w){
    while(w.length>n){ if(cur){lines.push(cur);cur=""} lines.push(w.slice(0,n)); w=w.slice(n); }
    if((cur+" "+w).trim().length>n){lines.push(cur);cur=w}else cur=(cur+" "+w).trim();
  });
  if(cur) lines.push(cur);
  if(lines.length>maxLines){lines=lines.slice(0,maxLines);lines[maxLines-1]=lines[maxLines-1].slice(0,n-3)+"..."}
  return lines;
}
function makePdf(project,items){
  var objs=[],offs=[],body=[];
  function add(bytes){objs.push(bytes);return objs.length}
  objs.push(null,null,null,null);   // 1 Catalog, 2 Pages, 3 F1, 4 F2
  var pageIds=[];
  function stream(dict,data){return cat([u8(dict.replace("LEN",String(data.length))+"\nstream\n"),data,u8("\nendstream")])}
  function put(id,bytes){objs[id-1]=bytes}
  for(var i=0;i<items.length;i+=2){
    var group=items.slice(i,i+2), xo="", cs="";
    var pgNo=i/2+1;
    cs+="BT /F2 11 Tf 40 810 Td ("+pdfText(project)+") Tj ET\n";
    cs+="BT /F1 9 Tf 40 24 Td (Seite "+pgNo+" von "+Math.ceil(items.length/2)+") Tj ET\n";
    group.forEach(function(it,gi){
      var imId=add(stream("<< /Type /XObject /Subtype /Image /Width "+it.w+" /Height "+it.h+" /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length LEN >>",it.jpeg));
      var name="Im"+(gi+1); xo+="/"+name+" "+imId+" 0 R ";
      var top=gi===0?790:420, s=Math.min(515/it.w,250/it.h), iw=it.w*s, ih=it.h*s;
      cs+="q "+iw.toFixed(1)+" 0 0 "+ih.toFixed(1)+" 40 "+(top-ih).toFixed(1)+" cm /"+name+" Do Q\n";
      var y=top-ih-16;
      cs+="BT /F2 10 Tf 40 "+y.toFixed(1)+" Td ("+pdfText(it.head)+") Tj ET\n";
      it.lines.forEach(function(l){y-=12.5;cs+="BT /F1 10 Tf 40 "+y.toFixed(1)+" Td ("+pdfText(l)+") Tj ET\n"});
    });
    var cId=add(stream("<< /Length LEN >>",u8(cs)));
    var pId=add(u8("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents "+cId+" 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >> /XObject << "+xo+">> >> >>"));
    pageIds.push(pId);
  }
  put(1,u8("<< /Type /Catalog /Pages 2 0 R >>"));
  put(2,u8("<< /Type /Pages /Kids ["+pageIds.map(function(x){return x+" 0 R"}).join(" ")+"] /Count "+pageIds.length+" >>"));
  put(3,u8("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"));
  put(4,u8("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"));
  var out=[u8("%PDF-1.4\n")], pos=9, xref="xref\n0 "+(objs.length+1)+"\n0000000000 65535 f \n";
  objs.forEach(function(o,idx){
    var head=u8((idx+1)+" 0 obj\n"), tail=u8("\nendobj\n");
    xref+=("0000000000"+pos).slice(-10)+" 00000 n \n";
    out.push(head,o,tail); pos+=head.length+o.length+tail.length;
  });
  out.push(u8(xref+"trailer\n<< /Size "+(objs.length+1)+" /Root 1 0 R >>\nstartxref\n"+pos+"\n%%EOF"));
  return new Blob([cat(out)],{type:"application/pdf"});
}
var CRC=null;
function crc32(b){
  if(!CRC){CRC=new Uint32Array(256);for(var n=0;n<256;n++){var c=n;for(var k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;CRC[n]=c>>>0}}
  var c2=0xFFFFFFFF;for(var i=0;i<b.length;i++)c2=CRC[(c2^b[i])&255]^(c2>>>8);return (c2^0xFFFFFFFF)>>>0;
}
function makeZip(files){
  var d=new Date(), dt=((d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1))&0xFFFF, dd=(((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate())&0xFFFF;
  var enc=new TextEncoder(), locals=[], cds=[], off=0;
  files.forEach(function(f){
    var nm=enc.encode(f.name), crc=crc32(f.data), h=new DataView(new ArrayBuffer(30));
    h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(8,0,true);h.setUint16(10,dt,true);h.setUint16(12,dd,true);
    h.setUint32(14,crc,true);h.setUint32(18,f.data.length,true);h.setUint32(22,f.data.length,true);h.setUint16(26,nm.length,true);h.setUint16(28,0,true);
    var lh=new Uint8Array(h.buffer);
    locals.push(lh,nm,f.data);
    var c=new DataView(new ArrayBuffer(46));
    c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x0800,true);c.setUint16(10,0,true);c.setUint16(12,dt,true);c.setUint16(14,dd,true);
    c.setUint32(16,crc,true);c.setUint32(20,f.data.length,true);c.setUint32(24,f.data.length,true);c.setUint16(28,nm.length,true);c.setUint32(42,off,true);
    cds.push(new Uint8Array(c.buffer),nm);
    off+=30+nm.length+f.data.length;
  });
  var cdSize=0;cds.forEach(function(x){cdSize+=x.length});
  var e=new DataView(new ArrayBuffer(22));
  e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,cdSize,true);e.setUint32(16,off,true);
  return new Blob(locals.concat(cds,[new Uint8Array(e.buffer)]),{type:"application/zip"});
}
function deliver(blob,name,type){
  var file=null; try{file=new File([blob],name,{type:type})}catch(e){}
  function dl(){
    var u=URL.createObjectURL(blob), a=document.createElement("a"); a.href=u; a.download=name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function(){URL.revokeObjectURL(u)},60000);
  }
  if(file&&navigator.canShare&&navigator.canShare({files:[file]})&&/iPad|iPhone|iPod|Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1){
    return navigator.share({files:[file],title:name}).catch(function(e){if(e&&e.name!=="AbortError")dl()});
  }
  dl(); return Promise.resolve();
}
function exportList(){
  var sel=$("expLoc").value;
  var order=allLocs();
  return S.photos.filter(function(p){return p.project===S.project&&(!sel||p.loc===sel)}).sort(function(a,b){
    return (order.indexOf(a.loc)-order.indexOf(b.loc))||(seq(a)-seq(b));
  });
}
function expMsg(cls,m){$("expResult").innerHTML='<div class="result '+cls+'">'+esc(m)+'</div>'}
function buildPdf(){
  var list=exportList(); if(!list.length){expMsg("warn","Keine Fotos im gewählten Umfang.");return}
  expMsg("warn","Erstelle PDF (0 von "+list.length+") …");
  $("pdfBtn").disabled=true;
  var items=[];
  list.reduce(function(ch,p,i){
    return ch.then(function(){return blobToImage(p.annBlob||p.blob)}).then(function(img){
      var c=scaledCanvas(img,1500);
      return canvasBlob(c,0.82).then(function(b){return b.arrayBuffer()}).then(function(buf){
        var tot=(p.dims||[]).map(function(d){var t=chainTotal(d);return d.vals.map(fmtSeg).join(" + ")+(t?" = "+t:"")}).join("; ");
        var lines=[]; if(p.note) lines=lines.concat(wrapText("Kommentar: "+p.note,95,5));
        if(tot) lines=lines.concat(wrapText("Maße: "+tot,95,4));
        items.push({w:c.width,h:c.height,jpeg:new Uint8Array(buf),head:p.loc+"  |  "+new Date(p.time).toLocaleString("de-DE")+"  |  "+jname(p),lines:lines});
        expMsg("warn","Erstelle PDF ("+(i+1)+" von "+list.length+") …");
      });
    });
  },Promise.resolve()).then(function(){
    var name=safeName(S.project)+(($("expLoc").value)?"_"+safeName($("expLoc").value):"")+"_Bericht.pdf";
    return deliver(makePdf(S.project,items),name,"application/pdf").then(function(){expMsg("ok","PDF erstellt: "+name)});
  }).catch(function(){expMsg("bad","Das PDF konnte nicht erstellt werden (zu wenig Speicher?). Wähle einen einzelnen Ort.")}).then(function(){$("pdfBtn").disabled=false});
}
function buildZip(){
  var list=exportList(); if(!list.length){expMsg("warn","Keine Fotos im gewählten Umfang.");return}
  $("zipBtn").disabled=true; expMsg("warn","Erstelle Sicherung …");
  var files=[], root=safeName(S.project)+"/";
  list.reduce(function(ch,p){
    return ch.then(function(){
      var dir=root+safeName(p.loc)+"/", parts=partsOf(p);
      return parts.reduce(function(c2,k){
        return c2.then(function(){var f=jobFile(p,k);return f.blob.arrayBuffer().then(function(b){files.push({name:dir+f.name,data:new Uint8Array(b)})})});
      },Promise.resolve());
    });
  },Promise.resolve()).then(function(){
    var name=safeName(S.project)+(($("expLoc").value)?"_"+safeName($("expLoc").value):"")+"_Sicherung.zip";
    return deliver(makeZip(files),name,"application/zip").then(function(){expMsg("ok","Sicherung erstellt: "+name+" ("+files.length+" Dateien)")});
  }).catch(function(){expMsg("bad","Die Sicherung konnte nicht erstellt werden.")}).then(function(){$("zipBtn").disabled=false});
}
$("pdfBtn").addEventListener("click",buildPdf);
$("zipBtn").addEventListener("click",buildZip);

/* ---------- Speicher aufräumen ---------- */
function mb(n){return (n/1048576).toFixed(1).replace(".",",")+" MB"}
function doneList(){return S.photos.filter(function(p){return !p.fail&&!pendingParts(p).length&&S.current!==p.id})}
function refreshStorage(){
  var d=doneList(), sz=0; d.forEach(function(p){sz+=(p.blob?p.blob.size:0)+(p.annBlob?p.annBlob.size:0)});
  var t="Auf dem Gerät: "+S.photos.length+" Fotos. Davon vollständig hochgeladen: "+d.length+" (ca. "+mb(sz)+")."+(S.persisted===true?" Dauerhafter Speicher: zugesagt.":S.persisted===false?" Dauerhafter Speicher: nicht zugesagt.":"");
  $("storInfo").textContent=t; $("cleanBtn").disabled=!d.length; $("cleanBtn").textContent="Hochgeladene Fotos vom Gerät löschen"; $("cleanBtn").removeAttribute("data-sure");
  if(navigator.storage&&navigator.storage.estimate) navigator.storage.estimate().then(function(e){
    if(e&&e.usage!=null&&e.quota) $("storInfo").textContent=t+" Belegt laut Browser: "+mb(e.usage)+" von "+mb(e.quota)+".";
  }).catch(function(){});
}
$("cleanBtn").addEventListener("click",function(){
  var b=$("cleanBtn"), d=doneList();
  if(b.getAttribute("data-sure")!=="1"){b.setAttribute("data-sure","1");b.textContent="Wirklich "+d.length+" Fotos löschen?";return}
  var ids=d.map(function(p){return p.id});
  dbWrite(function(st){ids.forEach(function(id){st.delete(id)})}).then(function(){
    S.photos=S.photos.filter(function(p){return ids.indexOf(p.id)<0});
    renderAll(); refreshStorage(); $("cleanResult").innerHTML='<div class="result ok">'+ids.length+' Fotos vom Gerät gelöscht. Sie bleiben im Teams-Ordner.</div>';
  }).catch(function(){$("cleanResult").innerHTML='<div class="result bad">Löschen ist fehlgeschlagen.</div>'});
});
function prepSettingsExtras(){
  $("expProj").textContent=S.project; $("verInfo").textContent="App-Version "+VERSION;
  $("expLoc").innerHTML='<option value="">Alle Orte</option>'+allLocs().filter(function(l){return S.photos.some(function(p){return p.project===S.project&&p.loc===l})}).map(function(l){return '<option>'+esc(l)+'</option>'}).join("");
  $("expResult").innerHTML=""; $("cleanResult").innerHTML=""; $("wipeResult").innerHTML=""; resetWipe(); refreshStorage();
}
function wipeMsg(cls,m){$("wipeResult").innerHTML='<div class="result '+cls+'">'+esc(m)+'</div>'}
function resetWipe(){var b=$("wipeBtn");b.removeAttribute("data-sure");b.textContent="Fotos dieses Umfangs vom Gerät löschen …"}
$("expLoc").addEventListener("change",function(){resetWipe();$("wipeResult").innerHTML=""});
$("wipeBtn").addEventListener("click",function(){
  var b=$("wipeBtn"), list=exportList();
  if(!list.length){wipeMsg("warn","Keine Fotos im gewählten Umfang.");return}
  var notUp=list.filter(function(p){return p.fail||pendingParts(p).length}).length;
  var scope=$("expLoc").value?("im Ort „"+$("expLoc").value+"“"):("im Projekt „"+S.project+"“");
  if(b.getAttribute("data-sure")!=="1"){
    b.setAttribute("data-sure","1"); b.textContent="Wirklich "+list.length+" Fotos löschen? Nochmal tippen";
    wipeMsg("warn",list.length+" Fotos "+scope+" werden vom Gerät gelöscht."+(notUp?" "+notUp+" davon sind noch nicht vollständig hochgeladen und gehen unwiderruflich verloren.":" Alle sind bereits hochgeladen.")+" Was schon im Teams-Ordner liegt, bleibt dort.");
    return;
  }
  var ids=list.map(function(p){return p.id});
  list.forEach(function(p){p.deleted=true});
  S.photos=S.photos.filter(function(p){return ids.indexOf(p.id)<0});
  dbWrite(function(st){ids.forEach(function(id){st.delete(id)})}).then(function(){
    renderAll(); prepSettingsExtras(); wipeMsg("ok",ids.length+" Fotos vom Gerät gelöscht.");
  }).catch(function(){wipeMsg("bad","Löschen ist fehlgeschlagen.")});
});



/* ---------- Gesamtsicherung eines Projekts: Fotos, Notizen, Pläne, Aufgaben (alles, was auf diesem Gerät liegt) ---------- */
function buildZipAll(){
  var proj=S.project; if(!proj){expMsg("warn","Bitte zuerst ein Projekt wählen.");return}
  $("zipAllBtn").disabled=true; expMsg("warn","Erstelle Gesamtsicherung …");
  var files=[], root=safeName(proj)+"/", enc=new TextEncoder(), stats={f:0,n:0,p:0,t:0};
  function add(name,blob){ return blob.arrayBuffer().then(function(b){files.push({name:root+name,data:new Uint8Array(b)})}) }
  var chain=Promise.resolve();
  S.photos.filter(function(p){return p.project===proj&&!p.deleted}).forEach(function(p){
    chain=chain.then(function(){
      var dir="02 Fotos/"+safeName(p.loc)+"/";
      return partsOf(p).reduce(function(c2,k){ return c2.then(function(){var f=jobFile(p,k); stats.f++; return add(dir+f.name,f.blob)}) },Promise.resolve());
    });
  });
  S.notes.filter(function(n){return n.project===proj&&!n.deleted&&!noteEmpty(n)}).forEach(function(n){
    chain=chain.then(function(){
      var dir="03 Notizen/"+safeName(stamp(new Date(n.time)).slice(0,10)+" "+(n.title||"Notiz"),80)+"/"; stats.n++;
      var c2=Promise.resolve();
      for(var i=0;i<=n.pages.length;i++) (function(i){ c2=c2.then(function(){return noteBlob(n,i)}).then(function(b){return add(dir+(i<n.pages.length?noteFile(n,i):"Verknuepfung.json"),b)}) })(i);
      return c2;
    });
  });
  S.plans.filter(function(p){return p.project===proj&&!p.deleted}).forEach(function(p){
    chain=chain.then(function(){ stats.p++; return add("Plaene/"+p.fb+".jpg",p.blob) }).then(function(){ return add("Plaene/"+p.fb+"_pins.json",new Blob([JSON.stringify(plPinsDoc(p,p.pinsRev||0),null,2)],{type:"application/json"})) });
  });
  chain=chain.then(function(){
    var t=tkData(proj); if(t.list&&t.list.length){ stats.t=t.list.length; files.push({name:root+"Aufgaben/Aufgaben.json",data:enc.encode(JSON.stringify({project:proj,saved:new Date().toISOString(),tasks:t.list},null,2))}) }
    if(!files.length) throw new Error("leer");
    var name=safeName(proj)+"_Gesamtsicherung_"+stamp(new Date()).slice(0,10)+".zip";
    return deliver(makeZip(files),name,"application/zip").then(function(){expMsg("ok","Gesamtsicherung erstellt: "+name+" ("+stats.f+" Foto-Dateien, "+stats.n+" Notizen, "+stats.p+" Pläne, "+stats.t+" Aufgaben)")});
  }).catch(function(e){expMsg(e&&e.message==="leer"?"warn":"bad",e&&e.message==="leer"?"Auf diesem Gerät liegt für das Projekt nichts zum Sichern.":"Die Gesamtsicherung konnte nicht erstellt werden.")}).then(function(){$("zipAllBtn").disabled=false});
}
$("zipAllBtn").addEventListener("click",buildZipAll);
