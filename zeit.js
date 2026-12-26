"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Eigene Arbeitszeit am Projekt. Start/Stop oder nachträglich, Erinnerung nach 60 Minuten, Monatsübersicht (PDF/CSV), Gesamtzeit je Projekt.
   Die Zeiten gehören nur dem Besitzer: sie liegen auf dem Gerät und werden zwischen den Geräten nur VERSCHLÜSSELT (AES-GCM, Kennwort aus PBKDF2)
   als Datei Zeit_rN.json im Projektordner „Aufgaben“ abgeglichen. Ohne das Kennwort sind sie nicht lesbar. Kein Kennwort, kein Abgleich. */
var ZT_ACTS=["Planung","Begehung","Montage","Demontage","Abnahme","Fahrt","Büro/Orga","Sonstiges"];
var zt={ed:null,mon:null,pr:"all",msg:"",sync:false};

function ztActs(){ var a=store.get("bf_ztact",null); return Array.isArray(a)&&a.length?a:ZT_ACTS }
function ztAll(){ var d=store.get("bf_zt",null); return d&&Array.isArray(d.l)?d.l:[] }
function ztLive(pr){ return ztAll().filter(function(x){return !x.del&&(!pr||x.pr===pr)}) }
function ztPut(l){ store.set("bf_zt",{l:l}) }
function ztRun(){ var r=store.get("bf_ztrun",null); return r&&r.pr&&r.s?r:null }
function ztId(){ return "z"+Date.now().toString(36)+Math.random().toString(36).slice(2,6) }
function ztDur(x){ return Math.max(0,(x.e||0)-(x.s||0)) }
function ztHm(ms){ var m=Math.round(ms/60000); return Math.floor(m/60)+":"+pad(m%60) }
function ztDec(ms){ return (Math.round(ms/36e5*100)/100).toString().replace(".",",") }
function ztDay(t){ return shDay(t) }
function ztDe(day){ var p=day.split("-"); return p[2]+"."+p[1]+"."+p[0] }
function ztTime(t){ var d=new Date(t); return pad(d.getHours())+":"+pad(d.getMinutes()) }
function ztProjects(){
  var a=[]; function add(x){ if(x&&a.indexOf(x)<0) a.push(x) }
  add(S.project); (S.projects||[]).forEach(add); (S.plist||[]).forEach(function(p){ if(tkProjects().indexOf(p)>=0) add(p) }); tkProjects().forEach(add); ztAll().forEach(function(x){add(x.pr)});
  return a;
}
function ztSave(x){
  var l=ztAll(), hit=false; x.m=Date.now(); l.forEach(function(y,i){ if(y.id===x.id){ l[i]=x; hit=true } }); if(!hit) l.push(x); ztPut(l); store.set("bf_ztsync|dirty|"+x.pr,1); return x;
}
function ztDel(id){ var l=ztAll(); l.forEach(function(x){ if(x.id===id){ x.del=true; x.m=Date.now(); store.set("bf_ztsync|dirty|"+x.pr,1) } }); ztPut(l) }
function ztStart(pr,act,nt,tk,tt){
  if(ztRun()){ toast("Es läuft schon eine Zeit. Bitte erst stoppen."); return false }
  store.set("bf_ztrun",{pr:pr,act:act,s:Date.now(),nt:nt||"",tk:tk||"",tt:tt||"",snooze:0}); ztChip(); ztCheck(); return true;
}
function ztStop(save){
  var r=ztRun(); if(!r) return null; store.del("bf_ztrun"); var now=Date.now(), out=null;
  if(save!==false){ if(now-r.s<60000){ toast("Unter einer Minute, nicht gespeichert.") } else { out=ztSave({id:ztId(),pr:r.pr,act:r.act,s:r.s,e:now,nt:r.nt,tk:r.tk,tt:r.tt}); toast("Gespeichert: "+ztHm(ztDur(out))+" h am Projekt „"+r.pr+"“."); setTimeout(function(){ ztSyncAuto(r.pr) },300) } }
  ztChip(); ztWarnHide(); if(!$("overview").hidden&&ov.tab==="zeit") ovRender(); return out;
}

