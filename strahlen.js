/* BauLog: Strahlenschutz-Zonen. Pro Röntgengerät: Kontrollbereich und Überwachungsbereich als Kreis um das Gerät, Bedienerposition mit Abstandsangabe. Radien und Mindestabstand trägt der Anwender ein (Richtwerte, mit Strahlenschutzverantwortlichem bzw. Genehmigung abstimmen). */
(function(){
  "use strict";
  function isXr(o){ var t=fvT(o.type)||{}; return t.fx==="devl"||!!o.dev }
  function sz(o,mk){ if(!o.sz&&mk) o.sz={on:0,kr:1500,ur:3000,ko:1,uo:0,ba:2000,bd:null}; return o.sz }
  function bdWorld(o){ var z=o.sz; if(!z||!z.bd) return null; var r=(o.rot||0)*Math.PI/180; return {x:o.x+z.bd.x*Math.cos(r)-z.bd.y*Math.sin(r),y:o.y+z.bd.x*Math.sin(r)+z.bd.y*Math.cos(r)} }
  function num(v){ v=String(v).replace(",",".").trim(); var n=parseFloat(v); return isFinite(n)?n:null }
  function html(o){
    var z=sz(o,false)||{on:0,kr:1500,ur:3000,ko:1,uo:0,ba:2000,bd:null},d=null,bw=bdWorld(o); if(bw) d=Math.hypot(bw.x-o.x,bw.y-o.y);
    var h='<div class="edhelp"><b>Strahlenschutz-Zonen</b> · Kreise um das Gerät und Bedienerposition. Werte sind Richtwerte zum Eintragen, nicht aus den Herstellerunterlagen: bitte mit dem Strahlenschutzverantwortlichen abstimmen.</div>';
    h+='<div class="row"><label class="snap"><input type="checkbox" id="szOn"'+(z.on?' checked':'')+'> Zonen zeigen</label><label class="snap"><input type="checkbox" id="szKo"'+(z.ko?' checked':'')+'> Kontrollbereich</label><label class="snap"><input type="checkbox" id="szUo"'+(z.uo?' checked':'')+'> Überwachungsbereich</label></div>';
    h+='<div class="row"><label class="snap">Radius Kontrollbereich (mm) <input type="text" id="szKr" inputmode="numeric" value="'+z.kr+'" style="width:84px;min-height:36px;font-size:16px"></label><label class="snap">Radius Überwachungsbereich (mm) <input type="text" id="szUr" inputmode="numeric" value="'+z.ur+'" style="width:84px;min-height:36px;font-size:16px"></label><label class="snap">Mindestabstand Bediener (mm) <input type="text" id="szBa" inputmode="numeric" value="'+z.ba+'" style="width:84px;min-height:36px;font-size:16px"></label></div>';
    h+='<div class="row"><button type="button" data-a="szBd">Bedienerposition setzen</button>'+(z.bd?'<button type="button" data-a="szBdDel">Position entfernen</button><span class="help" style="margin:0">Abstand Bediener–Gerät: <b style="color:'+(d<z.ba?"#b00020":"#0b7a43")+'">'+fvFmt(d)+' mm</b>'+(d<z.ba?' (Mindestabstand unterschritten)':'')+'</span>':'<span class="help" style="margin:0">Noch keine Position gesetzt.</span>')+'</div>';
    return h;
  }
  window.szTool={
    panel:function(){ return '<div class="edhelp"><b>Bedienerposition:</b> Tippe auf die Stelle im Plan, an der das Personal beim Auslösen steht.</div><div class="row"><button type="button" data-a="szEnd">Abbrechen</button></div><div class="help" id="fvMsg"></div>' },
    tap:function(w){ var o=fvO(zx.tmp&&zx.tmp.o); if(o){ fvPush(); var z=sz(o,true),r=-(o.rot||0)*Math.PI/180,dx=w.x-o.x,dy=w.y-o.y; z.bd={x:Math.round(dx*Math.cos(r)-dy*Math.sin(r)),y:Math.round(dx*Math.sin(r)+dy*Math.cos(r))}; z.on=1; fvTouch() } zxEndTool(o&&o.id) }
  };
  var _ph=window.fvPanelHtml;
  window.fvPanelHtml=function(){
    var h=_ph.apply(this,arguments);
    if(window.fv&&fv.f&&fv.mode==="sel"&&!fv.panel&&fv.selO!=null){ var o=fvO(fv.selO); if(o&&isXr(o)&&!fvT(o.type).wall){ var ex=html(o); h=h.indexOf('<div class="help" id="fvMsg"')>=0?h.replace('<div class="help" id="fvMsg"',ex+'<div class="help" id="fvMsg"'):h+ex } }
    return h;
  };
  document.addEventListener("change",function(e){
    var t=e.target; if(!t||!/^sz(On|Ko|Uo|Kr|Ur|Ba)$/.test(t.id||"")||!window.fv||!fv.f) return; var o=fvO(fv.selO); if(!o) return; fvPush(); var z=sz(o,true);
    if(t.id==="szOn") z.on=t.checked?1:0; else if(t.id==="szKo") z.ko=t.checked?1:0; else if(t.id==="szUo") z.uo=t.checked?1:0;
    else { var n=num(t.value); if(n!==null&&n>=0&&n<=20000){ z[{szKr:"kr",szUr:"ur",szBa:"ba"}[t.id]]=Math.round(n) } }
    fvTouch(); fvRenderPanel(); fvDraw();
  });
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("#fvPanel [data-a^=sz]"); if(!b||!fv.f) return; var a=b.getAttribute("data-a");
    if(a==="szBd"){ cur=fv.selO; zxTool("szbd",fv.selO) } else if(a==="szEnd"){ zxEndTool(cur) } else if(a==="szBdDel"){ var o=fvO(fv.selO); if(o&&o.sz){ fvPush(); o.sz.bd=null; fvTouch(); fvRenderPanel(); fvDraw() } }
  });
  var cur=null;
  var _pp=window.fvPaintPlan;
  window.fvPaintPlan=function(x,view,W,H,o){
    _pp.apply(this,arguments);
    if(!window.fv||!fv.f) return; var s=view.s,P=function(p){return {x:p.x*s+view.tx,y:p.y*s+view.ty}},fs=o&&o.fs||13;
    (fv.f.objs||[]).forEach(function(ob){
      var z=ob.sz; if(!z||!z.on||ob.hd||!fvObjShown(ob,fv.f)) return; var c=P(ob);
      function ring(r,col,lab){ if(!r) return; x.save(); x.fillStyle=col[0]; x.strokeStyle=col[1]; x.lineWidth=Math.max(1.5,fs*0.14); x.setLineDash([fs*0.9,fs*0.5]); x.beginPath(); x.arc(c.x,c.y,r*s,0,Math.PI*2); x.fill(); x.stroke(); x.setLineDash([]);
        x.font="700 "+fs*0.9+"px system-ui,Arial,sans-serif"; x.textAlign="center"; x.textBaseline="bottom"; var tx=lab+" r "+fvFmt(r)+" mm"; x.lineWidth=3; x.strokeStyle="rgba(255,255,255,.95)"; x.strokeText(tx,c.x,c.y-r*s-2); x.fillStyle=col[1]; x.fillText(tx,c.x,c.y-r*s-2); x.restore() }
      if(z.uo) ring(z.ur,["rgba(255,160,0,.08)","#e08600"],"Überwachungsbereich");
      if(z.ko) ring(z.kr,["rgba(213,0,0,.10)","#d50000"],"Kontrollbereich");
      var bw=bdWorld(ob); if(bw){ var p=P(bw),d=Math.hypot(bw.x-ob.x,bw.y-ob.y),bad=d<z.ba,col=bad?"#d50000":"#0b7a43";
        x.save(); x.strokeStyle=col; x.fillStyle=col; x.lineWidth=Math.max(1.5,fs*0.12); x.setLineDash([6,4]); x.beginPath(); x.moveTo(c.x,c.y); x.lineTo(p.x,p.y); x.stroke(); x.setLineDash([]);
        x.beginPath(); x.arc(p.x,p.y,fs*0.8,0,7); x.fill(); x.fillStyle="#fff"; x.font="700 "+fs*0.85+"px system-ui,Arial,sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.fillText("B",p.x,p.y+1);
        var mx=(c.x+p.x)/2,my=(c.y+p.y)/2,tx=fvFmt(d),tw=x.measureText(tx).width+fs*0.8; x.fillStyle="rgba(255,255,255,.95)"; x.fillRect(mx-tw/2,my-fs*0.7,tw,fs*1.4); x.strokeRect(mx-tw/2,my-fs*0.7,tw,fs*1.4); x.fillStyle=col; x.fillText(tx,mx,my); x.restore() }
    });
  };
})();
