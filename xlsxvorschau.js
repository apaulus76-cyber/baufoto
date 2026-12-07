"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 7.3: Vorschau für Excel-Dateien (.xlsx) im Viewer von „Dokumente“ und „Teams-Dateien“. Rein lesend, ohne externe Bibliothek.
   Gezeigt werden Tabellenblätter als Tabelle (Texte, Zahlen, Wahrheitswerte wie gespeichert; Formeln mit ihrem zuletzt berechneten Wert).
   Grenzen zum Schutz des Geräts: je Blatt höchstens 300 Zeilen und 40 Spalten. Formatierung, Diagramme und Bilder werden nicht dargestellt.
   Mit „Teilen“ lässt sich die Datei in Excel öffnen. Abschalten: localStorage bf_xlsxoff = true. */
(function(){
  if(typeof tfView!=="function") return;
  var XLSX="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", MR=300, MC=40;
  /* ---- Entpacken ---- */
  function inflate(u8){
    if(typeof DecompressionStream==="undefined") return Promise.reject(new Error("Dieser Browser kann die Datei nicht entpacken (Safari 16.4 oder neuer nötig)"));
    var ds=new DecompressionStream("deflate-raw"), w=ds.writable.getWriter(); w.write(u8); w.close();
    return new Response(ds.readable).arrayBuffer().then(function(b){ return new Uint8Array(b) });
  }
  function unzip(buf){
    var u=new Uint8Array(buf), dv=new DataView(u.buffer,u.byteOffset,u.byteLength), e=-1, i, files={}, dec=new TextDecoder("utf-8");
    for(i=u.length-22;i>=Math.max(0,u.length-70000);i--){ if(dv.getUint32(i,true)===0x06054b50){ e=i; break } }
    if(e<0) throw new Error("Das ist keine Excel-Datei (.xlsx)");
    var n=dv.getUint16(e+10,true), p=dv.getUint32(e+16,true);
    for(i=0;i<n;i++){
      if(dv.getUint32(p,true)!==0x02014b50) break;
      var meth=dv.getUint16(p+10,true), csz=dv.getUint32(p+20,true), nl=dv.getUint16(p+28,true), xl=dv.getUint16(p+30,true), cl=dv.getUint16(p+32,true), lo=dv.getUint32(p+42,true), name=dec.decode(u.subarray(p+46,p+46+nl));
      p+=46+nl+xl+cl;
      (function(name,meth,csz,lo){
        files[name]=function(){ var lnl=dv.getUint16(lo+26,true), lxl=dv.getUint16(lo+28,true), st=lo+30+lnl+lxl, d=u.subarray(st,st+csz); return meth===0?Promise.resolve(d):meth===8?inflate(d):Promise.reject(new Error("Unbekanntes Packformat")) };
      })(name,meth,csz,lo);
    }
    return files;
  }

  function dec(){ return new TextDecoder("utf-8") }
  function xml(files,name){ return files[name]?files[name]().then(function(d){ var x=new DOMParser().parseFromString(dec().decode(d),"text/xml"); if(x.getElementsByTagName("parsererror").length) throw new Error("Der Inhalt ist nicht lesbar"); return x }):Promise.resolve(null) }
  function colN(ref){ var m=/^([A-Z]+)/.exec(ref||""), n=0; if(!m) return -1; for(var i=0;i<m[1].length;i++) n=n*26+(m[1].charCodeAt(i)-64); return n-1 }
  function colL(n){ var s=""; n++; while(n>0){ var r=(n-1)%26; s=String.fromCharCode(65+r)+s; n=Math.floor((n-1)/26) } return s }
  function txt(el){ var o=""; [].forEach.call(el.getElementsByTagName("t"),function(t){ o+=t.textContent }); return o }
  function parseSheet(x,sst){
    var rows=[], maxc=0, trunc=false;
    [].forEach.call(x.getElementsByTagName("row"),function(r){
      var rn=(+r.getAttribute("r")||rows.length+1)-1; if(rn>=MR){ trunc=true; return }
      var cells=[]; [].forEach.call(r.getElementsByTagName("c"),function(c){
        var ci=colN(c.getAttribute("r")); if(ci<0) return; if(ci>=MC){ trunc=true; return }
        var t=c.getAttribute("t"), v=c.getElementsByTagName("v")[0], val="";
        if(t==="s") val=sst[+(v&&v.textContent)]||""; else if(t==="inlineStr") val=txt(c); else if(t==="b") val=(v&&v.textContent==="1")?"WAHR":"FALSCH"; else val=v?v.textContent:"";
        cells[ci]=val; if(ci+1>maxc) maxc=ci+1 });
      rows[rn]=cells;
    });
    return {rows:rows,cols:maxc,trunc:trunc};
  }
  function table(sh){
    var t=document.createElement("table"); t.style.cssText="border-collapse:collapse;font:13px/1.35 system-ui,-apple-system,sans-serif;color:#111;background:#fff";
    var hd=document.createElement("tr"), th=document.createElement("th"); th.style.cssText="background:#e8ecf1;border:1px solid #c9d0da;padding:2px 6px;position:sticky;top:0"; hd.appendChild(th);
    for(var c=0;c<sh.cols;c++){ var h=document.createElement("th"); h.textContent=colL(c); h.style.cssText=th.style.cssText; hd.appendChild(h) } t.appendChild(hd);
    for(var r=0;r<sh.rows.length;r++){ var row=sh.rows[r]; if(!row) continue; var tr=document.createElement("tr"), n=document.createElement("th"); n.textContent=r+1; n.style.cssText="background:#e8ecf1;border:1px solid #c9d0da;padding:2px 6px;text-align:right;font-weight:600";
      tr.appendChild(n); for(var k=0;k<sh.cols;k++){ var td=document.createElement("td"), v=row[k]==null?"":row[k]; td.textContent=v; td.style.cssText="border:1px solid #d6dbe3;padding:2px 6px;white-space:pre-wrap;max-width:320px;vertical-align:top"+(v!==""&&/^-?\d+([.,]\d+)?(E[+-]?\d+)?$/.test(v)?";text-align:right":""); tr.appendChild(td) } t.appendChild(tr) }
    return t;
  }
  /* Excel-Datei (Blob/ArrayBuffer) -> Promise<Element> */
  window.xlsxPreview=function(src){
    var make=function(buf){
      var files=unzip(buf); if(!files["xl/workbook.xml"]) throw new Error("Das ist keine Excel-Datei (.xlsx)");
      return Promise.all([xml(files,"xl/workbook.xml"),xml(files,"xl/_rels/workbook.xml.rels"),xml(files,"xl/sharedStrings.xml")]).then(function(r){
        var rels={}; if(r[1]) [].forEach.call(r[1].getElementsByTagName("Relationship"),function(e){ rels[e.getAttribute("Id")]=String(e.getAttribute("Target")||"").replace(/^\/?(xl\/)?/,"xl/") });
        var sst=[]; if(r[2]) [].forEach.call(r[2].getElementsByTagName("si"),function(si){ sst.push(txt(si)) });
        var sheets=[]; [].forEach.call(r[0].getElementsByTagName("sheet"),function(s){ var id=s.getAttribute("r:id")||s.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships","id"); sheets.push({n:s.getAttribute("name")||"Blatt",p:rels[id]}) });
        if(!sheets.length) throw new Error("Die Datei enthält keine Tabellenblätter");
        var box=document.createElement("div"), tabs=document.createElement("div"), view=document.createElement("div"), cache={};
        tabs.style.cssText="display:flex;gap:6px;flex-wrap:wrap;margin:0 0 8px"; view.style.cssText="overflow:auto;max-height:78vh;background:#fff;border-radius:6px;padding:4px"; box.appendChild(tabs); box.appendChild(view);
        function show(i){
          [].forEach.call(tabs.children,function(b,j){ b.setAttribute("aria-pressed",j===i?"true":"false"); b.style.fontWeight=j===i?"700":"400" });
          view.textContent="Blatt wird gelesen …";
          var s=sheets[i], p=cache[i]||(cache[i]=s.p&&files[s.p]?xml(files,s.p).then(function(x){ return parseSheet(x,sst) }):Promise.reject(new Error("Blatt nicht gefunden")));
          p.then(function(sh){ view.innerHTML=""; if(!sh.cols){ view.textContent="Dieses Blatt ist leer."; return } view.appendChild(table(sh)); if(sh.trunc){ var n=document.createElement("div"); n.style.cssText="font-size:12px;color:#555;margin:6px 2px"; n.textContent="Gekürzt: gezeigt werden höchstens "+MR+" Zeilen und "+MC+" Spalten. Mit „Teilen“ öffnest du die ganze Datei in Excel."; view.appendChild(n) } },function(e){ view.textContent="Blatt nicht lesbar: "+e.message });
        }
        sheets.forEach(function(s,i){ var b=document.createElement("button"); b.type="button"; b.className="small"; b.textContent=s.n; b.onclick=function(){ show(i) }; tabs.appendChild(b) });
        show(0); return box;
      });
    };
    return (src&&src.arrayBuffer?src.arrayBuffer():Promise.resolve(src)).then(make);
  };
  var otv=window.tfView;
  window.tfView=function(rec){
    var r=otv.apply(this,arguments);
    if(store.get("bf_xlsxoff",false)===true||!rec||!(rec.type===XLSX||/\.xlsx$/i.test(rec.name||""))||!rec.blob) return r;
    var body=document.getElementById("tfVBody"); if(!body) return r;
    body.textContent="Excel-Datei wird aufbereitet …";
    window.xlsxPreview(rec.blob).then(function(el){
      if(!body.isConnected) return; body.innerHTML="";
      var hint=document.createElement("div"); hint.style.cssText="font-size:12px;opacity:.8;margin:2px 0 6px;color:#fff"; hint.textContent="Vorschau der Tabellenblätter: Formatierung, Diagramme und Bilder werden nicht gezeigt. Mit „Teilen“ öffnest du die Datei in Excel.";
      body.appendChild(hint); body.appendChild(el);
    },function(e){ if(body.isConnected) body.textContent="Die Excel-Datei lässt sich hier nicht anzeigen: "+(e&&e.message?e.message:"unbekannter Fehler")+". Mit „Teilen“ öffnest du sie in Excel." });
    return r;
  };
})();