/* ---------- Anzeige im Kopf und Erinnerung ---------- */
function ztChip(){
  var r=ztRun(), c=$("ztChip");
  if(!c){ if(!r) return; c=document.createElement("button"); c.type="button"; c.id="ztChip"; c.style.cssText="margin-left:8px;max-width:220px;min-width:0;flex:0 1 auto;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;border:0;border-radius:16px;padding:6px 12px;font:600 14px system-ui;background:#1E7A3C;color:#fff;cursor:pointer"; var pb=$("projBtn"); pb.parentNode.appendChild(c); c.addEventListener("click",function(){ ov.tab="zeit"; ovOpen("zeit") }) }
  if(!r){ c.hidden=true; return } c.hidden=false; var ms=Date.now()-r.s; /* Steht das laufende Projekt ohnehin daneben, reicht auf schmalen Bildschirmen die Uhrzeit */
  c.textContent="● "+ztHm(ms)+" h"+(r.pr===S.project&&window.innerWidth<1300?"":" · "+String(r.pr).split("/").pop().replace(/^Projekt /,"")); c.title=r.pr; c.style.background=ms>=36e5?"#B3261E":"#1E7A3C"; c.setAttribute("aria-label","Zeit läuft seit "+ztHm(ms)+" Stunden, Projekt "+r.pr+". Antippen für Zeit.");
}
function ztWarnHide(){ var w=$("ztWarn"); if(w) w.hidden=true }
function ztCheck(){
  ztChip(); var r=ztRun(); if(!r){ ztWarnHide(); return }
  var ms=Date.now()-r.s; if(ms<36e5||Date.now()<(r.snooze||0)) return;
  var w=$("ztWarn"); if(!w){ w=document.createElement("div"); w.id="ztWarn"; w.setAttribute("role","alert"); w.style.cssText="position:fixed;left:8px;right:8px;top:8px;z-index:95;background:#B3261E;color:#fff;border-radius:12px;padding:12px;box-shadow:0 4px 16px rgba(0,0,0,.35)"; document.body.appendChild(w);
    w.addEventListener("click",function(e){ var b=e.target.closest("[data-zw]"); if(!b) return; if(b.getAttribute("data-zw")==="stop") ztStop(); else { var q=ztRun(); if(q){ q.snooze=Date.now()+30*60000; store.set("bf_ztrun",q) } ztWarnHide() } }) }
  w.hidden=false; w.innerHTML='<b>Die Zeit läuft seit '+ztHm(ms)+' h.</b> Projekt „'+esc(r.pr)+'“, '+esc(r.act)+'. Noch am Arbeiten?<div style="display:flex;gap:8px;margin-top:8px"><button type="button" data-zw="stop" style="flex:1;min-height:44px;border:0;border-radius:10px;font:600 16px system-ui;background:#fff;color:#B3261E">Jetzt stoppen</button><button type="button" data-zw="go" style="flex:1;min-height:44px;border:0;border-radius:10px;font:600 16px system-ui;background:rgba(255,255,255,.2);color:#fff">Weiter (30 Min. Ruhe)</button></div>';
}
setInterval(ztCheck,30000); document.addEventListener("visibilitychange",function(){ if(document.visibilityState==="visible") ztCheck() }); setTimeout(ztCheck,1500);

/* Vorschlag beim Arbeiten am Projekt (Foto, Begehung): höchstens einmal pro Tag und Projekt */
function ztOffer(pr,why){
  if(!pr||ztRun()||$("ztAsk")&&!$("ztAsk").hidden) return;
  var m=store.get("bf_ztask",{}), today=ztDay(Date.now()); if(m[pr]===today) return; m[pr]=today; store.set("bf_ztask",m);
  var a=$("ztAsk"); if(!a){ a=document.createElement("div"); a.id="ztAsk"; a.setAttribute("role","status"); a.style.cssText="position:fixed;right:8px;bottom:8px;max-width:min(420px,calc(100vw - 16px));z-index:50;background:#12395b;color:#fff;border-radius:12px;padding:12px;box-shadow:0 4px 16px rgba(0,0,0,.35)"; document.body.appendChild(a);
    a.addEventListener("click",function(e){ var b=e.target.closest("[data-za]"); if(!b) return; if(b.getAttribute("data-za")==="go"){ ztStart(a.getAttribute("data-pr"),$("ztAskAct").value,"","",""); } a.hidden=true }) }
  a.setAttribute("data-pr",pr); a.hidden=false; clearTimeout(a._t); a._t=setTimeout(function(){a.hidden=true},15000);
  a.innerHTML='<b>Arbeitest du gerade am Projekt „'+esc(pr)+'“?</b> ('+esc(why)+') Zeit starten?<div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap"><select id="ztAskAct" aria-label="Tätigkeit" style="flex:1;min-height:44px;min-width:130px">'+ztActs().map(function(x){return '<option'+(x===(why==="Begehung"?"Begehung":"Montage")?' selected':'')+'>'+esc(x)+'</option>'}).join("")+'</select><button type="button" data-za="go" style="min-height:44px;padding:0 16px;border:0;border-radius:10px;background:#fff;color:#12395b;font:600 16px system-ui">Start</button><button type="button" data-za="no" style="min-height:44px;padding:0 12px;border:0;border-radius:10px;background:rgba(255,255,255,.2);color:#fff;font:600 16px system-ui">Heute nicht</button></div>';
}

