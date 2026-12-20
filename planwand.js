"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 7.16: Wand-Pins mit Baufortschritt und Soll/Ist-Maßen in den Plänen.
   Neue Pin-Kategorien: „Wand“ (Fortschritt offen / in Arbeit / fertig / abgenommen, Farbe je Stufe, Zähler je Plan) und „Maß“.
   Beide Kategorien haben eine Maßliste (Name, Soll aus dem Plan, Kontrollmaß, Abweichung wird gerechnet; ab der Toleranz rot, Pin bekommt roten Ring).
   Alles liegt im Pin selbst (Felder fs, ms) und läuft über den bestehenden Planabgleich mit Teams. Ältere Pins bleiben unverändert.
   Schalter: bf_pwoff=true. */
(function(){
  if(typeof PIN_CATS==="undefined"||typeof plRenderPins!=="function"||typeof plPinOpen!=="function"||!document.getElementById("pnCat")) return;
  if(store.get("bf_pwoff",false)===true) return;
  var STG=["offen","in Arbeit","fertig","abgenommen"], COL=["#667085","#e0a100","#2e7d32","#1f6fd1"];
  function nz(s){ return String(s==null?"":s) }
  PIN_CATS.push(["w","Wand (Fortschritt)"],["x","Maß"]); PIN_CAT_SHORT.w="Wand"; PIN_CAT_SHORT.x="Maß";
  window.pinCat=pinCat=function(x){ var c=x&&x.cat; return (c==="h"||c==="a"||c==="f"||c==="w"||c==="x")?c:"m" };
  var st=document.createElement("style");
  st.textContent=".pin.cw,.pin.cx{background:#667085}.pin.cw.s1{background:#e0a100;color:#111}.pin.cw.s2{background:#2e7d32}.pin.cw.s3{background:#1f6fd1}.pin.cx{background:#7a4fb0}"
    +".pin.dev{outline:4px solid #b3261e;outline-offset:2px}.pwst{display:flex;gap:6px;flex-wrap:wrap}.pwst button{flex:1;min-width:84px;min-height:46px}.pwst button.on{outline:3px solid currentColor;font-weight:700}"
    +".pwrow{display:grid;grid-template-columns:1.4fr 1fr 1fr 1fr auto;gap:4px;align-items:center;margin-bottom:4px}.pwrow input{width:100%;font:inherit;min-height:40px;padding:4px 6px}.pwab{font-weight:700;text-align:center}.pwab.bad{color:#b3261e}.pwab.good{color:#2e7d32}"
    +"#pvProg{font-size:13px;margin:4px 0;font-weight:600}";
  document.head.appendChild(st);

  /* Auswahl neuer Pins: Knöpfe ergänzen */
  var seg=document.getElementById("pvCat");
  if(seg) ["w","x"].forEach(function(c){ var b=document.createElement("button"); b.type="button"; b.setAttribute("data-c",c); b.className="pc"+c; b.setAttribute("role","radio"); b.title=pinCatName(c); b.textContent=PIN_CAT_SHORT[c]; seg.appendChild(b) });
  if(seg){ var cur=pinCatCur(); [].forEach.call(seg.children,function(b){ var on=b.getAttribute("data-c")===cur; b.setAttribute("aria-checked",on?"true":"false"); b.setAttribute("aria-pressed",on?"true":"false") }) }
  var sel=document.getElementById("pnCat"); ["w","x"].forEach(function(c){ var o=document.createElement("option"); o.value=c; o.textContent=pinCatName(c); sel.appendChild(o) });

  function num(s){ var v=parseFloat(nz(s).replace(",",".")); return isNaN(v)?null:v }
  function tol(){ var t=parseFloat(store.get("bf_pintol",5)); return isNaN(t)||t<0?5:t }
  function stage(x){ var s=parseInt(x&&x.fs,10); return s>=0&&s<=3?s:0 }
  function rows(pin){ return Array.isArray(pin.ms)?pin.ms:[] }
  function diff(r){ var a=num(r.soll), b=num(r.ist); return a==null||b==null?null:Math.round((b-a)*10)/10 }
  function devOf(pin){ return rows(pin).some(function(r){ var d=diff(r); return d!=null&&Math.abs(d)>tol() }) }

  /* Plananzeige: Stufenfarbe, roter Ring, Zähler */
  var _rp=plRenderPins; plRenderPins=function(){
    _rp(); var p=pv.plan; if(!p) return;
    var by={}; pinsOf(p).forEach(function(x){ by[x.id]=x });
    [].forEach.call(document.querySelectorAll("#pvPins .pin"),function(b){ var x=by[b.getAttribute("data-id")]; if(!x) return; var c=pinCat(x);
      if(c==="w") b.classList.add("s"+stage(x)); if((c==="w"||c==="x")&&devOf(x)) b.classList.add("dev");
      if(c==="w") b.setAttribute("aria-label",b.getAttribute("aria-label")+", "+STG[stage(x)]) });
    var w=pinsOf(p).filter(function(x){ return pinCat(x)==="w" }), el=document.getElementById("pvProg");
    if(!el){ var s=document.getElementById("pvCat"); if(!s||!s.parentNode) return; el=document.createElement("div"); el.id="pvProg"; s.parentNode.insertBefore(el,s.nextSibling) }
    if(!w.length){ el.hidden=true; return } el.hidden=false;
    var f=w.filter(function(x){ return stage(x)>=2 }).length, a=w.filter(function(x){ return stage(x)===3 }).length, d=w.filter(devOf).length;
    el.textContent="Wände: "+f+" von "+w.length+" fertig, "+a+" abgenommen"+(d?" · "+d+" mit Maßabweichung":"");
  };

  /* Pin-Blatt: Stufen und Maßliste */
  var host=document.createElement("div"); host.id="pnWx"; host.hidden=true;
  host.innerHTML='<div class="field" id="pnStF"><label>Baufortschritt</label><div class="pwst" id="pnStg"></div></div>'
    +'<div class="field" id="pnMsF"><label>Maße in mm (Soll aus dem Plan, Kontrollmaß von dir)</label><div id="pnMs"></div>'
    +'<div class="row" style="gap:8px;align-items:center;margin-top:4px"><button type="button" class="small" id="pnMsAdd">+ Maß</button><label style="font-size:13px">Toleranz ± <input type="number" id="pnTol" min="0" step="1" style="width:64px;font:inherit"> mm</label></div></div>';
  var cf=document.getElementById("pnCat").closest(".field"); cf.parentNode.insertBefore(host,cf.nextSibling);
  var stg=document.getElementById("pnStg"); stg.innerHTML=STG.map(function(n,i){ return '<button type="button" data-s="'+i+'" style="border-left:6px solid '+COL[i]+'">'+n+'</button>' }).join("");
  function msRender(){
    var pin=pv.pin; if(!pin) return; var l=rows(pin), h="";
    l.forEach(function(r,i){ var d=diff(r);
      h+='<div class="pwrow" data-i="'+i+'"><input data-f="n" placeholder="z. B. Breite" value="'+esc(nz(r.n))+'" aria-label="Bezeichnung"><input data-f="soll" inputmode="decimal" placeholder="Soll" value="'+esc(nz(r.soll))+'" aria-label="Soll"><input data-f="ist" inputmode="decimal" placeholder="Ist" value="'+esc(nz(r.ist))+'" aria-label="Kontrollmaß">'
        +'<span class="pwab'+(d==null?"":Math.abs(d)>tol()?" bad":" good")+'">'+(d==null?"–":(d>0?"+":"")+d)+'</span><button type="button" class="small" data-rm="'+i+'" aria-label="Maß entfernen">×</button></div>' });
    document.getElementById("pnMs").innerHTML=h||'<div class="help">Noch kein Maß. „+ Maß“ antippen.</div>';
    document.getElementById("pnTol").value=tol();
  }
  function stUi(){ var pin=pv.pin; if(!pin) return; var s=stage(pin); [].forEach.call(stg.children,function(b){ var on=+b.getAttribute("data-s")===s; b.classList.toggle("on",on); b.setAttribute("aria-pressed",on?"true":"false") }) }
  function ui(){
    var pin=pv.pin; if(!pin) return; var c=pinCat(pin);
    host.hidden=!(c==="w"||c==="x"); document.getElementById("pnStF").hidden=c!=="w";
    if(c==="w") document.getElementById("pnCatHelp").textContent="Eine Wand: Fortschritt festhalten und Maße kontrollieren. Farbe zeigt die Stufe, roter Ring = Maß außerhalb der Toleranz.";
    if(c==="x") document.getElementById("pnCatHelp").textContent="Eine Messstelle: Soll aus dem Plan, Kontrollmaß von dir, die Abweichung wird gerechnet.";
    if(!host.hidden){ stUi(); msRender() }
  }
  var _po=plPinOpen; plPinOpen=function(id,fresh){
    _po(id,fresh); var pin=pv.pin; if(pin&&fresh&&pinCat(pin)==="w"&&/^Pin \d+$/.test(nz(pin.label))){ pin.label="Wand "+pin.label.slice(4); document.getElementById("pnName").value=pin.label; pin.m=Date.now(); plPinSaved() }
    ui();
  };
  document.getElementById("pnCat").addEventListener("change",function(){ ui(); plRenderPins() });
  function save(){ var pin=pv.pin; if(!pin) return; pin.m=Date.now(); plPinSaved() }
  stg.addEventListener("click",function(e){ var b=e.target.closest("button"); var pin=pv.pin; if(!b||!pin) return; pin.fs=+b.getAttribute("data-s"); stUi(); save(); toast(pinCat(pin)==="w"?"„"+nz(pin.label)+"“: "+STG[pin.fs]:"") });
  document.getElementById("pnMsAdd").addEventListener("click",function(){ var pin=pv.pin; if(!pin) return; pin.ms=rows(pin).concat([{n:"",soll:"",ist:""}]).slice(0,30); save(); msRender(); var l=document.querySelectorAll("#pnMs .pwrow input[data-f=n]"); if(l.length) l[l.length-1].focus() });
  document.getElementById("pnMs").addEventListener("input",function(e){
    var pin=pv.pin, row=e.target.closest&&e.target.closest(".pwrow"); if(!pin||!row) return; var r=rows(pin)[+row.getAttribute("data-i")]; if(!r) return;
    r[e.target.getAttribute("data-f")]=e.target.value.slice(0,40); var d=diff(r), ab=row.querySelector(".pwab");
    ab.textContent=d==null?"–":(d>0?"+":"")+d; ab.className="pwab"+(d==null?"":Math.abs(d)>tol()?" bad":" good");
    clearTimeout(msRender.t); msRender.t=setTimeout(save,600);
  });
  document.getElementById("pnMs").addEventListener("click",function(e){ var b=e.target.closest("button[data-rm]"); var pin=pv.pin; if(!b||!pin) return; pin.ms=rows(pin).filter(function(r,i){ return i!==+b.getAttribute("data-rm") }); save(); msRender() });
  document.getElementById("pnTol").addEventListener("change",function(){ var v=parseFloat(this.value); if(!isNaN(v)&&v>=0) store.set("bf_pintol",v); msRender(); if(pv.plan) plRenderPins() });
  window.pwStage=stage; window.pwDiff=diff; window.pwDev=devOf; window.pwStages=STG;
})();
