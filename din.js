"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Grundriss-Symbole nah an DIN (Elektro DIN EN 60617, Sanitär nach DIN 1986/EN 806 üblich, Heizung/Lüftung nach DIN EN 12792/DIN 1946 üblich),
   feste lesbare Größe wie in Fachplänen, Höhe immer am Symbol („OK +30“ = Oberkante bzw. Achshöhe 30 cm über Fertigfußboden),
   Ebenen je Gewerk mit Ein/Aus und Sperren. Hinweis: Die Zeichen sind normnah gezeichnet, nicht amtlich geprüft. */

/* ---------- zusätzliche Punktsymbole (Lüftung/Klima liegt in „Heizung/Klima“, Großgeräte in „Technik“) ---------- */
(function(){
  var add={
    kon:{n:"Kondensatanschluss Klima",c:"KON",cat:"hz",z:2100,mount:"wall",g:"drain"},
    bab:{n:"Bodenablauf",c:"BAB",cat:"was",z:0,mount:"free",g:"floordrain"},
    hkv:{n:"Heizkreisverteiler",c:"HKV",cat:"hz",z:300,mount:"wall",w:600,d:120},
    rmd:{n:"Rauchmelder",c:"RM",cat:"el",z:2600,mount:"free",g:"smoke"},
    wlap:{n:"WLAN-Access-Point (Decke)",c:"AP",cat:"dat",z:2600,mount:"free",g:"ap"}
  };
  Object.keys(add).forEach(function(k){ if(!FV_SYM[k]){ add[k].sym=true; FV_SYM[k]=add[k] } });
  var G={kl:"push",lan1:"data",lan2:"data2",rpc:"data2",cee:"sock3",per:"sock3",gad:"box",tdi:"sock3",erd:"earth",pa:"pa",na:"sockN",
    kw:"wk",ww:"ww",kwe:"valve",uah:"valve",abv:"valve",aw:"drain",kwa:"wk",kww:"wk",wt:"thermo",dev:"air2",dk:"air2",fo:"xray",fr:"xray",ibe:"ibe",em:"box"};
  Object.keys(G).forEach(function(k){ if(FV_SYM[k]&&!FV_SYM[k].g) FV_SYM[k].g=G[k] });
})();

