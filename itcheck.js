"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Projekt → „IT & Technik“. Checkliste Montageleitung, IT und Netzwerk (Zuständige, IP-Bereich, Fremd-IT), Geräte mit IP,
   Röntgen, CAD/CAM und Netzwerkcheck. Alles steht VERSCHLÜSSELT (AES-GCM, Schlüssel aus deinem Kennwort) auf dem Gerät und als Datei IT_rN.json
   im Projektordner. Ohne Kennwort ist nichts lesbar. Das Kennwort bleibt im Arbeitsspeicher; nur wenn du „merken“ wählst, speichert es dieses Gerät.
   Weitergabe an Techniker: PDF-Report oder Einsatzbrief, beides entsteht erst nach dem Entsperren. Passwörter und Zugangsdaten gehören nicht hinein. */
var it={pw:"",pr:"",kv:null,sec:"ck",msg:"",last:0,dirty:false,chain:Promise.resolve(),st:0,net:{run:false,msg:"",f:{}},open:{}};
try{ it.pw=sessionStorage.getItem("bf_itpw_s")||"" }catch(e){}
var IT_YN=["","Ja","Nein","unklar"];
var IT_REF_NET="Anforderungen am Betriebspunkt (Herstellerangaben): LAN mind. 100 Mbit/s, besser 1 Gbit/s. WLAN 300 Mbit/s, 802.11ac oder besser, WPA2/WPA3. Router: DHCP, IPv4/IPv6. Primescan 2 / Primescan Connect (DS Core): mind. 25 Mbit/s Up und Down je Scanner, Latenz max. 100 ms, Jitter max. 5 ms, Scanner zu Access Point max. 5 m ohne Wand. TRIOS: Netzwerk mind. 2/2 Mbit/s, empfohlen 10/10 Mbit/s.";
var IT_REF_PORT="Dentsply Sirona (CEREC Primemill, Primeprint, SpeedFire u. a.): mDNS-Multicast nicht blockieren: 224.0.0.251 / ff02::fb, 5353/UDP, 28930/TCP, Webserver 50926-50928/TCP. CEREC SW: 443, 8080, 8081, 8082, 8183. inLab CAM: 443, 8080, 8081, 8082, 8083. DHCP-Server empfohlen. Primescan 2 / Primescan Connect (DS Core): 123 (NTP), 68/546 (DHCP), 53 (DNS), 443 (https). Bei DNS-Rebind-Schutz Ausnahme: edge.ds-core.com. Hinweise: keine CEREC Radio-Module fuer Primemill, Powerline nicht empfohlen, CEREC MC/MC X/MC XL: statische IP 192.168.230.xx.";
/* ---------- Aufbau der Bereiche ---------- */
function itCk(id,l){return {c:id,l:l}}
var IT_SECS=[["ck","Checkliste"],["it","IT & Netz"],["dv","Geräte & IP"],["rx","Röntgen"],["cc","CAD/CAM"],["nc","Netzwerkcheck"],["out","Weitergeben"]];
var IT_SPEC={
 ck:[
  {h:"1 Auftrag & Planung (ca. 8-6 Wochen vorher)",r:[itCk("a1","Auftrag / AB und Lieferumfang geprüft"),itCk("a2","Planunterlagen vollständig (Grundriss, Installationsplan, Gerätedaten)"),itCk("a3","Vor-Ort-Begehung durchgeführt, Fotos Anlieferung und Räume erstellt"),itCk("a4","Installationsvorgaben an Gewerke übergeben (Elektro, Sanitär, Trockenbau)")]},
  {h:"2 Bauseitige Vorbereitung (ca. 6-3 Wochen vorher)",r:[itCk("b1","Elektro: Installationspunkte, Netzwerkdosen fertig"),itCk("b2","Sanitär: Wasser, Abwasser, Warmwasser fertig"),itCk("b3","Druckluft- / Saugleitungen verlegt und dicht geprüft"),itCk("b4","Bodenbelag fertig, Bodendosen lagerichtig"),itCk("b5","Maler / Schreiner / Möbel terminiert")]},
  {h:"3 Disposition (ca. 3-2 Wochen vorher)",r:[itCk("c1","Liefertermin mit Lager / Spedition bestätigt"),itCk("c2","Montagematerial bestellt / bereitgestellt"),itCk("c3","Techniker eingeplant (Anzahl, Tage), Spezialisten / IT-Techniker eingeplant"),itCk("c4","Demontage / Entsorgung Altgeräte organisiert")]},
  {h:"4 Woche vor Montage",r:[itCk("d1","Termine mit Kunde und Gewerken final bestätigt"),itCk("d2","Baustelle montagebereit (Kontrolle / Fotos, Räume bereit)"),itCk("d3","Zugang / Schlüssel / Ansprechpartner vor Ort geklärt"),itCk("d4","Projektmappe / Einsatzbrief an Techniker übergeben und besprochen"),itCk("d5","Sachverständigentermin Röntgen bestätigt")]},
  {h:"5 Montage & Übergabe",r:[itCk("e1","Lieferung vollständig, Transportschäden geprüft"),itCk("e2","Installation und Funktionsprüfung abgeschlossen"),itCk("e3","Einweisung nach MPBetreibV dokumentiert"),itCk("e4","Installations- / Übergabeprotokolle unterschrieben"),itCk("e5","Restpunkte / Mängel erfasst"),itCk("e6","Zusatzleistungen / Mehraufwand an Innendienst gemeldet")]},
  {h:"Notizen Montageleitung",r:[{k:"ck.nt",l:"Notizen",t:"area"}]}
 ],
 it:[
  {h:"Zuständig und Ansprechpartner",hint:"Wer ist bei dem Kunden für IT, Netzwerk und Internet zuständig? Das fehlt bei Montagen am häufigsten.",r:[
    {k:"it.fremd",l:"IT fremdadministriert (Fremdfirma)",t:"sel",o:IT_YN,req:1},{k:"it.hsit",l:"HS IT-Techniker einplanen",t:"sel",o:IT_YN},
    {k:"it.firma",l:"IT-Firma",req:1},{k:"it.ap",l:"Ansprechpartner IT",req:1},{k:"it.tel",l:"Telefon IT",ty:"tel",req:1},{k:"it.mail",l:"E-Mail IT",ty:"email"},
    {k:"it.req",l:"Anforderungen an IT übergeben am",t:"date"},{k:"it.remote",l:"Fernwartung (Tool / ID, ohne Passwort)"},
    {k:"it.ports",l:"Portfreigaben",t:"sel",o:["","nicht nötig","erforderlich","an IT übergeben","erledigt"]},{k:"it.list",l:"Liste an IT übergeben am",t:"date"}]},
  {h:"Internet und Netzwerk",r:[
    {k:"it.inet",l:"Internet-Anbindung vorhanden",t:"sel",o:IT_YN,req:1},{k:"it.bw",l:"Bandbreite Down / Up (Mbit/s)",ph:"z. B. 100 / 40",req:1},
    {k:"it.prov",l:"Provider"},{k:"it.router",l:"Router (Hersteller / Modell)"},
    {k:"it.fraes",l:"Anbindung Fräs-/Schleifeinheit",t:"sel",o:["","LAN","WLAN","noch offen"]},{k:"it.dose",l:"Netzwerkdose am Aufstellort",t:"sel",o:IT_YN},
    {k:"it.cat",l:"Kabel CAT5e oder besser",t:"sel",o:IT_YN},{k:"it.gig",l:"Gigabit-Router / Switch",t:"sel",o:IT_YN},
    {k:"it.dhcp",l:"DHCP am Router aktiv",t:"sel",o:IT_YN},{k:"it.plc",l:"Powerline / PLC im Einsatz (nicht empfohlen)",t:"sel",o:IT_YN}]},
  {h:"WLAN (für Scanner / Aufnahmeeinheit)",hint:"Passwörter nicht eintragen. Getrennt und sicher übermitteln.",r:[
    {k:"wl.has",l:"WLAN vorhanden",t:"sel",o:IT_YN},{k:"wl.band",l:"Band",t:"sel",o:["","2,4 GHz","5 GHz","2,4 und 5 GHz","6 GHz"]},
    {k:"wl.std",l:"Standard (z. B. Wi-Fi 6)"},{k:"wl.ssid",l:"SSID des Scanner-WLANs"},
    {k:"wl.mesh",l:"Mesh, eine SSID, Roaming",t:"sel",o:IT_YN},{k:"wl.ap",l:"Access Point je Behandlungsraum",t:"sel",o:IT_YN},
    {k:"wl.cred",l:"Zugangsdaten liegen bei (Person)"}]},
  {h:"Netzwerk-Grunddaten und Datenablage",r:[
    {k:"it.sub",l:"IP-Bereich / Subnetz",ph:"z. B. 192.168.1.0/24",req:1},{k:"it.mask",l:"Subnetzmaske"},
    {k:"it.gw",l:"Gateway / Router-IP",ty:"ip",req:1},{k:"it.dns",l:"DNS 1 / DNS 2"},
    {k:"it.dhr",l:"DHCP-Bereich von - bis"},{k:"it.res",l:"Reservierter Bereich Geräte"},
    {k:"it.dom",l:"Domäne / Arbeitsgruppe"},{k:"it.vlan",l:"VLAN Medizingeräte"},
    {k:"it.ntp",l:"Zeitserver (NTP)"},{k:"it.proxy",l:"Proxy / Filter"},
    {k:"it.nf",l:"Netzwerkordner für Datentransfer"},{k:"it.pc2",l:"Ansteuerung Schleifeinheit durch weitere PCs"},
    {k:"it.cl",l:"Anzahl Arbeitsplätze / Clients"},{k:"it.bk",l:"Datensicherung (Backup) vorhanden",t:"sel",o:IT_YN},
    {k:"it.aufb",l:"Kunde auf Aufbewahrung hingewiesen",t:"sel",o:IT_YN},{k:"it.srv",l:"Speicherort Daten / Server"}]},
  {h:"Server, Software und Zugänge",hint:"Nur Namen und Pfade eintragen, keine Passwörter.",r:[
    {k:"it.pvs",l:"Praxisverwaltung (PVS) / Version"},{k:"it.rsw",l:"Röntgen-/Bildsoftware / Version"},
    {k:"it.srvp",l:"Server / Datenbank-Pfad"},{k:"it.img",l:"Bild-/Scan-Ablage (Pfad)"},
    {k:"it.wu",l:"Windows-Benutzer Installation"},{k:"it.av",l:"Virenschutz / Firewall-Software"},
    {k:"it.bks",l:"Backup-Lösung / Ziel"},{k:"it.adm",l:"Admin-Rechte vorhanden",t:"sel",o:IT_YN},
    {k:"it.zug",l:"Zugangsdaten übergeben durch"}]},
  {h:"PC / Hardware (bei kundeneigenem PC prüfen)",pc:1,r:[
    {k:"pc.os",l:"Betriebssystem",ref:"Windows 10/11 Pro, 64 Bit"},{k:"pc.cpu",l:"Prozessor (CPU)",ref:"Intel Core i5, 4 Kerne / i7 empfohlen"},
    {k:"pc.ram",l:"Arbeitsspeicher (RAM)",ref:"16 GB / 32 GB empfohlen"},{k:"pc.gpu",l:"Grafikkarte (GPU)",ref:"NVIDIA, 4 GB+ (CUDA, DirectX 11)"},
    {k:"pc.ssd",l:"Freier SSD-Speicher",ref:"80 GB / 500 GB empfohlen"},{k:"pc.usb",l:"USB-Anschlüsse",ref:"mind. 3 x USB 3.0 Typ-A"},
    {k:"pc.scr",l:"Bildschirm",ref:"1920 x 1200 empfohlen"}]},
  {h:"Bemerkungen IT",r:[{k:"it.bem",l:"Bemerkungen",t:"area"}]}
 ],
 rx:[
  {h:"Zuständig",hint:"Wer ist für Strahlenschutz und Abnahme zuständig?",r:[
    {k:"rx.sv",l:"Strahlenschutzverantwortliche/r",req:1},{k:"rx.fk",l:"Fachkunde / Strahlenschutzbeauftragte/r"},
    {k:"rx.sach",l:"Sachverständige/r (Name, Telefon)"},{k:"rx.term",l:"Sachverständigentermin",t:"date"},
    {k:"rx.g1",l:"Röntgengerät 1 / Seriennr."},{k:"rx.g2",l:"Röntgengerät 2 / Seriennr."}]},
  {h:"Bauliche Gegebenheiten",r:[
    {k:"rx.deck",l:"Deckenart"},{k:"rx.wand",l:"Wandart"},{k:"rx.boden",l:"Bodenbelag / Bodenaufbau"},
    {k:"rx.hoehe",l:"Lichte Raumhöhe OKFF-UKD (cm)"},{k:"rx.abh",l:"Abhängehöhe / Hohlraum (cm)"},
    {k:"rx.fbh",l:"Fußbodenheizung",t:"sel",o:IT_YN},{k:"rx.hebe",l:"Hebeanlage",t:"sel",o:IT_YN},{k:"rx.dmon",l:"Deckenmontage möglich",t:"sel",o:IT_YN}]},
  {h:"Baulicher Strahlenschutz und Abnahme",rows:"rs",r:[
    {k:"rs.1",l:"Strahlenschutzplatten / Bleiauskleidung Wand"},{k:"rs.2",l:"Strahlenschutztür"},{k:"rs.3",l:"Strahlenschutzscheibe / Sichtfenster"},
    {k:"rs.4",l:"Abschirmung Decke / Boden"},{k:"rs.5",l:"Durchführungen (Kabel / Rohre) abgeschirmt"},{k:"rs.6",l:"Warnleuchte Röntgen / Kennzeichnung"},
    {k:"rs.7",l:"Auslöser außerhalb, Sichtkontakt Patient"},{k:"rs.8",l:"Not-Aus / Netztrennung"}]},
  {h:"Unterlagen, Anzeige und Prüfungen",rows:"ru",r:[
    {k:"ru.1",l:"Abschirmberechnung / Strahlenschutzplan liegt vor"},{k:"ru.2",l:"Anzeige / Genehmigung bei zuständiger Behörde"},
    {k:"ru.3",l:"Strahlenschutzverantwortliche/r und Fachkunde benannt"},{k:"ru.4",l:"Abnahmeprüfung (Hersteller / Lieferant)"},
    {k:"ru.5",l:"Sachverständigenprüfung terminiert / durchgeführt"},{k:"ru.6",l:"Konstanzprüfung: Bezugswerte erstellt"},{k:"ru.7",l:"Einweisung Personal dokumentiert"}]},
  {h:"Geräte und Anschlüsse im Röntgenraum",rows:"rg",r:[
    {k:"rg.1",l:"OPG / DVT-Gerät"},{k:"rg.2",l:"Röntgen intraoral"},{k:"rg.3",l:"Speicherfolienscanner"},{k:"rg.4",l:"Röntgensensor"},
    {k:"rg.5",l:"Röntgen-PC / Befundmonitor"},{k:"rg.6",l:"Auslöser / Warnleuchte / Not-Aus"},{k:"rg.7",l:"Klima / Lüftung"}]},
  {h:"Besonderheiten",r:[{k:"rx.bem",l:"Besonderheiten / offene Punkte",t:"area"}]}
 ],
 cc:[
  {h:"Zuständig und Auftrag",r:[
    {k:"cc.zu",l:"Zuständig CAD/CAM (Techniker, Telefon)",req:1},{k:"cc.lab",l:"Partnerlabor / Portal"},
    {k:"cc.w1",l:"Chairside",t:"chk"},{k:"cc.w2",l:"Praxislabor (Labside)",t:"chk"},{k:"cc.w3",l:"Scan & Send an Labor",t:"chk"},
    {k:"cc.w4",l:"3D-Druck",t:"chk"},{k:"cc.w5",l:"Implantat / Guided Surgery",t:"chk"}]},
  {h:"CAD/CAM-Lieferumfang",rows:"cg",r:[
    {k:"cg.1",l:"Intraoralscanner"},{k:"cg.2",l:"Aufnahmeeinheit / Cart / Laptop"},{k:"cg.3",l:"CAD-PC / Workstation"},{k:"cg.4",l:"Fräs- / Schleifeinheit"},
    {k:"cg.5",l:"Sinter- / Kristallisationsofen"},{k:"cg.6",l:"3D-Drucker"},{k:"cg.7",l:"Nachbearbeitung (Wash / Cure)"},{k:"cg.8",l:"Labor- / Modellscanner"},
    {k:"cg.9",l:"Netzwerk-HW (Switch, AP, USV)"},{k:"cg.10",l:"Sonstiges / Zubehör"}]},
  {h:"Software, Lizenzen und Konten (keine Passwörter)",r:[
    {k:"cs.sw",l:"Scan-/CAD-Software"},{k:"cs.swv",l:"Version"},{k:"cs.fs",l:"Fertigungs-Software"},{k:"cs.fsv",l:"Version"},
    {k:"cs.lic",l:"Lizenz / Dongle vorhanden",t:"sel",o:IT_YN},{k:"cs.nr",l:"Lizenz-Nr. / Seriennr."},
    {k:"cs.cl",l:"Cloud-Konto angelegt",t:"sel",o:IT_YN},{k:"cs.acc",l:"Portal / Konto-E-Mail"},
    {k:"cs.if",l:"Schnittstellen (PVS, Röntgen ...)"},{k:"cs.alt",l:"Datenübernahme Altsystem (wie / Umfang)"}]},
  {h:"Aufgaben CAD/CAM und IT",r:[
    itCk("t1","Kunde: Internet / LAN / WLAN am Aufstellort bereitstellen"),itCk("t2","Kunde: Stellfläche und Steckdosen bereitstellen, Zugang sicherstellen"),itCk("t3","Kunde: Fremd-IT beauftragen, Termin abstimmen"),
    itCk("t4","Innendienst: Lizenzen / Cloud-Konto beantragen"),itCk("t5","Innendienst: Wartungs- / Softwareverträge anlegen"),
    itCk("t6","Techniker CAD/CAM: Software installieren / aktualisieren, Lizenzen aktivieren"),itCk("t7","Techniker CAD/CAM: Scanner kalibrieren (3D / Farbe), Testscan"),
    itCk("t8","Techniker CAD/CAM: Ansteuerung Schleifeinheit durch weitere PCs"),itCk("t9","Techniker CAD/CAM: Netzwerkordner / Verknüpfung Datentransfer"),
    itCk("t10","Techniker CAD/CAM: Testkörper fertigen, Funktionsprüfung"),itCk("t11","Techniker CAD/CAM: Installationsprotokoll ausgefüllt und unterschrieben"),
    itCk("t12","IT-Technik: Netzwerk / Portfreigaben prüfen"),itCk("t13","IT-Technik: IP-Adressen und Zugänge dokumentieren"),itCk("t14","IT-Technik: Datensicherung eingerichtet / geprüft")]},
  {h:"Bemerkungen",r:[{k:"cc.bem",l:"Bemerkungen / Sonderwünsche zum Auftrag",t:"area"}]}
 ]
};
var IT_ROWCOLS={
 rs:[["st","Status","sel",["","offen","in Ordnung","Mangel","entfällt"]],["w","Wert / Bleigleichwert"],["n","Notiz"],["ok","geprüft","chk"]],
 ru:[["d","Datum / Termin","date"],["n","durch / Notiz"],["ok","erledigt","chk"]],
 rg:[["h","Hersteller"],["t","Typ / Modell"],["a","Anschlüsse (230 V, LAN ...)"],["s","Status"]],
 cg:[["h","Hersteller"],["t","Modell / Typ"],["a","Anzahl"],["o","Raum / Aufstellort"],["s","Status"]],
 pc:[["v","Vorhanden"],["ok","erfüllt","chk"]]
};
var IT_DEVS=["Intraoralscanner","Primescan Aufnahmeeinheit","TRIOS Aufnahmeeinheit","CAD-PC","Fräs- / Schleifeinheit (Primemill)","Ofen (SpeedFire)","3D-Drucker (Primeprint)","Röntgen-PC","OPG / DVT","Speicherfolienscanner","Röntgensensor","Router","Switch","Access Point","NAS / Server","Drucker","Behandlungseinheit"];
/* ---------- Daten (verschlüsselt) ---------- */
function itV(k){ var x=it.kv&&it.kv[k]; return x?x.v:"" }
function itOn(pr){ return !!(it.pw&&it.kv&&it.pr===pr) }
function itSig(o){ return Object.keys(o).sort().map(function(k){return k+"|"+o[k].m+"|"+o[k].v}).join("\n") }
function itClean(o){
  var r={}, n=0; if(!o||typeof o!=="object") return r;
  Object.keys(o).forEach(function(k){ var x=o[k]; if(n>4000||!x||typeof x!=="object"||typeof x.v!=="string"||k.length>60) return; r[k]={v:x.v.slice(0,2000),m:+x.m||0}; n++ });
  return r;
}
function itMerge(a,b){ var r={}; [a||{},b||{}].forEach(function(o){ Object.keys(o).forEach(function(k){ if(!r[k]||o[k].m>r[k].m) r[k]=o[k] }) }); return r }
function itEnc(pw,obj){
  var salt=crypto.getRandomValues(new Uint8Array(16)), iv=crypto.getRandomValues(new Uint8Array(12));
  return ztKey(pw,salt).then(function(k){ return crypto.subtle.encrypt({name:"AES-GCM",iv:iv},k,new TextEncoder().encode(JSON.stringify(obj))) }).then(function(c){ return {app:"BauLog",kind:"it",v:1,s:ztB64(salt),i:ztB64(iv),c:ztB64(new Uint8Array(c))} });
}
function itSave(){
  var pr=it.pr, pw=it.pw, kv=it.kv; if(!pw||!kv) return Promise.resolve();
  it.chain=it.chain.then(function(){ return itEnc(pw,{kv:kv,t:Date.now()}) }).then(function(env){ store.set("bf_itd|"+pr,env) },function(){});
  return it.chain;
}
function itSet(k,v){
  if(!it.kv) return; v=String(v==null?"":v).slice(0,2000); if(itV(k)===v) return;
  it.kv[k]={v:v,m:Date.now()}; it.last=Date.now(); it.dirty=true; itSave();
  clearTimeout(it.st); it.st=setTimeout(function(){ itSyncAuto() },5000);
}
function itLock(forget){ it.pw=""; it.kv=null; it.pr=""; try{ sessionStorage.removeItem("bf_itpw_s") }catch(e){} if(forget) store.del("bf_itpwk") }
function itRemoteLatest(pr,pw){
  var cfg=getCfg(); if(!cfg||!cfg.listUrl||!online()) return Promise.resolve(null);
  return remCall({action:"files",project:projForFlow(pr),location:"",area:TK_AREA}).then(function(j){ return (j&&j.files)||[] },function(e){ if(e&&e.code===404) return []; throw e }).then(function(files){
    var best=0; files.forEach(function(f){ var m=/^IT_r(\d+)\.json$/i.exec(f.name||""); if(m&&+m[1]>best) best=+m[1] });
    if(!best) return {rev:0,kv:null};
    return plGetJson(pr,"IT_r"+best+".json",TK_AREA).then(function(f){ return ztDecr1(pw,f) }).then(function(o){ return {rev:best,kv:itClean(o&&o.kv)} });
  }).catch(function(e){ if(/Kennwort/.test(e.message||"")) throw new Error("Das Kennwort passt nicht zu den IT-Daten in Teams."); return null });
}
function itUnlock(pr,pw,remember){
  var env=store.get("bf_itd|"+pr,null), p;
  if(env&&env.c) p=ztDecr1(pw,env).then(function(o){ return itClean(o&&o.kv) }).catch(function(){ throw new Error("Kennwort falsch.") });
  else p=itRemoteLatest(pr,pw).then(function(r){ return (r&&r.kv)||{} });
  return p.then(function(kv){ it.pw=pw; it.pr=pr; it.kv=kv; it.last=Date.now(); try{ sessionStorage.setItem("bf_itpw_s",pw) }catch(e){} if(remember) store.set("bf_itpwk",pw); return itSave().then(function(){ itSyncAuto() }) });
}
function itSyncPr(pr){
  if(!itOn(pr)) return Promise.reject(new Error("Gesperrt."));
  var cfg=getCfg(); if(!cfg||!cfg.listUrl) return Promise.reject(new Error("Der Abfrage-Flow ist nicht eingerichtet."));
  if(!online()) return Promise.reject(new Error("Offline."));
  var pw=it.pw, P=projForFlow(pr);
  return itRemoteLatest(pr,pw).then(function(r){
    if(!r) throw new Error("Keine Verbindung.");
    if(!itOn(pr)) throw new Error("Gesperrt.");
    var before=itSig(it.kv), merged=itMerge(it.kv,r.kv||{}); it.kv=merged; var gotNew=itSig(merged)!==before;
    var same=r.kv&&itSig(merged)===itSig(r.kv);
    return itSave().then(function(){
      if((same&&r.rev)||!Object.keys(merged).length) return {up:false,gotNew:gotNew};
      it.dirty=false;
      return itEnc(pw,{kv:merged,t:Date.now()}).then(function(enc){ return toB64(new Blob([JSON.stringify(enc)],{type:"application/json"})) }).then(function(b64){
        function put(n,tries){ return sendFile(cfg,{project:P,location:"",filename:"IT_r"+n+".json",data:b64,area:TK_AREA}).then(function(res){
          if(res==="dup"&&tries<3) return put(n+1,tries+1);
          if(res!=="ok") throw new Error(res==="auth"?"Schlüssel abgelehnt.":res==="bad"?"Der Flow hat die Datei abgelehnt.":res==="nofolder"?"Projektordner nicht gefunden.":"Keine Verbindung.");
          return n });
        }
        return put((r.rev||0)+1,0).then(function(){ return {up:true,gotNew:gotNew} });
      });
    });
  });
}
function itSyncAuto(){
  var pr=it.pr; if(!itOn(pr)||!getCfg()||!online()) return Promise.resolve();
  return itSyncPr(pr).then(function(r){ it.msg=""; if(r.gotNew) itRefresh() },function(e){ it.msg="Abgleich: "+e.message; itMsgPaint() });
}
function itRefresh(){ if(!$("projSet").hidden&&pj.tab==="it"&&!(document.activeElement&&/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName))) pjRender() }
setInterval(function(){
  if(!it.kv) return;
  if(Date.now()-it.last>30*60000&&!store.get("bf_itpwk","")){ itLock(); if(!$("projSet").hidden&&pj.tab==="it") pjRender(); return }
  if(document.visibilityState==="visible") itSyncAuto();
},60000);
/* ---------- Anzeige ---------- */
function itKey(c,s){ return c+"."+s }
function itInput(k,f){
  var v=itV(k), t=f.t||"", a=' data-itf="'+esc(k)+'" aria-label="'+esc(f.l)+'"';
  if(t==="chk") return '<label class="chk"><input type="checkbox"'+a+(v?" checked":"")+'><span>'+esc(f.l)+'</span></label>';
  if(t==="sel") return '<select'+a+'>'+f.o.map(function(o){return '<option'+(o===v?' selected':'')+' value="'+esc(o)+'">'+esc(o||"–")+'</option>'}).join("")+'</select>';
  if(t==="area") return '<textarea'+a+' rows="3" maxlength="2000" style="width:100%">'+esc(v)+'</textarea>';
  if(t==="date") return '<input type="date"'+a+' value="'+esc(v)+'">';
  return '<input type="'+(f.ty==="tel"?"tel":f.ty==="email"?"email":"text")+'"'+a+' maxlength="300" value="'+esc(v)+'" autocomplete="off"'+(f.ph?' placeholder="'+esc(f.ph)+'"':'')+(f.ty==="ip"?' inputmode="decimal"':'')+'>';
}
function itRow(f,blk){
  if(f.c){ var k=f.c; return '<div class="itck"><label class="chk"><input type="checkbox" data-itf="'+k+'.d" aria-label="erledigt: '+esc(f.l)+'"'+(itV(k+".d")?" checked":"")+'><span>'+esc(f.l)+'</span></label><input type="text" data-itf="'+k+'.w" value="'+esc(itV(k+".w"))+'" placeholder="wer" aria-label="wer" maxlength="60"><input type="date" data-itf="'+k+'.b" value="'+esc(itV(k+".b"))+'" aria-label="bis"></div>' }
  var cols=blk.rows?IT_ROWCOLS[blk.rows]:blk.pc?IT_ROWCOLS.pc:null;
  if(cols) return '<div class="itrow"><div class="itl"><b>'+esc(f.l)+'</b>'+(f.ref?'<span class="help"> '+esc(f.ref)+'</span>':'')+'</div><div class="itg">'+cols.map(function(c){ return itInput(f.k+"."+c[0],{l:f.l+" "+c[1],t:c[2],o:c[3],ph:c[1]}) }).join("")+'</div></div>';
  var full=f.t==="area"||f.t==="chk"?' style="grid-column:1/-1"':"";
  return '<div class="field itf"'+full+'>'+(f.t==="chk"?'':'<label>'+esc(f.l)+(f.req?' <span class="itreq">*</span>':'')+'</label>')+itInput(f.k,f)+'</div>';
}
function itAllSpecRows(){ var a=[]; Object.keys(IT_SPEC).forEach(function(s){ IT_SPEC[s].forEach(function(b){ b.r.forEach(function(f){ a.push({s:s,f:f,b:b}) }) }) }); return a }
function itMissing(){ return itAllSpecRows().filter(function(x){ return x.f.req&&!itV(x.f.k) }).map(function(x){ return {s:x.s,l:x.f.l,k:x.f.k} }) }
function itProg(){
  var n=0,d=0; itAllSpecRows().forEach(function(x){ if(x.f.c&&x.s==="ck"){ n++; if(itV(x.f.c+".d")) d++ } });
  var dv=itDevs().length; return {n:n,d:d,miss:itMissing(),dv:dv};
}
function itDevs(){
  var a=[]; Object.keys(it.kv||{}).forEach(function(k){ var m=/^dev\.([a-z0-9]+)$/.exec(k); if(m&&it.kv[k].v==="1") a.push({id:m[1],m:it.kv[k].m}) });
  return a.sort(function(x,y){ return x.m-y.m });
}
function itIpOk(s){ s=String(s||"").trim(); if(!s) return true; var m=/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(s); return !!m&&m.slice(1).every(function(x){return +x<=255}) }
function itHead(){ return '<div id="itHeadW">'+itHeadIn()+'</div>' }
function itHeadIn(){
  var p=itProg(), h='<div class="rmc" id="itHead" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><div style="flex:1;min-width:200px"><b>Checkliste: '+p.d+' von '+p.n+' erledigt</b>';
  h+='<div class="help" style="margin:2px 0 0">'+(p.miss.length?'<b style="color:#B3261E">Es fehlen noch '+p.miss.length+' wichtige Angaben</b> (mit * markiert)':'Alle wichtigen Angaben sind eingetragen.')+' · '+p.dv+' Geräte mit IP</div></div>';
  h+='<button type="button" class="small" data-it="lock">Sperren</button></div>';
  if(p.miss.length) h+='<details class="rmc"><summary>Was fehlt noch?</summary><ul style="margin:6px 0 0 18px">'+p.miss.map(function(m){ return '<li><a href="#" data-it="goto" data-s="'+m.s+'">'+esc(m.l)+'</a></li>' }).join("")+'</ul></details>';
  return h;
}
function itLockHtml(pr){
  var has=!!store.get("bf_itd|"+pr,null);
  return '<div class="rmc"><b>IT &amp; Technik ist verschlüsselt</b><div class="help" style="margin:6px 0">Hier stehen IP-Adressen, Zuständige der Kunden-IT und Netzwerkdaten. Sie sind auf diesem Gerät und in Teams nur mit deinem Kennwort lesbar. Das Kennwort wird nirgends gespeichert und nach 30 Minuten ohne Eingabe sperrt sich der Bereich wieder. '+(has?'Gib dein Kennwort ein.':'Für dieses Projekt gibt es noch keine Daten auf diesem Gerät: Mit dem Kennwort wird der Stand aus Teams geholt, oder (falls es noch nichts gibt) ein neuer Bereich angelegt. Nimm dasselbe Kennwort für alle Geräte und Projekte.')+'</div><div class="row" style="gap:8px;flex-wrap:wrap"><input type="password" id="itPw" placeholder="Kennwort" autocomplete="off" style="flex:1;min-width:180px"><button type="button" class="primary" data-it="unlock">Öffnen</button></div><label class="chk" style="margin-top:6px"><input type="checkbox" id="itRem" checked><span>Kennwort auf diesem Gerät merken (in Teams bleibt alles verschlüsselt)</span></label><div class="help" id="itMsg">'+esc(it.msg)+'</div><div class="help">Vergessenes Kennwort: Die Daten sind dann nicht wiederherstellbar (Absicht). Die Zeiterfassung hat ein eigenes Kennwort.</div></div>';
}
function itMsgPaint(){ var e=$("itMsg"); if(e) e.textContent=it.msg }
function itNav(){ return '<div class="pjtabs pjsub" role="tablist" style="margin-top:4px">'+IT_SECS.map(function(s){ return '<button type="button" role="tab" data-it="sec" data-s="'+s[0]+'" aria-selected="'+(it.sec===s[0])+'">'+s[1]+'</button>' }).join("")+'</div>' }
function itSecHtml(pr,s){
  var h="";
  IT_SPEC[s].forEach(function(b){
    h+='<h3 style="margin:14px 0 4px">'+esc(b.h)+'</h3>'+(b.hint?'<div class="help" style="margin:0 0 6px">'+esc(b.hint)+'</div>':'')+(b.rows?'<div class="help" style="margin:0 0 6px">'+IT_ROWCOLS[b.rows].map(function(c){return esc(c[1])}).join(" · ")+'</div>':'');
    var simple=!b.r[0].c&&!b.rows&&!b.pc;
    h+=simple?'<div class="itgrid">'+b.r.map(function(f){return itRow(f,b)}).join("")+'</div>':b.r.map(function(f){return itRow(f,b)}).join("");
  });
  if(s==="it") h+='<details class="rmc"><summary><b>Herstellerangaben und Ports (zum Weitergeben an die Kunden-IT)</b></summary><p class="help">'+esc(IT_REF_NET)+'</p><p class="help">'+esc(IT_REF_PORT)+'</p></details>';
  return h;
}
function itDevHtml(){
  var l=itDevs(), ips={}; l.forEach(function(d){ var ip=itV("dev."+d.id+".ip").trim(); if(ip) ips[ip]=(ips[ip]||0)+1 });
  var h='<h3 style="margin:12px 0 4px">Geräte und IP-Adressen</h3><div class="help" style="margin:0 0 8px">Statische IPs und DHCP-Reservierungen. Bei doppelter oder ungültiger IP erscheint ein roter Rand. Keine Passwörter eintragen.</div><datalist id="itDevNames">'+IT_DEVS.map(function(x){return '<option value="'+esc(x)+'">'}).join("")+'</datalist>';
  h+=l.length?l.map(function(d){
    var id=d.id, ip=itV("dev."+id+".ip"), bad=!itIpOk(ip)||(ip.trim()&&ips[ip.trim()]>1);
    function f(c,ph,ex){ return '<input type="text" data-itf="dev.'+id+'.'+c+'" value="'+esc(itV("dev."+id+"."+c))+'" placeholder="'+ph+'" aria-label="'+ph+'" maxlength="60"'+(ex||"")+'>' }
    return '<div class="rmc itdev" data-id="'+id+'"><div class="itg">'+f("n","Gerät",' list="itDevNames"')+f("r","Raum")+f("h","Hostname")+f("ip","IP-Adresse",' inputmode="decimal"'+(bad?' style="border:2px solid #B3261E"':''))+
      '<select data-itf="dev.'+id+'.md" aria-label="Modus">'+["","DHCP","DHCP-Reservierung","statisch"].map(function(o){return '<option'+(o===itV("dev."+id+".md")?' selected':'')+' value="'+o+'">'+(o||"Modus")+'</option>'}).join("")+'</select>'+f("mac","MAC-Adresse")+f("po","Dose / Switch-Port")+'<button type="button" class="small danger" data-it="devDel" aria-label="Gerät entfernen">✕</button></div>'+(bad?'<div class="help bad" style="margin:4px 0 0">'+(itIpOk(ip)?'Diese IP kommt doppelt vor.':'Das ist keine gültige IPv4-Adresse.')+'</div>':'')+'</div>';
  }).join(""):'<div class="empty">Noch kein Gerät eingetragen.</div>';
  return h+'<div class="acts"><button type="button" class="primary" data-it="devAdd">+ Gerät</button></div>';
}
/* ---------- Weitergeben ---------- */
function itLines(pr,parts,mode){
  var L=[], H=function(t){L.push({t:t,b:1,g:8})}, P=function(t){L.push({t:t})};
  function fv(f){ var v=itV(f.k); return v?(f.t==="chk"?"ja":v):"" }
  if(parts.ck){ H("Checkliste Montageleitung"); var any=0; IT_SPEC.ck.forEach(function(b){ b.r.forEach(function(f){ if(f.c){ var d=itV(f.c+".d"); if(mode==="open"&&d) return; any=1; P((d?"[x] ":"[ ] ")+f.l+(itV(f.c+".w")?" - "+itV(f.c+".w"):"")+(itV(f.c+".b")?" - bis "+itV(f.c+".b"):"")) } else if(f.k==="ck.nt"&&itV(f.k)) P("Notiz: "+itV(f.k)) }) }); if(!any) P("alles erledigt") }
  function blockLines(blk){ blk.r.forEach(function(f){
    if(f.c){ var d=itV(f.c+".d"); P((d?"[x] ":"[ ] ")+f.l+(itV(f.c+".w")?" - "+itV(f.c+".w"):"")+(itV(f.c+".b")?" - bis "+itV(f.c+".b"):"")); return }
    var cols=blk.rows?IT_ROWCOLS[blk.rows]:blk.pc?IT_ROWCOLS.pc:null;
    if(cols){ var vs=cols.map(function(c){ var v=itV(f.k+"."+c[0]); return v?(c[2]==="chk"?c[1]:c[1]+": "+v):"" }).filter(Boolean); if(vs.length) P("- "+f.l+": "+vs.join(", ")); return }
    var v=fv(f); if(v) P(f.l+": "+v);
  }) }
  [["it","IT und Netzwerk"],["rx","Röntgen"],["cc","CAD/CAM"]].forEach(function(s){
    if(!parts[s[0]]) return; H(s[1]); var n0=L.length;
    IT_SPEC[s[0]].forEach(function(b){ if(s[0]==="cc"&&b.r[0].c&&mode==="open"){ b={h:b.h,r:b.r.filter(function(f){return !itV(f.c+".d")})} } var m=L.length; blockLines(b); if(L.length>m) L.splice(m,0,{t:b.h,b:1,g:4}) });
    if(L.length===n0) P("keine Angaben");
  });
  if(parts.dv){ H("Geräte und IP-Adressen"); var dl=itDevs(); if(dl.length) dl.forEach(function(d){ var g=function(c){return itV("dev."+d.id+"."+c)}; P("- "+(g("n")||"Gerät")+(g("r")?" ("+g("r")+")":"")+": "+(g("ip")||"keine IP")+(g("md")?" "+g("md"):"")+(g("h")?", Host "+g("h"):"")+(g("mac")?", MAC "+g("mac"):"")+(g("po")?", Port "+g("po"):"")) }); else P("keine Geräte eingetragen") }
  if(parts.nc){ H("Netzwerkmessungen"); itnLines().forEach(function(x){ L.push(x) }) }
  return L;
}
function itReportLines(pr,parts,mode){
  var L=[{t:"Technikerreport IT und Technik",s:15,b:1},{t:pr+" · Stand "+new Date().toLocaleDateString("de-DE"),s:12,b:1,g:2},{t:"VERTRAULICH: enthält Netzwerkdaten des Kunden. Nur an Beteiligte weitergeben, nicht in Kanälen mit Externen ablegen.",g:4}];
  var miss=itMissing(); if(miss.length){ L.push({t:"Noch nicht geklärt",b:1,g:8}); miss.forEach(function(m){ L.push({t:"- "+m.l}) }) }
  return L.concat(itLines(pr,parts,mode));
}
function itBriefLines(pr,mode){
  if(!itOn(pr)||!store.get("bf_itbrief|"+pr,true)) return [];
  var parts={it:1,dv:1,rx:mode!=="dem",cc:mode!=="dem",nc:1};
  var L=itLines(pr,parts,"open"); if(!L.length) return [];
  var any=L.filter(function(x){return !x.b&&!/^keine|^alles erledigt/.test(x.t)}).length>0; if(!any) return [];
  return [{t:"IT und Technik (vertraulich)",b:1,g:12,s:12}].concat(L);
}
function itAskLines(pr){
  var L=[{t:"Anforderungen an IT und Netzwerk",s:15,b:1},{t:"Projekt: "+pr+" · Stand "+new Date().toLocaleDateString("de-DE"),s:12,b:1,g:2},
    {t:"Bitte leiten Sie diese Seite an Ihre IT-Betreuung weiter und teilen Sie uns die Angaben unten vor dem Montagetermin mit.",g:4},
    {t:"Anforderungen",b:1,g:8},{t:IT_REF_NET},{t:"Ports und Freigaben",b:1,g:8},{t:IT_REF_PORT},{t:"Bitte mitteilen",b:1,g:8}];
  IT_SPEC.it.forEach(function(b){ b.r.forEach(function(f){ if(f.k&&f.req) L.push({t:"[ ] "+f.l+": ____________________"}) }) });
  ["it.router","wl.ssid","it.dhr","it.res","it.pc2","it.bks"].forEach(function(k){ var f=null; IT_SPEC.it.forEach(function(b){ b.r.forEach(function(x){ if(x.k===k) f=x }) }); if(f) L.push({t:"[ ] "+f.l+": ____________________"}) });
  L.push({t:"Ansprechpartner Henry Schein",b:1,g:8}); var pp=[]; try{ pp=pjLive(pjGet(pr),"ppl").filter(function(x){ return /Montageleiter|IT-Techniker|CAD\/CAM/.test(x.r||"") }) }catch(e){}
  if(pp.length) pp.forEach(function(x){ L.push({t:"- "+x.n+" ("+x.r+")"+(x.t?" Tel. "+x.t:"")+(x.e?" "+x.e:"")}) }); else L.push({t:"siehe Auftragsbestätigung"});
  return L;
}
function itOutHtml(pr){
  var parts=[["ck","Checkliste (nur offene Punkte)"],["it","IT und Netzwerk"],["dv","Geräte und IP"],["rx","Röntgen"],["cc","CAD/CAM"],["nc","Netzwerkmessungen"]];
  return '<h3 style="margin:12px 0 4px">Weitergeben</h3><div class="help" style="margin:0 0 8px">Der Report entsteht jetzt auf diesem Gerät aus den entschlüsselten Daten und ist als PDF unverschlüsselt. Verschicke ihn nur an die Beteiligten.</div>'+
   '<div class="rmc"><b>Technikerreport (PDF)</b><div class="pjck" style="margin:6px 0">'+parts.map(function(p){ return '<label class="chk"><input type="checkbox" data-itp="'+p[0]+'" checked><span>'+p[1]+'</span></label>' }).join("")+'</div><div class="acts"><button type="button" class="primary" data-it="rep">PDF erstellen und teilen</button><button type="button" data-it="repCopy">Als Text kopieren</button></div></div>'+
   '<div class="rmc"><b>Anforderungen für die Kunden-IT (PDF)</b><div class="help" style="margin:4px 0 8px">Eine Seite mit Anforderungen, Ports und den Fragen, die noch fehlen. Enthält keine eingetragenen Daten. Zum Weiterleiten an den Kunden oder seine IT.</div><div class="acts"><button type="button" class="primary" data-it="ask">PDF erstellen und teilen</button></div></div>'+
   (typeof ifUiHtml==="function"?ifUiHtml():"")+'<div class="rmc"><label class="chk"><input type="checkbox" data-it="brief"'+(store.get("bf_itbrief|"+pr,true)?" checked":"")+'><span>Offene IT-Punkte, Geräte mit IP und Röntgen/CAD-CAM in den <b>Einsatzbrief</b> (Räume) aufnehmen. Gilt nur, solange dieser Bereich entsperrt ist.</span></label></div>';
}
function itRender(pr,p){
  var h="";
  if(!itOn(pr)){
    var pk=store.get("bf_itpwk","");
    if(pk&&it.skipAuto!==pr&&!it.auto){ it.auto=1; itUnlock(pr,pk,true).then(function(){ it.auto=0; it.msg=""; pjRender() },function(er){ it.auto=0; it.skipAuto=pr; it.msg=er.message+" (das gemerkte Kennwort passt nicht)"; pjRender() }); return '<div class="rmc">Öffne IT &amp; Technik ...</div>' }
    return itLockHtml(pr);
  }
  h+=itHead()+itNav();
  if(it.sec==="dv") h+=itDevHtml(); else if(it.sec==="nc") h+=itnHtml(pr); else if(it.sec==="out") h+=itOutHtml(pr); else h+=itSecHtml(pr,it.sec);
  return h+'<div class="help" id="itMsg" style="margin-top:8px">'+esc(it.msg)+'</div>';
}
RM_TABS.it="IT & Technik";
RM_EXT.it=function(pr,p){ return itRender(pr,p) };
/* ---------- Bedienung ---------- */
function itDeliver(lines,name){ deliver(rmTextPdf(rmPaginate([lines])),name,"application/pdf") }
function itParts(){ var o={}; document.querySelectorAll("[data-itp]").forEach(function(c){ if(c.checked) o[c.getAttribute("data-itp")]=1 }); return o }
function itFileName(pr,w){ return (typeof safeName==="function"?safeName(pr):pr.replace(/[^\w\-]+/g,"_"))+"_"+w+"_"+new Date().toISOString().slice(0,10)+".pdf" }
$("pjBody").addEventListener("input",function(e){
  var t=e.target.closest("[data-itf]"); if(!t||pj.tab!=="it"||!it.kv) return;
  if(t.type==="checkbox") return;
  itSet(t.getAttribute("data-itf"),t.value);
  if(/\.ip$/.test(t.getAttribute("data-itf"))){ var ok=itIpOk(t.value); t.style.border=ok?"":"2px solid #B3261E" }
});
$("pjBody").addEventListener("change",function(e){
  var t=e.target; if(pj.tab!=="it") return;
  if(t.getAttribute&&t.getAttribute("data-it")==="brief"){ store.set("bf_itbrief|"+S.project,t.checked); return }
  var k=t.getAttribute&&t.getAttribute("data-itf"); if(!k||!it.kv) return;
  itSet(k,t.type==="checkbox"?(t.checked?"1":""):t.value);
  if(t.type==="checkbox"||t.tagName==="SELECT"){ var hd=$("itHeadW"); if(hd) hd.innerHTML=itHeadIn() }
});
$("pjBody").addEventListener("click",function(e){
  var t=e.target.closest("[data-it]"); if(!t||pj.tab!=="it") return; var a=t.getAttribute("data-it"), pr=S.project; if(!pr||a==="brief") return;
  if(a==="goto"){ e.preventDefault(); it.sec=t.getAttribute("data-s"); pjRender(); return }
  if(a==="sec"){ it.sec=t.getAttribute("data-s"); pjRender(); return }
  if(a==="lock"){ itLock(true); it.skipAuto=pr; pjRender(); return }
  if(a==="unlock"){
    var pw=($("itPw")||{}).value||""; if(pw.length<6){ it.msg="Das Kennwort sollte mindestens 6 Zeichen haben."; itMsgPaint(); return }
    it.msg="Öffne ..."; itMsgPaint();
    it.skipAuto=""; itUnlock(pr,pw,($("itRem")||{}).checked).then(function(){ it.msg=""; pjRender() },function(er){ it.msg=er.message; itMsgPaint() }); return;
  }
  if(!itOn(pr)) return;
  if(a==="devAdd"){ var id=Date.now().toString(36)+Math.random().toString(36).slice(2,4); itSet("dev."+id,"1"); pjRender(); return }
  if(a==="devDel"){
    if(t.getAttribute("data-sure")!=="1"){ t.setAttribute("data-sure","1"); t.textContent="Löschen?"; setTimeout(function(){ if(t.isConnected){ t.removeAttribute("data-sure"); t.textContent="✕" } },3500); return }
    var id2=t.closest(".itdev").getAttribute("data-id"); itSet("dev."+id2,""); ["n","r","h","ip","md","mac","po"].forEach(function(c){ itSet("dev."+id2+"."+c,"") }); pjRender(); return;
  }
  if(a==="rep"){ var pp=itParts(); itDeliver(itReportLines(pr,pp,"open"),itFileName(pr,"Technikerreport")); return }
  if(a==="repCopy"){ rmCopy(itReportLines(pr,itParts(),"open").map(function(x){return x.t}).join("\n")); return }
  if(a==="ask"){ itDeliver(itAskLines(pr),itFileName(pr,"Anforderungen_IT")); return }
});
/* Einsatzbrief: IT-Teil anhängen (nur wenn entsperrt) */
(function(){ var orig=rmBriefLines; rmBriefLines=function(pr,r,mode){ var L=orig(pr,r,mode); try{ L=L.concat(itBriefLines(pr,mode)) }catch(e){} return L } })();
