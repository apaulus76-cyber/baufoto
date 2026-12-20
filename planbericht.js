"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 7.16: Pin-Bericht als PDF aus der Planansicht. Du wählst die Pins aus (z. B. nur die Wände für den Schreiner), BauLog erstellt ein PDF:
   Plan mit den gewählten Pins (nummeriert), Übersichtstabelle (Stufe, Soll/Ist/Abweichung) und je Pin ein Planausschnitt mit den Fotos dieses Pins.
   Nicht gewählte Pins und andere Projekte kommen nicht vor. Weitergabe über das Teilen-Menü (E-Mail, WhatsApp …) oder Download. Nichts wird hochgeladen.
   Schalter: bf_pboff=true. */
(function(){
  if(typeof OdPdf!=="function"||typeof plRenderPins!=="function"||!document.getElementById("pvAdd")) return;
  if(store.get("bf_pboff",false)===true) return;
  var W=595, H=842, M=40, CW=W-2*M, FOOT=52;
  var CATN={m:"Mangel",h:"Hinweis",a:"Aufgabe",f:"Foto-Standort",w:"Wand",x:"Maß"};
  function nz(s){ return String(s==null?"":s) }
  function clean(t){ return nz(t).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,"").replace(/\t/g," ") }
  function today(){ var t=new Date(); return pad(t.getDate(),2)+"."+pad(t.getMonth()+1,2)+"."+t.getFullYear() }
  function stageName(x){ return (typeof pwStages!=="undefined"&&pinCat(x)==="w")?pwStages[pwStage(x)]:(x.st==="erledigt"?"erledigt":"") }
  function msTxt(x){
    return (Array.isArray(x.ms)?x.ms:[]).filter(function(r){ return nz(r.n)||nz(r.soll)||nz(r.ist) }).map(function(r){
      var d=window.pwDiff?pwDiff(r):null; return (nz(r.n)||"Maß")+": Soll "+(nz(r.soll)||"–")+", Ist "+(nz(r.ist)||"–")+(d==null?"":" ("+(d>0?"+":"")+d+" mm)") }).join("\n");
  }
  /* Bild des Plans mit Markierungen der gewählten Pins */
  function planCanvas(img,pins,p,crop){
    var sx=0,sy=0,sw=img.naturalWidth||img.width,sh=img.naturalHeight||img.height, iw=sw, ih=sh;
    if(crop){ var cw=Math.max(Math.min(sw,600),sw*0.3), ch=cw*0.75; if(ch>sh){ ch=sh; cw=Math.min(sw,ch/0.75) } sx=Math.max(0,Math.min(sw-cw,crop.x*sw-cw/2)); sy=Math.max(0,Math.min(sh-ch,crop.y*sh-ch/2)); sw=cw; sh=ch }
    var k=Math.min(1,(crop?1100:1700)/Math.max(sw,sh)), c=document.createElement("canvas"); c.width=Math.round(sw*k); c.height=Math.round(sh*k);
    var g=c.getContext("2d"); g.fillStyle="#fff"; g.fillRect(0,0,c.width,c.height); g.drawImage(img,sx,sy,sw,sh,0,0,c.width,c.height);
    var r=Math.max(11,Math.round(Math.max(c.width,c.height)/(crop?40:55)));
    pins.forEach(function(it){ var px=(it.x*iw-sx)*k, py=(it.y*ih-sy)*k; if(px<-r||py<-r||px>c.width+r||py>c.height+r) return;
      var cat=pinCat(it.pin), col=cat==="w"?["#667085","#e0a100","#2e7d32","#1f6fd1"][pwStage(it.pin)]:cat==="x"?"#7a4fb0":cat==="h"?"#1f6fd1":cat==="a"?"#6b4fd1":cat==="f"?"#0f8a6a":"#d9480f";
      if(window.pwDev&&(cat==="w"||cat==="x")&&pwDev(it.pin)){ g.beginPath(); g.arc(px,py,r+5,0,7); g.strokeStyle="#b3261e"; g.lineWidth=4; g.stroke() }
      g.beginPath(); g.arc(px,py,r,0,7); g.fillStyle=col; g.fill(); g.lineWidth=2; g.strokeStyle="#fff"; g.stroke();
      g.fillStyle="#fff"; g.font="bold "+Math.round(r*1.1)+"px sans-serif"; g.textAlign="center"; g.textBaseline="middle"; g.fillText(String(it.n),px,py+1) });
    return c;
  }
  function build(p,pins,withPhotos){
    return blobToImage(p.blob).then(function(img){
      var items=pins.map(function(x,i){ return {pin:x,n:i+1,x:x.x,y:x.y} });
      return Promise.all(items.map(function(it){
        if(!withPhotos) return [];
        return Promise.all(plPinEntries(p,it.pin).filter(function(e){ return e.k==="l"&&e.ph&&(e.ph.annBlob||e.ph.blob) }).slice(0,4).map(function(e){
          return blobToImage(e.ph.annBlob||e.ph.blob).then(function(im){ var c=scaledCanvas(im,900); return {u:c.toDataURL("image/jpeg",0.72),w:c.width,h:c.height,t:nz(e.ph.loc)} }).catch(function(){ return null });
        })).then(function(l){ return l.filter(Boolean) }).then(function(l){ var rem=plPinEntries(p,it.pin).filter(function(e){ return e.k==="r" }).length; it.remote=rem; return l });
      })).then(function(photoLists){
        var P=new OdPdf(), y=0;
        function np(){ P.page(); y=46 }
        function need(h){ if(y+h>H-FOOT) np() }
        function lines(t,w,sz,b){ return P.wrap(clean(t),w,sz,b) }
        function para(t,sz,b,col,gap,x,w){ lines(t,w||CW,sz,b).forEach(function(l){ need(sz*1.4); P.text(x||M,y+sz,l,sz,b,col); y+=sz*1.4 }); y+=gap||0 }
        function head(t){ need(40); y+=10; P.text(M,y+13,t,13,true,"#14202B"); y+=19; P.line(M,y,W-M,y,"#C8D0DA",0.8); y+=8 }
        np();
        P.text(M,y+9,"Pin-Bericht",9.5,true,"#E2001A"); y+=16;
        P.text(M,y+22,clean(p.name),22,true,"#14202B"); y+=32; P.line(M,y,W-M,y,"#0069B2",1.6); y+=8;
        para("Projekt: "+S.project+"   ·   Stand "+today()+"   ·   "+items.length+" Pin"+(items.length===1?"":"s"),10,false,"#667085",6);
        var big=planCanvas(img,items,p,null), bw=CW, bh=Math.min(bw*big.height/big.width,H-FOOT-y-10), bw2=bh*big.width/big.height;
        P.img(big.toDataURL("image/jpeg",0.82),big.width,big.height,M+(CW-bw2)/2,y,bw2,bh); y+=bh+8;
        head("Übersicht");
        var cols=[26,120,70,CW-26-120-70-80,80]; need(22);
        function hdr(){ P.rect(M,y,CW,18,"#EEF2F6",null); var x=M; ["Nr.","Pin","Art","Maße (mm)","Stufe"].forEach(function(h,i){ P.text(x+4,y+12.5,h,9,true,"#334155"); x+=cols[i] }); y+=18 }
        hdr();
        items.forEach(function(it){
          var x=it.pin, cells=[String(it.n),nz(x.label),CATN[pinCat(x)]||"",msTxt(x).replace(/\n/g,"; ")||"–",stageName(x)||"–"], m=1;
          cells.forEach(function(c,i){ m=Math.max(m,lines(c,cols[i]-8,9,false).length) }); var rh=m*12.5+8;
          if(y+rh>H-FOOT){ np(); hdr() }
          var xx=M; cells.forEach(function(c,i){ lines(c,cols[i]-8,9,false).forEach(function(l,k){ P.text(xx+4,y+10.5+k*12.5,l,9,false,"#14202B") }); xx+=cols[i] });
          y+=rh; P.line(M,y,W-M,y,"#E2E8F0",0.5);
        });
        items.forEach(function(it,ix){
          var x=it.pin, photos=photoLists[ix]; np();
          P.text(M,y+9,"Pin "+it.n+" von "+items.length,9.5,true,"#E2001A"); y+=16;
          P.text(M,y+18,clean(x.label),18,true,"#14202B"); y+=26;
          para((CATN[pinCat(x)]||"")+(stageName(x)?" · "+stageName(x):"")+(x.loc?" · "+x.loc:"")+(x.due?" · Frist "+plDueDe(x.due):""),10,false,"#667085",4);
          var cc=planCanvas(img,[it],p,{x:x.x,y:x.y}), cw=CW, ch=Math.min(cw*cc.height/cc.width,230), cw2=ch*cc.width/cc.height;
          need(ch+6); P.img(cc.toDataURL("image/jpeg",0.82),cc.width,cc.height,M+(CW-cw2)/2,y,cw2,ch); y+=ch+8;
          var ms=msTxt(x); if(ms){ head("Maße"); (x.ms||[]).forEach(function(r){ if(!(nz(r.n)||nz(r.soll)||nz(r.ist))) return; var d=window.pwDiff?pwDiff(r):null, bad=d!=null&&window.pwDev&&pwDev({ms:[r]});
            need(16); P.text(M,y+10,clean(nz(r.n)||"Maß"),10,true,"#14202B"); P.text(M+170,y+10,"Soll "+(nz(r.soll)||"–"),10,false,"#14202B"); P.text(M+260,y+10,"Ist "+(nz(r.ist)||"–"),10,false,"#14202B");
            if(d!=null) P.text(M+340,y+10,"Abweichung "+(d>0?"+":"")+d+" mm",10,true,bad?"#B3261E":"#2E7D32"); y+=16 }) }
          if(photos.length){ head("Fotos"); var gap=10, pw=(CW-gap)/2, rowY=y, col=0, rowH=0;
            photos.forEach(function(im,q){ var w=Math.min(pw,im.w*200/im.h), h=w*im.h/im.w;
              if(col===0){ need(h+16); rowY=y; rowH=0 } var xx=M+col*(pw+gap)+(pw-w)/2; P.img(im.u,im.w,im.h,xx,rowY,w,h); rowH=Math.max(rowH,h);
              if(col===1||q===photos.length-1){ y=rowY+rowH+12; col=0 } else col=1 }) }
          if(it.remote) para(it.remote+" weitere"+(it.remote===1?"s Foto liegt":" Fotos liegen")+" nur in Teams und "+(it.remote===1?"ist":"sind")+" hier nicht enthalten.",9,false,"#667085",0);
        });
        return P.build("Pin-Bericht "+clean(p.name)+" · "+clean(S.project));
      });
    });
  }
  /* Auswahl-Dialog */
  function close(){ var d=document.getElementById("pbDlg"); if(d) d.remove() }
  function open(){
    var p=pv.plan; if(!p) return; var pins=pinsOf(p); if(!pins.length){ toast("Dieser Plan hat noch keine Pins."); return }
    close(); var d=document.createElement("div"); d.id="pbDlg"; d.setAttribute("role","dialog"); d.setAttribute("aria-modal","true"); d.setAttribute("aria-label","Pin-Bericht");
    d.style.cssText="position:fixed;inset:0;z-index:9000;background:rgba(15,23,42,.5);display:flex;align-items:flex-start;justify-content:center;padding:12px;overflow:auto";
    d.innerHTML='<div style="background:var(--surface,#fff);color:var(--ink,#1a1a1a);border-radius:16px;max-width:620px;width:100%;padding:16px"><h2 style="margin:0 0 6px;font-size:18px">Pin-Bericht (PDF)</h2>'
      +'<div class="help">Wähle die Pins, die im PDF stehen sollen. Nicht gewählte Pins kommen nicht vor. So gibst du zum Beispiel nur die Wände an den Schreiner.</div>'
      +'<div class="row" style="gap:6px;margin:8px 0;flex-wrap:wrap"><button type="button" class="small" data-pb="all">Alle</button><button type="button" class="small" data-pb="none">Keine</button><button type="button" class="small" data-pb="w">Nur Wände</button></div>'
      +'<div id="pbList">'+pins.map(function(x){ return '<label class="chk" style="display:flex;gap:8px;align-items:center;padding:6px 0;border-bottom:1px solid var(--line,#eee)"><input type="checkbox" data-id="'+esc(x.id)+'" data-c="'+pinCat(x)+'" checked><span><b>'+esc(x.label)+'</b> <span class="sub">'+esc((CATN[pinCat(x)]||"")+(stageName(x)?" · "+stageName(x):""))+'</span></span></label>' }).join("")+'</div>'
      +'<label class="chk" style="display:flex;gap:8px;align-items:center;margin:10px 0"><input type="checkbox" id="pbPh" checked> Fotos der Pins einfügen</label>'
      +'<div class="acts" style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="primary" data-pb="go">PDF erstellen und teilen</button><button type="button" data-pb="no">Abbrechen</button></div><div class="help" id="pbMsg"></div></div>';
    document.body.appendChild(d);
    d.addEventListener("click",function(e){
      var b=e.target.closest&&e.target.closest("[data-pb]"); if(!b) return; var a=b.getAttribute("data-pb");
      var boxes=[].slice.call(d.querySelectorAll("#pbList input"));
      if(a==="all") boxes.forEach(function(c){ c.checked=true }); else if(a==="none") boxes.forEach(function(c){ c.checked=false }); else if(a==="w") boxes.forEach(function(c){ c.checked=c.getAttribute("data-c")==="w" });
      else if(a==="no") close();
      else if(a==="go"){
        var ids=boxes.filter(function(c){ return c.checked }).map(function(c){ return c.getAttribute("data-id") }), sel=pins.filter(function(x){ return ids.indexOf(x.id)>=0 }), msg=d.querySelector("#pbMsg");
        if(!sel.length){ msg.textContent="Bitte mindestens einen Pin wählen."; return }
        b.disabled=true; msg.textContent="Erstelle PDF … (bei vielen Fotos einen Moment)";
        build(p,sel,d.querySelector("#pbPh").checked).then(function(pdf){
          var name="Pins_"+nz(p.name).replace(/[^\wäöüÄÖÜß.\- ]+/g,"").trim().replace(/\s+/g,"_").slice(0,40)+"_"+today().split(".").reverse().join("")+".pdf", f=null; try{ f=new File([pdf],name,{type:"application/pdf"}) }catch(x){}
          if(f&&navigator.canShare&&navigator.share&&navigator.canShare({files:[f]})) return navigator.share({files:[f],title:"Pin-Bericht "+p.name}).then(function(){ close() },function(er){ if(er&&er.name==="AbortError"){ msg.textContent="Abgebrochen. Das PDF ist erstellt, du kannst es erneut senden." } else return deliver(pdf,name,"application/pdf").then(function(){ close() }) });
          return deliver(pdf,name,"application/pdf").then(function(){ close(); toast("PDF „"+name+"“ geladen.") });
        }).catch(function(er){ msg.textContent="Fehler beim PDF: "+((er&&er.message)||"unbekannt") }).then(function(){ b.disabled=false });
      }
    });
  }
  var bt=document.createElement("button"); bt.type="button"; bt.id="pvRep"; bt.className="tool"; bt.textContent="Pin-Bericht (PDF)"; var dl=document.getElementById("pvDel")||document.getElementById("pvAdd"); dl.parentNode.insertBefore(bt,dl);
  bt.addEventListener("click",open);
  window.pbBuild=build; window.pbOpen=open;
})();
