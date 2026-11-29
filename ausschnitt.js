"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Ausschnitte aus Plänen (z. B. Behandlungszimmer 1: Grundriss oder Wandansicht), Strecken mit Sollmaß, Begehungen an mehreren Tagen
   mit Istwerten und Abweichung, Prüfprotokoll (PDF), Übernahme als Unterlage in den Grundriss.
   Die Daten (Name, Strecken, Begehungen) liegen im Projekt (pj.ax, pj.bg) und gleichen sich mit dem Team ab.
   Das Bild des Ausschnitts liegt auf diesem Gerät (IndexedDB "docs", Schlüssel x|<Projekt>|<id>) und wird mit der Anhang-Sicherung nach Teams gesichert. */
var AX_KIND=[["gr","Grundriss"],["wa","Wandansicht"],["so","Sonstiges"]];
var ax={cur:null,bgId:"",src:null,crop:null,pg:1,doc:null,zoom:1,drag:null,tmp:null,sel:-1,img:null,ev:{},msg:""};
RM_TABS.ax="Ausschnitte";

function axId(){ return "x"+Date.now().toString(36)+Math.random().toString(36).slice(2,5) }
function axList(pr){ return pjLive(pjGet(pr),"ax").sort(function(a,b){return (a.n||"").localeCompare(b.n||"","de")}) }
function axGet(pr,id){ return axList(pr).filter(function(x){return x.id===id})[0] }
function axBegs(pr,id){ return pjLive(pjGet(pr),"bg").filter(function(g){return g.ax===id}).sort(function(a,b){return (a.d||"").localeCompare(b.d||"")||(a.m||0)-(b.m||0)}) }
function axLen(l){ return Math.hypot(l.x2-l.x1,l.y2-l.y1) }
function axSoll(a,l){ return l.s!=null&&l.s!==""?+l.s:(a.sc?axLen(l)*a.sc:null) }
function axImgLoad(pr,id){ return rmDocGet("x|"+pr+"|"+id).then(function(r){ if(!r||!r.pages||!r.pages[0]) return null; return new Promise(function(res){ var im=new Image(); im.onload=function(){res(im)}; im.onerror=function(){res(null)}; im.src=r.pages[0].u }) }) }
function axFmt(v){ return v==null?"?":(Math.round(v*10)/10).toString().replace(".",",") }

/* ---------- Liste im Projekt-Dialog ---------- */
function axRender(pr){
  var l=axList(pr), plans=[]; try{ plans=plansOf() }catch(e){}
  setTimeout(function(){ l.forEach(function(a){ axImgLoad(pr,a.id).then(function(im){ var e=document.querySelector('[data-axth="'+a.id+'"]'); if(e) e.innerHTML=im?'<img alt="" src="'+im.src+'" style="max-width:100%;max-height:90px;border-radius:6px">':'<span class="help" style="margin:0">Bild nicht auf diesem Gerät</span>' }) }) },0);
  return '<div class="help" style="margin:0 0 10px">Schneide aus einem Plan einen Raum oder eine Wand aus (z. B. „Behandlungszimmer 1“), zeichne Strecken mit Sollmaß ein und trage bei jeder Begehung die tatsächlichen Werte ein. Mehrere Begehungstage bleiben getrennt gespeichert und lassen sich vergleichen. Das Bild bleibt auf diesem Gerät, die Maße und Begehungen gleichen sich mit dem Team ab.</div>'+
    '<div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:10px">'+(plans.length?'<select id="axPlan" aria-label="Plan der App" style="flex:1;min-width:160px">'+plans.map(function(p){return '<option value="'+esc(p.id)+'">'+esc(p.name)+'</option>'}).join("")+'</select><button type="button" data-ax="fromPlan">Ausschnitt aus Plan</button>':'')+
    '<label class="btnlike" style="cursor:pointer">Ausschnitt aus Datei (PDF/Foto)<input type="file" accept="application/pdf,image/*" data-ax="fromFile" hidden></label></div>'+
    (l.length?l.map(function(a){ var gs=axBegs(pr,a.id), kn=(AX_KIND.filter(function(k){return k[0]===a.k})[0]||AX_KIND[0])[1];
      return '<div class="rmc" data-axid="'+esc(a.id)+'"><div class="row" style="gap:10px;align-items:center"><div data-axth="'+esc(a.id)+'" style="width:110px;min-height:50px;text-align:center"></div><div style="flex:1"><b>'+esc(a.n||"Ausschnitt")+'</b><div class="help" style="margin:2px 0">'+kn+' · '+(a.l||[]).length+' Strecken · '+gs.length+' Begehung'+(gs.length===1?'':'en')+(gs.length?' (zuletzt '+ztDe(gs[gs.length-1].d)+')':'')+'</div></div></div><div class="row" style="gap:8px;margin-top:6px"><button type="button" class="primary small" data-ax="open">Öffnen und prüfen</button><button type="button" class="small danger" data-ax="del">Löschen</button></div></div>' }).join(""):'<div class="help">Noch keine Ausschnitte.</div>');
}
RM_EXT.ax=axRender;

