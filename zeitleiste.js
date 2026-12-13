"use strict";
/* M26: Vorher / Nachher je Ort. Aus den Fotos dieses Geräts (nach Aufnahmezeit) wählst du ein Vorher- und ein Nachher-Foto
   desselben Ortes und vergleichst sie mit einem Schieber. „Als Bild teilen“ erzeugt ein Vergleichsbild (nebeneinander, mit Datum)
   für Mail oder Präsentation. Es wird nichts gesendet oder gelöscht. Zugang: Startseite → Projektkarte → „Vorher / Nachher“.
   Schalter: bf_zlinieoff=true. */
(function(){
  if(store.get("bf_zlinieoff",false)===true) return;
  var cur={loc:"",a:0,b:0,urls:[]};
  function photos(pr){ return (S.photos||[]).filter(function(p){ return p&&p.project===pr&&!p.deleted&&!p.fail&&p.blob }).sort(function(a,b){ return (a.time||0)-(b.time||0) }) }
  function byLoc(pr){ var m={}; photos(pr).forEach(function(p){ var k=p.loc||"–"; (m[k]=m[k]||[]).push(p) }); return m }
  function fmt(t){ return new Date(t).toLocaleString("de-DE",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"}) }
  function close(){ var d=document.getElementById("zlDlg"); if(d) d.remove(); cur.urls.forEach(function(u){ try{ URL.revokeObjectURL(u) }catch(e){} }); cur.urls=[] }
  function url(p){ var u=URL.createObjectURL(p.annBlob||p.blob); cur.urls.push(u); return u }
  window.zlHas=function(pr){ var m=byLoc(pr), k; for(k in m) if(m[k].length>=2) return true; return false };
  function paint(){
    var d=document.getElementById("zlDlg"); if(!d) return; var m=byLoc(S.project), l=m[cur.loc]||[]; if(!l.length) return;
    cur.urls.forEach(function(u){ try{ URL.revokeObjectURL(u) }catch(e){} }); cur.urls=[];
    if(cur.a>=l.length) cur.a=0; if(cur.b>=l.length) cur.b=l.length-1;
    var opts=l.map(function(p,i){ return '<option value="'+i+'">'+esc(fmt(p.time))+'</option>' }).join("");
    var so=Object.keys(m).filter(function(k){ return m[k].length>=2 }).map(function(k){ return '<option value="'+esc(k)+'"'+(k===cur.loc?" selected":"")+'>'+esc(k)+' ('+m[k].length+' Fotos)</option>' }).join("");
    d.querySelector("[data-zl=body]").innerHTML='<label class="sub" for="zlLoc">Ort</label><select id="zlLoc" style="width:100%;min-height:44px;font:inherit">'+so+'</select>'
      +'<div style="position:relative;margin-top:8px;background:#000;border-radius:10px;overflow:hidden;line-height:0;touch-action:pan-y"><img id="zlA" alt="Vorher" src="'+url(l[cur.a])+'" style="width:100%;max-height:60vh;object-fit:contain;display:block">'
      +'<img id="zlB" alt="Nachher" src="'+url(l[cur.b])+'" style="position:absolute;inset:0;width:100%;height:100%;object-fit:contain;clip-path:inset(0 0 0 50%)">'
      +'<div id="zlL" style="position:absolute;top:0;bottom:0;left:50%;width:3px;background:#fff;box-shadow:0 0 4px #000"></div>'
      +'<span style="position:absolute;left:8px;top:8px;background:rgba(0,0,0,.6);color:#fff;padding:2px 8px;border-radius:6px;font-size:12px;line-height:1.4">Vorher</span><span style="position:absolute;right:8px;top:8px;background:rgba(0,0,0,.6);color:#fff;padding:2px 8px;border-radius:6px;font-size:12px;line-height:1.4">Nachher</span></div>'
      +'<input id="zlS" type="range" min="0" max="100" value="50" aria-label="Schieber Vorher/Nachher" style="width:100%;margin:8px 0;min-height:36px">'
      +'<div class="row" style="gap:8px;flex-wrap:wrap"><label class="sub" style="flex:1">Vorher<select id="zlSa" style="width:100%;min-height:40px;font:inherit">'+opts+'</select></label><label class="sub" style="flex:1">Nachher<select id="zlSb" style="width:100%;min-height:40px;font:inherit">'+opts+'</select></label></div>';
    document.getElementById("zlSa").value=String(cur.a); document.getElementById("zlSb").value=String(cur.b);
  }
  window.zlOpen=function(){
    if(!S.project){ toast("Wähle zuerst ein Projekt."); return }
    var m=byLoc(S.project), ks=Object.keys(m).filter(function(k){ return m[k].length>=2 }).sort(function(a,b){ return m[b].length-m[a].length });
    if(!ks.length){ toast("Für Vorher/Nachher braucht ein Ort mindestens 2 Fotos auf diesem Gerät."); return }
    close(); cur.loc=ks[0]; cur.a=0; cur.b=m[cur.loc].length-1;
    var el=document.createElement("div"); el.id="zlDlg"; el.style.cssText="position:fixed;inset:0;z-index:9300;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:8px";
    el.innerHTML='<div role="dialog" aria-label="Vorher / Nachher" style="background:var(--surface,#fff);width:100%;max-width:760px;max-height:96vh;overflow:auto;border-radius:14px;padding:12px"><div style="display:flex;justify-content:space-between;align-items:center"><h2 style="margin:0;font-size:18px">Vorher / Nachher</h2><button type="button" class="small" data-zl="x">Schließen</button></div><div data-zl="body"></div>'
      +'<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button type="button" class="small primary" data-zl="share">Als Bild teilen</button></div><div class="sub" id="zlMsg" style="margin-top:6px"></div></div>';
    document.body.appendChild(el); paint();
  };
  function compose(){
    var l=byLoc(S.project)[cur.loc]||[], pa=l[cur.a], pb=l[cur.b]; if(!pa||!pb) return Promise.reject(new Error("Kein Foto"));
    return Promise.all([blobToImage(pa.annBlob||pa.blob),blobToImage(pb.annBlob||pb.blob)]).then(function(im){
      var H=1100, wa=Math.round(im[0].width*H/im[0].height), wb=Math.round(im[1].width*H/im[1].height), gap=12, hd=64, W=wa+wb+gap, sc=Math.min(1,2400/W); 
      var c=document.createElement("canvas"); c.width=Math.round(W*sc); c.height=Math.round((H+hd)*sc); var x=c.getContext("2d"); x.scale(sc,sc);
      x.fillStyle="#fff"; x.fillRect(0,0,W,H+hd); x.drawImage(im[0],0,hd,wa,H); x.drawImage(im[1],wa+gap,hd,wb,H);
      x.fillStyle="#111"; x.font="bold 26px sans-serif"; x.textBaseline="middle"; x.fillText("VORHER · "+fmt(pa.time),10,hd/2); x.fillText("NACHHER · "+fmt(pb.time),wa+gap+10,hd/2);
      x.font="18px sans-serif"; x.textAlign="right"; x.fillText(S.project+" · "+cur.loc,W-10,hd/2+0); return canvasBlob(c,0.85);
    });
  }
  document.addEventListener("input",function(e){ var t=e.target; if(!t||!t.id) return;
    if(t.id==="zlS"){ var B=document.getElementById("zlB"), L=document.getElementById("zlL"); if(B) B.style.clipPath="inset(0 0 0 "+t.value+"%)"; if(L) L.style.left=t.value+"%" } });
  document.addEventListener("change",function(e){ var t=e.target; if(!t||!t.id) return;
    if(t.id==="zlLoc"){ cur.loc=t.value; var l=byLoc(S.project)[cur.loc]||[]; cur.a=0; cur.b=Math.max(0,l.length-1); paint() }
    else if(t.id==="zlSa"){ cur.a=+t.value; paint() } else if(t.id==="zlSb"){ cur.b=+t.value; paint() } });
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("#zlDlg [data-zl]"); if(!b) return; var a=b.getAttribute("data-zl");
    if(a==="x") close();
    else if(a==="share"){ var m=document.getElementById("zlMsg"); if(m) m.textContent="Bild wird erstellt …";
      compose().then(function(bl){ return deliver(bl,(typeof safeName==="function"?safeName(S.project+"_"+cur.loc):"Vergleich")+"_Vorher_Nachher.jpg","image/jpeg") }).then(function(){ if(m) m.textContent="Vergleichsbild bereitgestellt. Es wurde nichts gesendet." },function(){ if(m) m.textContent="Das Bild konnte nicht erstellt werden." }) }
  });
})();
