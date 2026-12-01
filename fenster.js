/* BauLog: Fensterfront in Segmente einteilen. Jedes Segment hat eigene Breite, Art (fest, Dreh, Kipp, Dreh-Kipp, Doppelflügel), Bandseite und Bezeichnung. Die Summe der Segmente entspricht immer der Fensterbreite. */
(function(){
  "use strict";
  var ART=[["fix","Fest"],["dreh","Dreh"],["kipp","Kipp"],["dk","Dreh-Kipp"],["doppel","Doppel"]];
  window.fnSegs=function(o){
    if(!o.seg||!o.seg.length) return [{w:o.w,k:o.wmode||"fix",h:o.hinge}];
    var sum=0; o.seg.forEach(function(s){ sum+=s.w||0 }); var k=sum>0?o.w/sum:1;
    return o.seg.map(function(s){ return {w:(s.w||0)*k,k:s.k||"fix",h:s.h,n:s.n} });
  };
  function win(){ if(!window.fv||!fv.f||fv.selO==null) return null; var o=fvO(fv.selO); return o&&o.type==="window"?o:null }
  function inp(id,v,wd,ph){ return '<input type="text" id="'+id+'" inputmode="decimal" value="'+v+'" style="width:'+wd+'px;min-height:34px;font-size:16px"'+(ph?' placeholder="'+ph+'"':'')+'>' }
  function html(o){
    var segs=o.seg||[],h='<div class="edhelp"><b>Fensterfront in Segmente</b> · Pfosten teilen das Fenster; jedes Segment hat eigene Breite, Art und Bezeichnung. Summe = '+fvFmt(o.w)+' mm.</div>';
    h+='<div class="row"><label class="snap">Anzahl Segmente '+inp("fnN",segs.length||2,52)+'</label><button type="button" data-a="fnSplit">Gleich breit einteilen</button>'+(segs.length?'<button type="button" data-a="fnAdd">+ Segment</button><button type="button" data-a="fnOff">Segmente entfernen</button>':'')+'</div>';
    if(segs.length){
      var sum=0; segs.forEach(function(s){ sum+=s.w });
      segs.forEach(function(s,i){
        h+='<div class="row"><b style="min-width:26px">'+(i+1)+'</b><label class="snap">Breite '+inp("fnW"+i,fvFmt(s.w),74)+'</label><label class="snap"><select id="fnK'+i+'">'+ART.map(function(a){ return '<option value="'+a[0]+'"'+((s.k||"fix")===a[0]?' selected':'')+'>'+a[1]+'</option>' }).join("")+'</select></label>'+((s.k==="dreh"||s.k==="dk")?'<label class="snap"><select id="fnH'+i+'"><option value="l"'+((s.h||o.hinge||"l")==="l"?' selected':'')+'>Band links</option><option value="r"'+((s.h||o.hinge)==="r"?' selected':'')+'>Band rechts</option></select></label>':'')+'<label class="snap">Name '+inp("fnB"+i,esc(s.n||""),70,"F"+(i+1))+'</label></div>';
      });
      h+='<div class="help" style="margin:0">Summe der Segmente: '+fvFmt(sum)+' mm'+(Math.abs(sum-o.w)>1?' (wird auf '+fvFmt(o.w)+' mm angepasst)':'')+'.</div>';
    }
    return h;
  }
  var _ph=window.fvPanelHtml;
  window.fvPanelHtml=function(){
    var h=_ph.apply(this,arguments);
    if(window.fv&&fv.f&&fv.mode==="sel"&&!fv.panel){ var o=win(); if(o){ var ex=html(o); h=h.indexOf('<div class="help" id="fvMsg"')>=0?h.replace('<div class="help" id="fvMsg"',ex+'<div class="help" id="fvMsg"'):h+ex } }
    return h;
  };
  function redraw(){ fvTouch(); fvRenderPanel(); fvDraw() }
  function equal(o,n){ n=Math.max(2,Math.min(12,n|0)); var w=Math.floor(o.w/n/10)*10,a=[]; for(var i=0;i<n;i++) a.push({w:i===n-1?o.w-w*(n-1):w,k:(o.wmode||"fix"),h:o.hinge,n:"F"+(i+1)}); o.seg=a }
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("#fvPanel [data-a^=fn]"); if(!b) return; var o=win(); if(!o) return; var a=b.getAttribute("data-a");
    if(a==="fnSplit"){ var n=parseInt((document.getElementById("fnN")||{}).value,10)||2; fvPush(); equal(o,n); redraw() }
    else if(a==="fnAdd"){ fvPush(); var sg=o.seg,last=sg[sg.length-1],half=Math.floor(last.w/2/10)*10; if(half<100) return; last.w-=half; sg.push({w:half,k:last.k,h:last.h,n:"F"+(sg.length+1)}); redraw() }
    else if(a==="fnOff"){ fvPush(); delete o.seg; redraw() }
  });
  document.addEventListener("change",function(e){
    var t=e.target,m=t&&/^fn([WKHB])(\d+)$/.exec(t.id||""); if(!m) return; var o=win(); if(!o||!o.seg) return; var i=+m[2],s=o.seg[i]; if(!s) return; fvPush();
    if(m[1]==="K") s.k=t.value; else if(m[1]==="H") s.h=t.value; else if(m[1]==="B") s.n=t.value.trim().slice(0,8);
    else { var v=parseFloat(String(t.value).replace(",",".")); if(isFinite(v)&&v>=100){ var j=i<o.seg.length-1?i+1:i-1; if(j>=0){ var d=v-s.w,nj=o.seg[j].w-d; if(nj>=100){ s.w=Math.round(v); o.seg[j].w=Math.round(nj) } } } }
    redraw();
  });
})();