/* ---------- Ausschnitt anlegen: Quelle, Seite, Rechteck ---------- */
function axModal(id,title){
  var m=$(id); if(m) return m;
  m=document.createElement("div"); m.id=id; m.className="modal"; m.hidden=true; m.style.cssText="position:fixed;inset:0;z-index:80;background:var(--bg,#fff);overflow:auto";
  m.innerHTML='<div class="sheet" role="dialog" aria-modal="true" aria-label="'+title+'" style="max-width:1000px;margin:0 auto;padding:12px"></div>'; document.body.appendChild(m); return m;
}
function axSheet(id){ return $(id).firstChild }
function axNewFrom(img,label){
  ax.src=img; ax.zoom=1; var m=axModal("axNew","Ausschnitt anlegen"), w=img.naturalWidth||img.width, h=img.naturalHeight||img.height;
  m.hidden=false; axSheet("axNew").innerHTML='<div class="row" style="justify-content:space-between;align-items:center;margin-bottom:8px"><h2 style="margin:0">Ausschnitt wählen</h2><button type="button" data-ax="newX">Abbrechen</button></div>'+
    '<div class="help" style="margin:0 0 6px">Ziehe die Ecken des Rahmens um den Bereich (Raum, Wand). Mit + und − (oder Mausrad) vergrößerst du den Plan, die Lupe zeigt die genaue Stelle. Quelle: '+esc(label||"")+'</div>'+
    '<div class="row" style="gap:6px;align-items:center;margin-bottom:6px"><button type="button" class="small" data-ax="z-">−</button><span id="axZ" style="min-width:52px;text-align:center">100 %</span><button type="button" class="small" data-ax="z+">+</button><button type="button" class="small" data-ax="z1">Einpassen</button></div>'+
    '<div id="axStage" style="overflow:auto;max-height:68vh;border-radius:8px;background:#222"><canvas id="axCv" style="display:block;margin:0 auto"></canvas></div>'+
    '<div class="row" style="gap:8px;margin:10px 0;flex-wrap:wrap"><input type="text" id="axName" placeholder="Name, z. B. Behandlungszimmer 1" maxlength="60" style="flex:2;min-width:180px"><select id="axKind" aria-label="Art" style="flex:1;min-width:130px">'+AX_KIND.map(function(k){return '<option value="'+k[0]+'">'+k[1]+'</option>'}).join("")+'</select></div>'+
    '<div id="axMsg" class="help" role="status" style="min-height:20px"></div><div class="row" style="gap:8px"><button type="button" class="primary" data-ax="newSave" style="flex:1">Ausschnitt speichern</button></div>';
  var ins=0.2, pts=[{x:w*ins,y:h*ins},{x:w*(1-ins),y:h*ins},{x:w*(1-ins),y:h*(1-ins)},{x:w*ins,y:h*(1-ins)}];
  ax.crop=mzQuad({canvas:$("axCv"),img:img,pts:pts,rect:true,grid:false,zoomf:function(){return ax.zoom}});
}
function axZoom(z){ ax.zoom=Math.max(1,Math.min(6,z)); if(ax.crop){ $("axCv").style.maxWidth="none"; ax.crop.resize(); var l=$("axZ"); if(l) l.textContent=Math.round(ax.zoom*100)+" %" } }
function axNewSave(){
  var pr=S.project, q=ax.crop.pts(), x0=Math.round(q[0].x), y0=Math.round(q[0].y), w=Math.round(q[2].x-q[0].x), h=Math.round(q[2].y-q[0].y), name=($("axName").value||"").trim();
  if(w<30||h<30){ $("axMsg").textContent="Der Ausschnitt ist zu klein."; return }
  if(!name){ $("axMsg").textContent="Bitte einen Namen eingeben, z. B. „Behandlungszimmer 1“."; return }
  var s=Math.min(1,2200/Math.max(w,h)), c=document.createElement("canvas"); c.width=Math.round(w*s); c.height=Math.round(h*s);
  var g=c.getContext("2d"); g.fillStyle="#fff"; g.fillRect(0,0,c.width,c.height); g.drawImage(ax.src,x0,y0,w,h,0,0,c.width,c.height);
  var id=axId(), page={u:c.toDataURL("image/jpeg",0.9),w:c.width,h:c.height};
  rmDocPut("x|"+pr+"|"+id,[page]).then(function(){
    pjSet(pr,"ax",{id:id,n:name,k:$("axKind").value,w:c.width,h:c.height,sc:0,tol:5,l:[]}); axClose("axNew"); pjRender(); toast("Ausschnitt „"+name+"“ gespeichert.");
  }).catch(function(e){ $("axMsg").textContent="Speichern nicht möglich: "+(e&&e.message||e) });
}
function axClose(id){ var m=$(id); if(m) m.hidden=true; if(id==="axNew"&&ax.crop){ ax.crop.destroy(); ax.crop=null } if(id==="axEd"){ ax.cur=null; ax.img=null } }
function axFromPlan(){
  var id=$("axPlan").value, p=plansOf().filter(function(x){return x.id===id})[0]; if(!p||!p.blob){ toast("Dieser Plan ist nicht auf dem Gerät. Öffne ihn zuerst unter „Pläne“."); return }
  blobToImage(p.blob).then(function(im){ axNewFrom(im,p.name) },function(){ toast("Plan nicht lesbar.") });
}
function axFromFile(file){
  var isPdf=/pdf/i.test(file.type||"")||/\.pdf$/i.test(file.name||"");
  if(!isPdf){ blobToImage(file).then(function(im){ axNewFrom(im,file.name) },function(){ toast("Bild nicht lesbar.") }); return }
  toast("Lese PDF …");
  plPdfLoad().then(function(L){ return file.arrayBuffer().then(function(ab){ return L.getDocument({data:ab,isEvalSupported:false,standardFontDataUrl:"pdfjs/standard_fonts/",useSystemFonts:false}).promise }) }).then(function(doc){
    ax.doc=doc; ax.pg=1; if(doc.numPages>1){ var n=parseInt(prompt("Das PDF hat "+doc.numPages+" Seiten. Welche Seite?","1"),10); ax.pg=isFinite(n)&&n>=1&&n<=doc.numPages?n:1 }
    return plRenderPage(doc,ax.pg);
  }).then(function(c){ axNewFrom(c,file.name+(ax.doc.numPages>1?" · Seite "+ax.pg:"")) },function(e){ toast("PDF nicht lesbar: "+(e&&e.message||e)) });
}

