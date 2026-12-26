"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 7.19: Maßprüfung direkt im Plan – Maße per Antippen setzen.
   „Maße prüfen“ im Plan, dann „Maße setzen“: Tippe auf eine Maßzahl im Plan (z. B. 80 oder 1,55). BauLog erkennt die Zahl an dieser Stelle aus dem Plan-Text
   (beim PDF-Import gespeichert) und legt ein Maßfeld an. Der Modus bleibt an, du kannst viele Maße nacheinander antippen. Trifft der Tipp keine Zahl,
   trägst du das Soll selbst ein. Antippen eines Feldes: Ist-Wert eintragen (Abweichung wird gerechnet) oder „Passt“ setzen. Das Soll lässt sich ändern
   (der Planwert bleibt sichtbar). Felder sind verschiebbar. Mehrere Räume mit einer schematischen Darstellung: „Räume“ anlegen, dann hat jedes Maß je Raum
   einen eigenen Ist-Wert und Haken. Bericht als PDF. Die Prüfwerte liegen im Plan auf diesem Gerät. Schalter: bf_mcoff=true. Toleranz: bf_mctol (mm, Standard 10). */
(function(){
  if(typeof plRenderPage!=="function"||typeof plAdd!=="function"||typeof plRenderPins!=="function"||!document.getElementById("pvWrap")||typeof savePlan!=="function") return;
  if(store.get("bf_mcoff",false)===true) return;
  function nz(s){ return String(s==null?"":s) }
  function tol(){ var t=parseFloat(store.get("bf_mctol",10)); return isNaN(t)||t<0?10:t }
  /* Rohdaten: alle zahlenähnlichen Textstücke einer Seite (Position in PDF-Punkten) – werden am Plan gespeichert, damit „neu erkennen“ ohne PDF geht */
  function rawOf(pg,diag){
    var L=window.pdfjsLib; if(!L||!L.Util) return Promise.resolve({vw:1,vh:1,a:[]});
    var v1=pg.getViewport({scale:1});
    return pg.getTextContent().then(function(tc){
      var a=[], all=0;
      tc.items.forEach(function(it){
        if(!it||typeof it.str!=="string") return; var t=it.str.replace(/[\u201a\u2019\u00b4`]/g,",").replace(/[\s\u2009\u00a0]+/g,""); if(!t) return; all++;
        if(!/^[\d,.]{1,12}(c?m)?$/i.test(t)) return;
        var m=L.Util.transform(v1.transform,it.transform), n=Math.hypot(m[0],m[1])||1, h=Math.hypot(m[2],m[3])||8;
        a.push([t.replace(/c?m$/i,""),+m[4].toFixed(2),+m[5].toFixed(2),+(m[0]/n).toFixed(3),+(m[1]/n).toFixed(3),+h.toFixed(2),+((it.width||h*0.55*t.length)).toFixed(2)]);
      });
      if(diag){ diag.items=all; diag.num=a.length }
      return {vw:v1.width,vh:v1.height,a:a.slice(0,4000)};
    });
  }
  /* Aus den Rohdaten Maße bilden: benachbarte Stücke gleicher Ausrichtung werden zu einer Zahl zusammengefasst, egal in welcher Reihenfolge sie im PDF stehen */
  function clusters(txt){
    var it=(txt.a||[]).map(function(r){ return {s:r[0],x:r[1],y:r[2],ux:r[3],uy:r[4],h:r[5],len:r[6]} }), n=it.length, par=[]; for(var i=0;i<n;i++) par[i]=i;
    function f(x){ while(par[x]!==x){ par[x]=par[par[x]]; x=par[x] } return x }
    for(var a=0;a<n;a++) for(var b=a+1;b<n;b++){
      var p=it[a], q=it[b]; if(Math.abs(p.ux-q.ux)>0.2||Math.abs(p.uy-q.uy)>0.2) continue;
      var h=Math.max(p.h,q.h), dx=q.x-p.x, dy=q.y-p.y; if(Math.abs(dx)>h*14||Math.abs(dy)>h*14) continue;
      var along=dx*p.ux+dy*p.uy, across=Math.abs(-dx*p.uy+dy*p.ux); if(across>h*0.55) continue;
      var gap=Math.max(along-p.len,-(along+q.len)); if(gap<h*0.75) par[f(a)]=f(b);
    }
    var g={}; it.forEach(function(o,k){ var r=f(k); (g[r]=g[r]||[]).push(o) });
    return Object.keys(g).map(function(k){
      var m=g[k], o=m[0], u={x:o.ux,y:o.uy}; m.forEach(function(e){ e.pos=e.x*u.x+e.y*u.y }); m.sort(function(a,b){ return a.pos-b.pos });
      var h=0, s="", e0=m[0], e1=m[0]; m.forEach(function(e){ h=Math.max(h,e.h); s+=e.s; if(e.pos+e.len>e1.pos+e1.len) e1=e });
      var len=(e1.pos+e1.len)-e0.pos, cx=e0.x+u.x*len/2+u.y*h/2, cy=e0.y+u.y*len/2-u.x*h/2;
      return {s:s,cx:cx,cy:cy,ex:Math.abs(u.x)*len+Math.abs(u.y)*h,ey:Math.abs(u.y)*len+Math.abs(u.x)*h,n:m.length};
    });
  }
  var L0=null; /* Zwischenspeicher der Zahlengruppen je Plan */
  function clusOf(p){ if(!p.txt||!p.txt.a) return []; if(L0&&L0.t===p.txt) return L0.c; var c=clusters(p.txt); L0={t:p.txt,c:c}; return c }
  /* Zahl an einer Stelle erkennen */
  function anyNum(s){
    s=nz(s).trim(); var m=/^(\d{1,2})[,.](\d{1,3})$/.exec(s);
    if(m){ var v=parseFloat(m[1]+"."+m[2]); if(v>0&&v<=99) return {mm:Math.round(v*1000),u:"m",t:s.replace(".",",")} }
    m=/^(\d{1,4})$/.exec(s); if(m){ var n=parseInt(m[1],10); if(n>0) return n<=999?{mm:n*10,u:"cm",t:s}:{mm:n,u:"mm",t:s} }
    return null;
  }
  function lookup(p,qx,qy){
    var cl=clusOf(p); if(!cl.length) return null; var px=qx*p.txt.vw, py=qy*p.txt.vh, best=null, bd=1e18;
    cl.forEach(function(c){ var r=anyNum(c.s); if(!r) return; var pad=Math.max(c.ey,c.ex>c.ey?c.ey:c.ex)*0.9+6, dx=Math.abs(px-c.cx), dy=Math.abs(py-c.cy);
      if(dx>c.ex/2+pad||dy>c.ey/2+pad) return; var dd=dx*dx+dy*dy; if(dd<bd){ bd=dd; best={c:c,r:r} } });
    if(!best) return null; var vw=p.txt.vw, vh=p.txt.vh;
    return {t:best.r.t,v:best.r.mm,u:best.r.u,x:+(best.c.cx/vw).toFixed(5),y:+(best.c.cy/vh).toFixed(5),w:+Math.max(best.c.ex/vw,0.006).toFixed(5),h:+Math.max(best.c.ey/vh,0.004).toFixed(5)};
  }
  var _rp=plRenderPage; plRenderPage=function(doc,i){
    return _rp(doc,i).then(function(c){ return doc.getPage(i).then(function(pg){ return rawOf(pg) }).then(function(t){ c.__txt=t; return c },function(){ return c }) });
  };
  var _pa=plAdd; plAdd=function(name,canvas,silent){
    return _pa(name,canvas,silent).then(function(p){
      if(p&&canvas&&canvas.__txt&&canvas.__txt.a&&canvas.__txt.a.length){ p.txt=canvas.__txt; return savePlan(p).then(function(){ return p }) }
      return p;
    });
  };
  /* ---------- Rechnen ---------- */
  function fmt(mm,u){
    if(mm==null) return ""; if(u==="mm") return String(Math.round(mm));
    if(u==="cm") return (mm%10===0?String(mm/10):(mm/10).toFixed(1)).replace(".",",");
    return (mm%10===0?(mm/1000).toFixed(2):(mm/1000).toFixed(3)).replace(".",",");
  }
  function parseIn(str,u){ var t=nz(str).trim().replace(",","."); if(!t) return null; var v=parseFloat(t); if(isNaN(v)) return null; return Math.round(v*(u==="m"?1000:u==="cm"?10:1)) }
  function ensure(p){ if(!p.mc) p.mc={}; var keep=[]; (p.dims||[]).forEach(function(d){ if(d.man||hasAny(p,d)){ d.man=1; keep.push(d) } }); if(keep.length!==(p.dims||[]).length) p.dims=keep; return p }
  function hasAny(p,d){ var k; for(k in (p.mc||{})) if(k===d.id||k.indexOf(d.id+"|")===0) return true; return false }
  function areaOf(p,d){ var best=null; (p.mcAreas||[]).forEach(function(a){ if(d.x>=a.x&&d.x<=a.x+a.w&&d.y>=a.y&&d.y<=a.y+a.h&&a.rooms&&a.rooms.length&&(!best||a.w*a.h<best.w*best.h)) best=a }); return best }
  function rooms(p,d){ var a=d?areaOf(p,d):null; if(a) return a.rooms; return (d&&Array.isArray(p.mcRooms))?p.mcRooms:[] }
  function anyRooms(p){ return (p.mcAreas||[]).length>0||(Array.isArray(p.mcRooms)&&p.mcRooms.length>0) }
  function cells(p,d){ var r=rooms(p,d); return r.length?r.map(function(n){ return {k:d.id+"|"+n,r:n} }):[{k:d.id,r:""}] }
  function soll(p,d){ if(d.so!=null) return d.so; var e=p.mc&&p.mc[d.id]; return e&&e.soll!=null?e.soll:d.v }
  function cst(p,d,k){ var e=p.mc&&p.mc[k]; if(!e) return "o"; if(e.ok) return "g"; if(e.ist!=null) return Math.abs(e.ist-soll(p,d))<=tol()?"g":"r"; return "o" }
  function state(p,d){ var cs=cells(p,d).map(function(c){ return cst(p,d,c.k) }); if(cs.indexOf("r")>=0) return "r"; return cs.every(function(x){ return x==="g" })?"g":"o" }
  function dev(p,d,k){ var e=p.mc&&p.mc[k||d.id]; return e&&e.ist!=null?e.ist-soll(p,d):null }
  function counts(p){ var n=0,done=0,bad=0,chg=0; (p.dims||[]).forEach(function(d){ if(d.so!=null&&d.so!==d.v) chg++; cells(p,d).forEach(function(c){ n++; var s=cst(p,d,c.k); if(s!=="o") done++; if(s==="r") bad++ }) }); return {n:n,done:done,bad:bad,chg:chg} }
  function sgn(x){ return (x>0?"+":"")+x }
  function save(p){ return savePlan(p) }
  /* ---------- Darstellung ---------- */
  var st=document.createElement("style");
  st.textContent="#pvMcL{position:absolute;left:0;top:0;width:0;height:0}.mcb{position:absolute;transform:translate(-50%,-50%);border:calc(2px*var(--inv)) solid #667085;background:rgba(102,112,133,.08);border-radius:calc(4px*var(--inv));padding:0;min-width:calc(30px*var(--inv));min-height:calc(22px*var(--inv));cursor:pointer;color:#111;touch-action:none}"
    +".mcb.g{border-color:#2e7d32;background:rgba(46,125,50,.10)}.mcb.r{border-color:#b3261e;background:rgba(179,38,30,.12)}.mcb.sel{outline:calc(3px*var(--inv)) solid #1f6fd1}"
    +".mcb i{position:absolute;left:50%;top:100%;transform:translateX(-50%);white-space:nowrap;font:700 calc(13px*var(--inv))/1.2 system-ui,sans-serif;font-style:normal;background:#fff;border:calc(1px*var(--inv)) solid currentColor;border-radius:calc(4px*var(--inv));padding:0 calc(3px*var(--inv));pointer-events:none;color:#667085}"
    +".mcb.g i{color:#2e7d32}.mcb.r i{color:#b3261e}.mcb.c i{color:#a15c00}.pvstage.mcadd,.pvstage.mcdraw{cursor:crosshair}.mca{position:absolute;border:calc(2px*var(--inv)) dashed #1f6fd1;background:rgba(31,111,209,.06);pointer-events:none}.mca b{position:absolute;left:0;top:calc(-26px*var(--inv));pointer-events:auto;cursor:pointer;background:#1f6fd1;color:#fff;font:700 calc(13px*var(--inv))/1.2 system-ui,sans-serif;padding:calc(3px*var(--inv)) calc(7px*var(--inv));border-radius:calc(5px*var(--inv));white-space:nowrap}"
    +"#mcBar{font-size:14px;margin:4px 0;display:flex;gap:8px;align-items:center;flex-wrap:wrap}#mcBar b{font-weight:700}#mcSheet{position:fixed;left:0;right:0;bottom:0;z-index:8000;background:var(--surface,#fff);color:var(--ink,#1a1a1a);box-shadow:0 -4px 24px rgba(0,0,0,.25);border-radius:16px 16px 0 0;padding:12px 14px 16px;max-width:560px;margin:0 auto;max-height:80vh;overflow:auto}"
    +"#mcSheet input,#mcSheet select{width:100%;font:inherit;min-height:44px;padding:4px 8px;box-sizing:border-box}#mcSheet .rw{display:grid;grid-template-columns:110px 1fr;gap:8px;align-items:center;margin:6px 0}#mcSheet .acts{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}#mcSheet .acts button{min-height:46px;flex:1;min-width:96px}"
    +"#mcSheet .rr{display:grid;grid-template-columns:1fr 110px 54px 64px;gap:6px;align-items:center;margin:4px 0}#mcSheet .rr button{min-height:44px}#mcSheet .rr button.on{background:#2e7d32;color:#fff}";
  document.head.appendChild(st);
  var wrap=document.getElementById("pvWrap"), pins=document.getElementById("pvPins"), layer=document.createElement("div"); layer.id="pvMcL"; layer.hidden=true; wrap.insertBefore(layer,pins);
  ["pointerdown","pointerup","click","touchstart","mousedown"].forEach(function(ev){ layer.addEventListener(ev,function(e){ e.stopPropagation() }) });
  var on=false, selId=null, adding=false, stg=document.getElementById("pvStage");
  function paint(){
    var p=pv.plan; layer.hidden=!on||!p; var bar=document.getElementById("mcBar");
    if(!p||!on){ layer.innerHTML=""; if(bar) bar.hidden=true; stg.classList.remove("mcadd"); return }
    ensure(p); var dims=p.dims||[];
    stg.classList.toggle("mcadd",adding); stg.classList.toggle("mcdraw",drawing);
    layer.innerHTML=(p.mcAreas||[]).map(function(a){ return '<div class="mca" style="left:'+(a.x*p.w)+'px;top:'+(a.y*p.h)+'px;width:'+(a.w*p.w)+'px;height:'+(a.h*p.h)+'px"><b data-a="'+a.id+'">'+esc(a.name)+' · '+(a.rooms||[]).length+' Räume</b></div>' }).join("")+dims.map(function(d){
      var s=state(p,d), e=d.so!=null&&d.so!==d.v, lab="", cs=cells(p,d);
      if(rooms(p,d).length){ var dn=cs.filter(function(c){ return cst(p,d,c.k)!=="o" }).length; lab=(e?"▲ "+fmt(soll(p,d),d.u)+"  ":"")+dn+"/"+cs.length }
      else { var c=p.mc[d.id]; if(c&&c.ist!=null) lab=(e?"▲ ":"")+fmt(soll(p,d),d.u)+" → "+fmt(c.ist,d.u)+(c.ok&&s==="g"&&Math.abs(c.ist-soll(p,d))>tol()?" ✓":""); else if(c&&c.ok) lab=fmt(soll(p,d),d.u)+" ✓"; else lab=(e?"▲ ":"")+fmt(soll(p,d),d.u) }
      return '<button type="button" class="mcb '+s+(e?" c":"")+(selId===d.id?" sel":"")+'" data-d="'+d.id+'" aria-label="Maß '+esc(d.t)+'" style="left:'+(d.x*p.w)+'px;top:'+(d.y*p.h)+'px;width:'+Math.max(d.w*p.w,4)+'px;height:'+Math.max(d.h*p.h,4)+'px"><i>'+esc(lab)+'</i></button>';
    }).join("");
    if(!bar){ bar=document.createElement("div"); bar.id="mcBar"; stg.parentNode.insertBefore(bar,stg) }
    bar.hidden=false; var k=counts(p);
    bar.innerHTML='<button type="button" class="small'+(adding?" primary":"")+'" data-mc="add">'+(adding?"Fertig mit Setzen":"Maße setzen")+'</button>'
      +'<span><b>'+k.done+' von '+k.n+' geprüft</b>'+(k.bad?' · <span style="color:#b3261e;font-weight:700">'+k.bad+' mit Abweichung</span>':"")+(k.chg?' · '+k.chg+' Soll geändert':"")+'</span>'
      +'<button type="button" class="small'+(drawing?' primary':'')+'" data-mc="area">'+(drawing?'Bereich: Rechteck ziehen …':'Bereich mit Räumen')+'</button>'+(dims.length?'<button type="button" class="small" data-mc="pdf">Maß-Bericht (PDF)</button>':"")
      +(adding?'<span class="help" style="flex-basis:100%;margin:0">Tippe auf die Maßzahlen im Plan. Der Modus bleibt an, bis du „Fertig mit Setzen“ wählst.'+((p.txt&&p.txt.a&&p.txt.a.length)?"":' Für diesen Plan ist die Zahl nicht lesbar gespeichert: <button type="button" class="small" data-mc="pdfin">PDF einmalig einlesen</button> – sonst trägst du das Soll selbst ein.')+'</span>':"");
  }
  var _prp=plRenderPins; plRenderPins=function(){ _prp(); paint() };
  /* ---------- Karte ---------- */
  function closeSheet(){ var s=document.getElementById("mcSheet"); if(s) s.remove(); selId=null; paint() }
  function unitSel(u,dis){ return '<select id="mcU"'+(dis?" disabled":"")+'><option value="m"'+(u==="m"?" selected":"")+'>Meter (1,55)</option><option value="cm"'+(u==="cm"?" selected":"")+'>Zentimeter (80)</option><option value="mm"'+(u==="mm"?" selected":"")+'>Millimeter (2400)</option></select>' }
  function openSheet(id,nd){
    var p=pv.plan; ensure(p); var d=nd||(p.dims||[]).filter(function(x){ return x.id===id })[0]; if(!d) return; selId=nd?null:id; paint();
    var s=document.getElementById("mcSheet"); if(s) s.remove(); s=document.createElement("div"); s.id="mcSheet"; s.setAttribute("role","dialog"); s.setAttribute("aria-label","Maß prüfen");
    var rs=rooms(p,d), locked=!nd&&hasAny(p,d), h='<div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:17px">'+(nd?"Neues Maß":"Maß "+esc(fmt(d.v,d.u))+" "+esc(d.u))+'</b><button type="button" data-ms="x" class="small" style="min-height:40px">Schließen</button></div>';
    h+='<div class="rw"><label for="mcSo">Soll</label><input id="mcSo" inputmode="decimal" value="'+(nd&&d.v==null?"":esc(fmt(soll(p,d),d.u)))+'" placeholder="Soll aus dem Plan"></div><div class="rw"><label for="mcU">Einheit</label>'+unitSel(d.u||"cm",locked)+'</div><div class="help" id="mcSoH" style="margin:-2px 0 4px"></div>';
    if(rs.length){ h+='<div class="help">Ist-Wert je Raum. „✓“ = passt, auch bei Abweichung.</div>'+rs.map(function(r,i){ var e=p.mc[d.id+"|"+r]||{}; return '<div class="rr" data-r="'+i+'"><span>'+esc(r)+'</span><input data-i="'+i+'" inputmode="decimal" value="'+(e.ist!=null?esc(fmt(e.ist,d.u)):"")+'" placeholder="Ist"><button type="button" data-ok="'+i+'" class="'+(e.ok?"on":"")+'" aria-pressed="'+(e.ok?"true":"false")+'">✓</button><span class="sub" data-dv="'+i+'"></span></div>' }).join("") }
    else { var e=p.mc[d.id]||{}; h+='<div class="rw"><label for="mcIs">Ist (gemessen)</label><input id="mcIs" inputmode="decimal" placeholder="gemessener Wert" value="'+(e.ist!=null?esc(fmt(e.ist,d.u)):"")+'"></div><div id="mcDv" style="font-weight:700;min-height:22px"></div>' }
    h+='<div class="acts"><button type="button" class="primary" data-ms="save">Speichern</button>'+(rs.length?'<button type="button" data-ms="allok">Alle passt</button>':'<button type="button" data-ms="ok">✓ Passt</button>')+(nd?"":'<button type="button" data-ms="reset">Werte löschen</button><button type="button" class="danger" data-ms="del">Maß entfernen</button>')+'</div>'
      +'<div class="help">Das Soll darfst du ändern (z. B. nach neuer Absprache); der Planwert bleibt als Hinweis sichtbar. Felder im Plan lassen sich verschieben.</div>';
    s.innerHTML=h; document.body.appendChild(s);
    var so=s.querySelector("#mcSo"), us=s.querySelector("#mcU"), is=s.querySelector("#mcIs"), ok=[];
    function U(){ return us.value }
    function upd(){
      var a=parseIn(so.value,U()), hh=s.querySelector("#mcSoH"); hh.textContent=(!nd&&a!=null&&a!==d.v)?"Plan sagt "+fmt(d.v,d.u)+" – Soll wurde geändert.":"";
      if(is){ var b=parseIn(is.value,U()), dv=s.querySelector("#mcDv"); if(a!=null&&b!=null){ var x=b-a, bad=Math.abs(x)>tol(); dv.textContent="Abweichung "+sgn(x)+" mm "+(bad?"– außerhalb Toleranz ("+tol()+" mm)":"– in Toleranz"); dv.style.color=bad?"#b3261e":"#2e7d32" } else dv.textContent="" }
      [].forEach.call(s.querySelectorAll("[data-i]"),function(inp){ var b=parseIn(inp.value,U()), t=s.querySelector('[data-dv="'+inp.getAttribute("data-i")+'"]'); if(a!=null&&b!=null){ var x=b-a; t.textContent=sgn(x); t.style.color=Math.abs(x)>tol()?"#b3261e":"#2e7d32" } else t.textContent="" });
    }
    s.addEventListener("input",upd); s.addEventListener("change",upd); upd(); setTimeout(function(){ try{ (is||s.querySelector("[data-i]")||so).focus() }catch(e){} },60);
    s.addEventListener("click",function(e){
      var okb=e.target.closest&&e.target.closest("[data-ok]"); if(okb){ okb.classList.toggle("on"); okb.setAttribute("aria-pressed",okb.classList.contains("on")?"true":"false"); return }
      var b=e.target.closest&&e.target.closest("[data-ms]"); if(!b) return; var a=b.getAttribute("data-ms");
      if(a==="x"){ closeSheet(); return }
      if(a==="allok"){ [].forEach.call(s.querySelectorAll("[data-ok]"),function(x){ x.classList.add("on") }); return }
      if(a==="del"){ if(!confirm("Dieses Maßfeld mit allen Prüfwerten entfernen?")) return; p.dims=p.dims.filter(function(x){ return x.id!==d.id }); Object.keys(p.mc).forEach(function(k){ if(k===d.id||k.indexOf(d.id+"|")===0) delete p.mc[k] }); save(p).then(function(){ closeSheet() }); return }
      if(a==="reset"){ Object.keys(p.mc).forEach(function(k){ if(k===d.id||k.indexOf(d.id+"|")===0) delete p.mc[k] }); delete d.so; save(p).then(function(){ closeSheet() }); return }
      var sv=parseIn(so.value,U());
      if(nd){ if(sv==null||sv<=0){ toast("Bitte das Soll eintragen, z. B. 80."); return } d.u=U(); d.v=sv; d.t=fmt(sv,d.u); d.man=1; p.dims=p.dims||[]; p.dims.push(d) }
      else { if(!locked&&sv!=null&&U()!==d.u){ d.u=U() } if(sv!=null){ if(sv===d.v) delete d.so; else d.so=sv } }
      if(rs.length){
        rs.forEach(function(r,i){ var inp=s.querySelector('[data-i="'+i+'"]'), okv=s.querySelector('[data-ok="'+i+'"]').classList.contains("on"), iv=parseIn(inp.value,d.u), k=d.id+"|"+r;
          if(iv==null&&!okv) delete p.mc[k]; else { var n={t:Date.now()}; if(iv!=null) n.ist=iv; if(okv) n.ok=true; p.mc[k]=n } });
      } else {
        var iv=parseIn(is.value,d.u), cur=p.mc[d.id]||{}, n={};
        if(iv!=null) n.ist=iv; if(a==="ok"||(cur.ok&&iv==null)) n.ok=true;
        if(n.ist==null&&!n.ok) delete p.mc[d.id]; else { n.t=Date.now(); p.mc[d.id]=n }
      }
      save(p).then(function(){ closeSheet() });
    });
  }
  /* ---------- Verschieben und Antippen ---------- */
  var drag=null, noClick=false;
  layer.addEventListener("pointerdown",function(e){ var b=e.target.closest&&e.target.closest(".mcb"); if(!b||!pv.plan) return; drag={b:b,id:b.getAttribute("data-d"),x0:e.clientX,y0:e.clientY,moved:false}; try{ b.setPointerCapture(e.pointerId) }catch(x){} });
  layer.addEventListener("pointermove",function(e){
    if(!drag||!pv.plan) return; if(!drag.moved&&Math.hypot(e.clientX-drag.x0,e.clientY-drag.y0)<8) return; drag.moved=true;
    var q=plToPlan(e.clientX,e.clientY), p=pv.plan; drag.q=q; drag.b.style.left=(q.x*p.w)+"px"; drag.b.style.top=(q.y*p.h)+"px";
  });
  function endDrag(){
    if(!drag) return; var d0=drag; drag=null; if(!d0.moved) return; noClick=true; setTimeout(function(){ noClick=false },400);
    var p=pv.plan, dm=(p.dims||[]).filter(function(x){ return x.id===d0.id })[0]; if(!dm||!d0.q) return;
    dm.x=+Math.max(0,Math.min(1,d0.q.x)).toFixed(5); dm.y=+Math.max(0,Math.min(1,d0.q.y)).toFixed(5); save(p).then(function(){ paint() });
  }
  layer.addEventListener("pointerup",endDrag); layer.addEventListener("pointercancel",endDrag);
  layer.addEventListener("click",function(e){ var lb=e.target.closest&&e.target.closest("[data-a]"); if(lb){ var ar=(pv.plan.mcAreas||[]).filter(function(x){ return x.id===lb.getAttribute("data-a") })[0]; if(ar) areaDlg(ar); return } if(noClick) return; var b=e.target.closest&&e.target.closest(".mcb"); if(b) openSheet(b.getAttribute("data-d")) });
  /* Maße setzen: Tipp auf die Zahl im Plan */
  stg.addEventListener("click",function(e){
    if(!adding||!on||!pv.plan) return; if(e.target.closest&&(e.target.closest(".mcb")||e.target.closest("#mcSheet"))) return;
    e.stopPropagation(); e.preventDefault(); var p=pv.plan, q=plToPlan(e.clientX,e.clientY); if(q.x<0||q.y<0||q.x>1||q.y>1) return; ensure(p);
    var f=lookup(p,q.x,q.y), id="m"+Date.now().toString(36)+Math.floor(Math.random()*99);
    if(f){ var dup=(p.dims||[]).some(function(d){ return Math.abs(d.x-f.x)<0.003&&Math.abs(d.y-f.y)<0.003&&d.v===f.v }); if(dup){ toast("Dieses Maß ist schon gesetzt."); return }
      f.id=id; f.man=1; p.dims=p.dims||[]; p.dims.push(f); save(p).then(function(){ toast("Maß "+fmt(f.v,f.u)+" "+f.u+" gesetzt"); paint() }); }
    else { closeSheet(); openSheet(null,{id:id,t:"",v:null,u:store.get("bf_mcu","cm"),x:+q.x.toFixed(5),y:+q.y.toFixed(5),w:0.03,h:0.016,man:1}); }
  },true);
  /* ---------- Knopf, Leiste, Räume ---------- */
  var anchor=document.getElementById("pvRep")||document.getElementById("pvDel")||document.getElementById("pvAdd");
  var bt=document.createElement("button"); bt.type="button"; bt.id="pvMc"; bt.className="tool"; bt.textContent="Maße prüfen"; anchor.parentNode.insertBefore(bt,anchor);
  bt.addEventListener("click",function(){ on=!on; if(!on){ adding=false; drawing=false } bt.classList.toggle("on",on); bt.setAttribute("aria-pressed",on?"true":"false"); if(!on) closeSheet(); paint() });
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("[data-mc]"); if(!b||!document.getElementById("mcBar")||!document.getElementById("mcBar").contains(b)) return;
    var a=b.getAttribute("data-mc");
    if(a==="pdf") report(); else if(a==="add"){ adding=!adding; if(adding) drawing=false; paint() } else if(a==="area"){ drawing=!drawing; if(drawing){ adding=false; toast("Ziehe ein Rechteck über die Darstellung.") } paint() } else if(a==="pdfin"){ fin.value=""; fin.click() }
  });
  var fin=document.createElement("input"); fin.type="file"; fin.id="mcFile"; fin.accept="application/pdf,.pdf"; fin.hidden=true; document.body.appendChild(fin);
  fin.addEventListener("change",function(){
    var f=fin.files&&fin.files[0], p=pv.plan; if(!f||!p) return; var pgNo=1, mm=/ S\.(\d+)$/.exec(nz(p.name)); if(mm) pgNo=parseInt(mm[1],10)||1;
    plPdfLoad().then(function(Lb){ return f.arrayBuffer().then(function(ab){ return Lb.getDocument({data:ab,isEvalSupported:false,standardFontDataUrl:"pdfjs/standard_fonts/",useSystemFonts:false}).promise }) }).then(function(doc){
      return doc.getPage(Math.min(pgNo,doc.numPages)).then(function(pg){ return rawOf(pg) });
    }).then(function(t){
      if(!t.a.length){ toast("Das PDF enthält keinen lesbaren Zahlentext. Trage das Soll beim Setzen selbst ein."); return }
      p.txt=t; L0=null; return save(p).then(function(){ toast(t.a.length+" Zahlenstücke gelesen. Jetzt Maße antippen."); paint() });
    }).catch(function(er){ toast("PDF konnte nicht gelesen werden: "+((er&&er.message)||er)) });
  });
  /* Bereiche: Rechteck über eine Darstellung ziehen und sagen, für welche Räume die Maße darin gelten */
  function areaDlg(a,rc){
    var p=pv.plan; if(!p) return; var d=document.createElement("div"); d.style.cssText="position:fixed;inset:0;z-index:9100;background:rgba(15,23,42,.5);display:flex;justify-content:center;align-items:flex-start;padding:12px;overflow:auto";
    d.innerHTML='<div style="background:var(--surface,#fff);color:var(--ink,#1a1a1a);border-radius:14px;max-width:520px;width:100%;padding:14px"><b style="font-size:17px">'+(a?"Bereich bearbeiten":"Neuer Bereich")+'</b><div class="help">Maße, die in diesem Rechteck liegen, werden für jeden der Räume unten einzeln geprüft (Ist-Wert und Haken je Raum). Maße außerhalb bleiben normale Einzelmaße. Ein Raum pro Zeile.</div>'
      +'<div class="rw" style="display:grid;grid-template-columns:90px 1fr;gap:8px;align-items:center;margin:8px 0"><label for="mcAn">Name</label><input id="mcAn" maxlength="40" style="font:inherit;min-height:44px;box-sizing:border-box;width:100%" placeholder="z. B. Behandlungszimmer" value="'+esc(a?a.name:"")+'"></div>'
      +'<textarea id="mcRt" rows="7" style="width:100%;font:inherit;box-sizing:border-box" placeholder="Behandlung 1&#10;Behandlung 2&#10;Behandlung 3">'+esc(a?(a.rooms||[]).join("\n"):"")+'</textarea>'
      +'<div class="help">Schon eingetragene Prüfwerte bei Maßen in diesem Bereich bleiben gespeichert, werden aber nicht mehr angezeigt, sobald Räume gelten.</div>'
      +'<div class="acts" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><button type="button" class="primary" id="mcRs">Speichern</button>'+(typeof rmRooms==="function"?'<button type="button" id="mcRp">Räume aus dem Projekt einfügen</button>':"")
      +(a?'<button type="button" class="danger" id="mcRd">Bereich löschen</button>':"")+'<button type="button" id="mcRc">Abbrechen</button></div></div>';
    document.body.appendChild(d); var ta=d.querySelector("#mcRt");
    d.querySelector("#mcRc").addEventListener("click",function(){ d.remove(); paint() });
    var rp=d.querySelector("#mcRp"); if(rp) rp.addEventListener("click",function(){ try{ var l=rmRooms(S.project).map(function(r){ return nz(r.n).trim() }).filter(Boolean); ta.value=l.join("\n"); if(!l.length) toast("Im Projekt sind noch keine Räume angelegt.") }catch(e){ toast("Projekträume nicht verfügbar.") } });
    var rd=d.querySelector("#mcRd"); if(rd) rd.addEventListener("click",function(){ if(!confirm("Diesen Bereich löschen? Die Maße bleiben als Einzelmaße.")) return; p.mcAreas=(p.mcAreas||[]).filter(function(x){ return x.id!==a.id }); save(p).then(function(){ d.remove(); paint() }) });
    d.querySelector("#mcRs").addEventListener("click",function(){
      var l=[],seen={}; ta.value.split(/\n/).forEach(function(x){ x=x.trim().slice(0,40); if(x&&!seen[x]){ seen[x]=1; l.push(x) } }); l=l.slice(0,40);
      var nm=d.querySelector("#mcAn").value.trim().slice(0,40);
      if(!a){ if(!l.length){ toast("Bitte mindestens einen Raum eintragen."); return } p.mcAreas=p.mcAreas||[]; p.mcAreas.push({id:"a"+Date.now().toString(36),name:nm||"Bereich "+(p.mcAreas.length+1),x:rc.x,y:rc.y,w:rc.w,h:rc.h,rooms:l}) }
      else { a.name=nm||a.name; a.rooms=l }
      save(p).then(function(){ d.remove(); toast(l.length+" Räume im Bereich."); paint() });
    });
  }
  var drawing=false, rc0=null;
  function drawEl(){ var e=document.getElementById("mcDraw"); if(!e){ e=document.createElement("div"); e.id="mcDraw"; e.className="mca"; e.style.borderStyle="solid"; layer.appendChild(e) } return e }
  stg.addEventListener("pointerdown",function(e){
    if(!drawing||!on||!pv.plan) return; if(e.target.closest&&e.target.closest("#mcSheet")) return; e.stopPropagation(); e.preventDefault();
    var q=plToPlan(e.clientX,e.clientY); rc0={x:q.x,y:q.y,x1:q.x,y1:q.y}; try{ stg.setPointerCapture(e.pointerId) }catch(x){}
  },true);
  stg.addEventListener("pointermove",function(e){
    if(!drawing||!rc0) return; e.stopPropagation(); var q=plToPlan(e.clientX,e.clientY), p=pv.plan; rc0.x1=q.x; rc0.y1=q.y;
    var el=drawEl(), x=Math.min(rc0.x,rc0.x1), y=Math.min(rc0.y,rc0.y1); el.style.left=(x*p.w)+"px"; el.style.top=(y*p.h)+"px"; el.style.width=(Math.abs(rc0.x1-rc0.x)*p.w)+"px"; el.style.height=(Math.abs(rc0.y1-rc0.y)*p.h)+"px";
  },true);
  function endDraw(e){
    if(!drawing||!rc0) return; e.stopPropagation(); var r=rc0; rc0=null; drawing=false; var el=document.getElementById("mcDraw"); if(el) el.remove();
    var x=Math.max(0,Math.min(r.x,r.x1)), y=Math.max(0,Math.min(r.y,r.y1)), w=Math.min(1,Math.max(r.x,r.x1))-x, h=Math.min(1,Math.max(r.y,r.y1))-y;
    paint(); if(w<0.01||h<0.01){ toast("Rechteck zu klein. Ziehe es von einer Ecke zur anderen."); return }
    areaDlg(null,{x:+x.toFixed(5),y:+y.toFixed(5),w:+w.toFixed(5),h:+h.toFixed(5)});
  }
  stg.addEventListener("pointerup",endDraw,true); stg.addEventListener("pointercancel",endDraw,true);
  /* ---------- Bericht (PDF) ---------- */
  function report(){
    var p=pv.plan; if(!p||!p.dims||!p.dims.length||typeof OdPdf!=="function") return;
    blobToImage(p.blob).then(function(img){
      var W=595,H=842,M=40,CW=W-2*M, P=new OdPdf(), k=counts(p), iw=img.naturalWidth||img.width, ih=img.naturalHeight||img.height, sc=Math.min(1,1800/Math.max(iw,ih));
      var c=document.createElement("canvas"); c.width=Math.round(iw*sc); c.height=Math.round(ih*sc); var g=c.getContext("2d"); g.fillStyle="#fff"; g.fillRect(0,0,c.width,c.height); g.drawImage(img,0,0,c.width,c.height);
      var fs=Math.max(12,Math.round(Math.max(c.width,c.height)/70)); g.font="bold "+fs+"px sans-serif"; g.textBaseline="top";
      p.dims.forEach(function(d){ var s=state(p,d), cc=p.mc[d.id]; 
        var col=s==="g"?"#2e7d32":s==="r"?"#b3261e":"#a15c00", x=d.x*c.width, y=d.y*c.height, w=Math.max(d.w*c.width,6), h=Math.max(d.h*c.height,6);
        g.lineWidth=Math.max(2,fs/6); g.strokeStyle=col; g.strokeRect(x-w/2-2,y-h/2-2,w+4,h+4);
        if(rooms(p,d).length){ var dn=cells(p,d).filter(function(c){ return cst(p,d,c.k)!=="o" }).length, t=dn+"/"+cells(p,d).length, tw=g.measureText(t).width; g.fillStyle="#fff"; g.fillRect(x-tw/2-3,y+h/2+3,tw+6,fs+4); g.fillStyle=col; g.fillText(t,x-tw/2,y+h/2+5) } else if(cc&&cc.ist!=null){ var t=fmt(soll(p,d),d.u)+" → "+fmt(cc.ist,d.u), tw=g.measureText(t).width; g.fillStyle="#fff"; g.fillRect(x-tw/2-3,y+h/2+3,tw+6,fs+4); g.fillStyle=col; g.fillText(t,x-tw/2,y+h/2+5) } });
      var maxW=CW, maxH=H-2*M-80, bw=Math.min(maxW,maxH*c.width/c.height), bh=bw*c.height/c.width;
      P.page(); P.text(M,M+9,"Maßprüfung",9.5,true,"#E2001A"); P.text(M,M+32,nz(p.name),20,true,"#14202B"); P.line(M,M+40,W-M,M+40,"#0069B2",1.6);
      P.text(M,M+56,nz(S.project)+" · Stand "+(function(){ var t=new Date(); return pad(t.getDate(),2)+"."+pad(t.getMonth()+1,2)+"."+t.getFullYear() })()+" · "+k.done+" von "+k.n+" Maßen geprüft, "+k.bad+" mit Abweichung",9.5,false,"#334155");
      P.img(c.toDataURL("image/jpeg",0.85),c.width,c.height,M+(CW-bw)/2,M+66,bw,bh);
      P.text(M,H-M-12,"Grün = passt · Rot = außerhalb Toleranz ("+tol()+" mm) · Orange = Soll geändert · Maße in m bzw. cm wie im Plan",8.5,false,"#667085");
      var rows=[]; p.dims.slice().sort(function(a,b){ return a.y-b.y||a.x-b.x }).forEach(function(d){ cells(p,d).forEach(function(cl){ var e=p.mc[cl.k]; if(e||rooms(p,d).length) rows.push({d:d,cl:cl,e:e||null}) }) });
      var y=0, hasR=anyRooms(p), cols=hasR?[60,90,62,62,70,CW-344]:[70,0,95,95,95,CW-355];
      function head(){ P.page(); y=M; P.text(M,y+10,"Maßprüfung · "+nz(p.name),11,true,"#14202B"); y+=22; P.rect(M,y,CW,18,"#EEF2F6",null); var x=M; ["Maß","Raum","Soll","Ist","Abweichung","Stand"].forEach(function(h,i){ if(cols[i]){ P.text(x+4,y+12.5,h,9,true,"#334155"); x+=cols[i] } }); y+=18 }
      head();
      rows.forEach(function(r){ if(y>H-M-20) head(); var d=r.d, e=r.e, s=cst(p,d,r.cl.k), dv=dev(p,d,r.cl.k), x=M;
        var stand=s==="g"?(e&&e.ok&&dv!=null&&Math.abs(dv)>tol()?"passt (bestätigt)":"passt"):s==="r"?"Abweichung":"offen"; if(d.so!=null&&d.so!==d.v) stand+=" · Soll geändert (Plan "+fmt(d.v,d.u)+")";
        var cs=[fmt(d.v,d.u)+" "+d.u,r.cl.r,fmt(soll(p,d),d.u),e&&e.ist!=null?fmt(e.ist,d.u):"–",dv!=null?sgn(dv)+" mm":"–",stand];
        cs.forEach(function(t,i){ if(!cols[i]) return; P.text(x+4,y+11.5,nz(t).slice(0,i===5?60:22),9,i===5&&s==="r",s==="r"&&i>=4?"#B3261E":"#14202B"); x+=cols[i] }); y+=17; P.line(M,y,W-M,y,"#E2E8F0",0.5) });
      return Promise.resolve(P.build("Maßprüfung "+nz(p.name)+" · "+nz(S.project)));
    }).then(function(pdf){
      var name="Massepruefung_"+nz(p.name).replace(/[^\wäöüÄÖÜß.\- ]+/g,"").trim().replace(/\s+/g,"_").slice(0,40)+".pdf", f=null; try{ f=new File([pdf],name,{type:"application/pdf"}) }catch(x){}
      if(f&&navigator.canShare&&navigator.share&&navigator.canShare({files:[f]})) return navigator.share({files:[f],title:"Maßprüfung "+p.name}).catch(function(er){ if(!(er&&er.name==="AbortError")) return deliver(pdf,name,"application/pdf") });
      return deliver(pdf,name,"application/pdf").then(function(){ toast("PDF „"+name+"“ geladen.") });
    }).catch(function(er){ toast("Fehler beim PDF: "+((er&&er.message)||"unbekannt")) });
  }
  window.mcState=state; window.mcParseIn=parseIn; window.mcFmt=fmt; window.mcLookup=lookup;
})();
