/* Objekt-Katalog als Symbolkacheln: Suche, Gruppen, zuletzt verwendet. Platzieren/Zeichnen bleibt unverändert (data-a otype/orun/topDraw). */
(function(){
  var prev=window.fvPanelHtml, IC={}, REC="bf_objrec";
  function esc2(s){ return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;") }
  function colOf(t){ return (window.FV_CATC&&FV_CATC[t.cat])||"#455a64" }
  function mkCanvas(){ var c=document.createElement("canvas"); c.width=c.height=128; var x=c.getContext("2d"); x.scale(2,2); return {c:c,x:x} }
  function wallIcon(k,t,x,col){
    x.lineWidth=2.2; x.strokeStyle="#1f2a37"; x.fillStyle="#fff"; x.lineCap="round";
    x.beginPath(); x.moveTo(4,44); x.lineTo(60,44); x.stroke();
    if(k==="door"){ x.clearRect(14,40,36,8); x.beginPath(); x.moveTo(14,44); x.lineTo(14,16); x.stroke(); x.lineWidth=1.2; x.beginPath(); x.arc(14,44,28,-Math.PI/2,0); x.stroke() }
    else if(k==="window"){ x.clearRect(14,40,36,8); x.strokeRect(14,41,36,6); x.beginPath(); x.moveTo(32,41); x.lineTo(32,47); x.stroke() }
    else if(k==="hole"){ x.clearRect(18,36,28,16); x.setLineDash([4,3]); x.strokeRect(18,38,28,12); x.setLineDash([]) }
    else { x.strokeStyle=col; x.strokeRect(16,32,32,12); x.beginPath(); x.moveTo(16,32); x.lineTo(48,44); x.stroke() }
  }
  function icon(k){
    if(IC[k]) return IC[k];
    var t=fvT(k),cv=mkCanvas(),x=cv.x,col=colOf(t),url="";
    x.strokeText=function(tx){ x._lt=tx };
    x.fillText=function(tx,a,b){ if(x._lt!=null&&tx===x._lt) return; CanvasRenderingContext2D.prototype.fillText.call(x,tx,a,b) };   /* Höhenlabel nicht in die Kachel zeichnen */
    try{
      if(t.wall) wallIcon(k,t,x,col);
      else if(t.w||t.mb||(!t.g&&t.d)){
        var w=t.w||t.d||600,d=t.d||t.h||w,s=Math.min(46/w,40/d),o={id:-1,type:k,x:0,y:0,rot:0,w:w,d:d,h:t.h};
        var cy=32-(t.mount==="wall"?d*s/2:0); window.fvPaintSym(x,o,function(p){ return {x:32+p.x*s,y:cy+p.y*s} },s,{symMm:110,selO:null});
      }else if(t.g){
        var o2={id:-1,type:k,x:0,y:0,rot:0}; window.fvPaintSym(x,o2,function(p){ return {x:32+p.x*0.15,y:18+p.y*0.15} },0.15,{symMm:110,selO:null});
      }else{ x.fillStyle=col; x.globalAlpha=.18; x.fillRect(10,14,44,36); x.globalAlpha=1; x.strokeStyle=col; x.lineWidth=2; x.strokeRect(10,14,44,36); x.fillStyle=col; x.font="700 14px system-ui,Arial"; x.textAlign="center"; x.textBaseline="middle"; x.fillText(String(t.c||"?").slice(0,4),32,32) }
      url=cv.c.toDataURL("image/png");
    }catch(e){ url="" }
    return IC[k]=url;
  }
  function runIcon(k){
    var key="run:"+k; if(IC[key]) return IC[key]; var r=FV_RUN[k],cv=mkCanvas(),x=cv.x;
    x.strokeStyle=r.c; x.lineWidth=3.2; x.lineCap="round"; x.setLineDash((r.d||[]).map(function(v){ return v*0.8 })); x.beginPath(); x.moveTo(6,44); x.lineTo(32,44); x.lineTo(32,20); x.lineTo(58,20); x.stroke();
    return IC[key]=cv.c.toDataURL("image/png");
  }
  function items(){
    var L=[];
    Object.keys(FV_OT).forEach(function(k){ var t=FV_OT[k]; if(t.lib) return; L.push({k:k,n:t.n,cat:"bau",a:"otype",t:t}) });
    Object.keys(FV_MB).forEach(function(k){ if(k==="top") return; L.push({k:k,n:FV_MB[k].n,cat:"moe",a:"otype",t:FV_MB[k]}) });
    Object.keys(FV_SYM).forEach(function(k){ var t=FV_SYM[k]; if(t.hid) return; L.push({k:k,n:t.n,cat:t.cat||"el",a:"otype",t:t,u:t.u,z:t.z}) });
    (window.dvList?dvList():(window.FV_DEVLIB||[])).forEach(function(d){ L.push({k:"dv_"+d.id,n:d.n,cat:"den",a:"otype",t:FV_OT["dv_"+d.id]||{},mf:d.mf,u:d.u,dev:d.id}) });
    Object.keys(FV_RUN).forEach(function(k){ L.push({k:k,n:FV_RUN[k].n,cat:"lei",a:"orun",run:true}) });
    return L;
  }
  function tile(it,hide){
    var sel=!it.run&&fv.objType===it.k, src=it.run?runIcon(it.k):(it.dev?"":icon(it.k)), t=it.t||{};
    var img=src?'<img alt="" src="'+src+'" width="44" height="44">':'<span class="katdv" style="border-color:#2e8b57">'+esc2((t.c||"").slice(0,4)||"▭")+'</span>';
    var txt=(it.n+" "+(it.mf||"")+" "+(t.c||"")+" "+FV_CAT_N(it.cat)).toLowerCase();
    var del=(it.dev&&fv.devMng)?'<span class="katx" data-a="devDel" data-d="'+it.dev+'" role="button">'+(fv.devDelArm===it.dev?"Wirklich?":"✕")+'</span>':"";
    return '<button type="button" class="tool kat" data-a="'+it.a+'" data-t="'+it.k+'" data-kc="'+it.cat+'" data-s="'+esc2(txt)+'" aria-pressed="'+(sel?"true":"false")+'" title="'+esc2(it.n+(it.z?" (+"+it.z+" mm)":""))+'"'+(hide?' hidden':'')+'>'+img+'<span class="katn">'+(it.u?"★ ":"")+esc2(it.n)+'</span>'+(it.mf?'<span class="katm">'+esc2(it.mf)+'</span>':'')+del+'</button>';
  }
  function FV_CAT_N(c){ return (window.FV_CAT&&FV_CAT[c])||"" }
  function recent(){ var r=store.get(REC,[]); return Array.isArray(r)?r:[] }
  window.katRecord=function(k){ var r=recent().filter(function(x){ return x!==k }); r.unshift(k); store.set(REC,r.slice(0,8)) };
  window.fvPanelHtml=function(){
    var h=prev.apply(this,arguments);
    try{
      if(!window.fv||!fv.f||fv.mode!=="obj"||fv.devForm||fv.panel) return h;
      var cat=fv.objCat||"bau",q=fv.objQ||"",all=items(),byK={}; all.forEach(function(i){ byK[i.k]=i });
      var m=h.match(/^<div class="edhelp">[\s\S]*?<\/div>/),hint=m?m[0]:'<div class="edhelp"><b>Katalog</b></div>';
      var tabs='<button type="button" class="tool small" data-a="ocat" data-c="all" aria-pressed="'+(cat==="all"?"true":"false")+'">Alle</button>'+Object.keys(FV_CAT).map(function(k){ return '<button type="button" class="tool small" data-a="ocat" data-c="'+k+'" aria-pressed="'+(cat===k?"true":"false")+'">'+FV_CAT[k]+'</button>' }).join("");
      var rc=recent().filter(function(k){ return byK[k] }).slice(0,6).map(function(k){ return tile(byK[k],false) }).join("");
      var qs=q.toLowerCase().split(/\s+/).filter(Boolean);
      var grid=all.map(function(it){ var vis=(cat==="all"||it.cat===cat); return tile(it,!vis) }).join("");
      var topT=(cat==="moe"||cat==="all")?'<button type="button" class="tool kat" data-a="topDraw" data-kc="moe" data-s="arbeitsplatte zeichnen möbel" aria-pressed="'+(fv.mode==="top"?"true":"false")+'"><span class="katdv" style="border-color:#b08a3c">▭</span><span class="katn">Arbeitsplatte zeichnen</span></button>':'';
      var extra='<div class="row katx2"><button type="button" class="tool" data-a="symNew" style="border-style:dashed">+ Eigenes Symbol</button><button type="button" class="tool" data-a="devNew" style="border-style:dashed">+ Eigenes Gerät</button>'+(window.fImpOpen?'<button type="button" class="tool" data-a="impOpen" style="border-style:dashed">Plan / PDF importieren …</button>':'')+'<button type="button" class="tool" data-a="devMng" aria-pressed="'+(fv.devMng?"true":"false")+'">Geräte verwalten</button>'+(fv.devMng&&window.dvHiddenCount&&dvHiddenCount()?'<button type="button" class="small" data-a="devRestore">Ausgeblendete einblenden ('+dvHiddenCount()+')</button>':'')+'<button type="button" data-a="calOff">Abbrechen</button></div>';
      return hint+'<div class="row"><input type="search" id="katQ" class="katq" placeholder="Suchen: Steckdose, Tür, Röntgen …" value="'+esc2(q)+'" autocomplete="off" enterkeyhint="search"></div><div class="row katt">'+tabs+'</div>'+(rc?'<div class="help" style="margin:2px 0">Zuletzt verwendet</div><div class="katgrid katrec" id="katRec">'+rc+'</div>':'')+'<div class="katgrid" id="katGrid">'+topT+grid+'</div><div class="help katnone" id="katNone" hidden>Nichts gefunden. Mit „+ Eigenes Symbol“ oder „+ Eigenes Gerät“ selbst anlegen.</div>'+extra+'<div class="help" id="fvMsg"></div>';
    }catch(e){ return h }
  };
  function filter(){
    var g=document.getElementById("katGrid"); if(!g) return; var q=(fv.objQ||"").toLowerCase().trim(),qs=q.split(/\s+/).filter(Boolean),cat=fv.objCat||"bau",n=0;
    Array.prototype.forEach.call(g.querySelectorAll(".kat"),function(b){
      var s=b.getAttribute("data-s")||"",vis=qs.length?qs.every(function(w){ return s.indexOf(w)>=0 }):(cat==="all"||b.getAttribute("data-kc")===cat);
      b.hidden=!vis; if(vis) n++ });
    var rec=document.getElementById("katRec"); if(rec){ rec.hidden=!!qs.length; if(rec.previousElementSibling) rec.previousElementSibling.hidden=!!qs.length }
    var no=document.getElementById("katNone"); if(no) no.hidden=n>0;
  }
  document.addEventListener("input",function(e){ if(e.target&&e.target.id==="katQ"&&window.fv){ fv.objQ=e.target.value; filter() } });
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("#fvPanel .kat[data-a=otype],#fvPanel .kat[data-a=orun]"); if(b&&b.getAttribute("data-t")&&b.getAttribute("data-a")==="otype") window.katRecord(b.getAttribute("data-t"));
    if(e.target.closest&&e.target.closest("#fvPanel [data-a=ocat]")) setTimeout(filter,0);
  },true);
  var rp=window.fvRenderPanel; if(rp) window.fvRenderPanel=function(){ var r=rp.apply(this,arguments); try{ if(window.fv&&fv.mode==="obj") filter() }catch(e){} return r };
})();
