"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Vorschau für Word-Dateien (.docx), z. B. Protokolle aus Teams.
   Die Datei wird auf dem Gerät entpackt und gelesen (nichts wird hochgeladen, keine externe Dienste). Dargestellt werden Überschriften, Absätze
   mit Fett/Kursiv/Unterstreichen/Farbe/Größe, Ausrichtung, Aufzählungen, Tabellen (Spaltenbreiten, verbundene Spalten, Hintergrund) und Bilder.
   Kopf-/Fußzeilen und Seitenumbrüche zeigt die Vorschau nicht, das sieht in Word etwas anders aus. Der Text kommt nur als Text in die Seite (kein HTML aus der Datei). */
(function(){
  if(typeof tfView!=="function") return;
  var NW="http://schemas.openxmlformats.org/wordprocessingml/2006/main", NR="http://schemas.openxmlformats.org/officeDocument/2006/relationships", NA="http://schemas.openxmlformats.org/drawingml/2006/main", NWP="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing";
  var DOCX="application/vnd.openxmlformats-officedocument.wordprocessingml.document";

  /* ---- Entpacken ---- */
  function inflate(u8){
    if(typeof DecompressionStream==="undefined") return Promise.reject(new Error("Dieser Browser kann die Datei nicht entpacken (Safari 16.4 oder neuer nötig)"));
    var ds=new DecompressionStream("deflate-raw"), w=ds.writable.getWriter(); w.write(u8); w.close();
    return new Response(ds.readable).arrayBuffer().then(function(b){ return new Uint8Array(b) });
  }
  function unzip(buf){
    var u=new Uint8Array(buf), dv=new DataView(u.buffer,u.byteOffset,u.byteLength), e=-1, i, files={}, dec=new TextDecoder("utf-8");
    for(i=u.length-22;i>=Math.max(0,u.length-70000);i--){ if(dv.getUint32(i,true)===0x06054b50){ e=i; break } }
    if(e<0) throw new Error("Das ist keine Word-Datei (.docx)");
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

  /* ---- XML-Hilfen ---- */
  function kids(el,name){ var o=[]; for(var c=el.firstElementChild;c;c=c.nextElementSibling) if(c.localName===name&&c.namespaceURI===NW) o.push(c); return o }
  function kid(el,name){ return el?kids(el,name)[0]||null:null }
  function val(el){ return el?el.getAttributeNS(NW,"val"):null }
  function on(el){ if(!el) return false; var v=val(el); return !(v==="0"||v==="false"||v==="off"||v==="none") }
  function hex(c){ return c&&/^[0-9a-fA-F]{6}$/.test(c)?"#"+c:"" }

  /* ---- Inhalt ---- */
  function render(doc,rels,media){
    var out=document.createElement("div");
    function img(run){
      var bl=run.getElementsByTagNameNS(NA,"blip")[0]; if(!bl) return null;
      var id=bl.getAttributeNS(NR,"embed"), url=media[rels[id]]; if(!url) return null;
      var im=document.createElement("img"), ex=run.getElementsByTagNameNS(NWP,"extent")[0]; im.src=url; im.alt=""; im.style.maxWidth="100%"; im.style.height="auto";
      if(ex){ var w=Math.round((+ex.getAttribute("cx")||0)/9525); if(w>0) im.style.width=w+"px" }
      return im;
    }
    function run(r,parent){
      var rp=kid(r,"rPr"), sp=document.createElement("span"), st=sp.style;
      if(rp){ if(on(kid(rp,"b"))) st.fontWeight="700"; if(on(kid(rp,"i"))) st.fontStyle="italic"; var u=kid(rp,"u"); if(u&&val(u)!=="none") st.textDecoration="underline"; if(on(kid(rp,"strike"))) st.textDecoration=(st.textDecoration?st.textDecoration+" ":"")+"line-through";
        var c=kid(rp,"color"); if(c&&hex(val(c))) st.color=hex(val(c)); var sz=kid(rp,"sz"); if(sz&&+val(sz)>0) st.fontSize=(+val(sz)/2)+"pt"; if(on(kid(rp,"caps"))) st.textTransform="uppercase" }
      for(var c2=r.firstElementChild;c2;c2=c2.nextElementSibling){
        var ln=c2.localName;
        if(ln==="t") sp.appendChild(document.createTextNode(c2.textContent));
        else if(ln==="tab") sp.appendChild(document.createTextNode("    "));
        else if(ln==="br"||ln==="cr") sp.appendChild(document.createElement("br"));
        else if(ln==="noBreakHyphen") sp.appendChild(document.createTextNode("-"));
        else if(ln==="drawing"){ var im=img(c2); if(im) sp.appendChild(im) }
      }
      parent.appendChild(sp);
    }
    function inline(node,parent){
      for(var c=node.firstElementChild;c;c=c.nextElementSibling){
        if(c.namespaceURI!==NW) continue;
        if(c.localName==="r") run(c,parent);
        else if(c.localName==="hyperlink"||c.localName==="ins"||c.localName==="smartTag"||c.localName==="sdt"||c.localName==="sdtContent"||c.localName==="fldSimple") inline(c,parent);
      }
    }
    function para(p){
      var pp=kid(p,"pPr"), ps=pp?val(kid(pp,"pStyle")):"", m=/^(?:heading|berschrift|überschrift)\s*(\d)$/i.exec(ps||""), tag="p", lvl=m?Math.min(3,+m[1]):0;
      if(/^(title|titel)$/i.test(ps||"")) lvl=1;
      var el=document.createElement(lvl?"h"+(lvl+1>4?4:lvl+1):"p"); if(lvl) el.style.margin="14px 0 6px";
      el.style.margin=el.style.margin||"0 0 6px"; el.style.whiteSpace="pre-wrap";
      if(pp){ var jc=val(kid(pp,"jc")); if(jc) el.style.textAlign=jc==="both"?"justify":(jc==="end"?"right":jc==="start"?"left":jc);
        if(kid(pp,"numPr")) el.appendChild(document.createTextNode("• "));
        var rp=kid(pp,"rPr"); if(rp&&on(kid(rp,"b"))&&lvl) el.style.fontWeight="700" }
      inline(p,el); if(!el.textContent&&!el.querySelector("img")) el.innerHTML="&nbsp;";
      return el;
    }
    function table(t){
      var tb=document.createElement("table"), pr=kid(t,"tblPr"), bd=pr?kid(pr,"tblBorders"):null, border=false;
      if(bd) for(var b=bd.firstElementChild;b;b=b.nextElementSibling){ var v=val(b); if(v&&v!=="nil"&&v!=="none") border=true }
      tb.style.cssText="border-collapse:collapse;width:100%;table-layout:fixed;margin:6px 0";
      var grid=kid(t,"tblGrid"), cols=grid?kids(grid,"gridCol").map(function(g){return +g.getAttributeNS(NW,"w")||0}):[], tot=cols.reduce(function(a,b){return a+b},0);
      if(tot>0){ var cg=document.createElement("colgroup"); cols.forEach(function(w){ var c=document.createElement("col"); c.style.width=(100*w/tot).toFixed(2)+"%"; cg.appendChild(c) }); tb.appendChild(cg) }
      kids(t,"tr").forEach(function(r){
        var tr=document.createElement("tr");
        kids(r,"tc").forEach(function(c){
          var td=document.createElement("td"), cp=kid(c,"tcPr"); td.style.cssText="vertical-align:top;padding:3px 6px;overflow-wrap:anywhere"+(border?";border:1px solid #999":"");
          if(cp){ var gs=kid(cp,"gridSpan"); if(gs&&+val(gs)>1) td.colSpan=+val(gs); var sh=kid(cp,"shd"), f=sh?sh.getAttributeNS(NW,"fill"):""; if(hex(f)) td.style.background=hex(f);
            var cb=kid(cp,"tcBorders"); if(cb&&!border){ for(var q=cb.firstElementChild;q;q=q.nextElementSibling){ var qv=val(q); if(qv&&qv!=="nil"&&qv!=="none"){ td.style.border="1px solid #999"; break } } } }
          body(c,td); tr.appendChild(td);
        });
        tb.appendChild(tr);
      });
      return tb;
    }
    function body(node,parent){
      for(var c=node.firstElementChild;c;c=c.nextElementSibling){
        if(c.namespaceURI!==NW) continue;
        if(c.localName==="p") parent.appendChild(para(c));
        else if(c.localName==="tbl") parent.appendChild(table(c));
        else if(c.localName==="sdt"){ var sc=kid(c,"sdtContent"); if(sc) body(sc,parent) }
      }
    }
    var b=doc.getElementsByTagNameNS(NW,"body")[0]; if(!b) throw new Error("Der Inhalt der Word-Datei fehlt");
    body(b,out); return out;
  }
  function relsOf(xml){
    var map={}; if(!xml) return map; var d=new DOMParser().parseFromString(xml,"text/xml");
    [].forEach.call(d.getElementsByTagName("Relationship"),function(r){ map[r.getAttribute("Id")]=String(r.getAttribute("Target")||"").replace(/^\/?(word\/)?/,"") });
    return map;
  }
  /* Word-Datei (Blob/ArrayBuffer) -> Promise<Element> */
  window.docxPreview=function(src){
    var make=function(buf){
      var files=unzip(buf), dec=new TextDecoder("utf-8");
      if(!files["word/document.xml"]) throw new Error("Das ist keine Word-Datei (.docx)");
      var pDoc=files["word/document.xml"]().then(function(d){ return dec.decode(d) }), pRel=files["word/_rels/document.xml.rels"]?files["word/_rels/document.xml.rels"]().then(function(d){ return dec.decode(d) }):Promise.resolve("");
      return Promise.all([pDoc,pRel]).then(function(r){
        var rels=relsOf(r[1]), media={}, jobs=[];
        Object.keys(rels).forEach(function(id){ var t="word/"+rels[id]; if(/^word\/media\/[^/]+\.(png|jpe?g|gif|bmp)$/i.test(t)&&files[t]) jobs.push(files[t]().then(function(d){ var ext=t.split(".").pop().toLowerCase(); media[rels[id]]=URL.createObjectURL(new Blob([d],{type:ext==="png"?"image/png":ext==="gif"?"image/gif":ext==="bmp"?"image/bmp":"image/jpeg"})) })) });
        return Promise.all(jobs).then(function(){
          var x=new DOMParser().parseFromString(r[0],"text/xml"); if(x.getElementsByTagName("parsererror").length) throw new Error("Der Inhalt der Word-Datei ist nicht lesbar");
          var el=render(x,rels,media); el.__urls=Object.keys(media).map(function(k){return media[k]}); return el;
        });
      });
    };
    return (src&&src.arrayBuffer?src.arrayBuffer():Promise.resolve(src)).then(make);
  };

  /* ---- Anzeige in „Teams-Dateien“ ---- */
  var otv=window.tfView;
  window.tfView=function(rec){
    var r=otv.apply(this,arguments);
    if(!rec||!(rec.type===DOCX||/\.docx$/i.test(rec.name||""))||!rec.blob) return r;
    var body=document.getElementById("tfVBody"); if(!body) return r;
    body.textContent="Word-Datei wird aufbereitet …";
    window.docxPreview(rec.blob).then(function(el){
      if(!body.isConnected) return;
      body.innerHTML=""; var hint=document.createElement("div"); hint.className="dxhint"; hint.style.cssText="font-size:12px;opacity:.8;margin:2px 0 6px;color:#fff"; hint.textContent="Vorschau: Seitenumbrüche, Kopf- und Fußzeilen sehen in Word etwas anders aus. Mit „Teilen“ öffnest du die Datei in Word.";
      var pg=document.createElement("div"); pg.className="dxpg"; pg.style.cssText="background:#fff;color:#111;padding:18px;max-width:860px;margin:0 auto;border-radius:6px;font:14px/1.45 system-ui,-apple-system,sans-serif;overflow-x:auto"; pg.appendChild(el);
      body.appendChild(hint); body.appendChild(pg);
    },function(e){ if(body.isConnected) body.textContent="Die Word-Datei lässt sich hier nicht anzeigen: "+(e&&e.message?e.message:"unbekannter Fehler")+". Mit „Teilen“ öffnest du sie in Word." });
    return r;
  };
})();
