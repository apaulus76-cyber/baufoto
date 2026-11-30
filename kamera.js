/* BauLog: Live-Kamera mit Wasserwaage, Raster und Weitwinkel-Wahl.
   Die Wasserwaage nutzt die Lagesensoren des Geräts (kein Upload, nichts wird gespeichert).
   Weitwinkel: nur, wenn der Browser den Zoom unter 1× oder eine Ultraweitwinkel-Kamera meldet. */
(function(){
  var kc={on:false,lvl:store.get("bf_klvl","1")!=="0",grid:store.get("bf_kgrid","1")!=="0",ang:null,raf:0,uw:null,zr:null,perm:false,exp:store.get("bf_kexp","1")!=="0",ev:null,auto:store.get("bf_kauto","0")==="1",tol:1.0,since:0,cool:0};
  window.kamState=kc; var L=$("live"); if(!L) return;
  var tools=document.createElement("div"); tools.id="liveTools"; tools.className="livetools";
  tools.innerHTML='<button type="button" class="small" data-k="auto" aria-pressed="false" title="Löst von selbst aus, sobald das Gerät im Lot ist">Auto-Auslösung</button><button type="button" class="small" data-k="grid" aria-pressed="true">Raster</button><button type="button" class="small" data-k="lvl" aria-pressed="true">Wasserwaage</button><button type="button" class="small" data-k="exp" aria-pressed="true" title="Hellt dunkle Fotos beim Speichern auf und spreizt den Kontrast">Belichtung auto</button><button type="button" class="small" data-k="ev-" hidden>EV −</button><button type="button" class="small" data-k="ev+" hidden>EV +</button><button type="button" class="small" data-k="z05" hidden>0,5×</button><button type="button" class="small" data-k="z1" hidden>1×</button><button type="button" class="small" data-k="uw" hidden>Weitwinkel</button>';
  var ov=document.createElement("div"); ov.id="liveOv"; ov.className="liveov"; ov.setAttribute("aria-hidden","true");
  ov.innerHTML='<div class="kgrid"></div><div class="klvl"><i class="kref"></i><i class="kln" id="kLn"></i><span id="kTxt"></span></div><div class="kpitch" aria-hidden="true"><i id="kPd"></i></div>';
  L.appendChild(ov); L.appendChild(tools);
  function track(){ return live&&live.stream&&live.stream.getVideoTracks()[0] }
  function paint(){
    tools.querySelector('[data-k=grid]').setAttribute("aria-pressed",String(kc.grid));
    tools.querySelector('[data-k=lvl]').setAttribute("aria-pressed",String(kc.lvl));
    tools.querySelector('[data-k=auto]').setAttribute("aria-pressed",String(kc.auto));
    tools.querySelector('[data-k=exp]').setAttribute("aria-pressed",String(kc.exp));
    ov.querySelector(".kgrid").hidden=!kc.grid; ov.querySelector(".klvl").hidden=!kc.lvl;
  }
  /* Neigung aus deviceorientation: Himmelsrichtung im Gerätesystem, dann in Bildschirmlage gedreht */
  function onOri(e){
    if(e.beta==null||e.gamma==null){ return }
    var b=e.beta*Math.PI/180, g=e.gamma*Math.PI/180;
    var ux=-Math.sin(g)*Math.cos(b), uy=Math.sin(b), uz=Math.cos(g)*Math.cos(b);
    var a=((screen.orientation&&screen.orientation.angle)||window.orientation||0); a=((a%360)+360)%360;
    var sx=ux, sy=uy; if(a===90){ sx=-uy; sy=ux } else if(a===180){ sx=-ux; sy=-uy } else if(a===270){ sx=uy; sy=-ux }
    var roll=Math.atan2(sx,sy)*180/Math.PI, pitch=Math.asin(Math.max(-1,Math.min(1,-uz)))*180/Math.PI;
    kc.ang={roll:roll,pitch:pitch}; if(!kc.raf) kc.raf=requestAnimationFrame(draw);
  }
  function draw(){
    kc.raf=0; if(!kc.on||!kc.ang) return;
    var r=kc.ang.roll, p=kc.ang.pitch, flat=Math.abs(p)>60;       // Kamera zeigt nach oben/unten: Wasserwaage sinnlos
    var ln=$("kLn"), tx=$("kTxt"), ok=!flat&&Math.abs(r)<1;
    ln.style.transform="translate(-50%,-50%) rotate("+(flat?0:r).toFixed(1)+"deg)";
    ov.querySelector(".klvl").classList.toggle("ok",ok);
    var lvl=!flat&&Math.abs(r)<kc.tol&&Math.abs(p)<kc.tol;
    $("shutter").classList.toggle("lvl",lvl); $("kPd").style.top=(50+Math.max(-1,Math.min(1,p/10))*50)+"%"; $("kPd").classList.toggle("ok",!flat&&Math.abs(p)<kc.tol);
    window.kamTilt=flat?null:{r:r,p:p,t:Date.now()};
    if(kc.auto&&!flat){
      var now=Date.now();
      if(lvl){ if(!kc.since) kc.since=now; var held=now-kc.since; kc.holdTxt="Im Lot, halten … "+Math.max(0,(0.7-held/1000)).toFixed(1).replace(".",",")+" s";
        if(held>=700&&now>kc.cool&&kc.armed!==false){ kc.cool=now+1500; kc.since=0; kc.armed=false; if(typeof shoot==="function") shoot(); if(navigator.vibrate) try{navigator.vibrate(40)}catch(e){} } }
      else { kc.since=0; kc.holdTxt=""; kc.armed=true }
    } else { kc.since=0; kc.holdTxt="" }
    tx.textContent=flat?"Kamera zeigt nach oben/unten":(Math.abs(r)<0.5?"waagerecht":Math.abs(r).toFixed(1).replace(".",",")+"° "+(r>0?"nach rechts":"nach links")+" geneigt")+" · "+(Math.abs(p)<1.5?"Kamera senkrecht":Math.abs(p).toFixed(0)+"° "+(p>0?"nach oben":"nach unten")+" gekippt");
    if(kc.holdTxt) tx.textContent=kc.holdTxt;
  }
  function startOri(){ window.addEventListener("deviceorientation",onOri); }
  function stopOri(){ window.removeEventListener("deviceorientation",onOri); kc.ang=null }
  function askPerm(){
    if(kc.perm||typeof DeviceOrientationEvent==="undefined"||typeof DeviceOrientationEvent.requestPermission!=="function") return;
    try{ DeviceOrientationEvent.requestPermission().then(function(r){ kc.perm=(r==="granted") }).catch(function(){}) }catch(e){}
  }
  var lb=$("liveBtn"); if(lb) lb.addEventListener("click",askPerm,true);      // muss direkt im Tipp passieren (iPad)
  function zoomInit(){
    var t=track(), caps=t&&t.getCapabilities?t.getCapabilities():{}, zb=tools.querySelectorAll('[data-k=z05],[data-k=z1]'), ub=tools.querySelector('[data-k=uw]');
    zb.forEach(function(b){b.hidden=true}); ub.hidden=true; kc.zr=null; kc.uw=null;
    kc.ev=caps&&caps.exposureCompensation?caps.exposureCompensation:null; tools.querySelectorAll('[data-k="ev-"],[data-k="ev+"]').forEach(function(b){ b.hidden=!kc.ev });
    if(caps&&caps.zoom&&caps.zoom.min<1){ kc.zr=caps.zoom; zb.forEach(function(b){b.hidden=false}); return }
    if(navigator.mediaDevices&&navigator.mediaDevices.enumerateDevices) navigator.mediaDevices.enumerateDevices().then(function(ds){
      var cur=t&&t.getSettings&&t.getSettings().deviceId;
      var uw=ds.filter(function(d){ return d.kind==="videoinput"&&d.deviceId!==cur&&/ultra|weitwinkel|0[,.]5|wide/i.test(d.label)&&!/front|vorder|user/i.test(d.label) })[0];
      if(uw){ kc.uw=uw.deviceId; ub.hidden=false }
    }).catch(function(){});
  }
  function setZoom(v){ var t=track(); if(!t) return; v=Math.max(kc.zr.min,Math.min(kc.zr.max,v)); t.applyConstraints({advanced:[{zoom:v}]}).catch(function(){ toast("Weitwinkel wird von diesem Gerät im Browser nicht angeboten.") }) }
  function useUw(){
    if(!kc.uw) return;
    navigator.mediaDevices.getUserMedia({video:{deviceId:{exact:kc.uw},width:{ideal:4096},height:{ideal:2160}},audio:false}).then(function(s){
      if(live.stream) live.stream.getTracks().forEach(function(t){t.stop()});
      live.stream=s; $("liveVideo").srcObject=s; var pl=$("liveVideo").play(); if(pl&&pl.catch) pl.catch(function(){});
      tools.querySelector('[data-k=uw]').hidden=true;
    }).catch(function(){ toast("Die Weitwinkel-Kamera lässt sich nicht öffnen.") });
  }
  tools.addEventListener("click",function(e){
    var b=e.target.closest("[data-k]"); if(!b) return; var k=b.getAttribute("data-k");
    if(k==="auto"){ kc.auto=!kc.auto; kc.since=0; store.set("bf_kauto",kc.auto?"1":"0"); paint(); toast(kc.auto?"Auto-Auslösung an: Gerät ruhig und im Lot halten, dann löst es nach 0,7 s selbst aus. Für das nächste Foto kurz aus dem Lot schwenken.":"Auto-Auslösung aus.") }
    else if(k==="grid"){ kc.grid=!kc.grid; store.set("bf_kgrid",kc.grid?"1":"0"); paint() }
    else if(k==="lvl"){ kc.lvl=!kc.lvl; store.set("bf_klvl",kc.lvl?"1":"0"); paint() }
    else if(k==="exp"){ kc.exp=!kc.exp; store.set("bf_kexp",kc.exp?"1":"0"); paint(); toast(kc.exp?"Belichtung auto: dunkle Fotos werden beim Speichern aufgehellt.":"Belichtung auto aus: Foto bleibt unverändert.") }
    else if((k==="ev-"||k==="ev+")&&kc.ev&&track()){ var t=track(), cur=(t.getSettings&&t.getSettings().exposureCompensation)||0, st=kc.ev.step||0.5, nv=Math.max(kc.ev.min,Math.min(kc.ev.max,cur+(k==="ev+"?1:-1)*st)); t.applyConstraints({advanced:[{exposureCompensation:nv}]}).then(function(){ toast("Belichtung "+(nv>0?"+":"")+nv.toFixed(1).replace(".",",")+" EV") }).catch(function(){}) }
    else if(k==="z05"&&kc.zr) setZoom(kc.zr.min);
    else if(k==="z1"&&kc.zr) setZoom(1);
    else if(k==="uw") useUw();
  });
  new MutationObserver(function(){
    var show=!L.hidden;
    if(show&&!kc.on){ kc.on=true; paint(); startOri(); setTimeout(zoomInit,400); kc.iv=setInterval(function(){ if(kc.ang) draw() },120) }
    else if(!show&&kc.on){ kc.on=false; stopOri(); clearInterval(kc.iv); window.kamTilt=null; $("shutter").classList.remove("lvl") }
  }).observe(L,{attributes:true,attributeFilter:["hidden"]});
})();