/* Luftauslässe aus bauteile.js (später geladen) bekommen das Normzeichen */
document.addEventListener("DOMContentLoaded",function(){
  [["zu",1],["zuw",1],["ab",-1]].forEach(function(p){ var t=FV_SYM[p[0]]; if(t&&!t.w){ t.g="air"; t.dir=p[1] } });
});
/* ---------- Zeichen ---------- */
function dinGlyph(x,t,u,col,ln,o){
  var g=t.g; x.strokeStyle=col; x.fillStyle=col; x.lineWidth=1.8;
  function circ(cx,cy,r,fill){ x.beginPath(); x.arc(cx,cy,r,0,7); if(fill===true) x.fill(); else { x.fillStyle="#fff"; x.fill(); x.fillStyle=col; } x.stroke() }
  function txt(s,cx,cy,sz){ x.save(); x.rotate(-(o.rot||0)*Math.PI/180); var r=(o.rot||0)*Math.PI/180, X=cx*Math.cos(r)-cy*Math.sin(r), Y=cx*Math.sin(r)+cy*Math.cos(r); x.fillStyle=col; x.font="700 "+(u*(sz||0.55))+"px system-ui,Arial,sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.fillText(s,X,Y); x.restore() }
  if(g==="push"){ ln(0,0,0,u*0.6); circ(0,u*1.0,u*0.4); circ(0,u*1.0,u*0.15,true); return true }   /* Taster */
  if(g==="data"||g==="data2"){ ln(0,0,0,u*0.35); x.beginPath(); x.moveTo(-u*0.75,u*0.35); x.lineTo(u*0.75,u*0.35); x.lineTo(0,u*1.45); x.closePath(); x.fillStyle="#fff"; x.fill(); x.stroke(); txt(g==="data2"?"2×":"TP",0,u*0.75,0.42); return true }   /* Datendose */
  if(g==="sock3"||g==="sockN"){ x.beginPath(); x.arc(0,0,u*0.75,0,Math.PI,false); x.closePath(); x.fill(); ln(-u*0.95,0,u*0.95,0); ln(0,0,0,-u*0.55); txt(g==="sockN"?"N":"3~",0,u*1.35,0.5); return true }
  if(g==="box"){ x.fillStyle="#fff"; x.beginPath(); x.rect(-u*0.6,0,u*1.2,u*1.2); x.fill(); x.stroke(); ln(-u*0.6,0,u*0.6,u*1.2); ln(u*0.6,0,-u*0.6,u*1.2); return true }   /* Anschluss-/Abzweigdose */
  if(g==="earth"){ ln(0,0,0,u*0.8); ln(-u*0.7,u*0.8,u*0.7,u*0.8); ln(-u*0.45,u*1.05,u*0.45,u*1.05); ln(-u*0.2,u*1.3,u*0.2,u*1.3); return true }
  if(g==="pa"){ circ(0,u*0.9,u*0.85); ln(0,u*0.3,0,u*0.9); ln(-u*0.45,u*0.9,u*0.45,u*0.9); ln(-u*0.28,u*1.1,u*0.28,u*1.1); ln(-u*0.12,u*1.3,u*0.12,u*1.3); return true }
  if(g==="wk"||g==="ww"){ var c2=g==="ww"?"#c62828":"#1565c0"; x.strokeStyle=c2; x.fillStyle=c2; ln(0,0,0,u*0.4); x.beginPath(); x.arc(0,u*0.95,u*0.55,0,7); x.fillStyle="#fff"; x.fill(); x.stroke(); x.fillStyle=c2; x.beginPath(); x.arc(0,u*0.95,u*0.55,Math.PI/2,Math.PI*1.5,false); x.closePath(); x.fill(); txt(g==="ww"?"WW":(o.type==="kwa"?"KW+AW":o.type==="kww"?"KW/WW":"KW"),0,u*1.95,0.42); return true }
  if(g==="valve"){ ln(0,0,0,u*0.35); x.beginPath(); x.moveTo(-u*0.7,u*0.35); x.lineTo(u*0.7,u*1.35); x.lineTo(u*0.7,u*0.35); x.lineTo(-u*0.7,u*1.35); x.closePath(); x.fillStyle="#fff"; x.fill(); x.stroke(); return true }   /* Absperrarmatur (zwei Dreiecke) */
  if(g==="drain"){ circ(0,u*0.9,u*0.6); ln(-u*0.42,u*0.48,u*0.42,u*1.32); ln(u*0.42,u*0.48,-u*0.42,u*1.32); ln(0,0,0,u*0.3); return true }
  if(g==="floordrain"){ x.fillStyle="#fff"; x.beginPath(); x.rect(-u*0.75,-u*0.75,u*1.5,u*1.5); x.fill(); x.stroke(); circ(0,0,u*0.45); ln(-u*0.3,-u*0.3,u*0.3,u*0.3); ln(u*0.3,-u*0.3,-u*0.3,u*0.3); return true }
  if(g==="thermo"){ circ(0,u*0.9,u*0.65); txt("ϑ",0,u*0.9,0.8); return true }
  if(g==="air"){ x.fillStyle="#fff"; x.beginPath(); x.rect(-u*0.8,-u*0.8,u*1.6,u*1.6); x.fill(); x.stroke(); ln(-u*0.8,-u*0.8,u*0.8,u*0.8); ln(u*0.8,-u*0.8,-u*0.8,u*0.8);
    var d=t.dir||1; x.beginPath(); if(d>0){ x.moveTo(u*0.95,-u*0.3); x.lineTo(u*1.5,0); x.lineTo(u*0.95,u*0.3) } else { x.moveTo(u*1.5,-u*0.3); x.lineTo(u*0.95,0); x.lineTo(u*1.5,u*0.3) } x.closePath(); x.fill(); ln(u*0.8,0,u*1.5,0); return true }   /* Luftauslass, Pfeil = Richtung */
  if(g==="air2"){ ln(0,0,0,u*0.35); circ(0,u*1.0,u*0.65); txt("DL",0,u*1.0,0.5); return true }   /* Druckluft */
  if(g==="xray"){ ln(0,0,0,u*0.35); x.fillStyle="#fff"; x.beginPath(); x.rect(-u*0.65,u*0.35,u*1.3,u*1.1); x.fill(); x.stroke(); txt(o.type==="fr"?"R":"O",0,u*0.9,0.6); return true }
  if(g==="ibe"){ circ(0,0,u*0.9); ln(-u*0.9,0,u*0.9,0); ln(0,-u*0.9,0,u*0.9); circ(0,0,u*0.3,true); return true }
  if(g==="smoke"){ circ(0,0,u*0.8); txt("RM",0,0,0.5); return true }
  if(g==="ap"){ circ(0,0,u*0.8); x.beginPath(); x.arc(0,u*0.25,u*0.35,Math.PI*1.2,Math.PI*1.8); x.stroke(); x.beginPath(); x.arc(0,u*0.25,u*0.6,Math.PI*1.2,Math.PI*1.8); x.stroke(); circ(0,u*0.25,u*0.08,true); return true }
  return false;
}
/* Höhe am Symbol: „OK +30“ (cm über OKFF); Heizkörper und Wandverstärkung mit Unterkante */
function dinHeightLabel(o,t){ var z=+o.z||0, cm=Math.round(z/10), uk=/^(hk|wv|wv40|bo|dle|uv|hkv)$/.test(o.type); return (uk?"UK +":"OK +")+cm }

/* ---------- Ebenen: Ein/Aus und Sperren je Gewerk, Maße und Texte ---------- */
(function(){
  /* gesperrte Ebene: Objekte lassen sich nicht anwählen oder verschieben */
  var _oa=fvObjAt; fvObjAt=function(sx,sy){ var o=_oa(sx,sy); if(o&&fv.f&&fv.f.lcat&&fv.f.lcat[fvCatOf(o)]) return null; return o };
  var _ph=fvPanelHtml;
  fvPanelHtml=function(){
    var h=_ph.apply(this,arguments); if(fv.panel!=="dims"||!fv.f) return h;
    h=h.replace(/<div class="edhelp"><b>Objekte anzeigen:<\/b><\/div><div class="row">[\s\S]*?<\/div>(?=<div class="row"><button type="button" data-a="dmList")/,"");
    var f=fv.f, hc=f.hcat||{}, lc=f.lcat||{}, dc=fvDC(f), dimsOn=dc.ow||dc.sy||dc.fr||dc.wl||dc.wt;
    var L=[["bau","Wände/Trockenbau, Bauliches"],["el","Elektro"],["lic","Licht"],["dat","Daten/IT"],["was","Sanitär"],["hz","Heizung, Lüftung, Klima"],["tec","Technik (Verteiler, Kompressor, Server …)"],["den","Dental/Medizin"],["moe","Möbel"]];
    var rows=L.map(function(c){ return '<tr><td><span class="dinsw" style="background:'+(FV_CATC[c[0]]||"#6d4c41")+'"></span>'+esc(c[1])+'</td><td><input type="checkbox" data-lay="'+c[0]+'"'+(hc[c[0]]?'':' checked')+' aria-label="'+esc(c[1])+' anzeigen"></td><td><input type="checkbox" data-lock="'+c[0]+'"'+(lc[c[0]]?' checked':'')+' aria-label="'+esc(c[1])+' sperren"></td></tr>' }).join("");
    rows+='<tr><td><span class="dinsw" style="background:#5b6f8f"></span>Maße</td><td><input type="checkbox" data-laydim="1"'+(dimsOn?' checked':'')+'></td><td></td></tr>';
    rows+='<tr><td><span class="dinsw" style="background:#1B232C"></span>Texte und Pfeile</td><td><input type="checkbox" data-laytxt="1"'+(f.htxt?'':' checked')+'></td><td></td></tr>';
    return '<div class="edhelp"><b>Ebenen</b> · was hier ausgeblendet ist, fehlt auch im PDF. Gesperrte Ebenen bleiben sichtbar, lassen sich aber nicht anwählen.</div><table class="dinlay"><thead><tr><th>Ebene</th><th>sichtbar</th><th>gesperrt</th></tr></thead><tbody>'+rows+'</tbody></table>'+h;
  };
  document.addEventListener("change",function(e){
    var t=e.target; if(!t||!t.closest||!t.closest("#fvPanel")||!fv.f) return; var f=fv.f;
    if(t.getAttribute("data-lay")){ fvPush(); f.hcat=f.hcat||{}; f.hcat[t.getAttribute("data-lay")]=!t.checked; fvTouch(); fvRenderPanel(); fvDraw() }
    else if(t.getAttribute("data-lock")){ fvPush(); f.lcat=f.lcat||{}; if(t.checked) f.lcat[t.getAttribute("data-lock")]=true; else delete f.lcat[t.getAttribute("data-lock")]; if(fv.selO!=null){ var so=fvO(fv.selO); if(so&&f.lcat[fvCatOf(so)]) fvSelect(null,null,null) } fvTouch(); fvRenderPanel(); fvDraw() }
    else if(t.getAttribute("data-laydim")){ fvPush(); f.dim=f.dim||{}; ["ow","sy","fr","wl","wt"].forEach(function(k){ f.dim[k]=t.checked }); fvTouch(); fvRenderPanel(); fvDraw() }
    else if(t.getAttribute("data-laytxt")){ fvPush(); f.htxt=!t.checked; fvTouch(); fvRenderPanel(); fvDraw() }
  });
})();
