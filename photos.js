"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Fotos: aufnehmen, Liste, Live-Kamera, Foto-Dialog, Drehen (klassisches Skript, gemeinsamer Scope mit den anderen Dateien) */
/* ---------- Fotos aufnehmen und speichern ---------- */
function blobToImage(blob){
  return new Promise(function(res,rej){
    var u=URL.createObjectURL(blob), im=new Image();
    im.onload=function(){URL.revokeObjectURL(u);res(im)};
    im.onerror=function(){URL.revokeObjectURL(u);rej(new Error("Bild nicht lesbar"))};
    im.src=u;
  });
}
function scaledCanvas(img,max){
  var w=img.naturalWidth||img.width, h=img.naturalHeight||img.height, s=Math.min(1,max/Math.max(w,h));
  var c=document.createElement("canvas"); c.width=Math.round(w*s); c.height=Math.round(h*s);
  c.getContext("2d").drawImage(img,0,0,c.width,c.height);
  return c;
}
function canvasBlob(c,q){return new Promise(function(res){c.toBlob(function(b){res(b)},"image/jpeg",q)})}

/* Aufnahmezeit aus den Bilddaten (EXIF DateTimeOriginal), sonst Dateidatum */
function exifZeit(buf){
  var v=new DataView(buf), n=v.byteLength, o=2;
  if(n<12||v.getUint16(0)!==0xFFD8) return 0;
  while(o+10<n){
    var m=v.getUint16(o); if((m&0xFF00)!==0xFF00||m===0xFFDA) return 0;
    if(m===0xFFE1&&v.getUint32(o+4)===0x45786966){
      var t=o+10, le=v.getUint16(t)===0x4949, u16=function(p){ return v.getUint16(p,le) }, u32=function(p){ return v.getUint32(p,le) };
      var find=function(ifd,tag){ var c=u16(ifd); for(var i=0;i<c;i++){ var e=ifd+2+i*12; if(u16(e)===tag) return e } return 0 };
      var x=find(t+u32(t+4),0x8769); if(!x) return 0; var sub=t+u32(x+8), d=find(sub,0x9003)||find(sub,0x9004); if(!d) return 0;
      var s="", a=t+u32(d+8); for(var k=0;k<19;k++) s+=String.fromCharCode(v.getUint8(a+k));
      var r=/^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)$/.exec(s); return r?new Date(+r[1],r[2]-1,+r[3],+r[4],+r[5],+r[6]).getTime():0;
    }
    o+=2+v.getUint16(o+2);
  }
  return 0;
}
function aufnahmeZeit(blob){
  function ok(t){ return t>Date.UTC(2000,0,1)&&t<Date.now()+864e5 }
  return blob.slice(0,262144).arrayBuffer().then(function(b){ var t=0; try{ t=exifZeit(b) }catch(e){} return ok(t)?t:ok(blob.lastModified)?blob.lastModified:Date.now() },function(){ return Date.now() });
}
function addBlob(blob,note,opts){
  return Promise.all([blobToImage(blob),aufnahmeZeit(blob)]).then(function(both){
    var img=both[0], taken=both[1];
    var big=scaledCanvas(img,MAX_SIDE), small=scaledCanvas(img,360);
    return canvasBlob(big,0.88).then(function(jpg){
      var d=new Date(), loc=(opts&&opts.loc)||S.loc, n=S.photos.filter(function(x){return x.project===S.project&&x.loc===loc}).length+1;
      var p={
        id:Date.now().toString(36)+Math.random().toString(36).slice(2,8),
        project:S.project, loc:loc, time:taken, added:d.getTime(),
        base:stamp(d)+"_"+pad(n,3), note:note||"", dims:[], dimScale:1, rev:1,
        blob:jpg, annBlob:null, thumb:small.toDataURL("image/jpeg",0.7), thumbAnn:null,
        up:{jpg:false,ann:false,json:false}, fail:null
      };
      if(opts&&opts.pin) p.pin=opts.pin;
      if(opts&&opts.tilt) p.tilt=opts.tilt;
      S.photos.push(p);
      if(d.getTime()-taken>864e5) toast("Aufnahmedatum "+new Date(taken).toLocaleDateString("de-DE")+" übernommen.");
      if(p.pin) pnAttach(p);
      if(typeof ztOffer==="function") try{ ztOffer(p.project,"Foto") }catch(e){}
      renderAll();
      return savePhoto(p).then(function(){pump()});
    });
  });
}
function addFiles(files,noteText,opts){
  var arr=Array.prototype.slice.call(files||[]);
  if(!arr.length) return;
  var note=(noteText!==undefined?noteText:$("note").value.trim());
  if(noteText===undefined && note) $("note").value="";
  return arr.reduce(function(ch,f){
    return ch.then(function(){return addBlob(f,note,opts)}).catch(function(){toast("Ein Foto konnte nicht gelesen werden.")});
  },Promise.resolve());
}

