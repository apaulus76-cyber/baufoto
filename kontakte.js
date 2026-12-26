"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Kontakte schnell anlegen. Text, E-Mail-Signaturen oder Visitenkarten (.vcf) einfügen oder hineinziehen (Befehl-Feld,
   Projekt → Beteiligte), Vorschau prüfen, übernehmen. Dazu Suche in den Beteiligten und in der Gesamtsuche.
   Alles bleibt auf dem Gerät und im Projekt. Abschaltbar: store bf_ktoff = 1. */
var kt={q:"",drop:null};
function ktOff(){ return !!store.get("bf_ktoff",0) }
function ktNorm(s){ return String(s==null?"":s).toLowerCase().replace(/\s+/g," ").trim() }

/* ---------- Erkennung ---------- */
var KT_MAIL=/[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}/;
var KT_TEL=/(\+|00)?\d[\d\s\/().\-]{6,}\d/;
var KT_FIRMA=/\b(GmbH|AG|KG|GbR|UG|OHG|mbH|e\.\s?K\.|& Co|Ingenieure|Ingenieurbüro|Planungsbüro|Architekten|Partner|Gruppe|Group|Handwerk|Elektro\w*|Sanitär\w*|Haustechnik|Bau\w*)\b/i;
var KT_ROLLE=/(leitung|leiter|leiterin|geschäftsführ|bauleit|projekt|planer|planung|ingenieur|architekt|techniker|monteur|sachbearbeit|vertrieb|berater|disponent|einkauf|assistenz|assistent|sekretariat|abteilung|prokurist|inhaber|ansprechpartner|zuständig|obermonteur|polier|meister|verkauf|service|innendienst|außendienst|tga|hochbau|elektro|sanitär|heizung|lüftung|kälte)/i;
var KT_ANREDE=/^(herrn?|frau|hr\.|fr\.)\s+/i;

