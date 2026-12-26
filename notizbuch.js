"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Notizbuch für schnelle Notizen ohne Projekt (Telefonat, Gespräch, Einfall).
   Ein Tipp auf den runden Knopf unten rechts öffnet es von jeder Ansicht aus. Du schreibst, ohne ein Projekt zu wählen, und ordnest die Notiz
   später zu: als Projektnotiz und/oder als Aufgabe. Die Einträge liegen auf dem Gerät (Schlüssel bf_nbook, vom allgemeinen Geräteabgleich ausgenommen) und werden auf Wunsch verschlüsselt zwischen deinen Geräten abgeglichen. */
(function(){
  var KEY="bf_nbook", TY=[["telefonat","Telefonat"],["gespraech","Gespräch"],["notiz","Notiz"]], nb={f:"open",fk:"",fp:"",pr:null,k:"notiz",edit:null,sure:null,focus:"",syncMsg:"",busy:false,t:null};
  var AREA="Aufgaben", RE=/^Notizbuch_r(\d+)\.json$/i;
  function tyName(k){ for(var i=0;i<TY.length;i++) if(TY[i][0]===k) return TY[i][1]; return "Notiz" }
  function iso(t){ return new Date(t||Date.now()).toISOString() }
  function ms(s){ var n=Date.parse(s); return isNaN(n)?0:n }
  /* Eintrag: id, type, title, text, contact, callback, callbackDone, createdAt, updatedAt, projectId (+ transfer, del) */
  function norm(x){
    if(!x||typeof x.id!=="string") return null;
    if(x.t!=null&&x.text==null){   /* alte Form (6.9e) */
      var kk=x.k==="Telefonat"?"telefonat":x.k==="Gespräch"?"gespraech":"notiz";
      x={id:x.id,type:kk,title:"",text:x.t,contact:x.w||"",callback:!!x.rc,callbackDone:!!x.rcd,createdAt:iso(x.time),updatedAt:iso(x.m||x.time),projectId:x.pr||"",transfer:x.tr||"",del:!!x.del};
    }
    var text=String(x.text||"").slice(0,4000);
    return {id:x.id.slice(0,40),type:/^(telefonat|gespraech|notiz)$/.test(x.type)?x.type:"notiz",title:String(x.title||"").slice(0,100)||titleOf(text),text:text,contact:String(x.contact||"").slice(0,80),callback:!!x.callback,callbackDone:!!x.callbackDone,
      createdAt:x.createdAt||iso(),updatedAt:x.updatedAt||x.createdAt||iso(),projectId:String(x.projectId||"").slice(0,120),transfer:/^(note|task|both)$/.test(x.transfer)?x.transfer:"",del:!!x.del};
  }
  function titleOf(t){ var f=String(t||"").split(/\n/)[0].trim(); return f.length>60?f.slice(0,58)+"…":f }
  function all(){ var a=store.get(KEY,[]); if(!Array.isArray(a)) return []; var out=[], mig=false; a.forEach(function(x){ var n=norm(x); if(n){ out.push(n); if(x.t!=null&&x.text==null) mig=true } }); if(mig) store.set(KEY,out); return out }
  function put(a){ store.set(KEY,a) }
  function id(){ return "q"+Date.now().toString(36)+Math.random().toString(36).slice(2,6) }
  function live(){ return all().filter(function(x){ return !x.del }) }
  function open(){ return live().filter(function(x){ return !x.projectId }) }
  function rc(){ return live().filter(function(x){ return x.callback&&!x.callbackDone }) }
  function when(t){ var d=new Date(t); return pad(d.getDate())+"."+pad(d.getMonth()+1)+". "+pad(d.getHours())+":"+pad(d.getMinutes()) }
  function projects(){ var l=[]; (S.projects||[]).concat(S.plist||[]).forEach(function(p){ if(p&&l.indexOf(p)<0) l.push(p) }); return l.sort(function(a,b){ return a.localeCompare(b,"de") }) }
  function upd(i,f){ var a=all(); a.forEach(function(x){ if(x.id===i){ Object.keys(f).forEach(function(k){ x[k]=f[k] }); x.updatedAt=iso() } }); put(a); badge(); dirty() }

  window.nbCount=function(){ return open().length };
  window.nbRueckrufe=function(){ return rc() };
  window.nbAll=function(){ return live() };
  window.nbRcDone=function(i){ upd(i,{callbackDone:true}); try{ if(!document.getElementById("nbModal").hidden) render() }catch(e){} };

  /* ---- Geräteabgleich: verschlüsselte Datei Notizbuch_rN.json im Ordner „Aufgaben“ eines Projekts (wie bei der Arbeitszeit) ---- */
  function pw(){ return store.get("bf_nbookpw","")||store.get("bf_ztpw","")||"" }
  function dirtyF(){ return !!store.get("bf_nbooksync|dirty",0) }
  function dirty(){ store.set("bf_nbooksync|dirty",1); clearTimeout(nb.t); nb.t=setTimeout(function(){ sync() },2500) }
  function mergeL(a,b){ var m={}; a.concat(b).forEach(function(x){ var n=norm(x); if(!n) return; var c=m[n.id]; if(!c||ms(n.updatedAt)>ms(c.updatedAt)) m[n.id]=n }); return Object.keys(m).map(function(k){ return m[k] }).sort(function(p,q){ return ms(q.createdAt)-ms(p.createdAt) }) }
  function sig(l){ return JSON.stringify(l.slice().sort(function(p,q){ return p.id<q.id?-1:1 })) }
  function enc(p,obj){
    var salt=crypto.getRandomValues(new Uint8Array(16)), iv=crypto.getRandomValues(new Uint8Array(12));
    return ztKey(p,salt).then(function(k){ return crypto.subtle.encrypt({name:"AES-GCM",iv:iv},k,new TextEncoder().encode(JSON.stringify(obj))) }).then(function(c){ return {app:"BauLog",kind:"notizen",v:1,s:ztB64(salt),i:ztB64(iv),c:ztB64(new Uint8Array(c))} });
  }
  function findPr(){
    var pr=store.get("bf_nbooksync|pr","");
    if(pr&&S.plist.indexOf(pr)>=0) return Promise.resolve(pr);
    var cand=S.plist.slice(0,12), i=0;
    return (function next(){
      if(i>=cand.length) return Promise.resolve("");
      var p=cand[i++];
      return remCall({action:"files",project:projForFlow(p),location:"",area:AREA}).then(function(j){ return ((j&&j.files)||[]).some(function(f){ return RE.test(f.name||"") })?p:"" },function(){ return "" }).then(function(f){ if(f){ store.set("bf_nbooksync|pr",f); return f } return next() });
    })();
  }
  function setMsg(t,bad){ nb.syncMsg=t; var e=document.getElementById("nbSyncMsg"); if(e){ e.textContent=t; e.style.color=bad?"#B3261E":"" } }
  function sync(manual){
    if(nb.busy) return Promise.resolve(); var p=pw();
    if(!p){ if(manual) setMsg("Bitte ein Kennwort für den Abgleich eingeben.",true); return Promise.resolve() }
    var cfg=null; try{ cfg=getCfg() }catch(e){}
    if(!cfg||!cfg.listUrl){ if(manual) setMsg("Der Abfrage-Flow ist nicht eingerichtet (Einstellungen).",true); return Promise.resolve() }
    if(!online()){ if(manual) setMsg("Offline. Es wird abgeglichen, sobald wieder Internet da ist."); return Promise.resolve() }
    nb.busy=true; if(manual) setMsg("Gleiche ab …");
    return findPr().then(function(pr){
      if(!pr){
        var chosen=store.get("bf_nbooksync|want","")||(S.project&&S.plist.indexOf(S.project)>=0?S.project:"")||(S.plist[0]||"");
        if(!chosen) throw new Error("Kein Teams-Projekt vorhanden, in dem der Abgleich liegen kann.");
        store.set("bf_nbooksync|pr",chosen); pr=chosen;
      }
      var P=projForFlow(pr);
      return remCall({action:"files",project:P,location:"",area:AREA}).then(function(j){ return (j&&j.files)||[] },function(e){ if(e&&e.code===404) return []; throw e }).then(function(files){
        var best=0; files.forEach(function(f){ var m=RE.exec(f.name||""); if(m&&+m[1]>best) best=+m[1] });
        var st=store.get("bf_nbooksync",{}), skip=best&&st.rev===best&&!dirtyF()&&!manual;
        if(skip) return {up:false,rev:best};
        var rem=best?plGetJson(pr,"Notizbuch_r"+best+".json",AREA).then(function(f){ return ztDecr1(p,f) }).then(function(o){ return (o&&Array.isArray(o.l)?o.l:[]).map(norm).filter(Boolean) }):Promise.resolve([]);
        return rem.then(function(remote){
          var local=all(), merged=mergeL(local,remote);
          if(sig(merged)!==sig(local)){ put(merged); badge(); try{ if(!document.getElementById("nbModal").hidden) render() }catch(e){} }
          var need=!best||sig(merged)!==sig(mergeL(remote,[]));
          if(!need){ store.set("bf_nbooksync",{rev:best,t:Date.now()}); store.del("bf_nbooksync|dirty"); return {up:false,rev:best} }
          return enc(p,{l:merged,t:Date.now()}).then(function(e){ return toB64(new Blob([JSON.stringify(e)],{type:"application/json"})) }).then(function(b64){
            function up(n,tries){ return sendFile(cfg,{project:P,location:"",filename:"Notizbuch_r"+n+".json",data:b64,area:AREA}).then(function(r){
              if(r==="dup"&&tries<3) return up(n+1,tries+1);
              if(r!=="ok") throw new Error(r==="auth"?"Schlüssel abgelehnt.":r==="bad"?"Der Flow hat die Datei abgelehnt.":r==="nofolder"?"Projektordner nicht gefunden.":"Keine Verbindung.");
              return n });
            }
            return up(best+1,0).then(function(n){ store.set("bf_nbooksync",{rev:n,t:Date.now()}); store.del("bf_nbooksync|dirty"); return {up:true,rev:n} });
          });
        });
      });
    }).then(function(r){ nb.busy=false; setMsg("Abgeglichen um "+when(Date.now()).slice(-5)+(r.up?" (hochgeladen)":"")); renderSync() },function(e){ nb.busy=false; setMsg("Abgleich nicht möglich: "+(e&&e.message||e),true) });
  }
  window.nbSync=sync;
  setInterval(function(){ if(document.visibilityState==="visible"&&pw()) sync() },30000);
  document.addEventListener("visibilitychange",function(){ if(document.visibilityState==="visible"&&pw()) sync() });
  window.addEventListener("online",function(){ setTimeout(function(){ if(pw()) sync() },1500) });
  setTimeout(function(){ if(pw()) sync() },6000);

  /* ---- Oberfläche ---- */
  function fab(){
    var b=document.getElementById("nbFab"); if(b) return b;
    b=document.createElement("button"); b.type="button"; b.id="nbFab"; b.setAttribute("aria-label","Schnellnotiz: Notizbuch öffnen"); b.innerHTML='<span aria-hidden="true">✎</span><i id="nbBadge" hidden></i>';
    b.addEventListener("click",show); document.body.appendChild(b); return b;
  }
  function badge(){ var e=document.getElementById("nbBadge"); if(e){ var n=open().length; e.hidden=!n; e.textContent=n>99?"99+":String(n) } try{ document.dispatchEvent(new Event("nbchange")) }catch(x){} }
  function panel(){
    var m=document.getElementById("nbModal"); if(m) return m;
    m=document.createElement("div"); m.id="nbModal"; m.className="modal"; m.hidden=true; m.style.zIndex="92";
    m.innerHTML='<div class="sheet" role="dialog" aria-modal="true" aria-label="Notizbuch" style="max-height:92vh;overflow:auto"><div class="row" style="align-items:center"><h2 style="margin:0;flex:1">Notizbuch</h2><button type="button" class="primary small" id="nbClose">Schließen</button></div><div class="help" style="margin:4px 0 8px">Schnell notieren, ohne ein Projekt zu wählen. Später ordnest du die Notiz einem Projekt zu. Die Einträge liegen auf diesem Gerät; mit Kennwort werden sie verschlüsselt auf deine anderen Geräte abgeglichen.</div><div id="nbBody"></div></div>';
    document.body.appendChild(m);
    m.addEventListener("click",function(e){ if(e.target===m) hide() });
    m.addEventListener("click",click); return m;
  }
  function hide(){ var m=document.getElementById("nbModal"); if(m) m.hidden=true; nb.sure=null; badge() }
  function show(){ panel().hidden=false; render(); setTimeout(function(){ var t=document.getElementById("nbTxt"); if(t) t.focus() },60) }
  /* Direkt von „Heute“: Art und Projekt vorbelegt, Schreibfeld im selben Tipp aktiv (sonst öffnet das iPhone keine Tastatur) */
  window.nbNew=function(k,pr){ nb.k=k; nb.pr=pr||""; var s=document.getElementById("nbPr"); if(s) s.value=nb.pr; show(); var t=document.getElementById("nbTxt"); if(t) t.focus() };
  window.nbOpen=function(i){ if(i){ var x=all().filter(function(q){return q.id===i})[0]; if(x) nb.f=x.projectId?"done":"open"; nb.focus=i||"" } show(); if(i) setTimeout(function(){ var e=document.querySelector('#nbBody [data-id="'+i+'"]'); if(e&&e.scrollIntoView){ e.scrollIntoView({block:"center"}); e.style.outline="2px solid #2563EB" } },120) };

  function card(x){
    var opts=projects().map(function(p){ return '<option value="'+esc(p)+'"'+(p===S.project?" selected":"")+'>'+esc(p)+'</option>' }).join("");
    if(nb.edit===x.id) return '<div class="rmc" data-id="'+x.id+'"><textarea rows="4" maxlength="4000" class="nbet" style="width:100%">'+esc(x.text)+'</textarea><div class="row"><input type="text" class="nbew" maxlength="80" value="'+esc(x.contact)+'" placeholder="Mit wem?" style="flex:1"><button type="button" class="small primary" data-nb="editok">Speichern</button><button type="button" class="small" data-nb="editno">Abbrechen</button></div></div>';
    var done=x.projectId?'<div class="help" style="margin:4px 0"><b style="color:#1E7A3C">✓ '+esc(x.projectId)+'</b> · '+(x.transfer==="both"?"als Notiz und Aufgabe":x.transfer==="task"?"als Aufgabe":"als Projektnotiz")+'</div>':"";
    var act=x.projectId?"":'<div class="row" style="align-items:center;flex-wrap:wrap;margin-top:6px"><select class="nbpr" aria-label="Projekt" style="flex:1;min-width:140px"><option value="">Projekt wählen …</option>'+opts+'</select><button type="button" class="small" data-nb="tonote">Als Notiz</button><button type="button" class="small" data-nb="totask">Als Aufgabe</button><button type="button" class="small" data-nb="toboth">Beides</button></div>';
    return '<div class="rmc" data-id="'+x.id+'"><div class="row" style="align-items:center"><b>'+esc(tyName(x.type))+(x.contact?' · '+esc(x.contact):'')+'</b><span class="help" style="margin:0 0 0 auto">'+when(ms(x.createdAt))+'</span></div><div style="white-space:pre-wrap;overflow-wrap:anywhere;margin:4px 0">'+esc(x.text)+'</div>'
      +(x.callback?'<div class="help" style="margin:2px 0;color:'+(x.callbackDone?'#1E7A3C':'#B3261E')+'"><b>'+(x.callbackDone?'Rückruf erledigt':'Rückruf offen')+'</b> <button type="button" class="small" data-nb="rc">'+(x.callbackDone?'wieder offen':'erledigt')+'</button></div>':'')
      +done+act+(x.projectId&&x.transfer==="note"?'<div class="row" style="margin-top:6px"><button type="button" class="small" data-nb="mktask">Aufgabe daraus machen</button></div>':'')+'<div class="row" style="margin-top:6px"><button type="button" class="small" data-nb="edit">Bearbeiten</button><button type="button" class="small danger" data-nb="del">'+(nb.sure===x.id?'Wirklich löschen?':'Löschen')+'</button></div></div>';
  }
  function syncBox(){
    var p=pw(), pr=store.get("bf_nbooksync|pr",""), st=store.get("bf_nbooksync",{});
    var h='<details class="rmc" id="nbSyncBox"'+(p?'':' open')+'><summary style="cursor:pointer"><b>Geräteabgleich</b> · '+(p?'an':'aus')+'</summary><div class="help" style="margin:6px 0">Die Notizen werden verschlüsselt (Kennwort) als Datei „Notizbuch_rN.json“ im Ordner „Aufgaben“ eines Teams-Projekts abgelegt. Ohne dein Kennwort kann sie niemand lesen. Auf jedem Gerät dasselbe Kennwort eingeben. Projektnotizen und Aufgaben sind davon unabhängig und bleiben wie bisher im Team.</div>';
    if(!store.get("bf_nbookpw","")&&store.get("bf_ztpw","")) h+='<div class="help" style="margin:0 0 6px">Das Kennwort deiner Arbeitszeit wird mitverwendet. Du kannst hier ein eigenes setzen.</div>';
    h+='<div class="row" style="align-items:center;flex-wrap:wrap"><input type="password" id="nbPw" autocomplete="off" placeholder="'+(store.get("bf_nbookpw","")?"Kennwort gesetzt – neues eingeben zum Ändern":"Kennwort für den Abgleich")+'" style="flex:1;min-width:160px"><button type="button" class="small primary" data-nb="pw">'+(p?"Kennwort speichern":"Abgleich einschalten")+'</button><button type="button" class="small" data-nb="sync">Jetzt abgleichen</button></div>';
    if(!pr&&p){ var ps=(S.plist||[]).map(function(x){ return '<option>'+esc(x)+'</option>' }).join(""); h+='<div class="row" style="align-items:center;margin-top:6px"><label class="help" style="margin:0" for="nbWant">Ablageort (Projekt, nur beim ersten Mal):</label><select id="nbWant">'+ps+'</select></div>' }
    h+='<div class="help" id="nbSyncMsg" style="margin:6px 0 0">'+esc(nb.syncMsg||(pr&&p?'Ablage im Projekt „'+pr+'“'+(st.t?' · zuletzt '+when(st.t):''):''))+'</div></details>';
    return h;
  }
  function renderSync(){ var b=document.getElementById("nbSyncBox"); if(!b) return; var w=document.createElement("div"); w.innerHTML=syncBox(); var n=w.firstChild; n.open=b.open; b.replaceWith(n) }
  /* Gemeinsame Liste: Notizbuch-Einträge und Projektnotizen, mit Filtern nach Art und Projekt */
  function projNotes(l){
    var seen={}; l.forEach(function(x){ if(x.projectId&&x.transfer!=="task") seen[x.projectId+"|"+x.text]=1 });
    return (S.notes||[]).filter(function(n){ return n&&!n.deleted&&n.project&&!seen[n.project+"|"+(n.text||"")] });
  }
  function listView(l){
    var rows=[];
    l.forEach(function(x){ rows.push({t:ms(x.createdAt),k:x.type,pr:x.projectId,x:x}) });
    projNotes(l).forEach(function(n){ rows.push({t:n.time||0,k:"proj",pr:n.project,n:n}) });
    var prs=[]; rows.forEach(function(r){ if(r.pr&&prs.indexOf(r.pr)<0) prs.push(r.pr) }); prs.sort(function(a,b){ return a.localeCompare(b,"de") });
    var kinds=[["","Alle"],["telefonat","Telefonate"],["gespraech","Gespräche"],["notiz","Notizen"],["proj","Projektnotizen"]];
    var shown=rows.filter(function(r){ return (!nb.fk||r.k===nb.fk)&&(!nb.fp||r.pr===nb.fp) }).sort(function(a,b){ return b.t-a.t }).slice(0,200);
    var h='<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:6px">'+kinds.map(function(k){ return '<button type="button" class="small'+(nb.fk===k[0]?' primary':'')+'" data-nb="fk" data-k="'+k[0]+'" aria-pressed="'+(nb.fk===k[0])+'">'+k[1]+'</button>' }).join("")+'</div>'
      +'<select id="nbFp" aria-label="Projekt filtern" style="width:100%;margin-bottom:8px"><option value="">Alle Projekte</option>'+prs.map(function(p){ return '<option value="'+esc(p)+'"'+(p===nb.fp?" selected":"")+'>'+esc(p)+'</option>' }).join("")+'</select>';
    if(!shown.length) return h+'<div class="empty">Keine Einträge für diesen Filter.</div>';
    return h+shown.map(function(r){
      if(r.x) return card(r.x);
      var n=r.n, tx=String(n.text||"").trim();
      return '<div class="rmc" data-nid="'+esc(n.id)+'"><div class="row" style="align-items:center"><b>Projektnotiz · '+esc(n.project)+'</b><span class="help" style="margin:0 0 0 auto">'+when(n.time||0)+'</span></div><div style="margin:4px 0">'+esc(n.title||"Notiz")+'</div>'+(tx?'<div class="help" style="white-space:pre-wrap;overflow-wrap:anywhere">'+esc(tx.slice(0,240))+'</div>':'')+'<div class="row" style="margin-top:6px"><button type="button" class="small" data-nb="opennote">Öffnen</button></div></div>';
    }).join("");
  }
  function render(){
    var b=document.getElementById("nbBody"); if(!b) return;
    var prSel=document.getElementById("nbPr"); if(prSel) nb.pr=prSel.value; var keep=document.getElementById("nbTxt")?document.getElementById("nbTxt").value:"", kw=document.getElementById("nbWho")?document.getElementById("nbWho").value:"", krc=document.getElementById("nbRc")?document.getElementById("nbRc").checked:false;
    var l=live().sort(function(a,c){ return ms(c.createdAt)-ms(a.createdAt) }), f=nb.f, shown=l.filter(function(x){ return f==="list"?false:f==="all"||(f==="open"?!x.projectId:!!x.projectId) });
    var h='<div class="rmc"><div class="row" style="margin-bottom:6px">'+TY.map(function(k){ return '<button type="button" class="small'+(nb.k===k[0]?' primary':'')+'" data-nb="kind" data-k="'+k[0]+'" aria-pressed="'+(nb.k===k[0])+'">'+k[1]+'</button>' }).join("")+'</div>'
      +'<input type="text" id="nbWho" maxlength="80" placeholder="Mit wem? (Name, Firma – optional)" style="width:100%;margin-bottom:6px" value="'+esc(kw)+'">'
      +'<select id="nbPr" aria-label="Projekt" style="width:100%;margin-bottom:6px"><option value="">Projekt später zuordnen</option>'+projects().map(function(p){ var cur=nb.pr===null?S.project:nb.pr; return '<option value="'+esc(p)+'"'+(p===cur?" selected":"")+'>'+esc(p)+'</option>' }).join("")+'</select>'
      +'<textarea id="nbTxt" rows="5" maxlength="4000" placeholder="Was wurde besprochen oder vereinbart? Einfach losschreiben …" style="width:100%">'+esc(keep)+'</textarea>'
      +'<div class="row" style="align-items:center"><label class="chk" style="margin:0"><input type="checkbox" id="nbRc"'+(krc?' checked':'')+'> Rückruf nötig</label><button type="button" class="primary" id="nbSave" style="margin-left:auto">Notiz sichern</button></div><div class="help" id="nbMsg" style="margin:4px 0 0"></div></div>'
      +'<div class="row" style="margin:10px 0 6px">'+[["open","Noch zuzuordnen ("+open().length+")"],["done","Zugeordnet"],["list","Alle Notizen"]].map(function(a){ return '<button type="button" class="small'+(f===a[0]?' primary':'')+'" data-nb="flt" data-f="'+a[0]+'" aria-pressed="'+(f===a[0])+'">'+a[1]+'</button>' }).join("")+'</div>'
      +(f==="list"?listView(l):shown.length?shown.map(card).join(""):'<div class="empty">'+(f==="open"?"Nichts offen. Alle Notizen sind zugeordnet.":"Keine Einträge.")+'</div>')
      +syncBox();
    b.innerHTML=h; badge();
  }
  function msg(t){ var e=document.getElementById("nbMsg"); if(e) e.textContent=t||"" }
  function entry(c){ var a=all(); return a.filter(function(x){ return x.id===c.getAttribute("data-id") })[0] }

  /* ---- Übertragen ---- */
  function toNote(x,pr){
    var d=new Date(ms(x.createdAt)), title=(tyName(x.type))+(x.contact?" "+x.contact:"")+" "+pad(d.getDate())+"."+pad(d.getMonth()+1)+"."+d.getFullYear();
    var n={id:"n"+Date.now().toString(36)+Math.random().toString(36).slice(2,6),project:pr,time:Date.now(),title:title.slice(0,100),folder:"",pages:[noteBlank()],rev:1,ready:false,edited:true,up:{},fail:null,loc:"",photoId:"",photoName:"",text:x.text};
    S.notes.push(n); return saveNote(n);
  }
  function toTask(x,pr){
    var first=String(x.text).split(/\n/)[0].trim(), was=(first||x.text).slice(0,300); if(x.contact) was=(was+" ("+x.contact+")").slice(0,300);
    var t=tkAdd(pr,{was:was,wer:"",bis:"",src:"notizbuch"}); if(t&&typeof tkUpdate==="function") tkUpdate(pr,t.id,{orig:"nb:"+x.id}); return t;
  }
  function transfer(c,how){
    var x=entry(c), sel=c.querySelector(".nbpr"), pr=sel?sel.value:""; if(!x) return;
    if(!pr){ toast("Bitte zuerst ein Projekt wählen."); if(sel) sel.focus(); return }
    var p=Promise.resolve();
    if(how!=="task") p=p.then(function(){ return toNote(x,pr) });
    if(how!=="note") p=p.then(function(){ toTask(x,pr) });
    p.then(function(){
      upd(x.id,{projectId:pr,transfer:how==="both"?"both":how==="task"?"task":"note"});
      toast("In „"+pr+"“ übernommen."); render();
      try{ if(typeof tkBar==="function") tkBar() }catch(e){} try{ if(typeof renderAll==="function"&&S.project===pr) renderAll() }catch(e2){}
    }).catch(function(e){ toast("Übernehmen nicht möglich: "+(e&&e.message||e)) });
  }
  function click(e){
    if(e.target.id==="nbClose"){ hide(); return }
    if(e.target.id==="nbSave"){
      var t=document.getElementById("nbTxt").value.trim(); if(!t){ msg("Bitte etwas schreiben."); return }
      var a=all(), now=iso(); a.push({id:id(),type:nb.k,title:titleOf(t),text:t.slice(0,4000),contact:document.getElementById("nbWho").value.trim().slice(0,80),callback:document.getElementById("nbRc").checked,callbackDone:false,createdAt:now,updatedAt:now,projectId:"",transfer:"",del:false}); var pS=document.getElementById("nbPr"), pr0=pS?pS.value:""; nb.pr=pr0; put(a); dirty();
      if(pr0){ var nx=a[a.length-1]; Promise.resolve(toNote(nx,pr0)).then(function(){ upd(nx.id,{projectId:pr0,transfer:"note"}); render(); msg("Gesichert und in „"+pr0+"“ abgelegt. Mit „Aufgabe daraus machen“ wird eine Aufgabe daraus."); try{ if(S.project===pr0&&typeof renderAll==="function") renderAll() }catch(e3){} }).catch(function(){ msg("Gesichert, aber nicht im Projekt abgelegt. Du findest die Notiz unter „Noch zuzuordnen“.") }) }
      document.getElementById("nbTxt").value=""; document.getElementById("nbWho").value=""; document.getElementById("nbRc").checked=false; render(); msg("Gesichert. Du findest die Notiz unter „Noch zuzuordnen“."); setTimeout(function(){ var q=document.getElementById("nbTxt"); if(q) q.focus() },30); return;
    }
    var b=e.target.closest("[data-nb]"); if(!b) return; var a2=b.getAttribute("data-nb"), c=b.closest("[data-id]");
    if(a2==="kind"){ nb.k=b.getAttribute("data-k"); render(); return }
    if(a2==="fk"){ nb.fk=b.getAttribute("data-k"); render(); return }
    if(a2==="opennote"){ var nn=(S.notes||[]).filter(function(q){ return q.id===(c?c.getAttribute("data-nid"):"") })[0]; if(!nn) return; hide(); try{ if(nn.project!==S.project&&typeof pickProject==="function") pickProject(nn.project); openNote(nn) }catch(e4){ toast("Öffnen nicht möglich.") } return }
    if(a2==="flt"){ nb.f=b.getAttribute("data-f"); nb.sure=null; render(); return }
    if(a2==="pw"){ var v=document.getElementById("nbPw").value; if(v&&v.length<6){ setMsg("Das Kennwort braucht mindestens 6 Zeichen.",true); return } if(v) store.set("bf_nbookpw",v); var w=document.getElementById("nbWant"); if(w&&w.value&&!store.get("bf_nbooksync|pr","")) store.set("bf_nbooksync|want",w.value); if(!pw()){ setMsg("Bitte ein Kennwort eingeben.",true); return } dirty(); sync(true).then(renderSync); return }
    if(a2==="sync"){ var w2=document.getElementById("nbWant"); if(w2&&w2.value&&!store.get("bf_nbooksync|pr","")) store.set("bf_nbooksync|want",w2.value); sync(true); return }
    if(a2==="mktask"&&c){ var xm=entry(c); if(xm&&xm.projectId){ var tt=toTask(xm,xm.projectId); upd(xm.id,{transfer:"both"}); toast(tt?"Aufgabe in „"+xm.projectId+"“ angelegt.":"Diese Aufgabe gibt es schon."); render(); try{ if(typeof tkBar==="function") tkBar() }catch(e5){} } return }
    if(!c) return; var x=entry(c); if(!x) return;
    if(a2==="tonote") transfer(c,"note"); else if(a2==="totask") transfer(c,"task"); else if(a2==="toboth") transfer(c,"both");
    else if(a2==="edit"){ nb.edit=x.id; render() }
    else if(a2==="editno"){ nb.edit=null; render() }
    else if(a2==="editok"){ var t2=c.querySelector(".nbet").value.trim(); if(!t2){ toast("Der Text darf nicht leer sein."); return } upd(x.id,{text:t2.slice(0,4000),title:titleOf(t2),contact:c.querySelector(".nbew").value.trim().slice(0,80)}); nb.edit=null; render() }
    else if(a2==="rc"){ upd(x.id,{callbackDone:!x.callbackDone}); render() }
    else if(a2==="del"){ if(nb.sure===x.id){ upd(x.id,{del:true}); nb.sure=null; toast("Gelöscht."); render() } else { nb.sure=x.id; render() } }
  }
  document.addEventListener("keydown",function(e){
    var m=document.getElementById("nbModal"); if(!m||m.hidden) return;
    if(e.key==="Escape"){ hide(); e.stopPropagation() }
    else if((e.ctrlKey||e.metaKey)&&e.key==="Enter"&&e.target&&e.target.id==="nbTxt"){ var s=document.getElementById("nbSave"); if(s) s.click() }
  },true);
  document.addEventListener("change",function(e){ if(e.target&&e.target.id==="nbFp"){ nb.fp=e.target.value; render() } });
  fab(); badge();
})();