/* ---------- Verschlüsselter Abgleich ---------- */
function ztB64(u8a){ var s="",i; for(i=0;i<u8a.length;i+=8192) s+=String.fromCharCode.apply(null,u8a.subarray(i,i+8192)); return btoa(s) }
function ztUnB64(b){ var s=atob(b),a=new Uint8Array(s.length); for(var i=0;i<s.length;i++) a[i]=s.charCodeAt(i); return a }
function ztKey(pw,salt){
  return crypto.subtle.importKey("raw",new TextEncoder().encode(pw),"PBKDF2",false,["deriveKey"]).then(function(k){
    return crypto.subtle.deriveKey({name:"PBKDF2",salt:salt,iterations:200000,hash:"SHA-256"},k,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
  });
}
function ztEnc(pw,obj){
  var salt=crypto.getRandomValues(new Uint8Array(16)), iv=crypto.getRandomValues(new Uint8Array(12)), rw=store.get("bf_ztrw",null);
  return ztKey(pw,salt).then(function(k){ return crypto.subtle.encrypt({name:"AES-GCM",iv:iv},k,new TextEncoder().encode(JSON.stringify(obj))) }).then(function(c){ var o={app:"BauLog",kind:"zeit",v:1,s:ztB64(salt),i:ztB64(iv),c:ztB64(new Uint8Array(c))}; if(rw&&rw.s&&rw.i&&rw.c){ o.v=2; o.rp=rw } return o });
}
/* Wiederherstellungscode: schützt das Kennwort (nicht die Zeiten) mit einem zweiten, zufälligen Schlüssel. Der Code steht nur in deiner Mail/deinem Ausdruck. */
var ZT_MAIL="", ZT_ALPHA="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function ztCodeNorm(c){ return String(c||"").toUpperCase().replace(/[^A-Z0-9]/g,"") }
function ztNewCode(pw){
  var r=crypto.getRandomValues(new Uint8Array(20)), raw="",i; for(i=0;i<20;i++) raw+=ZT_ALPHA.charAt(r[i]%32);
  var code=raw.match(/.{4}/g).join("-"), salt=crypto.getRandomValues(new Uint8Array(16)), iv=crypto.getRandomValues(new Uint8Array(12));
  return ztKey(raw,salt).then(function(k){ return crypto.subtle.encrypt({name:"AES-GCM",iv:iv},k,new TextEncoder().encode(pw)) }).then(function(c){
    store.set("bf_ztrw",{s:ztB64(salt),i:ztB64(iv),c:ztB64(new Uint8Array(c))});
    var f={}; S.plist.forEach(function(p){f[p]=1}); store.set("bf_ztrwf",f); return code });
}
function ztUnwrap(code,rp){
  return ztKey(ztCodeNorm(code),ztUnB64(rp.s)).then(function(k){ return crypto.subtle.decrypt({name:"AES-GCM",iv:ztUnB64(rp.i)},k,ztUnB64(rp.c)) }).then(function(b){ return new TextDecoder().decode(b) },function(){ throw new Error("Wiederherstellungscode falsch.") });
}
function ztDecr(pw,f){
  var old=store.get("bf_ztold","");
  return ztDecr1(pw,f).catch(function(e){ if(old&&old!==pw) return ztDecr1(old,f); throw e });
}
function ztDecr1(pw,f){
  return ztKey(pw,ztUnB64(f.s)).then(function(k){ return crypto.subtle.decrypt({name:"AES-GCM",iv:ztUnB64(f.i)},k,ztUnB64(f.c)) }).then(function(b){ return JSON.parse(new TextDecoder().decode(b)) },function(){ throw new Error("Kennwort falsch oder Datei beschädigt.") });
}
function ztMerge(a,b){
  var map={}; a.concat(b).forEach(function(x){ if(!x||!x.id) return; var c=map[x.id]; if(!c||(x.m||0)>(c.m||0)) map[x.id]=x }); return Object.keys(map).map(function(k){return map[k]}).sort(function(p,q){return p.s-q.s});
}
function ztClean(l){ return (Array.isArray(l)?l:[]).filter(function(x){return x&&typeof x.id==="string"&&typeof x.pr==="string"&&+x.s>0&&(x.del||+x.e>=+x.s)}).map(function(x){ return {id:x.id.slice(0,30),pr:x.pr.slice(0,120),act:String(x.act||"").slice(0,40),s:+x.s,e:+x.e||0,nt:String(x.nt||"").slice(0,300),tk:String(x.tk||"").slice(0,40),tt:String(x.tt||"").slice(0,120),m:+x.m||0,del:x.del?true:undefined} }) }
function ztSyncPr(pr){
  var pw=store.get("bf_ztpw",""); if(!pw) return Promise.reject(new Error("Kein Kennwort gesetzt."));
  if(!getCfg()||!getCfg().listUrl) return Promise.reject(new Error("Der Abfrage-Flow ist nicht eingerichtet."));
  if(!online()) return Promise.reject(new Error("Offline."));
  var cfg=getCfg(), P=projForFlow(pr);
  return remCall({action:"files",project:P,location:"",area:TK_AREA}).then(function(j){ return (j&&j.files)||[] },function(e){ if(e.code===404) return []; throw e }).then(function(files){
    var best=0; files.forEach(function(f){ var m=/^Zeit_r(\d+)\.json$/i.exec(f.name||""); if(m&&+m[1]>best) best=+m[1] });
    var rem=best?plGetJson(pr,"Zeit_r"+best+".json",TK_AREA).then(function(f){ return ztDecr(pw,f) }).then(function(o){ return ztClean(o&&o.l) }):Promise.resolve([]);
    if(store.get("bf_ztreset",false)) rem=rem.catch(function(){ return [] });
    return rem.then(function(remote){
      var local=ztAll().filter(function(x){return x.pr===pr}), others=ztAll().filter(function(x){return x.pr!==pr}), merged=ztMerge(local,remote);
      ztPut(others.concat(merged));
      var changed=JSON.stringify(ztMerge(remote,[]))!==JSON.stringify(merged);
      var fz=store.get("bf_ztrwf",{});
      if(!changed&&best&&!fz[pr]){ store.del("bf_ztsync|dirty|"+pr); return {rev:best,up:false,n:merged.length} }
      if(!merged.length) return {rev:best,up:false,n:0};
      return ztEnc(pw,{l:merged,t:Date.now()}).then(function(enc){ return toB64(new Blob([JSON.stringify(enc)],{type:"application/json"})) }).then(function(b64){
        function put(n,tries){ return sendFile(cfg,{project:P,location:"",filename:"Zeit_r"+n+".json",data:b64,area:TK_AREA}).then(function(r){
          if(r==="dup"&&tries<3) return put(n+1,tries+1);
          if(r!=="ok") throw new Error(r==="auth"?"Schlüssel abgelehnt.":r==="bad"?"Der Flow hat die Datei abgelehnt.":r==="nofolder"?"Projektordner nicht gefunden.":"Keine Verbindung.");
          return n });
        }
        return put(best+1,0).then(function(n){ store.del("bf_ztsync|dirty|"+pr); var f2=store.get("bf_ztrwf",{}); delete f2[pr]; store.set("bf_ztrwf",f2); return {rev:n,up:true,n:merged.length} });
      });
    });
  });
}
function ztSyncAuto(pr){ if(!store.get("bf_ztpw","")||!getCfg()||!online()||S.plist.indexOf(pr)<0) return Promise.resolve(); return ztSyncPr(pr).catch(function(){}) }
function ztSyncAll(){
  var prs=ztProjects().filter(function(p){return S.plist.indexOf(p)>=0}), i=0, up=0, fail=0, msg="";
  zt.sync=true; zt.msg="Gleiche ab …"; ztMsgPaint();
  return (function next(){
    if(i>=prs.length){ zt.sync=false; zt.fail=fail; zt.msg=fail?"Abgleich mit Fehlern: "+msg:prs.length+" Projekt(e) abgeglichen"+(up?", "+up+" hochgeladen.":"."); if(!$("overview").hidden&&ov.tab==="zeit"&&!(document.activeElement&&/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName))) ovRender(); return }
    zt.msg="Gleiche ab: "+prs[i]+" ("+(i+1)+" von "+prs.length+") …"; ztMsgPaint();
    return ztSyncPr(prs[i]).then(function(r){ if(r.up) up++ },function(e){ fail++; msg=prs[i]+": "+e.message }).then(function(){ i++; return next() });
  })();
}
function ztRcHtml(){
  var h="";
  if(zt.rc){ h+='<div class="rmc" id="ztRc" style="border:2px solid #c33"><b>Dein Wiederherstellungscode</b><div style="font:700 22px ui-monospace,Menlo,monospace;letter-spacing:1px;margin:8px 0;user-select:all">'+esc(zt.rc)+'</div><div class="help" style="margin:0 0 8px">Wird nur jetzt angezeigt. Ohne diesen Code ist ein vergessenes Kennwort nicht zu retten. Lege ihn getrennt ab (Mail an dich, Passwortmanager oder Ausdruck). Wer Code UND die Teams-Datei hat, kann deine Zeiten lesen: Bewahre ihn deshalb nicht im Teams-Kanal auf.</div><div class="row" style="gap:8px;flex-wrap:wrap"><a class="btn" style="min-height:44px;display:inline-flex;align-items:center;padding:0 14px" href="mailto:'+esc(bfProf().mail||ZT_MAIL)+'?subject='+encodeURIComponent("BauLog Wiederherstellungscode Zeiterfassung")+'&body='+encodeURIComponent("Wiederherstellungscode für die BauLog-Zeiterfassung:\n\n"+zt.rc+"\n\nNur für den Fall, dass das Kennwort vergessen wird.")+'">Per E-Mail an mich</a><button type="button" data-zt="rccopy">Kopieren</button><button type="button" class="primary" data-zt="rcok">Ich habe ihn gesichert</button></div></div>' }
  h+='<details class="rmc"><summary><b>Kennwort vergessen?</b></summary><div class="help" style="margin:8px 0">Gib den Wiederherstellungscode und ein neues Kennwort ein. Die Zeiten in Teams bleiben erhalten. Der Code gilt für Zeitdateien, die mit Version 2.8 oder neuer geschrieben wurden.</div><div class="row" style="gap:8px;flex-wrap:wrap"><input id="ztRcIn" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX" autocomplete="off" autocapitalize="characters" style="flex:1;min-width:200px"><input type="password" id="ztNewPw" placeholder="Neues Kennwort" autocomplete="off" style="flex:1;min-width:150px"><button type="button" class="primary" data-zt="recover">Zurücksetzen</button></div><div class="help" style="margin:10px 0 4px"><b>Kein Code mehr?</b> Dann sind die Teams-Zeiten nicht lesbar. Du kannst neu anfangen: neues Kennwort setzen, der Stand dieses Geräts ersetzt beim nächsten Abgleich die Zeiten in Teams (alte Dateien bleiben unlesbar liegen).</div><button type="button" class="small danger" data-zt="fresh">Neu anfangen mit Kennwort im Feld oben</button></details>';
  h+='<div class="row" style="margin-top:6px"><button type="button" class="small" data-zt="newcode">Neuen Wiederherstellungscode erzeugen</button></div>';
  return h;
}
function ztMsgPaint(){ var e=$("ztMsg"); if(e) e.textContent=zt.msg }
function ztRecover(code,npw){
  if(ztCodeNorm(code).length!==20){ zt.msg="Der Code hat 20 Zeichen (XXXX-XXXX-XXXX-XXXX-XXXX)."; ztMsgPaint(); return }
  if(npw.length<6){ zt.msg="Das neue Kennwort sollte mindestens 6 Zeichen haben."; ztMsgPaint(); return }
  if(!getCfg()||!getCfg().listUrl||!online()){ zt.msg="Dafür braucht die App Verbindung und den eingerichteten Flow."; ztMsgPaint(); return }
  zt.msg="Suche Zeitdatei …"; ztMsgPaint(); var i=0, wrong=false;
  (function next(){
    if(i>=S.plist.length){ zt.msg=wrong?"Wiederherstellungscode falsch.":"Keine wiederherstellbare Zeitdatei gefunden (nur Dateien mit Code ab Version 2.8)."; ztMsgPaint(); return }
    var pr=S.plist[i++];
    return remCall({action:"files",project:projForFlow(pr),location:"",area:TK_AREA}).then(function(j){ return (j&&j.files)||[] },function(){ return [] }).then(function(files){
      var best=0; files.forEach(function(f){ var m=/^Zeit_r(\d+)\.json$/i.exec(f.name||""); if(m&&+m[1]>best) best=+m[1] });
      if(!best) return next();
      return plGetJson(pr,"Zeit_r"+best+".json",TK_AREA).then(function(f){
        if(!f||!f.rp) return next();
        return ztUnwrap(code,f.rp).then(function(oldpw){ return ztDecr1(oldpw,f).then(function(){
          store.set("bf_ztold",oldpw); store.set("bf_ztpw",npw);
          return ztNewCode(npw).then(function(c){ zt.rc=c; return ztSyncAll() }).then(function(){ if(!zt.fail) store.del("bf_ztold"); zt.msg=zt.fail?"Teilweise zurückgesetzt: "+zt.msg:"Kennwort zurückgesetzt. Neuen Code sichern."; ovRender() });
        }) },function(e){ wrong=true; return next() });
      },function(){ return next() });
    });
  })();
}
document.addEventListener("visibilitychange",function(){ if(document.visibilityState==="hidden"&&S.project&&store.get("bf_ztsync|dirty|"+S.project,0)) ztSyncAuto(S.project) });
setTimeout(function(){ if(S.project) ztSyncAuto(S.project).then(function(){ if(!$("overview").hidden&&ov.tab==="zeit") ovRender() }) },4000);