function ktClean(text){
  var t=String(text||"").replace(/\r\n?/g,"\n").replace(/[   ]/g," ").replace(/​/g,"");
  t=t.replace(/\[([^\]]+)\]\((?:mailto:|tel:|https?:)[^)]*\)/gi,"$1").replace(/<(?:mailto:)?([^<>@\s]+@[^<>\s]+)>/gi,"$1").replace(/^mailto:/gim,"");
  return t;
}
function ktPhoneOf(line){
  if(/\bfax\b/i.test(line)) return "";
  var s=line.replace(/^(?:mobil(?:e)?|handy|tel(?:efon)?\.?|phone|fon|m|t|d|direkt)\s*[:.]?\s*/i,"");
  var m=KT_TEL.exec(s); if(!m) return "";
  var v=m[0].replace(/\s+/g," ").trim(); if(v.replace(/\D/g,"").length<7) return "";
  return v;
}
function ktIsContactLine(line){ return KT_MAIL.test(line)||!!ktPhoneOf(line) }
function ktSplitBlocks(text){
  var lines=ktClean(text).split("\n"), blocks=[], cur=[], seen=false, prevC=false;
  function flush(){ if(cur.length) blocks.push({lines:cur,c:seen}); cur=[]; seen=false; prevC=false }
  var all=[]; lines.forEach(function(raw0){   /* Einzeiler „Name, Mail, Telefon“, Tabellenzeilen und flach eingefügter Text in Teile zerlegen */
    var pre=raw0.replace(/\s+(Tel\.?|Telefon|Mobil|Handy|Fax|E-?Mail|Mail|Web|Internet|Homepage)\s*:/gi,"\n$1:").replace(/(\S)\s+((?:D-|DE-)?\d{5}\s+[A-ZÄÖÜ])/g,"$1\n$2").split("\n");
    pre.forEach(function(raw){
      if(/\t/.test(raw)) raw.split(/\t+/).forEach(function(p){ all.push(p) });
      else if((KT_MAIL.test(raw)||pre.length>1)&&/[;|]| {2,}|, /.test(raw)) raw.split(/[;|]| {2,}|, /).forEach(function(p){ all.push(p) }); else all.push(raw) }) });
  all.forEach(function(raw){
    var line=raw.replace(/^[\s>*•\-–]+/,"").trim();
    if(!line){ flush(); return }
    if(/\bfax\b/i.test(line)||/^(web|www|http|internet)\b/i.test(line)||/^https?:\/\//i.test(line)){ cur.push(line); return }   /* Fax/Web gehören zum selben Kontakt */
    var c=ktIsContactLine(line);
    if(!c&&prevC&&seen){ flush() }   /* Textzeile nach einer Mail-/Telefonzeile = neuer Kontakt */
    cur.push(line); if(c){ seen=true; prevC=true } else prevC=false;
  });
  flush();
  /* Block ohne Kontaktdaten direkt vor einem Block ohne Namen gehört dazu (Leerzeile mitten im Kontakt) */
  var out=[];
  for(var i=0;i<blocks.length;i++){
    var b=blocks[i];
    if(!b.c){
      var nx=blocks[i+1];
      if(nx&&nx.c&&!ktBlock(nx.lines).n){ blocks[i+1]={lines:b.lines.concat(nx.lines),c:true} }
      continue;
    }
    out.push(b.lines);
  }
  return out;
}
function ktCap(s){ return s.split(/([\s\-'])/).map(function(w){ return w.length>0&&/[a-zäöüß]/i.test(w.charAt(0))?w.charAt(0).toUpperCase()+w.slice(1):w }).join("") }
function ktNameFromMail(m){
  var l=(m.split("@")[0]||"").replace(/\d+/g,""), p=l.split(/[._\-]/).filter(Boolean);
  if(p.length>=2&&p[0].length>1&&p[1].length>1) return ktCap(p[0])+" "+ktCap(p[1]);
  return "";
}
function ktIsMob(v){ var d=v.replace(/[^\d+]/g,""); return /^(\+49|0049|0)1[567]/.test(d) }
var KT_STR=/(str\.|straße|strasse|weg|platz|allee|gasse|ring|damm|ufer|chaussee|steig|hof|markt|park)\s*\d+\s?[a-z]?\b/i;
var KT_PLZ=/\b(?:D-|DE-)?\d{5}\s+[A-ZÄÖÜ][A-Za-zÄÖÜäöüß.\- ]+/;
function ktBlock(lines){
  var o={n:"",r:"",f:"",t:"",mo:"",fx:"",e:"",w:"",a:""}, rest=[], ph=[];
  lines.forEach(function(l){
    var em=KT_MAIL.exec(l);
    if(em){ if(!o.e) o.e=em[0]; var r2=l.replace(em[0],"").replace(/^[\s:,;|\-–]*(?:e-?mail|mail|e)\s*[:.]?\s*/i,"").trim(); if(r2.replace(/[\s:,;|\-–]/g,"").length>2&&!ktPhoneOf(r2)&&!/\bfax\b/i.test(r2)) rest.push(r2); return }
    if(/\bfax\b/i.test(l)){ var fm=KT_TEL.exec(l.replace(/^.*?fax\s*[:.]?\s*/i,"")); if(fm&&!o.fx) o.fx=fm[0].replace(/\s+/g," ").trim(); return }
    var p1=ktPhoneOf(l);
    if(p1){ ph.push({v:p1,mob:/mobil|handy/i.test(l)||(!/tel|fon|phone/i.test(l)&&ktIsMob(p1))}); return }
    if(/^(web|internet|homepage|url)\s*[:.]/i.test(l)||/^(https?:\/\/|www\.)/i.test(l)){ if(!o.w) o.w=l.replace(/^(web|internet|homepage|url)\s*[:.]\s*/i,"").trim().slice(0,120); return }
    rest.push(l);
  });
  ph.forEach(function(p){ if(p.mob){ if(!o.mo) o.mo=p.v; else if(!o.t) o.t=p.v } else { if(!o.t) o.t=p.v; else if(!o.mo&&ktIsMob(p.v)) o.mo=p.v; else if(!o.mo) o.mo=p.v } });
  /* Adresse: Straßenzeile + PLZ/Ort (auch in einer Zeile) */
  var adr=[], keep=[];
  for(var j=0;j<rest.length;j++){
    var l2=rest[j], nx=rest[j+1]||"";
    if(KT_PLZ.test(l2)&&(KT_STR.test(l2)||/,/.test(l2))&&!adr.length){ adr.push(l2.replace(/\s+/g," ")); continue }
    if(!adr.length&&(KT_STR.test(l2)||/^[^\d@]{3,}\s\d{1,4}\s?[a-z]?$/i.test(l2))&&KT_PLZ.test(nx)&&!KT_FIRMA.test(l2)){ adr.push(l2); adr.push(nx); j++; continue }
    if(!adr.length&&KT_PLZ.test(l2)&&/^\s*(?:D-|DE-)?\d{5}/.test(l2)){ adr.push(l2); continue }
    keep.push(l2);
  }
  rest=keep; o.a=adr.join(", ").slice(0,160);
  /* Name: Zeile mit Anrede, sonst erste Zeile, die wie ein Name aussieht */
  var ni=-1, i;
  for(i=0;i<rest.length;i++){ if(KT_ANREDE.test(rest[i])){ ni=i; break } }
  if(ni<0){ for(i=0;i<rest.length;i++){ var w=rest[i].replace(/^(dr\.|prof\.|dipl\.-ing\.|dipl\.-ing\. \(fh\)|ing\.|b\.eng\.|m\.sc\.)\s*/i,"").split(/\s+/);
      if(w.length>=2&&w.length<=4&&!KT_ROLLE.test(rest[i])&&!KT_FIRMA.test(rest[i])&&!/\d/.test(rest[i])&&w.every(function(x){return /^[A-ZÄÖÜ][A-Za-zÄÖÜäöüß.'\-]*$/.test(x)})){ ni=i; break } } }
  if(ni>=0){ o.n=rest[ni].replace(KT_ANREDE,"").replace(/\s+/g," ").trim(); rest.splice(ni,1) }
  else if(o.e) o.n=ktNameFromMail(o.e);
  /* Rest: Firma (GmbH …) und Rolle */
  rest.forEach(function(l){
    if(!o.f&&KT_FIRMA.test(l)&&!KT_ROLLE.test(l.split(/\s+/)[0])) o.f=l.slice(0,80);
    else if(!o.r) o.r=l.slice(0,60);
    else if(!/\d{4,}/.test(l)&&(o.r+", "+l).length<=60) o.r+=", "+l;
  });
  return o;
}
function ktParseVcf(text){
  var out=[], cards=String(text||"").replace(/\r\n?/g,"\n").replace(/\n[ \t]/g,"").split(/BEGIN:VCARD/i).slice(1);
  cards.forEach(function(c){
    var o={n:"",r:"",f:"",t:"",mo:"",fx:"",e:"",w:"",a:""}, tels=[];
    c.split("\n").forEach(function(l){
      var k=l.split(":")[0], v=l.slice(l.indexOf(":")+1).trim(), K=k.split(";")[0].toUpperCase();
      if(!v) return;
      if(K==="FN") o.n=v; else if(K==="N"&&!o.n){ var p=v.split(";"); o.n=((p[3]||"")+" "+(p[1]||"")+" "+(p[0]||"")).replace(/\s+/g," ").trim() }
      else if(K==="ORG") o.f=v.split(";")[0]; else if(K==="TITLE"||K==="ROLE") o.r=o.r||v;
      else if(K==="EMAIL"&&!o.e) o.e=v; else if(K==="URL"&&!o.w) o.w=v;
      else if(K==="ADR"&&!o.a){ var ap=v.split(";"); o.a=[ap[2],[ap[5],ap[3]].filter(Boolean).join(" ")].filter(Boolean).join(", ") }
      else if(K==="TEL"){ if(/fax/i.test(k)){ if(!o.fx) o.fx=v } else tels.push({v:v,mob:/cell/i.test(k)}) }
    });
    var m=tels.filter(function(p){return p.mob})[0], t0=tels.filter(function(p){return !p.mob})[0]; o.mo=(m||{v:""}).v; o.t=(t0||{v:""}).v;
    if(o.n||o.e) out.push(o);
  });
  return out;
}
function ktParse(text){
  var t=String(text||""), list=[];
  if(/BEGIN:VCARD/i.test(t)) list=ktParseVcf(t);
  else list=ktSplitBlocks(t).map(ktBlock);
  return list.filter(function(o){ return o.n||o.e||o.t||o.mo }).map(function(o){
    o.n=o.n.slice(0,80); o.r=o.r.slice(0,60); o.f=o.f.slice(0,80); o.t=o.t.slice(0,40); o.mo=(o.mo||"").slice(0,40); o.fx=(o.fx||"").slice(0,40); o.w=(o.w||"").slice(0,120); o.a=(o.a||"").slice(0,160); o.e=o.e.slice(0,120); return o });
}
/* Soll ein eingefügter/hineingezogener Text als Kontaktliste behandelt werden? (Befehl-Feld: nur bei eindeutigen Kontaktdaten) */
function ktLooks(text){
  var t=String(text||""); if(!t||t.length>20000) return false;
  if(/BEGIN:VCARD/i.test(t)) return true;
  if(!KT_MAIL.test(t)&&!/\n.*(\+|00)\d[\d\s\/().\-]{6,}\d/.test(t)) return false;
  if(t.indexOf("\n")<0&&!/^\s*\S+@\S+\s*$/.test(t)&&!(KT_MAIL.test(t)&&ktPhoneOf(t.replace(KT_MAIL,""))&&t.length>40)) return false;
  var l=ktParse(t); return l.length>0&&l.some(function(o){ return o.n&&(o.e||o.t) });
}

/* ---------- Vorschau-Dialog ---------- */
function ktExisting(pr){ return pjGet(pr).ppl.l.filter(function(x){return !x.del}) }
function ktDup(o,ex){
  var e=ktNorm(o.e), n=ktNorm(o.n);
  return ex.some(function(x){ return (e&&ktNorm(x.e)===e)||(n&&ktNorm(x.n)===n) });
}
function ktClose(){ var d=document.getElementById("ktDlg"); if(d) d.remove() }
function ktDialog(list,opt){
  if(!S.project){ toast("Bitte zuerst ein Projekt wählen."); return }
  opt=opt||{}; ktClose();
  var pr=S.project, ex=ktExisting(pr), d=document.createElement("div"); d.id="ktDlg"; d.setAttribute("role","dialog"); d.setAttribute("aria-modal","true"); d.setAttribute("aria-label","Kontakte übernehmen");
  d.style.cssText="position:fixed;inset:0;z-index:9000;background:rgba(15,23,42,.5);display:flex;align-items:flex-start;justify-content:center;padding:max(12px,env(safe-area-inset-top)) 12px 12px;overflow:auto";
  var h='<div style="background:var(--surface,#fff);color:var(--ink,#1a1a1a);border-radius:16px;max-width:760px;width:100%;padding:16px;box-shadow:0 12px 40px rgba(0,0,0,.3)">';
  h+='<h2 style="margin:0 0 6px;font-size:18px">Kontakte übernehmen · '+esc(pr)+'</h2>';
  if(!list.length){
    h+='<div class="help">Hier kannst du Text mit Namen, Mail und Telefon einfügen, zum Beispiel aus einer E-Mail-Signatur oder aus einer Kontaktliste. Auch mehrere Personen auf einmal.</div><textarea id="ktTxt" rows="9" style="width:100%;margin:8px 0;font:inherit;border:1px solid var(--line,#ccc);border-radius:10px;padding:10px;background:var(--surface,#fff);color:inherit" placeholder="Text hier einfügen …"></textarea>'+
      '<div class="acts" style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="primary" data-kt="read">Erkennen</button><button type="button" data-kt="cancel">Abbrechen</button></div></div>';
  } else {
    h+='<div class="help" style="margin:0 0 8px">'+list.length+' Person'+(list.length===1?'':'en')+' erkannt. Bitte prüfen, bei Bedarf ändern oder abwählen. Es wird nur hinzugefügt, nichts überschrieben.</div>'+
      '<div class="field" style="margin:0 0 10px"><label for="ktFa" style="font-size:14px">Firma für alle ohne eigene Firma (optional)</label><input type="text" id="ktFa" maxlength="80" value="'+esc(opt.firma||"")+'" placeholder="z. B. DV-Plan GmbH" autocomplete="off" style="width:100%"></div><div id="ktRows">';
    list.forEach(function(o,i){
      var dup=ktDup(o,ex), noname=!o.n;
      h+='<div class="ktr" data-i="'+i+'" style="border:1px solid var(--line,#ddd);border-radius:12px;padding:10px;margin:0 0 8px;'+(dup?'opacity:.75;':'')+'"><label class="chk" style="display:flex;gap:8px;align-items:center;margin:0 0 6px"><input type="checkbox" data-f="ok"'+((dup||noname)?'':' checked')+'><span><b>Übernehmen</b>'+(dup?' <span style="color:var(--bad,#B3261E)">· gibt es schon (gleicher Name oder gleiche Mail)</span>':'')+(noname?' <span style="color:var(--bad,#B3261E)">· Name fehlt</span>':'')+'</span></label>'+
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:6px">'+
        '<input type="text" data-f="n" value="'+esc(o.n)+'" placeholder="Name" aria-label="Name" maxlength="80"><input type="text" data-f="r" value="'+esc(o.r)+'" placeholder="Rolle" aria-label="Rolle" maxlength="60">'+
        '<input type="text" data-f="f" value="'+esc(o.f)+'" placeholder="Firma" aria-label="Firma" maxlength="80"><input type="tel" data-f="t" value="'+esc(o.t)+'" placeholder="Telefon" aria-label="Telefon" maxlength="40"><input type="tel" data-f="mo" value="'+esc(o.mo||"")+'" placeholder="Mobil" aria-label="Mobil" maxlength="40"><input type="email" data-f="e" value="'+esc(o.e)+'" placeholder="E-Mail" aria-label="E-Mail" maxlength="120"><input type="tel" data-f="fx" value="'+esc(o.fx||"")+'" placeholder="Fax" aria-label="Fax" maxlength="40"><input type="text" data-f="w" value="'+esc(o.w||"")+'" placeholder="Internet" aria-label="Internet" maxlength="120"><input type="text" data-f="a" value="'+esc(o.a||"")+'" placeholder="Adresse (Straße, PLZ Ort)" aria-label="Adresse" maxlength="160" style="grid-column:1/-1"></div></div>';
    });
    h+='</div><div class="acts" style="display:flex;gap:8px;flex-wrap:wrap;position:sticky;bottom:0;background:var(--surface,#fff);padding-top:8px"><button type="button" class="primary" data-kt="ok">Übernehmen</button><button type="button" data-kt="cancel">Abbrechen</button></div><div class="help" id="ktMsg"></div></div>';
  }
  d.innerHTML=h; document.body.appendChild(d);
  var ta=document.getElementById("ktTxt"); if(ta) ta.focus();
  d.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("[data-kt]"), a=b&&b.getAttribute("data-kt");
    if(e.target===d){ ktClose(); return }
    if(a==="cancel"){ ktClose(); return }
    if(a==="read"){ var l=ktParse(document.getElementById("ktTxt").value); if(!l.length){ ta.insertAdjacentHTML("afterend",'<div class="help bad" id="ktNo">Keine Person erkannt. Es braucht mindestens einen Namen mit E-Mail oder Telefon.</div>'); return } ktDialog(l,opt); return }
    if(a==="ok") ktApply(d);
  });
  d.addEventListener("keydown",function(e){ if(e.key==="Escape") ktClose() });
}
function ktApply(d){
  var pr=S.project, p=pjGet(pr), now=Date.now(), fa=(document.getElementById("ktFa").value||"").trim().slice(0,80), n=0, bad=0, ex=ktExisting(pr);
  [].forEach.call(d.querySelectorAll(".ktr"),function(r){
    var ok=r.querySelector('[data-f="ok"]').checked; if(!ok) return;
    function v(f){ return (r.querySelector('[data-f="'+f+'"]').value||"").trim() }
    var o={n:v("n"),r:v("r"),f:v("f")||fa,t:v("t"),e:v("e"),mo:v("mo"),fx:v("fx"),w:v("w"),a:v("a")};
    if(!o.n){ bad++; return }
    p.ppl.l.push({id:pjId("p"),n:o.n,r:o.r,f:o.f,t:o.t,e:o.e,mo:o.mo||undefined,fx:o.fx||undefined,w:o.w||undefined,a:o.a||undefined,c:SC_PAL[p.ppl.l.length%SC_PAL.length],m:now}); n++;
  });
  if(bad){ var m=document.getElementById("ktMsg"); if(m){ m.className="help bad"; m.textContent=bad+" Eintrag/Einträge ohne Namen wurden nicht übernommen. Bitte Namen ergänzen." } if(!n) return }
  if(n){ pjPut(pr,p); try{ pjWhoRefresh() }catch(e){} }
  ktClose();
  var pv=document.getElementById("projSet"); if(pv&&!pv.hidden&&typeof pjRender==="function"){ pj.tab=pj.ptab="ppl"; pjRender() }
  toast(n?n+" Person"+(n===1?"":"en")+" zu den Beteiligten hinzugefügt.":"Nichts übernommen.");
}

/* ---------- Text aus Ziehen/Einfügen holen ---------- */
function ktHtmlText(h){
  return String(h||"").replace(/<\s*br\s*\/?>/gi,"\n").replace(/<\/(p|div|li|tr|h\d)>/gi,"\n").replace(/<\/(td|th)>/gi,"  ").replace(/<style[\s\S]*?<\/style>/gi,"").replace(/<[^>]+>/g,"")
    .replace(/&nbsp;/g," ").replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&#39;/g,"'");
}
function ktReadData(dt,cb){
  var out=[], files=dt&&dt.files?[].slice.call(dt.files).filter(function(f){ return /\.(vcf|txt|csv|eml)$/i.test(f.name)&&f.size<500000 }):[];
  var txt=""; try{ txt=dt.getData("text/plain")||"" }catch(e){}
  if(!txt){ try{ txt=ktHtmlText(dt.getData("text/html")) }catch(e){} }
  if(!txt) try{ txt=dt.getData("text/x-vcard")||dt.getData("text/vcard")||"" }catch(e){}
  if(txt) out.push(txt);
  if(!files.length){ cb(out.join("\n\n")); return }
  var left=files.length; files.forEach(function(f){ var r=new FileReader(); r.onload=function(){ out.push(String(r.result||"")); if(--left===0) cb(out.join("\n\n")) }; r.onerror=function(){ if(--left===0) cb(out.join("\n\n")) }; r.readAsText(f) });
}
function ktHandle(text,fromBefehl){
  var l=ktParse(text);
  if(!l.length){ toast("Keine Kontakte erkannt. Es braucht Name und E-Mail oder Telefon."); return }
  var firma=""; ktClean(text).split("\n").forEach(function(x){ x=x.trim(); if(!firma&&x&&!ktIsContactLine(x)&&KT_FIRMA.test(x)&&!KT_ROLLE.test(x.split(/\s+/)[0])&&!KT_ANREDE.test(x)) firma=x.slice(0,80) });
  ktDialog(l,{firma:firma});
}

/* ---------- Beteiligte-Reiter: Suche und Einfüge-Knopf ---------- */
function ktFilter(){
  var q=ktNorm(kt.q), rows=document.querySelectorAll("#pjPpl .pjp"), n=0;
  [].forEach.call(rows,function(r){
    var h=[].map.call(r.querySelectorAll("input[data-f]"),function(i){ return i.type==="color"?"":i.value }).join(" ");
    var ok=!q||q.split(" ").every(function(t){ return ktNorm(h).indexOf(t)>=0 }); r.hidden=!ok; if(ok) n++;
  });
  var c=document.getElementById("ktCnt"); if(c) c.textContent=q?(n+" von "+rows.length+" angezeigt"):"";
}
function ktDecorate(){
  if(ktOff()||typeof pj==="undefined"||pj.tab!=="ppl") return;
  var box=document.getElementById("pjPpl"); if(!box||document.getElementById("ktBar")) return;
  var bar=document.createElement("div"); bar.id="ktBar"; bar.style.cssText="margin:0 0 10px";
  bar.innerHTML='<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><input type="search" id="ktQ" value="'+esc(kt.q)+'" placeholder="Beteiligte suchen (Name, Rolle, Firma, Telefon, Mail, Adresse)" aria-label="Beteiligte suchen" autocomplete="off" style="flex:1;min-width:220px"><button type="button" data-kt="paste">Aus Text einfügen</button></div>'+
    '<div class="help" style="margin:6px 0 0"><span id="ktCnt"></span> Tipp: Text, E-Mail-Signaturen oder Visitenkarten (.vcf) hierher ziehen oder in das Feld „Befehl“ auf der Startseite einfügen. Die Personen werden erkannt und vor dem Übernehmen angezeigt.</div>';
  box.parentNode.insertBefore(bar,box); ktFilter();
}
(function(){
  if(typeof pjRender==="function"){
    var o=pjRender; window.pjRender=pjRender=function(){ var r=o.apply(this,arguments); try{ ktDecorate() }catch(e){} return r };
  }
  if(typeof srFind==="function"){
    var f=srFind; window.srFind=srFind=function(q){
      var out=f.apply(this,arguments);
      try{
        if(ktOff()||!S.project) return out;
        var terms=srNorm(q).split(/\s+/).filter(Boolean); if(!terms.length) return out;
        pjGet(S.project).ppl.l.forEach(function(x){
          if(x.del) return; var h=[x.n,x.r,x.f,x.t,x.mo,x.fx,x.e,x.w,x.a].join(" ");
          if(terms.every(function(t){ return srNorm(h).indexOf(t)>=0 })) out.push({type:"Person",title:x.n||x.e||"Ohne Namen",sub:[x.r,x.f,x.t,x.mo,x.e,x.a].filter(Boolean).join(" · "),go:function(){ pj.ptab=pj.tab="ppl"; kt.q=q; pjOpen("ppl") }});
        });
      }catch(e){}
      return out;
    };
  }
  document.addEventListener("input",function(e){ if(e.target&&e.target.id==="ktQ"){ kt.q=e.target.value; ktFilter() } });
  document.addEventListener("click",function(e){ var b=e.target.closest&&e.target.closest('#ktBar [data-kt="paste"]'); if(b) ktDialog([]) });
  document.addEventListener("paste",function(e){
    if(ktOff()||!e.target||e.target.id!=="bfQ") return;
    var dt=e.clipboardData; if(!dt) return; var txt=dt.getData("text/plain")||"";
    if(!ktLooks(txt)) return; e.preventDefault(); ktHandle(txt,true);
  });
  function over(e){
    if(ktOff()) return; var t=e.target; if(!t||!t.closest) return;
    var dt=e.dataTransfer; if(!dt) return; var ty=[].slice.call(dt.types||[]);
    if(!(ty.indexOf("Files")>=0||ty.indexOf("text/plain")>=0||ty.indexOf("text/html")>=0)) return;
    var z=t.closest("#projSet"); if(z&&!z.hidden){ e.preventDefault(); dt.dropEffect="copy"; var pb=document.getElementById("pjBody"); if(pb) pb.style.outline="2px dashed var(--accent,#0b6b5c)" }
  }
  document.addEventListener("dragover",over);
  document.addEventListener("dragleave",function(e){ var pb=document.getElementById("pjBody"); if(pb&&(!e.relatedTarget||!pb.contains(e.relatedTarget))) pb.style.outline="" });
  document.addEventListener("drop",function(e){
    if(ktOff()) return; var t=e.target; if(!t||!t.closest) return;
    var pb=document.getElementById("pjBody"); if(pb) pb.style.outline="";
    var inPj=t.closest("#projSet"), inBf=t.closest("#bfX");
    if(!(inPj&&!document.getElementById("projSet").hidden)&&!inBf) return;
    var dt=e.dataTransfer; if(!dt) return;
    if(inBf&&!inPj){
      var tx=""; try{ tx=dt.getData("text/plain")||"" }catch(x){}
      var hasF=dt.files&&dt.files.length;
      if(!hasF&&!ktLooks(tx)) return;   /* normaler Text ins Befehl-Feld: wie bisher */
    }
    e.preventDefault(); e.stopPropagation();
    if(!S.project){ toast("Bitte zuerst ein Projekt wählen."); return }
    ktReadData(dt,function(txt){ if(!txt.trim()){ toast("Nichts zum Einlesen gefunden."); return } ktHandle(txt,!!inBf) });
  },true);
})();
