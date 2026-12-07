"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Zoomen und Verschieben in Foto- und Dokumentansichten.
   Mausrad (Fotos) bzw. Strg+Mausrad (Dokumente), Zwei-Finger-Zoom, Doppelklick/Doppeltipp, Ziehen mit der Maus, Wischen mit dem Finger,
   dazu Knöpfe − / + / Einpassen. Die Ansicht hat einen eigenen Scrollbereich und füllt die Bildschirmhöhe.
   Gilt für: Foto-Detail, gemerkte Fotos (Fernerkundung), Teams-Dateien/Dokumente (Bild, PDF, Word). Datenhaltung unverändert. */
(function(){
  function clamp(v,a,b){ return Math.max(a,Math.min(b,v)) }
  window.bfZoom=function(box,content,o){
    o=o||{}; var img=!!o.image, min=1, max=o.max||(img?8:4), z=1, subs=[];
    function cw(){ return box.clientWidth||1 } function ch(){ return box.clientHeight||1 }
    function base(){ return o.base?o.base(cw(),ch()):cw() }
    function setW(w){ if(o.setW) o.setW(w,z); else content.style.width=w+"px" }
    function apply(nz,px,py){
      nz=clamp(nz,min,max); var hasP=px!=null, cx=hasP?px:cw()/2, cy=hasP?py:ch()/2;
      var ow=Math.max(1,content.offsetWidth), oh=Math.max(1,content.offsetHeight), rx=(box.scrollLeft+cx)/ow, ry=(box.scrollTop+cy)/oh;
      z=nz; setW(Math.round(base()*z));
      var nw=content.offsetWidth, nh=content.offsetHeight;
      if(z>1){ box.scrollLeft=rx*nw-cx; box.scrollTop=ry*nh-cy } else { box.scrollLeft=0; box.scrollTop=0 }
      box.style.cursor=img&&z>1?"grab":""; subs.forEach(function(f){ f(z) });
    }
    box.style.overflow="auto"; box.style.touchAction="pan-x pan-y"; box.style.overscrollBehavior="contain"; box.style.webkitOverflowScrolling="touch";
    box.addEventListener("wheel",function(e){
      if(!(img||e.ctrlKey||e.metaKey)) return;
      e.preventDefault(); var r=box.getBoundingClientRect(), dy=clamp(e.deltaY*(e.deltaMode===1?16:1),-120,120);
      apply(z*Math.exp(-dy*(e.ctrlKey?0.012:0.002)),e.clientX-r.left,e.clientY-r.top);
    },{passive:false});
    box.addEventListener("dblclick",function(e){ var r=box.getBoundingClientRect(); e.preventDefault(); apply(z>1?1:(img?2.5:2),e.clientX-r.left,e.clientY-r.top) });
    /* Ziehen mit der Maus */
    var drag=null;
    box.addEventListener("pointerdown",function(e){ if(e.pointerType!=="mouse"||e.button!==0||z<=1||!img) return; drag={x:e.clientX,y:e.clientY,l:box.scrollLeft,t:box.scrollTop}; try{ box.setPointerCapture(e.pointerId) }catch(x){}; box.style.cursor="grabbing"; e.preventDefault() });
    box.addEventListener("pointermove",function(e){ if(!drag) return; box.scrollLeft=drag.l-(e.clientX-drag.x); box.scrollTop=drag.t-(e.clientY-drag.y) });
    function up(){ if(drag){ drag=null; box.style.cursor=img&&z>1?"grab":"" } }
    box.addEventListener("pointerup",up); box.addEventListener("pointercancel",up);
    /* Zwei-Finger-Zoom und Doppeltipp */
    var p0=null, tap=null;
    function dist(t){ var dx=t[0].clientX-t[1].clientX, dy=t[0].clientY-t[1].clientY; return Math.sqrt(dx*dx+dy*dy)||1 }
    box.addEventListener("touchstart",function(e){
      if(e.touches.length===2){ p0={d:dist(e.touches),z:z}; tap=null }
      else if(e.touches.length===1){ var t=e.touches[0], n=Date.now(); if(tap&&n-tap.t<320&&Math.abs(t.clientX-tap.x)<30&&Math.abs(t.clientY-tap.y)<30){ var r=box.getBoundingClientRect(); apply(z>1?1:(img?2.5:2),t.clientX-r.left,t.clientY-r.top); tap=null; e.preventDefault() } else tap={t:n,x:t.clientX,y:t.clientY} }
    },{passive:false});
    box.addEventListener("touchmove",function(e){
      if(e.touches.length===2&&p0){ e.preventDefault(); var r=box.getBoundingClientRect(), cx=(e.touches[0].clientX+e.touches[1].clientX)/2-r.left, cy=(e.touches[0].clientY+e.touches[1].clientY)/2-r.top; apply(p0.z*dist(e.touches)/p0.d,cx,cy) }
      else if(tap&&e.touches.length===1&&(Math.abs(e.touches[0].clientX-tap.x)>12||Math.abs(e.touches[0].clientY-tap.y)>12)) tap=null;
    },{passive:false});
    box.addEventListener("touchend",function(e){ if(e.touches.length<2) p0=null });
    window.addEventListener("resize",function(){ if(box.isConnected&&box.clientWidth) apply(z) });
    return {set:apply,get:function(){return z},reset:function(){ apply(1) },
      bar:function(){
        var d=document.createElement("div"); d.className="bfzbar";
        d.innerHTML='<button type="button" data-z="-" aria-label="Verkleinern">−</button><span class="bfzv">100 %</span><button type="button" data-z="+" aria-label="Vergrößern">+</button><button type="button" data-z="0">Einpassen</button>';
        var v=d.querySelector(".bfzv"); subs.push(function(zz){ v.textContent=Math.round(zz*100)+" %" });
        d.addEventListener("click",function(e){ var b=e.target.closest("[data-z]"); if(!b) return; e.stopPropagation(); var a=b.getAttribute("data-z"); apply(a==="+"?z*1.4:a==="-"?z/1.4:1) });
        return d;
      }};
  };

  /* ---- Fotos: Foto-Detail und gemerkte Fotos ---- */
  function wrapImg(id,h){
    var im=document.getElementById(id); if(!im||document.getElementById(id+"Box")) return;
    var w=document.createElement("div"), box=document.createElement("div"); w.className="bfzw"; box.id=id+"Box"; box.className="bfzbox"; box.style.height=h;
    im.parentNode.insertBefore(w,im); w.appendChild(box); box.appendChild(im);
    var zm=bfZoom(box,im,{image:true,base:function(cw,chh){ var r=im.naturalWidth&&im.naturalHeight?im.naturalWidth/im.naturalHeight:0; return r?Math.min(cw,chh*r):cw }});
    w.appendChild(zm.bar());
    im.addEventListener("load",function(){ zm.set(1) });
    var m=im.closest(".modal"); if(m) new MutationObserver(function(){ if(!m.hidden) setTimeout(function(){ zm.set(1) },30) }).observe(m,{attributes:true,attributeFilter:["hidden"]});
    if(im.complete&&im.naturalWidth) setTimeout(function(){ zm.set(1) },0);
  }
  wrapImg("mImg","min(56vh,620px)"); wrapImg("remImg","min(56vh,620px)");

  /* ---- Teams-Dateien und Dokumente (tfView) ---- */
  if(typeof tfView!=="function") return;
  var otv=window.tfView;
  window.tfView=function(rec){
    var r=otv.apply(this,arguments), m=document.getElementById("tfViewer"), body=document.getElementById("tfVBody"); if(!m||!body||!rec) return r;
    m.classList.add("bfzv-on"); var head=m.firstElementChild, close=document.getElementById("tfVClose");
    var isImg=/^image\/(jpeg|png)$/.test(rec.type||""), isPdf=rec.type==="application/pdf", isDocx=/\.docx$/i.test(rec.name||"")||/wordprocessingml/.test(rec.type||"");
    if(!isImg&&!isPdf&&!isDocx) return r;
    var zm=null;
    function place(z){ if(zm&&head&&close&&!head.querySelector(".bfzbar")){ var b=zm.bar(); head.insertBefore(b,close); b.querySelector(".bfzv").textContent=Math.round(z*100)+" %" } }
    if(isImg){
      var im=body.querySelector("img"); if(!im) return r;
      body.style.display="flex"; zm=bfZoom(body,im,{image:true,base:function(cw,chh){ var q=im.naturalWidth&&im.naturalHeight?im.naturalWidth/im.naturalHeight:0; return q?Math.min(cw,chh*q):cw }});
      im.style.cssText="flex:none;margin:auto;max-width:none;max-height:none;height:auto;background:#fff"; im.addEventListener("load",function(){ zm.set(1) });
      place(1); return r;
    }
    var ob=null;
    function adopt(){
      var first=body.firstElementChild; if(!first||first.id==="tfZ"||(first.classList&&first.classList.contains("bfzfix"))) return;
      var pages=isPdf?body.querySelector("img"):body.querySelector(".dxpg"); if(!pages) return;
      ob.disconnect();
      var z=document.createElement("div"); z.id="tfZ"; z.style.cssText="margin:0 auto";
      if(isPdf){
        [].slice.call(body.childNodes).forEach(function(n){ z.appendChild(n) });
        body.appendChild(z); [].forEach.call(z.children,function(c){ c.style.maxWidth="none" });
        zm=bfZoom(body,z,{base:function(cw){ return Math.min(cw-2,1000) }});
      } else {
        var hint=body.querySelector(".dxhint"), pg=body.querySelector(".dxpg"); body.innerHTML="";
        if(hint){ hint.classList.add("bfzfix"); body.appendChild(hint) }
        pg.style.maxWidth="none"; pg.style.margin="0"; pg.style.overflow="visible"; pg.style.transformOrigin="0 0";
        z.appendChild(pg); body.appendChild(z);
        zm=bfZoom(body,z,{base:function(cw){ return Math.min(cw-2,860) },setW:function(w,zz){ var bw=Math.round(w/zz); pg.style.width=bw+"px"; pg.style.transform="scale("+zz+")"; z.style.width=w+"px"; z.style.height=Math.round(pg.offsetHeight*zz)+"px" }});
      }
      zm.set(1); place(1);
    }
    ob=new MutationObserver(adopt); ob.observe(body,{childList:true}); adopt();
    return r;
  };
})();
