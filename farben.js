/* Farbschemata für den Grundriss: Bauliches, Wandobjekte, freie Objekte, Maße/Leitungen. Je Plan, mit eigenem Standard für neue Pläne. */
(function(){
  "use strict";
  var DEF="bf_csdef";
  var GR=[["ba","Bauliches","Wände, Stützen, Treppen, Träger"],["wo","Wandobjekte","Türen, Fenster, Steckdosen, Wandsymbole"],["fo","Freie Objekte","Geräte, Möbel, Symbole im Raum"],["lm","Maße und Leitungen","Maßketten, Maßtext"]];
  var SCH={std:{n:"Standard",c:null},bunt:{n:"Farbig",c:{ba:"#1f3a5f",wo:"#b3261e",fo:"#1b6e3c",lm:"#6a3fb0"}},sw:{n:"Schwarz-Weiß (Druck)",c:{ba:"#000000",wo:"#000000",fo:"#000000",lm:"#000000"},mono:true},kon:{n:"Hoher Kontrast",c:{ba:"#000000",wo:"#c00000",fo:"#0047ab",lm:"#5a2d82"}}};
  var SRC={ba:["#14202b","#0d1620","#1a4f9e"],wo:["#14202b"],lm:["#6a7d95","#2f4258","#3a4d66"]};
  function def(){ var d=store.get(DEF,null); return d&&d.sch?d:{sch:"std",c:{}} }
  function cfg(f){
    f=f||(window.fv&&fv.f); if(!f) return {sch:"std",c:{}};
    if(!f.cs){ var empty=!(f.walls&&f.walls.length)&&!(f.objs&&f.objs.length); f.cs=empty?JSON.parse(JSON.stringify(def())):{sch:"std",c:{}} }
    return f.cs;
  }
  function colors(f){ var c=cfg(f),b=(SCH[c.sch]||SCH.std).c,o={},any=false; GR.forEach(function(g){ var v=(c.c&&c.c[g[0]])||(b&&b[g[0]])||null; if(v){ o[g[0]]=v; any=true } }); return any?o:null }
  var CATV={}; function catCols(){ if(window.FV_CATC) Object.keys(FV_CATC).forEach(function(k){ CATV[FV_CATC[k]]=1 }); return Object.keys(CATV) }
  var pdS=Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype,"strokeStyle"),pdF=Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype,"fillStyle");
  var cur=null,map=null;
  function install(x){
    ["strokeStyle","fillStyle"].forEach(function(k){ var pd=k==="strokeStyle"?pdS:pdF;
      Object.defineProperty(x,k,{configurable:true,get:function(){ return pd.get.call(x) },set:function(v){ pd.set.call(x,(cur&&map&&map[cur]&&map[cur][v])||v) }}) });
  }
  function uninstall(x){ try{ delete x.strokeStyle; delete x.fillStyle }catch(e){} }
  function build(cols){
    var m={}; Object.keys(SRC).forEach(function(g){ if(!cols[g]) return; m[g]={}; SRC[g].forEach(function(c){ m[g][c]=cols[g] }) });
    if(cols.fo){ m.fo={"#14202b":cols.fo}; catCols().forEach(function(c){ m.fo[c]=cols.fo; if(cols.ba) m.ba=m.ba||{} }) }
    if(cols.ba){ m.ba=m.ba||{}; if(window.FV_CATC) m.ba[FV_CATC.bau]=cols.ba }
    if(cols.wo){ m.wo=m.wo||{}; catCols().forEach(function(c){ m.wo[c]=cols.wo }) }
    return m;
  }
  function grpOf(o){ var t=(window.fvT&&fvT(o.type))||{}; if(t.wall||t.mount==="wall") return "wo"; return (window.fvCatOf&&fvCatOf(o))==="bau"?"ba":"fo" }
  var pp=window.fvPaintPlan;
  window.fvPaintPlan=function(x,view,W,H,o){
    var cols=null; try{ cols=colors() }catch(e){}
    if(!cols) return pp.apply(this,arguments);
    map=build(cols); cur="ba"; install(x);
    try{ return pp.apply(this,arguments) } finally{ uninstall(x); cur=null; map=null }
  };
  var po=window.fvPaintObj; if(po) window.fvPaintObj=function(x,ob){ if(!map) return po.apply(this,arguments); var old=cur; cur=grpOf(ob); try{ return po.apply(this,arguments) } finally{ cur=old } };
  var pdm=window.fvPaintDims; if(pdm) window.fvPaintDims=function(){ if(!map) return pdm.apply(this,arguments); var old=cur; cur="lm"; try{ return pdm.apply(this,arguments) } finally{ cur=old } };
  window.fvPipeCol=function(c){ var cs=window.fv&&fv.f&&cfg(); return cs&&(SCH[cs.sch]||{}).mono?"#000000":c };
  /* ---------- Oberfläche ---------- */
  function esc2(s){ return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;") }
  function dlg(){ var e=document.getElementById("csDlg"); if(e) return e; e=document.createElement("div"); e.id="csDlg"; e.className="csdlg"; e.hidden=true; document.body.appendChild(e);
    e.addEventListener("click",function(ev){ var b=ev.target.closest("[data-cs]"); if(!b) return; act(b.getAttribute("data-cs")) });
    e.addEventListener("input",function(ev){ var t=ev.target; if(t.getAttribute&&t.getAttribute("data-csg")){ var c=cfg(); c.c=c.c||{}; c.c[t.getAttribute("data-csg")]=t.value; changed(false) } });
    return e }
  function changed(rerender){ if(fv.f){ fvTouch(); fvDraw() } if(rerender) render() }
  function act(a){
    var c=cfg();
    if(a==="x"){ dlg().hidden=true; return }
    if(a.indexOf("sch:")===0){ c.sch=a.slice(4); c.c={}; changed(true) }
    else if(a.indexOf("rst:")===0){ if(c.c) delete c.c[a.slice(4)]; changed(true) }
    else if(a==="save"){ store.set(DEF,JSON.parse(JSON.stringify(c))); var m=document.getElementById("csMsg"); if(m) m.textContent="Als Standard gespeichert. Neue Pläne starten mit diesen Farben." }
    else if(a==="load"){ var d=def(); f2(d); changed(true) }
  }
  function f2(d){ fv.f.cs=JSON.parse(JSON.stringify(d)) }
  function render(){
    var e=dlg(),c=cfg(),cols=colors()||{},base={ba:"#14202b",wo:"#14202b",fo:"#c62828",lm:"#6a7d95"};
    var h='<div class="csh"><b>Farben</b><button type="button" data-cs="x" aria-label="Schließen">✕</button></div><div class="csb"><div class="help" style="margin:0 0 6px">Gilt für diesen Plan (auch im Export). Hat dir ein Schema gefallen, speichere es als Standard für neue Pläne.</div><div class="row">';
    Object.keys(SCH).forEach(function(k){ h+='<button type="button" class="tool" data-cs="sch:'+k+'" aria-pressed="'+(c.sch===k?"true":"false")+'">'+SCH[k].n+'</button>' });
    h+='</div>';
    GR.forEach(function(g){ var v=cols[g[0]]||base[g[0]]; h+='<div class="csr"><input type="color" data-csg="'+g[0]+'" value="'+v+'" aria-label="'+g[1]+'"><div><b>'+g[1]+'</b><div class="help" style="margin:0">'+g[2]+'</div></div>'+((c.c&&c.c[g[0]])?'<button type="button" class="small" data-cs="rst:'+g[0]+'">Zurück</button>':'')+'</div>' });
    h+='<div class="help" style="margin:4px 0">Bei „Standard“ behalten Objekte ihre Kategoriefarben (Elektro rot, Daten blau …). Sperr-Anzeige (grün) und Auswahl (orange) bleiben immer.</div><div class="row"><button type="button" class="primary" data-cs="save">Als Standard für neue Pläne speichern</button><button type="button" data-cs="load">Standard auf diesen Plan anwenden</button></div><div class="help" id="csMsg"></div></div>';
    e.innerHTML=h;
  }
  function open(){ if(!fv.f) return; render(); dlg().hidden=false }
  (function(){ var ref=document.getElementById("fvStyB"); if(!ref||document.getElementById("fvColB")) return; var b=document.createElement("button"); b.id="fvColB"; b.type="button"; b.className="tool"; b.setAttribute("aria-pressed","false"); b.textContent="Farben"; ref.parentNode.insertBefore(b,ref.nextSibling); b.addEventListener("click",open) })();
  window.fvColors=open;
})();
