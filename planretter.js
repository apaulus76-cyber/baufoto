"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 7.4c: Gelöschte Pläne wiederherstellen, auf allen Geräten.
   Beim Löschen eines Plans bleiben Bild und Pin-Dateien im Teams-Ordner liegen, im Team steht nur eine Löschmarke. Dieses Modul liest die
   Löschmarken (Bereich „Gelöschte Pläne“ unter „Pläne“ und „Dokumente“) und holt einen Plan mit „Wiederherstellen“ zurück: aus der Sicherung
   auf diesem Gerät (30 Tage) oder, wenn es sie nicht gibt, aus Teams (Bild und die letzte Pin-Fassung vor dem Löschen). Die Wiederherstellung
   schreibt eine neue Pin-Fassung ohne Löschmarke; andere Geräte blenden den Plan beim nächsten Abgleich wieder ein.
   Nichts in Teams wird gelöscht oder überschrieben. Abschalten: localStorage bf_plretoff = true. */
(function(){
  if(typeof plSync!=="function"||typeof plDeleted!=="function"||typeof remCall!=="function") return;
  function off(){ return store.get("bf_plretoff",false)===true }
  function info(){ var o=store.get("bf_pldelinfo",{}); return o&&typeof o==="object"?o:{} }
  function setInfo(o){ store.set("bf_pldelinfo",o) }
  var last={pr:"",t:0,busy:null};
  /* Sicherung beim Löschen (zweiter Tipp auf „Plan löschen“) */
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("#pvDel"); if(!b||off()||b.getAttribute("data-sure")!=="1") return;
    var p=pv&&pv.plan; if(!p) return;
    var o=info(); o[p.project+"|"+p.id]={pr:p.project,id:p.id,name:p.name,fb:p.fb,w:p.w,h:p.h,rev:(p.pinsRev||0)+1,t:Date.now(),dead:true}; setInfo(o);
    try{ dbWriteS("trash",function(st){ st.put({id:"plan:"+p.id,type:"plan",pr:p.project,t:Date.now(),obj:p}) }).catch(function(){}) }catch(x){}
  },true);
  /* Papierkorb-Dialog zeigt Plan-Sicherungen nicht (eigener Bereich) */
  if(typeof ptItems==="function"){ var oi=window.ptItems; window.ptItems=ptItems=function(){ return oi.apply(this,arguments).then(function(l){ return l.filter(function(x){ return x.type!=="plan" }) }) } }
  /* Teams lesen: gelöschte Pläne erkennen, versehentlich ausgeblendete (neuere Fassung ohne Löschmarke) wieder freigeben */
  function listTeams(pr){
    return remCall({action:"files",project:projForFlow(pr),location:"",area:PLAN_AREA}).then(function(j){ return (j&&j.files)||[] },function(e){ if(e&&e.code===404) return []; throw e }).then(function(files){
      var imgs={}, pins={}, all={};
      files.forEach(function(f){ var n=f.name||"", m=/^(Plan_.*_([a-z0-9]{6}))_pins_r(\d+)\.json$/.exec(n);
        if(m){ var r=+m[3]; (all[m[2]]=all[m[2]]||[]).push({rev:r,name:n}); if(!pins[m[2]]||r>pins[m[2]].rev) pins[m[2]]={rev:r,name:n,fb:m[1]}; return }
        m=/^(Plan_.*_([a-z0-9]{6}))\.jpg$/.exec(n); if(m) imgs[m[2]]={name:n,fb:m[1]} });
      return {imgs:imgs,pins:pins,all:all};
    });
  }
  function scan(pr,force){
    if(off()||!pr||!online()) return Promise.resolve(false);
    var cfg=getCfg(); if(!cfg||!cfg.listUrl) return Promise.resolve(false);
    if(!force&&last.pr===pr&&Date.now()-last.t<60000) return Promise.resolve(false);
    if(last.busy&&last.pr===pr) return last.busy;
    last.pr=pr; last.t=Date.now(); var changed=false;
    last.busy=listTeams(pr).then(function(T){
      var gone=plDeleted(), q=plDelQ().map(function(x){return x.id}), inf=info(), ids=Object.keys(T.pins).filter(function(id){ return T.imgs[id] });
      return ids.reduce(function(ch,id){ return ch.then(function(){
        var k=pr+"|"+id, pn=T.pins[id], known=inf[k], local=S.plans.some(function(x){ return x.id===id&&x.project===pr&&!x.deleted });
        if(q.indexOf(id)>=0||local) return;
        if(known&&known.rev===pn.rev&&known.dead) return;
        if(known&&known.rev===pn.rev&&known.dead===false) return;
        return plGetJson(pr,pn.name).then(function(doc){
          if(doc&&doc.deleted){ inf[k]={pr:pr,id:id,name:(doc.plan&&doc.plan.name)||pn.fb.replace(/^Plan_/,"").replace(/_[a-z0-9]{6}$/,""),fb:pn.fb,w:doc.plan&&doc.plan.w,h:doc.plan&&doc.plan.h,rev:pn.rev,t:(known&&known.t)||Date.parse(doc.saved)||Date.now(),dead:true}; changed=true; if(gone.indexOf(id)<0){ gone.push(id); store.set("bf_pldel",gone) } }
          else { if(gone.indexOf(id)>=0){ gone=gone.filter(function(x){return x!==id}); store.set("bf_pldel",gone); changed=true } delete inf[k]; inf[k]={pr:pr,id:id,rev:pn.rev,dead:false} }
        },function(){});
      }) },Promise.resolve()).then(function(){ setInfo(inf); return changed });
    }).catch(function(){ return false }).then(function(c){ last.busy=null; return c });
    return last.busy;
  }
  var oS=window.plSync; window.plSync=plSync=function(manual){
    var a=arguments, self=this;
    return scan(S.project,!!manual).catch(function(){}).then(function(){ return oS.apply(self,a) }).then(function(r){ try{ paintAll() }catch(e){} return r });
  };
  /* Anzeige */
  function dead(pr){
    var inf=info(), gone=plDeleted();
    return Object.keys(inf).map(function(k){ return inf[k] }).filter(function(x){ return x&&x.pr===pr&&x.dead&&gone.indexOf(x.id)>=0&&!S.plans.some(function(p){ return p.id===x.id&&p.project===pr&&!p.deleted }) }).sort(function(a,b){ return (b.t||0)-(a.t||0) });
  }
  function when(t){ if(!t) return ""; var d=new Date(t); return pad(d.getDate())+"."+pad(d.getMonth()+1)+"."+d.getFullYear() }
  function html(pr){
    var l=dead(pr); if(!l.length) return "";
    return '<details class="plbin" style="margin:12px 0;border:1px solid var(--line);border-radius:12px;padding:8px 10px;background:var(--surface)"><summary style="cursor:pointer;font-weight:600">Gelöschte Pläne ('+l.length+')</summary>'
      +'<div class="help" style="margin:6px 0">Die Dateien im Team sind erhalten. Mit „Wiederherstellen“ erscheint der Plan wieder, auch auf deinen anderen Geräten.</div>'
      +l.map(function(x){ return '<div class="row" style="align-items:center;gap:8px;margin:4px 0"><div style="flex:1;min-width:0"><div style="font-weight:600;overflow-wrap:anywhere">'+esc(x.name||"Plan")+'</div>'+(x.t?'<div class="help" style="margin:0">gelöscht '+when(x.t)+'</div>':'')+'</div><button type="button" class="small primary" data-prr="'+esc(x.id)+'">Wiederherstellen</button></div>' }).join("")
      +'</details>';
  }
  function paintAll(){
    if(off()) return; var pr=S.project, h=html(pr);
    [["plans","plList","plBinA"],["doks","dkGrid","plBinB"]].forEach(function(a){
      var host=document.getElementById(a[0]), anchor=document.getElementById(a[1]), old=document.getElementById(a[2]); if(old) old.remove();
      if(!host||host.hidden||!anchor||!h) return; var d=document.createElement("div"); d.id=a[2]; d.innerHTML=h;
      var ref=document.getElementById("drBin1"); if(a[0]==="doks"&&ref&&ref.parentNode===anchor.parentNode) ref.parentNode.insertBefore(d,ref.nextSibling); else anchor.parentNode.insertBefore(d,anchor.nextSibling);
    });
  }
  var oP=window.plRender; window.plRender=plRender=function(){ var r=oP.apply(this,arguments); try{ paintAll() }catch(e){} return r };
  var oD=window.dkRender; if(typeof oD==="function") window.dkRender=dkRender=function(){ var r=oD.apply(this,arguments); try{ paintAll(); var pr=S.project; if(!$("doks").hidden) scan(pr,false).then(function(c){ if(c&&!$("doks").hidden&&S.project===pr) paintAll() }) }catch(e){} return r };
  /* Wiederherstellen */
  function newest(T,id){ return T.pins[id]?T.pins[id].rev:0 }
  function fromTeams(pr,id,inf){
    return listTeams(pr).then(function(T){
      var im=T.imgs[id]; if(!im) throw new Error("Das Planbild ist im Team nicht mehr vorhanden.");
      var revs=(T.all[id]||[]).sort(function(a,b){ return b.rev-a.rev }), doc=null, tries=0;
      return revs.reduce(function(ch,r){ return ch.then(function(){ if(doc||tries>=6) return; tries++; return plGetJson(pr,r.name).then(function(d){ if(d&&!d.deleted) doc=d },function(){}) }) },Promise.resolve()).then(function(){
        return plGet(pr,im.name).then(function(b64){ return {b64:b64,doc:doc,im:im,rev:newest(T,id)} }) });
    });
  }
  function build(pr,id,inf){
    var key="plan:"+id;
    return ptDbGet(key).then(function(r){
      if(r&&r.obj&&r.obj.blob){ var p=r.obj; p.deleted=false; return {p:p,snap:true} }
      if(!online()) throw new Error("Zum Wiederherstellen aus Teams brauchst du Netz.");
      return fromTeams(pr,id,inf).then(function(t){
        var blob=b64ToBlob(t.b64), nm=(inf&&inf.name)||(t.doc&&t.doc.plan&&t.doc.plan.name)||"Plan";
        return blobToImage(blob).then(function(img){
          var p={id:id,project:pr,name:nm,fb:t.im.fb,blob:blob,w:img.naturalWidth||img.width,h:img.naturalHeight||img.height,thumb:scaledCanvas(img,360).toDataURL("image/jpeg",0.7),time:Date.now(),pins:(t.doc&&t.doc.pins)||[],ver:1,upVer:0,pinsRev:t.rev,up:{img:true},fail:null};
          var ch=(t.doc&&typeof pvFromDoc==="function")?pvFromDoc(p,t.doc).catch(function(){}):Promise.resolve();
          return ch.then(function(){ return {p:p,snap:false,rev:t.rev} });
        });
      });
    });
  }
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("[data-prr]"); if(!b||!S.project) return; e.preventDefault(); e.stopPropagation();
    if(b.disabled) return; var id=b.getAttribute("data-prr"), pr=S.project, inf=info()[pr+"|"+id]; b.disabled=true; b.textContent="Wird geholt …";
    var pre=online()?scan(pr,true):Promise.resolve(false);
    pre.catch(function(){}).then(function(){ inf=info()[pr+"|"+id]||inf; return build(pr,id,inf) }).then(function(r){
      var p=r.p, rev=Math.max(p.pinsRev||0,(inf&&inf.rev)||0,r.rev||0);
      p.deleted=false; p.pinsRev=rev; p.ver=Math.max((p.ver||0),(p.upVer||0))+1; p.upVer=p.ver-1; p.pinsHash=undefined; p.up=p.up||{}; p.up.img=true; p.fail=null;
      if(S.plans.some(function(x){ return x.id===id&&x.project===pr&&!x.deleted })) return;
      S.plans=S.plans.filter(function(x){ return x.id!==id }); S.plans.push(p);
      store.set("bf_pldel",plDeleted().filter(function(x){ return x!==id }));
      store.set("bf_pldelq",plDelQ().filter(function(x){ return x.id!==id }));
      var o=info(); if(o[pr+"|"+id]){ o[pr+"|"+id].dead=false; setInfo(o) }
      return savePlan(p).then(function(){ ptDbDel("plan:"+id); try{ plRender(); dkRender(); renderStatus(); pump() }catch(x){} toast("Plan „"+(p.name||"")+"“ ist wieder da."); paintAll() });
    }).catch(function(er){ toast(er&&er.message||"Wiederherstellen nicht möglich."); b.disabled=false; b.textContent="Wiederherstellen" });
  },true);
  window.plretScan=scan; window.plretDead=dead;
})();
