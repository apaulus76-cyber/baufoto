/* BauLog: Zeichenblatt (A4/A3/A2, Maßstab) mit verschiebbarer Legende und Plankopf; der Export entspricht genau dem Blatt */
(function(){
  "use strict";
  var PAPER={A4:[210,297],A3:[297,420],A2:[420,594]}, NS=[10,20,25,50,75,100,125,150,200,250,500], U=7, MAXPX=14e6; /* Export: bis 7 Pixel je mm Papier, große Blätter weniger (Speichergrenze des iPad) */
  function upm(d){return Math.min(U,Math.sqrt(MAXPX/(d.w*d.h)))}
  var R={leg:null,pk:null,fr:null};
  function g(id){return document.getElementById(id)}
  function sh(){return fv.f&&fv.f.sheet}
  function dims(s){var p=PAPER[s.fmt]||PAPER.A3; return {w:s.land?p[1]:p[0],h:s.land?p[0]:p[1]}}
  function ensure(){
    var f=fv.f; if(!f.sheet) f.sheet={on:false,fmt:"A3",land:true,N:50,x:0,y:0,leg:null,pk:{on:true,x:null,y:null,datum:"",bearb:"",fr:[{l:"Freifeld 1",v:""},{l:"Freifeld 2",v:""}]}};
    if(!f.sheet.pk) f.sheet.pk={on:true,x:null,y:null,datum:"",bearb:"",fr:[{l:"Freifeld 1",v:""},{l:"Freifeld 2",v:""}]};
    return f.sheet;
  }
  function today(){var d=new Date();function p(n){return (n<10?"0":"")+n} return p(d.getDate())+"."+p(d.getMonth()+1)+"."+d.getFullYear()}
  function bbox(){
    var f=fv.f,a=1e12,b=1e12,c=-1e12,d=-1e12;
    f.nodes.forEach(function(n){a=Math.min(a,n.x);c=Math.max(c,n.x);b=Math.min(b,n.y);d=Math.max(d,n.y)});
    (f.shapes||[]).forEach(function(q){q.pts.forEach(function(p){a=Math.min(a,p.x);c=Math.max(c,p.x);b=Math.min(b,p.y);d=Math.max(d,p.y)})});
    var r=window.fvBgRect&&fvBgRect(); if(r&&f.bg&&f.bg.cal){a=Math.min(a,r.x);c=Math.max(c,r.x+r.w);b=Math.min(b,r.y);d=Math.max(d,r.y+r.h)}
    return a>c?null:{x0:a,y0:b,x1:c,y1:d,w:c-a,h:d-b,cx:(a+c)/2,cy:(b+d)/2};
  }
  /* kleinster Normmaßstab, bei dem der Grundriss samt Rand (je 25 mm) aufs Blatt passt */
  function needN(s){
    var bb=bbox(); if(!bb) return null; var d=dims(s),aw=d.w-50,ah=d.h-50;
    var need=Math.max(bb.w/aw,bb.h/ah); return NS.filter(function(n){return n>=need})[0]||Math.ceil(need/100)*100;
  }
  function center(s){ var bb=bbox(),d=dims(s),N=s.N; if(bb){ s.x=bb.cx-d.w*N/2; s.y=bb.cy-d.h*N/2 } else { var z=fvStage(),c=fvWorld(z.w/2,z.h/2); s.x=c.x-d.w*N/2; s.y=c.y-d.h*N/2 } }
  function zoomTo(s){ var d=dims(s),z=fvStage(),W=d.w*s.N,H=d.h*s.N,k=Math.min(z.w/(W*1.06),z.h/(H*1.06)); fv.s=Math.max(0.004,Math.min(6,k)); fv.tx=z.w/2-(s.x+W/2)*fv.s; fv.ty=z.h/2-(s.y+H/2)*fv.s }
  window.blOn=function(){var s=sh(); return !!(s&&s.on)};

  /* ---------- Plankopf ---------- */
  function pkCells(s){
    var f=fv.f,pk=s.pk,c=[
      {l:"Projekt",v:(window.S&&S.project)||"",span:2},
      {l:"Plan",v:f.name||"Grundriss",span:2},
      {l:"Planart",v:pk.art||"",span:1},
      {l:"Plannummer",v:pk.nr||"",span:1},
      {l:"Maßstab",v:"1:"+s.N,span:1},
      {l:"Blattformat",v:s.fmt+(s.land?" quer":" hoch"),span:1},
      {l:"Datum",v:pk.datum||today(),span:1},
      {l:"Bearbeiter",v:pk.bearb||"",span:1}
    ];
    (pk.fr||[]).forEach(function(q){c.push({l:q.l||"",v:q.v||"",span:1})});
    return c;
  }
  var PKW=120,CH=9,BARH=11;
  function pkSize(s){ var c=pkCells(s),rows=0,col=0; c.forEach(function(q){ if(q.span===2){ if(col) {rows++;col=0} rows++ } else { col++; if(col===2){rows++;col=0} } }); if(col) rows++; return {w:PKW,h:rows*CH+BARH} }
  function fit(x,t,px,maxW,wt){ var k=px; x.font=wt+" "+k+"px system-ui,Arial,sans-serif"; while(k>px*0.55&&x.measureText(t).width>maxW){k-=1; x.font=wt+" "+k+"px system-ui,Arial,sans-serif"} return t }
  function drawPk(x,px,py,u,s){
    var c=pkCells(s),sz=pkSize(s),W=sz.w*u,H=sz.h*u,cw=PKW/2*u,ch=CH*u;
    x.save(); x.fillStyle="#fff"; x.fillRect(px,py,W,H); x.strokeStyle="#14202b"; x.lineWidth=Math.max(1,0.5*u); x.strokeRect(px,py,W,H);
    x.lineWidth=Math.max(1,0.2*u); x.strokeStyle="#9aa8b8";
    var row=0,col=0;
    c.forEach(function(q){
      if(q.span===2&&col){row++;col=0}
      var cx=px+col*cw,cy=py+row*ch,w=q.span===2?2*cw:cw;
      x.strokeRect(cx,cy,w,ch);
      x.textAlign="left"; x.textBaseline="alphabetic"; x.fillStyle="#5a6b7b"; x.font="500 "+(1.9*u)+"px system-ui,Arial,sans-serif"; x.fillText(q.l,cx+1.3*u,cy+3.1*u);
      x.fillStyle="#14202b"; var t=q.v; fit(x,t,3.3*u,w-2.6*u,"700"); x.fillText(t,cx+1.3*u,cy+7.4*u);
      if(q.span===2){row++;col=0} else { col++; if(col===2){row++;col=0} }
    });
    if(col) row++;
    var by=py+row*ch+BARH*u*0.55,bx=px+3*u,L=1000/s.N*u;
    x.strokeStyle="#14202b"; x.lineWidth=Math.max(1,0.4*u); x.beginPath(); x.moveTo(bx,by); x.lineTo(bx+L,by); x.moveTo(bx,by-1.3*u); x.lineTo(bx,by+1.3*u); x.moveTo(bx+L,by-1.3*u); x.lineTo(bx+L,by+1.3*u); x.stroke();
    x.fillStyle="#14202b"; x.font="600 "+(2.2*u)+"px system-ui,Arial,sans-serif"; x.textBaseline="middle"; x.fillText("1 m",bx+L+2*u,by); x.fillText("Maße in mm",bx+L+16*u,by);
    x.restore(); return {x:px,y:py,w:W,h:H};
  }

  /* ---------- Legende, Rahmen, Plankopf auf dem Blatt ---------- */
  function decor(x,ox,oy,u,s,rec){
    var d=dims(s),N=s.N,pk=s.pk;
    x.save(); x.strokeStyle="#14202b"; x.lineWidth=Math.max(1,0.5*u); x.strokeRect(ox+7*u,oy+7*u,(d.w-14)*u,(d.h-14)*u); x.restore();
    var items=fv.legend?fvLegendItems():null,fs=2.3*u,lsz=null,psz=pk.on?pkSize(s):null;
    if(items){ var t=document.createElement("canvas").getContext("2d"); lsz=fvLegendBox(t,0,0,items,fs,false,0); lsz={w:lsz.w/u,h:lsz.h/u} }
    if(pk.on&&(pk.x==null||pk.y==null)){ pk.x=d.w-10-psz.w; pk.y=d.h-10-psz.h }
    if(items&&!s.leg){ var ly=d.h-10-lsz.h; if(pk.on&&lsz.w+psz.w+30>d.w) ly=pk.y-4-lsz.h; s.leg={x:10,y:Math.max(10,ly)} }
    var r={};
    if(pk.on) r.pk=drawPk(x,ox+pk.x*u,oy+pk.y*u,u,s);
    if(items){ var b=fvLegendBox(x,ox+s.leg.x*u,oy+s.leg.y*u,items,fs,false,0); r.leg={x:ox+s.leg.x*u,y:oy+s.leg.y*u,w:b.w,h:b.h} }
    if(rec){ R.leg=r.leg||null; R.pk=r.pk||null }
  }
  window.blPaint=function(x){
    var s=sh(); if(!s||!s.on){R.leg=R.pk=R.fr=null;return}
    var d=dims(s),k=fv.s,N=s.N,z=fvStage(),X0=s.x*k+fv.tx,Y0=s.y*k+fv.ty,pw=d.w*N*k,ph=d.h*N*k,u=N*k;
    x.save(); x.fillStyle="rgba(20,40,70,.08)"; x.beginPath(); x.rect(0,0,z.w,z.h); x.rect(X0,Y0,pw,ph); x.fill("evenodd");
    x.strokeStyle="#2b7bf0"; x.lineWidth=2; x.setLineDash([8,5]); x.strokeRect(X0,Y0,pw,ph); x.setLineDash([]);
    x.fillStyle="#2b7bf0"; x.font="700 12px system-ui,Arial,sans-serif"; x.textAlign="left"; x.textBaseline="bottom"; x.fillText(s.fmt+(s.land?" quer":" hoch")+" · 1:"+N+" · Blatt am Rand ziehen zum Verschieben",X0,Y0-4);
    x.restore();
    decor(x,X0,Y0,u,s,true);
    R.fr={x:X0,y:Y0,w:pw,h:ph};
  };
  /* Treffer: "pk", "leg" (immer oben) oder "fr" (Rand des Blattes) */
  window.blHit=function(px,py,kind){
    var s=sh(); if(!s||!s.on) return null;
    function ins(r,m){return r&&px>=r.x-(m||0)&&px<=r.x+r.w+(m||0)&&py>=r.y-(m||0)&&py<=r.y+r.h+(m||0)}
    if(kind==="box"){ if(ins(R.pk)) return "pk"; if(ins(R.leg)) return "leg"; return null }
    if(kind==="frame"){ var r=R.fr; if(!r) return null; var m=14; if(ins(r,m)&&!(px>r.x+m&&px<r.x+r.w-m&&py>r.y+m&&py<r.y+r.h-m)) return "fr"; return null }
    return null;
  };
  window.blDrag=function(what,dx,dy){
    var s=sh(); if(!s) return; var N=s.N;
    if(what==="fr"){ s.x+=dx; s.y+=dy }
    else if(what==="pk"){ s.pk.x+=dx/N; s.pk.y+=dy/N }
    else if(what==="leg"&&s.leg){ s.leg.x+=dx/N; s.leg.y+=dy/N }
  };

  /* ---------- Export: genau das Blatt ---------- */
  window.blRender=function(){
    var s=sh(),d=dims(s),N=s.N,u=upm(d),W=Math.round(d.w*u),H=Math.round(d.h*u),k=u/N;
    var cv=document.createElement("canvas"); cv.width=W; cv.height=H; var x=cv.getContext("2d");
    var nocal=fv.f.bg&&!fv.f.bg.cal;
    fvPaintPlan(x,{s:k,tx:-s.x*k,ty:-s.y*k},W,H,{grid:false,nodes:true,fs:Math.round(2.6*u),lw:Math.max(2,Math.round(0.5*u)),bgAlpha:nocal?0:0.55,angles:fv.showAng,symStyle:fv.f.symStyle,hideLock:true,hideWl:!fv.f.exWl});
    decor(x,0,0,u,s,false);
    cv.sExp=k; cv.sheet={wmm:d.w,hmm:d.h,N:N,fmt:s.fmt,land:s.land}; return cv;
  };

  /* ---------- Panel ---------- */
  function opt(v,t,cur){return '<option value="'+v+'"'+(String(cur)===String(v)?' selected':'')+'>'+t+'</option>'}
  window.blPanel=function(){
    var s=ensure(),pk=s.pk,bb=bbox(),need=needN(s),warn="";
    if(s.on&&need&&need>s.N) warn='<div class="help" style="color:#b00020">Der Grundriss ist größer als das Blatt bei 1:'+s.N+'. Passend wäre mindestens 1:'+need+' („Passenden Maßstab wählen“).</div>';
    var h='<div class="edhelp"><b>Zeichenblatt</b> · Rahmen in echter Papiergröße. Legende und Plankopf liegen auf dem Blatt: mit dem Finger verschieben, sie bleiben beim Zoomen und Verschieben des Blattes an ihrem Platz. PDF und Bild zeigen genau dieses Blatt (A4, A3 oder A2, voll lesbar) (Maßstab stimmt bei Druck mit 100 %).</div>';
    h+='<div class="row"><label class="snap"><input type="checkbox" id="blOnC"'+(s.on?' checked':'')+'> Blatt anzeigen</label><label class="snap">Format <select id="blFmt">'+opt("A4","A4",s.fmt)+opt("A3","A3",s.fmt)+opt("A2","A2",s.fmt)+'</select></label><label class="snap">Ausrichtung <select id="blLand">'+opt("1","quer",s.land?1:0)+opt("0","hoch",s.land?1:0)+'</select></label><label class="snap">Maßstab 1: <select id="blN">'+NS.map(function(n){return opt(n,n,s.N)}).join("")+'</select></label></div>';
    h+='<div class="row"><button type="button" data-a="blAuto">Passenden Maßstab wählen</button><button type="button" data-a="blFit">Blatt auf Grundriss setzen</button><button type="button" data-a="blView">Blatt einpassen</button><label class="snap"><input type="checkbox" id="blLegC"'+(fv.legend?' checked':'')+'> Legende</label><label class="snap"><input type="checkbox" id="blPkC"'+(pk.on?' checked':'')+'> Plankopf</label><button type="button" data-a="blReset">Legende und Plankopf zurücksetzen</button></div>'+warn;
    h+='<div class="row"><label class="snap">Datum <input type="text" id="blDat" maxlength="20" value="'+esc(pk.datum||"")+'" placeholder="'+today()+'" style="width:110px;min-height:36px;font-size:16px"></label><label class="snap">Planart <input type="text" id="blArt" list="blArtL" maxlength="30" value="'+esc(pk.art||"")+'" placeholder="z. B. Grundriss" style="width:150px;min-height:36px;font-size:16px"></label><datalist id="blArtL"><option value="Grundriss Bestand"><option value="Grundriss Planung"><option value="Installationsplan"><option value="Röntgenplan"><option value="Möblierungsplan"></datalist><label class="snap">Plannummer <input type="text" id="blNr" maxlength="20" value="'+esc(pk.nr||"")+'" placeholder="z. B. 01" style="width:100px;min-height:36px;font-size:16px"></label><label class="snap">Bearbeiter <input type="text" id="blBe" maxlength="40" value="'+esc(pk.bearb||"")+'" style="width:150px;min-height:36px;font-size:16px"></label></div>';
    h+='<div class="row">'+(pk.fr||[]).map(function(q,i){return '<label class="snap"><input type="text" id="blFl'+i+'" maxlength="24" value="'+esc(q.l||"")+'" style="width:100px;min-height:36px;font-size:16px" aria-label="Feldname"> <input type="text" id="blFv'+i+'" maxlength="60" value="'+esc(q.v||"")+'" style="width:140px;min-height:36px;font-size:16px" aria-label="Eintrag"></label>'}).join("")+((pk.fr||[]).length<4?'<button type="button" data-a="blFrAdd">+ Freifeld</button>':'')+((pk.fr||[]).length?'<button type="button" data-a="blFrDel">− Freifeld</button>':'')+'<button type="button" class="primary" data-a="blOk">Plankopf übernehmen</button></div>';
    h+='<div class="row"><button type="button" class="primary" data-a="blPdf">PDF (Blatt, Maßstab genau)</button><button type="button" data-a="blPng">Bild (PNG)</button><button type="button" data-a="blTeam">Als Plan ins Projekt speichern</button><button type="button" data-a="panelOff">Schließen</button></div><div class="help" id="fvMsg"></div>';
    return h;
  };
  function readPk(){
    var s=ensure(),pk=s.pk; if(g("blDat")) pk.datum=g("blDat").value.trim().slice(0,20); if(g("blBe")) pk.bearb=g("blBe").value.trim().slice(0,40); if(g("blArt")) pk.art=g("blArt").value.trim().slice(0,30); if(g("blNr")) pk.nr=g("blNr").value.trim().slice(0,20);
    (pk.fr||[]).forEach(function(q,i){ if(g("blFl"+i)) q.l=g("blFl"+i).value.trim().slice(0,24); if(g("blFv"+i)) q.v=g("blFv"+i).value.trim().slice(0,60) });
  }
  function redraw(msg){ fvTouch(); fvRenderPanel(); fvDraw(); if(msg) fvMsg(msg,"ok") }
  function turnOn(){
    var s=ensure(); s.on=true; var n=needN(s); if(n) s.N=n; center(s); zoomTo(s);
  }
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("#fvPanel [data-a^=bl]"),a=b&&b.getAttribute("data-a"); if(!a) return;
    var s=ensure();
    if(a==="blAuto"){ var n=needN(s); if(n){ s.N=n; center(s); zoomTo(s); redraw("Maßstab 1:"+n+" gewählt, Blatt zentriert.") } else fvMsg("Es ist noch nichts gezeichnet.","bad") }
    else if(a==="blFit"){ center(s); redraw("Blatt auf den Grundriss gesetzt.") }
    else if(a==="blView"){ zoomTo(s); fvDraw() }
    else if(a==="blReset"){ s.leg=null; s.pk.x=null; s.pk.y=null; redraw("Legende und Plankopf stehen wieder unten auf dem Blatt.") }
    else if(a==="blOk"){ readPk(); redraw("Plankopf übernommen.") }
    else if(a==="blFrAdd"){ readPk(); s.pk.fr.push({l:"Freifeld "+(s.pk.fr.length+1),v:""}); redraw() }
    else if(a==="blFrDel"){ readPk(); s.pk.fr.pop(); redraw() }
    else if(a==="blPdf"){ readPk(); fvTouch(); fvExportPdf(s.fmt) }
    else if(a==="blPng"){ readPk(); fvExportPng() }
    else if(a==="blTeam"){ readPk(); fvExportTeam() }
  });
  document.addEventListener("change",function(e){
    var t=e.target; if(!t||!t.id||t.id.indexOf("bl")!==0||!t.closest||!t.closest("#fvPanel")) return;
    var s=ensure();
    if(t.id==="blOnC"){ if(t.checked) turnOn(); else s.on=false; redraw() }
    else if(t.id==="blFmt"){ s.fmt=t.value; var n=needN(s); center(s); s.leg=null; s.pk.x=null; s.pk.y=null; redraw() }
    else if(t.id==="blLand"){ s.land=t.value==="1"; center(s); s.leg=null; s.pk.x=null; s.pk.y=null; redraw() }
    else if(t.id==="blN"){ s.N=+t.value; center(s); redraw() }
    else if(t.id==="blLegC"){ fv.legend=t.checked; redraw() }
    else if(t.id==="blPkC"){ s.pk.on=t.checked; redraw() }
  });
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("#fvSheetB"); if(!b||!fv.f) return;
    fv.panel=fv.panel==="sheet"?"":"sheet"; if(fv.panel==="sheet") ensure(); fvRenderPanel(); fvDraw();
    b.setAttribute("aria-pressed",fv.panel==="sheet"?"true":"false");
  });
})();
