"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Sammelmappe je Projekt und Versand an Outlook über das Teilen-Menü (iPad und PC), dazu Kollegen und Verteiler.
   Hineinlegen: „In Mappe“ an Foto, Plan und Notiz, auf der Mappe-Seite außerdem Formulare, Fotodokumentation und Teams-Dateien.
   Senden: 1. „Vorbereiten“ erzeugt die Dateien (Pläne und Notizen als PDF, Formulare als Word, Fotos als JPG),
           2. „An Outlook senden“ öffnet das Teilen-Menü. Die Empfänger werden vorher in die Zwischenablage kopiert,
              weil das Teilen-Menü keine Empfänger übergeben kann.
   Über 20 MB werden Fotos verkleinert; reicht das nicht, wird auf mehrere Mails aufgeteilt. Arbeitszeiten kommen nie hinein. */
var MP_MAX=20*1048576;
var mp={files:null,parts:null,msg:"",busy:false,pick:"ph"};
function mpKey(pr){ return "bf_mappe|"+(pr||S.project) }
function mpList(pr){ var l=store.get(mpKey(pr),[]); return Array.isArray(l)?l:[] }
function mpSave(l,pr){ store.set(mpKey(pr),l); mp.files=null; mp.parts=null; try{ v6Pills() }catch(e){} }
function mpHas(k,ref){ return mpList().some(function(x){return x.k===k&&x.ref===ref}) }
function mpAdd(k,ref,label){ if(!S.project){ toast("Bitte zuerst ein Projekt wählen."); return } var l=mpList(); if(l.some(function(x){return x.k===k&&x.ref===ref})){ toast("Liegt schon in der Sammelmappe."); return } l.push({id:"m"+Date.now().toString(36)+Math.random().toString(36).slice(2,5),k:k,ref:ref,t:String(label||"").slice(0,80)}); mpSave(l); toast("In die Sammelmappe gelegt ("+l.length+")."); mpRender() }
function mpDe(t){ try{ return new Date(t).toLocaleDateString("de-DE",{day:"2-digit",month:"2-digit"}) }catch(e){ return "" } }
var MP_KIND={ph:"Foto",plan:"Plan (PDF)",note:"Notiz (PDF)",it:"Formular (Word)",doku:"Fotodokumentation (PDF)",tf:"Datei aus Teams"};
var MP_IT={it:"IT-Checkliste",cc:"CAD/CAM-Formular",rx:"Röntgen-Formular"};

