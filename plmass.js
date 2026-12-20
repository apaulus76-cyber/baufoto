"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 7.18: Maßprüfung direkt im Plan.
   Beim PDF-Import liest BauLog alle Maßzahlen (z. B. 1,55 oder 4,20) mit ihrer Position aus dem Text des PDFs. Bei bereits importierten Plänen
   holt „Maße aus PDF“ das nach. In der Plananzeige legt „Maße prüfen“ über jedes erkannte Maß ein Feld (grau = offen, grün = passt, rot = Abweichung).
   Antippen: Ist-Wert eintragen (Abweichung wird gerechnet) oder „Passt“ setzen. Das Soll aus dem Plan lässt sich ändern, falls sich die Absprache
   geändert hat (der alte Planwert bleibt sichtbar). Der Ist-Wert steht im Plan neben dem Soll. Bericht als PDF (Plan mit Soll/Ist und Tabelle).
   Die Prüfwerte liegen im Plan auf diesem Gerät (Felder dims, mc); sie gehen nicht an andere Geräte. Schalter: bf_mcoff=true. Toleranz: bf_mctol (mm, Standard 10). */
(function(){
  if(typeof plRenderPage!=="function"||typeof plAdd!=="function"||typeof plRenderPins!=="function"||!document.getElementById("pvWrap")||typeof savePlan!=="function") return;
  if(store.get("bf_mcoff",false)===true) return;
  function nz(s){ return String(s==null?"":s) }
  function tol(){ var t=parseFloat(store.get("bf_mctol",10)); return isNaN(t)||t<0?10:t }
  /* ---------- Maße im PDF-Text erkennen ---------- */
  function parseM(s,withInt){
    s=nz(s).trim(); var m=/^(\d{1,2})[,.](\d{2})$/.exec(s), v;
    if(m){ v=parseFloat(m[1]+"."+m[2]); if(v>=0.05&&v<=40) return {mm:Math.round(v*1000),u:"m"} }
    if(withInt){ m=/^(\d{2,4})$/.exec(s); if(m){ v=parseInt(m[1],10); if(v>=10&&v<=999) return {mm:v*10,u:"cm"} } }
    return null;
  }
  function extract(pg,withInt,diag){
    var L=window.pdfjsLib; if(!L||!L.Util) return Promise.resolve([]);
    var v1=pg.getViewport({scale:1});
    return pg.getTextContent().then(function(tc){
      var out=[], seen={}, its=[];
      tc.items.forEach(function(it){ if(it&&typeof it.str==="string"&&it.str.replace(/\s+/g,"")!=="") its.push(it) });
      if(diag) diag.items=its.length;
      /* Benachbarte Stücke auf gleicher Grundlinie zusammenfügen (CAD-PDFs zerlegen „1,55“ oft in „1“, „,“, „55“) */
      var merged=[], cur=null;
      its.forEach(function(it){
        var m=L.Util.transform(v1.transform,it.transform), n=Math.hypot(m[0],m[1])||1, h=Math.hypot(m[2],m[3])||8;
        var o={str:String(it.str).replace(/[\u201a\u2019]/g,",").replace(/\s+/g,""),m:m,ux:m[0]/n,uy:m[1]/n,h:h,len:it.width||h*0.6*String(it.str).length};
        if(cur){ var dx=o.m[4]-cur.m[4], dy=o.m[5]-cur.m[5], along=dx*cur.ux+dy*cur.uy, across=-dx*cur.uy+dy*cur.ux;
          if(Math.abs(across)<cur.h*0.35&&Math.abs(o.ux-cur.ux)<0.05&&Math.abs(o.uy-cur.uy)<0.05&&along>-cur.h*0.3&&along-cur.len<cur.h*0.8&&cur.str.length<9){ cur.str+=o.str; cur.len=Math.max(cur.len,along+o.len); return } }
        merged.push(o); cur=o;
      });
      merged.forEach(function(o){
        var r=parseM(o.str,withInt); if(!r) return;
        var m=o.m, ux=o.ux, uy=o.uy, h=o.h, len=o.len;
        var cx=m[4]+ux*len/2+uy*h/2, cy=m[5]+uy*len/2-ux*h/2;
        var ex=Math.abs(ux)*len+Math.abs(uy)*h, ey=Math.abs(uy)*len+Math.abs(ux)*h;
        var key=Math.round(cx)+"_"+Math.round(cy); if(seen[key]) return; seen[key]=1;
        out.push({id:"d"+out.length,t:o.str,v:r.mm,u:r.u,x:+(cx/v1.width).toFixed(5),y:+(cy/v1.height).toFixed(5),w:+(ex/v1.width).toFixed(5),h:+(ey/v1.height).toFixed(5)});
      });
      return out.slice(0,400);
    });
  }
  var _rp=plRenderPage; plRenderPage=function(doc,i){
    return _rp(doc,i).then(function(c){
      return doc.getPage(i).then(function(pg){ return extract(pg,store.get("bf_mcint",false)===true) }).then(function(d){ c.__dims=d; return c },function(){ return c });
    });
  };
  var _pa=plAdd; plAdd=function(name,canvas,silent){
    return _pa(name,canvas,silent).then(function(p){
      if(p&&canvas&&canvas.__dims&&canvas.__dims.length){ p.dims=canvas.__dims; return savePlan(p).then(function(){ return p }) }
      return p;
    });
  };
  /* ---------- Rechnen ---------- */
  function fmt(mm,u){ if(mm==null) return ""; return u==="cm"?String(Math.round(mm/10)):(mm/1000).toFixed(2).replace(".",",") }
  function parseIn(str,u){
    var t=nz(str).trim().replace(",","."); if(!t) return null; var v=parseFloat(t); if(isNaN(v)) return null;
    if(u==="cm") return Math.round(v*10);
    return v<100?Math.round(v*1000):Math.round(v);
  }
  function chk(p,d){ return (p.mc&&p.mc[d.id])||null }
  function soll(p,d){ var c=chk(p,d); return c&&c.soll!=null?c.soll:d.v }
  function dev(p,d){ var c=chk(p,d); return c&&c.ist!=null?c.ist-soll(p,d):null }
  function state(p,d){ var c=chk(p,d); if(!c) return "o"; if(c.ok) return "g"; if(c.ist!=null) return Math.abs(c.ist-soll(p,d))<=tol()?"g":"r"; return "o" }
  function counts(p){ var n=0,done=0,bad=0,chg=0; (p.dims||[]).forEach(function(d){ n++; var s=state(p,d), c=chk(p,d); if(s!=="o") done++; if(s==="r") bad++; if(c&&c.soll!=null&&c.soll!==d.v) chg++ }); return {n:n,done:done,bad:bad,chg:chg} }
  function sgn(x){ return (x>0?"+":"")+x }
  function save(p){ return savePlan(p) }
  /* ---------- Darstellung ---------- */
  var st=document.createElement("style");
  st.textContent="#pvMcL{position:absolute;left:0;top:0;width:0;height:0}.mcb{position:absolute;transform:translate(-50%,-50%);border:calc(2px*var(--inv)) solid #667085;background:rgba(102,112,133,.16);border-radius:calc(4px*var(--inv));padding:0;min-width:calc(30px*var(--inv));min-height:calc(24px*var(--inv));cursor:pointer;color:#111}"
    +".mcb.g{border-color:#2e7d32;background:rgba(46,125,50,.22)}.mcb.r{border-color:#b3261e;background:rgba(179,38,30,.25)}.mcb.sel{outline:calc(3px*var(--inv)) solid #1f6fd1}"
    +".mcb i{position:absolute;left:50%;top:100%;transform:translateX(-50%);white-space:nowrap;font:700 calc(13px*var(--inv))/1.2 system-ui,sans-serif;font-style:normal;background:#fff;border:calc(1px*var(--inv)) solid currentColor;border-radius:calc(4px*var(--inv));padding:0 calc(3px*var(--inv));pointer-events:none}"
    +".mcb.g i{color:#2e7d32}.mcb.r i{color:#b3261e}.mcb.c i{color:#a15c00}"
    +"#mcBar{font-size:13px;margin:4px 0;display:flex;gap:8px;align-items:center;flex-wrap:wrap}#mcBar b{font-weight:700}#mcSheet{position:fixed;left:0;right:0;bottom:0;z-index:8000;background:var(--surface,#fff);color:var(--ink,#1a1a1a);box-shadow:0 -4px 24px rgba(0,0,0,.25);border-radius:16px 16px 0 0;padding:12px 14px 16px;max-width:560px;margin:0 auto}"
    +"#mcSheet input{width:100%;font:inherit;min-height:44px;padding:4px 8px;box-sizing:border-box}#mcSheet .rw{display:grid;grid-template-columns:110px 1fr;gap:8px;align-items:center;margin:6px 0}#mcSheet .acts{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}#mcSheet .acts button{min-height:46px;flex:1;min-width:96px}";
  document.head.appendChild(st);
  var wrap=document.getElementById("pvWrap"), pins=document.getElementById("pvPins"), layer=document.createElement("div"); layer.id="pvMcL"; layer.hidden=true; wrap.insertBefore(layer,pins);
  ["pointerdown","pointerup","click","touchstart","mousedown"].forEach(function(ev){ layer.addEventListener(ev,function(e){ e.stopPropagation() }) });
  var on=false, selId=null, adding=false;
  function paint(){
    var p=pv.plan; layer.hidden=!on||!p; var bar=document.getElementById("mcBar");
    if(!p||!on){ layer.innerHTML=""; if(bar) bar.hidden=true; return }
    var dims=p.dims||[];
    layer.innerHTML=dims.map(function(d){
      var s=state(p,d), c=chk(p,d), e=c&&c.soll!=null&&c.soll!==d.v, lab="";
      if(c&&c.ist!=null) lab=(e?"▲ ":"")+fmt(soll(p,d),d.u)+" → "+fmt(c.ist,d.u)+(c.ok&&s==="g"&&Math.abs(c.ist-soll(p,d))>tol()?" ✓":"");
      else if(c&&c.ok) lab=(e?"▲ "+fmt(soll(p,d),d.u)+" ":"")+"✓";
      else if(e) lab="▲ "+fmt(soll(p,d),d.u);
      return '<button type="button" class="mcb '+s+(e?" c":"")+(selId===d.id?" sel":"")+'" data-d="'+d.id+'" aria-label="Maß '+esc(d.t)+'" style="left:'+(d.x*p.w)+'px;top:'+(d.y*p.h)+'px;width:'+Math.max(d.w*p.w,4)+'px;height:'+Math.max(d.h*p.h,4)+'px">'+(lab?'<i>'+esc(lab)+'</i>':"")+'</button>';
    }).join("");
    if(!bar){ bar=document.createElement("div"); bar.id="mcBar"; var stg=document.getElementById("pvStage"); stg.parentNode.insertBefore(bar,stg) }
    bar.hidden=false; var k=counts(p);
    bar.innerHTML=dims.length?('<span><b>Maße: '+k.done+' von '+k.n+' geprüft</b>'+(k.bad?' · <span style="color:#b3261e;font-weight:700">'+k.bad+' mit Abweichung</span>':"")+(k.chg?' · '+k.chg+' Soll geändert':"")+'</span><button type="button" class="small'+(adding?' primary':'')+'" data-mc="add">+ Maß selbst setzen</button><button type="button" class="small" data-mc="pdf">Maß-Bericht (PDF)</button><button type="button" class="small" data-mc="reread">Maße neu aus PDF</button>')
      :('<span>Für diesen Plan sind noch keine Maße erkannt.</span><label class="chk" style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="mcInt"'+(store.get("bf_mcint",false)===true?" checked":"")+'> auch ganze Zahlen (cm)</label><button type="button" class="small" data-mc="reread">Maße aus PDF holen</button><button type="button" class="small'+(adding?' primary':'')+'" data-mc="add">+ Maß selbst setzen</button>');
  }
  var _prp=plRenderPins; plRenderPins=function(){ _prp(); paint() };
  var _po=null; try{ _po=window.plViewOpen||null }catch(e){}
  /* ---------- Karte zum Eintragen ---------- */
  function closeSheet(){ var s=document.getElementById("mcSheet"); if(s) s.remove(); selId=null; paint() }
  function openSheet(id,nd){
    var p=pv.plan, d=nd||(p.dims||[]).filter(function(x){ return x.id===id })[0]; if(!d) return; selId=nd?null:id; paint();
    var s=document.getElementById("mcSheet"); if(s) s.remove(); s=document.createElement("div"); s.id="mcSheet"; s.setAttribute("role","dialog"); s.setAttribute("aria-label","Maß prüfen");
    var c=chk(p,d)||{};
    s.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:17px">'+(nd?"Eigenes Maß":"Maß "+esc(d.t)+(d.u==="cm"?" cm":" m"))+'</b><button type="button" data-ms="x" class="small" style="min-height:40px">Schließen</button></div>'
      +'<div class="rw"><label for="mcSo">Soll</label><input id="mcSo" inputmode="decimal" value="'+(nd?"":esc(fmt(soll(p,d),d.u)))+'" placeholder="'+(nd?"Soll aus dem Plan, z. B. 1,55":"")+'"></div>'
      +'<div class="help" id="mcSoH" style="margin:-2px 0 4px"></div>'
      +'<div class="rw"><label for="mcIs">Ist (gemessen)</label><input id="mcIs" inputmode="decimal" placeholder="z. B. '+esc(fmt(d.v,d.u))+'" value="'+(c.ist!=null?esc(fmt(c.ist,d.u)):"")+'"></div>'
      +'<div id="mcDv" style="font-weight:700;min-height:22px"></div>'
      +'<div class="acts"><button type="button" class="primary" data-ms="save">Speichern</button><button type="button" data-ms="ok">✓ Passt</button><button type="button" data-ms="reset">Zurücksetzen</button></div>'
      +'<div class="help">„Passt“ setzt das Maß auf grün, auch wenn der Ist-Wert vom Soll abweicht (z. B. wenn nach der Planung etwas abgesprochen wurde). Das Soll darfst du ändern; der alte Planwert bleibt sichtbar.</div>';
    document.body.appendChild(s);
    var so=s.querySelector("#mcSo"), is=s.querySelector("#mcIs");
    function upd(){ var a=parseIn(so.value,d.u), b=parseIn(is.value,d.u), h=s.querySelector("#mcSoH"), dv=s.querySelector("#mcDv");
      h.textContent=(a!=null&&a!==d.v)?"Plan sagt "+fmt(d.v,d.u)+" – Soll wurde geändert.":"";
      if(a!=null&&b!=null){ var x=b-a, bad=Math.abs(x)>tol(); dv.textContent="Abweichung "+sgn(x)+" mm "+(bad?"– außerhalb Toleranz ("+tol()+" mm)":"– in Toleranz"); dv.style.color=bad?"#b3261e":"#2e7d32" } else { dv.textContent=""; } }
    so.addEventListener("input",upd); is.addEventListener("input",upd); upd(); setTimeout(function(){ try{ is.focus() }catch(e){} },50);
    s.addEventListener("click",function(e){
      var b=e.target.closest&&e.target.closest("[data-ms]"); if(!b) return; var a=b.getAttribute("data-ms");
      if(a==="x"){ closeSheet(); return }
      p.mc=p.mc||{}; var cur=p.mc[d.id]||{}, sv=parseIn(so.value,d.u), iv=parseIn(is.value,d.u);
      if(nd){ if(a==="reset"){ closeSheet(); return } if(sv==null){ toast("Bitte das Soll eintragen, z. B. 1,55."); return } d.v=sv; d.t=fmt(sv,d.u); p.dims=p.dims||[]; p.dims.push(d); sv=null }
      if(a==="reset"){ delete p.mc[d.id] }
      else { var n={}; if(sv!=null&&sv!==d.v) n.soll=sv; if(iv!=null) n.ist=iv; if(a==="ok") n.ok=true; else if(cur.ok&&iv==null) n.ok=true; if(n.ist==null&&!n.ok&&n.soll==null&&!nd){ toast("Bitte Ist-Wert eintragen oder „Passt“ wählen."); return } n.t=Date.now(); p.mc[d.id]=n }
      save(p).then(function(){ closeSheet() });
    });
  }
  layer.addEventListener("click",function(e){ var b=e.target.closest&&e.target.closest(".mcb"); if(b) openSheet(b.getAttribute("data-d")) });
  /* ---------- Knopf und Leiste ---------- */
  var anchor=document.getElementById("pvRep")||document.getElementById("pvDel")||document.getElementById("pvAdd");
  var bt=document.createElement("button"); bt.type="button"; bt.id="pvMc"; bt.className="tool"; bt.textContent="Maße prüfen"; anchor.parentNode.insertBefore(bt,anchor);
  bt.addEventListener("click",function(){ on=!on; bt.classList.toggle("on",on); bt.setAttribute("aria-pressed",on?"true":"false"); if(!on) closeSheet(); paint() });
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("[data-mc]"); if(!b||!document.getElementById("mcBar")||!document.getElementById("mcBar").contains(b)) return;
    var a=b.getAttribute("data-mc"); if(a==="pdf") report(); else if(a==="reread") reread(); else if(a==="add"){ adding=!adding; if(adding) toast("Tippe im Plan auf die Stelle des Maßes."); paint() }
  });
  document.addEventListener("change",function(e){ if(e.target&&e.target.id==="mcInt") store.set("bf_mcint",!!e.target.checked) });
  var stg=document.getElementById("pvStage");
  stg.addEventListener("click",function(e){
    if(!adding||!on||!pv.plan) return; if(e.target.closest&&(e.target.closest(".mcb")||e.target.closest("#mcSheet"))) return;
    e.stopPropagation(); e.preventDefault(); adding=false; var q=plToPlan(e.clientX,e.clientY); if(q.x<0||q.y<0||q.x>1||q.y>1){ paint(); return }
    closeSheet(); openSheet(null,{id:"m"+Date.now().toString(36),t:"",v:null,u:"m",x:+q.x.toFixed(5),y:+q.y.toFixed(5),w:0.03,h:0.016,man:1});
  },true);
  var fin=document.createElement("input"); fin.type="file"; fin.id="mcFile"; fin.accept="application/pdf,.pdf"; fin.hidden=true; document.body.appendChild(fin);
  function reread(){ fin.value=""; fin.click() }
  fin.addEventListener("change",function(){
    var f=fin.files&&fin.files[0], p=pv.plan; if(!f||!p) return;
    var pgNo=1, mm=/ S\.(\d+)$/.exec(nz(p.name)); if(mm) pgNo=parseInt(mm[1],10)||1;
    plPdfLoad().then(function(L){ return f.arrayBuffer().then(function(ab){ return L.getDocument({data:ab,isEvalSupported:false,standardFontDataUrl:"pdfjs/standard_fonts/",useSystemFonts:false}).promise }) }).then(function(doc){
      var dg={items:0}; return doc.getPage(Math.min(pgNo,doc.numPages)).then(function(pg){ return extract(pg,store.get("bf_mcint",false)===true,dg) }).then(function(d){ d.diag=dg; return d });
    }).then(function(d){
      if(!d.length){ var n=d.diag?d.diag.items:0; toast(n?("Im PDF stehen "+n+" Textstücke, aber keine Maßzahlen wie 1,55. Die Zahlen sind wohl als Linien gezeichnet. Setze Maße mit „+ Maß selbst setzen“."):"Das PDF enthält keinen lesbaren Text (Bild oder Scan). Setze Maße mit „+ Maß selbst setzen“."); return }
      var old=p.mc||{}, keep={}; (p.dims||[]).forEach(function(o){ if(o.man&&old[o.id]) keep[o.id]=old[o.id] }); d.forEach(function(n){ (p.dims||[]).forEach(function(o){ if(old[o.id]&&Math.abs(o.x-n.x)<0.004&&Math.abs(o.y-n.y)<0.004&&o.v===n.v) keep[n.id]=old[o.id] }) });
      p.dims=(p.dims||[]).filter(function(x){ return x.man }).concat(d.map(function(x){ return x })); p.mc=keep; return save(p).then(function(){ toast(d.length+" Maße erkannt."); paint() });
    }).catch(function(er){ toast("PDF konnte nicht gelesen werden: "+((er&&er.message)||er)) });
  });
  /* ---------- Bericht (PDF) ---------- */
  function report(){
    var p=pv.plan; if(!p||!p.dims||!p.dims.length||typeof OdPdf!=="function") return;
    blobToImage(p.blob).then(function(img){
      var W=595,H=842,M=40,CW=W-2*M, P=new OdPdf(), k=counts(p), iw=img.naturalWidth||img.width, ih=img.naturalHeight||img.height, sc=Math.min(1,1800/Math.max(iw,ih));
      var c=document.createElement("canvas"); c.width=Math.round(iw*sc); c.height=Math.round(ih*sc); var g=c.getContext("2d"); g.fillStyle="#fff"; g.fillRect(0,0,c.width,c.height); g.drawImage(img,0,0,c.width,c.height);
      var fs=Math.max(12,Math.round(Math.max(c.width,c.height)/70)); g.font="bold "+fs+"px sans-serif"; g.textBaseline="top";
      p.dims.forEach(function(d){ var s=state(p,d), cc=chk(p,d); if(s==="o"&&!(cc&&cc.soll!=null)) return;
        var col=s==="g"?"#2e7d32":s==="r"?"#b3261e":"#a15c00", x=d.x*c.width, y=d.y*c.height, w=Math.max(d.w*c.width,6), h=Math.max(d.h*c.height,6);
        g.lineWidth=Math.max(2,fs/6); g.strokeStyle=col; g.strokeRect(x-w/2-2,y-h/2-2,w+4,h+4);
        if(cc&&cc.ist!=null){ var t=fmt(soll(p,d),d.u)+" → "+fmt(cc.ist,d.u), tw=g.measureText(t).width; g.fillStyle="#fff"; g.fillRect(x-tw/2-3,y+h/2+3,tw+6,fs+4); g.fillStyle=col; g.fillText(t,x-tw/2,y+h/2+5) } });
      var maxW=CW, maxH=H-2*M-80, bw=Math.min(maxW,maxH*c.width/c.height), bh=bw*c.height/c.width;
      P.page(); P.text(M,M+9,"Maßprüfung",9.5,true,"#E2001A"); P.text(M,M+32,nz(p.name),20,true,"#14202B"); P.line(M,M+40,W-M,M+40,"#0069B2",1.6);
      P.text(M,M+56,nz(S.project)+" · Stand "+(function(){ var t=new Date(); return pad(t.getDate(),2)+"."+pad(t.getMonth()+1,2)+"."+t.getFullYear() })()+" · "+k.done+" von "+k.n+" Maßen geprüft, "+k.bad+" mit Abweichung",9.5,false,"#334155");
      P.img(c.toDataURL("image/jpeg",0.85),c.width,c.height,M+(CW-bw)/2,M+66,bw,bh);
      P.text(M,H-M-12,"Grün = passt · Rot = außerhalb Toleranz ("+tol()+" mm) · Orange = Soll geändert · Maße in m bzw. cm wie im Plan",8.5,false,"#667085");
      var rows=p.dims.filter(function(d){ return chk(p,d) }).sort(function(a,b){ return a.y-b.y||a.x-b.x }), y=0, cols=[70,95,95,95,CW-355];
      function head(){ P.page(); y=M; P.text(M,y+10,"Maßprüfung · "+nz(p.name),11,true,"#14202B"); y+=22; P.rect(M,y,CW,18,"#EEF2F6",null); var x=M; ["Maß im Plan","Soll","Ist","Abweichung","Stand"].forEach(function(h,i){ P.text(x+4,y+12.5,h,9,true,"#334155"); x+=cols[i] }); y+=18 }
      head();
      rows.forEach(function(d){ if(y>H-M-20) head(); var cc=chk(p,d), s=state(p,d), dv=dev(p,d), x=M;
        var stand=s==="g"?(cc.ok&&dv!=null&&Math.abs(dv)>tol()?"passt (bestätigt)":"passt"):s==="r"?"Abweichung":"offen"; if(cc.soll!=null&&cc.soll!==d.v) stand+=" · Soll geändert";
        var cells=[fmt(d.v,d.u),fmt(soll(p,d),d.u),cc.ist!=null?fmt(cc.ist,d.u):"–",dv!=null?sgn(dv)+" mm":"–",stand];
        cells.forEach(function(t,i){ P.text(x+4,y+11.5,t,9.5,i===4&&s==="r",s==="r"&&i>=3?"#B3261E":"#14202B"); x+=cols[i] }); y+=17; P.line(M,y,W-M,y,"#E2E8F0",0.5) });
      return Promise.resolve(P.build("Maßprüfung "+nz(p.name)+" · "+nz(S.project)));
    }).then(function(pdf){
      var name="Massepruefung_"+nz(p.name).replace(/[^\wäöüÄÖÜß.\- ]+/g,"").trim().replace(/\s+/g,"_").slice(0,40)+".pdf", f=null; try{ f=new File([pdf],name,{type:"application/pdf"}) }catch(x){}
      if(f&&navigator.canShare&&navigator.share&&navigator.canShare({files:[f]})) return navigator.share({files:[f],title:"Maßprüfung "+p.name}).catch(function(er){ if(!(er&&er.name==="AbortError")) return deliver(pdf,name,"application/pdf") });
      return deliver(pdf,name,"application/pdf").then(function(){ toast("PDF „"+name+"“ geladen.") });
    }).catch(function(er){ toast("Fehler beim PDF: "+((er&&er.message)||"unbekannt")) });
  }
  window.mcState=state; window.mcDev=dev; window.mcParse=parseM; window.mcFmt=fmt; window.mcParseIn=parseIn; window.mcExtract=extract;
})();
