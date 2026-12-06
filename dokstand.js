"use strict";
/* BauLog: Namen und Ordner automatisch, Dokumentenstand und Fassungen.
   - Kamera- und Scan-Namen (IMG_1234, Scan_001) werden zu „Dokument vom …“, Unterstriche zu Leerzeichen.
   - Gibt es schon ein Dokument gleichen Namens, fragt die App: neue Fassung oder eigenes Dokument.
     Eine neue Fassung heißt „Name V2“, landet im selben Teams-Ordner und ersetzt die alte in der Liste.
     Die alten Fassungen bleiben erhalten (im Dokument unter „Frühere Fassungen“) und lassen sich wieder zur aktuellen machen.
   - Jedes Dokument hat ein Stand-Datum (änderbar). Nichts wird gelöscht oder überschrieben. */
(function(){
  if(typeof dkUpload!=="function") return;
  function iso(t){ var d=new Date(t||Date.now()); return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate()) }
  function de(s){ var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s||""); return m?m[3]+"."+m[2]+"."+m[1]:"" }
  function toIso(s){ var m=/^(\d{2})\.(\d{2})\.(\d{4})$/.exec(String(s||"").trim()); return m?m[3]+"-"+m[2]+"-"+m[1]:"" }
  var ISO=/^\d{4}-\d{2}-\d{2}$/;
  function clean(raw){
    var n=String(raw||"").replace(/\.[^.]+$/,"").replace(/_/g," ").replace(/\s+/g," ").trim();
    if(!n||/^(img|dsc|dscn|scan|image|bild|foto|photo|dokument|document|pxl|screenshot)[\s-]*[\d\s-]*$/i.test(n)||/^\d+$/.test(n)){ var d=new Date(); n="Dokument vom "+pad(d.getDate())+"."+pad(d.getMonth()+1)+"."+d.getFullYear()+" "+pad(d.getHours())+"."+pad(d.getMinutes()) }
    return n.slice(0,100);
  }
  function root(n){
    return String(n||"").toLowerCase().replace(/\.[^.]+$/,"").replace(/_/g," ")
      .replace(/\b\d{4}-\d{2}-\d{2}\b/g," ").replace(/\b\d{8}\b/g," ")
      .replace(/\s*\(\d+\)\s*$/,"").replace(/[\s-]*\b(v|ver|version|fassung|rev|index|stand)[\s.-]*\d{1,3}\s*$/i,"")
      .replace(/[^a-z0-9äöüß]+/g," ").trim();
  }
  function docs(){ return dkDocs(S.project) }
  /* Version 6.8 hat das Stand-Datum im Feld "st" gespeichert. Dort steht aber die Auswahl für den Einsatzbrief (mon/dem/both).
     Das Datum gehört in "sd" (Stand, Freitext, wie im Dokumentformular). Alte Einträge werden hier umgezogen. */
  function mig(pr){
    try{ dkDocs(pr).forEach(function(d){ if(ISO.test(d.st||"")){ if(!d.sd) d.sd=de(d.st); delete d.st; pjSet(pr,"dc",d) } }) }catch(e){}
  }
  function migAll(){
    try{ for(var i=0;i<localStorage.length;i++){ var k=localStorage.key(i); if(k&&k.indexOf("bf_tasks|")===0) mig(k.slice(9)) } }catch(e){}
  }
  setTimeout(migAll,2500);
  var rsel=window.rmDocSel;
  if(typeof rsel==="function") window.rmDocSel=function(){ return rsel.apply(this,arguments).filter(function(d){ return !ISO.test(d.st||"") }) };
  function ver(d){ return d.v||1 }
  function found(name){ var r=root(name); if(!r) return null; var l=docs().filter(function(d){ return !d.sup&&root(d.n)===r }); l.sort(function(a,b){ return ver(b)-ver(a) }); return l[0]||null }
  function ask(old,nm){
    return new Promise(function(res){
      var d=document.createElement("div"); d.className="mf-dlg"; d.style.zIndex=120;
      d.innerHTML='<div class="mf-box"><h3>„'+esc(old.n)+'“ gibt es schon</h3><div class="help" style="margin:0 0 10px">Ist „'+esc(nm)+'“ eine neue Fassung davon? Die alte bleibt erhalten und ist unter „Frühere Fassungen“ abrufbar.</div>'
        +'<div class="mf-locs" style="grid-template-columns:1fr"><button type="button" data-a="v" class="primary">Ja, neue Fassung (V'+(ver(old)+1)+')</button><button type="button" data-a="n">Nein, eigenes Dokument</button></div><button type="button" class="mf-x" data-a="x">Abbrechen</button></div>';
      document.body.appendChild(d);
      d.addEventListener("click",function(e){ var b=e.target.closest("[data-a]"); if(!b) return; d.remove(); res(b.getAttribute("data-a")) });
    });
  }
  function base(old){ return String(old.n).replace(/[\s_-]*\b[vV]\d{1,3}\s*$/,"").trim() }
  var up=window.dkUpload;
  window.dkUpload=function(file){
    var pr=S.project; if(!pr||!file) return up.apply(this,arguments);
    var ext=(/\.[^.]+$/.exec(file.name||"")||[""])[0], nm=clean(file.name), old=found(nm);
    function go(f,ord){
      var before={}; docs().forEach(function(d){ before[d.id]=1 });
      var sel=document.getElementById("dkOrd"), sv=sel?sel.value:"";
      if(ord&&sel&&!sv) sel.value=ord;
      return Promise.resolve(up.call(window,f)).then(function(r){ if(sel) sel.value=sv; return r },function(e){ if(sel) sel.value=sv; throw e }).then(function(r){
        var nd=docs().filter(function(d){ return !before[d.id] })[0]; return {r:r,nd:nd};
      });
    }
    function mk(n){ try{ return new File([file],n+ext,{type:file.type}) }catch(e){ return file } }
    if(!old) return go(mk(nm)).then(function(o){ if(o.nd){ o.nd.sd=de(iso()); pjSet(pr,"dc",o.nd); try{ dkRender() }catch(e){} } return o.r });
    return ask(old,nm).then(function(a){
      if(a==="x") return;
      if(a==="n") return go(mk(nm)).then(function(o){ if(o.nd){ o.nd.sd=de(iso()); pjSet(pr,"dc",o.nd); try{ dkRender() }catch(e){} } return o.r });
      var v=ver(old)+1, nn=base(old)+" V"+v, ord=old.tf&&old.tf.o||old.tq||"";
      return go(mk(nn),ord).then(function(o){
        var nd=o.nd; if(!nd) return o.r;
        nd.v=v; nd.vor=old.id; nd.sd=de(iso()); nd.n=nn; nd.m=Date.now(); pjSet(pr,"dc",nd);
        old.sup=nd.id; old.m=Date.now(); pjSet(pr,"dc",old);
        toast("„"+nn+"“ ist jetzt die aktuelle Fassung."); try{ dkRender() }catch(e){} return o.r;
      });
    });
  };
  /* Liste: überholte Fassungen ausblenden, Fassung und Stand anzeigen */
  var di=window.dkItems;
  window.dkItems=function(){
    var pr=S.project; if(pr) mig(pr); var out=di.apply(this,arguments), m={}; docs().forEach(function(d){ m[d.id]=d });
    out=out.filter(function(x){ return !(x.kind==="dc"&&m[x.id]&&m[x.id].sup) });
    out.forEach(function(x){ var d=x.kind==="dc"&&m[x.id]; if(!d) return; var a=[]; if(ver(d)>1) a.push("Fassung "+ver(d)); if(d.sd) a.push("Stand "+d.sd); if(a.length) x.sub=[x.sub,a.join(" · ")].filter(Boolean).join(" · ") });
    return out;
  };
  /* Dokumentansicht: Stand und frühere Fassungen */
  function chain(d){
    var all=docs(), map={}; all.forEach(function(x){ map[x.id]=x });
    var l=[d], c=d, g=0; while(c.vor&&map[c.vor]&&g++<50){ c=map[c.vor]; l.push(c) }
    c=d; g=0; while(c.sup&&map[c.sup]&&g++<50){ c=map[c.sup]; l.unshift(c) }
    return l;   /* neueste zuerst */
  }
  function box(){
    var b=document.getElementById("dkvVer"); if(b) return b;
    var body=document.getElementById("dkvBody"); if(!body) return null;
    b=document.createElement("div"); b.id="dkvVer"; b.className="rmc"; body.parentNode.insertBefore(b,body);
    b.addEventListener("click",function(e){
      var o=e.target.closest("[data-dkver]"); if(o){ dkView(o.getAttribute("data-dkver")); return }
      var cur=e.target.closest("[data-dkcur]"); if(cur){
        var pr=S.project, d=docs().filter(function(x){ return x.id===dk.open })[0]; if(!d) return;
        chain(d).forEach(function(x){ if(x.id===d.id) delete x.sup; else x.sup=d.id; x.m=Date.now(); pjSet(pr,"dc",x) });
        toast("„"+d.n+"“ ist jetzt die aktuelle Fassung."); dkView(d.id); dkRender() }
    });
    b.addEventListener("change",function(e){ if(e.target.id!=="dkvStand") return;
      var d=docs().filter(function(x){ return x.id===dk.open })[0]; if(!d) return; d.sd=de(e.target.value||iso()); d.m=Date.now(); pjSet(S.project,"dc",d); dkRender() });
    return b;
  }
  function paint(id){
    var b=box(); if(!b) return; var d=docs().filter(function(x){ return x.id===id })[0]; if(!d){ b.innerHTML=""; return }
    var ch=chain(d), h='<div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><label for="dkvStand" class="sub" style="margin:0">Stand</label><input type="date" id="dkvStand" value="'+esc(toIso(d.sd)||iso(d.t||d.m))+'">'+(ver(d)>1?'<b>Fassung '+ver(d)+'</b>':"")+(d.sup?'<span class="help" style="margin:0">überholt</span><button type="button" class="small" data-dkcur="1">Zur aktuellen Fassung machen</button>':"")+'</div>';
    var oth=ch.filter(function(x){ return x.id!==d.id });
    if(oth.length) h+='<div class="help" style="margin:6px 0 2px">Fassungen:</div><div class="row" style="gap:6px;flex-wrap:wrap">'+oth.map(function(x){ return '<button type="button" class="small" data-dkver="'+esc(x.id)+'">'+esc(x.n)+(x.sd?" · "+x.sd:"")+(x.sup?"":" (aktuell)")+'</button>' }).join("")+'</div>';
    b.innerHTML=h;
  }
  var dv=window.dkView;
  window.dkView=function(id){ if(S.project) mig(S.project); var r=dv.apply(this,arguments); paint(id); return r };
})();