/* Belichtung verbessern: Tonwerte spreizen (1 %/99 %) und Schatten aufhellen, nur wenn das Foto zu dunkel oder flau ist */
function kamEnhance(c){
  try{
    if(store.get("bf_kexp","1")==="0") return;
    var w=c.width, h=c.height, sm=document.createElement("canvas"), sc=Math.min(1,160/Math.max(w,h)); sm.width=Math.max(8,Math.round(w*sc)); sm.height=Math.max(8,Math.round(h*sc));
    sm.getContext("2d").drawImage(c,0,0,sm.width,sm.height); var d=sm.getContext("2d").getImageData(0,0,sm.width,sm.height).data, hist=new Uint32Array(256), n=0, sum=0;
    for(var i=0;i<d.length;i+=4){ var y=(d[i]*54+d[i+1]*183+d[i+2]*19)>>8; hist[y]++; n++; sum+=y }
    var lo=0,hi=255,acc=0; for(var a=0;a<256;a++){ acc+=hist[a]; if(acc>=n*0.01){ lo=a; break } } acc=0; for(var b=255;b>=0;b--){ acc+=hist[b]; if(acc>=n*0.01){ hi=b; break } }
    var mean=sum/n/255, gam=1;
    if(mean<0.42) gam=Math.max(0.62,Math.log(0.46)/Math.log(Math.max(0.05,mean)));    // zu dunkel: Mitten und Schatten anheben
    if(hi-lo<60){ lo=Math.max(0,lo-10); hi=Math.min(255,hi+10) }
    if(lo<4&&hi>251&&gam===1) return;                                                  // schon gut belichtet
    var lut=new Uint8ClampedArray(256); for(var v=0;v<256;v++){ var t=Math.max(0,Math.min(1,(v-lo)/Math.max(30,hi-lo))); lut[v]=Math.round(255*Math.pow(t,gam)) }
    var x=c.getContext("2d"), im=x.getImageData(0,0,w,h), p=im.data; for(var j=0;j<p.length;j+=4){ p[j]=lut[p[j]]; p[j+1]=lut[p[j+1]]; p[j+2]=lut[p[j+2]] } x.putImageData(im,0,0);
  }catch(e){}
}