/* ---------- Kollegen (global) und Verteiler (je Projekt) ---------- */
function mpKollegen(){ var l=store.get("bf_kollegen",[]); return Array.isArray(l)?l:[] }
function mpParseKollegen(txt){
  var out=[], seen={};
  String(txt||"").split(/\r?\n/).forEach(function(line){
    var m=/([A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,})/.exec(line); if(!m) return; var e=m[1].toLowerCase(); if(seen[e]) return; seen[e]=1;
    var n=line.replace(m[0],"").replace(/[<>;,\t"]+/g," ").replace(/\s+/g," ").trim(); out.push({n:n||e.split("@")[0],e:e});
  });
  return out;
}
function mpPeople(pr){
  var out=[], seen={};
  mpKollegen().forEach(function(k){ if(!seen[k.e]){ seen[k.e]=1; out.push({n:k.n,e:k.e,g:"intern",r:"Kollege"}) } });
  try{ (pjGet(pr).ppl.l||[]).forEach(function(x){ if(x.del||!x.e) return; var e=String(x.e).toLowerCase(); if(seen[e]) return; seen[e]=1; var intern=/henry ?schein/i.test(x.f||"")||/@henryschein\./i.test(e); out.push({n:x.n||e,e:e,g:intern?"intern":"extern",r:[x.r,x.f].filter(Boolean).join(", ")}) }) }catch(e){}
  return out;
}
function mpVt(pr){ var v=store.get("bf_vt|"+(pr||S.project),{}); return v&&typeof v==="object"?v:{} }
function mpSel(){ var l=store.get("bf_mpto|"+S.project,[]); return Array.isArray(l)?l:[] }

/* ---------- Dateien erzeugen ---------- */
function mpSafe(s){ return String(s||"").replace(/[\\\/:*?"<>|#%~&{}]+/g,"-").replace(/\s+/g," ").trim().slice(0,60)||"Datei" }
function mpPdfOfImages(title,sub,imgs){
  var d=new OdPdf(); imgs.forEach(function(im,i){ d.page(); bdHead(d,title+(imgs.length>1?" · Seite "+(i+1):""),sub); var s=Math.min(515/im.w,740/im.h), w=im.w*s, h=im.h*s; d.img(im.u,im.w,im.h,40+(515-w)/2,72,w,h) });
  return d.build(title);
}
function mpMake(it){
  var pr=S.project;
  if(it.k==="ph"){ var p=photoById(it.ref); if(!p) return Promise.reject(new Error("Foto fehlt")); return Promise.resolve({n:"Foto_"+mpSafe(p.loc)+"_"+mpSafe(p.base)+".jpg",b:p.annBlob||p.blob,ph:1}) }
  if(it.k==="plan"){ var pl=plById(it.ref); if(!pl) return Promise.reject(new Error("Plan fehlt")); var d=new OdPdf(); return bdPlanPage(d,pl,0,pinsOf(pl)).then(function(){ return {n:mpSafe(pl.name)+(pl.stand?"_Stand_"+pl.stand:"")+".pdf",b:d.build("BauLog · Plan · "+pr)} }) }
  if(it.k==="note"){ var n=S.notes.filter(function(x){return x.id===it.ref})[0]; if(!n) return Promise.reject(new Error("Notiz fehlt"));
    return n.pages.reduce(function(ch,_,i){ return ch.then(function(a){ return noteBlob(n,i).then(function(b){ return bdJpeg(b,1600,0.85) }).then(function(im){ a.push(im); return a }) }) },Promise.resolve([])).then(function(imgs){ return {n:"Notiz_"+mpSafe(n.title||mpDe(n.time))+".pdf",b:mpPdfOfImages("Notiz: "+(n.title||"ohne Titel"),pr+(n.loc?" · "+n.loc:""),imgs)} }) }
  if(it.k==="it"){ return Promise.resolve({n:mpSafe((MP_IT[it.ref]||"Formular")+"_"+pr)+".docx",b:ifBuild(pr,it.ref)}) }
  if(it.k==="doku"){ var keep=window.deliver, got=null, ol=bd.loc, opl=bd.plans; bd.loc=""; bd.plans=true; window.deliver=function(bl,nm){ got={n:nm,b:bl}; return Promise.resolve() };
    return Promise.resolve().then(function(){ return bdFotoPdf() }).then(function(){ window.deliver=keep; bd.loc=ol; bd.plans=opl; if(!got) throw new Error("Keine Fotos oder Pläne"); return got },function(e){ window.deliver=keep; bd.loc=ol; bd.plans=opl; throw e }) }
  if(it.k==="tf"){ var a=it.ref.split("|"); return plGet(pr,a[1],a[0]).then(function(b64){ var bl=b64ToBlob(b64); return {n:a[1],b:new Blob([bl],{type:tfMime(a[1])})} }) }
  return Promise.reject(new Error("unbekannt"));
}
function mpShrink(f){ return bdJpeg(f.b,1600,0.8).then(function(im){ return new Promise(function(res){ im.c.toBlob(function(b){ res({n:f.n,b:b||f.b,ph:1}) },"image/jpeg",0.8) }) }) }
function mpSplit(files){ var parts=[], cur=[], sz=0; files.forEach(function(f){ if(cur.length&&sz+f.b.size>MP_MAX){ parts.push(cur); cur=[]; sz=0 } cur.push(f); sz+=f.b.size }); if(cur.length) parts.push(cur); return parts }
function mpTotal(files){ return files.reduce(function(s,f){return s+f.b.size},0) }
function mpPrepare(){
  var l=mpList(); if(!l.length){ mp.msg="Die Mappe ist leer."; mpRender(); return Promise.resolve() }
  mp.busy=true; mp.msg="Bereite "+l.length+" Einträge vor …"; mpRender();
  var out=[], bad=[];
  return l.reduce(function(ch,it,i){ return ch.then(function(){ mp.msg="Bereite vor: "+(i+1)+" von "+l.length+" …"; mpMsgPaint(); return mpMake(it).then(function(f){ out.push(f) },function(e){ bad.push((MP_KIND[it.k]||it.k)+" „"+it.t+"“: "+((e&&e.message)||e)) }) }) },Promise.resolve()).then(function(){
    var seen={}; out.forEach(function(f){ var n=f.n, i=2; while(seen[n.toLowerCase()]){ n=f.n.replace(/(\.[^.]+)$/,"_"+(i++)+"$1") } seen[n.toLowerCase()]=1; f.n=n });
    if(mpTotal(out)<=MP_MAX) return out;
    mp.msg="Über 20 MB: Fotos werden verkleinert …"; mpMsgPaint();
    return Promise.all(out.map(function(f){ return f.ph?mpShrink(f):f }));
  }).then(function(files){
    mp.files=files; mp.parts=mpSplit(files); mp.busy=false;
    var tot=mpTotal(files);
    mp.msg=files.length+" Datei"+(files.length===1?"":"en")+" bereit ("+tfSize(tot)+")"+(mp.parts.length>1?", aufgeteilt auf "+mp.parts.length+" Mails":"")+"."+(bad.length?" Nicht möglich: "+bad.join("; "):"");
    mpRender();
  },function(e){ mp.busy=false; mp.msg="Fehler: "+((e&&e.message)||e); mpRender() });
}
function mpSubject(){ return S.project+" – Unterlagen vom "+new Date().toLocaleDateString("de-DE",{day:"2-digit",month:"2-digit",year:"numeric"}) }
function mpBody(part,n){
  var l=mpList(), me=store.get("bf_me","")||"Alexander Paulus";
  var lines=l.map(function(it){ if(it.k==="plan"){ var pl=plById(it.ref); return "- "+(pl?pl.name+(pl.stand?" (Stand "+pl.stand.split("-").reverse().join(".")+")":""):it.t) } return "- "+it.t });
  var ph=l.filter(function(x){return x.k==="ph"}); if(ph.length>1){ lines=lines.filter(function(s,i){ return l[i].k!=="ph" }); lines.push("- "+ph.length+" Fotos") }
  return "Guten Tag,\n\nanbei die Unterlagen zum Projekt "+S.project+(n>1?" (Teil "+part+" von "+n+")":"")+":\n"+lines.join("\n")+"\n\nMit freundlichen Grüßen\n"+me+"\nHenry Schein";
}
function mpSend(i){
  var parts=mp.parts; if(!parts||!parts[i]){ toast("Bitte zuerst „Vorbereiten“."); return }
  var to=mpSel(), files=parts[i].map(function(f){ return new File([f.b],f.n,{type:f.b.type||tfMime(f.n)}) }), subj=mpSubject()+(parts.length>1?" (Teil "+(i+1)+"/"+parts.length+")":""), body=mpBody(i+1,parts.length);
  if(to.length&&navigator.clipboard&&navigator.clipboard.writeText){ try{ navigator.clipboard.writeText(to.join("; ")) }catch(e){} }
  if(navigator.canShare&&navigator.canShare({files:files})){
    navigator.share({files:files,title:subj,text:body}).then(function(){ mp.msg="An das Teilen-Menü übergeben"+(to.length?". Empfänger liegen in der Zwischenablage: in Outlook ins An-Feld einfügen.":"."); mpMsgPaint() },function(e){ if(e&&e.name!=="AbortError"){ mp.msg="Teilen nicht möglich: "+e.message; mpMsgPaint() } });
    return;
  }
  /* Rückfall: Dateien speichern und Mail mit Empfängern und Text öffnen, Anhänge von Hand anfügen */
  files.reduce(function(ch,f){ return ch.then(function(){ return deliver(f,f.name,f.type) }) },Promise.resolve()).then(function(){
    location.href="mailto:"+encodeURIComponent(to.join(";")).replace(/%40/g,"@")+"?subject="+encodeURIComponent(subj)+"&body="+encodeURIComponent(body);
    mp.msg="Dateien gespeichert und neue Mail geöffnet. Bitte die Dateien aus dem Download-Ordner anhängen."; mpMsgPaint();
  });
}

/* ---------- Oberfläche ---------- */
function mpEl(){
  var m=$("mpModal"); if(m) return m;
  m=document.createElement("div"); m.className="modal"; m.id="mpModal"; m.hidden=true; m.style.zIndex="44";
  m.innerHTML='<div class="sheet" role="dialog" aria-modal="true" aria-label="Sammelmappe" style="max-width:820px;width:100%"><h2 style="margin-top:0">Sammelmappe · <span id="mpProj"></span></h2><div id="mpBody"></div><div class="help" id="mpMsg"></div>'+
    '<div class="acts"><button type="button" id="mpClose">Schließen</button><button type="button" id="mpPrep">Vorbereiten</button><span id="mpSendBox"></span></div></div>';
  document.body.appendChild(m);
  $("mpClose").addEventListener("click",function(){ m.hidden=true });
  $("mpPrep").addEventListener("click",function(){ if(!mp.busy) mpPrepare() });
  m.addEventListener("click",function(e){
    var b=e.target.closest("[data-mp]"); if(!b) return; var a=b.getAttribute("data-mp"), id=b.getAttribute("data-id"), l=mpList(), i=l.map(function(x){return x.id}).indexOf(id);
    if(a==="del"&&i>=0){ l.splice(i,1); mpSave(l); mpRender() }
    else if(a==="up"&&i>0){ var t=l[i-1]; l[i-1]=l[i]; l[i]=t; mpSave(l); mpRender() }
    else if(a==="dn"&&i>=0&&i<l.length-1){ var t2=l[i+1]; l[i+1]=l[i]; l[i]=t2; mpSave(l); mpRender() }
    else if(a==="send") mpSend(+b.getAttribute("data-i"))
    else if(a==="tab"){ mp.pick=b.getAttribute("data-t"); mpRender() }
    else if(a==="add"){ mpAdd(b.getAttribute("data-k"),b.getAttribute("data-ref"),b.getAttribute("data-t")) }
    else if(a==="clear"){ mpSave([]); mpRender() }
    else if(a==="vtsave"){ var nm=($("mpVtName").value||"").trim().slice(0,40); if(!nm){ toast("Bitte einen Namen für den Verteiler eingeben."); return } var v=mpVt(); v[nm]=mpSel(); store.set("bf_vt|"+S.project,v); toast("Verteiler „"+nm+"“ gespeichert."); mpRender() }
    else if(a==="kol"){ var box=$("mpKol"); box.hidden=!box.hidden }
    else if(a==="kolok"){ var arr=mpParseKollegen($("mpKolTxt").value); store.set("bf_kollegen",arr); toast(arr.length+" Kollegen gespeichert."); mpRender() }
    else if(a==="tfload"){ mpLoadTf() }
  });
  m.addEventListener("change",function(e){
    var t=e.target;
    if(t.getAttribute("data-to")){ var s=mpSel(), em=t.getAttribute("data-to"); if(t.checked){ if(s.indexOf(em)<0) s.push(em) } else s=s.filter(function(x){return x!==em}); store.set("bf_mpto|"+S.project,s) }
    else if(t.id==="mpVtSel"){ var v=mpVt(); if(v[t.value]){ store.set("bf_mpto|"+S.project,v[t.value].slice()); mpRender() } }
  });
  return m;
}
function mpMsgPaint(){ var e=$("mpMsg"); if(e) e.textContent=mp.msg }
function mpItemsHtml(){
  var l=mpList(); if(!l.length) return '<div class="empty">Die Mappe ist leer. Lege mit „In Mappe“ an Fotos, Plänen und Notizen etwas hinein oder wähle unten aus.</div>';
  return '<div class="mplist">'+l.map(function(it,i){ return '<div class="mprow"><span class="mpk">'+esc(MP_KIND[it.k]||it.k)+'</span><span class="mpt">'+esc(it.t)+'</span><button type="button" class="small" data-mp="up" data-id="'+it.id+'" aria-label="Nach oben"'+(i?'':' disabled')+'>↑</button><button type="button" class="small" data-mp="dn" data-id="'+it.id+'" aria-label="Nach unten"'+(i<l.length-1?'':' disabled')+'>↓</button><button type="button" class="small danger" data-mp="del" data-id="'+it.id+'" aria-label="Entfernen">×</button></div>' }).join("")+'</div>';
}
function mpPickHtml(){
  var pr=S.project, t=mp.pick, rows=[];
  if(t==="ph") S.photos.filter(function(p){return p.project===pr&&!p.deleted&&(p.blob||p.annBlob)}).sort(function(a,b){return b.time-a.time}).slice(0,60).forEach(function(p){ rows.push(['ph',p.id,"Foto "+p.loc+" "+mpDe(p.time),'<img alt="" src="'+(p.thumbAnn||p.thumb)+'">']) });
  if(t==="plan") plansOf().forEach(function(p){ rows.push(['plan',p.id,p.name+(p.stand?" (Stand "+p.stand.split("-").reverse().join(".")+")":""),""]) });
  if(t==="note") S.notes.filter(function(n){return n.project===pr&&!n.deleted&&n.pages&&n.pages.length}).sort(function(a,b){return b.time-a.time}).forEach(function(n){ rows.push(['note',n.id,"Notiz "+(n.title||"ohne Titel")+" "+mpDe(n.time),""]) });
  if(t==="it") Object.keys(MP_IT).forEach(function(k){ rows.push(['it',k,MP_IT[k],""]) });
  if(t==="doku") rows.push(['doku','all',"Fotodokumentation "+pr,""]);
  if(t==="tf"){ (mp.tf||[]).forEach(function(f){ rows.push(['tf',f.a+"|"+f.n,f.n,""]) }); }
  var tabs=[["ph","Fotos"],["plan","Pläne"],["note","Notizen"],["it","Formulare"],["doku","Berichte"],["tf","Teams-Dateien"]];
  return '<div class="lkseg" style="margin:6px 0">'+tabs.map(function(x){return '<button type="button" data-mp="tab" data-t="'+x[0]+'" aria-pressed="'+(x[0]===t)+'">'+x[1]+'</button>'}).join("")+'</div>'+
    (t==="tf"?'<div class="row"><button type="button" class="small" data-mp="tfload">Protokolle und Dateien aus Teams laden</button></div>':'')+
    '<div class="mppick">'+(rows.length?rows.map(function(r){ var have=mpHas(r[0],r[1]); return '<button type="button" class="lkrow" data-mp="add" data-k="'+r[0]+'" data-ref="'+esc(r[1])+'" data-t="'+esc(r[2])+'"'+(have?' disabled':'')+'>'+(r[3]||'<span class="lkic">+</span>')+'<span>'+esc(r[2])+(have?' <em>(in der Mappe)</em>':'')+'</span></button>' }).join(""):'<div class="help">Nichts vorhanden.</div>')+'</div>';
}
function mpLoadTf(){
  mp.msg="Lade Dateiliste aus Teams …"; mpMsgPaint(); var pr=S.project, out=[];
  ["Protokolle"].reduce(function(ch,a){ return ch.then(function(){ return remCall({action:"files",project:projForFlow(pr),location:"",area:a}).then(function(j){ ((j&&j.files)||[]).forEach(function(f){ if(/\.(pdf|docx|xlsx|jpg|png)$/i.test(f.name||"")) out.push({a:a,n:f.name}) }) },function(){}) }) },Promise.resolve()).then(function(){
    mp.tf=out.sort(function(a,b){return b.n.localeCompare(a.n)}).slice(0,80); mp.msg=out.length+" Dateien gefunden."; mpRender() });
}
function mpToHtml(){
  var pr=S.project, ps=mpPeople(pr), sel=mpSel(), vt=mpVt();
  var grp=function(g,t){ var l=ps.filter(function(x){return x.g===g}); return '<div class="mpto"><b>'+t+'</b>'+(l.length?l.map(function(x){ return '<label class="snap"><input type="checkbox" data-to="'+esc(x.e)+'"'+(sel.indexOf(x.e)>=0?' checked':'')+'> '+esc(x.n)+' <span class="help" style="margin:0">'+esc(x.r||x.e)+'</span></label>' }).join(""):'<div class="help" style="margin:0">'+(g==="intern"?'Noch keine Kollegen mit E-Mail. „Kollegen verwalten“ öffnen.':'Externe Beteiligte mit E-Mail trägst du unter Projekt → Beteiligte ein.')+'</div>')+'</div>' };
  return '<h3 style="margin:16px 0 6px">Empfänger</h3><div class="row" style="gap:8px;flex-wrap:wrap"><label class="snap">Verteiler <select id="mpVtSel"><option value="">–</option>'+Object.keys(vt).map(function(k){return '<option>'+esc(k)+'</option>'}).join("")+'</select></label><input type="text" id="mpVtName" placeholder="Name, z. B. Montage-Team" maxlength="40" style="flex:1;min-width:140px"><button type="button" class="small" data-mp="vtsave">Auswahl als Verteiler speichern</button><button type="button" class="small" data-mp="kol">Kollegen verwalten</button></div>'+
    '<div id="mpKol" hidden class="mpkol"><div class="help">Eine Zeile je Kollege: Name; E-Mail (z. B. aus Outlook kopiert). Gilt für alle Projekte.</div><textarea id="mpKolTxt" rows="5" style="width:100%">'+esc(mpKollegen().map(function(k){return k.n+"; "+k.e}).join("\n"))+'</textarea><div class="row"><button type="button" class="small primary" data-mp="kolok">Übernehmen</button></div></div>'+
    '<div class="mptos">'+grp("intern","Intern")+grp("extern","Extern")+'</div>';
}
function mpRender(){
  var m=$("mpModal"); if(!m||m.hidden) return;
  $("mpProj").textContent=S.project||"";
  $("mpBody").innerHTML=mpItemsHtml()+'<h3 style="margin:16px 0 6px">Hinzufügen</h3>'+mpPickHtml()+mpToHtml()+'<h3 style="margin:16px 0 6px">Mail</h3><div class="help" style="white-space:pre-wrap;margin:0;border:1px solid var(--line);border-radius:6px;padding:8px">Betreff: '+esc(mpSubject())+"\n\n"+esc(mpBody(1,1))+'</div>';
  var sb=$("mpSendBox"); sb.innerHTML=(mp.parts||[]).map(function(p,i){ return '<button type="button" class="primary" data-mp="send" data-i="'+i+'">'+(mp.parts.length>1?"Teil "+(i+1)+" senden":"An Outlook senden")+'</button>' }).join("");
  $("mpPrep").disabled=mp.busy; $("mpPrep").textContent=mp.parts?"Neu vorbereiten":"Vorbereiten";
  mpMsgPaint();
}
function mpOpen(){ if(!S.project){ toast("Bitte zuerst ein Projekt wählen."); return } var m=mpEl(); m.hidden=false; mpRender() }

/* ---------- Knöpfe „In Mappe“ und Kopfzeile ---------- */
(function(){
  /* Foto */
  var _om=openModal; openModal=function(p){ _om(p); var b=$("mMp"); if(!b){ b=document.createElement("button"); b.type="button"; b.id="mMp"; b.className="small"; b.style.marginBottom="10px"; b.textContent="In Mappe"; var anchor=$("mLk")||$("mNotes"); anchor.parentNode.insertBefore(b,anchor.nextSibling); b.addEventListener("click",function(){ if(cur) mpAdd("ph",cur.id,"Foto "+cur.loc+" "+mpDe(cur.time)) }) } };
  /* Plan */
  var pb=document.createElement("button"); pb.type="button"; pb.id="pvMp"; pb.className="tool"; pb.textContent="In Mappe";
  var fit=$("pvFit"); if(fit&&fit.parentNode) fit.parentNode.insertBefore(pb,fit);
  pb.addEventListener("click",function(){ var p=pv.plan; if(p) mpAdd("plan",p.id,p.name+(p.stand?" (Stand "+p.stand.split("-").reverse().join(".")+")":"")) });
  /* Notiz */
  var nb=document.createElement("button"); nb.type="button"; nb.id="ntMp"; nb.className="tool"; nb.textContent="In Mappe";
  var tb=document.querySelector("#noteEd .edtools"); if(tb) tb.appendChild(nb);
  nb.addEventListener("click",function(){ var n=nt&&nt.n; if(n) mpAdd("note",n.id,"Notiz "+(n.title||$("ntTitle").value||"ohne Titel")+" "+mpDe(n.time)) });
  /* Kopfzeile (Design 06): „Mappe (n)“ */
  var _vp=v6Pills; v6Pills=function(){ _vp(); var el=$("v6pills"); if(!el) return; var n=S.project?mpList().length:0, b=$("mpPill");
    if(!b){ b=document.createElement("button"); b.type="button"; b.id="mpPill"; b.className="pill"; b.addEventListener("click",mpOpen) }
    b.textContent="Mappe"+(n?" ("+n+")":""); if(b.parentNode!==el) el.appendChild(b) };
  try{ v6Pills() }catch(e){}
})();
