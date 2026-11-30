/* BauLog: IT-Vorschläge aus Notizen. Sucht im getippten Text einer Notiz nach Stichworten (Scanner, Hersteller, Netzwerkdose, IP-Bereich ...)
   und fragt, ob die Angabe in die IT-Checkliste soll. Keine KI, nur Stichwortsuche. Funktioniert nur, wenn „IT & Technik“ entsperrt ist. */
var ITV_AUTO_KEY="bf_itv_auto";
var ITV_MAKER={primescan:"Dentsply Sirona",cerec:"Dentsply Sirona",primemill:"Dentsply Sirona",primeprint:"Dentsply Sirona",speedfire:"Dentsply Sirona",trios:"3Shape",itero:"Align",medit:"Medit"};
function itvRules(){
  function yn(re,pos){ return function(t){ var m=re.exec(t); return m?(pos?"Ja":null):null } }
  function grab(re,i){ return function(t){ var m=re.exec(t); return m?(m[i||1]||"").trim():null } }
  return [
    {k:"it.dose",l:"Netzwerkdose am Aufstellort",v:function(t){ var m=/(netzwerkdose|lan[- ]?dose|lan[- ]?anschluss|lan am aufstellort)[^.\n]{0,40}?(vorhanden|ja|bereitgestellt|ok|liegt)/i.exec(t); if(m) return "Ja"; m=/(keine|kein)\s+(netzwerkdose|lan[- ]?dose|lan[- ]?anschluss)/i.exec(t); return m?"Nein":null },sure:1},
    {k:"it.inet",l:"Internet-Anbindung vorhanden",v:function(t){ if(/(kein|ohne)\s+internet/i.test(t)) return "Nein"; return /internet[^.\n]{0,25}(vorhanden|ja|läuft)/i.test(t)?"Ja":null },sure:1},
    {k:"it.bw",l:"Bandbreite Down / Up (Mbit/s)",v:function(t){ var m=/(\d{2,4})\s*\/\s*(\d{1,4})\s*mbit/i.exec(t); return m?m[1]+" / "+m[2]:null },sure:1},
    {k:"it.firma",l:"IT-Firma",v:grab(/it[- ]?(?:firma|dienstleister)\s*[:\-–]\s*([A-ZÄÖÜ][^\n,;.]{2,40})/i),sure:0},
    {k:"it.ap",l:"Ansprechpartner IT",v:grab(/ansprechpartner\s+(?:it|edv)\s*[:\-–]\s*([A-ZÄÖÜ][a-zäöüß]+(?:\s[A-ZÄÖÜ][a-zäöüß]+)?)/i),sure:0},
    {k:"it.mail",l:"E-Mail IT",v:function(t){ var m=/(?:it|edv)[^\n]{0,40}?([\w.+-]+@[\w-]+\.[\w.-]+)/i.exec(t); return m?m[1]:null },sure:0},
    {k:"it.router",l:"Router (Hersteller / Modell)",v:grab(/router\s*[:\-–]?\s*((?:fritz ?box|lancom|ubiquiti|unifi|draytek|telekom|speedport)[\w \-]{0,25})/i),sure:0},
    {k:"it.sub",l:"IP-Bereich / Subnetz",v:function(t){ var m=/\b(\d{1,3}(?:\.\d{1,3}){3}\/\d{1,2})\b/.exec(t); return m?m[1]:null },sure:1},
    {k:"it.gw",l:"Gateway / Router-IP",v:function(t){ var m=/gateway\s*[:\-–]?\s*(\d{1,3}(?:\.\d{1,3}){3})/i.exec(t); return m?m[1]:null },sure:1},
    {k:"it.fraes",l:"Anbindung Fräs-/Schleifeinheit",v:function(t){ var m=/(?:fräs|schleif|primemill)\w*[^.\n]{0,40}\b(wlan|lan)\b/i.exec(t); return m?(m[1].toLowerCase()==="lan"?"LAN":"WLAN"):null },sure:0},
    {k:"cc.w1",l:"CAD/CAM: Chairside",v:function(t){ return /chairside/i.test(t)?"1":null },sure:1},
    {k:"cc.w2",l:"CAD/CAM: Praxislabor (Labside)",v:function(t){ return /labside|praxislabor/i.test(t)?"1":null },sure:1},
    {k:"cc.w3",l:"CAD/CAM: Scan & Send an Labor",v:function(t){ return /scan\s*(&|und)\s*send/i.test(t)?"1":null },sure:1},
    {k:"cc.w4",l:"CAD/CAM: 3D-Druck",v:function(t){ return /3d[- ]?druck/i.test(t)?"1":null },sure:1},
    {k:"cg.1.h",l:"Intraoralscanner: Hersteller",v:function(t){ var m=/(primescan|trios|itero|medit(?:\s?i\d+)?|cerec)/i.exec(t); return m?(ITV_MAKER[m[1].toLowerCase().split(" ")[0]]||null):null },sure:1},
    {k:"cg.1.t",l:"Intraoralscanner: Modell",v:function(t){ var m=/(primescan(?:\s?(?:ac|connect))?|trios\s?\d?|itero\s?\w*|medit\s?i\d+|cerec\s?omnicam)/i.exec(t); return m?m[1].replace(/\s+/g," "):null },sure:1},
    {k:"rx.hoehe",l:"Lichte Raumhöhe (cm)",v:function(t){ var m=/(?:lichte\s+)?raumhöhe\s*[:\-–]?\s*(\d+(?:[.,]\d+)?)\s*(cm|m)\b/i.exec(t); if(!m) return null; var x=parseFloat(m[1].replace(",",".")); return String(Math.round(m[2].toLowerCase()==="m"?x*100:x)) },sure:1}
  ];
}
/* Liefert Vorschläge {k,l,v,sure} für alles, was noch nicht (oder anders) in der Checkliste steht */
function itvScan(text){
  var out=[]; text=String(text||""); if(!text.trim()) return out;
  itvRules().forEach(function(r){ var v=null; try{ v=r.v(text) }catch(e){} if(v==null||v==="") return; var cur=itV(r.k); if(cur===v) return; out.push({k:r.k,l:r.l,v:v,sure:!!r.sure,cur:cur}) });
  return out;
}
function itvShow(list,onDone){
  var m=$("itvModal"); if(!m){
    m=document.createElement("div"); m.id="itvModal"; m.className="modal"; m.hidden=true; m.style.zIndex="85";
    m.innerHTML='<div class="sheet" role="dialog" aria-modal="true" aria-label="Vorschläge für die IT-Checkliste"><h2 style="margin-top:0">In die IT-Checkliste übernehmen?</h2><div class="help" id="itvHelp"></div><div id="itvList"></div><div class="acts"><button type="button" id="itvAll" class="primary" style="flex:1">Alle übernehmen</button><button type="button" id="itvNo" style="flex:1">Keine</button></div></div>';
    document.body.appendChild(m);
  }
  var box=$("itvList"); box.innerHTML=list.map(function(x,i){ return '<div class="rmc" data-i="'+i+'"><b>'+esc(x.l)+'</b>: '+esc(x.v)+(x.cur?' <span class="help">(bisher: '+esc(x.cur)+')</span>':'')+'<div class="row" style="margin-top:6px"><button type="button" class="small primary" data-itv="ok">Übernehmen</button><button type="button" class="small" data-itv="skip">Nicht übernehmen</button></div></div>' }).join("");
  $("itvHelp").textContent="Gefunden in deiner Notiz. Nur wenn es den Kunden betrifft, übernehmen. Nichts wird ohne dein Ja eingetragen"+(store.get(ITV_AUTO_KEY,"0")==="1"?" (sichere Treffer wurden schon automatisch übernommen).":".");
  function fin(){ m.hidden=true; if(onDone) onDone() }
  function check(){ if(!box.querySelector("[data-i]")) fin() }
  box.onclick=function(e){
    var b=e.target.closest("[data-itv]"); if(!b) return; var row=b.closest("[data-i]"), x=list[+row.getAttribute("data-i")];
    if(b.getAttribute("data-itv")==="ok"){ itSet(x.k,x.v); toast("Übernommen: "+x.l) }
    row.remove(); check();
  };
  $("itvAll").onclick=function(){ list.forEach(function(x){ if(box.querySelector('[data-i="'+list.indexOf(x)+'"]')) itSet(x.k,x.v) }); toast("Alle übernommen."); fin() };
  $("itvNo").onclick=fin;
  m.hidden=false;
}
/* Einstieg: Text der Notiz prüfen. Entsperrt? Nein → Hinweis. */
function itvRun(text,thenFn){
  var pr=S.project;
  if(!pr||typeof itOn!=="function"||!itOn(pr)){ toast("IT & Technik ist gesperrt. Entsperre es unter IT, dann prüfe ich die Notiz auf IT-Angaben."); if(thenFn) thenFn(); return }
  var L=itvScan(text), auto=store.get(ITV_AUTO_KEY,"0")==="1", done=0;
  if(auto){ L=L.filter(function(x){ if(x.sure&&!x.cur){ itSet(x.k,x.v); done++; return false } return true }) }
  if(done) toast(done+" sichere Angabe"+(done===1?"":"n")+" in die IT-Checkliste übernommen.");
  if(!L.length){ if(thenFn) thenFn(); return }
  itvShow(L,thenFn);
}

(function(){ var c=$("itvAutoChk"); if(!c) return; c.checked=store.get(ITV_AUTO_KEY,"0")==="1"; c.addEventListener("change",function(){ store.set(ITV_AUTO_KEY,c.checked?"1":"0") }) })();
