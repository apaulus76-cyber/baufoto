/* BauLog: Ständerwände. Trockenbau (CW/UW mit Beplankung und Dämmung) und Holzbau (Ständer mit Beplankung) als maßstäblicher Aufbau in der Draufsicht (Schnitt): Beplankungslagen, Dämmung, Ständer im Achsabstand und Aufbau-Beschriftung an der Wand. Die Wanddicke ergibt sich aus dem Aufbau. */
(function(){
  "use strict";
  var GKB=12.5,OSB=15;
  function innen(sw){ return sw.k==="tb"?[{m:"gkb",t:GKB}].concat(sw.lg===2?[{m:"gkb",t:GKB}]:[]):(sw.bi==="osb"?[{m:"osb",t:OSB}]:sw.bi==="gkb2"?[{m:"gkb",t:GKB},{m:"gkb",t:GKB}]:[{m:"gkb",t:GKB}]) }
  function aussen(sw){ return sw.k==="tb"?innen(sw):(sw.ba==="osb"?[{m:"osb",t:OSB}]:sw.ba==="none"?[]:innen(sw)) }
  function core(sw){ return sw.k==="tb"?(sw.pf||75):(sw.sd||120) }
  window.swThick=function(sw){ var s=0; innen(sw).forEach(function(l){s+=l.t}); aussen(sw).forEach(function(l){s+=l.t}); return Math.round((s+core(sw))*10)/10 };
  function txt(sw){
    function bp(a){ if(!a.length) return "ohne"; var m=a[0].m==="osb"?"OSB "+OSB:"GKB "+GKB; return (a.length>1?a.length+"×":"")+m }
    if(sw.k==="tb") return "Trockenbau CW/UW "+(sw.pf||75)+" · e="+(sw.ac||625)+" · "+(sw.lg===2?"2×":"1×")+"GKB 12,5 beidseitig"+(sw.dm?" · Dämmung":"");
    return "Holzständer "+(sw.sb||60)+"/"+(sw.sd||120)+" · e="+(sw.ac||625)+" · innen "+bp(innen(sw))+", außen "+bp(aussen(sw))+(sw.dm?" · Dämmung":"");
  }
  window.swText=txt;
  /* Hindernisse entlang der Wand (mm ab Wandanfang): Türen, Fenster, Durchbrüche, Waschbecken und andere wandhängende Objekte mit Maßen */
  function obstacles(f,w,Lmm,ux,uy,a0){
    var out=[],tw=w.t||100;
    (f.objs||[]).forEach(function(ob){
      var t=fvT(ob.type)||{}; if(ob.hd) return;
      if(t.wall&&ob.wall===w.id&&ob.type!=="shutter"){ out.push({u0:ob.pos,u1:ob.pos+ob.w,k:"op"}); return }
      var wall=(t.mb==="basin"||t.mb==="sink"||(t.sym&&t.mount==="wall"&&(t.w||ob.w)&&(t.d||ob.d)));
      if(!wall||t.wall) return; var W=ob.w||t.w,D=ob.d||t.d; if(!W||!D) return;
      var r=(ob.rot||0)*Math.PI/180,c=Math.cos(r),sn=Math.sin(r),u0=1e9,u1=-1e9,vmin=1e9,vmax=-1e9;
      [[-W/2,-D/2],[W/2,-D/2],[W/2,D/2],[-W/2,D/2]].forEach(function(q){ var px=ob.x+q[0]*c-q[1]*sn,py=ob.y+q[0]*sn+q[1]*c,dx=px-a0.x,dy=py-a0.y,u=dx*ux+dy*uy,v=-dx*uy+dy*ux; u0=Math.min(u0,u);u1=Math.max(u1,u);vmin=Math.min(vmin,v);vmax=Math.max(vmax,v) });
      if(u1<0||u0>Lmm) return; if(vmin>tw/2+250||vmax<-tw/2-250) return; /* nicht an dieser Wand */
      out.push({u0:Math.max(0,u0),u1:Math.min(Lmm,u1),k:"ob"});
    });
    return out;
  }
  function studPos(sw,Lmm,obs,hw){
    var ac=sw.ac||625,base=[]; for(var u=0;u<Lmm-1;u+=ac) base.push(u); base.push(Lmm);
    var res=base.map(function(u){ return {u:Math.max(hw,Math.min(Lmm-hw,u)),m:false} });
    if(sw.au===0||!obs.length) return res;
    res=res.map(function(p){ var q=p; obs.forEach(function(ob){ if(q.u>ob.u0-hw&&q.u<ob.u1+hw){ var l=ob.u0-hw,r=ob.u1+hw,np=(q.u-l<r-q.u)?l:r; if(np>=hw&&np<=Lmm-hw) q={u:np,m:true,d:(np===l?-1:1)}; } }); return q });
    obs.forEach(function(ob){ [ob.u0-hw,ob.u1+hw].forEach(function(e){ if(e>=hw&&e<=Lmm-hw&&!res.some(function(p){ return Math.abs(p.u-e)<2*hw+20 })) res.push({u:e,m:true,d:(e===ob.u0-hw?-1:1)}) }) });
    /* Ständer, die dennoch im Hindernis liegen, entfallen; zu dicht beieinander liegende werden zusammengefasst */
    res=res.filter(function(p){ return !obs.some(function(ob){ return p.u>ob.u0-hw+1&&p.u<ob.u1+hw-1 }) });
    res.sort(function(a,b){ return a.u-b.u }); var out=[]; res.forEach(function(p){ if(!out.length||p.u-out[out.length-1].u>=2*hw+20) out.push(p); else if(p.m&&!out[out.length-1].m&&false) out[out.length-1]=p });
    return out;
  }
  window.swPaint=function(x,P,s,o,rms,f){
    var any=f.walls.some(function(w){ return w.sw&&!w.kind&&!w.arc&&w.t }); if(!any) return;
    var polys=fvWallPolys(f,P,s,rms);
    f.walls.forEach(function(w){
      var sw=w.sw,q=polys[w.id]; if(!sw||w.kind||w.arc||!w.t||!q) return;
      var a=P(fvN(w.a)),c=P(fvN(w.b)),L=Math.hypot(c.x-a.x,c.y-a.y)||1,ux=(c.x-a.x)/L,uy=(c.y-a.y)/L,nx=-uy,ny=ux,t=w.t*s,ins=fvWallInner(w,rms)||1,rf=w.ref||"i",off=rf==="i"?-ins*t/2:rf==="o"?ins*t/2:0;
      var Lmm=L/s; function Pt(u,v){ return {x:a.x+ux*u*s+nx*v*s,y:a.y+uy*u*s+ny*v*s} } /* u,v in mm, v quer zur Wand */
      var vin=(off/s)+ins*w.t/2,vot=(off/s)-ins*w.t/2; /* innere und äußere Fläche */
      var inl=innen(sw),aul=aussen(sw);
      x.save(); x.beginPath(); x.moveTo(q[0].x,q[0].y); x.lineTo(q[1].x,q[1].y); x.lineTo(q[2].x,q[2].y); x.lineTo(q[3].x,q[3].y); x.closePath(); x.clip();
      x.fillStyle="#fff"; x.fillRect(Math.min(a.x,c.x)-t-20,Math.min(a.y,c.y)-t-20,Math.abs(c.x-a.x)+2*t+40,Math.abs(c.y-a.y)+2*t+40);
      function band(v1,v2,fill){ var p1=Pt(-t/s*2,v1),p2=Pt(Lmm+t/s*2,v1),p3=Pt(Lmm+t/s*2,v2),p4=Pt(-t/s*2,v2); x.beginPath(); x.moveTo(p1.x,p1.y); x.lineTo(p2.x,p2.y); x.lineTo(p3.x,p3.y); x.lineTo(p4.x,p4.y); x.closePath(); x.fillStyle=fill; x.fill(); x.stroke() }
      function seg(u1,v1,u2,v2){ var p=Pt(u1,v1),r=Pt(u2,v2); x.beginPath(); x.moveTo(p.x,p.y); x.lineTo(r.x,r.y); x.stroke() }
      x.lineWidth=Math.max(0.8,s*0.9); x.strokeStyle="#44546a";
      var v=vin,ccol=function(m){ return m==="osb"?"#e0bd7a":"#eef0f3" };
      inl.forEach(function(l){ band(v,v-ins*l.t,ccol(l.m)); v-=ins*l.t });
      var cin=v; var cot=vot; aul.forEach(function(l){ band(cot,cot+ins*l.t,ccol(l.m)); cot+=ins*l.t });
      /* Hohlraum */
      var cv1=cin,cv2=cot; if(sw.dm){ band(cv1,cv2,"#fff3b8"); x.save(); x.strokeStyle="#c9a800"; x.lineWidth=Math.max(0.6,s*0.5); var step=60,k=0; for(var u=-step;u<Lmm+step;u+=step){ seg(u,cv1,u+step/2,cv2); seg(u+step/2,cv2,u+step,cv1); k++ } x.restore() } else band(cv1,cv2,"#fff");
      /* Ständer im Achsabstand */
      var hw0=sw.k==="tb"?25:(sw.sb||60)/2,obs=obstacles(f,w,Lmm,ux,uy,fvN(w.a)),pos=studPos(sw,Lmm,obs,hw0),moved=0;
      pos.forEach(function(p,i){
        var uu=p.u,dir=p.d||((i===pos.length-1&&pos.length>1)?-1:1); if(p.m) moved++;
        if(sw.k==="tb"){ x.strokeStyle=p.m?"#d9622b":"#2f3f5c"; x.lineWidth=Math.max(1.2,s*1.6); seg(uu,cv1,uu,cv2); seg(uu,cv1,uu+dir*48,cv1); seg(uu,cv2,uu+dir*48,cv2) }
        else { var p1=Pt(uu-hw0,cv1),p2=Pt(uu+hw0,cv1),p3=Pt(uu+hw0,cv2),p4=Pt(uu-hw0,cv2); x.beginPath(); x.moveTo(p1.x,p1.y); x.lineTo(p2.x,p2.y); x.lineTo(p3.x,p3.y); x.lineTo(p4.x,p4.y); x.closePath(); x.fillStyle=p.m?"#f4b183":"#e8c98f"; x.fill(); x.strokeStyle=p.m?"#c25b1c":"#8a6a2f"; x.lineWidth=Math.max(1,s*1.2); x.stroke() }
      });
      w._swMoved=moved;
      x.restore();
      /* Beschriftung außen an der Wand */
      if(L>170&&t>5){ var fs=Math.max(9,Math.min(13,t*0.5+6)),m=Pt(Lmm/2,vot-ins*(10/s)),ang=Math.atan2(uy,ux); if(ang>Math.PI/2||ang<-Math.PI/2) ang+=Math.PI;
        x.save(); x.translate(m.x,m.y); x.rotate(ang); x.font="600 "+fs+"px system-ui,Arial,sans-serif"; x.textAlign="center"; var ox=-ins*nx,oy=-ins*ny; x.textBaseline=(Math.sin(ang)*ox-Math.cos(ang)*oy)>0?"bottom":"top"; x.lineWidth=3; x.strokeStyle="rgba(255,255,255,.92)"; x.fillStyle="#2f3f5c"; var tx=txt(sw)+(w._swMoved?" · "+w._swMoved+" Ständer versetzt":""); x.strokeText(tx,0,0); x.fillText(tx,0,0); x.restore() }
    });
  };
  /* ---------- Bedienfeld ---------- */
  var draft=null;
  function wsel(){ if(!window.fv||!fv.f||fv.sel==null) return null; var w=fvW(fv.sel); return w&&!w.kind&&!w.arc?w:null }
  function sel(id,opts,cur){ return '<select id="'+id+'">'+opts.map(function(q){ return '<option value="'+q[0]+'"'+(String(cur)===String(q[0])?' selected':'')+'>'+q[1]+'</option>' }).join("")+'</select>' }
  function html(w){
    var sw=(draft&&draft.id===w.id)?draft.d:(w.sw||{k:""}),k=sw.k||"";
    var h='<div class="edhelp"><b>Ständerwand-Aufbau</b> · Schnitt durch die Wand im Maßstab: Beplankung, Dämmung, Ständer im Achsabstand. Die Wanddicke ergibt sich aus dem Aufbau.</div><div class="row"><label class="snap">Aufbau '+sel("swK",[["","kein (Vollwand)"],["tb","Trockenbau CW/UW"],["holz","Holzbau (Ständer)"]],k)+'</label>';
    if(k==="tb") h+='<label class="snap">Profil '+sel("swPf",[[50,"CW/UW 50"],[75,"CW/UW 75"],[100,"CW/UW 100"]],sw.pf||75)+'</label><label class="snap">Achsabstand '+sel("swAc",[[625,"625 mm"],[417,"417 mm"],[312,"312 mm"]],sw.ac||625)+'</label><label class="snap">Beplankung je Seite '+sel("swLg",[[1,"1× GKB 12,5"],[2,"2× GKB 12,5"]],sw.lg||1)+'</label>';
    if(k==="holz") h+='<label class="snap">Ständer Breite <input type="text" id="swSb" inputmode="numeric" value="'+(sw.sb||60)+'" style="width:58px;min-height:34px;font-size:16px"></label><label class="snap">Tiefe '+sel("swSd",[[100,"100"],[120,"120"],[140,"140"],[160,"160"],[180,"180"]],sw.sd||120)+'</label><label class="snap">Achsabstand '+sel("swAc",[[625,"625 mm"],[500,"500 mm"],[417,"417 mm"]],sw.ac||625)+'</label><label class="snap">Innen '+sel("swBi",[["gkb","1× GKB 12,5"],["gkb2","2× GKB 12,5"],["osb","OSB 15"]],sw.bi||"gkb")+'</label><label class="snap">Außen '+sel("swBa",[["same","wie innen"],["osb","OSB 15"],["none","ohne"]],sw.ba||"same")+'</label>';
    if(k) h+='<label class="snap"><input type="checkbox" id="swAu"'+(sw.au===0?'':' checked')+'> Ständer an Öffnungen und Waschbecken ausrichten</label><label class="snap"><input type="checkbox" id="swDm"'+(sw.dm?' checked':'')+'> Dämmung</label>';
    h+='</div>';
    if(k){ var sc={k:k,pf:+sw.pf||75,ac:+sw.ac||625,lg:+sw.lg||1,sb:+sw.sb||60,sd:+sw.sd||120,bi:sw.bi||"gkb",ba:sw.ba||"same",dm:sw.dm}; h+='<div class="row"><span class="help" style="margin:0">'+esc(txt(sc))+' → Wanddicke <b>'+fvFmt(swThick(sc))+' mm</b></span><button type="button" class="primary" data-a="swOk">Aufbau übernehmen</button>'+(w.sw?'<button type="button" data-a="swOff">Aufbau entfernen</button>':'')+'</div>' }
    return h;
  }
  var _ph=window.fvPanelHtml;
  window.fvPanelHtml=function(){
    var h=_ph.apply(this,arguments);
    if(window.fv&&fv.f&&fv.mode==="sel"&&!fv.panel){ var w=wsel(); if(w){ var ex=html(w); h=h.indexOf('<div class="help" id="fvMsg"')>=0?h.replace('<div class="help" id="fvMsg"',ex+'<div class="help" id="fvMsg"'):h+ex } }
    return h;
  };
    function readDraft(){
    var g=function(i){ return document.getElementById(i) },d={k:(g("swK")||{}).value||""};
    if(g("swPf")) d.pf=+g("swPf").value; if(g("swAc")) d.ac=+g("swAc").value; if(g("swLg")) d.lg=+g("swLg").value; if(g("swSb")){ var b=parseFloat(String(g("swSb").value).replace(",",".")); d.sb=isFinite(b)&&b>=20&&b<=300?b:60 }
    if(g("swSd")) d.sd=+g("swSd").value; if(g("swBi")) d.bi=g("swBi").value; if(g("swBa")) d.ba=g("swBa").value; d.dm=g("swDm")?(g("swDm").checked?1:0):0; d.au=g("swAu")?(g("swAu").checked?1:0):1; return d;
  }
  document.addEventListener("change",function(e){
    var t=e.target; if(!t||!/^sw[A-Za-z]+$/.test(t.id||"")||!window.fv||!fv.f) return; var w=wsel(); if(!w) return;
    draft={id:w.id,d:readDraft()}; fvRenderPanel();
  });
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("#fvPanel [data-a=swOk],#fvPanel [data-a=swOff]"); if(!b||!fv.f) return; var w=wsel(); if(!w) return;
    if(b.getAttribute("data-a")==="swOff"){ fvPush(); delete w.sw; draft=null; fvTouch(); fvRenderPanel(); fvDraw(); return }
    var d=readDraft(); if(!d.k) return; fvPush(); draft=null; w.sw=d; w.t=swThick(d); w.mat=d.k==="tb"?"tb":"holz"; if(!w.ref) w.ref="i"; fvTouch(); fvRenderPanel(); fvDraw(); fvMsg("Ständerwand übernommen, Wanddicke "+fvFmt(w.t)+" mm.","ok");
  });
})();
