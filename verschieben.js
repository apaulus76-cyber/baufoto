"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Fotos und Dokumente in ein anderes Projekt (auch eines anderen Kunden) verschieben und aus der App weiterleiten (Mail, WhatsApp, Teams …).
   VERSCHIEBEN
   - Fotos: In der Fotogalerie „Auswählen“, Fotos antippen, „Anderes Projekt“. Das Foto (mit Notiz und Vermaßung) gehört danach zum neuen Projekt und wird dort in Teams abgelegt.
     Die alte Kopie im Teams-Ordner des alten Projekts wird erst gelöscht, wenn das Foto im neuen Projekt in Teams bestätigt ist (Wiederholung alle 60 Sekunden, bis zu 14 Tage).
   - Dokumente: Unter „Dokumente“ den Knopf „Auswählen“, Dokumente antippen, „Anderes Projekt“. Der Eintrag wandert mit Seiten und Original ins neue Projekt;
     Original und Anhang im alten Teams-Ordner werden danach aus dem alten Projekt entfernt, sobald das neue Projekt sie hat. Pläne bleiben, wo sie sind.
   - Vor jedem Verschieben fragt die App mit Quelle und Ziel nach. Zielprojekt muss in der Projektliste stehen.
   WEITERLEITEN
   - „Teilen“ öffnet das Teilen-Blatt des Geräts (Mail, Outlook, WhatsApp, Teams, AirDrop …) mit den ausgewählten Fotos oder Dokumenten als Dateien.
     Wo das Gerät kein Teilen kann (z. B. PC), werden die Dateien geladen, dann zieht man sie in die Mail.
   Schalter: store bf_vsoff = true. */
