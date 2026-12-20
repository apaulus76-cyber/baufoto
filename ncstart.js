"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Netzwerkcheck direkt aus BauLog starten (nur am eigenen Windows-Laptop, LAN oder WLAN, nicht am iPad).
   Einmal einrichten: BauLog schreibt zwei kleine Dateien in den verbundenen Team-Ordner (dort liegt auch das Werkzeug):
     BauLog-Einrichten.cmd  (einmal doppelklicken: meldet den Aufruf „baulognc:“ für deinen Windows-Benutzer an, ohne Admin)
     BauLog-Start.ps1       (startet den HS-Netzwerkcheck mit der Kd.-Nr. = Projektname)
   Danach: „Netzwerkcheck starten“ → Chrome fragt einmal, ob die App geöffnet werden darf → Messung läuft.
   BauLog wartet auf das Ergebnis im Ordner, liest es ein, trägt die Werte ins IT-Formular ein und legt zwei Word-Dateien
   im Projekt unter „Protokolle“ ab (am iPad lesbar): IT-Netzwerkcheck_…_Messprotokoll.docx und …_Formular.docx. */
var nc={watch:null,msg:"",timer:null};
function ncWin(){ var u=navigator.userAgent||""; return /Windows NT/i.test(u)&&!/Mobile|Tablet/i.test(u) }
function ncReady(){ return !!store.get("bf_nclaptop","") }
function ncKd(pr){ return String(pr||"").replace(/[^\wÄÖÜäöüß .\-]/g,"").trim().slice(0,60) }
var NC_PS=["param([string]$Url=\"\")","$ErrorActionPreference=\"Continue\"","Set-Location -LiteralPath $PSScriptRoot","$kd=\"\"",
  "if($Url -match 'kd=([^&]*)'){ $kd=[System.Uri]::UnescapeDataString($Matches[1].Replace('+',' ')) }",
  "$kd=($kd -replace '[^\\p{L}\\p{N} ._\\-]','').Trim()","if($kd.Length -gt 60){ $kd=$kd.Substring(0,60) }",
  "$ps=Join-Path $PSScriptRoot 'tool\\HS-Netzwerkcheck.ps1'",
  "if(-not (Test-Path -LiteralPath $ps)){ Write-Host \"Werkzeug nicht gefunden: $ps\"; Write-Host 'In BauLog: Netzwerkcheck > Werkzeug in den Team-Ordner schreiben.'; Read-Host 'Enter zum Schliessen'; exit 1 }",
  "Write-Host \"BauLog-Netzwerkcheck fuer Projekt: $kd\"","& $ps -KdNr $kd","Write-Host ''","Write-Host 'Fertig. BauLog liest das Ergebnis automatisch ein.'","Read-Host 'Enter zum Schliessen'",""].join("\r\n");
var NC_CMD=["@echo off","chcp 65001 >nul","set \"S=%~dp0BauLog-Start.ps1\"","if not exist \"%S%\" (echo BauLog-Start.ps1 fehlt neben dieser Datei. & pause & exit /b 1)",
  "reg add \"HKCU\\Software\\Classes\\baulognc\" /ve /d \"URL:BauLog Netzwerkcheck\" /f >nul",
  "reg add \"HKCU\\Software\\Classes\\baulognc\" /v \"URL Protocol\" /d \"\" /f >nul",
  "reg add \"HKCU\\Software\\Classes\\baulognc\\shell\\open\\command\" /ve /d \"powershell.exe -NoProfile -ExecutionPolicy Bypass -File \\\"%S%\\\" \\\"%%1\\\"\" /f >nul",
  "if errorlevel 1 (echo Einrichtung fehlgeschlagen. & pause & exit /b 1)",
  "echo.","echo BauLog kann den Netzwerkcheck jetzt direkt starten.","echo Diese Einrichtung gilt nur fuer deinen Windows-Benutzer auf diesem Laptop.","pause",""].join("\r\n");