/* ---------- Auswertung ---------- */
function ztMonth(){ if(!zt.mon){ var d=new Date(); zt.mon=d.getFullYear()+"-"+pad(d.getMonth()+1) } return zt.mon }
function ztMonShift(n){ var p=ztMonth().split("-"), d=new Date(+p[0],+p[1]-1+n,1); zt.mon=d.getFullYear()+"-"+pad(d.getMonth()+1) }
function ztMonName(m){ var p=m.split("-"); return ["Januar","Februar","März","April","Mai","Juni","Juli","August","September","Oktober","November","Dezember"][+p[1]-1]+" "+p[0] }
function ztMonList(){ var m=ztMonth(); return ztLive(zt.pr==="all"?"":zt.pr).filter(function(x){return ztDay(x.s).indexOf(m)===0}).sort(function(a,b){return a.s-b.s}) }
function ztSumBy(l,f){ var o={}; l.forEach(function(x){ var k=f(x); o[k]=(o[k]||0)+ztDur(x) }); return o }
function ztRows(l){ return l.map(function(x){ return [ztDe(ztDay(x.s)),x.pr,x.act,ztTime(x.s),ztTime(x.e),ztDec(ztDur(x)),x.tt||"",x.nt||""] }) }
function ztCsv(){
  var l=ztMonList(), rows=[["Datum","Projekt","Tätigkeit","Von","Bis","Stunden","Aufgabe/Termin","Notiz"]].concat(ztRows(l)), tot=l.reduce(function(a,x){return a+ztDur(x)},0);
  rows.push(["","","","","Summe",ztDec(tot),"",""]); return csvBlob(rows);
}
function ztPdf(){
  var l=ztMonList(), tot=l.reduce(function(a,x){return a+ztDur(x)},0), L=[{t:"Arbeitszeit · "+ztMonName(ztMonth())+(zt.pr!=="all"?" · "+zt.pr:""),s:15,b:1,g:2},{t:"Persönlicher Nachweis, erstellt am "+new Date().toLocaleDateString("de-DE"),s:9,g:2}];
  var last="";
  l.forEach(function(x){ var d=ztDe(ztDay(x.s)); L.push({t:d+"  "+ztTime(x.s)+"–"+ztTime(x.e)+"  "+ztHm(ztDur(x))+" h  ·  "+x.pr+"  ·  "+x.act+(x.tt?"  ·  "+x.tt:"")+(x.nt?"  ·  "+x.nt:""),g:d===last?0:5}); last=d });
  if(!l.length) L.push({t:"Keine Einträge in diesem Monat."});
  L.push({t:"Summe: "+ztHm(tot)+" h ("+ztDec(tot)+" Dezimalstunden)",b:1,g:10});
  var bp=ztSumBy(l,function(x){return x.pr}); L.push({t:"Je Projekt",b:1,g:8}); Object.keys(bp).sort().forEach(function(k){ L.push({t:"  "+k+": "+ztHm(bp[k])+" h"}) });
  var ba=ztSumBy(l,function(x){return x.act}); L.push({t:"Je Tätigkeit",b:1,g:8}); Object.keys(ba).sort().forEach(function(k){ L.push({t:"  "+k+": "+ztHm(ba[k])+" h"}) });
  return rmTextPdf(rmPaginate([L]));
}