(function(){
  if(store.get("bf_vsoff",false)===true) return;
  var $=function(i){ return document.getElementById(i) };
  var V={docOn:false,sel:{},busy:false,dbusy:false};
  function arr(k){ var q=store.get(k,[]); return Array.isArray(q)?q:[] }
  function plist(cur){ return (S.plist||[]).filter(function(n){ return n&&n!==cur }).slice().sort(function(a,b){ return a.localeCompare(b,"de") }) }

  /* ---------- Zielprojekt wählen und bestätigen ---------- */
  function closeDlg(){ var d=$("vsDlg"); if(d) d.remove() }
  function pick(o){
    closeDlg(); var d=document.createElement("div"); d.id="vsDlg"; d.className="vs-dlg"; d.setAttribute("role","dialog"); d.setAttribute("aria-modal","true");
    var list=plist(o.cur);
    function listHtml(q){ q=String(q||"").toLowerCase(); var l=list.filter(function(n){ return !q||n.toLowerCase().indexOf(q)>=0 });
      return l.length?l.map(function(n){ return '<button type="button" class="vs-it" data-p="'+esc(n)+'">'+esc(n)+'</button>' }).join(""):'<div class="vs-none">Kein Projekt gefunden.</div>' }
    d.innerHTML='<div class="vs-box"><h3>'+esc(o.title)+'</h3><div class="vs-sub">Quelle: <b>'+esc(o.cur)+'</b></div>'
      +'<input type="search" id="vsQ" placeholder="Zielprojekt suchen …" autocomplete="off" style="width:100%;min-height:44px;font:inherit;margin:8px 0"><div class="vs-list" id="vsL">'+listHtml("")+'</div>'
      +'<div class="vs-acts"><button type="button" data-vs="no">Abbrechen</button></div></div>';
    document.body.appendChild(d);
    var q=d.querySelector("#vsQ"); q.addEventListener("input",function(){ d.querySelector("#vsL").innerHTML=listHtml(q.value) });
    d.addEventListener("click",function(e){
      if(e.target===d){ closeDlg(); return }
      var no=e.target.closest("[data-vs=no]"); if(no){ closeDlg(); return }
      var it=e.target.closest(".vs-it"); if(it){ var p=it.getAttribute("data-p");
        d.querySelector(".vs-box").innerHTML='<h3>Wirklich verschieben?</h3><p class="vs-conf">'+esc(o.what)+'</p><p class="vs-conf">von <b>'+esc(o.cur)+'</b><br>nach <b>'+esc(p)+'</b></p><p class="vs-sub">'+esc(o.note)+'</p>'
          +'<div class="vs-acts"><button type="button" class="vs-go" data-vs="go" data-p="'+esc(p)+'">Verschieben</button><button type="button" data-vs="no">Abbrechen</button></div>'; return }
      var go=e.target.closest("[data-vs=go]"); if(go){ var tp=go.getAttribute("data-p"); closeDlg(); o.ok(tp) }
    });
  }

  /* ---------- Fotos ---------- */
  function movePhotos(ps,npr){
    var n=0, jobs=[];
    ps.forEach(function(p){
      if(!p||p.project===npr) return; var sent=!!((p.up&&p.up.jpg)||(p.vk&&p.vk.jpg));
      if(p.base){ fmTomb(p.project,p.loc,p.base,true); fmTomb(npr,p.loc,p.base,false) }
      if(sent&&p.base){ var q=arr("bf_pjmove"); q.push({pr:p.project,from:p.loc,base:p.base,npr:npr,to:p.loc,t:Date.now(),nt:0}); store.set("bf_pjmove",q) }
      p.project=npr; p.up={jpg:false,ann:false,json:false}; p.vk={}; p.vchk=false; p.fail=null; n++; jobs.push(savePhoto(p));
    });
    return Promise.all(jobs).then(function(){ try{ renderAll() }catch(e){} try{ pump() }catch(e){} setTimeout(pumpPhotos,4000); return n });
  }
  window.vsPhotosMove=function(ps){
    ps=(ps||[]).filter(function(p){ return p&&!p.deleted }); if(!ps.length) return;
    var cur=ps[0].project;
    pick({title:ps.length+" Foto"+(ps.length===1?"":"s")+" in ein anderes Projekt verschieben",cur:cur,what:ps.length+" Foto"+(ps.length===1?"":"s")+" mit Notizen und Vermaßung",
      note:"Die Fotos liegen danach nur noch im Zielprojekt. Die alte Kopie im Teams-Ordner von „"+cur+"“ wird gelöscht, sobald die Fotos im neuen Projekt in Teams angekommen sind.",
      ok:function(npr){ movePhotos(ps,npr).then(function(n){ try{ if(typeof mfStop==="function") mfStop() }catch(e){} toast(n+" Foto"+(n===1?"":"s")+" nach „"+npr+"“ verschoben. Die Übertragung läuft im Hintergrund.") }) }});
  };
  function pumpPhotos(){
    if(V.busy||!online()) return; var q=arr("bf_pjmove"); if(!q.length) return;
    var now=Date.now(), e=null, i; for(i=0;i<q.length;i++){ if((q[i].nt||0)<=now){ e=q[i]; break } } if(!e) return;
    function drop(){ store.set("bf_pjmove",arr("bf_pjmove").filter(function(x){ return !(x.pr===e.pr&&x.from===e.from&&x.base===e.base&&x.npr===e.npr) })) }
    var p=S.photos.filter(function(x){ return x.project===e.npr&&x.base===e.base&&!x.deleted })[0];
    if(!p||now-e.t>14*86400000){ drop(); return }
    if((S.plist||[]).indexOf(e.pr)<0||(S.plist||[]).indexOf(e.npr)<0||pendingParts(p).length||!(p.vk&&p.vk.jpg)) return;   /* erst wenn das Foto im neuen Projekt in Teams bestätigt ist */
    V.busy=true;
    remCall({action:"files",project:projForFlow(e.pr),location:safeName(e.from)}).then(function(j){
      var names=fmNames((j&&j.files)||[],e.base), k=0;
      function next(){ if(k>=names.length) return Promise.resolve(); var n=names[k++]; return remCall({action:"delete",project:projForFlow(e.pr),location:safeName(e.from),filename:n}).then(function(){},function(er){ if(!(er&&er.code===404)) throw er }).then(next) }
      return next();
    },function(er){ if(er&&er.code===404) return; throw er }).then(function(){ drop() },function(){
      var qq=arr("bf_pjmove"); qq.forEach(function(x){ if(x.pr===e.pr&&x.from===e.from&&x.base===e.base&&x.npr===e.npr) x.nt=Date.now()+60000 }); store.set("bf_pjmove",qq);
    }).then(function(){ V.busy=false });
  }

  /* ---------- Teilen ---------- */
  function shareFiles(files,title,note){
    if(!files.length){ toast("Nichts zum Teilen."); return Promise.resolve() }
    if(navigator.canShare&&navigator.share&&navigator.canShare({files:files})){
      return navigator.share({files:files,title:title||"BauLog"}).catch(function(e){ if(e&&e.name==="AbortError") return; throw e });
    }
    return files.reduce(function(ch,f){ return ch.then(function(){ return deliver(f,f.name,f.type) }) },Promise.resolve()).then(function(){ toast((note||"Die Dateien wurden geladen.")+" Jetzt in der Mail oder in WhatsApp als Anhang einfügen.") });
  }
  window.vsShareFiles=shareFiles;
  window.vsPhotosShare=function(ps){
    ps=(ps||[]).filter(function(p){ return p&&!p.deleted }); if(!ps.length) return;
    toast("Bereite "+ps.length+" Foto"+(ps.length===1?"":"s")+" zum Teilen vor …");
    Promise.all(ps.map(function(p){
      return blobToImage(p.annBlob||p.blob).then(function(img){ var c=scaledCanvas(img,2000); return canvasBlob(c,0.85) }).then(function(b){ return new File([b],jname(p),{type:"image/jpeg"}) });
    })).then(function(fs){ return shareFiles(fs,ps[0].project+" – Fotos","Die Fotos wurden geladen.") }).catch(function(e){ toast("Teilen nicht möglich: "+((e&&e.message)||"Fehler")) });
  };

  /* ---------- Dokumente ---------- */
  function sel(){ return Object.keys(V.sel).filter(function(k){ return V.sel[k] }) }
  function kindOf(t){ return t.getAttribute("data-dk") }
  function selTiles(){ return [].slice.call(document.querySelectorAll('#dkGrid .dkt[data-dk="dc"],#dkGrid .dkt[data-dk="tf"]')) }
  function paintDocs(){
    var on=V.docOn, bar=$("vsBar"); if(!bar){ bar=document.createElement("div"); bar.id="vsBar"; bar.hidden=true;
      bar.innerHTML='<span id="vsN">0 ausgewählt</span><button type="button" data-vsb="all">Alle</button><button type="button" data-vsb="pj">Anderes Projekt</button><button type="button" data-vsb="share">Teilen</button><button type="button" data-vsb="end">Fertig</button>';
      document.body.appendChild(bar);
      bar.addEventListener("click",function(e){ var b=e.target.closest("[data-vsb]"); if(!b) return; var k=b.getAttribute("data-vsb");
        if(k==="end"){ V.docOn=false; V.sel={}; paintDocs() } else if(k==="all"){ var t=selTiles(), all=t.every(function(x){ return V.sel[x.getAttribute("data-id")] }); t.forEach(function(x){ V.sel[x.getAttribute("data-id")]=!all }); paintDocs() }
        else if(k==="pj") moveDocsDlg(); else if(k==="share") shareDocs(); });
    }
    var n=sel().length; bar.hidden=!on||!$("doks")||$("doks").hidden; $("vsN").textContent=n+" ausgewählt";
    [].forEach.call(bar.querySelectorAll('[data-vsb="pj"],[data-vsb="share"]'),function(b){ b.disabled=!n });
    selTiles().forEach(function(t){ t.classList.toggle("vs-sel",!!V.sel[t.getAttribute("data-id")]) });
    var tg=$("vsTog"); if(tg) tg.textContent=on?"Auswahl beenden":"Auswählen";
  }
  function initDocs(){
    var top=document.querySelector("#doks .edtop"); if(!top||$("vsTog")) return;
    var b=document.createElement("button"); b.type="button"; b.id="vsTog"; b.className="small"; b.textContent="Auswählen"; top.appendChild(b);
    b.addEventListener("click",function(){ V.docOn=!V.docOn; V.sel={}; paintDocs() });
  }
  /* Antippen im Auswahlmodus markiert statt zu öffnen (Fensterebene, damit es vor dem Öffnen der Dokumente greift) */
  window.addEventListener("click",function(e){
    if(!V.docOn) return; var t=e.target.closest&&e.target.closest('#dkGrid .dkt'); if(!t) return;
    e.stopImmediatePropagation(); e.preventDefault(); var k=kindOf(t); if(k!=="dc"&&k!=="tf"){ toast("Pläne lassen sich hier nicht verschieben."); return }
    var id=t.getAttribute("data-id"); V.sel[id]=!V.sel[id]; paintDocs();
  },true);
  var oRender=window.dkRender; if(typeof oRender==="function") window.dkRender=dkRender=function(){ var r=oRender.apply(this,arguments); try{ initDocs(); paintDocs() }catch(e){} return r };
  var oClose=window.dkClose; if(typeof oClose==="function") window.dkClose=dkClose=function(){ V.docOn=false; V.sel={}; var r=oClose.apply(this,arguments); try{ paintDocs() }catch(e){} return r };

  function chosen(){ var pr=S.project, ids=sel(); return ids.map(function(id){ var t=document.querySelector('#dkGrid .dkt[data-id="'+(window.CSS&&CSS.escape?CSS.escape(id):id)+'"]'); return {id:id,kind:t?kindOf(t):"dc",pr:pr} }) }
  function moveDocsDlg(){
    var items=chosen(); if(!items.length) return; var cur=S.project;
    pick({title:items.length+" Dokument"+(items.length===1?"":"e")+" in ein anderes Projekt verschieben",cur:cur,what:items.length+" Dokument"+(items.length===1?"":"e")+" mit Seiten und Original",
      note:"Die Dokumente liegen danach nur noch im Zielprojekt. Das Original im Teams-Ordner von „"+cur+"“ wird entfernt, sobald das Zielprojekt es hat. Das kann etwas dauern.",
      ok:function(npr){ moveDocs(items,npr).then(function(r){ V.docOn=false; V.sel={}; try{ dkRender() }catch(e){} paintDocs(); toast(r.ok+" Dokument"+(r.ok===1?"":"e")+" nach „"+npr+"“ verschoben."+(r.bad?" "+r.bad+" ließen sich nicht verschieben, sie blieben unverändert.":"")) }) }});
  }
  function putOrig(npr,nid,b64,fn,ord){ return dbWriteS("docs",function(st){ st.put({id:"o|"+npr+"|"+nid,b64:b64,fn:fn,ord:ord,time:Date.now()}) }) }
  function moveDc(pr,id,npr){
    var d=dkDocs(pr).filter(function(x){ return x.id===id })[0]; if(!d) return Promise.resolve(false);
    var nid=rmId("dc"), nd=Object.assign({},d); nd.id=nid; delete nd.tf; delete nd.tq; delete nd.u; delete nd.del;
    return rmDocGet("d|"+pr+"|"+id).then(function(r){
      var pages=r&&r.pages&&r.pages.length?r.pages:null;
      return rmDocGet("o|"+pr+"|"+id).then(function(o){
        var orig=o&&o.b64?{b64:o.b64,fn:o.fn,ord:o.ord,del:false}:null;
        if(orig) return orig;
        if(d.tf&&d.tf.n){   /* Original liegt in Teams: holen, damit es im neuen Projekt abgelegt werden kann */
          if(!online()) throw new Error("Offline: das Original muss aus Teams geholt werden.");
          return remCall({action:"file",project:projForFlow(pr),location:"",area:d.tf.o,filename:d.tf.n}).then(function(j){
            if(!j||typeof j.data!=="string"||!j.data) throw new Error("Original nicht aus Teams lesbar.");
            if(j.data.length>=14000000) throw new Error("Original zu groß für die Übertragung.");
            return {b64:j.data,fn:d.tf.n,ord:d.tf.o,del:true};
          });
        }
        return null;
      }).then(function(orig){
        var wr=pages?rmDocPut("d|"+npr+"|"+nid,pages):Promise.resolve();
        return wr.then(function(){ return orig?putOrig(npr,nid,orig.b64,orig.fn,orig.ord):null }).then(function(){
          if(orig) nd.tq=orig.ord;
          pjSet(npr,"dc",nd); pjRemove(pr,"dc",id);
          var q=arr("bf_pjmovedoc"); q.push({pr:pr,id:id,npr:npr,nid:nid,area:(d.tf&&d.tf.o)||"",name:(d.tf&&d.tf.n)||"",orig:!!orig,t:Date.now(),nt:0}); store.set("bf_pjmovedoc",q);
          return rmDocDel("d|"+pr+"|"+id).then(function(){ return rmDocDel("o|"+pr+"|"+id) });
        });
      });
    }).then(function(){ return true },function(e){ toast("„"+(d.n||"Dokument")+"“: "+((e&&e.message)||"nicht verschoben")); return false });
  }
  function moveTf(pr,id,npr){
    return rmDocGet(id).then(function(r){
      if(!r||!r.blob) return false; var p=String(id).split("|"), area=p[2], name=p.slice(3).join("|");
      var rec=Object.assign({},r,{id:"t|"+npr+"|"+area+"|"+name});
      return dbWriteS("docs",function(st){ st.put(rec) }).then(function(){ return dbWriteS("docs",function(st){ st.delete(id) }) }).then(function(){ return true });
    }).catch(function(){ return false });
  }
  function moveDocs(items,npr){
    var ok=0, bad=0;
    return items.reduce(function(ch,it){ return ch.then(function(){ return (it.kind==="tf"?moveTf(it.pr,it.id,npr):moveDc(it.pr,it.id,npr)).then(function(r){ if(r) ok++; else bad++ }) }) },Promise.resolve()).then(function(){
      try{ if(typeof dkTfPump==="function") setTimeout(dkTfPump,400) }catch(e){} try{ if(typeof sySync==="function") setTimeout(function(){ sySync(true) },800) }catch(e){} setTimeout(pumpDocs,5000);
      return {ok:ok,bad:bad};
    });
  }
  window.vsMoveDocs=moveDocs; window.vsMovePhotos=movePhotos;
  /* Alte Kopien in Teams entfernen, sobald das Zielprojekt Original und Anhang hat */
  function pumpDocs(){
    if(V.dbusy||!online()) return; var q=arr("bf_pjmovedoc"); if(!q.length) return;
    var now=Date.now(), e=null, i; for(i=0;i<q.length;i++){ if((q[i].nt||0)<=now){ e=q[i]; break } } if(!e) return;
    function drop(){ store.set("bf_pjmovedoc",arr("bf_pjmovedoc").filter(function(x){ return !(x.pr===e.pr&&x.id===e.id&&x.npr===e.npr) })) }
    var nd=null; try{ nd=pjLive(pjGet(e.npr),"dc").filter(function(x){ return x.id===e.nid })[0] }catch(x){}
    if(!nd||now-e.t>14*86400000){ drop(); return }
    var up=(store.get("bf_shup",{})||{})[e.npr]||{};
    var attOk=!nd.at||!!up["d|"+e.npr+"|"+e.nid], origOk=!e.orig||!!nd.tf;
    if(!attOk||!origOk||(S.plist||[]).indexOf(e.pr)<0) return;
    V.dbusy=true; var warn="";
    var delOrig=(e.name&&e.area)?remCall({action:"delete",project:projForFlow(e.pr),location:"",area:e.area,filename:e.name}).then(function(){},function(er){ if(!(er&&er.code===404)) warn=e.area+"/"+e.name }):Promise.resolve();
    delOrig.then(function(){ return syFiles(e.pr,"","Aufgaben") }).then(function(files){
      var pre="Anhang_"+shSlug("d|"+e.pr+"|"+e.id)+"_", names=(files||[]).map(function(f){ return f.name }).filter(function(n){ return String(n).indexOf(pre)===0 });
      return names.reduce(function(ch,n){ return ch.then(function(){ return syDelete(e.pr,"","Aufgaben",n) }) },Promise.resolve());
    }).then(function(){ if(warn) toast("Das Original „"+warn+"“ im alten Teams-Projekt ließ sich nicht automatisch löschen. Bitte dort von Hand entfernen."); drop() },function(){
      var qq=arr("bf_pjmovedoc"); qq.forEach(function(x){ if(x.pr===e.pr&&x.id===e.id&&x.npr===e.npr) x.nt=Date.now()+60000 }); store.set("bf_pjmovedoc",qq);
    }).then(function(){ V.dbusy=false });
  }
  function docBlob(pr,id,kind){
    if(kind==="tf") return rmDocGet(id).then(function(r){ if(!r||!r.blob) throw new Error("Datei nicht auf dem Gerät."); var p=String(id).split("|"); return {blob:r.blob,name:r.name||p.slice(3).join("|"),type:r.type||r.blob.type||"application/octet-stream"} });
    var d=dkDocs(pr).filter(function(x){ return x.id===id })[0]; if(!d) return Promise.reject(new Error("Dokument nicht gefunden."));
    return rmDocGet("o|"+pr+"|"+id).then(function(o){
      if(o&&o.b64){ var b=tfB64Blob(o.b64,/\.pdf$/i.test(o.fn)?"application/pdf":"image/jpeg"); return {blob:b,name:o.fn,type:b.type} }
      if(d.tf&&d.tf.n&&online()) return remCall({action:"file",project:projForFlow(pr),location:"",area:d.tf.o,filename:d.tf.n}).then(function(j){ if(!j||typeof j.data!=="string") throw new Error("nicht lesbar"); var ty=/\.pdf$/i.test(d.tf.n)?"application/pdf":"image/jpeg"; return {blob:tfB64Blob(j.data,ty),name:d.tf.n,type:ty} },function(){ return fromPages(pr,id,d) });
      return fromPages(pr,id,d);
    });
  }
  function fromPages(pr,id,d){   /* Notlösung: aus den gespeicherten Seitenbildern ein PDF bauen */
    return rmDocGet("d|"+pr+"|"+id).then(function(r){
      if(!r||!r.pages||!r.pages.length) throw new Error("keine Seiten auf dem Gerät");
      var P=new OdPdf(); return r.pages.reduce(function(ch,pg){ return ch.then(function(){ return new Promise(function(res,rej){ var im=new Image(); im.onload=function(){ res(im) }; im.onerror=function(){ rej(new Error("Seite nicht lesbar")) }; im.src=pg.u }).then(function(im){
        var iw=im.naturalWidth||im.width, ih=im.naturalHeight||im.height, s=Math.min(515/iw,760/ih), w=iw*s, h=ih*s, u=pg.u;
        if(!/^data:image\/jpe?g/i.test(u)){ var c=document.createElement("canvas"); c.width=iw; c.height=ih; c.getContext("2d").drawImage(im,0,0); u=c.toDataURL("image/jpeg",0.88) }
        P.page(); P.img(u,iw,ih,(595-w)/2,40,w,h) }) }) },Promise.resolve()).then(function(){ var b=P.build(String(d.n||"Dokument")); return {blob:b,name:String(d.n||"Dokument").replace(/[\\\/:*?"<>|#%]+/g,"-").slice(0,100)+".pdf",type:"application/pdf"} });
    });
  }
  function shareDocs(){
    var items=chosen(); if(!items.length) return; toast("Bereite "+items.length+" Dokument"+(items.length===1?"":"e")+" zum Teilen vor …");
    Promise.all(items.map(function(it){ return docBlob(it.pr,it.id,it.kind) })).then(function(bs){
      var fs=bs.map(function(b){ return new File([b.blob],b.name,{type:b.type}) }); return shareFiles(fs,S.project+" – Dokumente","Die Dokumente wurden geladen.");
    }).catch(function(e){ toast("Teilen nicht möglich: "+((e&&e.message)||"Fehler")) });
  }
  window.vsDocBlob=docBlob; window.vsPumpDocs=pumpDocs; window.vsPumpPhotos=pumpPhotos;

  /* ---------- Aussehen ---------- */
  var st=document.createElement("style");
  st.textContent='.vs-dlg{position:fixed;inset:0;z-index:9300;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:12px}'
    +'.vs-box{background:#fff;color:#1a1a1a;border-radius:14px;padding:14px;max-width:94vw;width:440px;max-height:84vh;overflow:auto}.vs-box h3{margin:0 0 6px;font-size:17px}'
    +'.vs-sub{font-size:13px;opacity:.8}.vs-conf{margin:8px 0;font-size:15px}.vs-list{display:flex;flex-direction:column;gap:6px;max-height:46vh;overflow:auto}'
    +'.vs-it,.vs-acts button{min-height:46px;border-radius:10px;border:1px solid #c5ccd3;background:#f4f6f8;font:inherit;text-align:left;padding:0 12px}.vs-acts{display:flex;gap:8px;margin-top:10px}.vs-acts button{flex:1;text-align:center}'
    +'.vs-go{background:#0b6bcb!important;color:#fff;border-color:#0b6bcb!important;font-weight:700}.vs-none{padding:10px;opacity:.7}'
    +'#vsBar{position:fixed;left:50%;transform:translateX(-50%);bottom:14px;z-index:9250;display:flex;gap:8px;align-items:center;background:#1f2a37;color:#fff;border-radius:14px;padding:8px 10px;box-shadow:0 8px 24px rgba(0,0,0,.3);max-width:96vw;flex-wrap:wrap}'
    +'#vsBar[hidden]{display:none}#vsBar button{min-height:44px;padding:0 12px;border-radius:10px;border:1px solid #5b6b7b;background:#2c3a4a;color:#fff;font-size:14px}#vsBar button:disabled{opacity:.4}'
    +'#dkGrid .dkt.vs-sel{outline:4px solid #0b6bcb;outline-offset:-4px}';
  document.head.appendChild(st);
  setInterval(function(){ if(document.visibilityState!=="hidden"){ pumpPhotos(); pumpDocs() } },60000);
  window.addEventListener("online",function(){ setTimeout(function(){ pumpPhotos(); pumpDocs() },3000) });
  setTimeout(function(){ initDocs(); pumpPhotos(); pumpDocs() },6000);
})();
