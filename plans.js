"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Pläne und Pins (Planverortung). Pläne liegen als Bild auf dem Gerät und werden mit den Pins in den Teams-Ordner <Projekt>/Plaene gesichert. */
var PLAN_AREA="Plaene", PLAN_MAX=3200, PLAN_FILE_MAX=9000000;
var pv={plan:null,pin:null,s:1,tx:0,ty:0,fit:1,mode:"",moving:null,ptr:{},pinch:null,lp:null,url:null,resume:null,syncing:false,rcache:{}};
var plLib=null;

function plansOf(){return S.plans.filter(function(p){return p.project===S.project&&!p.deleted})}
function plById(id){return S.plans.filter(function(p){return p.id===id&&!p.deleted})[0]}
function savePlan(p){ if(p.deleted) return Promise.resolve(); return dbWriteS("plans",function(st){st.put(p)}).catch(function(){toast("Speichern des Plans auf dem Gerät ist fehlgeschlagen.")}) }
function plTouch(p){p.ver=(p.ver||0)+1; p.fail=null; p.touchT=Date.now(); return savePlan(p).then(function(){renderStatus();pump()})}
function pinsOf(p){return (p.pins||[]).filter(function(x){return !x.del})}
function plNewId(){var id=""; while(id.length<6) id+=Math.random().toString(36).slice(2); return id.slice(0,6)}
function plDeleted(){return store.get("bf_pldel",[])}
function plDelQ(){var q=store.get("bf_pldelq",[]); return Array.isArray(q)?q:[]}
/* Geloeschte Plaene: eine neue Pins-Datei mit deleted:true ablegen (nichts wird im Team ueberschrieben oder entfernt) */
function plDelFlush(){
  var cfg=getCfg(), q=plDelQ(); if(!cfg||!q.length||!online()||plDelFlush.busy) return Promise.resolve();
  plDelFlush.busy=true;
  function one(it,tries){
    var doc={app:"BauLog "+VERSION,kind:"plan-pins",project:it.project,deleted:true,plan:{id:it.id,name:it.name,file:it.fb+".jpg",w:it.w,h:it.h},rev:it.rev,saved:new Date().toISOString(),pins:[]};
    return toB64(new Blob([JSON.stringify(doc,null,2)],{type:"application/json"})).then(function(d){
      return sendFile(cfg,{project:projForFlow(it.project),location:"",filename:it.fb+"_pins_r"+it.rev+".json",data:d,area:PLAN_AREA});
    }).then(function(r){ if(r==="dup"&&tries<8){ it.rev++; return one(it,tries+1) } return r });
  }
  var rest=[];
  return q.reduce(function(ch,it){ return ch.then(function(){return one(it,0)}).then(function(r){ if(r!=="ok") rest.push(it) }) },Promise.resolve()).then(function(){ store.set("bf_pldelq",rest); plDelFlush.busy=false },function(){ plDelFlush.busy=false });
}
function plMsg(t,cls){var b=$("plInfo"); b.textContent=t||""; b.className="help"+(cls?" "+cls:"")}

/* ---------- Planbild einlesen (Bild oder PDF) ---------- */
function plPdfLoad(){
  if(plLib) return plLib;
  plLib=new Promise(function(res,rej){
    if(window.pdfjsLib){res(window.pdfjsLib);return}
    var s=document.createElement("script"); s.src="pdfjs/pdf.min.js";
    s.onload=function(){
      var L=window.pdfjsLib; if(!L){plLib=null;rej(new Error("PDF-Bibliothek nicht geladen."));return}
      L.GlobalWorkerOptions.workerSrc="pdfjs/pdf.worker.min.js"; res(L);
    };
    s.onerror=function(){plLib=null;rej(new Error("Die PDF-Bibliothek (Ordner „pdfjs“) fehlt oder ist nicht erreichbar."))};
    document.head.appendChild(s);
  });
  return plLib;
}
function plRenderPage(doc,i){
  return doc.getPage(i).then(function(pg){
    var v1=pg.getViewport({scale:1}), sc=Math.min(PLAN_MAX/Math.max(v1.width,v1.height),6), v=pg.getViewport({scale:sc});
    var c=document.createElement("canvas"); c.width=Math.max(1,Math.round(v.width)); c.height=Math.max(1,Math.round(v.height));
    var x=c.getContext("2d"); x.fillStyle="#fff"; x.fillRect(0,0,c.width,c.height);
    return pg.render({canvasContext:x,viewport:v}).promise.then(function(){return c});
  });
}
function plAdd(name,canvas,silent){
  return canvasBlob(canvas,0.85).then(function(b){
    if(b.size>PLAN_FILE_MAX) return canvasBlob(canvas,0.6);
    return b;
  }).then(function(b){
    if(b.size>PLAN_FILE_MAX) throw new Error("Das Planbild ist zu groß.");
    var id=plNewId(), nm=String(name||"Plan").slice(0,60);
    var p={id:id,project:S.project,name:nm,fb:"Plan_"+safeName(nm,40)+"_"+id,blob:b,w:canvas.width,h:canvas.height,
      thumb:scaledCanvas(canvas,360).toDataURL("image/jpeg",0.7),time:Date.now(),pins:[],ver:1,upVer:0,pinsRev:0,up:{img:false},fail:null};
    S.plans.push(p);
    return savePlan(p).then(function(){ if(!silent){plRender();renderStatus();pump()} return p });
  });
}
function plImport(file){
  if(!S.project){toast("Bitte zuerst ein Projekt wählen.");return Promise.resolve()}
  var isPdf=/pdf/i.test(file.type||"")||/\.pdf$/i.test(file.name||""), base=(file.name||"Plan").replace(/\.[^.]+$/,"");
  plMsg("Lese „"+file.name+"“ …");
  if(!isPdf){
    return blobToImage(file).then(function(img){return plAdd(base,scaledCanvas(img,PLAN_MAX))}).then(function(){plMsg("Plan hinzugefügt.")},function(e){plMsg("Der Plan konnte nicht gelesen werden: "+e.message,"bad")});
  }
  return plPdfLoad().then(function(L){
    return file.arrayBuffer().then(function(ab){
      return L.getDocument({data:ab,isEvalSupported:false,standardFontDataUrl:"pdfjs/standard_fonts/",useSystemFonts:false}).promise;
    });
  }).then(function(doc){
    var n=Math.min(doc.numPages,12), i=1, added=0;
    function next(){
      if(i>n) return Promise.resolve();
      plMsg("Wandle Seite "+i+" von "+n+" in ein Planbild …");
      return plRenderPage(doc,i).then(function(c){ return plAdd(n>1?base+" S."+i:base,c,true) }).then(function(){added++;i++;return next()});
    }
    return next().then(function(){
      plRender(); renderStatus(); pump();
      plMsg(added+" Plan"+(added===1?"":"e")+" aus dem PDF hinzugefügt."+(doc.numPages>12?" Es wurden nur die ersten 12 Seiten übernommen.":""));
    });
  }).catch(function(e){plMsg("Das PDF konnte nicht gelesen werden: "+(e&&e.message||e),"bad")});
}