/* ---------- Anzeige ---------- */
function countAt(project,loc){return S.photos.filter(function(p){return p.project===project&&p.loc===loc}).length}
function partsOf(p){var a=["jpg"]; if(p.annBlob) a.push("ann"); a.push("json"); return a}
function pendingParts(p){return partsOf(p).filter(function(k){return !p.up[k]})}
function photoState(p){
  if(S.current===p.id) return "p";
  if(p.fail) return "f";
  return pendingParts(p).length ? "w" : "u";
}
function online(){return !S.simOffline && navigator.onLine!==false}

function renderProjects(){
  $("projBtn").textContent=S.project||"Projekt wählen";
}
function chipHtml(l){
  return '<button type="button" class="chip" aria-pressed="'+(l===S.loc)+'" data-loc="'+esc(l)+'">'+esc(l)+' <span class="n">'+countAt(S.project,l)+'</span></button>';
}
function renderChips(){
  $("chips").innerHTML=allLocs().map(chipHtml).join("")+'<button type="button" class="chip plus" id="plusLoc">+ Eigene</button>';
  $("target").textContent="Team: "+(S.plist.indexOf(S.project)>=0?S.project:safeName(S.project))+"/02 Fotos/"+safeName(S.loc)+"/";
  if(!$("live").hidden) renderLive();
}
function renderStatus(){
  var on=online();
  $("netPill").className="pill "+(on?"on":"off");
  $("netText").textContent=on?"Online":"Offline";
  $("netToggle").textContent=S.simOffline?"Wieder online":"Offline testen";
  var wait=extraPending().n,done=0,fail=extraFails();
  S.photos.forEach(function(p){var st=photoState(p); if(st==="u")done++; else if(st==="f")fail++; else wait++;});
  S.notes.forEach(function(n){
    if(n.deleted||!n.ready) return;
    var pend=!noteAllUp(n);
    if(n.fail)fail++; else if(pend)wait++; else done++;
  });
  $("queueText").textContent=wait+" warten auf Upload · "+done+" hochgeladen"+(fail?" · "+fail+" mit Fehler":"")+(wait?" · App geöffnet lassen":"");
  $("retryBtn").hidden=!(fail||S.authFail);
  var al="";
  if(!getCfg()) al+='<div class="alert sn-upl">Upload ist noch nicht eingerichtet. Öffne „Einstellungen“ und trage Adresse und Schlüssel ein. Bis dahin bleiben die Fotos auf dem Gerät.</div>';
  if(S.authFail) al+='<div class="alert bad">Der Schlüssel wurde abgelehnt (401). Prüfe Adresse und Schlüssel in den Einstellungen.</div>';
  if(fail) al+='<div class="alert bad">'+fail+' Foto(s) oder Notiz(en) wurden vom Flow abgelehnt. Tippe auf ein Foto oder eine Notiz mit Fehler für Details.</div>';
  if(S.noDb) al+='<div class="alert">Dauerhaftes Speichern ist in diesem Browser nicht verfügbar (privater Modus?). Fotos gehen verloren, wenn du die Seite schließt.</div>';
  var un=unsynced();
  var unR=un.n-(un.drafts||0);
  if(unR>0&&un.realOldest&&Date.now()-un.realOldest>864e5) al+='<div class="alert bad">'+unR+' Foto(s) oder Notiz(en) liegen seit über einem Tag nur auf diesem Gerät. Öffne die App mit Netz und prüfe die Verbindung. Zusätzlich kannst du in den Einstellungen eine Sicherung (ZIP) erstellen.</div>';
  if(un.drafts&&un.draftOldest&&Date.now()-un.draftOldest>864e5) al+='<div class="alert">'+un.drafts+' Notiz(en) sind noch Entwurf und werden erst nach „Fertig“ hochgeladen. Öffne die Notiz und tippe auf „Fertig“ (oder lösche sie). Tippe oben auf „Uploads“ für die Liste.</div>';
  if(un.n&&S.persisted===false) al+='<div class="alert">Der Browser hat dauerhaften Speicher nicht zugesagt. Nicht hochgeladene Daten könnten bei knappem Speicher gelöscht werden.</div>';
  if(S.updateReady) al+='<div class="alert">Neue Version der App verfügbar. <button class="small" id="reloadBtn" type="button">Jetzt neu laden</button></div>';
  $("alerts").innerHTML=al;
}
/* Filter der Fotosammlung (nur Anzeige, ändert keine Daten) */
var flt={loc:"",t:"",s:"",q:""};
function fltDays(v){ return v==="1"?1:v==="7"?7:v==="30"?30:0 }
function fltPass(p){
  if(flt.loc&&p.loc!==flt.loc) return false;
  var d=fltDays(flt.t); if(d){ var c=new Date(); c.setHours(0,0,0,0); c.setDate(c.getDate()-(d-1)); if(p.time<c.getTime()) return false }
  if(flt.s==="w"&&photoState(p)==="u") return false;
  if(flt.s==="u"&&photoState(p)!=="u") return false;
  if(flt.s==="n"&&!p.note) return false;
  if(flt.s==="m"&&!dimCount(p)) return false;
  if(flt.s==="p"&&!p.pin) return false;
  if(flt.q){ var h=((p.note||"")+" "+p.loc+" "+(p.pin?p.pin.label+" "+p.pin.planName:"")).toLowerCase(); if(!flt.q.toLowerCase().split(/\s+/).every(function(t){ return h.indexOf(t)>=0 })) return false }
  return true;
}
function fltBar(mine){
  var e=$("listFilter"); if(!e) return;
  if(mine.length<2){ e.innerHTML=""; e.removeAttribute("data-sig"); return }
  var locs=allLocs().filter(function(l){return mine.some(function(p){return p.loc===l})}), sig=locs.join("|")+"#"+flt.loc;
  if(e.getAttribute("data-sig")===sig) return; e.setAttribute("data-sig",sig);
  function opt(v,t,cur){ return '<option value="'+esc(v)+'"'+(v===cur?" selected":"")+'>'+esc(t)+'</option>' }
  e.innerHTML='<div class="row" style="gap:6px;flex-wrap:wrap;margin:0 0 8px"><select id="flLoc" aria-label="Verortung filtern" style="flex:1;min-width:120px">'+opt("","Alle Orte",flt.loc)+locs.map(function(l){return opt(l,l,flt.loc)}).join("")+'</select>'
   +'<select id="flT" aria-label="Zeitraum" style="flex:1;min-width:110px">'+[["","Alle Zeiten"],["1","Heute"],["7","7 Tage"],["30","30 Tage"]].map(function(a){return opt(a[0],a[1],flt.t)}).join("")+'</select>'
   +'<select id="flS" aria-label="Art" style="flex:1;min-width:120px">'+[["","Alle Fotos"],["w","Noch nicht im Team"],["u","Im Team"],["n","Mit Notiz"],["m","Mit Maß"],["p","An Plan-Pin"]].map(function(a){return opt(a[0],a[1],flt.s)}).join("")+'</select>'
   +'<input type="search" id="flQ" placeholder="Suchen …" aria-label="Fotos durchsuchen" value="'+esc(flt.q)+'" autocomplete="off" style="flex:2;min-width:120px"></div><div class="help" id="flInfo" style="margin:0 0 8px"></div>';
}
document.addEventListener("input",function(ev){ if(ev.target.id==="flQ"){ flt.q=ev.target.value.trim(); renderList() } });
document.addEventListener("change",function(ev){ var i=ev.target.id; if(i==="flLoc"){ flt.loc=ev.target.value; $("listFilter").removeAttribute("data-sig"); renderList() } else if(i==="flT"){ flt.t=ev.target.value; renderList() } else if(i==="flS"){ flt.s=ev.target.value; renderList() } });
function phTile(p){
  var st=photoState(p), b=st==="u"?(p.vk&&p.vk.jpg?'<span class="badge u">im Team</span>':'<span class="badge w" title="Der Flow hat die Datei angenommen, ob sie in Teams liegt, ist nicht geprüft.">gesendet</span>'):st==="p"?'<span class="badge p">lädt…</span>':st==="f"?'<span class="badge f">Fehler</span>':'<span class="badge w">wartet</span>';
  var parts=[]; if(p.note) parts.push("Notiz"); var dc=dimCount(p); if(dc) parts.push(dc+" Maß"+(dc>1?"e":"")); var lcn=(p.loupes||[]).length; if(lcn) parts.push(lcn+" Lupe"+(lcn>1?"n":"")); if((p.strokes||[]).length) parts.push("Zeichnung");
  var nb=parts.length?'<span class="nb">'+parts.join(" · ")+'</span>':'';
  return '<button type="button" class="ph" data-id="'+p.id+'" title="'+esc(p.note||p.base)+'"><img alt="'+esc(p.base)+'" src="'+(p.thumbAnn||p.thumb)+'">'+nb+b+'<span class="v6cap">'+esc(p.note||p.loc)+'</span></button>';
}
function renderList(){
  var all=S.photos.filter(function(p){return p.project===S.project}), mine=all;
  var rm=(typeof v6Room==="function")?v6Room():"";   /* Design 06, Ansicht „Dieser Raum“: nur die gewählte Verortung */
  fltBar(all);
  if(rm){
    mine=all.filter(function(p){return p.loc===rm}).slice().sort(function(a,b){return seq(b)-seq(a)});
    $("list").innerHTML=v6Head(rm,mine.length)+'<div class="photos">'+mine.map(phTile).join("")+'<label class="v6addtile" for="cam">Foto hinzufügen</label></div>'+(mine.length?"":'<div class="empty">Noch kein Foto in „'+esc(rm)+'“. Tippe auf „Foto hinzufügen“ oder „Foto aufnehmen“.</div>');
    return;
  }
  if(all.length>=2){ mine=all.filter(fltPass); var fi=$("flInfo"); if(fi) fi.textContent=(mine.length===all.length?"":mine.length+" von "+all.length+" Fotos angezeigt.") }
  else if(all.length) { /* kein Filter bei 1 Foto */ }
  var hd=(typeof v6Head==="function"&&typeof v6on==="function"&&v6on())?v6Head("",mine.length):"";
  if(!all.length){$("list").innerHTML=hd+'<div class="empty">Noch keine Fotos in diesem Projekt. Wähle eine Verortung und tippe auf „Foto“ oder „Live-Kamera“.</div>';return}
  if(!mine.length){$("list").innerHTML=hd+'<div class="empty">Kein Foto passt zu diesem Filter.</div>';return}
  var order=allLocs().filter(function(l){return mine.some(function(p){return p.loc===l})});
  order.sort(function(a,b){return (b===S.loc)-(a===S.loc)});
  $("list").innerHTML=hd+order.map(function(l){
    var items=mine.filter(function(p){return p.loc===l}).slice().sort(function(a,b){return seq(b)-seq(a)});
    return '<div><div class="gh">'+esc(l)+'<span>'+items.length+' Fotos</span></div><div class="photos">'+items.map(phTile).join("")+'</div></div>';
  }).join("");
}
function renderAll(){if(typeof pjWhoRefresh==="function") pjWhoRefresh();renderProjects();renderChips();renderStatus();renderList();tkBar()}

