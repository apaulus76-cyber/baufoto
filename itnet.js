"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Netzwerkcheck (Projekt → IT & Technik → Netzwerkcheck).
   Der Check selbst (HS-Netzwerkcheck, PowerShell) läuft IMMER am Windows-Laptop oder am Kunden-PC, nie am iPad. BauLog
   - verwaltet das Werkzeug (einmal einlesen, danach beliebig viele USB-Sticks erzeugen),
   - liest die Ergebnisse (daten.json, auch viele auf einmal oder den ganzen Ordner „Ergebnisse“) ein,
   - trägt Messwerte in die IT-Felder ein (leere Felder; abweichende Werte werden als Hinweis angeboten),
   - zeigt Ampel je Prüfpunkt, WLAN-Raumvergleich und legt offene Punkte als Aufgaben an.
   Das Werkzeug liegt NICHT in der öffentlichen App, sondern nur auf deinem Gerät (Speicher dieser App). */
var itn={msg:"",pend:null,tmsg:"",dir:""};
try{ itnHGet().then(function(h){ if(h) itn.dir=h.name }) }catch(e){}
var ITN_BOGEN={C1:"C1 Basis-Netzwerk",M1:"M1 LAN am Aufstellort",M2:"M2 WLAN",M3:"M3 Cloud-Scanner / Internet",M4:"M4 TRIOS",M5:"M5 Dentsply-Fertigung / mDNS",M6:"M6 CEREC SW / inLab CAM (PC)",M7:"M7 CEREC MC statische IP",M8:"M8 Workstation / PC",M9:"M9 Datenablage"};
var ITN_ST={OK:"O",PRUEFEN:"P",FEHLER:"F",NICHT_GEMESSEN:"N",INFO:"I"};
function itnH(s){ var h=5381,i; for(i=0;i<s.length;i++) h=((h<<5)+h+s.charCodeAt(i))>>>0; return h.toString(36) }
function itnPut(prefix,obj){ var s=JSON.stringify(obj), i=0, n=0; while(i<s.length){ itSet(prefix+"."+n,s.slice(i,i+1800)); i+=1800; n++ } for(var j=n;itV(prefix+"."+j);j++) itSet(prefix+"."+j,"") }
function itnGet(prefix){ var s="", i=0, v; while((v=itV(prefix+"."+i))){ s+=v; i++ } try{ return JSON.parse(s) }catch(e){ return null } }
function itnRuns(){
  var a=[]; Object.keys(it.kv||{}).forEach(function(k){ if(/^nc\.[a-z0-9]+$/.test(k)&&it.kv[k].v){ try{ var r=JSON.parse(it.kv[k].v); if(r&&r.id&&r.k==="ps") a.push(r) }catch(e){} } });
  return a.sort(function(x,y){ return y.t-x.t });
}
function itnDe(t){ var d=new Date(t); return d.toLocaleDateString("de-DE")+" "+d.toLocaleTimeString("de-DE",{hour:"2-digit",minute:"2-digit"}) }
function itnNum(v){ return v==null||v===""?"":String(Math.round(+v*10)/10).replace(".",",") }
/* ---------- Auswertung einer daten.json ---------- */
function itnVerdict(pp){
  var rel=pp.filter(function(x){ return (x.Bogen==="M2"&&/^(OK|PRUEFEN|FEHLER)$/.test(x.Status))||x.Punkt==="Latenz Internet"||x.Punkt==="Jitter Internet" });
  function sh(c){ return c.Punkt.replace(/ \(.*$/,"").replace("Signalstärke","Signal").replace(/^Verbindungsrate.*/,"Rate").replace(/^Frequenzband.*/,"Band").replace(/^Ping Router.*/,"Ping") }
  var bad=rel.filter(function(x){return x.Status==="FEHLER"}), chk=rel.filter(function(x){return x.Status==="PRUEFEN"});
  if(bad.length) return ["F","Mangel: "+sh(bad[0])]; if(chk.length) return ["P","Prüfen: "+sh(chk[0])]; if(rel.length) return ["O","OK"]; return ["I","-"];
}
function itnParse(text,name){
  var j; try{ j=JSON.parse(String(text).replace(/^﻿/,"")) }catch(e){ throw new Error(name+": keine gültige JSON-Datei") }
  if(!j||!Array.isArray(j.Pruefpunkte)||!j.Meta) throw new Error(name+": keine daten.json des HS-Netzwerkchecks");
  var M=j.Meta, d=j.Daten||{}, pp=j.Pruefpunkte, cnt={OK:0,PRUEFEN:0,FEHLER:0};
  pp.forEach(function(x){ if(cnt[x.Status]!==undefined) cnt[x.Status]++ });
  var rec={id:"n"+itnH([j.Zeitpunkt,M.Computer,M.Raum,M.Modus].join("|")),t:Date.parse(j.Zeitpunkt)||Date.now(),k:"ps",m:String(M.Modus||"").slice(0,12),w:String(M.Raum||"").slice(0,40),pc:String(M.Computer||"").slice(0,30),cad:M.IstCadPc?1:0,kd:String(M.KdNr||"").slice(0,20),tv:String(j.Tool||"").slice(0,40),cnt:cnt};
  if(d.WLAN&&d.WLAN.SSID){ var v=itnVerdict(pp), w=d.WLAN, g=d.PingGateway||{}, pi=d.PingInternet||{}, sp=d.Speedtest||{};
    rec.rw={ssid:String(w.SSID).slice(0,32),bssid:String(w.BSSID||"").slice(0,20),band:(w.Kanal==null?"gesperrt":(+w.Kanal>14||/^(5|6)/.test(w.Band||""))?"5 GHz":"2,4 GHz"),ch:w.Kanal==null?"":w.Kanal,sig:w.SignalProzent==null?"":w.SignalProzent,dbm:w.dBm==null?"":w.dBm,rate:w.RxMbit==null?"":w.RxMbit,pg:g.Avg==null?"":g.Avg,lat:pi.Avg==null?"":pi.Avg,jit:pi.Jitter==null?"":pi.Jitter,dn:sp.DownMbit==null?"":sp.DownMbit,up:sp.UpMbit==null?"":sp.UpMbit,v:v} }
  var pts=pp.filter(function(x){ return x.Status!=="INFO" }).slice(0,70).map(function(x){ return [x.Bogen,String(x.Punkt).slice(0,70),String(x.Wert).slice(0,90),ITN_ST[x.Status]||"I",String(x.Hinweis||"").slice(0,120)] });
  return {rec:rec,pts:pts,j:j};
}
/* Vorschläge für IT-Felder aus einer Messung: [Feld, Wert, abweichend anbieten?] */
function itnProposals(j){
  var d=j.Daten||{}, pa=d.PrimaerAdapter||{}, pp=j.Pruefpunkte||[], o=[];
  function add(k,v,diff){ if(v!==undefined&&v!==null&&String(v).trim()!=="") o.push([k,String(v).trim().slice(0,300),!!diff]) }
  var lan=pa.Typ&&/Ethernet/.test(pa.Typ);
  add("it.gw",(pa.Gateway||[])[0],1); add("it.dns",(pa.DNS||[]).join(" / "),1);
  if(pa.DHCP!==undefined&&pa.DHCP!==null) add("it.dhcp",pa.DHCP?"Ja":"Nein",1);
  var ip=(pa.IPv4||[])[0]; if(ip) add("it.sub",ip.replace(/\.\d+$/,".0")+" (Maske prüfen)",0);
  if(lan&&d.Speedtest&&d.Speedtest.DownMbit) add("it.bw",itnNum(d.Speedtest.DownMbit)+" / "+itnNum(d.Speedtest.UpMbit)+" (Richtwert, gemessen)",0);
  pp.forEach(function(x){
    if(/^Router \(Hersteller/.test(x.Punkt)&&x.Wert&&!/nicht erkannt/.test(x.Wert)) add("it.router",x.Wert,1);
    if(/^HTTPS/.test(x.Punkt)&&x.Status==="OK") add("it.inet","Ja",0);
  });
  var sp=(j.Daten.Adapter||[]).filter(function(a){return a&&/Ethernet/.test(a.Typ||"")&&a.SpeedMbit}).map(function(a){return +a.SpeedMbit});
  if(sp.length){ add("it.gig",Math.max.apply(null,sp)>=1000?"Ja":"Nein",1) }
  var w=d.WLAN; if(w&&w.SSID){ add("wl.has","Ja",0); add("wl.ssid",w.SSID,0); if(w.Kanal!=null) add("wl.band",(+w.Kanal>14||/^(5|6)/.test(w.Band||""))?"5 GHz":"2,4 GHz",0); if(w.Funktyp) add("wl.std",w.Funktyp,0) }
  if(j.Meta&&j.Meta.IstCadPc){
    var map={"Betriebssystem":"os","Prozessor (CPU)":"cpu","Arbeitsspeicher (RAM)":"ram","Grafikkarte (GPU)":"gpu","Bildschirm":"scr","USB 3.0":"usb"};
    pp.forEach(function(x){ if(x.Bogen!=="M8") return; var k=map[x.Punkt]; if(!k&&/^Freier Speicher/.test(x.Punkt)) k="ssd"; if(!k) return; add("pc."+k+".v",x.Wert,0); if(x.Status==="OK") add("pc."+k+".ok","1",0) });
  }
  return o;
}
function itnNorm(s){ return String(s||"").toLowerCase().replace(/\s+/g," ").trim() }
function itnApply(run){
  var fill=0, diffs=0, key;
  itnProposals(run.j).forEach(function(p){
    var cur=itV(p[0]);
    if(!cur){ itSet(p[0],p[1]); fill++; itSet("nd."+p[0],""); return }
    if(itnNorm(cur)===itnNorm(p[1])||!p[2]){ return }
    if(p[0]==="it.sub"&&cur.split(".").slice(0,3).join(".")===p[1].split(".").slice(0,3).join(".")) return;
    itSet("nd."+p[0],JSON.stringify({v:p[1],t:run.rec.t,w:run.rec.w})); diffs++;
  });
  return {fill:fill,diffs:diffs};
}
function itnStore(run){
  itSet("nc."+run.rec.id,JSON.stringify(run.rec)); itnPut("np."+run.rec.id,run.pts);
}
function itnRemove(id){ itSet("nc."+id,""); var i=0; while(itV("np."+id+"."+i)){ itSet("np."+id+"."+i,""); i++ } }
function itnFieldLabel(k){ var lab=k; itAllSpecRows().forEach(function(x){ if(x.f.k===k) lab=x.f.l; else if(x.f.k&&k.indexOf(x.f.k+".")===0) lab=x.f.l+" ("+k.slice(x.f.k.length+1)+")" }); return lab }
/* Einlesen mehrerer Dateien */
function itnReadText(f){ return new Promise(function(res,rej){ var r=new FileReader(); r.onload=function(){ res(String(r.result||"")) }; r.onerror=function(){ rej(new Error(f.name+": nicht lesbar")) }; r.readAsText(f) }) }
function itnImportFiles(files){
  var list=Array.prototype.slice.call(files||[]).filter(function(f){ return /daten\.json$/i.test(f.name)||(/\.json$/i.test(f.name)&&f.size<2000000) });
  if(!list.length){ itn.msg="Keine daten.json gefunden. Wähle die Dateien daten.json aus den Messordnern oder den ganzen Ordner „Ergebnisse“."; itnPaint(); return Promise.resolve() }
  var runs=[], bad=[], chain=Promise.resolve();
  list.forEach(function(f){ chain=chain.then(function(){ return itnReadText(f) }).then(function(t){ try{ runs.push(itnParse(t,f.name)) }catch(e){ bad.push(e.message) } },function(e){ bad.push(e.message) }) });
  return chain.then(function(){
    var seen={}; runs=runs.filter(function(r){ if(seen[r.rec.id]) return false; seen[r.rec.id]=1; return true }).sort(function(a,b){ return a.rec.t-b.rec.t });
    var kd=itV("it.kd"), foreign=kd?runs.filter(function(r){ return r.rec.kd&&itnNorm(r.rec.kd)!==itnNorm(kd) }):[];
    if(foreign.length){ itn.pend=runs; itn.msg="Achtung: "+foreign.length+" Messung(en) gehören zur Kd.-Nr. "+foreign[0].rec.kd+", dieses Projekt hat Kd.-Nr. "+kd+". Falsches Projekt? Nur übernehmen, wenn es wirklich dasselbe Projekt ist."; pjRender(); return }
    itnCommit(runs,bad);
  });
}
function itnCommit(runs,bad){
  var isNew=0, dup=0, fill=0, diffs=0;
  runs.forEach(function(r){ if(itV("nc."+r.rec.id)){ dup++; return } isNew++; itnStore(r); var a=itnApply(r); fill+=a.fill; diffs+=a.diffs; if(!itV("it.kd")&&r.rec.kd) itSet("it.kd",r.rec.kd) });
  itn.pend=null;
  itn.msg=(isNew?isNew+" Messung(en) eingelesen, "+fill+" IT-Feld(er) ergänzt"+(diffs?", "+diffs+" abweichende Wert(e) unten zur Entscheidung.":"."):"Keine neue Messung.")+(dup?" "+dup+" war(en) schon vorhanden.":"")+(bad&&bad.length?" Nicht gelesen: "+bad.join("; "):"");
  if(isNew) itn.msg+=" Die Datei(en) kannst du jetzt vom Stick löschen (enthalten Netzwerkdaten des Kunden).";
  if(!$("projSet").hidden&&pj.tab==="it") pjRender();
}
function itnPaint(){ var e=$("itnMsg"); if(e) e.textContent=itn.msg; var t=$("itnTMsg"); if(t) t.textContent=itn.tmsg }
/* ---------- Werkzeug (Netzwerkcheck-Paket) ---------- */
function itnTool(){ return store.get("bf_nctool",null) }
function itnSha(u8a){ return crypto.subtle.digest("SHA-256",u8a).then(function(b){ return Array.prototype.map.call(new Uint8Array(b),function(x){return ("0"+x.toString(16)).slice(-2)}).join("").toUpperCase() }) }
function itnUnzipAll(buf){
  var u=new Uint8Array(buf), dv=new DataView(u.buffer), e=-1, i;
  for(i=u.length-22;i>=Math.max(0,u.length-70000);i--){ if(dv.getUint32(i,true)===0x06054b50){ e=i; break } }
  if(e<0) return Promise.reject(new Error("Keine gültige ZIP-Datei."));
  var n=dv.getUint16(e+10,true), p=dv.getUint32(e+16,true), jobs=[], dec=new TextDecoder(), out=[];
  for(i=0;i<n;i++){
    if(dv.getUint32(p,true)!==0x02014b50) break;
    var meth=dv.getUint16(p+10,true), csz=dv.getUint32(p+20,true), nl=dv.getUint16(p+28,true), xl=dv.getUint16(p+30,true), cl=dv.getUint16(p+32,true), lo=dv.getUint32(p+42,true), name=dec.decode(u.subarray(p+46,p+46+nl));
    p+=46+nl+xl+cl; if(/\/$/.test(name)) continue;
    (function(name,meth,csz,lo){
      var lnl=dv.getUint16(lo+26,true), lxl=dv.getUint16(lo+28,true), st=lo+30+lnl+lxl, data=u.subarray(st,st+csz);
      jobs.push((meth===0?Promise.resolve(data):meth===8?ifInflate(data):Promise.reject(new Error("Unbekanntes Packformat"))).then(function(d){ out.push({p:name.replace(/\\/g,"/"),d:d}) }));
    })(name,meth,csz,lo);
  }
  return Promise.all(jobs).then(function(){ return out });
}
function itnFileBytes(f){ return new Promise(function(res,rej){ var r=new FileReader(); r.onload=function(){ res(new Uint8Array(r.result)) }; r.onerror=function(){ rej(new Error(f.name+": nicht lesbar")) }; r.readAsArrayBuffer(f) }) }
function itnToolFromFiles(files){
  files=Array.prototype.slice.call(files||[]); if(!files.length) return;
  var all=[], chain=Promise.resolve();
  files.forEach(function(f){ chain=chain.then(function(){ return itnFileBytes(f) }).then(function(b){
    if(/\.zip$/i.test(f.name)) return itnUnzipAll(b.buffer).then(function(l){ l.forEach(function(x){ all.push(x) }) });
    all.push({p:(f.webkitRelativePath||f.name).replace(/\\/g,"/"),d:b});
  }) });
  chain.then(function(){
    all=all.filter(function(x){ return !/(^|\/)(Ergebnisse|__MACOSX)(\/|$)/.test(x.p)&&!/(^|\/)\.[^/]*$/.test(x.p) });
    var roots={}; all.forEach(function(x){ roots[x.p.split("/")[0]]=1 });
    if(Object.keys(roots).length===1&&all.every(function(x){return x.p.indexOf("/")>0})) all.forEach(function(x){ x.p=x.p.split("/").slice(1).join("/") });
    var ps=all.filter(function(x){ return /(^|\/)HS-Netzwerkcheck\.ps1$/i.test(x.p) }), cfg=all.filter(function(x){ return /(^|\/)config\.json$/i.test(x.p) });
    if(!ps.length||!cfg.length) throw new Error("Im Paket fehlen HS-Netzwerkcheck.ps1 und config.json (Ordner „tool“). Wähle die ZIP-Datei des Netzwerkchecks oder den entpackten Ordner.");
    var ver=/ToolVersion\s*=\s*'([^']+)'/.exec(new TextDecoder().decode(ps[0].d)); ver=ver?ver[1]:"";
    var total=0; all.forEach(function(x){ total+=x.d.length }); if(total>1500000) throw new Error("Das Paket ist zu groß für den Gerätespeicher ("+Math.round(total/1000)+" kB).");
    return Promise.all(all.map(function(x){ return itnSha(x.d).then(function(h){ return {p:x.p,s:x.d.length,h:h,b:ztB64(x.d)} }) })).then(function(fl){
      store.set("bf_nctool",{ver:ver,ts:Date.now(),files:fl});
      itn.tmsg="Werkzeug eingelesen: Version "+(ver||"?")+", "+fl.length+" Datei(en).";
      if(!$("projSet").hidden&&pj.tab==="it") pjRender();
    });
  }).catch(function(e){ itn.tmsg=e.message; itnPaint() });
}
function itnToolFiles(){
  var t=itnTool(); if(!t) return Promise.resolve(null);
  var files=t.files.map(function(f){ return {p:f.p,d:ztUnB64(f.b)} }), jobs=[];
  files.forEach(function(f){
    if(/(^|\/)HS-Netzwerkcheck\.ps1$/i.test(f.p)){
      var d=f.d, bom=d.length>2&&d[0]===0xEF&&d[1]===0xBB&&d[2]===0xBF, ascii=true; for(var i=0;i<d.length;i++) if(d[i]>127){ ascii=false; break }
      if(!bom&&!ascii){ var n=new Uint8Array(d.length+3); n.set([0xEF,0xBB,0xBF],0); n.set(d,3); f.d=n; f.bom=1 }
    }
  });
  var changed=files.some(function(f){return f.bom});
  var kd=String(itV("it.kd")||"").replace(/[^\w .\-]/g,"").slice(0,30), enc=new TextEncoder();
  files=files.filter(function(f){ return !/^(Start-Netzwerkcheck\.cmd|LIESMICH\.txt)$/i.test(f.p) });
  files.push({p:"Start-Netzwerkcheck.cmd",d:enc.encode(["@echo off","chcp 65001 >nul","cd /d \"%~dp0\"","if /i \"%~dp0\"==\"%TEMP%\\\" goto :zip","echo %~dp0 | findstr /i /c:\"\\Temp\\\" >nul && goto :zip","if not exist \"%~dp0tool\\HS-Netzwerkcheck.ps1\" goto :miss","powershell -NoProfile -ExecutionPolicy Bypass -File \"%~dp0tool\\HS-Netzwerkcheck.ps1\""+(kd?" -KdNr \""+kd+"\"":""),"echo.","pause","exit /b","",":zip","echo Bitte zuerst den ZIP-Ordner entpacken (Rechtsklick, Alle extrahieren) oder den Stick benutzen.","pause","exit /b",":miss","echo Der Ordner tool wurde nicht gefunden. Start-Netzwerkcheck.cmd und der Ordner tool muessen zusammen liegen.","pause",""].join("\r\n"))});
  files.push({p:"LIESMICH.txt",d:enc.encode("\uFEFF"+["HS-Netzwerkcheck "+(t.ver||""),"","Ablauf beim Kunden:","1. Stick am Windows-PC oder Laptop einstecken.","2. Start-Netzwerkcheck.cmd doppelklicken.","3. Den Hinweisen folgen (ein Messort je Raum).","4. Stick am Laptop einstecken, in BauLog unter Projekt, IT & Technik, Netzwerkcheck den Ordner Ergebnisse einlesen.","5. Danach Dateien vom Stick loeschen (Netzwerkdaten des Kunden).","","Der Check liest nur und veraendert nichts am Rechner. Er laeuft nicht am iPad oder Handy.",""].join("\r\n"))});
  var ps=files.filter(function(f){ return /(^|\/)HS-Netzwerkcheck\.ps1$/i.test(f.p) })[0], cf=files.filter(function(f){ return /(^|\/)config\.json$/i.test(f.p) })[0];
  if(changed&&ps){
    var sums=files.filter(function(f){ return /(^|\/)PRUEFSUMMEN\.txt$/i.test(f.p) })[0], base=ps.p.replace(/HS-Netzwerkcheck\.ps1$/i,"");
    return Promise.all([itnSha(ps.d),cf?itnSha(cf.d):Promise.resolve("")]).then(function(h){
      var txt="SHA256-Prüfsummen HS-Netzwerkcheck "+(t.ver||"")+" (von BauLog neu erzeugt)\r\n"+h[0]+"  HS-Netzwerkcheck.ps1\r\n"+(h[1]?h[1]+"  config.json\r\n":"");
      var bytes=new TextEncoder().encode("﻿"+txt);
      if(sums) sums.d=bytes; else files.push({p:base+"PRUEFSUMMEN.txt",d:bytes});
      return files;
    });
  }
  return Promise.resolve(files);
}
function itnZipStick(files){
  return makeZip(files.map(function(f){ return {name:"HS-Netzwerkcheck/"+f.p,data:f.d} }));
}
function itnWriteDir(dir,files){
  var n=0, chain=Promise.resolve();
  function sub(h,parts){ return parts.reduce(function(p,nm){ return p.then(function(d){ return d.getDirectoryHandle(nm,{create:true}) }) },Promise.resolve(h)) }
  files.forEach(function(f){ chain=chain.then(function(){ var parts=f.p.split("/"), nm=parts.pop(); return sub(dir,parts).then(function(d){ return d.getFileHandle(nm,{create:true}) }).then(function(fh){ return fh.createWritable() }).then(function(w){ return w.write(f.d).then(function(){ return w.close() }) }).then(function(){ n++ }) }) });
  return chain.then(function(){ return dir.getDirectoryHandle("Ergebnisse",{create:true}) }).then(function(){ return n });
}
function itnMakeStick(mode){
  itnToolFiles().then(function(files){
    if(!files){ itn.tmsg="Noch kein Werkzeug eingelesen."; itnPaint(); return }
    if(mode==="zip"){ deliver(itnZipStick(files),"HS-Netzwerkcheck-Stick_"+new Date().toISOString().slice(0,10)+".zip","application/zip"); itn.tmsg="ZIP erstellt. Auf dem Laptop entpacken (Rechtsklick, Alle extrahieren), den Inhalt des Ordners HS-Netzwerkcheck auf den Stick kopieren."; itnPaint(); return }
    if(!window.showDirectoryPicker){ itn.tmsg="Direktes Schreiben auf den Stick geht nur in Chrome oder Edge am PC/Laptop. Nimm die ZIP-Datei."; itnPaint(); return }
    return window.showDirectoryPicker({mode:"readwrite"}).then(function(dir){ itn.tmsg="Schreibe auf „"+dir.name+"“ ..."; itnPaint(); return itnWriteDir(dir,files).then(function(n){ itn.tmsg=n+" Dateien auf „"+dir.name+"“ geschrieben (Ordner „tool“, Start-Datei, Ergebnisse). Stick am Kunden-PC einstecken und Start-Netzwerkcheck.cmd doppelklicken."; itnPaint() }) },function(e){ if(e&&e.name==="AbortError") return; itn.tmsg="Schreiben nicht möglich: "+((e&&e.message)||"Zugriff verweigert"); itnPaint() });
  }).catch(function(e){ itn.tmsg=e.message; itnPaint() });
}
/* ---------- Team-Ordner (OneDrive, offline) ---------- */
/* Der Ordner „6 Netzwerkcheck-Tool“ des Teams liegt über OneDrive auf dem Laptop. Er wird einmal gewählt (Chrome/Edge), der Zugriff bleibt gemerkt.
   Werkzeug dorthin schreiben und Ergebnisse von dort einlesen funktioniert offline; OneDrive gleicht später mit dem Team ab. */