/* ---------- Planliste ---------- */
function plCountPhotos(p,pin){return plPinEntries(p,pin).length}
function plRender(){
  if($("plans").hidden) return;
  $("plTitle").textContent="Pläne · "+S.project;
  var list=plansOf().sort(function(a,b){return a.name.localeCompare(b.name,"de",{numeric:true})});
  $("plList").innerHTML=list.length?list.map(function(p){
    var pins=pinsOf(p), ph=0; pins.forEach(function(x){ph+=plCountPhotos(p,x)});
    var up=p.up.img&&(p.ver||0)<=(p.upVer||0), b=p.fail?'<span class="badge f">Fehler</span>':up?'<span class="badge u">im Team</span>':'<span class="badge w">wartet</span>';
    return '<button type="button" class="nitem" data-id="'+p.id+'"><img alt="" src="'+p.thumb+'" style="width:64px;height:64px;object-fit:cover;border-radius:8px;flex:none"><span style="flex:1;min-width:0"><div class="t">'+esc(p.name)+'</div><div class="s">'+pins.length+' Pin'+(pins.length===1?"":"s")+' · '+ph+' Foto'+(ph===1?"":"s")+(plLateCount(p)?' · <b style="color:#ff8a80">'+plLateCount(p)+' überfällig</b>':'')+(p.fail?" · "+esc(p.fail.msg):"")+'</div></span>'+b+'</button>';
  }).join(""):'<div class="empty">Noch keine Pläne in diesem Projekt. Tippe auf „+ Plan“ und wähle ein Bild oder ein PDF. Mit „Abgleich“ holst du die Pläne, die schon im Team liegen.</div>';
}
function plOpen(){
  if(!S.project){toast("Bitte zuerst ein Projekt wählen.");return}
  $("plans").hidden=false; plMsg(""); plRender(); plSync(false);
}
$("plansBtn").addEventListener("click",plOpen);
$("plClose").addEventListener("click",function(){$("plans").hidden=true});
$("plFile").addEventListener("change",function(e){
  var fs=Array.prototype.slice.call(e.target.files||[]); e.target.value="";
  fs.reduce(function(ch,f){return ch.then(function(){return plImport(f)})},Promise.resolve());
});
/* PDF oder Bild per Drag & Drop in die Pläne ziehen (Fenster „Pläne“ muss offen sein) */
(function(){
  var box=$("plans"); function hasFiles(e){return e.dataTransfer&&Array.prototype.indexOf.call(e.dataTransfer.types||[],"Files")>=0}
  box.addEventListener("dragover",function(e){ if(!hasFiles(e)) return; e.preventDefault(); e.dataTransfer.dropEffect="copy"; box.style.outline="3px dashed #2b7bf0"; box.style.outlineOffset="-6px" });
  box.addEventListener("dragleave",function(e){ if(e.target===box||!box.contains(e.relatedTarget)) box.style.outline="" });
  box.addEventListener("drop",function(e){
    if(!hasFiles(e)) return; e.preventDefault(); box.style.outline="";
    var fs=Array.prototype.slice.call(e.dataTransfer.files||[]).filter(function(f){return /^image\//i.test(f.type||"")||/pdf/i.test(f.type||"")||/\.(pdf|png|jpe?g|webp|heic)$/i.test(f.name||"")});
    if(!fs.length){plMsg("Diese Datei ist kein Bild und kein PDF.","bad");return}
    fs.reduce(function(ch,f){return ch.then(function(){return plImport(f)})},Promise.resolve());
  });
})();
$("plSync").addEventListener("click",function(){plSync(true)});
$("plList").addEventListener("click",function(e){var b=e.target.closest(".nitem"); if(!b) return; var p=plById(b.getAttribute("data-id")); if(p) plView(p)});

/* ---------- Planansicht: Zoom, Verschieben, Pins ---------- */
function plStageSize(){var s=$("pvStage"); return {w:s.clientWidth||1,h:s.clientHeight||1}}
function plApply(){
  var w=$("pvWrap"); w.style.transform="translate("+pv.tx+"px,"+pv.ty+"px) scale("+pv.s+")"; w.style.setProperty("--inv",String(1/pv.s));
  $("pvZoom").textContent=Math.round(pv.s/pv.fit*100)+" %";
  pv.sz=plStageSize();
}
function plClampView(){
  var p=pv.plan, z=plStageSize(), pw=p.w*pv.s, ph=p.h*pv.s, m=60;
  pv.tx=pw<=z.w?(z.w-pw)/2:Math.min(m,Math.max(z.w-pw-m,pv.tx));
  pv.ty=ph<=z.h?(z.h-ph)/2:Math.min(m,Math.max(z.h-ph-m,pv.ty));
}
function plFit(){
  var p=pv.plan, z=plStageSize(); pv.fit=Math.min(z.w/p.w,z.h/p.h); pv.s=pv.fit; pv.tx=0; pv.ty=0; plClampView(); plApply();
}
function plZoomAt(f,cx,cy){
  var ns=Math.max(pv.fit*0.8,Math.min(pv.fit*12,pv.s*f)); if(ns===pv.s) return;
  var px=(cx-pv.tx)/pv.s, py=(cy-pv.ty)/pv.s; pv.s=ns; pv.tx=cx-px*ns; pv.ty=cy-py*ns; plClampView(); plApply();
}
function plView(p,keep){
  pv.plan=p; pv.pin=null; pv.mode=""; pv.moving=null; pv.ptr={}; pv.pinch=null; clearTimeout(pv.lp);
  if(pv.url) URL.revokeObjectURL(pv.url);
  pv.url=URL.createObjectURL(p.blob); var im=$("pvImg"); im.src=pv.url; im.style.width=p.w+"px"; im.style.height=p.h+"px";
  var w=$("pvWrap"); w.style.width=p.w+"px"; w.style.height=p.h+"px";
  $("pvName").value=p.name; $("plans").hidden=true; $("planView").hidden=false;
  plRenderPins(); plModeUi();
  if(keep){pv.s=keep.s;pv.tx=keep.tx;pv.ty=keep.ty;var z=plStageSize();pv.fit=Math.min(z.w/p.w,z.h/p.h);plClampView();plApply()} else plFit();
}
function plModeUi(){
  $("pvAdd").setAttribute("aria-pressed",pv.mode==="add"?"true":"false");
  $("pvHelp").textContent=pv.mode==="add"?"Tippe auf die Stelle im Plan, an der der Pin sitzen soll."
    :pv.mode==="move"?"Tippe auf die neue Stelle für den Pin „"+(pv.moving?pv.moving.label:"")+"“.":"Pin setzen: lange auf den Plan tippen oder „+ Pin setzen“. Pin antippen: Fotos ansehen und aufnehmen. Zwei Finger zoomen, ein Finger verschiebt.";
}
var PL_DIRS=[["","keine"],["N","oben (Nord)"],["NO","oben rechts"],["O","rechts"],["SO","unten rechts"],["S","unten"],["SW","unten links"],["W","links"],["NW","oben links"]], PL_AMPT={R:"Frist überschritten",Y:"Frist in 7 Tagen",G:"erledigt"};
function plDirDeg(d){ var i=["N","NO","O","SO","S","SW","W","NW"].indexOf(d); return i<0?null:i*45 }
function plDueDe(s){ var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s||""); return m?m[3]+"."+m[2]+".":"" }
function plPinAmp(x){
  if(x.st==="erledigt") return "G"; if(!x.due) return "";
  var t=new Date(); t.setHours(0,0,0,0); var d=new Date(x.due+"T00:00:00"); if(isNaN(d)) return "";
  var days=Math.round((d-t)/864e5); return days<0?"R":(days<=7?"Y":"");
}
function plLateCount(p){ return pinsOf(p).filter(function(x){ return plPinAmp(x)==="R" }).length }
function plRenderPins(){
  var p=pv.plan; if(!p) return;
  $("pvPins").innerHTML=pinsOf(p).map(function(x){
    var n=plCountPhotos(p,x);
    var ct=typeof pinCat==="function"?pinCat(x):"m", am=(ct==="m"||ct==="a")?plPinAmp(x):"", dg=plDirDeg(x.dir);
    return '<button type="button" class="pin c'+ct+(am?" p"+am:"")+(x.chk?" chk":"")+(pv.moving&&pv.moving.id===x.id?" mv":"")+'" data-id="'+x.id+'" style="left:'+(x.x*p.w)+'px;top:'+(x.y*p.h)+'px" aria-label="Pin '+esc(x.label)+', '+n+' Fotos'+(am?", "+PL_AMPT[am]:"")+'">'+(dg==null?'':'<i class="pdir" style="transform:rotate('+dg+'deg)"></i>')+'<b>'+n+'</b><span>'+esc(x.label)+(x.due&&x.st!=="erledigt"?' · '+esc(plDueDe(x.due)):'')+'</span></button>';
  }).join("");
}
function plToPlan(cx,cy){
  var r=$("pvStage").getBoundingClientRect(), p=pv.plan;
  var px=(cx-r.left-pv.tx)/pv.s, py=(cy-r.top-pv.ty)/pv.s;
  return {x:px/p.w,y:py/p.h};
}
function plPlaceAt(cx,cy){
  var p=pv.plan, q=plToPlan(cx,cy); if(!p) return;
  if(q.x<0||q.x>1||q.y<0||q.y>1){toast("Bitte innerhalb des Plans tippen.");return}
  q.x=Math.round(q.x*10000)/10000; q.y=Math.round(q.y*10000)/10000;
  if(pv.mode==="move"&&pv.moving){
    var m=pv.moving; m.x=q.x; m.y=q.y; m.m=Date.now(); pv.mode=""; pv.moving=null; plModeUi(); plRenderPins(); plTouch(p).then(function(){plPinOpen(m.id)});
    return;
  }
  var pin={id:plNewId(),label:"Pin "+(pinsOf(p).length+1),x:q.x,y:q.y,loc:S.loc,m:Date.now(),photos:[],cat:(typeof pinCatCur==="function"?pinCatCur():"m")};
  p.pins.push(pin); pv.mode=""; plModeUi(); plRenderPins();
  plTouch(p).then(function(){plPinOpen(pin.id,true)});
}
$("pvAdd").addEventListener("click",function(){pv.mode=pv.mode==="add"?"":"add";pv.moving=null;plModeUi()});
$("pvPlus").addEventListener("click",function(){var z=plStageSize();plZoomAt(1.4,z.w/2,z.h/2)});
$("pvMinus").addEventListener("click",function(){var z=plStageSize();plZoomAt(1/1.4,z.w/2,z.h/2)});
$("pvFit").addEventListener("click",plFit);
$("pvBack").addEventListener("click",function(){
  $("planView").hidden=true; $("plans").hidden=false; pv.mode=""; pv.moving=null; plRender();
});
$("pvName").addEventListener("change",function(){
  var p=pv.plan; if(!p) return; var v=$("pvName").value.trim().slice(0,60)||p.name; $("pvName").value=v;
  if(v!==p.name){p.name=v; plTouch(p)}
});
$("pvDel").addEventListener("click",function(){
  var b=$("pvDel"), p=pv.plan; if(!p) return;
  if(b.getAttribute("data-sure")!=="1"){b.setAttribute("data-sure","1");b.textContent="Wirklich löschen? Nochmal tippen";setTimeout(function(){b.removeAttribute("data-sure");b.textContent="Plan löschen"},4000);return}
  b.removeAttribute("data-sure"); b.textContent="Plan löschen";
  var q=plDelQ(); q.push({project:p.project,id:p.id,fb:p.fb,name:p.name,w:p.w,h:p.h,rev:(p.pinsRev||0)+1}); store.set("bf_pldelq",q);
  p.deleted=true; S.plans=S.plans.filter(function(x){return x!==p});
  var dl=plDeleted(); if(dl.indexOf(p.id)<0){dl.push(p.id);store.set("bf_pldel",dl)}
  dbWriteS("plans",function(st){st.delete(p.id)}).then(function(){
    pv.plan=null; $("planView").hidden=true; $("plans").hidden=false; plRender(); renderStatus();
    toast("Plan gelöscht. Im Team bleiben die Dateien liegen, der Plan wird dort als gelöscht markiert (andere Geräte blenden ihn aus).");
    plDelFlush();
  });
});
var pvSt=$("pvStage");
pvSt.addEventListener("pointerdown",function(e){
  if(!pv.plan||(e.pointerType==="mouse"&&e.button!==0)) return;
  try{pvSt.setPointerCapture(e.pointerId)}catch(x){}
  var onPin=e.target.closest&&e.target.closest(".pin");
  pv.ptr[e.pointerId]={x:e.clientX,y:e.clientY,lx:e.clientX,ly:e.clientY,moved:false,pin:onPin?onPin.getAttribute("data-id"):null};
  var ids=Object.keys(pv.ptr);
  clearTimeout(pv.lp);
  if(ids.length===1){
    if(!onPin) pv.lp=setTimeout(function(){
      var q=pv.ptr[e.pointerId];
      if(q&&!q.moved&&Object.keys(pv.ptr).length===1){ q.moved=true; if(navigator.vibrate) try{navigator.vibrate(15)}catch(x){} plPlaceAt(q.x,q.y) }
    },550);
  } else if(ids.length===2){
    ids.forEach(function(k){pv.ptr[k].moved=true});
    var a=pv.ptr[ids[0]], b=pv.ptr[ids[1]], r=pvSt.getBoundingClientRect(), cx=(a.x+b.x)/2-r.left, cy=(a.y+b.y)/2-r.top;
    pv.pinch={d0:Math.hypot(a.x-b.x,a.y-b.y)||1,s0:pv.s,px:(cx-pv.tx)/pv.s,py:(cy-pv.ty)/pv.s};
  }
});
pvSt.addEventListener("pointermove",function(e){
  var q=pv.ptr[e.pointerId]; if(!q) return;
  q.x=e.clientX; q.y=e.clientY;
  var ids=Object.keys(pv.ptr);
  if(ids.length>=2&&pv.pinch){
    var a=pv.ptr[ids[0]], b=pv.ptr[ids[1]], r=pvSt.getBoundingClientRect();
    var cx=(a.x+b.x)/2-r.left, cy=(a.y+b.y)/2-r.top, d=Math.hypot(a.x-b.x,a.y-b.y)||1;
    var ns=Math.max(pv.fit*0.8,Math.min(pv.fit*12,pv.pinch.s0*d/pv.pinch.d0));
    pv.s=ns; pv.tx=cx-pv.pinch.px*ns; pv.ty=cy-pv.pinch.py*ns; plClampView(); plApply();
    return;
  }
  if(!q.moved&&Math.hypot(q.x-q.lx,q.y-q.ly)>7){ q.moved=true; clearTimeout(pv.lp); }
  if(q.moved&&ids.length===1&&!pv.pinch){
    pv.tx+=e.clientX-q.lx; pv.ty+=e.clientY-q.ly; q.lx=e.clientX; q.ly=e.clientY; plClampView(); plApply();
  } else { q.lx=e.clientX; q.ly=e.clientY }
});
function pvUp(e,cancel){
  var q=pv.ptr[e.pointerId]; if(!q) return;
  clearTimeout(pv.lp); delete pv.ptr[e.pointerId];
  var left=Object.keys(pv.ptr);
  if(left.length<2) pv.pinch=null;
  left.forEach(function(k){pv.ptr[k].moved=true; pv.ptr[k].lx=pv.ptr[k].x; pv.ptr[k].ly=pv.ptr[k].y});
  if(cancel||q.moved||left.length) return;
  if(q.pin&&!pv.mode){ plPinOpen(q.pin); return }
  if(pv.mode==="add"||pv.mode==="move") plPlaceAt(q.x,q.y);
}
pvSt.addEventListener("pointerup",function(e){pvUp(e,false)});
pvSt.addEventListener("pointercancel",function(e){pvUp(e,true)});
pvSt.addEventListener("wheel",function(e){
  if(!pv.plan) return; e.preventDefault(); var r=pvSt.getBoundingClientRect(); plZoomAt(e.deltaY<0?1.15:1/1.15,e.clientX-r.left,e.clientY-r.top);
},{passive:false});
pvSt.addEventListener("contextmenu",function(e){e.preventDefault()});
/* Drehen oder Fenster ändern: eingepasste Pläne neu einpassen, vergrößerte behalten Ausschnitt und Vergrößerung */
function plResized(){
  if(!pv.plan||$("planView").hidden) return;
  var z=plStageSize(), o=pv.sz||z; if(z.w===o.w&&z.h===o.h) return;
  var k=pv.s/pv.fit, cx=(o.w/2-pv.tx)/pv.s, cy=(o.h/2-pv.ty)/pv.s, turned=(z.w>z.h)!==(o.w>o.h);
  pv.fit=Math.min(z.w/pv.plan.w,z.h/pv.plan.h);
  if(k<=1.05||turned){ plFit(); return }
  pv.s=pv.fit*k; pv.tx=z.w/2-cx*pv.s; pv.ty=z.h/2-cy*pv.s; plClampView(); plApply();
}
window.addEventListener("resize",function(){ plResized(); setTimeout(plResized,300) });

/* ---------- Pin: Fotos ansehen und aufnehmen ---------- */
function plPinRef(p,pin){return {plan:p.id,planName:p.name,id:pin.id,label:pin.label,x:pin.x,y:pin.y}}
function plPinEntries(p,pin){
  var out=[], seen={};
  S.photos.forEach(function(ph){
    if(ph.project===p.project&&ph.pin&&ph.pin.plan===p.id&&ph.pin.id===pin.id){ out.push({k:"l",ph:ph,t:ph.time,base:ph.base}); seen[ph.base]=1; }
  });
  (pin.photos||[]).forEach(function(e){ if(e&&e.base&&!seen[e.base]){ seen[e.base]=1; out.push({k:"r",e:e,t:e.t||0,base:e.base}); } });
  return out.sort(function(a,b){return b.t-a.t});
}
function pnAttach(ph){
  var p=plById(ph.pin.plan); if(!p) return;
  var pin=(p.pins||[]).filter(function(x){return x.id===ph.pin.id})[0]; if(!pin) return;
  pin.photos=pin.photos||[];
  if(!pin.photos.some(function(e){return e.base===ph.base})) pin.photos.push({file:jname(ph),base:ph.base,loc:ph.loc,t:ph.time});
  pin.m=Date.now(); plTouch(p);
  if(pv.pin&&pv.pin.id===pin.id&&!$("pinModal").hidden) plPinRender();
  if(!$("planView").hidden) plRenderPins();
}
function plPinOpen(id,fresh){
  var p=pv.plan; if(!p) return; var pin=(p.pins||[]).filter(function(x){return x.id===id&&!x.del})[0]; if(!pin) return;
  pv.pin=pin; dictStop();
  $("pnName").value=pin.label;
  var ls=allLocs(); if(pin.loc&&ls.indexOf(pin.loc)<0) ls=ls.concat([pin.loc]);
  $("pnLoc").innerHTML=ls.map(function(l){return '<option'+(l===pin.loc?' selected':'')+'>'+esc(l)+'</option>'}).join("");
  $("pnLoc").value=pin.loc||S.loc; $("pnNote").value=""; $("pnMsg").textContent="";
  $("pnDir").value=pin.dir||""; $("pnDue").value=pin.due||""; $("pnSt").value=pin.st||"offen";
  $("pnDel").textContent="Pin löschen"; $("pnDel").removeAttribute("data-sure");
  $("pnDict").hidden=!dictClass();
  dbAllS("remote").then(function(all){ pv.rcache={}; all.forEach(function(r){ if(r.project===p.project) pv.rcache[r.id]=r; }); plPinRender() }).catch(function(){plPinRender()});
  plPinRender(); $("pinModal").hidden=false;
  if(fresh){ $("pnName").focus(); try{$("pnName").select()}catch(e){} }
}
function plPinRender(){
  var p=pv.plan, pin=pv.pin; if(!p||!pin) return;
  var es=plPinEntries(p,pin);
  $("pnCount").textContent=es.length+" Foto"+(es.length===1?"":"s")+" an diesem Pin";
  $("pnPhotos").innerHTML=es.length?es.map(function(en){
    var dt=new Date(en.t).toLocaleString("de-DE",{day:"2-digit",month:"2-digit",year:"2-digit",hour:"2-digit",minute:"2-digit"});
    if(en.k==="l"){
      var st=photoState(en.ph), b=st==="u"?'<span class="badge u">im Team</span>':st==="f"?'<span class="badge f">Fehler</span>':'<span class="badge w">wartet</span>';
      return '<button type="button" class="ph" data-k="l" data-id="'+en.ph.id+'" aria-label="Foto '+esc(dt)+'"><img alt="" src="'+(en.ph.thumbAnn||en.ph.thumb)+'"><span class="nb">'+esc(dt)+'</span>'+b+'</button>';
    }
    var rec=pv.rcache[remKey(en.e.file,en.e.loc)];
    return '<button type="button" class="rt" data-k="r" data-loc="'+esc(en.e.loc)+'" data-file="'+esc(en.e.file)+'" aria-label="Foto aus Teams '+esc(dt)+'">'+(rec?'<img alt="" src="'+rec.thumb+'">':'<div class="ph0">im Team<br>antippen zum Laden</div>')+'<span class="nb">'+esc(dt)+'</span></button>';
  }).join(""):'<div class="help">Noch keine Fotos an diesem Pin.</div>';
}
function plPinSaved(){ var p=pv.plan; if(p) plTouch(p).then(function(){plRenderPins()}) }
$("pnName").addEventListener("change",function(){
  var pin=pv.pin; if(!pin) return; var v=$("pnName").value.trim().slice(0,60)||pin.label; $("pnName").value=v;
  if(v!==pin.label){pin.label=v; pin.m=Date.now(); plPinSaved()}
});
$("pnDir").addEventListener("change",function(){ var pin=pv.pin; if(!pin) return; pin.dir=$("pnDir").value; pin.m=Date.now(); plPinSaved() });
$("pnDue").addEventListener("change",function(){ var pin=pv.pin; if(!pin) return; pin.due=$("pnDue").value; pin.m=Date.now(); plPinSaved() });
$("pnSt").addEventListener("change",function(){ var pin=pv.pin; if(!pin) return; pin.st=$("pnSt").value; pin.m=Date.now(); plPinSaved() });
$("pnLoc").addEventListener("change",function(){ var pin=pv.pin; if(!pin) return; pin.loc=$("pnLoc").value; pin.m=Date.now(); plPinSaved() });
function pnTake(files){
  var pin=pv.pin, p=pv.plan; if(!pin||!p) return;
  var note=$("pnNote").value.trim(); $("pnNote").value="";
  dictStop();
  addFiles(files,note,{loc:pin.loc||S.loc,pin:plPinRef(p,pin)});
}
$("pnCam").addEventListener("change",function(e){pnTake(e.target.files);e.target.value=""});
$("pnLib").addEventListener("change",function(e){pnTake(e.target.files);e.target.value=""});
$("pnDict").addEventListener("click",function(){dictToggle($("pnDict"),$("pnNote"),function(t){$("pnMsg").textContent=t})});
$("pnMove").addEventListener("click",function(){
  var pin=pv.pin; if(!pin) return; pv.mode="move"; pv.moving=pin; $("pinModal").hidden=true; plModeUi(); plRenderPins();
});
$("pnClose").addEventListener("click",function(){ dictStop(); $("pinModal").hidden=true; pv.pin=null; plRenderPins() });
$("pnDel").addEventListener("click",function(){
  var b=$("pnDel"), pin=pv.pin, p=pv.plan; if(!pin||!p) return;
  if(b.getAttribute("data-sure")!=="1"){b.setAttribute("data-sure","1");b.textContent="Ja, Pin löschen";$("pnMsg").textContent="Die Fotos bleiben erhalten (auf dem Gerät und im Team). Nur der Pin verschwindet.";return}
  pin.del=true; pin.m=Date.now(); $("pinModal").hidden=true; pv.pin=null; plRenderPins(); plTouch(p);
});
$("pnPhotos").addEventListener("click",function(e){
  var b=e.target.closest("button"); if(!b) return;
  if(b.getAttribute("data-k")==="l"){
    var ph=photoById(b.getAttribute("data-id")); if(!ph) return;
    dictStop();
    pv.resume={plan:pv.plan.id,pin:pv.pin.id,s:pv.s,tx:pv.tx,ty:pv.ty};
    $("pinModal").hidden=true; $("planView").hidden=true; openModal(ph);
    return;
  }
  var loc=b.getAttribute("data-loc"), file=b.getAttribute("data-file"), rec=pv.rcache[remKey(file,loc)];
  if(rec){remShow(rec);return}
  $("pnMsg").textContent="Lade Foto aus Teams …";
  remFetchPhoto(file,loc).then(function(r){ pv.rcache[r.id]=r; $("pnMsg").textContent=""; plPinRender(); remShow(r) },function(err){ $("pnMsg").textContent="Foto konnte nicht geladen werden: "+err.message });
});
function pnResume(){
  var r=pv.resume; if(!r) return; pv.resume=null;
  var p=plById(r.plan); if(!p) return;
  plView(p,{s:r.s,tx:r.tx,ty:r.ty});
  plPinOpen(r.pin);
}

/* ---------- Abgleich mit Teams (Ordner <Projekt>/Plaene) ---------- */
function plGet(proj,name,area){
  return remCall({action:"file",project:projForFlow(proj),location:"",filename:name,area:area||PLAN_AREA}).then(function(j){
    if(!j||typeof j.data!=="string") throw new Error("Unerwartete Antwort des Flows.");
    return j.data;
  });
}
function plGetJson(proj,name,area){
  return plGet(proj,name,area).then(function(b){
    var bin=atob(b), a=new Uint8Array(bin.length); for(var i=0;i<bin.length;i++) a[i]=bin.charCodeAt(i);
    return JSON.parse(new TextDecoder("utf-8").decode(a));
  });
}
function plSig(a){return JSON.stringify((a||[]).slice().sort(function(x,y){return x.id<y.id?-1:x.id>y.id?1:0}))}
function plMergePins(local,remote){
  var map={}, order=[];
  (local||[]).concat(remote||[]).forEach(function(x){
    if(!x||!x.id) return;
    var c=map[x.id];
    if(!c){ map[x.id]=JSON.parse(JSON.stringify(x)); order.push(x.id); return }
    var win=(x.m||0)>(c.m||0)?JSON.parse(JSON.stringify(x)):c, other=win===c?x:c;
    var seen={}, ph=[]; (win.photos||[]).concat(other.photos||[]).forEach(function(e){ if(e&&e.base&&!seen[e.base]){seen[e.base]=1;ph.push(e)} });
    win.photos=ph; map[x.id]=win;
  });
  return order.map(function(id){return map[id]});
}
function plSync(manual){
  var cfg=getCfg();
  if(!cfg||!cfg.listUrl){ if(manual) plMsg("Der Abfrage-Flow ist nicht eingerichtet (Einstellungen). Ohne ihn werden Pläne nur gesichert, nicht geholt.","warn"); return Promise.resolve() }
  if(typeof gdOff==="function"&&gdOff(S.project,"plans")) return Promise.resolve();
  if(!online()){ if(manual) plMsg("Offline. Der Abgleich läuft, sobald du online bist.","warn"); return Promise.resolve() }
  if(pv.syncing) return Promise.resolve();
  pv.syncing=true; var proj=S.project, gone=plDeleted(), nNew=0, nUpd=0; plDelFlush();
  if(manual) plMsg("Gleiche mit Teams ab …");
  return remCall({action:"files",project:projForFlow(proj),location:"",area:PLAN_AREA}).then(function(j){return (j&&j.files)||[]},function(e){ if(e.code===404) return []; throw e }).then(function(files){
    var imgs={}, pins={};
    files.forEach(function(f){
      var n=f.name||"", m=/^(Plan_.*_([a-z0-9]{6}))_pins_r(\d+)\.json$/.exec(n);
      if(m){ var r=+m[3]; if(!pins[m[2]]||r>pins[m[2]].rev) pins[m[2]]={rev:r,name:n,fb:m[1]}; return }
      m=/^(Plan_.*_([a-z0-9]{6}))\.jpg$/.exec(n); if(m) imgs[m[2]]={name:n,fb:m[1]};
    });
    var ids=Object.keys(imgs).filter(function(id){return gone.indexOf(id)<0});
    return ids.reduce(function(ch,id){
      return ch.then(function(){
        var local=S.plans.filter(function(x){return x.id===id&&x.project===proj&&!x.deleted})[0], pr=pins[id];
        if(local){
          if(!pr||pr.rev<=(local.pinsRev||0)) return;
          return plGetJson(proj,pr.name).then(function(doc){
            if(doc&&doc.deleted){   // auf einem anderen Geraet geloescht: hier ausblenden (Dateien im Team bleiben)
              local.deleted=true; S.plans=S.plans.filter(function(x){return x!==local}); var dl=plDeleted(); if(dl.indexOf(id)<0){dl.push(id);store.set("bf_pldel",dl)}
              nUpd++; return dbWriteS("plans",function(st){st.delete(id)});
            }
            var merged=plMergePins(local.pins,doc.pins), changed=plSig(merged)!==plSig(doc.pins);
            var mineChanged=plSig(merged)!==plSig(local.pins);
            local.pins=merged; local.pinsRev=pr.rev;
            if(doc.plan&&doc.plan.name&&(local.ver||0)<=(local.upVer||0)) local.name=doc.plan.name;
            return (typeof pvFromDoc==="function"?pvFromDoc(local,doc):Promise.resolve(false)).catch(function(){ return false }).then(function(vch){
              if(changed){ local.ver=(local.ver||0)+1 } else { local.upVer=local.ver||0 }
              if(mineChanged||changed||vch) nUpd++;
              return savePlan(local);
            });
          });
        }
        var nm=imgs[id].fb.replace(/^Plan_/,"").replace(/_[a-z0-9]{6}$/,"");
        return (pr?plGetJson(proj,pr.name):Promise.resolve(null)).then(function(doc0){
          if(doc0&&doc0.deleted){ var dl2=plDeleted(); if(dl2.indexOf(id)<0){dl2.push(id);store.set("bf_pldel",dl2)} return null }
          return plGet(proj,imgs[id].name).then(function(g){return [g,doc0]});
        }).then(function(r){
          if(!r) return;
          var blob=b64ToBlob(r[0]), doc=r[1];
          return blobToImage(blob).then(function(img){
            var p={id:id,project:proj,name:(doc&&doc.plan&&doc.plan.name)||nm,fb:imgs[id].fb,blob:blob,w:img.naturalWidth||img.width,h:img.naturalHeight||img.height,
              thumb:scaledCanvas(img,360).toDataURL("image/jpeg",0.7),time:Date.now(),pins:(doc&&doc.pins)||[],ver:1,upVer:1,pinsRev:pr?pr.rev:0,up:{img:true},fail:null};
            S.plans.push(p); nNew++;
            return (typeof pvFromDoc==="function"&&doc?pvFromDoc(p,doc):Promise.resolve()).catch(function(){}).then(function(){ return savePlan(p) });
          });
        });
      });
    },Promise.resolve());
  }).then(function(){
    pv.syncing=false; plRender(); renderStatus();
    if(manual||nNew||nUpd) plMsg("Abgleich fertig: "+nNew+" neue"+(nNew===1?"r":"")+" Plan"+(nNew===1?"":"e")+", "+nUpd+" aktualisiert.","ok");
    if(pv.plan&&!$("planView").hidden) plRenderPins();
    pump();
  },function(e){ pv.syncing=false; plMsg("Abgleich nicht möglich: "+e.message,"bad") });
}

/* ---------- Upload (aus der gemeinsamen Warteschlange) ---------- */
function plPending(){return S.plans.filter(function(p){return !p.deleted&&!p.fail&&(!p.up.img||(p.cfile&&!p.cup)||(p.ver||0)>(p.upVer||0))})}
// Änderungen an Pins werden gesammelt und erst nach einer Ruhepause gesendet (sonst entsteht pro Foto eine neue Pins-Datei)
function plDelay(){var d=store.get("bf_pindelay",15000); return typeof d==="number"?d:15000}
function plNextJob(){
  var l=S.plans.slice().sort(function(a,b){return a.time-b.time}), wait=0;
  for(var i=0;i<l.length;i++){
    var p=l[i]; if(p.deleted||p.fail) continue;
    if(!p.up.img) return {pl:p,part:"img"};
    if(p.cfile&&!p.cup) return {pl:p,part:"cur"};   /* neue Planfassung */
    if((p.ver||0)>(p.upVer||0)){
      var rest=plDelay()-(Date.now()-(p.touchT||0));
      if(rest>0&&!document.hidden){ wait=Math.max(wait,rest); continue }
      return {pl:p,part:"pins"};
    }
  }
  if(wait){ clearTimeout(pv.later); pv.later=setTimeout(pump,wait+60) }
  return null;
}
function plPinsDoc(p,rev){
  var d={app:"BauLog "+VERSION,kind:"plan-pins",project:p.project,plan:{id:p.id,name:p.name,file:p.fb+".jpg",w:p.w,h:p.h},rev:rev,saved:new Date().toISOString(),pins:p.pins};
  if(typeof pvDocMeta==="function"){ var m=pvDocMeta(p); Object.keys(m).forEach(function(k){ d[k]=m[k] }) }
  return d;
}
function plStep(job,cfg,next){
  var p=job.pl, part=job.part, v=p.ver||0, rev=(p.pinsRev||0)+1;
  var name=part==="img"?p.fb+".jpg":part==="cur"?p.cfile:p.fb+"_pins_r"+rev+".json";
  S.current=p.id; renderStatus();
  var ph=part!=="pins"?"":shHash(JSON.stringify(p.pins||[])+"|"+p.name+"|"+(typeof pvDocMeta==="function"?JSON.stringify(pvDocMeta(p)):""));
  if(part==="pins"&&p.pinsHash===ph&&(p.pinsRev||0)>0){ p.upVer=v; return savePlan(p).then(function(){ renderStatus(); return next() }) }
  var blob=part!=="pins"?p.blob:new Blob([JSON.stringify(plPinsDoc(p,rev))],{type:"application/json"});
  return toB64(blob).then(function(d){return sendFile(cfg,{project:projForFlow(p.project),location:"",filename:name,data:d,area:PLAN_AREA})}).then(function(r){
    function after(){renderStatus();if(!$("plans").hidden)plRender();return next()}
    if(r==="ok"||r==="dup"){
      if(part==="img") p.up.img=true; else if(part==="cur") p.cup=true; else { p.pinsRev=rev; if(r==="ok"){ p.upVer=v; p.pinsHash=ph } }
      S.authFail=false; S.retryMs=15000;
      return savePlan(p).then(after);
    }
    if(r==="bad"){ p.fail={part:part,msg:"Der Flow hat die Plan-Datei abgelehnt (400). Ist die Flow-Erweiterung für „Plaene“ eingebaut?"}; return savePlan(p).then(after) }
    if(r==="nofolder"){ p.fail={part:part,msg:"Projektordner oder Unterordner „Plaene“ fehlt im Team."}; return savePlan(p).then(after) }
    if(r==="auth"){S.authFail=true;return "auth"}
    return r;
  });
}

/* Nebeneinander (breite Fenster): Plan links, Pin-Details rechts */
(function(){ var m=$("pinModal"); if(!m||!window.MutationObserver) return;
  new MutationObserver(function(){ var side=!m.hidden&&window.matchMedia("(min-width:1000px)").matches, pvw=$("planView"); if(pvw.classList.contains("side")===side) return; pvw.classList.toggle("side",side); window.dispatchEvent(new Event("resize")) }).observe(m,{attributes:true,attributeFilter:["hidden"]});
  window.matchMedia("(min-width:1000px)").addEventListener&&window.matchMedia("(min-width:1000px)").addEventListener("change",function(){ var pvw=$("planView"); if(!m.hidden){ pvw.classList.toggle("side",window.matchMedia("(min-width:1000px)").matches); window.dispatchEvent(new Event("resize")) } });
})();