/* ---------- Live-Kamera ---------- */
var live={stream:null,count:0};
function renderLive(){
  $("liveChips").innerHTML=allLocs().map(chipHtml).join("");
  $("liveCount").textContent=live.count+" Foto"+(live.count===1?"":"s");
}
function openLive(){
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){toast("Live-Kamera wird hier nicht unterstützt. Nutze „Foto“.");return}
  navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"},width:{ideal:4096},height:{ideal:2160}},audio:false}).then(function(s){
    live.stream=s; live.count=0;
    var v=$("liveVideo"); v.srcObject=s;
    $("live").hidden=false; renderLive();
    var pl=v.play(); if(pl&&pl.catch) pl.catch(function(){});
  }).catch(function(e){toast("Kamera nicht verfügbar ("+(e&&e.name||"Fehler")+"). Nutze „Foto“.")});
}
function closeLive(){
  if(live.stream){live.stream.getTracks().forEach(function(t){t.stop()});live.stream=null}
  $("liveVideo").srcObject=null; $("live").hidden=true; renderChips(); renderList();
}
function shoot(){
  var v=$("liveVideo"); if(!v.videoWidth) return;
  var c=document.createElement("canvas"); c.width=v.videoWidth; c.height=v.videoHeight;
  c.getContext("2d").drawImage(v,0,0);
  if(typeof kamEnhance==="function") kamEnhance(c);
  var f=$("flash"); f.classList.add("on"); setTimeout(function(){f.classList.remove("on")},120);
  var note=$("note").value.trim(); if(note) $("note").value="";
  var tl=(window.kamTilt&&Date.now()-window.kamTilt.t<1500)?{r:Math.round(window.kamTilt.r*10)/10,p:Math.round(window.kamTilt.p*10)/10}:null;
  canvasBlob(c,0.92).then(function(b){live.count++;renderLive();return addBlob(b,note,tl?{tilt:tl}:undefined)});
}

