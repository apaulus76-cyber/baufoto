"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Notizbuch für schnelle Notizen ohne Projekt (Telefonat, Gespräch, Einfall).
   Ein Tipp auf den runden Knopf unten rechts öffnet es von jeder Ansicht aus. Du schreibst, ohne ein Projekt zu wählen, und ordnest die Notiz
   später zu: als Projektnotiz und/oder als Aufgabe. Die Einträge bleiben nur auf diesem Gerät (Schlüssel bf_nbook, vom Geräteabgleich ausgenommen). */
(function(){
  var KEY="bf_nbook", K=["Telefonat","Gespräch","Notiz"], nb={f:"open",k:"Notiz",edit:null,sure:null};
  function all(){ var a=store.get(KEY,[]); return Array.isArray(a)?a:[] }
  function put(a){ store.set(KEY,a) }
  function id(){ return "q"+Date.now().toString(36)+Math.random().toString(36).slice(2,5) }
  function live(){ return all().filter(function(x){ return x&&!x.del }) }
  function open(){ return live().filter(function(x){ return !x.pr }) }
  function rc(){ return live().filter(function(x){ return x.rc&&!x.rcd }) }
  function when(t){ var d=new Date(t); return pad(d.getDate())+"."+pad(d.getMonth()+1)+". "+pad(d.getHours())+":"+pad(d.getMinutes()) }
  function projects(){ var l=[]; (S.projects||[]).concat(S.plist||[]).forEach(function(p){ if(p&&l.indexOf(p)<0) l.push(p) }); return l.sort(function(a,b){ return a.localeCompare(b,"de") }) }
  function upd(i,f){ var a=all(); a.forEach(function(x){ if(x.id===i){ Object.keys(f).forEach(function(k){ x[k]=f[k] }); x.m=Date.now() } }); put(a); badge() }

  window.nbCount=function(){ return open().length };
  window.nbRueckrufe=function(){ return rc() };

  /* ---- Oberfläche ---- */
  function fab(){
    var b=document.getElementById("nbFab"); if(b) return b;
    b=document.createElement("button"); b.type="button"; b.id="nbFab"; b.setAttribute("aria-label","Schnellnotiz: Notizbuch öffnen"); b.innerHTML='<span aria-hidden="true">✎</span><i id="nbBadge" hidden></i>';
    b.addEventListener("click",show); document.body.appendChild(b); return b;
  }
  function badge(){ var e=document.getElementById("nbBadge"); if(!e) return; var n=open().length; e.hidden=!n; e.textContent=n>99?"99+":String(n) }
  function panel(){
    var m=document.getElementById("nbModal"); if(m) return m;
    m=document.createElement("div"); m.id="nbModal"; m.className="modal"; m.hidden=true; m.style.zIndex="92";
    m.innerHTML='<div class="sheet" role="dialog" aria-modal="true" aria-label="Notizbuch" style="max-height:92vh;overflow:auto"><div class="row" style="align-items:center"><h2 style="margin:0;flex:1">Notizbuch</h2><button type="button" class="primary small" id="nbClose">Schließen</button></div><div class="help" style="margin:4px 0 8px">Schnell notieren, ohne ein Projekt zu wählen. Später ordnest du die Notiz einem Projekt zu. Die Einträge liegen nur auf diesem Gerät.</div><div id="nbBody"></div></div>';
    document.body.appendChild(m);
    m.addEventListener("click",function(e){ if(e.target===m) hide() });
    m.addEventListener("click",click); return m;
  }
  function hide(){ var m=document.getElementById("nbModal"); if(m) m.hidden=true; nb.sure=null; badge() }
  function show(){ panel().hidden=false; render(); setTimeout(function(){ var t=document.getElementById("nbTxt"); if(t) t.focus() },60) }
  window.nbOpen=show;

  function card(x){
    var opts=projects().map(function(p){ return '<option value="'+esc(p)+'"'+(p===S.project?" selected":"")+'>'+esc(p)+'</option>' }).join("");
    if(nb.edit===x.id) return '<div class="rmc" data-id="'+x.id+'"><textarea rows="4" maxlength="4000" class="nbet" style="width:100%">'+esc(x.t)+'</textarea><div class="row"><input type="text" class="nbew" maxlength="80" value="'+esc(x.w||"")+'" placeholder="Mit wem?" style="flex:1"><button type="button" class="small primary" data-nb="editok">Speichern</button><button type="button" class="small" data-nb="editno">Abbrechen</button></div></div>';
    var done=x.pr?'<div class="help" style="margin:4px 0"><b style="color:#1E7A3C">✓ '+esc(x.pr)+'</b> · '+(x.tr==="both"?"als Notiz und Aufgabe":x.tr==="task"?"als Aufgabe":"als Projektnotiz")+'</div>':"";
    var act=x.pr?"":'<div class="row" style="align-items:center;flex-wrap:wrap;margin-top:6px"><select class="nbpr" aria-label="Projekt" style="flex:1;min-width:140px"><option value="">Projekt wählen …</option>'+opts+'</select><button type="button" class="small" data-nb="tonote">Als Notiz</button><button type="button" class="small" data-nb="totask">Als Aufgabe</button><button type="button" class="small" data-nb="toboth">Beides</button></div>';
    return '<div class="rmc" data-id="'+x.id+'"><div class="row" style="align-items:center"><b>'+esc(x.k||"Notiz")+(x.w?' · '+esc(x.w):'')+'</b><span class="help" style="margin:0 0 0 auto">'+when(x.time)+'</span></div><div style="white-space:pre-wrap;overflow-wrap:anywhere;margin:4px 0">'+esc(x.t)+'</div>'
      +(x.rc?'<div class="help" style="margin:2px 0;color:'+(x.rcd?'#1E7A3C':'#B3261E')+'"><b>'+(x.rcd?'Rückruf erledigt':'Rückruf offen')+'</b> <button type="button" class="small" data-nb="rc">'+(x.rcd?'wieder offen':'erledigt')+'</button></div>':'')
      +done+act+'<div class="row" style="margin-top:6px"><button type="button" class="small" data-nb="edit">Bearbeiten</button><button type="button" class="small danger" data-nb="del">'+(nb.sure===x.id?'Wirklich löschen?':'Löschen')+'</button></div></div>';
  }
  function render(){
    var b=document.getElementById("nbBody"); if(!b) return;
    var keep=document.getElementById("nbTxt")?document.getElementById("nbTxt").value:"", kw=document.getElementById("nbWho")?document.getElementById("nbWho").value:"", krc=document.getElementById("nbRc")?document.getElementById("nbRc").checked:false;
    var l=live().sort(function(a,c){ return c.time-a.time }), f=nb.f, shown=l.filter(function(x){ return f==="all"||(f==="open"?!x.pr:!!x.pr) });
    var h='<div class="rmc"><div class="row" style="margin-bottom:6px">'+K.map(function(k){ return '<button type="button" class="small'+(nb.k===k?' primary':'')+'" data-nb="kind" data-k="'+k+'" aria-pressed="'+(nb.k===k)+'">'+k+'</button>' }).join("")+'</div>'
      +'<input type="text" id="nbWho" maxlength="80" placeholder="Mit wem? (Name, Firma – optional)" style="width:100%;margin-bottom:6px" value="'+esc(kw)+'">'
      +'<textarea id="nbTxt" rows="5" maxlength="4000" placeholder="Was wurde besprochen oder vereinbart? Einfach losschreiben …" style="width:100%">'+esc(keep)+'</textarea>'
      +'<div class="row" style="align-items:center"><label class="chk" style="margin:0"><input type="checkbox" id="nbRc"'+(krc?' checked':'')+'> Rückruf nötig</label><button type="button" class="primary" id="nbSave" style="margin-left:auto">Notiz sichern</button></div><div class="help" id="nbMsg" style="margin:4px 0 0"></div></div>'
      +'<div class="row" style="margin:10px 0 6px">'+[["open","Noch zuzuordnen ("+open().length+")"],["done","Zugeordnet"],["all","Alle"]].map(function(a){ return '<button type="button" class="small'+(f===a[0]?' primary':'')+'" data-nb="flt" data-f="'+a[0]+'" aria-pressed="'+(f===a[0])+'">'+a[1]+'</button>' }).join("")+'</div>'
      +(shown.length?shown.map(card).join(""):'<div class="empty">'+(f==="open"?"Nichts offen. Alle Notizen sind zugeordnet.":"Keine Einträge.")+'</div>');
    b.innerHTML=h; badge();
  }
  function msg(t){ var e=document.getElementById("nbMsg"); if(e) e.textContent=t||"" }
  function entry(c){ var a=all(); return a.filter(function(x){ return x.id===c.getAttribute("data-id") })[0] }

  /* ---- Übertragen ---- */
  function toNote(x,pr){
    var d=new Date(x.time), title=(x.k||"Notiz")+(x.w?" "+x.w:"")+" "+pad(d.getDate())+"."+pad(d.getMonth()+1)+"."+d.getFullYear();
    var n={id:"n"+Date.now().toString(36)+Math.random().toString(36).slice(2,6),project:pr,time:Date.now(),title:title.slice(0,100),folder:"",pages:[noteBlank()],rev:1,ready:false,edited:true,up:{},fail:null,loc:"",photoId:"",photoName:"",text:x.t};
    S.notes.push(n); return saveNote(n);
  }
  function toTask(x,pr){
    var first=String(x.t).split(/\n/)[0].trim(), was=(first||x.t).slice(0,300); if(x.w) was=(was+" ("+x.w+")").slice(0,300);
    return tkAdd(pr,{was:was,wer:"",bis:"",src:"notizbuch"});
  }
  function transfer(c,how){
    var x=entry(c), sel=c.querySelector(".nbpr"), pr=sel?sel.value:""; if(!x) return;
    if(!pr){ toast("Bitte zuerst ein Projekt wählen."); if(sel) sel.focus(); return }
    var p=Promise.resolve();
    if(how!=="task") p=p.then(function(){ return toNote(x,pr) });
    if(how!=="note") p=p.then(function(){ toTask(x,pr) });
    p.then(function(){
      upd(x.id,{pr:pr,tr:how==="both"?"both":how==="task"?"task":"note",trt:Date.now()});
      toast("In „"+pr+"“ übernommen."); render();
      try{ if(typeof tkBar==="function") tkBar() }catch(e){} try{ if(typeof renderAll==="function"&&S.project===pr) renderAll() }catch(e2){}
    }).catch(function(e){ toast("Übernehmen nicht möglich: "+(e&&e.message||e)) });
  }
  function click(e){
    if(e.target.id==="nbClose"){ hide(); return }
    if(e.target.id==="nbSave"){
      var t=document.getElementById("nbTxt").value.trim(); if(!t){ msg("Bitte etwas schreiben."); return }
      var a=all(), now=Date.now(); a.push({id:id(),t:t.slice(0,4000),time:now,k:nb.k,w:document.getElementById("nbWho").value.trim().slice(0,80),rc:document.getElementById("nbRc").checked,pr:"",m:now}); put(a);
      document.getElementById("nbTxt").value=""; document.getElementById("nbWho").value=""; document.getElementById("nbRc").checked=false; render(); msg("Gesichert. Du findest die Notiz unter „Noch zuzuordnen“."); setTimeout(function(){ var q=document.getElementById("nbTxt"); if(q) q.focus() },30); return;
    }
    var b=e.target.closest("[data-nb]"); if(!b) return; var a2=b.getAttribute("data-nb"), c=b.closest("[data-id]");
    if(a2==="kind"){ nb.k=b.getAttribute("data-k"); render(); return }
    if(a2==="flt"){ nb.f=b.getAttribute("data-f"); nb.sure=null; render(); return }
    if(!c) return; var x=entry(c); if(!x) return;
    if(a2==="tonote") transfer(c,"note"); else if(a2==="totask") transfer(c,"task"); else if(a2==="toboth") transfer(c,"both");
    else if(a2==="edit"){ nb.edit=x.id; render() }
    else if(a2==="editno"){ nb.edit=null; render() }
    else if(a2==="editok"){ var t2=c.querySelector(".nbet").value.trim(); if(!t2){ toast("Der Text darf nicht leer sein."); return } upd(x.id,{t:t2.slice(0,4000),w:c.querySelector(".nbew").value.trim().slice(0,80)}); nb.edit=null; render() }
    else if(a2==="rc"){ upd(x.id,{rcd:!x.rcd}); render() }
    else if(a2==="del"){ if(nb.sure===x.id){ upd(x.id,{del:true}); nb.sure=null; toast("Gelöscht."); render() } else { nb.sure=x.id; render() } }
  }
  document.addEventListener("keydown",function(e){
    var m=document.getElementById("nbModal"); if(!m||m.hidden) return;
    if(e.key==="Escape"){ hide(); e.stopPropagation() }
    else if((e.ctrlKey||e.metaKey)&&e.key==="Enter"&&e.target&&e.target.id==="nbTxt"){ var s=document.getElementById("nbSave"); if(s) s.click() }
  },true);
  fab(); badge();
})();