function ncSetup(){
  if(!ncWin()||!window.showDirectoryPicker){ nc.msg="Das geht nur am Windows-Laptop in Chrome oder Edge."; ncPaint(); return }
  itnHGet().then(function(h){
    if(!h){ nc.msg="Bitte zuerst oben den Team-Ordner „Netzwerkcheck-Tool“ verbinden."; ncPaint(); return }
    return itnPerm(h,true).then(function(ok){ if(!ok){ nc.msg="Schreiben in den Ordner wurde nicht erlaubt."; ncPaint(); return }
      var enc=new TextEncoder(), bom=new Uint8Array([0xEF,0xBB,0xBF]);
      function cat(a,b){ var o=new Uint8Array(a.length+b.length); o.set(a,0); o.set(b,a.length); return o }
      return itnWriteDir(h,[{p:"BauLog-Start.ps1",d:cat(bom,enc.encode(NC_PS))},{p:"BauLog-Einrichten.cmd",d:enc.encode(NC_CMD)}]).then(function(){
        store.set("bf_nclaptop","1"); nc.msg="Im Ordner „"+h.name+"“ liegen jetzt BauLog-Einrichten.cmd und BauLog-Start.ps1. Bitte BauLog-Einrichten.cmd im Explorer einmal doppelklicken. Danach funktioniert „Netzwerkcheck starten“."; ncPaint(); try{ pjRender() }catch(e){} }) }) }).catch(function(e){ nc.msg="Nicht möglich: "+((e&&e.message)||e); ncPaint() });
}
function ncStart(){
  var pr=S.project; if(!pr){ toast("Bitte zuerst ein Projekt wählen."); return }
  if(!ncWin()){ toast("Der Netzwerkcheck läuft nur am Windows-Laptop, nicht am iPad."); return }
  var kd=ncKd(itV("it.kd")||pr); if(!itV("it.kd")) itSet("it.kd",kd);   /* Kd.-Nr. = Projektname, außer es ist schon eine eingetragen */
  var t0x=Date.now(); nc.watch={pr:pr,kd:kd,t0:t0x,seen:{}}; nc.msg="Netzwerkcheck für „"+pr+"“ gestartet. Chrome fragt beim ersten Mal, ob die App geöffnet werden darf: „Öffnen“ und am besten „Immer erlauben“. BauLog wartet auf das Ergebnis …"; ncPaint();
  window.bfNoUnload=true; setTimeout(function(){ window.bfNoUnload=false },4000); try{ var a=document.createElement("a"); a.href="baulognc:start?kd="+encodeURIComponent(kd); a.rel="noopener"; document.body.appendChild(a); a.click(); a.remove() }catch(e){ location.href="baulognc:start?kd="+encodeURIComponent(kd) }
  ncLoop(); setTimeout(function(){ if(nc.watch&&nc.watch.t0===t0x){ nc.msg+=" Hat sich kein Fenster geöffnet? Tippe „Einrichtung prüfen“."; ncPaint() } },20000);
}
function ncLoop(){ clearTimeout(nc.timer); if(!nc.watch) return; if(Date.now()-nc.watch.t0>90*60000){ nc.msg="Kein Ergebnis nach 90 Minuten. Mit „Ergebnis jetzt einlesen“ kannst du es von Hand holen."; nc.watch=null; ncPaint(); return } nc.timer=setTimeout(function(){ ncPoll().then(ncLoop,ncLoop) },8000) }
function ncPoll(){
  var w=nc.watch; if(!w) return Promise.resolve();
  return itnHGet().then(function(h){ if(!h) return;
    return h.queryPermission({mode:"read"}).then(function(p){ if(p!=="granted"){ nc.msg="BauLog darf den Ordner gerade nicht lesen. Nach der Messung „Ergebnis jetzt einlesen“ tippen."; ncPaint(); return }
      return itnScan(h,4,[]).then(function(fs){ return ncTake(fs.filter(function(f){ return /daten\.json$/i.test(f.name)&&f.lastModified>=w.t0-5000&&!w.seen[f.name+f.lastModified] })) }) }) });
}
function ncTake(files){
  var w=nc.watch; if(!w||!files.length) return Promise.resolve(false);
  return Promise.all(files.map(function(f){ return itnReadText(f).then(function(t){ w.seen[f.name+f.lastModified]=1; try{ var r=itnParse(t,f.name); return (!r.rec.kd||itnNorm(r.rec.kd)===itnNorm(w.kd))?f:null }catch(e){ return null } },function(){ return null }) })).then(function(ok){
    ok=ok.filter(Boolean); if(!ok.length) return false;
    if(typeof itOn==="function"&&!itOn(w.pr)){ nc.msg="Ergebnis liegt vor. Bitte den IT-Bereich des Projekts entsperren, dann wird es eingelesen."; ncPaint(); ok.forEach(function(f){ delete w.seen[f.name+f.lastModified] }); return false }
    if(S.project!==w.pr){ nc.msg="Ergebnis für „"+w.pr+"“ liegt vor. Bitte dieses Projekt öffnen, dann wird es eingelesen."; ncPaint(); return false }
    nc.watch=null; clearTimeout(nc.timer);
    return Promise.resolve(itnImportFiles(ok)).then(function(){ return ncProtocol(w.pr) }).then(function(){ return true });
  });
}
function ncManual(){ if(!nc.watch) nc.watch={pr:S.project,kd:ncKd(itV("it.kd")||S.project),t0:0,seen:{}}; itnHGet().then(function(h){ if(!h){ nc.msg="Bitte zuerst den Team-Ordner verbinden."; ncPaint(); return } return itnPerm(h,false).then(function(ok){ if(!ok) return; return ncPoll() }) }) }
/* Protokoll erzeugen und im Projekt unter „Protokolle“ ablegen */
/* schlichte Word-Datei aus Textzeilen (der Upload-Flow nimmt unter „Protokolle“ nur Word an; Word ist am iPad lesbar) */
function ncDocx(lines,title){
  function x(t){ return String(t==null?"":t).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,"") }
  var body=lines.map(function(l){ var sz=l.s?Math.round(l.s*2):20, sp=l.g?Math.round(l.g*20):0;
    return '<w:p><w:pPr><w:spacing w:before="'+sp+'" w:after="40"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/>'+(l.b?'<w:b/>':'')+'<w:sz w:val="'+sz+'"/>'+(/^- (NICHT ERFÜLLT|Prüfen)/.test(l.t)?'<w:color w:val="'+(/NICHT/.test(l.t)?"B3261E":"8A5A00")+'"/>':'')+'</w:rPr><w:t xml:space="preserve">'+x(l.t)+'</w:t></w:r></w:p>' }).join("");
  var u=function(t){ return new TextEncoder().encode(t) };
  var files=[{name:"[Content_Types].xml",data:u('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>')},
    {name:"_rels/.rels",data:u('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>')},
    {name:"docProps/core.xml",data:u('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>'+x(title)+'</dc:title><dc:creator>BauLog</dc:creator></cp:coreProperties>')},
    {name:"word/document.xml",data:u('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+body+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>')}];
  return new Blob([makeZip(files)],{type:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"});
}
function ncStamp(){ var d=new Date(); return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())+"_"+pad(d.getHours())+pad(d.getMinutes()) }
function ncProtocol(pr){
  var base="IT-Netzwerkcheck_"+safeName(pr,40)+"_"+ncStamp(), files=[];
  try{ files.push({n:base+"_Messprotokoll.docx",b:ncDocx(itReportLines(pr,{it:1,dv:1,nc:1},""),"IT-Netzwerkcheck "+pr)}) }catch(e){}
  try{ files.push({n:base+"_Formular.docx",b:ifBuild(pr,"it")}) }catch(e){}
  if(!files.length){ nc.msg="Ergebnis eingelesen, das Protokoll konnte nicht erzeugt werden."; ncPaint(); return Promise.resolve() }
  return Promise.all(files.map(function(f){ return toB64(f.b).then(function(d){ return {pr:pr,n:f.n,d:d} }) })).then(function(list){
    var q=store.get("bf_ncup",[]); if(!Array.isArray(q)) q=[]; store.set("bf_ncup",q.concat(list));
    return ncFlush().then(function(n){ nc.msg="Messung eingelesen und ins IT-Formular eingetragen. "+(n?"Protokoll ("+list.length+" Dateien) liegt im Projekt unter „Protokolle“ und ist am iPad lesbar.":"Protokoll wird hochgeladen, sobald eine Verbindung besteht."); ncPaint(); try{ pjRender() }catch(e){} });
  });
}
function ncFlush(){
  var cfg=getCfg(), q=store.get("bf_ncup",[]); if(!Array.isArray(q)||!q.length||!cfg||!online()) return Promise.resolve(0);
  var rest=[], ok=0;
  return q.reduce(function(ch,it){ return ch.then(function(){ return sendFile(cfg,{project:projForFlow(it.pr),location:"",filename:it.n,data:it.d,area:"Protokolle"}).then(function(r){ if(r==="ok"||r==="dup") ok++; else rest.push(it) },function(){ rest.push(it) }) }) },Promise.resolve())
    .then(function(){ store.set("bf_ncup",rest); return ok });
}
setInterval(function(){ if(document.visibilityState!=="hidden") ncFlush() },60000);
window.addEventListener("online",function(){ setTimeout(ncFlush,4000) });
/* Oberfläche im Bereich Netzwerkcheck */
/* Einrichtung prüfen: zeigt, was im verbundenen Ordner fehlt (ob Windows „baulognc:“ kennt, kann eine Webseite nicht sehen) */
function ncCheck(){
  var out=[]; function say(t){ nc.msg=t; ncPaint() }
  if(!ncWin()){ say("Der Netzwerkcheck läuft nur am Windows-Laptop in Chrome oder Edge, nicht am iPad."); return }
  itnHGet().then(function(h){
    if(!h){ say("✗ Kein Team-Ordner verbunden. Oben „Anderen Ordner wählen“ und den Kanalordner „6 Netzwerkcheck-Tool“ wählen."); return }
    return h.queryPermission({mode:"read"}).then(function(p){
      if(p!=="granted"){ say("✗ BauLog darf den Ordner „"+h.name+"“ gerade nicht lesen. Tippe oben „Ergebnisse aus Team-Ordner einlesen“ und erlaube den Zugriff, dann hier noch einmal prüfen."); return }
      function has(dir,n){ return dir.getFileHandle(n).then(function(){ return true },function(){ return false }) }
      return Promise.all([has(h,"BauLog-Start.ps1"),has(h,"BauLog-Einrichten.cmd"),h.getDirectoryHandle("tool").then(function(t){ return has(t,"HS-Netzwerkcheck.ps1") },function(){ return false })]).then(function(r){
        out.push((r[0]?"✓":"✗")+" BauLog-Start.ps1 im Ordner"); out.push((r[1]?"✓":"✗")+" BauLog-Einrichten.cmd im Ordner"); out.push((r[2]?"✓":"✗")+" Werkzeug (tool\\HS-Netzwerkcheck.ps1) im Ordner");
        var t="Verbundener Ordner: „"+h.name+"“. "+out.join(" · ")+". ";
        if(!r[0]||!r[1]) t+="Tippe „Einrichtung erneuern“. ";
        if(!r[2]) t+="Das Werkzeug fehlt in diesem Ordner. Entweder ist der falsche Ordner verbunden (es muss der Kanalordner sein, in dem „tool“ liegt) oder du liest unten das Werkzeug (ZIP) ein und tippst „Werkzeug in Team-Ordner schreiben“. ";
        if(/^ergebnisse$/i.test(h.name)) t+="Achtung: „Ergebnisse“ ist nur der Unterordner. Verbinde den Kanalordner darüber. ";
        t+="Danach einmal BauLog-Einrichten.cmd im Explorer doppelklicken: Es muss ein Fenster mit „BauLog kann den Netzwerkcheck jetzt direkt starten“ erscheinen. Ob Windows das schon kennt, sieht BauLog nicht. Wenn nach „Netzwerkcheck starten“ gar kein Fenster aufgeht, fehlt dieser Doppelklick oder Chrome hat „baulognc“ gesperrt (Adressleiste: Schloss/Symbol rechts, „Immer erlauben“).";
        say(t);
      });
    });
  }).catch(function(e){ say("Prüfung nicht möglich: "+((e&&e.message)||e)) });
}
function ncPaint(){ var e=$("ncMsg"); if(e) e.textContent=nc.msg }
function ncHtml(pr){
  var win=ncWin(), ready=ncReady();
  var h='<div class="rmc"><b>Direkt aus BauLog starten (Windows-Laptop)</b>';
  if(!win) return h+'<div class="help" style="margin:4px 0 0">Am iPad nicht möglich. Am Laptop startest du den Check hier mit einem Tipp; die Protokolle findest du danach auch am iPad unter Projekt → Teams-Dateien → Protokolle.</div></div>';
  h+='<div class="help" style="margin:4px 0 8px">Kd.-Nr.: „'+esc(ncKd(itV("it.kd")||pr))+'“ (Projektname, falls oben keine eingetragen ist). Nach der Messung liest BauLog das Ergebnis selbst ein, trägt die Werte ins IT-Formular ein und legt Messprotokoll und Formular als Word unter „Protokolle“ ab.</div>';
  h+='<div class="row" style="gap:8px;flex-wrap:wrap"><button type="button" class="primary" data-nca="start"'+(ready?'':' disabled')+'>Netzwerkcheck starten</button><button type="button" data-nca="read">Ergebnis jetzt einlesen</button><button type="button" data-nca="setup">'+(ready?"Einrichtung erneuern":"Laptop einrichten (einmalig)")+'</button><button type="button" data-nca="check">Einrichtung prüfen</button></div>';
  if(!ready) h+='<div class="help" style="margin:6px 0 0">Einmalig: 1. Team-Ordner verbinden (oben), 2. „Laptop einrichten“, 3. im Explorer BauLog-Einrichten.cmd doppelklicken.</div>';
  return h+'<div class="help" id="ncMsg" style="margin:6px 0 0">'+esc(nc.msg)+'</div></div>';
}
(function(){
  var _h=itnHtml; itnHtml=function(pr){ var s=_h(pr), i=s.indexOf('<div class="rmc"><b>1 · Werkzeug'); var x=ncHtml(pr); return i>0?s.slice(0,i)+x+s.slice(i):s+x };
  $("pjBody").addEventListener("click",function(e){ var b=e.target.closest("[data-nca]"); if(!b) return; var a=b.getAttribute("data-nca");
    if(a==="setup") ncSetup(); else if(a==="start") ncStart(); else if(a==="read") ncManual(); else if(a==="check") ncCheck() });
})();
