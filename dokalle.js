"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Unter „Dokumente“ erscheinen auch Protokolle und alle anderen Dateiarten (Word, Excel, PDF, Bilder …).
   - Jedes erstellte Protokoll (Word) wird auf diesem Gerät mitgespeichert und ist unter „Protokolle“ zu finden.
   - Aus Teams geladene Dateien (Teams-Dateien) erscheinen unter „Dateien“.
   - Mit „+ Datei“ lässt sich jede beliebige Datei (bis 9 MB) für dieses Projekt ablegen.
   Alles bleibt auf dem Gerät (IndexedDB "docs", Schlüssel t|<Projekt>|<Ordner>|<Datei>), nur für das aktuelle Projekt sichtbar.
   Bestehende Dokumente und Pläne bleiben unverändert. */
(function(){
  if(typeof dkItems!=="function"||typeof dkRender!=="function"||typeof tfView!=="function") return;
  var da={list:[],sig:"",pr:""}, MAX=9000000;
  function ext(n){ var m=/\.([A-Za-z0-9]{1,5})$/.exec(n||""); return m?m[1].toLowerCase():"" }
  function isProt(a){ return /protokoll/i.test(a||"") }
  function label(n,type){ var e=ext(n); return /^docx?$/.test(e)?"WORD":/^xlsx?$|^csv$/.test(e)?"EXCEL":/^pptx?$/.test(e)?"FOLIEN":e==="pdf"?"PDF":/^(jpe?g|png|gif|webp|heic)$/.test(e)||/^image\//.test(type||"")?"BILD":(e||"DATEI").toUpperCase() }
  function mime(n){ try{ return tfMime(n) }catch(e){ return "application/octet-stream" } }

  /* Liste der auf dem Gerät liegenden Dateien dieses Projekts */
  function refresh(){
    var pr=S.project; if(!pr) return Promise.resolve();
    return dbAllS("docs").then(function(all){
      var pre="t|"+pr+"|", out=[];
      all.forEach(function(r){
        var k=String(r.id); if(k.indexOf(pre)!==0||!r.blob) return;
        var p=k.slice(pre.length).split("|"), area=p[0], name=p.slice(1).join("|")||r.name;
        out.push({id:k,area:area,name:r.name||name,type:r.type||mime(name),size:r.size||r.blob.size,time:r.time||0,blob:r.blob});
      });
      out.sort(function(a,b){ return b.time-a.time });
      var sig=pr+"#"+out.map(function(x){ return x.id+":"+x.time+":"+x.size }).join(",");
      var ch=sig!==da.sig; da.list=out; da.sig=sig; da.pr=pr; return ch;
    }).catch(function(){ return false });
  }
  /* Eine Datei ablegen (Protokolle, eigene Dateien) */
  window.dkaSave=function(pr,area,name,blob){
    var rec={id:"t|"+pr+"|"+area+"|"+name,blob:blob,name:name,size:blob.size,type:blob.type||mime(name),time:Date.now()};
    return dbWriteS("docs",function(st){ st.put(rec) }).then(function(){ da.sig=""; return rec });
  };

  /* Einträge in die Dokumente-Liste einblenden */
  var oItems=dkItems;
  window.dkItems=dkItems=function(){
    var out=oItems.apply(this,arguments), f=dk.f;
    if(!(f==="all"||f==="prot"||f==="files")||da.pr!==S.project) return f==="prot"||f==="files"?[]:out;
    var q=(dk.q||"").trim().toLowerCase();
    var mine=da.list.filter(function(x){ return f==="all"||(f==="prot"?isProt(x.area):true) }).map(function(x){
      return {kind:"tf",id:x.id,title:x.name,sub:(isProt(x.area)?"Protokoll":x.area==="Dokumente"?"Datei":x.area)+" · "+label(x.name,x.type),pages:0,t:x.time,txt:[x.name,x.area,label(x.name,x.type)].join(" "),size:x.size};
    }).filter(function(x){ return !q||String(x.txt).toLowerCase().indexOf(q)>=0 });
    if(f==="prot"||f==="files") out=[];
    return out.concat(mine).sort(function(a,b){ return (b.t||0)-(a.t||0) });
  };
  /* Anzeige: Beschriftung statt „PLAN“, Größe statt Seitenzahl */
  var oRender=dkRender;
  window.dkRender=dkRender=function(){
    var r=oRender.apply(this,arguments);
    try{ decorate() }catch(e){}
    if(!$("doks").hidden) refresh().then(function(ch){ if(ch&&!$("doks").hidden) { oRender(); try{ decorate() }catch(e){} } });
    return r;
  };
  function decorate(){
    [].forEach.call(document.querySelectorAll('#dkGrid [data-dk="tf"]'),function(t){
      var x=da.list.filter(function(q){ return q.id===t.getAttribute("data-id") })[0]; if(!x) return;
      var ph=t.querySelector(".dkph"); if(ph) ph.textContent=label(x.name,x.type);
      var m=t.querySelector(".dkm"); if(m&&m.textContent.indexOf("PLAN")>=0) m.textContent=m.textContent.replace(/PLAN/g,"");
      if(m&&/^image\/(jpeg|png|gif|webp)$/.test(x.type)&&!t.querySelector(".dkimg img")){ var im=t.querySelector(".dkimg"); if(im){ im.innerHTML='<img alt="">'; im.firstChild.src=URL.createObjectURL(x.blob) } }
      if(m&&x.size&&m.textContent.indexOf(" KB")<0&&m.textContent.indexOf(" MB")<0) m.textContent+=" · "+tfSize(x.size);
    });
  }

  /* Öffnen */
  document.addEventListener("click",function(e){
    var t=e.target.closest&&e.target.closest('#doks .dkt[data-dk="tf"]'); if(!t) return;
    e.stopPropagation(); e.preventDefault();
    var x=da.list.filter(function(q){ return q.id===t.getAttribute("data-id") })[0]; if(!x) return;
    tfView(x);
    var hd=document.querySelector("#tfViewer #tfVClose");
    if(hd&&!document.getElementById("dkaShare")){
      var b=document.createElement("button"); b.type="button"; b.id="dkaShare"; b.textContent="Teilen"; b.style.marginRight="6px"; b.onclick=function(){ if(typeof deliver==="function") deliver(x.blob,x.name,x.type) };
      hd.parentNode.insertBefore(b,hd);
    }
  },true);

  /* Bedienung: Filter „Protokolle“ / „Dateien“ und Schaltfläche „+ Datei“ */
  function init(){
    var tools=document.querySelector("#doks .dktools"); if(!tools||document.getElementById("dkaFile")) return;
    var pl=tools.querySelector('[data-dkf="plan"]');
    [["prot","Protokolle"],["files","Dateien"]].forEach(function(a){ var b=document.createElement("button"); b.type="button"; b.className="small"; b.setAttribute("data-dkf",a[0]); b.textContent=a[1]; tools.insertBefore(b,pl?pl.nextSibling:null) });
    var top=document.querySelector("#doks .edtop"), lab=document.createElement("label"), inp=document.createElement("input");
    lab.className="btnlbl"; lab.htmlFor="dkaFile"; lab.textContent="+ Datei"; lab.title="Word, Excel, PDF, Bild oder andere Datei ablegen";
    inp.type="file"; inp.id="dkaFile"; inp.multiple=true; inp.hidden=true;
    top.appendChild(lab); top.appendChild(inp);
    inp.addEventListener("change",function(){
      var fs=[].slice.call(inp.files||[]); inp.value=""; var pr=S.project; if(!pr){ toast("Bitte zuerst ein Projekt wählen."); return }
      fs.reduce(function(ch,f){ return ch.then(function(){
        if(f.size>MAX){ toast("„"+f.name+"“ ist zu groß (über 9 MB)."); return }
        return dkaSave(pr,"Dokumente",f.name,f.slice(0,f.size,f.type||mime(f.name))).then(function(){ toast("„"+f.name+"“ abgelegt.") });
      }) },Promise.resolve()).then(function(){ da.sig=""; dkRender() });
    });
  }
  init();

  /* Protokolle automatisch mitspeichern */
  if(typeof protBuild==="function"){
    var oB=protBuild;
    window.protBuild=protBuild=function(){
      var pr=S.project, r=oB.apply(this,arguments);
      return Promise.resolve(r).then(function(b){
        try{ if(b&&b.size&&typeof prot!=="undefined"&&prot.name) dkaSave(pr,PROT_AREA,prot.name,b) }catch(e){}
        return b;
      });
    };
  }
})();