/* ---------- Prüfansicht: Strecken zeichnen, Begehung, Istwerte ---------- */
function axOpen(id){
  var pr=S.project, a=axGet(pr,id); if(!a) return;
  axImgLoad(pr,id).then(function(im){
    if(!im){ toast("Das Bild liegt nicht auf diesem Gerät. Übersicht → Sicherung → „Anhänge aus Teams zurückholen“."); return }
    ax.cur=id; ax.img=im; ax.sel=-1; ax.ez=1; ax.live=null; var ecv=$("axEdCv"); if(ecv){ ecv.style.width=""; ecv.style.maxWidth="100%" } var ezl=$("axEZ"); if(ezl) ezl.textContent="100 %"; ax.tmp=null; ax.drag=null; ax.zoom=1; var gs=axBegs(pr,id); ax.bgId=gs.length?gs[gs.length-1].id:"";
    axModal("axEd","Ausschnitt prüfen").hidden=false; axPaintAll();
  });
}
function axPaintAll(){
  var pr=S.project, a=axGet(pr,ax.cur); if(!a){ axClose("axEd"); return }
  var gs=axBegs(pr,a.id), g=gs.filter(function(x){return x.id===ax.bgId})[0]||null;
  var sh=axSheet("axEd"), keep=$("axEdCv")?null:1;
  if(!$("axEdCv")){
    sh.innerHTML='<div class="row" style="justify-content:space-between;align-items:center;margin-bottom:6px"><h2 style="margin:0" id="axEdT"></h2><button type="button" data-ax="edX">Schließen</button></div><div id="axEdHelp" class="help" style="margin:0 0 6px"></div>'+
      '<div class="row" style="gap:6px;align-items:center;margin-bottom:6px"><button type="button" class="small" data-ax="ez-">−</button><span id="axEZ" style="min-width:52px;text-align:center">100 %</span><button type="button" class="small" data-ax="ez+">+</button><button type="button" class="small" data-ax="ez1">Einpassen</button><span class="help" style="margin:0">Strecke ziehen, an den Enden oder in der Mitte verschieben. Mausrad zoomt, Entf löscht.</span></div>'+
      '<div id="axEdStage" style="overflow:auto;max-height:62vh;border-radius:8px;background:#222"><canvas id="axEdCv" style="display:block;margin:0 auto;max-width:100%;cursor:crosshair"></canvas></div><div id="axEdBody"></div>';
    var cv=$("axEdCv"); cv.style.touchAction="none"; cv.addEventListener("pointerdown",axDown); cv.addEventListener("pointermove",axMove); cv.addEventListener("pointerup",axUp); cv.addEventListener("pointercancel",axUp);
  }
  $("axEdT").textContent=a.n; axDraw(); axBody(a,gs,g);
}
function axCol(i){ return ["#e11d1d","#1a4fd8","#1e8a3c","#d97706","#7c3aed","#0e7490"][i%6] }
function axA(){ return ax.live||axGet(S.project,ax.cur) }
function axDraw(burn,target){
  var a=axA(); if(!a) return; var cv=target||$("axEdCv"); if(!cv) return;
  if(!target){ cv.width=ax.img.naturalWidth; cv.height=ax.img.naturalHeight }
  var cx=cv.getContext("2d"), W=cv.width, k=W/900; cx.clearRect(0,0,cv.width,cv.height); cx.drawImage(ax.img,0,0,cv.width,cv.height);
  var g=axBegs(S.project,a.id).filter(function(x){return x.id===ax.bgId})[0], fs=Math.max(13,Math.round(15*k)), lw=Math.max(2,2.2*k);
  (a.l||[]).concat(ax.tmp?[ax.tmp]:[]).forEach(function(l,i){
    var sel=!burn&&a.l[ax.sel]===l, col=sel?"#ff00aa":axCol(i); cx.lineCap="round"; cx.lineWidth=lw+2*k; cx.strokeStyle="rgba(255,255,255,.9)"; cx.beginPath(); cx.moveTo(l.x1,l.y1); cx.lineTo(l.x2,l.y2); cx.stroke();
    cx.lineWidth=lw; cx.strokeStyle=col; cx.beginPath(); cx.moveTo(l.x1,l.y1); cx.lineTo(l.x2,l.y2); cx.stroke();
    var an=Math.atan2(l.y2-l.y1,l.x2-l.x1), nx=-Math.sin(an), ny=Math.cos(an), tk=7*k; [[l.x1,l.y1],[l.x2,l.y2]].forEach(function(p){ cx.beginPath(); cx.moveTo(p[0]-nx*tk,p[1]-ny*tk); cx.lineTo(p[0]+nx*tk,p[1]+ny*tk); cx.stroke() });
    var so=axSoll(a,l), ist=g&&g.v?g.v[l.id]:null, txt=(l.t||"")+": "+(so!=null?axFmt(so):"?")+(ist!=null&&ist!==""?" | Ist "+axFmt(+ist):"");
    cx.font="bold "+fs+"px system-ui,sans-serif"; var mx=(l.x1+l.x2)/2, my=(l.y1+l.y2)/2, tw=cx.measureText(txt).width; cx.save(); cx.translate(mx,my); var ra=an; if(ra>Math.PI/2||ra<-Math.PI/2) ra+=Math.PI; cx.rotate(ra);
    cx.fillStyle="rgba(255,255,255,.93)"; cx.fillRect(-tw/2-4*k,-fs-8*k,tw+8*k,fs+6*k); cx.fillStyle=col; cx.textAlign="center"; cx.fillText(txt,0,-9*k); cx.restore();
    if(sel&&!burn){ [[l.x1,l.y1],[l.x2,l.y2]].forEach(function(p){ cx.beginPath(); cx.arc(p[0],p[1],9*k,0,Math.PI*2); cx.fillStyle="rgba(255,0,170,.3)"; cx.fill(); cx.strokeStyle="#ff00aa"; cx.lineWidth=2*k; cx.stroke() }) }
  });
  if(!burn&&!target&&ax.drag&&ax.drag.pt) mzLoupe(cx,ax.img,ax.drag.pt.x,ax.drag.pt.y,cv.width,cv.height,cv.width/ax.img.naturalWidth);
}
function axPos(e){ var cv=$("axEdCv"), r=cv.getBoundingClientRect(); return {x:(e.clientX-r.left)/r.width*cv.width,y:(e.clientY-r.top)/r.height*cv.height} }
function axHit(a,p){
  var cv=$("axEdCv"), rr=cv.width/Math.max(1,cv.getBoundingClientRect().width), tol=26*rr, L=a.l||[];
  for(var i=L.length-1;i>=0;i--){ var l=L[i];
    if(Math.hypot(l.x1-p.x,l.y1-p.y)<tol) return {i:i,e:1}; if(Math.hypot(l.x2-p.x,l.y2-p.y)<tol) return {i:i,e:2};
    var dx=l.x2-l.x1, dy=l.y2-l.y1, L2=dx*dx+dy*dy||1, t=Math.max(0,Math.min(1,((p.x-l.x1)*dx+(p.y-l.y1)*dy)/L2)); if(Math.hypot(l.x1+t*dx-p.x,l.y1+t*dy-p.y)<tol*0.7) return {i:i,e:0} }
  return null;
}
function axDown(e){
  var a=axGet(S.project,ax.cur); if(!a) return; var p=axPos(e), h=axHit(a,p); try{$("axEdCv").setPointerCapture(e.pointerId)}catch(x){} e.preventDefault();
  if(h){ ax.sel=h.i; var l=a.l[h.i]; ax.drag={i:h.i,e:h.e,last:p,pt:h.e===1?{x:l.x1,y:l.y1}:h.e===2?{x:l.x2,y:l.y2}:null,a:a}; ax.live=a; axDraw(); return }
  ax.drag={i:-1,e:3,pt:p,a:a}; ax.live=a; ax.tmp={x1:p.x,y1:p.y,x2:p.x,y2:p.y,t:""}; axDraw();
}
function axMove(e){
  if(!ax.drag) return; var p=axPos(e), d=ax.drag; e.preventDefault();
  if(d.e===3){ ax.tmp.x2=p.x; ax.tmp.y2=p.y; d.pt=p }
  else { var l=d.a.l[d.i]; if(d.e===0){ var dx=p.x-d.last.x, dy=p.y-d.last.y; l.x1+=dx; l.y1+=dy; l.x2+=dx; l.y2+=dy; d.last=p } else { if(d.e===1){l.x1=p.x;l.y1=p.y} else {l.x2=p.x;l.y2=p.y} d.pt=p } }
  axDraw();
}
function axUp(){
  if(!ax.drag) return; var d=ax.drag, a=d.a; ax.drag=null; ax.live=null; var pr=S.project, cur=a;
  if(d.e===3){ var t=ax.tmp; ax.tmp=null; if(Math.hypot(t.x2-t.x1,t.y2-t.y1)>12){ t.id="l"+Date.now().toString(36)+(cur.l.length); t.t="M"+(cur.l.length+1); t.s=null; cur.l.push(t); ax.sel=cur.l.length-1; pjSet(pr,"ax",cur); axPaintAll(); return } axDraw(); return }
  pjSet(pr,"ax",cur); axPaintAll();
}
function axStat(a,l,v){ var so=axSoll(a,l); if(v==null||v===""||so==null) return null; var d=+v-so; return {d:d,ok:Math.abs(d)<=(a.tol||5)} }
function axBody(a,gs,g){
  var pr=S.project, rows=(a.l||[]).map(function(l,i){
    var so=axSoll(a,l), v=g&&g.v?g.v[l.id]:"", st=axStat(a,l,v), prev="";
    var before=gs.filter(function(x){return g&&(x.d<g.d||(x.d===g.d&&x.m<g.m))&&x.v&&x.v[l.id]!=null&&x.v[l.id]!==""}); if(before.length){ var bp=before[before.length-1]; prev='Zuletzt '+ztDe(bp.d)+': '+axFmt(+bp.v[l.id]) }
    return '<div class="rmc" data-axl="'+i+'" style="'+(i===ax.sel?'outline:2px solid #ff00aa':'')+'"><div class="row" style="gap:6px;align-items:center;flex-wrap:wrap"><button type="button" class="small" data-ax="pick" style="color:'+axCol(i)+'"><b>'+(i+1)+'</b></button><input type="text" data-axt value="'+esc(l.t||"")+'" maxlength="40" aria-label="Bezeichnung" style="flex:1;min-width:110px"><label class="sub" style="margin:0">Soll</label><input type="text" inputmode="decimal" data-axs value="'+(so==null?"":axFmt(so))+'" placeholder="'+(a.sc?"mm":"bekannte Länge")+'" aria-label="Sollmaß in mm" style="width:90px"><span>mm</span>'+(g?'<label class="sub" style="margin:0">Ist</label><input type="text" inputmode="decimal" data-axi value="'+(v===""||v==null?"":axFmt(+v))+'" aria-label="Istwert in mm" style="width:90px"><span>mm</span>':'')+(st?'<b style="color:'+(st.ok?'#1E7A3C':'#B3261E')+'">'+(st.d>0?'+':'')+axFmt(st.d)+' '+(st.ok?'✓':'✗')+'</b>':'')+'<button type="button" class="small danger" data-ax="ldel" aria-label="Strecke löschen">✕</button></div>'+(prev?'<div class="help" style="margin:2px 0 0">'+prev+'</div>':'')+'</div>' }).join("");
  $("axEdHelp").innerHTML=a.sc?'Maßstab gesetzt (1 Pixel = '+axFmt(a.sc)+' mm). Neue Strecken rechnen ihr Sollmaß selbst aus, du kannst es überschreiben.':'Zeichne zuerst <b>eine Strecke mit bekanntem Maß</b> (z. B. eine bemaßte Wand im Plan) und trage ihren Wert bei „Soll“ ein. Danach rechnet die App die anderen aus.';
  $("axEdBody").innerHTML='<div class="row" style="gap:8px;align-items:center;flex-wrap:wrap;margin:10px 0 4px"><label class="sub" style="margin:0">Begehung</label><select id="axBg" aria-label="Begehung" style="min-width:170px">'+(gs.length?gs.map(function(x){return '<option value="'+esc(x.id)+'"'+(x.id===ax.bgId?' selected':'')+'>'+ztDe(x.d)+(x.nt?' · '+esc(x.nt.slice(0,30)):'')+'</option>'}).join(""):'<option value="">Noch keine Begehung</option>')+'</select><button type="button" data-ax="bgNew">+ Neue Begehung (heute)</button>'+(g?'<button type="button" class="small danger" data-ax="bgDel">Begehung löschen</button>':'')+'</div>'+
    (g?'<div class="row" style="gap:8px;margin:4px 0;flex-wrap:wrap"><input type="date" id="axBgD" value="'+esc(g.d)+'" aria-label="Datum der Begehung" style="min-height:44px"><input type="text" id="axBgN" value="'+esc(g.nt||"")+'" placeholder="Notiz zur Begehung (z. B. Wer, Wetter, Besonderheiten)" maxlength="200" style="flex:1;min-width:170px"></div>':'')+
    '<div class="row" style="gap:8px;align-items:center;margin:6px 0"><label class="sub" style="margin:0">Toleranz ±</label><input type="text" inputmode="decimal" id="axTol" value="'+axFmt(a.tol||5)+'" style="width:70px"><span>mm (grün = innerhalb)</span></div>'+
    (rows||'<div class="help">Noch keine Strecken. Ziehe mit Finger, Stift oder Maus auf dem Bild.</div>')+
    '<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:10px"><button type="button" data-ax="pdf">Prüfprotokoll (PDF)</button><button type="button" data-ax="toFloor"'+(a.sc?'':' disabled title="Erst einen Maßstab setzen"')+'>In Grundriss einfügen</button><button type="button" data-ax="img">Bild mit Maßen speichern (Foto)</button></div><div id="axEdMsg" class="help" role="status" style="min-height:20px">'+esc(ax.msg)+'</div>';
}
function axUpdateLine(i,fn){ var pr=S.project, a=axGet(pr,ax.cur); if(!a||!a.l[i]) return; fn(a,a.l[i]); pjSet(pr,"ax",a); axPaintAll() }
function axSetV(lid,val){ var pr=S.project, g=pjLive(pjGet(pr),"bg").filter(function(x){return x.id===ax.bgId})[0]; if(!g) return; g.v=g.v||{}; if(val==null) delete g.v[lid]; else g.v[lid]=val; pjSet(pr,"bg",g); axPaintAll() }

