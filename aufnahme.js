"use strict";
/* M24: Meeting aufnehmen. Ein Knopf auf der Startseite startet die Tonaufnahme (nur Ton, nur auf diesem Gerät).
   - Läuft weiter, wenn du in BauLog zwischen Reitern wechselst; eine rote Leiste zeigt Dauer und „Stopp“.
   - Alle 10 s wird ein Stück im Gerätespeicher gesichert (IndexedDB „baulog-rec“), auch wenn die App unerwartet schließt.
   - Nach „Stopp“: Aufnahme speichern/teilen, oder Notiz mit Transkript anlegen. Gelöscht wird nur auf deinen Tipp mit Rückfrage.
   Grenze: Wechselst du zu einer ANDEREN App oder sperrst das iPad, kann iOS die Aufnahme beenden. Dann bleibt das bisher Gesicherte erhalten.
   Ein Transkript erstellt die App nicht selbst (siehe Hinweis im Fenster). Schalter: bf_aufnahmeoff=true. */
(function(){
  if(store.get("bf_aufnahmeoff",false)===true) return;
  var DB="baulog-rec", rc={on:false,rec:null,stream:null,sid:"",t0:0,n:0,tm:0,project:"",mime:"",err:""};
  function db(){ return new Promise(function(res,rej){ try{ var q=indexedDB.open(DB,1); q.onupgradeneeded=function(){ var d=q.result; d.createObjectStore("meta",{keyPath:"sid"}); var c=d.createObjectStore("ch",{autoIncrement:true}); c.createIndex("sid","sid") }; q.onsuccess=function(){ res(q.result) }; q.onerror=function(){ rej(q.error) } }catch(e){ rej(e) } }) }
  function tx(d,st,mode){ return d.transaction(st,mode) }
  function putMeta(m){ return db().then(function(d){ return new Promise(function(res){ var t=tx(d,"meta","readwrite"); t.objectStore("meta").put(m); t.oncomplete=function(){ res() }; t.onerror=function(){ res() } }) }) }
  function putCh(sid,i,blob){ return db().then(function(d){ return new Promise(function(res){ var t=tx(d,"ch","readwrite"); t.objectStore("ch").add({sid:sid,i:i,blob:blob}); t.oncomplete=function(){ res(true) }; t.onerror=function(){ res(false) } }) }) }
  function listMeta(){ return db().then(function(d){ return new Promise(function(res){ var r=tx(d,"meta","readonly").objectStore("meta").getAll(); r.onsuccess=function(){ res(r.result||[]) }; r.onerror=function(){ res([]) } }) }).catch(function(){ return [] }) }
  function chunks(sid){ return db().then(function(d){ return new Promise(function(res){ var r=tx(d,"ch","readonly").objectStore("ch").index("sid").getAll(sid); r.onsuccess=function(){ res((r.result||[]).sort(function(a,b){ return a.i-b.i })) }; r.onerror=function(){ res([]) } }) }) }
  function delRec(sid){ return db().then(function(d){ return new Promise(function(res){ var t=tx(d,"meta","readwrite"); t.objectStore("meta").delete(sid); var c=t.objectStore("ch"), q=c.index("sid").openKeyCursor(IDBKeyRange.only(sid)); q.onsuccess=function(){ var cu=q.result; if(cu){ c.delete(cu.primaryKey); cu.continue() } }; t.oncomplete=function(){ res() }; t.onerror=function(){ res() } }) }) }
  function two(n){ return (n<10?"0":"")+n }
  function dur(ms){ var s=Math.floor(ms/1000); return two(Math.floor(s/3600))+":"+two(Math.floor(s/60)%60)+":"+two(s%60) }
  function mb(n){ return (n/1048576).toFixed(1).replace(".",",")+" MB" }
  function mimeOf(){ var l=["audio/mp4","audio/webm;codecs=opus","audio/webm","audio/ogg;codecs=opus"]; for(var i=0;i<l.length;i++){ try{ if(window.MediaRecorder&&MediaRecorder.isTypeSupported(l[i])) return l[i] }catch(e){} } return "" }
  function ext(m){ return /mp4/.test(m)?"m4a":/ogg/.test(m)?"ogg":"webm" }
  function name(m){ var d=new Date(m.t0); return (typeof safeName==="function"?safeName(m.project||"Projekt"):"Projekt")+"_Meeting_"+d.getFullYear()+two(d.getMonth()+1)+two(d.getDate())+"_"+two(d.getHours())+two(d.getMinutes())+"."+ext(m.mime) }
  /* ---------- Aufnahme ---------- */
  function bar(){
    var b=document.getElementById("rcBar");
    if(!rc.on){ if(b) b.remove(); return }
    if(!b){ b=document.createElement("div"); b.id="rcBar"; b.setAttribute("role","status"); b.style.cssText="position:fixed;left:50%;transform:translateX(-50%);bottom:76px;z-index:9100;background:#B3261E;color:#fff;border-radius:999px;padding:8px 8px 8px 16px;display:flex;gap:12px;align-items:center;font-weight:700;box-shadow:0 4px 14px rgba(0,0,0,.35)"; b.innerHTML='<span id="rcT">● Aufnahme läuft 00:00:00</span><button type="button" data-rc="stop" style="min-height:40px;border-radius:999px;border:0;padding:0 16px;font:inherit;font-weight:700;background:#fff;color:#B3261E">Stopp</button>'; document.body.appendChild(b) }
    var t=document.getElementById("rcT"); if(t) t.textContent="● Aufnahme läuft "+dur(Date.now()-rc.t0)+(rc.err?" ⚠":"");
  }
  function start(){
    if(rc.on) return;
    if(!S.project){ toast&&toast("Wähle zuerst ein Projekt."); return }
    if(!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia&&window.MediaRecorder)){ dlg("Aufnahme nicht möglich","Dieser Browser kann keinen Ton aufnehmen. Bitte die iPad-App „Sprachmemos“ benutzen."); return }
    navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}}).then(function(stream){
      var mime=mimeOf(), o={audioBitsPerSecond:32000}; if(mime) o.mimeType=mime;
      var rec; try{ rec=new MediaRecorder(stream,o) }catch(e){ rec=new MediaRecorder(stream) }
      rc.stream=stream; rc.rec=rec; rc.sid="r"+Date.now().toString(36); rc.t0=Date.now(); rc.n=0; rc.project=S.project; rc.mime=rec.mimeType||mime||"audio/mp4"; rc.err=""; rc.on=true;
      putMeta({sid:rc.sid,project:rc.project,t0:rc.t0,mime:rc.mime,open:true,size:0});
      var sz=0;
      rec.ondataavailable=function(e){ if(!e.data||!e.data.size) return; var i=rc.n++; sz+=e.data.size; putCh(rc.sid,i,e.data).then(function(ok){ if(!ok) rc.err="Speichern fehlgeschlagen" }) };
      rec.onstop=function(){ finish(sz) };
      rec.onerror=function(){ rc.err="Aufnahmefehler" };
      stream.getAudioTracks().forEach(function(t){ t.addEventListener("ended",function(){ if(rc.on){ rc.err="vom iPad unterbrochen"; stop(true) } }) });
      rec.start(10000); try{ wakeOn() }catch(e){} rc.tm=setInterval(bar,1000); bar(); paint(true);
    }).catch(function(e){ dlg("Kein Zugriff auf das Mikrofon","Bitte in den iPad-Einstellungen (Safari bzw. die App) das Mikrofon für diese Seite erlauben und noch einmal versuchen.") });
  }
  function stop(auto){ if(!rc.on) return; try{ if(rc.rec&&rc.rec.state!=="inactive") rc.rec.stop(); else finish(0) }catch(e){ finish(0) } }
  var finishing=false;
  function finish(){
    if(finishing||!rc.on) return; finishing=true; clearInterval(rc.tm); try{ rc.stream.getTracks().forEach(function(t){ t.stop() }) }catch(e){} try{ wakeOff() }catch(e){}
    var m={sid:rc.sid,project:rc.project,t0:rc.t0,t1:Date.now(),mime:rc.mime,open:false,err:rc.err};
    rc.on=false; bar(); setTimeout(function(){
      chunks(m.sid).then(function(cs){ m.size=cs.reduce(function(a,c){ return a+c.blob.size },0); return putMeta(m) }).then(function(){ finishing=false; paint(true); show(m.sid,true) });
    },400);
  }
  /* ---------- Fenster ---------- */
  function closeDlg(){ var d=document.getElementById("rcDlg"); if(d) d.remove() }
  function dlg(title,html,btns){
    closeDlg(); var el=document.createElement("div"); el.id="rcDlg"; el.style.cssText="position:fixed;inset:0;z-index:9400;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:10px";
    el.innerHTML='<div role="dialog" aria-label="'+esc(title)+'" style="background:var(--surface,#fff);width:100%;max-width:560px;max-height:94vh;overflow:auto;border-radius:14px;padding:14px"><h2 style="margin:0 0 6px;font-size:18px">'+esc(title)+'</h2><div>'+html+'</div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">'+(btns||"")+'<button type="button" class="small" data-rc="close">Schließen</button></div></div>'; document.body.appendChild(el);
  }
  function show(sid,fresh){
    listMeta().then(function(l){ var m=l.filter(function(x){ return x.sid===sid })[0]; if(!m) return;
      dlg(fresh?"Aufnahme beendet":"Aufnahme vom "+new Date(m.t0).toLocaleString("de-DE"),
        '<div><b>'+esc(m.project||"")+'</b> · '+dur((m.t1||m.t0)-m.t0)+' · '+mb(m.size||0)+'</div>'
        +(m.err?'<div class="alert bad" style="margin-top:6px">Die Aufnahme wurde unterbrochen ('+esc(m.err)+'). Bis dahin ist alles gesichert.</div>':'')
        +'<div class="sub" style="margin-top:8px"><b>So kommt der Text in die App:</b> 1. „Datei speichern / teilen“ und in ein Programm geben, das Ton in Text umwandelt (z. B. Word für das Web „Transkribieren“, falls in deinem Microsoft-365 enthalten). 2. „Notiz anlegen und Transkript einfügen“, den Text einfügen. Danach wie gewohnt Protokoll erstellen und alles prüfen. Die App erstellt das Transkript nicht selbst und sendet nichts.</div>',
        '<button type="button" class="small primary" data-rc="share" data-sid="'+m.sid+'">Datei speichern / teilen</button><button type="button" class="small" data-rc="note" data-sid="'+m.sid+'">Notiz anlegen und Transkript einfügen</button><button type="button" class="small danger" data-rc="del" data-sid="'+m.sid+'">Aufnahme löschen …</button>') });
  }
  function share(sid){
    listMeta().then(function(l){ var m=l.filter(function(x){ return x.sid===sid })[0]; if(!m) return; return chunks(sid).then(function(cs){ var bl=new Blob(cs.map(function(c){ return c.blob }),{type:m.mime}); return deliver(bl,name(m),m.mime) }) }).catch(function(){ toast("Datei konnte nicht erstellt werden.") });
  }
  function note(sid){
    listMeta().then(function(l){ var m=l.filter(function(x){ return x.sid===sid })[0]; if(!m) return;
      if(S.project!==m.project){ toast("Bitte zuerst das Projekt „"+m.project+"“ wählen, dann hier erneut tippen."); return }
      closeDlg(); newNote(); var n=nt&&nt.n; if(n){ n.title="Meeting "+new Date(m.t0).toLocaleDateString("de-DE")+" "+two(new Date(m.t0).getHours())+":"+two(new Date(m.t0).getMinutes()); var ti=document.getElementById("ntTitle"); if(ti) ti.value=n.title; ntSaveSoon&&ntSaveSoon() }
      setTimeout(function(){ var cop=document.getElementById("ntCop"); if(cop) cop.open=true; var b=document.getElementById("ntTranskript"); if(b) b.click() },300) });
  }
  function del(sid){
    if(!window.confirm("Aufnahme endgültig vom Gerät löschen? Das geht nicht rückgängig. Hast du die Datei vorher gespeichert oder geteilt?")) return;
    delRec(sid).then(function(){ closeDlg(); paint(true) });
  }
  /* ---------- Startseite ---------- */
  function paint(force){
    var el=document.getElementById("startView"), old=document.getElementById("rcX");
    if(!el||!S.project||!window.v6on||!v6on()||v6.view!=="start"){ if(old) old.remove(); return }
    listMeta().then(function(l){
      var mine=l.filter(function(m){ return !m.open||m.sid===rc.sid }).sort(function(a,b){ return b.t0-a.t0 }).slice(0,5), op=l.filter(function(m){ return m.open&&m.sid!==rc.sid });
      var h='<div class="v6-lbl"><b>Meeting aufnehmen</b></div>'
        +(rc.on?'<div style="margin-top:6px"><b style="color:#B3261E">● Aufnahme läuft</b> <button type="button" class="small" data-rc="stop">Stopp</button></div>'
          :'<button type="button" data-rc="start" style="width:100%;min-height:56px;margin-top:6px;border-radius:12px;border:0;font:inherit;font-weight:700;font-size:17px;background:#B3261E;color:#fff">● Aufnahme starten</button><div class="v6-sub" style="margin-top:4px">Nur mit Einverständnis aller Teilnehmer. Nur Ton, bleibt auf diesem Gerät.</div>');
      mine.forEach(function(m){ if(m.sid===rc.sid) return; h+='<button type="button" class="v6-rowi" data-rc="show" data-sid="'+m.sid+'"><div>🎙 '+esc(new Date(m.t0).toLocaleString("de-DE"))+' · '+esc(m.project||"")+' · '+dur((m.t1||m.t0)-m.t0)+'</div></button>' });
      var cur=document.getElementById("rcX");
      if(!cur){ cur=document.createElement("section"); cur.id="rcX"; cur.className="v6-card"; cur.style.marginBottom="12px"; var pk=document.getElementById("pkX"); if(pk&&pk.parentNode===el) el.insertBefore(cur,pk.nextSibling); else el.insertBefore(cur,el.firstChild) }
      cur.innerHTML=h;
      if(op.length&&!force){ op.forEach(function(m){ m.open=false; m.err=m.err||"App wurde beendet"; m.t1=m.t1||m.t0; chunks(m.sid).then(function(cs){ m.size=cs.reduce(function(a,c){ return a+c.blob.size },0); m.t1=m.t0+Math.max(0,cs.length*10000); putMeta(m).then(function(){ paint(true) }) }) }) }
    });
  }
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("[data-rc]"); if(!b) return; var a=b.getAttribute("data-rc"), sid=b.getAttribute("data-sid");
    if(a==="start") start(); else if(a==="stop") stop(); else if(a==="close") closeDlg(); else if(a==="show") show(sid,false); else if(a==="share") share(sid); else if(a==="note") note(sid); else if(a==="del") del(sid);
  });
  window.addEventListener("beforeunload",function(e){ if(rc.on){ e.preventDefault(); e.returnValue="" } });
  var o6=window.v6Start; if(typeof o6==="function") window.v6Start=v6Start=function(){ var r=o6.apply(this,arguments); setTimeout(function(){ try{ paint(false) }catch(e){} },30); return r };
  setTimeout(function(){ try{ paint(false) }catch(e){} },1300);
  window.rcState=function(){ return {on:rc.on,sid:rc.sid,n:rc.n} };
})();
