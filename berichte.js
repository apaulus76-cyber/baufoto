"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Berichte (Übersicht → Berichte) und Navigator (Übersicht → Navigator) für das gewählte Projekt.
   - Fotodokumentation als PDF: Deckblatt, Fotoseiten (2 je Seite mit Ort, Zeit, Notiz, Maßen), Planseiten mit nummerierten Pins und Pin-Liste (Frist, Status)
   - Tagesbericht als PDF: Wetter, Personal, erledigte Aufgaben, Einträge des Tages, Tagesbilder
   - Navigator: Baumansicht Projekt → Fotos je Ort, Pläne mit Pins, Aufgaben, Notizen. Arbeitszeiten kommen nirgends vor.
   Es werden nur Daten dieses Geräts verwendet. */
var bd={busy:false,msg:"",loc:"",plans:true,day:"",open:{}};
var BD_H="#12395B", BD_AC={R:"#c62828",Y:"#e08a00",G:"#2e7d32",N:"#2B7BF0"};
function bdToday(){ return shDay(Date.now()) }
function bdMsg(t){ bd.msg=t; var e=$("bdMsg"); if(e) e.textContent=t }
function bdHead(d,title,sub){
  var lg=null; try{ lg=odLogoU() }catch(e){}
  d.rect(0,0,595,58,BD_H); d.text(40,28,title,15,true,"#FFFFFF"); if(sub) d.text(40,46,sub,9,false,"#C9D6E6");
  if(lg){ var s=Math.min(110/lg.w,36/lg.h), w=lg.w*s, h=lg.h*s; d.rect(555-w-8,10,w+16,38,"#FFFFFF"); d.img(lg.u,lg.w,lg.h,555-w,11+(36-h)/2,w,h) }
}
function bdJpeg(blob,max,q){ return blobToImage(blob).then(function(img){ var c=scaledCanvas(img,max); return {c:c,u:c.toDataURL("image/jpeg",q||0.82),w:c.width,h:c.height} }) }
function bdMeasures(p){ return (p.dims||[]).map(function(d){ var t=chainTotal(d); return d.vals.map(fmtSeg).join(" + ")+(t?" = "+t:"") }).join("; ") }
/* ---------- Fotodokumentation ---------- */
function bdPlanPage(d,pl,idx,pins){
  return blobToImage(pl.blob).then(function(img){
    var c=scaledCanvas(img,1600), x=c.getContext("2d"), k=c.width/pl.w, r=Math.max(14,c.width/55);
    pins.forEach(function(q,i){ var px=q.x*pl.w*k, py=q.y*pl.h*k, am=plPinAmp(q), col=BD_AC[am||"N"];
      var dg=plDirDeg(q.dir); if(dg!=null){ x.save(); x.translate(px,py); x.rotate(dg*Math.PI/180); x.fillStyle="#fff"; x.strokeStyle="#000"; x.lineWidth=2; x.beginPath(); x.moveTo(0,-r*2.2); x.lineTo(-r*.7,-r*1.2); x.lineTo(r*.7,-r*1.2); x.closePath(); x.fill(); x.stroke(); x.restore() }
      x.beginPath(); x.arc(px,py,r,0,7); x.fillStyle=col; x.fill(); x.lineWidth=3; x.strokeStyle="#fff"; x.stroke(); x.fillStyle="#fff"; x.font="bold "+Math.round(r*1.1)+"px Arial"; x.textAlign="center"; x.textBaseline="middle"; x.fillText(String(i+1),px,py+1) });
    d.page(); bdHead(d,"Plan: "+pl.name,pl.project+(pins.length?"  ·  "+pins.length+" Pin"+(pins.length>1?"s":""):""));
    var u=c.toDataURL("image/jpeg",0.85), s=Math.min(515/c.width,470/c.height), w=c.width*s, h=c.height*s; d.rect(40,72,515,h+8,"#FFFFFF","#D5DEE9"); d.img(u,c.width,c.height,40+(515-w)/2,76,w,h);
    var y=72+h+30; d.text(40,y,"Pins",11,true,BD_H); d.line(40,y+5,555,y+5,BD_H,1.2); y+=8;
    pins.forEach(function(q,i){ if(y>790){ d.page(); bdHead(d,"Plan: "+pl.name+" (Fortsetzung)",pl.project); y=80 }
      var am=plPinAmp(q); d.rect(42,y+4,10,10,BD_AC[am||"N"]); d.text(58,y+13,(i+1)+"  "+d.fit(q.label,150,9,true),9,true);
      d.text(236,y+13,d.fit(q.loc||"",110,8.5),8.5,false,"#445"); d.text(352,y+13,(q.dir?"Blick "+(PL_DIRS.filter(function(a){return a[0]===q.dir})[0]||["",""])[1]:""),8.5,false,"#445");
      d.text(555,y+13,(q.st==="erledigt"?"erledigt":(q.due?"Frist "+odDate(q.due):"")),8.5,!!am&&am!=="G",am==="R"?BD_AC.R:"#445","r"); y+=17 });
  });
}
function bdFotoPdf(){
  var pr=S.project, list=S.photos.filter(function(p){ return p.project===pr&&!p.fail&&p.blob&&(!bd.loc||p.loc===bd.loc) }).sort(function(a,b){ return String(a.loc||"").localeCompare(String(b.loc||""),"de")||(a.time||0)-(b.time||0) });
  var plans=bd.plans?plansOf():[]; if(!list.length&&!plans.length){ bdMsg("Keine Fotos oder Pläne im gewählten Umfang."); return Promise.resolve() }
  var cut=list.length>150; if(cut) list=list.slice(0,150);
  var d=new OdPdf(), lg=odLogoU(), today=odToday();
  d.page(); d.rect(0,0,595,300,BD_H); d.rect(0,300,595,6,"#2B7BF0");
  if(lg){ var s0=Math.min(160/lg.w,60/lg.h), w0=lg.w*s0, h0=lg.h*s0; d.rect(40,40,w0+24,h0+20,"#FFFFFF"); d.img(lg.u,lg.w,lg.h,52,50,w0,h0) }
  d.text(40,180,"Fotodokumentation",30,true,"#FFFFFF"); d.wrap(pr,500,16,true,2).forEach(function(l,i){ d.text(40,212+i*20,l,16,false,"#FFFFFF") });
  d.text(40,262,"Stand "+today+(bd.loc?"  ·  Ort: "+bd.loc:""),11,false,"#C9D6E6");
  [["Fotos",String(list.length)],["Pläne",String(plans.length)],["Orte",String(Object.keys(list.reduce(function(m,p){m[p.loc]=1;return m},{})).length)]].forEach(function(k,i){ var x=40+i*175; d.rect(x,340,165,70,"#F3F6FA","#D5DEE9"); d.text(x+14,364,k[0],10,false,"#667085"); d.text(x+14,398,k[1],26,true,BD_H) });
  if(cut) d.text(40,440,"Hinweis: Es sind die ersten 150 Fotos enthalten. Wähle einen einzelnen Ort für den Rest.",9,false,"#B3261E");
  var chain=Promise.resolve(), n=0;
  for(var i=0;i<list.length;i+=2){ (function(i){ chain=chain.then(function(){
    var g=list.slice(i,i+2); d.page(); bdHead(d,"Fotos",pr);
    return g.reduce(function(ch,p,gi){ return ch.then(function(){ return bdJpeg(p.annBlob||p.blob,1400,0.8) }).then(function(im){
      var top=76+gi*352, s=Math.min(515/im.w,250/im.h), w=im.w*s, h=im.h*s; d.rect(40,top,515,h+8,"#FFFFFF","#D5DEE9"); d.img(im.u,im.w,im.h,40+(515-w)/2,top+4,w,h);
      var y=top+h+22; d.text(40,y,d.fit(p.loc+"  ·  "+new Date(p.time).toLocaleString("de-DE",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"})+(p.pin?"  ·  Pin „"+p.pin.label+"“":""),515,9.5,true),9.5,true); y+=14;
      var ls=[]; if(p.note) ls=ls.concat(d.wrap("Kommentar: "+p.note,515,9,false,3)); var ms=bdMeasures(p); if(ms) ls=ls.concat(d.wrap("Maße: "+ms,515,9,false,2)); ls.forEach(function(l){ d.text(40,y,l,9); y+=12 });
      n++; bdMsg("Fotos "+n+" von "+list.length+" ...") }) },Promise.resolve());
  }) })(i) }
  plans.forEach(function(pl){ chain=chain.then(function(){ var pins=pinsOf(pl); return bdPlanPage(d,pl,0,pins) }) });
  return chain.then(function(){ var blob=d.build("BauLog · Fotodokumentation · "+pr+" · Stand "+today); var nm=safeName(pr)+(bd.loc?"_"+safeName(bd.loc):"")+"_Fotodokumentation.pdf"; return deliver(blob,nm,"application/pdf").then(function(){ bdMsg("PDF erstellt: "+nm+" ("+list.length+" Fotos, "+plans.length+" Pläne)"+(cut?" – gekürzt auf 150 Fotos.":"")) }) });
}
/* ---------- Tagesbericht ---------- */
function bdDayData(pr,day){
  var ent=lbEntries(pr).filter(function(x){ return shDay(x.t)===day }).sort(function(a,b){ return a.t-b.t });
  var done=tkList(pr).filter(function(t){ return t.status==="erledigt"&&t.m&&shDay(t.m)===day });
  var crew=[]; try{ crew=pjLive(pjGet(pr),"cr") }catch(e){}
  var ph=S.photos.filter(function(p){ return p.project===pr&&p.thumb&&shDay(p.time)===day }).sort(function(a,b){ return a.time-b.time });
  return {ent:ent,done:done,crew:crew,ph:ph,wx:lbWx(pr,day)};
}
function bdTagesPdf(day){
  var pr=S.project, D=bdDayData(pr,day), d=new OdPdf();
  d.page(); bdHead(d,"Tagesbericht",pr+"  ·  "+ztDe(day));
  var y=80;
  function sec(t){ if(y>780){ d.page(); bdHead(d,"Tagesbericht (Fortsetzung)",pr+"  ·  "+ztDe(day)); y=80 } y+=8; d.text(40,y+10,t,11,true,BD_H); d.line(40,y+15,555,y+15,BD_H,1.2); y+=24 }
  function row(t,b,col){ d.wrap(t,515,9.5,!!b,6).forEach(function(l){ if(y>800){ d.page(); bdHead(d,"Tagesbericht (Fortsetzung)",pr+"  ·  "+ztDe(day)); y=80 } d.text(44,y+9,l,9.5,!!b,col); y+=13 }) }
  d.rect(40,y,515,40,"#F3F6FA","#D5DEE9"); d.text(54,y+16,"Wetter",9,false,"#667085"); d.text(54,y+31,D.wx||"nicht erfasst",11,true); d.text(200,y+16,"Personal",9,false,"#667085"); d.text(200,y+31,D.crew.length?D.crew.length+" Kollege"+(D.crew.length>1?"n":""):"nicht erfasst",11,true);
  d.text(340,y+16,"Fotos",9,false,"#667085"); d.text(340,y+31,String(D.ph.length),11,true); d.text(440,y+16,"Erledigt",9,false,"#667085"); d.text(440,y+31,String(D.done.length),11,true); y+=44;
  sec("Personal"); if(!D.crew.length) row("Keine Kollegen im Projekt eingetragen.",0,"#667085"); else D.crew.forEach(function(q){ row("- "+q.n+(q.f?" ("+q.f+")":"")) });
  sec("Leistungen und erledigte Aufgaben"); if(!D.done.length) row("Heute keine Aufgabe als erledigt markiert.",0,"#667085"); else D.done.forEach(function(t){ d.text(44,y+9,"[x]",9.5,true,BD_AC.G); d.wrap(t.was+(t.wer?" ("+t.wer+")":""),490,9.5,false,3).forEach(function(l){ d.text(66,y+9,l,9.5); y+=13 }) });
  sec("Verlauf des Tages"); if(!D.ent.length) row("Keine Einträge.",0,"#667085"); else D.ent.forEach(function(x){ row(lbTime(x.t)+"  "+x.x) });
  if(D.ph.length){ sec("Tagesbilder"); var cols=4, cw=121, ch=90, gap=10, shown=D.ph.slice(0,16);
    return shown.reduce(function(chn,p,i){ return chn.then(function(){ return odImgLoad(p.thumbAnn||p.thumb).then(function(im){ if(!im) return; var cx=i%cols, cy=Math.floor(i/cols); if(cx===0){ if(y+ch+24>800){ d.page(); bdHead(d,"Tagesbericht (Fortsetzung)",pr+"  ·  "+ztDe(day)); y=80 } } var x0=40+cx*(cw+gap), s=Math.min(cw/im.naturalWidth,ch/im.naturalHeight), w=im.naturalWidth*s, h=im.naturalHeight*s; d.rect(x0,y,cw,ch,"#F3F6FA"); d.img(p.thumbAnn||p.thumb,im.naturalWidth,im.naturalHeight,x0+(cw-w)/2,y+(ch-h)/2,w,h); d.text(x0,y+ch+10,d.fit(lbTime(p.time)+" "+p.loc,cw,7.5),7.5,false,"#445"); if(cx===cols-1||i===shown.length-1) y+=ch+18 }) }) },Promise.resolve()).then(function(){ return d.build("BauLog · Tagesbericht · "+pr+" · "+ztDe(day)+" · ohne Zeitdaten") });
  }
  return Promise.resolve(d.build("BauLog · Tagesbericht · "+pr+" · "+ztDe(day)+" · ohne Zeitdaten"));
}
/* ---------- Oberfläche ---------- */
function bdTab(){
  var pr=S.project; if(!pr) return '<div class="empty">Bitte zuerst ein Projekt wählen.</div>';
  if(!bd.day) bd.day=bdToday();
  var locs=allLocs().filter(function(l){ return S.photos.some(function(p){ return p.project===pr&&p.loc===l }) });
  var h='<h3 style="margin:0 0 6px">Berichte · '+esc(pr)+'</h3>';
  h+='<div class="rmc"><b>Fotodokumentation (PDF)</b><div class="help" style="margin:4px 0 8px">Deckblatt, Fotoseiten mit Ort, Zeit, Notiz und Maßen, danach alle Pläne mit nummerierten Pins (Ampelfarbe nach Frist, Blickrichtung) und Pin-Liste.</div>'
   +'<div class="row" style="gap:8px;flex-wrap:wrap"><select id="bdLoc" aria-label="Ort" style="flex:1;min-width:140px"><option value="">Alle Orte</option>'+locs.map(function(l){ return '<option'+(l===bd.loc?' selected':'')+'>'+esc(l)+'</option>' }).join("")+'</select><label class="chk"><input type="checkbox" id="bdPlans"'+(bd.plans?' checked':'')+'><span>Pläne mit Pins</span></label></div>'
   +'<div class="acts"><button type="button" class="primary" data-bd="foto"'+(bd.busy?' disabled':'')+'>Fotodokumentation erstellen</button></div></div>';
  h+='<div class="rmc"><b>Tagesbericht (PDF)</b><div class="help" style="margin:4px 0 8px">Wetter, Personal (Kollegen im Projekt), erledigte Aufgaben, Verlauf und Tagesbilder. Wetter trägst du im Logbuch ein. Arbeitszeiten sind nicht enthalten.</div>'
   +'<div class="row" style="gap:8px"><input type="date" id="bdDay" value="'+esc(bd.day)+'" aria-label="Tag" style="flex:1"></div><div class="acts"><button type="button" class="primary" data-bd="tag"'+(bd.busy?' disabled':'')+'>Tagesbericht erstellen</button></div></div>';
  return h+'<div class="help" id="bdMsg">'+esc(bd.msg)+'</div>';
}
function bdRun(kind){
  if(bd.busy) return; bd.busy=true; bdMsg("Erstelle ...");
  var p;
  try{ p=kind==="foto"?bdFotoPdf():bdTagesPdf(bd.day||bdToday()).then(function(bl){ var nm=safeName(S.project)+"_Tagesbericht_"+(bd.day||bdToday())+".pdf"; return deliver(bl,nm,"application/pdf").then(function(){ bdMsg("PDF erstellt: "+nm) }) }) }
  catch(e){ p=Promise.reject(e) }   /* Fehler beim Start dürfen den Knopf nicht dauerhaft sperren */
  Promise.resolve(p).catch(function(e){ var m="Fehler: "+((e&&e.message)||e)+" (zu wenig Speicher? Wähle einen einzelnen Ort.)"; bdMsg(m); try{ toast(m) }catch(x){} }).then(function(){ bd.busy=false; try{ var b=document.querySelector('[data-bd="foto"],[data-bd="tag"]'); if(b) b.disabled=false }catch(x){} });
}
/* ---------- Navigator ---------- */
function nvTab(){
  var pr=S.project; if(!pr) return '<div class="empty">Bitte zuerst ein Projekt wählen.</div>';
  function node(key,title,count,inner,open){ return '<details class="rmc nv" data-k="'+key+'"'+((bd.open[key]!=null?bd.open[key]:open)?' open':'')+'><summary><b>'+esc(title)+'</b> <span class="help" style="margin:0">'+count+'</span></summary>'+inner+'</details>' }
  var ph=S.photos.filter(function(p){ return p.project===pr }), locs=allLocs().filter(function(l){ return ph.some(function(p){ return p.loc===l }) });
  var fo=locs.map(function(l){ var it=ph.filter(function(p){ return p.loc===l }).sort(function(a,b){ return b.time-a.time }); return node("f:"+l,l,it.length+" Foto"+(it.length>1?"s":""),'<div class="photos">'+it.slice(0,60).map(function(p){ return '<button type="button" class="ph" data-nv="ph" data-id="'+p.id+'"><img alt="" src="'+(p.thumbAnn||p.thumb)+'"></button>' }).join("")+'</div>'+(it.length>60?'<div class="help">… und '+(it.length-60)+' weitere (Fotosammlung mit Filter)</div>':''),false) }).join("");
  var pls=plansOf().map(function(p){ var ps=pinsOf(p); return node("p:"+p.id,p.name,ps.length+" Pin"+(ps.length===1?"":"s"),'<div class="acts"><button type="button" class="small" data-nv="pl" data-id="'+p.id+'">Plan öffnen</button></div>'+ps.map(function(x){ var am=plPinAmp(x); return '<button type="button" class="nitem" data-nv="pin" data-id="'+p.id+'" data-pin="'+x.id+'"><span style="flex:1"><div class="t"><b style="color:'+BD_AC[am||"N"]+'">●</b> '+esc(x.label)+'</div><div class="s">'+plCountPhotos(p,x)+' Foto(s)'+(x.due&&x.st!=="erledigt"?' · Frist '+esc(odDate(x.due)):'')+(x.st==="erledigt"?' · erledigt':'')+'</div></span></button>' }).join(""),false) }).join("");
  var tk=tkList(pr), to=tk.filter(function(t){ return t.status!=="erledigt" }), nt=S.notes.filter(function(n){ return !n.deleted&&n.project===pr });
  var h='<h3 style="margin:0 0 6px">Navigator · '+esc(pr)+'</h3><div class="help" style="margin:0 0 8px">Alles zum Projekt auf einen Blick. Tippe auf ein Foto, einen Plan oder Pin zum Öffnen.</div>';
  h+=node("fotos","Fotos",ph.length+" gesamt",fo||'<div class="help">Keine Fotos.</div>',true);
  h+=node("plaene","Pläne",plansOf().length+" gesamt",pls||'<div class="help">Keine Pläne.</div>',true);
  h+=node("aufg","Aufgaben",to.length+" offen von "+tk.length,'<button type="button" class="nitem" data-nv="tk"><span class="t">Aufgabenliste öffnen</span></button>'+to.slice(0,30).map(function(t){ return '<div class="help" style="margin:2px 0 2px 8px">'+(tkIsoLate(t.bis)?'<b style="color:#c62828">überfällig</b> · ':'')+esc(t.was)+(t.wer?' ('+esc(t.wer)+')':'')+(t.bis?' · bis '+esc(tkDate(t.bis)):'')+'</div>' }).join(""),false);
  h+=node("notiz","Notizen",nt.length+" gesamt",nt.slice().sort(function(a,b){ return b.time-a.time }).slice(0,40).map(function(n){ return '<button type="button" class="nitem" data-nv="nt" data-id="'+n.id+'"><span style="flex:1"><div class="t">'+esc(n.title||"Ohne Titel")+'</div><div class="s">'+esc(new Date(n.time).toLocaleDateString("de-DE"))+'</div></span></button>' }).join("")||'<div class="help">Keine Notizen.</div>',false);
  return h;
}
function nvGo(b){
  var a=b.getAttribute("data-nv"), id=b.getAttribute("data-id"); $("overview").hidden=true;
  if(a==="ph"){ var p=photoById(id); if(p) openModal(p) }
  else if(a==="pl"||a==="pin"){ var pl=plById(id); if(pl){ $("plans").hidden=false; plView(pl); if(a==="pin") plPinOpen(b.getAttribute("data-pin")) } }
  else if(a==="tk") tkOpen();
  else if(a==="nt"){ var n=S.notes.filter(function(x){ return x.id===id })[0]; if(n) openNote(n) }
}
OV_TABS.push(["bd","Berichte"],["nv","Navigator"]); OV_EXT.bd=bdTab; OV_EXT.nv=nvTab;
$("ovBody").addEventListener("click",function(e){
  if(ov.tab==="bd"){ var b=e.target.closest("[data-bd]"); if(b) bdRun(b.getAttribute("data-bd")) }
  else if(ov.tab==="nv"){ var n=e.target.closest("[data-nv]"); if(n) nvGo(n) }
});
$("ovBody").addEventListener("change",function(e){
  if(ov.tab==="bd"){ var t=e.target; if(t.id==="bdLoc") bd.loc=t.value; else if(t.id==="bdPlans") bd.plans=t.checked; else if(t.id==="bdDay") bd.day=t.value||bdToday() }
});
$("ovBody").addEventListener("toggle",function(e){ var d=e.target; if(ov.tab==="nv"&&d.classList&&d.classList.contains("nv")) bd.open[d.getAttribute("data-k")]=d.open },true);