function itnDb(){ return new Promise(function(res,rej){ var q=indexedDB.open("baulog-handles",1); q.onupgradeneeded=function(){ q.result.createObjectStore("h") }; q.onsuccess=function(){ res(q.result) }; q.onerror=function(){ rej(q.error) } }) }
function itnHGet(){ return itnDb().then(function(d){ return new Promise(function(res){ var r=d.transaction("h").objectStore("h").get("ncdir"); r.onsuccess=function(){ res(r.result||null) }; r.onerror=function(){ res(null) } }) }).catch(function(){ return null }) }
function itnHPut(h){ return itnDb().then(function(d){ return new Promise(function(res,rej){ var t=d.transaction("h","readwrite"); if(h) t.objectStore("h").put(h,"ncdir"); else t.objectStore("h").delete("ncdir"); t.oncomplete=function(){ res() }; t.onerror=function(){ rej(t.error) } }) }) }
function itnPerm(h,w){ var o={mode:w?"readwrite":"read"}; return h.queryPermission(o).then(function(p){ return p==="granted"?p:h.requestPermission(o) }).then(function(p){ return p==="granted" }) }
function itnScan(dir,depth,out){
  var it=dir.values?dir.values():null; if(!it) return Promise.resolve(out);
  function step(){ return it.next().then(function(r){ if(r.done) return out; var e=r.value;
    if(e.kind==="file"){ if(/\.json$/i.test(e.name)) return e.getFile().then(function(f){ if(/daten\.json$/i.test(f.name)||f.size<2000000) out.push(f) }).then(step); return step() }
    if(depth>0&&!/^(tool|Werkzeug)$/i.test(e.name)) return itnScan(e,depth-1,out).then(step); return step() }) }
  return step();
}
function itnTeamConnect(){
  if(!window.showDirectoryPicker){ itn.tmsg="Ordner verbinden geht nur in Chrome oder Edge am PC/Laptop. Auf dem iPad nimm „Ergebnisse einlesen“ mit Dateiauswahl."; itnPaint(); return }
  window.showDirectoryPicker({mode:"readwrite"}).then(function(h){ return itnHPut(h).then(function(){ itn.tmsg="Ordner „"+h.name+"“ verbunden. Er wird gemerkt."; itn.dir=h.name; pjRender() }) },function(e){ if(e&&e.name!=="AbortError"){ itn.tmsg="Nicht möglich: "+e.message; itnPaint() } });
}
function itnTeamForget(){ itnHPut(null).then(function(){ itn.dir=""; itn.tmsg="Ordner-Verbindung entfernt (Dateien bleiben unberührt)."; pjRender() }) }
function itnTeamTool(){
  itnHGet().then(function(h){ if(!h){ itn.tmsg="Erst den Team-Ordner verbinden."; itnPaint(); return } return itnPerm(h,true).then(function(ok){ if(!ok){ itn.tmsg="Zugriff nicht erlaubt."; itnPaint(); return }
    return itnToolFiles().then(function(files){ if(!files){ itn.tmsg="Noch kein Werkzeug eingelesen."; itnPaint(); return } return itnWriteDir(h,files).then(function(n){ itn.tmsg=n+" Dateien in „"+h.name+"“ geschrieben. OneDrive gleicht sie mit dem Team ab. Zum Messen den Ordner „"+h.name+"“ auf einen Stick kopieren oder das Team-Laufwerk am Messrechner öffnen."; itnPaint() }) }) }) }).catch(function(e){ itn.tmsg=e.message; itnPaint() });
}
function itnTeamRead(){
  itnHGet().then(function(h){ if(!h){ itn.msg="Erst den Team-Ordner verbinden."; itnPaint(); return } return itnPerm(h,false).then(function(ok){ if(!ok){ itn.msg="Zugriff nicht erlaubt."; itnPaint(); return }
    itn.msg="Lese „"+h.name+"“ ..."; itnPaint(); return itnScan(h,4,[]).then(function(fs){ return itnImportFiles(fs) }) }) }).catch(function(e){ itn.msg=e.message; itnPaint() });
}
/* ---------- Auswertung ---------- */
function itnLatest(){
  var m={}; itnRuns().forEach(function(r){ var k=r.m+"|"+r.w; if(!m[k]||r.t>m[k].t) m[k]=r }); return Object.keys(m).map(function(k){return m[k]});
}
function itnTodo(){
  var o=[]; itnLatest().forEach(function(r){ (itnGet("np."+r.id)||[]).forEach(function(x){ if(x[3]==="F"||x[3]==="P") o.push({s:x[3],b:x[0],p:x[1],w:x[2],h:x[4],o:r.w,t:r.t}) }) });
  return o.sort(function(a,b){ return (a.s==="F"?0:1)-(b.s==="F"?0:1)||a.b.localeCompare(b.b) });
}
function itnTasks(yellow){
  var pr=S.project, n=0, ex=0;
  itnTodo().forEach(function(x){
    if(x.s==="P"&&!yellow) return;
    var wer=x.b==="M8"?"Kunde / IT":"IT-Technik", was=("Netzwerk ("+x.o+"): "+x.p+" – "+x.w+(x.h?". "+x.h:"")).slice(0,300);
    if(tkFind(tkData(pr).list,was,wer)) ex++; else { tkAdd(pr,{was:was,wer:wer,status:"offen",src:"netzcheck"}); n++ }
  });
  itn.msg=n+" Aufgabe(n) angelegt"+(ex?", "+ex+" gab es schon":"")+". Zu finden unter „Aufgaben“.";
}
function itnRoomRows(){
  var rows=itnRuns().filter(function(r){ return r.rw }).sort(function(a,b){ return a.t-b.t }), seen={}, out=[];
  rows.forEach(function(r){ seen[r.w]=r }); Object.keys(seen).forEach(function(k){ out.push(seen[k]) });
  return out.sort(function(a,b){ return a.t-b.t });
}
function itnLines(){
  var L=[], P=function(t){L.push({t:t})}, H=function(t){L.push({t:t,b:1,g:4})};
  var lat=itnLatest(); if(!lat.length){ P("keine Messung eingelesen"); return L }
  lat.forEach(function(r){ P(itnDe(r.t)+" · "+({Komplett:"Komplettcheck",WLAN:"WLAN-Raummessung",Geraete:"Geräteprüfung"}[r.m]||r.m)+" · "+r.w+" · Rechner "+r.pc+(r.cad?" (CAD-PC)":"")+" · "+r.cnt.OK+" OK, "+r.cnt.PRUEFEN+" prüfen, "+r.cnt.FEHLER+" nicht erfüllt") });
  var td=itnTodo(); H("Handlungsbedarf"); if(td.length) td.forEach(function(x){ P("- "+(x.s==="F"?"NICHT ERFÜLLT: ":"Prüfen: ")+x.p+" ("+x.o+"): "+x.w+(x.h?" - "+x.h:"")) }); else P("keine roten oder gelben Punkte");
  var rr=itnRoomRows(); if(rr.length){ H("WLAN-Raumvergleich (Anlage C2)"); rr.forEach(function(r,i){ var w=r.rw; P((i+1)+". "+r.w+": AP "+w.bssid+", "+w.band+(w.ch!==""?" Kanal "+w.ch:"")+", Signal "+(w.sig!==""?w.sig+" % / "+w.dbm+" dBm":"-")+", Rate "+itnNum(w.rate)+" Mbit/s, Ping Router "+itnNum(w.pg)+" ms, Latenz "+itnNum(w.lat)+" ms, Jitter "+itnNum(w.jit)+" ms, "+(w.dn!==""?itnNum(w.dn)+" / "+itnNum(w.up)+" Mbit/s":"kein Speedtest")+" -> "+w.v[1]) }) }
  return L;
}
/* ---------- Anzeige ---------- */
function itnCard(r){
  var pts=itnGet("np."+r.id)||[], by={};
  pts.forEach(function(x){ (by[x[0]]=by[x[0]]||[]).push(x) });
  var col={F:"#B3261E",P:"#8a5a00",O:"#1E7B4F",N:"#667085"}, txt={F:"nicht erfüllt",P:"prüfen",O:"OK",N:"nicht gemessen"};
  var h='<details class="rmc" data-id="'+esc(r.id)+'"><summary><b>'+esc(itnDe(r.t))+'</b> · '+esc({Komplett:"Komplettcheck",WLAN:"WLAN-Raummessung",Geraete:"Geräteprüfung"}[r.m]||r.m)+' · '+esc(r.w)+' · <span style="color:#1E7B4F">'+r.cnt.OK+' OK</span> · <span style="color:#8a5a00">'+r.cnt.PRUEFEN+' prüfen</span> · <span style="color:#B3261E">'+r.cnt.FEHLER+' nicht erfüllt</span></summary><div class="help" style="margin:4px 0">Rechner '+esc(r.pc)+(r.cad?' (CAD-PC)':'')+' · Kd.-Nr. '+esc(r.kd)+' · '+esc(r.tv)+'</div>';
  Object.keys(by).sort().forEach(function(b){ h+='<div style="margin:8px 0 2px"><b>'+esc(ITN_BOGEN[b]||b)+'</b></div>'+by[b].map(function(x){ return '<div style="margin:2px 0;padding-left:8px;border-left:4px solid '+(col[x[3]]||"#999")+'"><b style="color:'+(col[x[3]]||"inherit")+'">'+(txt[x[3]]||"")+'</b>: '+esc(x[1])+' – '+esc(x[2])+(x[4]&&x[3]!=="O"?'<div class="help" style="margin:0">'+esc(x[4])+'</div>':'')+'</div>' }).join("") });
  return h+'<div class="acts"><button type="button" class="small danger" data-itn="del">Messung entfernen</button></div></details>';
}
function itnHtml(pr){
  var h='<h3 style="margin:12px 0 4px">Netzwerkcheck</h3>';
  h+='<div class="rmc"><b>So läuft es ab</b><ol style="margin:6px 0 0 18px"><li>Hier unten das Werkzeug einmal einlesen und einen <b>USB-Stick erstellen</b> (am Laptop).</li><li>Stick am <b>Kunden-PC oder Techniker-Laptop (Windows)</b> einstecken, <b>Start-Netzwerkcheck.cmd</b> doppelklicken. Beim Check die Kd.-Nr. unten eingeben (ein Messort je Raum). Der Check läuft nie am iPad oder Handy.</li><li>Stick am Laptop einstecken, hier <b>Ergebnisse einlesen</b>: den ganzen Ordner „Ergebnisse“ wählen (oder einzelne daten.json). Das geht auch am iPad, wenn die Dateien dort liegen.</li><li>BauLog trägt die Werte in die IT-Felder ein, zeigt die Ampel und den WLAN-Raumvergleich und legt offene Punkte als Aufgaben an.</li><li>Dateien vom Stick löschen (Netzwerkdaten des Kunden).</li></ol></div>';
  h+='<div class="rmc"><div class="itgrid"><div class="field"><label>Kd.-Nr. für den Check</label><input type="text" data-itf="it.kd" value="'+esc(itV("it.kd"))+'" maxlength="30" placeholder="z. B. 94353" autocomplete="off"></div></div><div class="help">Diese Nummer gibst du im Check ein. BauLog erkennt damit beim Einlesen, ob eine Messung zu diesem Projekt gehört.</div></div>';
  var t=itnTool();
  h+='<div class="rmc"><b>Team-Ordner (OneDrive, funktioniert offline)</b><div class="help" style="margin:4px 0 8px">'+(itn.dir?'Verbunden mit <b>'+esc(itn.dir)+'</b>. Lege im Team einen Kanal „6 Netzwerkcheck-Tool“ an und wähle seinen Ordner im OneDrive deines Laptops. Das Werkzeug und alle Messergebnisse liegen dann dort, auch ohne Internet, und OneDrive gleicht später mit dem Team ab.':'Lege im Team einen Kanal „6 Netzwerkcheck-Tool“ an und wähle einmal seinen Ordner im OneDrive deines Laptops (nur Chrome/Edge am PC). Danach schreibt BauLog das Werkzeug dorthin und liest die Ergebnisse von dort, auch ohne Internet.')+'</div><div class="acts"><button type="button" class="primary" data-itn="tConn">'+(itn.dir?'Anderen Ordner wählen':'Team-Ordner verbinden')+'</button><button type="button" data-itn="tTool"'+(itn.dir&&t?'':' disabled')+'>Werkzeug in Team-Ordner schreiben</button><button type="button" data-itn="tRead"'+(itn.dir?'':' disabled')+'>Ergebnisse aus Team-Ordner einlesen</button>'+(itn.dir?'<button type="button" class="small" data-itn="tOff">Verbindung lösen</button>':'')+'</div></div>';
  h+='<div class="rmc"><b>1 · Werkzeug und USB-Stick</b><div class="help" style="margin:4px 0 8px">'+(t?'Eingelesen: Version <b>'+esc(t.ver||"?")+'</b>, '+t.files.length+' Dateien, '+esc(itnDe(t.ts))+'. Das Werkzeug liegt nur auf diesem Gerät und nicht in der öffentlichen App.':'Noch kein Werkzeug auf diesem Gerät. Lies es einmal ein: die ZIP-Datei des Netzwerkchecks (z. B. „HS-Netzwerkcheck.zip“) oder den entpackten Ordner. Danach kannst du beliebig viele Sticks erzeugen, auch wenn dein Stick kaputt geht.')+'</div>';
  h+='<div class="row" style="gap:8px;flex-wrap:wrap"><label class="btn" style="min-height:44px;display:inline-flex;align-items:center;padding:0 14px;cursor:pointer">ZIP / Dateien wählen<input type="file" id="itnToolZip" accept=".zip,.ps1,.json,.cmd,.txt" multiple hidden></label><label class="btn" style="min-height:44px;display:inline-flex;align-items:center;padding:0 14px;cursor:pointer">Ordner wählen<input type="file" id="itnToolDir" webkitdirectory hidden></label></div>';
  h+='<div class="acts"><button type="button" class="primary" data-itn="stick"'+(t?'':' disabled')+'>Auf USB-Stick schreiben</button><button type="button" data-itn="zip"'+(t?'':' disabled')+'>Als ZIP herunterladen</button></div><div class="help" id="itnTMsg">'+esc(itn.tmsg)+'</div></div>';
  h+='<div class="rmc"><b>2 · Ergebnisse einlesen</b><div class="help" style="margin:4px 0 8px">Den Ordner „Ergebnisse“ vom Stick wählen (BauLog findet alle daten.json darin) oder einzelne Dateien. Doppelte Messungen werden erkannt und übersprungen.</div><div class="row" style="gap:8px;flex-wrap:wrap"><label class="btn" style="min-height:44px;display:inline-flex;align-items:center;padding:0 14px;cursor:pointer">Ordner „Ergebnisse“ wählen<input type="file" id="itnResDir" webkitdirectory hidden></label><label class="btn" style="min-height:44px;display:inline-flex;align-items:center;padding:0 14px;cursor:pointer">Dateien wählen<input type="file" id="itnRes" accept=".json,application/json" multiple hidden></label></div>';
  if(itn.pend) h+='<div class="acts"><button type="button" class="danger" data-itn="pendOk">Trotzdem übernehmen</button><button type="button" data-itn="pendNo">Verwerfen</button></div>';
  h+='<div class="help" id="itnMsg">'+esc(itn.msg)+'</div></div>';
  var diffs=[]; Object.keys(it.kv||{}).forEach(function(k){ if(/^nd\./.test(k)&&it.kv[k].v){ try{ var o=JSON.parse(it.kv[k].v); diffs.push({k:k.slice(3),o:o}) }catch(e){} } });
  if(diffs.length) h+='<div class="rmc" style="border:2px solid #8a5a00"><b>Abweichungen zwischen Messung und deinen Angaben</b><div class="help" style="margin:4px 0">Die Messung ergab etwas anderes als im IT-Feld steht. Entscheide je Feld.</div>'+diffs.map(function(d){ return '<div class="itnd" data-k="'+esc(d.k)+'" style="margin:8px 0;padding:6px 0;border-top:1px solid var(--line)"><b>'+esc(itnFieldLabel(d.k))+'</b><div>Eingetragen: <b>'+esc(itV(d.k)||"–")+'</b></div><div>Gemessen: <b>'+esc(d.o.v)+'</b> <span class="help">('+esc(d.o.w||"")+', '+esc(itnDe(d.o.t))+')</span></div><div class="acts"><button type="button" class="small primary" data-itn="dTake">Messwert übernehmen</button><button type="button" class="small" data-itn="dKeep">Eigenen Wert behalten</button></div></div>' }).join("")+'</div>';
  var rr=itnRoomRows();
  if(rr.length){ h+='<h3 style="margin:14px 0 4px">WLAN-Raumvergleich (Anlage C2)</h3><div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:13px"><tr>'+["Raum","Access Point","Band / Kanal","Signal","Rate","Ping Router","Latenz","Jitter","Down / Up","Bewertung"].map(function(c){return '<th style="text-align:left;padding:4px;border-bottom:1px solid var(--line)">'+c+'</th>'}).join("")+'</tr>'+rr.map(function(r){ var w=r.rw, c=w.v[0]==="F"?"#B3261E":w.v[0]==="P"?"#8a5a00":"#1E7B4F"; return '<tr><td style="padding:4px"><b>'+esc(r.w)+'</b></td><td>'+esc(w.bssid)+'</td><td>'+esc(w.band)+(w.ch!==""?' / '+esc(w.ch):'')+'</td><td>'+(w.sig!==""?esc(w.sig)+' % / '+esc(w.dbm)+' dBm':'–')+'</td><td>'+esc(itnNum(w.rate))+'</td><td>'+esc(itnNum(w.pg))+' ms</td><td>'+esc(itnNum(w.lat))+' ms</td><td>'+esc(itnNum(w.jit))+' ms</td><td>'+(w.dn!==""?esc(itnNum(w.dn))+' / '+esc(itnNum(w.up)):'–')+'</td><td style="color:'+c+';font-weight:700">'+esc(w.v[1])+'</td></tr>' }).join("")+'</table></div>' }
  var td=itnTodo();
  if(itnRuns().length){ h+='<h3 style="margin:14px 0 4px">Handlungsbedarf</h3>'+(td.length?td.map(function(x){ return '<div style="margin:3px 0;padding-left:8px;border-left:4px solid '+(x.s==="F"?"#B3261E":"#8a5a00")+'"><b style="color:'+(x.s==="F"?"#B3261E":"#8a5a00")+'">'+(x.s==="F"?"Nicht erfüllt":"Prüfen")+'</b>: '+esc(x.p)+' – '+esc(x.w)+' <span class="help">('+esc(x.o)+')</span>'+(x.h?'<div class="help" style="margin:0">'+esc(x.h)+'</div>':'')+'</div>' }).join(""):'<div class="help">Keine roten oder gelben Punkte.</div>')+'<div class="acts"><button type="button" class="primary" data-itn="tasks"'+(td.length?'':' disabled')+'>Rote Punkte als Aufgaben anlegen</button><button type="button" data-itn="tasksY"'+(td.length?'':' disabled')+'>Rote und gelbe als Aufgaben</button></div>';
    h+='<h3 style="margin:14px 0 4px">Messungen (Ampel je Prüfpunkt)</h3>'+itnRuns().map(itnCard).join("") } else h+='<div class="empty">Noch keine Messung eingelesen.</div>';
  return h;
}
/* ---------- Bedienung ---------- */
$("pjBody").addEventListener("change",function(e){
  var t=e.target; if(pj.tab!=="it"||!t.files||!t.files.length) return;
  if(t.id==="itnToolZip"||t.id==="itnToolDir"){ itnToolFromFiles(t.files); t.value=""; return }
  if(t.id==="itnRes"||t.id==="itnResDir"){ itnImportFiles(t.files).then(function(){ t.value="" }); return }
});
$("pjBody").addEventListener("click",function(e){
  var t=e.target.closest("[data-itn]"); if(!t||pj.tab!=="it") return; var a=t.getAttribute("data-itn"), pr=S.project; if(!pr||!itOn(pr)) return;
  if(a==="tConn"){ itnTeamConnect(); return } if(a==="tTool"){ itnTeamTool(); return } if(a==="tRead"){ itnTeamRead(); return } if(a==="tOff"){ itnTeamForget(); return }
  if(a==="stick"){ itnMakeStick("dir"); return } if(a==="zip"){ itnMakeStick("zip"); return }
  if(a==="pendOk"){ itnCommit(itn.pend||[],[]); return } if(a==="pendNo"){ itn.pend=null; itn.msg="Verworfen."; pjRender(); return }
  if(a==="del"){ itnRemove(t.closest("[data-id]").getAttribute("data-id")); pjRender(); return }
  if(a==="dTake"||a==="dKeep"){ var k=t.closest(".itnd").getAttribute("data-k"); if(a==="dTake"){ try{ itSet(k,JSON.parse(itV("nd."+k)).v) }catch(er){} } itSet("nd."+k,""); pjRender(); return }
  if(a==="tasks"||a==="tasksY"){ itnTasks(a==="tasksY"); pjRender(); return }
});