/* ---------- Oberfläche (Übersicht, Reiter Zeit) ---------- */
OV_TABS.push(["zeit","Zeit"]);
function ztOptsPr(cur){ return ztProjects().map(function(p){return '<option'+(p===cur?' selected':'')+'>'+esc(p)+'</option>'}).join("") }
function ztOptsLink(pr){
  var o='<option value="">Keine Zuordnung</option>', t=[]; try{ t=tkOpenList(pr) }catch(e){}
  t.slice(0,60).forEach(function(x){ o+='<option value="t:'+esc(x.id)+'">Aufgabe: '+esc(x.was.slice(0,60))+'</option>' });
  var s=[]; try{ s=schLive(schGet(pr)) }catch(e){} s.slice(0,60).forEach(function(x){ if(x.n) o+='<option value="s:'+esc(x.id)+'">Termin: '+esc(String(x.n).slice(0,60))+'</option>' });
  return o;
}
function ztLinkText(pr,v){ if(!v) return ""; var id=v.slice(2), l=""; try{ if(v[0]==="t"){ var t=tkList(pr).filter(function(x){return x.id===id})[0]; l=t?"Aufgabe: "+t.was.slice(0,100):"" } else { var s=schLive(schGet(pr)).filter(function(x){return x.id===id})[0]; l=s?"Termin: "+String(s.n).slice(0,100):"" } }catch(e){} return l }
function ztTab(){
  var r=ztRun(), pr=zt.ed?zt.ed.pr:(r?r.pr:S.project)||ztProjects()[0]||"", mon=ztMonth(), list=ztMonList(), tot=list.reduce(function(a,x){return a+ztDur(x)},0);
  var h='<div class="help" style="margin:0 0 10px">Deine eigene Arbeitszeit am Projekt. <b>Nur du siehst sie.</b> Zwischen deinen Geräten wird sie nur verschlüsselt abgeglichen (siehe unten). Die Uhr läuft nur, solange du sie startest. Nach 60 Minuten meldet sich die App, sobald sie geöffnet ist.</div>';
  if(r){
    h+='<div class="rmc" style="border-left:6px solid #1E7A3C"><div style="font:700 28px system-ui" id="ztBig">'+ztHm(Date.now()-r.s)+' h</div><div>'+esc(r.pr)+' · '+esc(r.act)+(r.tt?' · '+esc(r.tt):'')+'</div><div class="help" style="margin:2px 0 8px">Gestartet um '+ztTime(r.s)+' Uhr</div><div class="row" style="gap:8px"><input type="text" id="ztRunNt" value="'+esc(r.nt||"")+'" placeholder="Notiz (optional)" maxlength="200" style="flex:1"><button type="button" class="primary" data-zt="stop" style="min-height:48px;min-width:120px">Stoppen</button><button type="button" data-zt="discard">Verwerfen</button></div></div>';
  } else {
    h+='<div class="rmc"><b>Zeit starten</b><div class="row" style="gap:8px;margin:6px 0;flex-wrap:wrap"><select id="ztPr" aria-label="Projekt" style="flex:2;min-width:160px">'+ztOptsPr(pr)+'</select><select id="ztAct" aria-label="Tätigkeit" style="flex:1;min-width:120px">'+ztActs().map(function(a){return '<option>'+esc(a)+'</option>'}).join("")+'</select></div><div class="row" style="gap:8px;margin:6px 0;flex-wrap:wrap"><select id="ztLink" aria-label="Aufgabe oder Termin" style="flex:2;min-width:160px">'+ztOptsLink(pr)+'</select><input type="text" id="ztNt" placeholder="Notiz (optional)" maxlength="200" style="flex:2;min-width:140px"></div><button type="button" class="primary" data-zt="start" style="width:100%;min-height:48px">Zeit starten</button></div>';
  }
  var e=zt.ed||{}, d0=e.s?ztDay(e.s):ztDay(Date.now());
  h+='<details class="rmc" style="margin-top:10px"'+(zt.ed?' open':'')+'><summary><b>'+(zt.ed?'Eintrag ändern':'Zeit nachträglich eintragen')+'</b></summary><div class="row" style="gap:8px;margin:8px 0;flex-wrap:wrap"><input type="date" id="ztD" value="'+d0+'" aria-label="Datum" style="min-height:44px"><input type="time" id="ztV" value="'+(e.s?ztTime(e.s):'08:00')+'" aria-label="von" style="min-height:44px"><input type="time" id="ztB" value="'+(e.e?ztTime(e.e):'09:00')+'" aria-label="bis" style="min-height:44px"></div><div class="row" style="gap:8px;margin:6px 0;flex-wrap:wrap"><select id="ztMPr" aria-label="Projekt" style="flex:2;min-width:160px">'+ztOptsPr(e.pr||S.project)+'</select><select id="ztMAct" aria-label="Tätigkeit" style="flex:1;min-width:120px">'+ztActs().map(function(a){return '<option'+(a===e.act?' selected':'')+'>'+esc(a)+'</option>'}).join("")+'</select></div><input type="text" id="ztMNt" placeholder="Notiz (optional)" maxlength="200" value="'+esc(e.nt||"")+'" style="width:100%;margin-bottom:8px"><div class="row" style="gap:8px"><button type="button" class="primary" data-zt="save">'+(zt.ed?'Änderung speichern':'Eintrag speichern')+'</button>'+(zt.ed?'<button type="button" data-zt="cancel">Abbrechen</button>':'')+'</div><div class="help" id="ztFmsg" style="min-height:18px"></div></details>';
  h+='<h3 style="margin:16px 0 6px">Auswertung</h3><div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><button type="button" class="small" data-zt="prev" aria-label="Vormonat">‹</button><b>'+esc(ztMonName(mon))+'</b><button type="button" class="small" data-zt="next" aria-label="Folgemonat">›</button><select id="ztFilter" aria-label="Projektfilter" style="min-width:150px"><option value="all">Alle Projekte</option>'+ztProjects().map(function(p){return '<option'+(p===zt.pr?' selected':'')+'>'+esc(p)+'</option>'}).join("")+'</select><button type="button" data-zt="csv">CSV</button><button type="button" data-zt="pdf">PDF</button></div>';
  h+='<div style="margin:8px 0"><b>Summe im Monat: '+ztHm(tot)+' h</b> ('+ztDec(tot)+' Dezimalstunden)</div>';
  var days={}; list.forEach(function(x){ var k=ztDay(x.s); (days[k]=days[k]||[]).push(x) });
  h+=Object.keys(days).sort().map(function(k){ var sum=days[k].reduce(function(a,x){return a+ztDur(x)},0); return '<div class="rmc"><b>'+ztDe(k)+' · '+ztHm(sum)+' h</b>'+days[k].map(function(x){ return '<div class="row" style="gap:6px;align-items:center;margin:4px 0" data-zid="'+esc(x.id)+'"><span style="flex:1;min-width:150px">'+ztTime(x.s)+'–'+ztTime(x.e)+' · '+ztHm(ztDur(x))+' h · '+esc(x.pr)+' · '+esc(x.act)+(x.tt?' · '+esc(x.tt):'')+(x.nt?'<span class="help" style="display:block;margin:0">'+esc(x.nt)+'</span>':'')+'</span><button type="button" class="small" data-zt="edit">Ändern</button><button type="button" class="small danger" data-zt="del">✕</button></div>' }).join("")+'</div>' }).join("")||'<div class="help">Keine Einträge in diesem Monat.</div>';
  var all=ztSumBy(ztLive(""),function(x){return x.pr}), keys=Object.keys(all).sort(function(a,b){return all[b]-all[a]});
  h+='<h3 style="margin:16px 0 6px">Gesamte Arbeitszeit je Projekt</h3>'+(keys.length?keys.map(function(k){ var act=ztSumBy(ztLive(k),function(x){return x.act}); return '<div class="rmc"><div class="row" style="justify-content:space-between"><b>'+esc(k)+'</b><b>'+ztHm(all[k])+' h</b></div><div class="help" style="margin:2px 0 0">'+Object.keys(act).sort().map(function(a){return esc(a)+' '+ztHm(act[a])}).join(' · ')+'</div></div>' }).join(""):'<div class="help">Noch keine Zeiten erfasst.</div>');
  h+='<h3 style="margin:16px 0 6px">Abgleich zwischen deinen Geräten</h3><div class="help" style="margin:0 0 8px">Die Zeiten werden mit deinem Kennwort verschlüsselt und als Datei „Zeit_r…json“ im Projektordner „'+esc(TK_AREA)+'“ abgelegt. Andere im Kanal sehen nur Zeichensalat, und ohne dein Kennwort kann sie niemand lesen. <b>Das Kennwort steht nirgends sonst</b>: Vergisst du es, sind die abgelegten Zeiten nicht mehr zu öffnen (auf dem Gerät bleiben sie). Auf jedem Gerät dasselbe Kennwort eingeben. Eine laufende Uhr wird nicht abgeglichen, nur gespeicherte Einträge.</div>'+
    '<div class="row" style="gap:8px;margin-bottom:6px"><input type="password" id="ztPw" placeholder="Kennwort für die Zeiten" autocomplete="off" value="'+esc(store.get("bf_ztpw",""))+'" style="flex:1"><button type="button" data-zt="pw">Speichern</button><button type="button" class="primary" data-zt="sync"'+(zt.sync?' disabled':'')+'>Jetzt abgleichen</button></div><div id="ztMsg" class="help" role="status" style="min-height:20px">'+esc(zt.msg)+'</div>'+ztRcHtml();
  return h;
}
OV_EXT.zeit=ztTab;
function ztFmsg(t){ var e=$("ztFmsg"); if(e) e.textContent=t }
document.addEventListener("click",function(e){
  var b=e.target.closest&&e.target.closest("[data-zt]"); if(!b) return; var a=b.getAttribute("data-zt"), row=b.closest("[data-zid]"), id=row?row.getAttribute("data-zid"):"";
  if(a==="start"){ var pr=$("ztPr").value; if(!pr){ toast("Bitte ein Projekt wählen."); return } var lk=$("ztLink").value; ztStart(pr,$("ztAct").value,$("ztNt").value.trim(),lk,ztLinkText(pr,lk)); ovRender(); return }
  if(a==="stop"){ var r=ztRun(); if(r&&$("ztRunNt")){ r.nt=$("ztRunNt").value.trim(); store.set("bf_ztrun",r) } ztStop(); return }
  if(a==="discard"){ if(b.getAttribute("data-sure")!=="1"){ b.setAttribute("data-sure","1"); b.textContent="Wirklich? Nochmal tippen"; setTimeout(function(){ b.removeAttribute("data-sure"); b.textContent="Verwerfen" },4000); return } ztStop(false); ovRender(); return }
  if(a==="prev"||a==="next"){ ztMonShift(a==="next"?1:-1); ovRender(); return }
  if(a==="csv"){ deliver(ztCsv(),"Arbeitszeit_"+ztMonth()+".csv","text/csv"); return }
  if(a==="pdf"){ deliver(ztPdf(),"Arbeitszeit_"+ztMonth()+".pdf","application/pdf"); return }
  if(a==="edit"){ zt.ed=ztAll().filter(function(x){return x.id===id})[0]||null; ovRender(); return }
  if(a==="cancel"){ zt.ed=null; ovRender(); return }
  if(a==="del"){ if(b.getAttribute("data-sure")!=="1"){ b.setAttribute("data-sure","1"); b.textContent="Wirklich?"; setTimeout(function(){ b.removeAttribute("data-sure"); b.textContent="✕" },3500); return } ztDel(id); ovRender(); return }
  if(a==="save"){
    var d=$("ztD").value, v=$("ztV").value, bs=$("ztB").value; if(!d||!v||!bs){ ztFmsg("Bitte Datum, von und bis ausfüllen."); return }
    var s=new Date(d+"T"+v).getTime(), en=new Date(d+"T"+bs).getTime(); if(en<=s) en+=864e5; if(en-s>16*36e5){ ztFmsg("Mehr als 16 Stunden an einem Tag? Bitte prüfen."); return }
    var x=zt.ed||{id:ztId()}; x.pr=$("ztMPr").value; if(!x.pr){ ztFmsg("Bitte ein Projekt wählen."); return } x.act=$("ztMAct").value; x.s=s; x.e=en; x.nt=$("ztMNt").value.trim(); x.tk=x.tk||""; x.tt=x.tt||"";
    ztSave(x); zt.ed=null; toast("Eintrag gespeichert."); ztSyncAuto(x.pr); ovRender(); return;
  }
  if(a==="rccopy"){ rmCopy(zt.rc||""); toast("Code kopiert."); return }
  if(a==="rcok"){ zt.rc=""; ovRender(); return }
  if(a==="newcode"){ var pwn=store.get("bf_ztpw",""); if(!pwn){ zt.msg="Bitte erst ein Kennwort speichern."; ztMsgPaint(); return } ztNewCode(pwn).then(function(c){ zt.rc=c; zt.msg="Neuer Code erzeugt. Er wird beim nächsten Abgleich in die Zeitdateien übernommen; der alte Code ist dann ungültig."; ovRender() }); return }
  if(a==="recover"){ ztRecover($("ztRcIn").value,$("ztNewPw").value); return }
  if(a==="fresh"){ var pwf=$("ztPw").value; if(pwf.length<6){ zt.msg="Bitte oben ein neues Kennwort (mindestens 6 Zeichen) eingeben."; ztMsgPaint(); return } if(!confirm("Die bisherigen Zeiten in Teams werden nicht mehr verwendet. Fortfahren?")) return; store.set("bf_ztpw",pwf); store.set("bf_ztreset",true); ztNewCode(pwf).then(function(c){ zt.rc=c; return ztSyncAll() }).then(function(){ if(!zt.fail) store.del("bf_ztreset"); ovRender() }); return }
  if(a==="pw"){ var pw=$("ztPw").value; if(pw.length<6){ zt.msg="Das Kennwort sollte mindestens 6 Zeichen haben."; ztMsgPaint(); return } var chg=pw!==store.get("bf_ztpw",""); store.set("bf_ztpw",pw); if(chg||!store.get("bf_ztrw",null)){ ztNewCode(pw).then(function(c){ zt.rc=c; zt.msg="Kennwort gespeichert. Bitte den Wiederherstellungscode sichern."; ovRender() }) } else { zt.msg="Kennwort auf diesem Gerät gespeichert."; ztMsgPaint() } return }
  if(a==="sync"){ var pw2=$("ztPw").value; if(pw2&&pw2!==store.get("bf_ztpw","")){ if(pw2.length<6){ zt.msg="Das Kennwort sollte mindestens 6 Zeichen haben."; ztMsgPaint(); return } store.set("bf_ztpw",pw2) } if(!store.get("bf_ztpw","")){ zt.msg="Bitte erst ein Kennwort eingeben."; ztMsgPaint(); return } ztSyncAll(); return }
});
document.addEventListener("change",function(e){
  var el=e.target; if(!el||!el.id) return;
  if(el.id==="ztPr"){ $("ztLink").innerHTML=ztOptsLink(el.value); return }
  if(el.id==="ztFilter"){ zt.pr=el.value; ovRender(); return }
});
setInterval(function(){ var big=$("ztBig"), r=ztRun(); if(big&&r) big.textContent=ztHm(Date.now()-r.s)+" h" },20000);