/* ---------- Foto-Detail ---------- */
var cur=null, curUrl=null;
function openModal(p){
  cur=p; if(curUrl) URL.revokeObjectURL(curUrl);
  curUrl=URL.createObjectURL(p.annBlob||p.blob);
  $("mImg").src=curUrl; $("mImg").alt=p.base;
  var st=photoState(p);
  $("mMeta").textContent=p.loc+" · "+jname(p)+" · "+(st==="u"?(p.vk&&p.vk.jpg?"in Teams bestätigt":"gesendet, nicht geprüft"):st==="f"?"Fehler: "+(p.fail&&p.fail.msg||""):"wartet auf Upload")+(p.pin?" · Plan „"+p.pin.planName+"“, Pin „"+p.pin.label+"“":"");
  $("mNote").value=p.note||"";
  $("mLoc").innerHTML=allLocs().map(function(l){return '<option'+(l===p.loc?' selected':'')+'>'+esc(l)+'</option>'}).join("");
  $("mDel").textContent="Löschen"; $("mDel").setAttribute("data-sure","");
  $("mDelTeam").textContent="Auch aus Teams löschen"; $("mDelTeam").setAttribute("data-sure",""); $("mDelTeam").hidden=!(p.vk&&p.vk.jpg&&S.plist.indexOf(p.project)>=0);
  updateMoveBtns(p); renderModalNotes(p);
  showDimList(p); $("modal").hidden=false;
}
function closeModal(){
  dictStop();
  $("modal").hidden=true; cur=null;
  if(curUrl){URL.revokeObjectURL(curUrl);curUrl=null}
  pnResume();
}
function bumpRev(p){
  if(p.up.json||p.up.ann){ p.rev=(p.rev||1)+1; p.up.json=false; p.up.ann=false; }
  p.fail=null;
}
function saveModal(){
  if(!cur) return;
  var v=$("mNote").value.trim();
  if(v!==(cur.note||"")){ cur.note=v; bumpRev(cur); }
  var nl=$("mLoc").value;
  if(nl && nl!==cur.loc){ if(typeof fmMove==="function") fmMove(cur,nl); cur.loc=nl; cur.up={jpg:false,ann:false,json:false}; cur.vk={}; cur.vchk=false; cur.fail=null; }
  savePhoto(cur).then(function(){closeModal();renderStatus();renderList();pump()});
}
function deleteCur(){
  if(!cur) return;
  var b=$("mDel");
  var p=cur, id=p.id;
  if(typeof ptSnap==="function") ptSnap("photo",p);
  p.deleted=true;   // verhindert, dass ein laufender Upload das Foto wieder speichert
  if(p.base){ try{ var tb=store.get("bf_tpdel",{}); tb[p.project+"|"+p.loc+"|"+p.base]=Date.now(); store.set("bf_tpdel",tb) }catch(e){} }   // nur hier gelöscht: Abgleich holt es nicht aus Teams zurück
  S.photos=S.photos.filter(function(x){return x.id!==id});
  removePhoto(id).then(function(){closeModal();renderAll(); if(typeof ptUndo==="function") ptUndo("Foto gelöscht (nur auf diesem Gerät)",function(){ ptRestore("photo:"+id) })});
}
function deleteTeam(){
  if(!cur) return;
  var b=$("mDelTeam"), p=cur;
  if(b.getAttribute("data-sure")!=="1"){ b.setAttribute("data-sure","1"); b.textContent="Ja, aus Teams und von allen Geräten löschen"; toast("Das Foto geht in den SharePoint-Papierkorb und verschwindet auf allen Geräten. Tippe noch einmal zum Bestätigen."); return; }
  if(!online()){ toast("Zum Löschen in Teams brauchst du Netz."); return; }
  b.disabled=true; b.textContent="Lösche in Teams …";
  var pr=p.project, loc=p.loc, base=p.base;
  vrList(pr,loc,"").then(function(files){
    if(files===null) files=[];
    var names=files.map(function(f){return f.name}).filter(function(n){ return n.indexOf(base)===0&&/^(_bemasst(_r\d+)?)?\.(jpg|json)$/i.test(n.slice(base.length)) });
    var i=0, bad="";
    function next(){
      if(i>=names.length||bad) return Promise.resolve();
      var n=names[i++];
      return remCall({action:"delete",project:projForFlow(pr),location:safeName(loc),filename:n}).then(function(){},function(e){ if(!(e&&e.code===404)) bad=(e&&e.message)||"Fehler" }).then(next);
    }
    return next().then(function(){ return bad });
  }).then(function(bad){
    b.disabled=false;
    if(bad){ b.textContent="Auch aus Teams löschen"; b.setAttribute("data-sure",""); toast("Löschen in Teams nicht möglich: "+bad+" Prüfe, ob der Flow „Baufoto-Projektliste“ die Aktion „delete“ kann."); return; }
    p.deleted=true; S.photos=S.photos.filter(function(x){return x.id!==p.id});
    removePhoto(p.id).then(function(){ closeModal(); renderAll(); toast("Foto in Teams gelöscht (Papierkorb). Andere Geräte entfernen es beim nächsten Abgleich."); if(typeof tpSync==="function") tpSync(true) });
  });
}
function locItems(p){return S.photos.filter(function(x){return x.project===p.project&&x.loc===p.loc}).sort(function(a,b){return seq(b)-seq(a)})}
function updateMoveBtns(p){
  var it=locItems(p), i=it.indexOf(p);
  $("mFwd").disabled=!(i>0); $("mBack").disabled=!(i>=0&&i<it.length-1);
}
function movePhoto(dir){
  var p=cur; if(!p) return;
  var it=locItems(p), i=it.indexOf(p), j=i+dir;
  if(i<0||j<0||j>=it.length) return;
  var q=it[j], sa=seq(p), sb=seq(q);
  p.ord=sb; q.ord=sa;
  Promise.all([savePhoto(p),savePhoto(q)]).then(function(){renderList();updateMoveBtns(p)});
}
$("mFwd").addEventListener("click",function(){movePhoto(-1)});
$("mBack").addEventListener("click",function(){movePhoto(1)});

