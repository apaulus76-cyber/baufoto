/* BauLog: Rasterleuchten, Raster-Klimakassetten und weitere Elektro-Schaltzeichen (DIN EN 60617-11, Installationspläne). Einrasten in den Deckenspiegel. */
(function(){
  "use strict";
  function A(k,n,c,cat,z,mount,extra){ var o={n:n,c:c,cat:cat,z:z,mount:mount,sym:true}; Object.keys(extra||{}).forEach(function(q){ o[q]=extra[q] }); if(!FV_SYM[k]) FV_SYM[k]=o }
  /* Decke (Rasterdecke): Maße = sichtbare Plattengröße im Raster */
  A("rl625","Rasterleuchte 625×625 (Einlegeleuchte)","RL","lic",2600,"free",{w:625,d:625,rg:"lamp"});
  A("rl600","Rasterleuchte 600×600 (Einlegeleuchte)","RL6","lic",2600,"free",{w:600,d:600,rg:"lamp"});
  A("rl1250","Rasterleuchte 1250×625 (Einlegeleuchte)","RL12","lic",2600,"free",{w:1250,d:625,rg:"lamp"});
  A("rl1200","Rasterleuchte 1200×300 (Lichtband)","RL3","lic",2600,"free",{w:1200,d:300,rg:"lamp"});
  A("nl","Notleuchte / Rettungszeichenleuchte","NL","lic",2400,"free",{g:"circle"});
  A("rk625","Raster-Klimakassette 625×625 (4-Wege)","RK","hz",2600,"free",{w:625,d:625,rg:"kas"});
  A("rk600","Raster-Klimakassette 600×600 (4-Wege)","RK6","hz",2600,"free",{w:600,d:600,rg:"kas"});
  A("rk1250","Raster-Klimakassette 1250×625 (2-Wege)","RK12","hz",2600,"free",{w:1250,d:625,rg:"kas"});
  A("rlz","Raster-Lüftungsauslass 625×625","RLA","hz",2600,"free",{w:625,d:625,rg:"kas"});
  /* Schalter nach DIN EN 60617-11 */
  A("wsw","Wechselschalter","WS","el",1050,"wall",{g:"switch",sk:"wech"});
  A("ssw","Serienschalter","SS","el",1050,"wall",{g:"switch",sk:"ser"});
  A("ksw","Kreuzschalter","KS","el",1050,"wall",{g:"switch",sk:"kr"});
  A("tas","Taster","T","el",1050,"wall",{g:"switch",sk:"tast"});
  A("dim","Dimmer","DIM","el",1050,"wall",{g:"switch",sk:"dim"});
  A("bwm","Bewegungsmelder","BWM","el",2400,"free",{});
  A("rm","Rauchmelder","RM","el",2600,"free",{g:"circle"});
  A("tel","Telefondose","TEL","dat",300,"wall",{});
  A("tv","Antennendose (TV/Sat)","TV","dat",300,"wall",{});
  A("herd","Herdanschluss 400 V","HA","el",300,"wall",{});
  A("fi","FI-/Sicherungsverteiler","FI","el",1500,"wall",{w:400,d:150});
  A("zae","Zählerschrank","ZS","el",1500,"wall",{w:600,d:200});
  A("sdf","Steckdose Feuchtraum (IP44)","SDF","el",300,"wall",{g:"sock",k:1});
  A("sdb","Steckdose geschaltet","SDG","el",1050,"wall",{g:"sock",k:1});
  A("kst","Kraftsteckdose 230 V Gerätegruppe","KST","el",300,"wall",{});
  Object.keys(FV_SYM).forEach(function(k){ FV_SYM[k].sym=true });
  /* ---------- Einrasten ---------- */
  function room(x,y){ var rs=fvRooms(),r,i; for(i=0;i<rs.length;i++){ r=rs[i]; var d=(fv.f.rooms[r.key]||{}).ds; if(!d||!d.on) continue; var P=r.nodes.map(function(k){ return fvN(k) }),c=false; for(var a=0,b=P.length-1;a<P.length;b=a++){ if(((P[a].y>y)!==(P[b].y>y))&&(x<(P[b].x-P[a].x)*(y-P[a].y)/(P[b].y-P[a].y)+P[a].x)) c=!c } if(c) return {r:r,d:d} } return null }
  function snap(o){
    var t=fvT(o.type); if(!t.rg||!window.dsGrid) return false; var q=room(o.x,o.y); if(!q) return false; var G=dsGrid(q.r,q.d),sw=(o.w||t.w),sd=(o.d||t.d),rot=((o.rot||0)%180+180)%180===90; if(rot){ var tt=sw; sw=sd; sd=tt }
    var k=Math.round((o.x-sw/2-G.ax)/G.mw),l=Math.round((o.y-sd/2-G.ay)/G.mh); o.x=G.ax+k*G.mw+sw/2; o.y=G.ay+l*G.mh+sd/2; return true }
  var _ph=window.fvPanelHtml;
  window.fvPanelHtml=function(){
    var h=_ph.apply(this,arguments);
    if(window.fv&&fv.f&&fv.mode==="sel"&&!fv.panel&&fv.selO!=null){ var o=fvO(fv.selO); if(o&&fvT(o.type).rg){ var ex='<div class="row"><button type="button" data-a="rgSnap">Ins Deckenraster einrasten</button><button type="button" data-a="rgSnapAll">Alle Raster-Objekte einrasten</button></div><div class="help" style="margin:0">Das Objekt rastet an der Plattenkante des Deckenspiegels ein (Raum antippen → Deckenspiegel zeigen). Ohne Deckenspiegel im Raum passiert nichts.</div>'; h=h.indexOf('<div class="help" id="fvMsg"')>=0?h.replace('<div class="help" id="fvMsg"',ex+'<div class="help" id="fvMsg"'):h+ex } }
    return h;
  };
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("#fvPanel [data-a=rgSnap],#fvPanel [data-a=rgSnapAll]"); if(!b||!fv.f) return; var all=b.getAttribute("data-a")==="rgSnapAll"; fvPush(); var n=0;
    (fv.f.objs||[]).forEach(function(o){ if((all||o.id===fv.selO)&&snap(o)) n++ }); fvTouch(); fvDraw(); fvRenderPanel(); fvMsg(n?n+" Objekt(e) eingerastet.":"Kein Deckenspiegel im Raum aktiv.",n?"ok":"warn");
  });
  window.rgSnap=snap;
})();