/* ---------- Protokoll, Bild, Grundriss ---------- */
function axPdf(){
  var pr=S.project, a=axGet(pr,ax.cur), gs=axBegs(pr,a.id), c=document.createElement("canvas"); c.width=ax.img.naturalWidth; c.height=ax.img.naturalHeight; axDraw(true,c);
  var L=[{t:"Prüfprotokoll · "+a.n,s:15,b:1,g:2},{t:"Projekt: "+pr+" · Toleranz ±"+axFmt(a.tol||5)+" mm · erstellt am "+new Date().toLocaleDateString("de-DE"),s:9,g:2}];
  (a.l||[]).forEach(function(l){ var so=axSoll(a,l); L.push({t:(l.t||"Strecke")+" · Soll "+axFmt(so)+" mm",b:1,g:7});
    if(!gs.length) L.push({t:"  keine Begehung"}); gs.forEach(function(g){ var v=g.v?g.v[l.id]:null, st=axStat(a,l,v); L.push({t:"  "+ztDe(g.d)+": "+(v==null||v===""?"nicht gemessen":"Ist "+axFmt(+v)+" mm, Abweichung "+(st.d>0?"+":"")+axFmt(st.d)+" mm "+(st.ok?"(in Toleranz)":"(AUSSERHALB)"))}) }) });
  gs.forEach(function(g){ if(g.nt) L.push({t:"Notiz "+ztDe(g.d)+": "+g.nt,g:5}) });
  var pages=[{img:{jpeg:u8(atob(c.toDataURL("image/jpeg",0.88).split(",")[1])),w:c.width,h:c.height},cap:a.n+" · Sollmaße"+(gs.length?" (Ist siehe Liste)":"")}].concat(rmPaginate([L]));
  return rmTextPdf(pages);
}
function axToFloor(){
  var pr=S.project, a=axGet(pr,ax.cur); if(!a||!a.sc){ return }
  var c=document.createElement("canvas"); c.width=ax.img.naturalWidth; c.height=ax.img.naturalHeight; c.getContext("2d").drawImage(ax.img,0,0);
  canvasBlob(c,0.88).then(function(blob){
    var f={id:plNewId(),project:pr,name:a.n+" (Ausschnitt)",time:Date.now(),ver:1,nodes:[],walls:[],nid:1,wid:1,bg:{blob:blob,w:c.width,h:c.height,s:a.sc,ox:0,oy:0,cal:true,lock:false,paper:null,scaleN:50,name:a.n},bgv:1,objs:[],oid:1,rooms:{}};
    return dbWriteS("floors",function(st){st.put(f)}).then(function(){ return f });
  }).then(function(f){
    ax.msg="Grundriss „"+f.name+"“ angelegt (Maßstab übernommen). Er öffnet sich jetzt; dort zeichnest du die Wände nach und trägst die tatsächlichen Maße ein.";
    axClose("axEd"); $("projSet").hidden=true; fvOpenList();
    setTimeout(function(){ dbAllS("floors").then(function(l){ fv.list=l; var g=l.filter(function(x){return x.id===f.id})[0]; if(g) fvView(g) }) },500);
  }).catch(function(e){ ax.msg="Nicht möglich: "+(e&&e.message||e); axPaintAll() });
}
function axSavePhoto(){
  var a=axGet(S.project,ax.cur), c=document.createElement("canvas"); c.width=ax.img.naturalWidth; c.height=ax.img.naturalHeight; axDraw(true,c);
  canvasBlob(c,0.9).then(function(b){ return addBlob(b,"Ausschnitt "+a.n+" mit Maßen",{loc:S.loc}) }).then(function(){ ax.msg="Als Foto abgelegt unter „"+S.loc+"“."; axPaintAll() });
}