/* ---------- Drehen ---------- */
function rotatePhoto(dir){
  var p=cur; if(!p) return;
  $("mRotL").disabled=$("mRotR").disabled=true;
  blobToImage(p.blob).then(function(img){
    var c=document.createElement("canvas"); c.width=img.naturalHeight; c.height=img.naturalWidth;
    var x=c.getContext("2d"); x.translate(dir>0?c.width:0,dir>0?0:c.height); x.rotate(dir*Math.PI/2); x.drawImage(img,0,0);
    return canvasBlob(c,0.9).then(function(nb){
      p.blob=nb;
      return blobToImage(nb).then(function(ni){
        p.thumb=scaledCanvas(ni,360).toDataURL("image/jpeg",0.7);
        (p.dims||[]).forEach(function(d){
          var a=dir>0?[1-d.y1,d.x1]:[d.y1,1-d.x1], b=dir>0?[1-d.y2,d.x2]:[d.y2,1-d.x2];
          d.x1=a[0];d.y1=a[1];d.x2=b[0];d.y2=b[1];
        });
        (p.strokes||[]).forEach(function(st){
          var a=img.naturalWidth/img.naturalHeight; st.w=st.w*a;
          st.p=st.p.map(function(q){return dir>0?[1-q[1],q[0]]:[q[1],1-q[0]]});
        });
        if(p.ext){ var e=p.ext; p.ext=dir>0?[e[3],e[0],e[1],e[2]]:[e[1],e[2],e[3],e[0]]; }
        (p.loupes||[]).forEach(function(l){
          var r=dir>0?{rx:1-(l.ry+l.rh),ry:l.rx,rw:l.rh,rh:l.rw,px:1-l.py,py:l.px}:{rx:l.ry,ry:1-(l.rx+l.rw),rw:l.rh,rh:l.rw,px:l.py,py:1-l.px};
          l.rx=r.rx;l.ry=r.ry;l.rw=r.rw;l.rh=r.rh;l.px=r.px;l.py=r.py;
        });
        if(p.annBlob){
          var big=compositeCanvas(ni,p.dims,extOn(p.ext)?Math.round(MAX_SIDE*1.4):MAX_SIDE,p.dimScale||1,p.loupes,p.ext,p.strokes), sm=compositeCanvas(ni,p.dims,360,p.dimScale||1,p.loupes,p.ext,p.strokes);
          p.thumbAnn=sm.toDataURL("image/jpeg",0.7);
          return canvasBlob(big,0.9).then(function(ab){p.annBlob=ab});
        }
      });
    });
  }).then(function(){
    if(p.up.jpg){p.jrev=(p.jrev||1)+1;p.up.jpg=false}
    p.up.ann=false; bumpRev(p); p.up.json=false;
    return savePhoto(p);
  }).then(function(){
    if(curUrl)URL.revokeObjectURL(curUrl); curUrl=URL.createObjectURL(p.annBlob||p.blob); $("mImg").src=curUrl;
    openModalMeta(p); renderStatus(); renderList(); pump();
  }).catch(function(){toast("Drehen ist fehlgeschlagen.")}).then(function(){$("mRotL").disabled=$("mRotR").disabled=false});
}
function openModalMeta(p){
  var st=photoState(p);
  $("mMeta").textContent=p.loc+" · "+jname(p)+" · "+(st==="u"?(p.vk&&p.vk.jpg?"in Teams bestätigt":"gesendet, nicht geprüft"):st==="f"?"Fehler: "+(p.fail&&p.fail.msg||""):"wartet auf Upload")+(p.pin?" · Plan „"+p.pin.planName+"“, Pin „"+p.pin.label+"“":"");
}
$("mRotL").addEventListener("click",function(){rotatePhoto(-1)});
$("mRotR").addEventListener("click",function(){rotatePhoto(1)});


