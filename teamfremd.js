/* BauLog: Bilder, die von Hand in den Teams-Ordner gelegt wurden (z. B. aus einer E-Mail als Grafik gespeichert), erscheinen in BauLog.
   BauLog holt sonst nur Dateien in seinem eigenen Namensschema (JJJJ-MM-TT_HHMMSS_mmm.jpg). Hier werden zusätzlich Bilddateien
   mit beliebigem Namen (jpg, jpeg, png, webp, gif, bmp, heic) im Ordner „02 Fotos/<Ort>“ des gewählten Ortes erkannt, heruntergeladen
   und wie eine neue Aufnahme übernommen (wird dabei unter einem BauLog-Namen in Teams abgelegt). Die Originaldatei bleibt unverändert
   in Teams; BauLog merkt sich, welche Dateien schon übernommen wurden, damit nichts doppelt kommt.
   Ausschalten: localStorage bf_tfoff=1. */
(function(){
  "use strict";
  function off(){ try{ return localStorage.getItem("bf_tfoff")==="1" }catch(e){ return false } }
  var EXT=/\.(jpe?g|png|webp|gif|bmp|heic|heif)$/i, MAXB=20*1048576;
  var tf={busy:false,t:{}};
  function done(){ var d=store.get("bf_tfdone",{}); return d&&typeof d==="object"?d:{} }
  function key(proj,loc,name){ return proj+"|"+loc+"|"+name }
  function mark(proj,loc,name){ var d=done(); d[key(proj,loc,name)]=Date.now(); var ks=Object.keys(d); if(ks.length>1500){ ks.sort(function(a,b){return d[a]-d[b]}); ks.slice(0,300).forEach(function(k){ delete d[k] }) } store.set("bf_tfdone",d) }
  function ready(proj){
    var c=getCfg(); return !!(proj&&c&&c.listUrl&&online()&&S.plist.indexOf(proj)>=0&&!(typeof pnPending==="function"&&pnPending(proj))&&!(typeof gdOff==="function"&&gdOff(proj,"photos")));
  }
  function scan(manual){
    if(off()||tf.busy) return Promise.resolve(0);
    var proj=S.project, loc=S.loc; if(!ready(proj)||!loc) return Promise.resolve(0);
    var k=proj+"|"+loc; if(!manual&&Date.now()-(tf.t[k]||0)<60000) return Promise.resolve(0);
    tf.t[k]=Date.now(); tf.busy=true;
    if(manual){ try{ remBust() }catch(e){} }
    return remCall({action:"files",project:projForFlow(proj),location:safeName(loc)}).then(function(j){
      var fl=((j&&j.files)||[]).filter(function(f){ var n=f.name||""; return EXT.test(n)&&!TP_RE.test(n)&&!/^[~.]/.test(n)&&!done()[key(proj,loc,n)]&&(!f.size||+f.size<=MAXB) });
      var n=0;
      return fl.reduce(function(ch,f){
        return ch.then(function(){
          if(S.project!==proj||S.loc!==loc) return;     /* Ort gewechselt: beim nächsten Durchlauf */
          return tpFetch(proj,loc,f.name).then(function(blob){
            if(S.project!==proj||S.loc!==loc) return;
            return addBlob(blob,"Aus Teams-Ordner: "+f.name).then(function(){ mark(proj,loc,f.name); n++ });
          }).catch(function(){ /* nicht lesbar (z. B. HEIC): nicht erneut versuchen */ mark(proj,loc,f.name); if(manual) toast("„"+f.name+"“ kann nicht gelesen werden.") });
        });
      },Promise.resolve()).then(function(){ if(n){ try{ renderAll() }catch(e){} toast(n+" Bild"+(n===1?"":"er")+" aus dem Teams-Ordner übernommen.") } else if(manual) toast("Keine neuen fremden Bilder in diesem Ort."); return n });
    }).catch(function(){ return 0 }).then(function(r){ tf.busy=false; return r });
  }
  function addBtn(){
    if(off()||document.getElementById("tfBtn")) return; var t=document.getElementById("target"); if(!t||!t.parentNode) return;
    var b=document.createElement("button"); b.type="button"; b.id="tfBtn"; b.className="small"; b.textContent="Neue Bilder aus Teams holen"; b.style.marginLeft="8px";
    b.addEventListener("click",function(){ try{ tpSync(true) }catch(e){} scan(true) });
    t.parentNode.insertBefore(b,t.nextSibling);
  }
  setInterval(function(){ if(document.visibilityState!=="hidden"&&!(window.tp&&tp.busy)) scan(false) },20000);
  setTimeout(function(){ addBtn(); scan(false) },6000);
  window.tfScan=scan;
})();
