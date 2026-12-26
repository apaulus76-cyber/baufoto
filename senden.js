"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 10.2: „Senden an …“ für Kunde, Gewerk und Kollege. Der Empfänger braucht keinen Zugriff auf die App oder Teams.
   PDF mit nummerierten Punkten (Antwort per Mail: „1 erledigt“), Kalenderdatei (.ics), Kurztext für WhatsApp/SMS
   und je Projekt ein Versandverlauf; offene Rückmeldungen erscheinen auf „Heute“ unter „Wartet auf“.
   Beim Kunden ist nur vorausgewählt, was ihm oder seinem Team zugewiesen ist, damit nichts Internes mitgeht. */
(function(){
  var TYPES=[["kunde","Kunde"],["gewerk","Gewerk"],["kollege","Kollege"]];
  var st={type:"kunde",who:"",off:{},on:{},ph:{},txt:{},files:null,msg:"",busy:false};
  function $id(i){ return document.getElementById(i) }
  function de(iso){ var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(iso||""); return m?m[3]+"."+m[2]+"."+m[1]:(iso||"") }
  function low(s){ return String(s||"").trim().toLowerCase() }
  function people(){
    var l=[]; try{ l=pjLive(pjGet(S.project),"ppl") }catch(e){}
    var k=store.get("bf_kollegen",[]); k=Array.isArray(k)?k:[];
    return {project:l.filter(function(x){ return x.n }),team:k};
  }
  function isOurs(x){ return /henry ?schein/i.test(x.f||"")||/@henryschein\./i.test(x.e||"") }
  function customerNames(){ var p=people(); return p.project.filter(function(x){ return !isOurs(x)&&/kunde|praxis|bauherr|inhaber|arzt|ärztin/i.test((x.r||"")) }).map(function(x){ return low(x.n) }) }
  function emailOf(name){
    var p=people(), n=low(name), hit=p.project.concat(p.team).filter(function(x){ return low(x.n)===n&&x.e })[0];
    return hit?hit.e:"";
  }
  function events(){
    var pr=S.project, out=[], today=sdToday();
    try{ var s=schGet(pr), C=schCompute(s,today,{},pr);
      schLive(s).forEach(function(x){ var r=C.res[x.id]; if(!r||r.parent||x.ph||r.e<today) return; out.push({id:"s:"+x.id,t:x.n||"Termin",a:sdStr(r.s),b:sdStr(r.e),g:x.g||"",wv:x.wv||""}) }) }catch(e){}
    try{ (window.k2Own?k2Own():[]).forEach(function(o){ if(o&&!o.del&&o.pr===pr&&/^\d{4}-\d{2}-\d{2}$/.test(o.d||"")&&o.d>=isoToday()) out.push({id:"k:"+(o.id||o.d+o.t),t:o.t||"Termin",a:o.d,b:o.d,g:"",wv:""}) }) }catch(e){}
    return out.sort(function(a,b){ return a.a.localeCompare(b.a) }).slice(0,30);
  }
  function tasks(){ try{ return tkOpenList(S.project).slice().sort(function(a,b){ return (a.bis||"9999").localeCompare(b.bis||"9999") }) }catch(e){ return [] } }
  function recipients(){
    var seen={}, out=[];
    function add(n){ n=String(n||"").trim(); if(n&&!seen[low(n)]){ seen[low(n)]=1; out.push(n) } }
    var p=people();
    if(st.type==="gewerk"){ tasks().forEach(function(t){ add(t.wer) }); pinDefects().forEach(function(t){ add(t.wer) }); events().forEach(function(e){ add(e.g); add(e.wv) }); p.project.forEach(function(x){ if(!isOurs(x)) add(x.n) }) }
    else if(st.type==="kollege"){ p.team.forEach(function(x){ add(x.n) }); p.project.forEach(function(x){ if(isOurs(x)) add(x.n) }) }
    else { p.project.forEach(function(x){ if(!isOurs(x)) add(x.n) }) }
    return out;
  }
  function preset(it){
    var who=low(st.who);
    if(st.type==="kollege") return true;
    if(st.type==="gewerk") return !!who&&(low(it.wer)===who||low(it.g)===who||low(it.wv)===who);
    if(it.kind==="event") return true;
    var w=low(it.wer); if(!w) return false;
    return w===who||customerNames().indexOf(w)>=0||/^(kunde|praxis|bauherr)$/.test(w);
  }
  /* Offene Mängel aus Plan-Pins gehören in dieselbe Liste wie die Mängel-Aufgaben */
  function pinDefects(){ try{ return mgAll(S.project).filter(function(m){ return m.src==="pin"&&m.st!=="erledigt" }).map(function(m){
      return {kind:"task",id:"p:"+m.id,t:"Mangel "+(m.ort?m.ort+": ":"")+(m.label&&m.label!==m.text&&!/^Pin( \d+)?$/.test(m.label)?m.label+" – ":"")+m.text,wer:m.wer||"",bis:m.bis||"",late:tkIsoLate(m.bis),blocked:false} }) }catch(e){ return [] } }
  function items(){
    var l=tasks().map(function(t){ return {kind:"task",id:"t:"+t.id,t:t.was,wer:t.wer||"",bis:t.bis||"",late:tkIsoLate(t.bis),blocked:t.status==="blockiert"} })
      .concat(pinDefects())
      .concat(events().map(function(e){ return {kind:"event",id:e.id,t:e.t,a:e.a,b:e.b,g:e.g,wv:e.wv} }));
    l.forEach(function(it){ it.sel=st.on[it.id]?true:st.off[it.id]?false:preset(it) });
    return l;
  }
  function photos(){ return (S.photos||[]).filter(function(p){ return p.project===S.project&&!p.deleted&&(p.blob||p.annBlob) }).sort(function(a,b){ return b.time-a.time }).slice(0,30) }
  function chosenPhotos(){ return photos().filter(function(p){ return st.ph[p.id] }) }
  function me(){ var n=""; try{ n=bfProf().name }catch(e){} return n||store.get("bf_me","")||"" }
  function nextStep(){ try{ var lf=pjGet(S.project).lf||{}; return lf.ns?lf.ns+(lf.nsw?" ("+lf.nsw+")":"")+(lf.nsd?", bis "+de(lf.nsd):""):"" }catch(e){ return "" } }
  function headings(){
    if(st.type==="kunde") return {title:"Stand Ihres Projekts",tasks:"Das brauchen wir von Ihnen",note:"Aktueller Stand"};
    if(st.type==="gewerk") return {title:"Ihre Punkte zur Baustelle",tasks:"Ihre Aufgaben",note:"Hinweis"};
    return {title:"Übergabe",tasks:"Offene Aufgaben",note:"Zugang, Risiken, Hinweise"};
  }
  function note(){ return (st.txt[S.project+"|"+st.type]||"").trim() }
  function contacts(){ return st.type==="kollege"?people().project.filter(function(x){ return x.n }).map(function(x){ return [x.n,x.r,x.f,x.t||x.tel||"",x.e].filter(Boolean).join(" · ") }):[] }
  /* Nummerierung: erst Aufgaben, dann Termine; gleich in PDF, Kurztext und Verlauf */
  function picked(){
    var l=items().filter(function(i){ return i.sel }), n=0;
    l.forEach(function(i){ i.nr=++n });
    return {all:l,tasks:l.filter(function(i){ return i.kind==="task" }),events:l.filter(function(i){ return i.kind==="event" })};
  }
  function taskLine(i){ return i.t+(st.type==="kollege"&&i.wer?" – "+i.wer:"")+(i.bis?" (bis "+de(i.bis)+")":"")+(st.type==="kollege"&&i.blocked?" [blockiert]":"")+(st.type==="kollege"&&i.late?" [überfällig]":"") }
  function eventLine(i){ return de(i.a)+(i.b!==i.a?" – "+de(i.b):"")+": "+i.t }
  function subject(){ return S.project+" – "+headings().title+" ("+de(isoToday())+")" }
  function short(){
    var p=picked(), h=headings(), L=[S.project+": "+h.title+", "+de(isoToday())];
    p.tasks.slice(0,4).forEach(function(i){ L.push(i.nr+". "+taskLine(i)) });
    if(p.tasks.length>4) L.push("… und "+(p.tasks.length-4)+" weitere");
    if(p.events[0]) L.push("Nächster Termin: "+eventLine(p.events[0]));
    if(p.tasks.length) L.push("Antwort bitte mit Nummer, z. B. „"+p.tasks[0].nr+" erledigt“.");
    if(me()) L.push(me());
    return L.join("\n");
  }
  function body(){
    var p=picked();
    return "Guten Tag"+(st.who?" "+st.who:"")+",\n\nanbei „"+headings().title+"“ zum Projekt "+S.project+"."
      +(p.tasks.length?"\n\nBitte antworten Sie mit der Nummer des Punktes, zum Beispiel „"+p.tasks[0].nr+" erledigt“.":"")
      +"\n\nMit freundlichen Grüßen\n"+me();
  }
  function icsEsc(s){ return String(s||"").replace(/\\/g,"\\\\").replace(/\r?\n/g,"\\n").replace(/([;,])/g,"\\$1") }
  function fold(line){ var out=[]; while(line.length>60){ out.push(line.slice(0,60)); line=" "+line.slice(60) } out.push(line); return out.join("\r\n") }
  function ics(ev){
    var stamp=new Date().toISOString().replace(/[-:]/g,"").replace(/\.\d+/,""), L=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//BauLog//DE","CALSCALE:GREGORIAN"];
    ev.forEach(function(e){ L.push("BEGIN:VEVENT","UID:"+e.id.replace(/[^\w-]/g,"")+"-"+e.a+"@baulog","DTSTAMP:"+stamp,
      "DTSTART;VALUE=DATE:"+e.a.replace(/-/g,""),"DTEND;VALUE=DATE:"+sdStr(sdNum(e.b)+1).replace(/-/g,""),fold("SUMMARY:"+icsEsc(S.project+": "+e.t)),"END:VEVENT") });
    L.push("END:VCALENDAR"); return L.join("\r\n")+"\r\n";
  }
  function pdf(){
    var p=picked(), h=headings(), d=new OdPdf(), sub=S.project+"  ·  Stand "+de(isoToday())+(st.who?"  ·  für "+st.who:""), y;
    function page(){ d.page(); bdHead(d,h.title,sub); y=86 }
    function room(n){ if(y+n>790) page() }
    function head(t){ room(40); d.text(40,y,t,12,true,BD_H); d.line(40,y+6,555,y+6,BD_H,1.2); y+=22 }
    function para(t,x,w){ d.wrap(t,w||515,10,false).forEach(function(l){ room(14); d.text(x||40,y,l,10); y+=14 }) }
    page();
    if(note()){ head(h.note); note().split(/\n+/).forEach(function(l){ para(l) }); y+=10 }
    if(st.type!=="gewerk"&&nextStep()){ head("Nächster Schritt"); para(nextStep()); y+=10 }
    if(p.tasks.length){ head(h.tasks); p.tasks.forEach(function(i){ room(16); d.text(40,y,String(i.nr),10,true); para(taskLine(i),62,493); y+=4 }); y+=8 }
    if(p.events.length){ head("Termine"); p.events.forEach(function(i){ room(16); d.text(40,y,String(i.nr),10,true); para(eventLine(i),62,493); y+=4 }); y+=8 }
    var c=contacts(); if(c.length){ head("Ansprechpartner"); c.forEach(function(l){ para(l) }); y+=8 }
    if(p.tasks.length){ room(20); d.text(40,y,"Rückmeldung bitte per Antwortmail mit der Nummer, z. B. „"+p.tasks[0].nr+" erledigt“.",9,false,"#667085"); y+=18 }
    var ph=chosenPhotos();
    return ph.reduce(function(ch,f,idx){ return ch.then(function(){ return bdJpeg(f.annBlob||f.blob,1400,0.8).then(function(im){
        var s=Math.min(515/im.w,300/im.h), w=im.w*s, hh=im.h*s;
        if(idx===0){ room(hh+60); head("Fotos") } room(hh+30);
        d.img(im.u,im.w,im.h,40,y,w,hh); y+=hh+13; d.text(40,y,d.fit([f.loc,f.note].filter(Boolean).join(" · "),515,9),9,false,"#445"); y+=20;
      }) }) },Promise.resolve()).then(function(){ return d.build(subject()) });
  }
  /* ---------- Verlauf und Rückmeldungen ---------- */
  function logKey(pr){ return "bf_sendlog|"+pr }
  function log(pr){ var l=store.get(logKey(pr),[]); return Array.isArray(l)?l:[] }
  function remember(){
    var p=picked(), l=log(S.project);
    l.unshift({id:Date.now().toString(36),t:Date.now(),type:st.type,to:st.who||(TYPES.filter(function(x){ return x[0]===st.type })[0][1]),n:p.tasks.length,
      items:p.tasks.map(function(i){ return i.nr+". "+i.t }),done:!p.tasks.length});
    store.set(logKey(S.project),l.slice(0,50));
  }
  function answered(pr,id){ var l=log(pr); l.forEach(function(x){ if(x.id===id) x.done=true }); store.set(logKey(pr),l) }
  window.sendWaiting=function(prs){
    var out=[]; prs.forEach(function(pr){ log(pr).forEach(function(x){ if(!x.done) out.push({pr:pr,id:x.id,wer:x.to,n:x.n,m:x.t}) }) }); return out;
  };
  /* ---------- Versand ---------- */
  function prepare(){
    var p=picked(); if(!p.all.length&&!note()&&!chosenPhotos().length){ st.msg="Bitte mindestens einen Punkt, ein Foto oder einen Text wählen."; paint(); return }
    st.busy=true; st.msg="Erstelle PDF …"; paint();
    pdf().then(function(b){
      var base=(S.project.replace("/Projekt ","_")+"_"+headings().title).replace(/[^\wäöüÄÖÜß-]+/g,"_").slice(0,90)+"_"+isoToday();
      var files=[new File([b],base+".pdf",{type:"application/pdf"})];
      if(p.events.length) files.push(new File([ics(p.events)],base+".ics",{type:"text/calendar"}));
      st.files=files; st.busy=false; st.msg="Fertig: "+files.map(function(f){ return f.name }).join(", "); paint();
    },function(e){ st.busy=false; st.msg="Fehler: "+((e&&e.message)||e); paint() });
  }
  function send(){
    var files=st.files; if(!files) return;
    var to=emailOf(st.who), subj=subject(), text=body();
    function ok(m){ remember(); st.msg=m; st.files=null; paint() }
    function fallback(){
      files.reduce(function(ch,f){ return ch.then(function(){ return deliver(f,f.name,f.type) }) },Promise.resolve()).then(function(){
        location.href="mailto:"+encodeURIComponent(to).replace(/%40/g,"@")+"?subject="+encodeURIComponent(subj)+"&body="+encodeURIComponent(text);
        ok("Dateien gespeichert und Mail geöffnet. Bitte die Dateien aus dem Download-Ordner anhängen.");
      });
    }
    /* Manche Browser teilen keine Kalenderdateien: dann nur das PDF teilen und die .ics speichern */
    var share=navigator.canShare&&navigator.share?(navigator.canShare({files:files})?files:navigator.canShare({files:files.slice(0,1)})?files.slice(0,1):null):null;
    if(!share){ fallback(); return }
    if(to&&navigator.clipboard&&navigator.clipboard.writeText) navigator.clipboard.writeText(to).catch(function(){});
    navigator.share({files:share,title:subj,text:text}).then(function(){
      if(share.length<files.length) deliver(files[1],files[1].name,files[1].type);
      ok("Übergeben."+(to?" Die Adresse "+to+" liegt in der Zwischenablage.":"")+(share.length<files.length?" Die Kalenderdatei wurde gespeichert, bitte mit anhängen.":""));
    },function(e){ if(e&&e.name==="AbortError"){ st.msg="Teilen abgebrochen."; paint() } else fallback() });
  }
  function copyShort(){
    var t=short();
    (navigator.clipboard&&navigator.clipboard.writeText?navigator.clipboard.writeText(t):Promise.reject()).then(function(){ st.msg="Kurztext kopiert."; paint() },function(){ st.msg="Kopieren nicht möglich. Text:\n"+t; paint() });
  }
  /* ---------- Fenster ---------- */
  var box=null, urls={};
  function purl(p){ if(!urls[p.id]) urls[p.id]=URL.createObjectURL(p.annBlob||p.blob); return urls[p.id] }
  function el(){
    if(box) return box;
    box=document.createElement("div"); box.className="modal"; box.id="snModal"; box.hidden=true; box.style.zIndex="44";
    box.innerHTML='<div class="sheet" role="dialog" aria-modal="true" aria-label="Senden an" style="max-width:720px;width:100%"></div>';
    document.body.appendChild(box);
    box.addEventListener("click",function(e){
      var b=e.target.closest("[data-sn]"); if(!b) return; var a=b.getAttribute("data-sn");
      if(a==="close") box.hidden=true;
      else if(a==="type"){ st.type=b.getAttribute("data-v"); st.who=""; reset(); paint() }
      else if(a==="prep") prepare();
      else if(a==="send") send();
      else if(a==="short") copyShort();
      else if(a==="done"){ answered(S.project,b.getAttribute("data-v")); paint() }
      else if(a==="mappe"){ box.hidden=true; mpOpen() }
    });
    box.addEventListener("change",function(e){
      var t=e.target, id=t.getAttribute("data-it"), ph=t.getAttribute("data-ph");
      if(id){ if(t.checked){ st.on[id]=1; delete st.off[id] } else { st.off[id]=1; delete st.on[id] } st.files=null; st.msg=""; paint() }
      else if(ph){ st.ph[ph]=t.checked; st.files=null; st.msg=""; paint() }
      else if(t.id==="snWho"){ st.who=t.value.trim(); st.on={}; st.off={}; st.files=null; st.msg=""; paint() }
    });
    box.addEventListener("input",function(e){ if(e.target.id==="snNote"){ st.txt[S.project+"|"+st.type]=e.target.value; if(st.files){ st.files=null; var s=box.querySelector("[data-sn=send]"); if(s){ s.setAttribute("data-sn","prep"); s.textContent="PDF erstellen" } } } });
    return box;
  }
  function reset(){ st.on={}; st.off={}; st.ph={}; st.files=null; st.msg="" }
  function row(i){ return '<label class="snrow"><input type="checkbox" data-it="'+esc(i.id)+'"'+(i.sel?" checked":"")+'><span>'+esc(i.kind==="task"?i.t:eventLine(i))+(i.kind==="task"&&(i.wer||i.bis)?'<small>'+esc([i.wer,i.bis?"bis "+de(i.bis):""].filter(Boolean).join(" · "))+'</small>':"")+'</span></label>' }
  function paint(){
    var sheet=el().querySelector(".sheet"), keep=sheet.scrollTop, h=headings(), all=items(), ta=all.filter(function(i){ return i.kind==="task" }), ev=all.filter(function(i){ return i.kind==="event" }), ph=photos(), lg=log(S.project).slice(0,5);
    sheet.innerHTML='<h2 style="margin-top:0">Senden an … <small>'+esc(S.project)+'</small></h2>'
      +'<div class="snseg">'+TYPES.map(function(t){ return '<button type="button" data-sn="type" data-v="'+t[0]+'" aria-pressed="'+(t[0]===st.type)+'">'+t[1]+'</button>' }).join("")+'</div>'
      +'<div class="field"><label for="snWho">Empfänger'+(st.type==="gewerk"?" (bestimmt die Vorauswahl)":" (optional)")+'</label><input id="snWho" list="snWhoL" autocomplete="off" value="'+esc(st.who)+'"><datalist id="snWhoL">'+recipients().map(function(n){ return '<option value="'+esc(n)+'">' }).join("")+'</datalist></div>'
      +'<div class="field"><label for="snNote">'+h.note+' (optional)</label><textarea id="snNote" rows="3">'+esc(st.txt[S.project+"|"+st.type]||"")+'</textarea></div>'
      +'<h3>'+h.tasks+'</h3>'+(ta.length?ta.map(row).join(""):'<div class="help">Keine offenen Aufgaben.</div>')
      +'<h3>Termine</h3>'+(ev.length?ev.map(row).join(""):'<div class="help">Keine kommenden Termine.</div>')
      +'<h3>Fotos</h3>'+(ph.length?'<div class="snph">'+ph.map(function(p){ return '<label><img src="'+purl(p)+'" alt="'+esc(p.loc||"Foto")+'"><input type="checkbox" data-ph="'+esc(p.id)+'" aria-label="Foto '+esc(p.loc||"")+'"'+(st.ph[p.id]?" checked":"")+'></label>' }).join("")+'</div>':'<div class="help">Noch keine Fotos.</div>')
      +(lg.length?'<h3>Zuletzt gesendet</h3>'+lg.map(function(x){ return '<div class="snlog"><span>'+new Date(x.t).toLocaleDateString("de-DE")+" · "+esc(x.to)+(x.n?" · "+x.n+" Punkte":"")+(x.n?(x.done?" · beantwortet":" · offen"):"")+'</span>'+(x.done?"":'<button type="button" class="small" data-sn="done" data-v="'+x.id+'">Antwort da</button>')+'</div>' }).join(""):"")
      +'<div class="help" role="status" style="white-space:pre-wrap">'+esc(st.msg)+'</div>'
      +'<div class="acts snacts"><button type="button" data-sn="close">Schließen</button><button type="button" data-sn="mappe">Pläne &amp; Dateien (Mappe)</button><button type="button" data-sn="short">Kurztext kopieren</button>'
      +'<button type="button" class="primary" data-sn="'+(st.files?"send":"prep")+'"'+(st.busy?" disabled":"")+'>'+(st.files?"Jetzt senden":"PDF erstellen")+'</button></div>';
    sheet.scrollTop=keep;
  }
  var lastPr="";
  window.sendOpen=function(type){
    if(!S.project){ toast("Bitte zuerst ein Projekt wählen."); return }
    if(lastPr!==S.project){ lastPr=S.project; st.who=""; reset() }
    if(type) st.type=type;
    st.files=null; st.msg=""; el().hidden=false; paint();
  };
})();