/* ---------- Notizen zu einem Foto ---------- */
function renderModalNotes(p){
  var box=$("mNotes"); if(!box) return;
  var ns=S.notes.filter(function(n){return !n.deleted&&n.photoId===p.id});
  box.innerHTML=ns.map(function(n){return '<button type="button" class="small" data-nid="'+n.id+'">Notiz: '+esc(n.title||"Ohne Titel")+'</button>'}).join("")+'<button type="button" class="small" id="mNoteNew">+ Notiz zu diesem Foto</button>';
}
function refreshModalNotes(){ if(cur&&!$("modal").hidden) renderModalNotes(cur) }
$("mNotes").addEventListener("click",function(e){
  var b=e.target.closest("button"); if(!b||!cur) return;
  if(b.id==="mNoteNew"){ newNote(cur.loc,cur.id); return }
  var n=S.notes.filter(function(x){return x.id===b.getAttribute("data-nid")})[0]; if(n) openNote(n);
});

/* ---------- Reihenfolge per Ziehen (Foto gedrückt halten und verschieben) ---------- */
var pdrag=null, suppressClick=false;
function photoById(id){return S.photos.filter(function(x){return x.id===id})[0]}
function pdStart(){
  if(!pdrag||pdrag.active) return;
  pdrag.active=true;
  var b=pdrag.el, r=b.getBoundingClientRect(), g=b.cloneNode(true);
  g.className+=" ghost"; g.style.width=r.width+"px"; g.style.height=r.height+"px"; g.style.left=r.left+"px"; g.style.top=r.top+"px";
  document.body.appendChild(g); pdrag.ghost=g; pdrag.dx=pdrag.x-r.left; pdrag.dy=pdrag.y-r.top; b.classList.add("dragging");
  try{b.setPointerCapture(pdrag.pid)}catch(e){}
  if(navigator.vibrate) try{navigator.vibrate(15)}catch(e){}
}
function pdTarget(x,y){
  var g=pdrag.ghost; g.style.display="none"; var el=document.elementFromPoint(x,y); g.style.display="";
  var t=el&&el.closest?el.closest(".ph"):null; if(!t||t.getAttribute("data-id")===pdrag.id) return null;
  var a=photoById(pdrag.id), c=photoById(t.getAttribute("data-id"));
  return (a&&c&&a.project===c.project&&a.loc===c.loc)?t:null;
}
function pdEnd(drop){
  if(!pdrag) return;
  clearTimeout(pdrag.timer);
  var d=pdrag; pdrag=null;
  if(!d.active) return;
  if(d.ghost) d.ghost.remove();
  d.el.classList.remove("dragging");
  var hl=document.querySelector(".ph.droptarget"); if(hl) hl.classList.remove("droptarget");
  suppressClick=true; setTimeout(function(){suppressClick=false},400);
  if(drop&&d.target) reorderTo(d.id,d.target);
}
function reorderTo(dragId,targetId){
  var a=photoById(dragId), t=photoById(targetId); if(!a||!t) return;
  var it=locItems(a), i=it.indexOf(a), j=it.indexOf(t); if(i<0||j<0||i===j) return;
  var seqs=it.map(seq); it.splice(i,1); it.splice(j,0,a);
  var changed=[]; it.forEach(function(q,k){ if(seq(q)!==seqs[k]){ q.ord=seqs[k]; changed.push(q); } });
  Promise.all(changed.map(savePhoto)).then(renderList);
}
$("list").addEventListener("pointerdown",function(e){
  var b=e.target.closest&&e.target.closest(".ph"); if(!b||(e.pointerType==="mouse"&&e.button!==0)) return;
  pdrag={id:b.getAttribute("data-id"),el:b,x:e.clientX,y:e.clientY,pid:e.pointerId,type:e.pointerType,active:false,ghost:null,target:null,timer:null};
  if(e.pointerType!=="mouse") pdrag.timer=setTimeout(pdStart,380);
});
document.addEventListener("pointermove",function(e){
  if(!pdrag||e.pointerId!==pdrag.pid) return;
  if(!pdrag.active){
    if(Math.hypot(e.clientX-pdrag.x,e.clientY-pdrag.y)>8){ if(pdrag.type==="mouse") pdStart(); else { clearTimeout(pdrag.timer); pdrag=null; } }
    return;
  }
  e.preventDefault();
  pdrag.ghost.style.left=(e.clientX-pdrag.dx)+"px"; pdrag.ghost.style.top=(e.clientY-pdrag.dy)+"px";
  var t=pdTarget(e.clientX,e.clientY), old=document.querySelector(".ph.droptarget");
  if(old&&old!==t) old.classList.remove("droptarget");
  if(t){t.classList.add("droptarget"); pdrag.target=t.getAttribute("data-id")} else pdrag.target=null;
  if(e.clientY<90) window.scrollBy(0,-12); else if(e.clientY>window.innerHeight-170) window.scrollBy(0,12);
});
document.addEventListener("pointerup",function(e){ if(pdrag&&e.pointerId===pdrag.pid) pdEnd(true) });
document.addEventListener("pointercancel",function(e){ if(pdrag&&e.pointerId===pdrag.pid) pdEnd(false) });
document.addEventListener("touchmove",function(e){ if(pdrag&&pdrag.active&&e.cancelable) e.preventDefault() },{passive:false});
$("list").addEventListener("contextmenu",function(e){ if(e.target.closest&&e.target.closest(".ph")) e.preventDefault() });