/* ---------- Ereignisse ---------- */
document.addEventListener("click",function(e){
  var b=e.target.closest&&e.target.closest("[data-ax]"); if(!b||b.tagName==="INPUT") return; var a=b.getAttribute("data-ax"), pr=S.project, row=b.closest("[data-axid]"), lrow=b.closest("[data-axl]");
  if(a==="fromPlan"){ axFromPlan(); return }
  if(a==="open"){ axOpen(row.getAttribute("data-axid")); return }
  if(a==="del"){ if(b.getAttribute("data-sure")!=="1"){ b.setAttribute("data-sure","1"); b.textContent="Wirklich? Nochmal tippen"; setTimeout(function(){ b.removeAttribute("data-sure"); b.textContent="Löschen" },4000); return } var id=row.getAttribute("data-axid"); pjRemove(pr,"ax",id); axBegs(pr,id).forEach(function(g){ pjRemove(pr,"bg",g.id) }); rmDocDel("x|"+pr+"|"+id); pjRender(); return }
  if(a==="newX"){ axClose("axNew"); return }
  if(a==="newSave"){ axNewSave(); return }
  if(a==="z+"){ axZoom(ax.zoom*1.4); return } if(a==="z-"){ axZoom(ax.zoom/1.4); return } if(a==="z1"){ axZoom(1); return }
  if(a==="edX"){ axClose("axEd"); pjRender(); return }
  if(a==="ez+"||a==="ez-"||a==="ez1"){ var cv=$("axEdCv"); ax.ez=a==="ez1"?1:Math.max(1,Math.min(5,(ax.ez||1)*(a==="ez+"?1.4:1/1.4))); cv.style.maxWidth=ax.ez>1?"none":"100%"; cv.style.width=ax.ez>1?(ax.ez*100)+"%":""; $("axEZ").textContent=Math.round(ax.ez*100)+" %"; return }
  if(a==="pick"){ ax.sel=+lrow.getAttribute("data-axl"); axDraw(); axBody(axGet(pr,ax.cur),axBegs(pr,ax.cur),axBegs(pr,ax.cur).filter(function(x){return x.id===ax.bgId})[0]); return }
  if(a==="ldel"){ axUpdateLine(+lrow.getAttribute("data-axl"),function(c,l){ c.l.splice(c.l.indexOf(l),1); ax.sel=-1 }); return }
  if(a==="bgNew"){ var id2="g"+Date.now().toString(36)+Math.random().toString(36).slice(2,4), d=new Date(), ds=shDay(d.getTime()); pjSet(pr,"bg",{id:id2,ax:ax.cur,d:ds,nt:"",v:{}}); ax.bgId=id2; axPaintAll(); try{ ztOffer(pr,"Begehung") }catch(x){} return }
  if(a==="bgDel"){ if(b.getAttribute("data-sure")!=="1"){ b.setAttribute("data-sure","1"); b.textContent="Wirklich?"; setTimeout(function(){ b.removeAttribute("data-sure"); b.textContent="Begehung löschen" },3500); return } pjRemove(pr,"bg",ax.bgId); var gs2=axBegs(pr,ax.cur); ax.bgId=gs2.length?gs2[gs2.length-1].id:""; axPaintAll(); return }
  if(a==="pdf"){ deliver(axPdf(),"Pruefprotokoll_"+safeName(axGet(pr,ax.cur).n)+".pdf","application/pdf"); return }
  if(a==="toFloor"){ axToFloor(); return }
  if(a==="img"){ axSavePhoto(); return }
});
document.addEventListener("change",function(e){
  var el=e.target; if(!el) return; var pr=S.project;
  if(el.getAttribute&&el.getAttribute("data-ax")==="fromFile"&&el.files&&el.files[0]){ var f=el.files[0]; el.value=""; axFromFile(f); return }
  if(!ax.cur||$("axEd").hidden) return;
  if(el.id==="axBg"){ ax.bgId=el.value; axPaintAll(); return }
  if(el.id==="axBgD"||el.id==="axBgN"){ var g=pjLive(pjGet(pr),"bg").filter(function(x){return x.id===ax.bgId})[0]; if(!g) return; if(el.id==="axBgD"&&el.value) g.d=el.value; if(el.id==="axBgN") g.nt=el.value.trim().slice(0,200); pjSet(pr,"bg",g); axPaintAll(); return }
  if(el.id==="axTol"){ var v=mzNum(el.value); var a=axGet(pr,ax.cur); if(a&&v){ a.tol=v; pjSet(pr,"ax",a); axPaintAll() } return }
  var row=el.closest&&el.closest("[data-axl]"); if(!row) return; var i=+row.getAttribute("data-axl");
  if(el.hasAttribute("data-axt")){ axUpdateLine(i,function(a,l){ l.t=el.value.trim().slice(0,40) }); return }
  if(el.hasAttribute("data-axs")){ var v2=mzNum(el.value); axUpdateLine(i,function(a,l){ var len=axLen(l); if(v2==null){ l.s=null; return } if(!a.sc&&len>0){ a.sc=v2/len; l.s=null } else l.s=v2 }); return }
  if(el.hasAttribute("data-axi")){ var l2=axGet(pr,ax.cur).l[i], v3=mzNum(el.value); axSetV(l2.id,v3==null?null:v3); return }
});
document.addEventListener("wheel",function(e){
  var m=$("axNew"), st=e.target.closest&&e.target.closest("#axStage"), st2=e.target.closest&&e.target.closest("#axEdStage");
  if(st&&m&&!m.hidden){ e.preventDefault(); axZoom(ax.zoom*(e.deltaY<0?1.25:0.8)); return }
  if(st2&&$("axEd")&&!$("axEd").hidden){ e.preventDefault(); var cv=$("axEdCv"); ax.ez=Math.max(1,Math.min(5,(ax.ez||1)*(e.deltaY<0?1.25:0.8))); cv.style.maxWidth=ax.ez>1?"none":"100%"; cv.style.width=ax.ez>1?(ax.ez*100)+"%":""; $("axEZ").textContent=Math.round(ax.ez*100)+" %" }
},{passive:false});
window.addEventListener("keydown",function(e){
  var ed=$("axEd"), nw=$("axNew");
  if(e.key==="Escape"){ if(nw&&!nw.hidden){ e.stopImmediatePropagation(); axClose("axNew"); return } if(ed&&!ed.hidden){ e.stopImmediatePropagation(); axClose("axEd"); pjRender(); return } }
  var tg=e.target&&e.target.tagName; if(tg==="INPUT"||tg==="SELECT"||tg==="TEXTAREA") return;
  if(ed&&!ed.hidden&&ax.sel>=0&&(e.key==="Delete"||e.key==="Backspace")){ e.preventDefault(); axUpdateLine(ax.sel,function(a,l){ a.l.splice(a.l.indexOf(l),1); ax.sel=-1 }); return }
  if(nw&&!nw.hidden&&ax.crop){ var s=(e.shiftKey?10:1)*Math.max(0.5,(ax.src.naturalWidth||ax.src.width)/1500), v={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]; if(/^[1-4]$/.test(e.key)){ ax.crop.pick(+e.key-1); e.preventDefault(); return } if(v){ ax.crop.nudge(v[0]*s,v[1]*s); e.preventDefault() } }
},true);
