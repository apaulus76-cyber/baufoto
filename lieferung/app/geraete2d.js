/* BauLog: Behandlungseinheiten als maßstäbliche Draufsicht (Dentsply Sirona, 2D-Zeichnungen 1:20 aus den DXF-Dateien) und Verwaltung der Gerätebibliothek (ausblenden, löschen, ersetzen) */
(function(){
  "use strict";
  window.FV_D2=window.FV_D2||{};
  var MF="Dentsply Sirona (Behandlungseinheiten)",SRC="2D-Zeichnung Dentsply Sirona (DXF, 1:20), Schwenkbereich grau";
  var META=[{"id": "axa", "n": "Axano", "c": "AXA", "w": 2399, "d": 2546, "f": "d2_axa", "mp": {"x": 80, "y": 489}}, {"id": "axao", "n": "Axano (mit Optionen)", "c": "AXAo", "w": 2810, "d": 3440, "f": "d2_axao", "mp": null}, {"id": "sit", "n": "Sinius TS", "c": "SIT", "w": 2462, "d": 2568, "f": "d2_sit", "mp": null}, {"id": "sic", "n": "Sinius CS", "c": "SIC", "w": 2548, "d": 2337, "f": "d2_sic", "mp": null}, {"id": "int", "n": "Intego TS", "c": "INT", "w": 2520, "d": 2434, "f": "d2_int", "mp": null}, {"id": "inc", "n": "Intego CS", "c": "INC", "w": 2520, "d": 2375, "f": "d2_inc", "mp": null}, {"id": "ipt", "n": "Intego Pro TS", "c": "IPT", "w": 2576, "d": 2819, "f": "d2_ipt", "mp": null}, {"id": "ipc", "n": "Intego Pro CS", "c": "IPC", "w": 2576, "d": 2819, "f": "d2_ipt", "mp": null}, {"id": "iat", "n": "Intego Ambidextrous TS", "c": "IAT", "w": 2462, "d": 2568, "f": "d2_sit", "mp": null}, {"id": "iac", "n": "Intego Ambidextrous CS", "c": "IAC", "w": 2462, "d": 2408, "f": "d2_iac", "mp": null}, {"id": "kv80", "n": "KaVo ESTETICA E80 Vision T/C", "c": "KE80", "w": 2950, "d": 2300, "f": "d2_kv80", "mf": "KaVo (Behandlungseinheiten)", "src": "KaVo-Planungszeichnung, Preisliste DACH 01.01.2026, Seite 28: Mindest-Platzbedarf 2950 × 2300 mm (Y = Verlängerung = 0), gestrichelt Schwenk- und Zweitstellungen; dazu 500 mm Schrank/Wand, Abstand A = 560 + Y (Richtmaß bei Patient 1,76 m)"}, {"id": "kv70", "n": "KaVo ESTETICA E70 Vision T/S/C", "c": "KE70", "w": 2950, "d": 2300, "f": "d2_kv70", "mf": "KaVo (Behandlungseinheiten)", "src": "KaVo-Planungszeichnung, Preisliste DACH 01.01.2026, Seite 50: Mindest-Platzbedarf 2950 × 2300 mm (Y = Verlängerung = 0), gestrichelt Schwenk- und Zweitstellungen; dazu 500 mm Schrank/Wand, Abstand A = 560 + Y (Richtmaß bei Patient 1,76 m)"}, {"id": "kvun", "n": "KaVo uniQa T/S/C", "c": "KUNI", "w": 2900, "d": 2300, "f": "d2_kvun", "mf": "KaVo (Behandlungseinheiten)", "src": "KaVo-Planungszeichnung, Preisliste DACH 01.01.2026, Seite 72: Mindest-Platzbedarf 2900 × 2300 mm (Y = Verlängerung = 0), gestrichelt Schwenk- und Zweitstellungen; dazu 500 mm Schrank/Wand, Abstand A = 560 + Y (Richtmaß bei Patient 1,76 m)"}, {"id": "kvam", "n": "KaVo amiQa TM/S/C", "c": "KAMI", "w": 2900, "d": 2300, "f": "d2_kvam", "mf": "KaVo (Behandlungseinheiten)", "src": "KaVo-Planungszeichnung, Preisliste DACH 01.01.2026, Seite 94: Mindest-Platzbedarf 2900 × 2300 mm (Y = Verlängerung = 0), gestrichelt Schwenk- und Zweitstellungen; dazu 500 mm Schrank/Wand, Abstand A = 560 + Y (Richtmaß bei Patient 1,76 m)"}];
  META.forEach(function(m){
    if(FV_DEVLIB.some(function(x){return x.id===m.id})) return;
    FV_DEVLIB.push({id:m.id,n:m.n,c:m.c,mf:m.mf||MF,w:m.w,d:m.d,rec:0,src:m.src||SRC,d2:m.f,mp:m.mp||null});
    FV_OT["dv_"+m.id]={n:m.n,c:m.c,w:m.w,d:m.d,h:2000,fx:"devl",lib:true,rec:0,mf:m.mf||MF,src:m.src||SRC,d2:m.f,mp:m.mp||null};
  });
  /* Röntgengeräte: Zeichnungen (Grundriss mit Patient und Helferin) aus der Zusammenstellung Positionierung Röntgengeräte, Maßstab 1:50 */
  var XR=["vps", "vvx", "vvxb", "op3", "op3s", "op3c", "op3p", "op3ps", "op3pc", "opm", "opmd", "opmc", "k3d", "kpe", "k8c", "k81", "k813", "k813c", "k93", "k93s", "k93c", "paxs", "paxc", "pax3", "pax3s", "pax3f", "pax3fc", "pax3g", "pax3gc", "pro", "pm", "pmc", "pm3", "pm3c", "pmx", "pmxc", "gal", "galf", "oxg3", "oxg5", "oxg5c", "xg3d", "xg3dl", "xg3dr", "sl3", "sl3l", "sl3r", "k90", "k96"];
  XR.forEach(function(id){ var d=FV_DEVLIB.filter(function(x){return x.id===id})[0],t=FV_OT["dv_"+id]; if(!d||!t) return; d.d2=t.d2="x_"+id; d.d2s=t.d2s=1; t.src=d.src="Zeichnung aus der Zusammenstellung Positionierung Röntgengeräte (Henry Schein / Rabl, 09/2019), mit Patient und Helferin, Maßstab 1:50"; });
  /* Draufsicht nachladen (erst wenn gebraucht), danach neu zeichnen */
  var loading={};
  function load(f){
    if(FV_D2[f]||loading[f]) return; loading[f]=1;
    var s=document.createElement("script"); s.src="dev2d/"+f+".js"; s.onload=function(){ if(window.fv&&fv.f&&!document.getElementById("floorView").hidden) fvDraw() }; s.onerror=function(){ loading[f]=0 }; document.head.appendChild(s);
  }
  window.dvLoad=load;
  window.dvPreload=function(f){ (f&&f.objs||[]).forEach(function(o){ var t=FV_OT[o.type]; if(t&&t.d2) load(t.d2) }) };
  window.dvDraw2d=function(x,o,t,s,thin,sel){
    var m=FV_D2[t.d2]; if(!m){ load(t.d2); return }
    if(!m.P){ m.P={}; ["a","b","c","g"].forEach(function(k){ var p=new Path2D(); (m[k]||[]).forEach(function(pl){ p.moveTo(pl[0],pl[1]); for(var i=2;i<pl.length;i+=2) p.lineTo(pl[i],pl[i+1]) }); m.P[k]=p }) }
    var kx=t.d2s?1:(o.w||t.w)/m.w,ky=t.d2s?1:(o.d||t.d)/m.d,u=1/(s*Math.min(kx,ky));
    x.save(); x.scale(s*kx,s*ky); x.lineJoin="round"; x.lineCap="round"; x.setLineDash([]);
    if(o.gh!==0){ x.globalAlpha=0.85; x.strokeStyle="#9aa5b1"; x.lineWidth=Math.max(0.8,thin*0.7)*u; x.stroke(m.P.g); x.globalAlpha=1 }
    x.strokeStyle=sel?"#b35c00":"#14202b";
    [["a",0.55],["b",0.9],["c",1.5]].forEach(function(e){ x.lineWidth=Math.max(0.7,thin*e[1])*u; x.stroke(m.P[e[0]]) });
    if(sel&&o.nogr){ x.strokeStyle="#ffb020"; x.setLineDash([6*u,4*u]); x.lineWidth=1.5*u; x.strokeRect(-(o.w||t.w)/2/kx,-(o.d||t.d)/2/ky,(o.w||t.w)/kx,(o.d||t.d)/ky) }
    x.restore();
  };

  /* ---------- Bibliothek verwalten: ausblenden, löschen, ersetzen ---------- */
  function hidden(){ var l=store.get("bf_devhide",[]); return Array.isArray(l)?l:[] }
  window.dvList=function(){ var h=hidden(); return FV_DEVLIB.filter(function(d){return h.indexOf(d.id)<0&&(d.d2||d.u)}) };   /* Geräte ohne 2D-Zeichnung (nur Platzbedarf-Rechteck) werden nicht mehr angeboten; eigene Geräte bleiben */
  window.dvHiddenCount=function(){ var h=hidden(); return FV_DEVLIB.filter(function(d){return h.indexOf(d.id)>=0}).length };
  function removeModel(id){
    var d=FV_DEVLIB.filter(function(x){return x.id===id})[0]; if(!d) return;
    if(d.u){ store.set("bf_devlib",fvDevUser().filter(function(x){return x.id!==id})); var i=FV_DEVLIB.indexOf(d); if(i>=0) FV_DEVLIB.splice(i,1) }
    else { var h=hidden(); if(h.indexOf(id)<0) h.push(id); store.set("bf_devhide",h) }
  }
  /* beim Speichern eines Geräts mit gleichem Namen: das alte wird ersetzt */
  window.dvReplace=function(name,ul){
    var nm=String(name).trim().toLowerCase();
    FV_DEVLIB.filter(function(d){return String(d.n).trim().toLowerCase()===nm}).forEach(function(d){ removeModel(d.id) });
    return ul.filter(function(d){return String(d.n).trim().toLowerCase()!==nm});
  };
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("#fvPanel [data-a=devMng],#fvPanel [data-a=devDel],#fvPanel [data-a=devRestore]"); if(!b||!window.fv) return;
    var a=b.getAttribute("data-a");
    if(a==="devMng"){ fv.devMng=!fv.devMng; fv.devDelArm=null; fvRenderPanel() }
    else if(a==="devDel"){ var id=b.getAttribute("data-d"); if(fv.devDelArm!==id){ fv.devDelArm=id; fvRenderPanel(); return } fv.devDelArm=null; removeModel(id); if(fv.objType==="dv_"+id) fv.objType="door"; fvRenderPanel(); fvMsg("Modell aus der Bibliothek entfernt. Bereits gesetzte Geräte im Plan bleiben unverändert.","ok") }
    else if(a==="devRestore"){ store.set("bf_devhide",[]); fvRenderPanel(); fvMsg("Ausgeblendete Modelle sind wieder da.","ok") }
    e.stopPropagation();   /* der Knopf sitzt im Katalog-Kärtchen: sonst wählt der Panel-Handler das Gerät und baut das Panel vor uns neu */
  },true);

  /* ---------- Objekt-Panel: Schwenkbereich und Raumbedarf-Rechteck schaltbar ---------- */
  var _ph=window.fvPanelHtml;
  window.fvPanelHtml=function(){
    var h=_ph.apply(this,arguments);
    if(window.fv&&fv.f&&fv.mode==="sel"&&!fv.panel&&fv.selO!=null){
      var o=fvO(fv.selO),t=o&&fvT(o.type);
      if(t&&t.d2){
        var ex='<div class="row"><label class="snap"><input type="checkbox" id="dvGh"'+(o.gh!==0?' checked':'')+'> Schwenkbereich / Zweitstellungen (grau) zeigen</label><label class="snap"><input type="checkbox" id="dvD2"'+(o.nod2?'':' checked')+'> Draufsicht (Zeichnung) zeigen</label><label class="snap"><input type="checkbox" id="dvGr"'+(o.nogr?'':' checked')+'> Raumbedarf-Rechteck (grün) zeigen</label></div><div class="help" style="margin:0">Draufsicht: '+esc(t.src)+'. Maße der Zeichnung in mm, Maßstab stimmt.</div>';
        h=h.replace('<div class="help" id="fvMsg"',ex+'<div class="help" id="fvMsg"');
      }
    }
    return h;
  };
  document.addEventListener("change",function(e){
    var t=e.target; if(!t||!t.id||!window.fv||!fv.f) return;
    if(t.id==="dvGh"||t.id==="dvGr"||t.id==="dvD2"){ var o=fvO(fv.selO); if(!o) return; fvPush(); if(t.id==="dvGh") o.gh=t.checked?1:0; else if(t.id==="dvD2") o.nod2=t.checked?0:1; else o.nogr=t.checked?0:1; fvTouch(); fvDraw() }
  });
  /* beim Öffnen eines Grundrisses die benötigten Draufsichten vorladen */
  var _v=window.fvView; if(_v) window.fvView=function(f){ var r=_v.apply(this,arguments); try{ dvPreload(f) }catch(e){} return r };
})();
