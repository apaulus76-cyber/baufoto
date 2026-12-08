"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 7.5: QR-Etiketten je Raum und Direktlinks (auch für iOS-Kurzbefehle / Action-Button).
   QR-Etiketten (PDF, 8 je A4-Seite): Raumname, Etage und ein QR-Code. Scannen mit der Kamera öffnet BauLog und das Raum-Blatt (Foto, Mangel, Aufgabe).
   Der Code enthält NUR einen Kurzwert des Projektnamens und die Raum-ID, keine Namen oder Inhalte. Ein Fremder sieht damit nichts:
   ohne die Projektdaten auf dem Gerät (Anmeldung/Abgleich der Firma) passiert nichts.
   Direktlinks: …/#a=foto, #a=mangel, #a=aufgabe, #a=doks, #a=tag, #a=befehl (für Kurzbefehle). Eine letzte PDF-Seite enthält dazu QR-Codes.
   Abschalten: localStorage bf_rqoff = true. */
(function(){
  if(typeof qrMatrix!=="function"||typeof OdPdf!=="function"||typeof rmRooms!=="function") return;
  function off(){ return store.get("bf_rqoff",false)===true }
  function base(){ return location.origin+location.pathname }
  function h8(s){ var h=5381,i; s=String(s); for(i=0;i<s.length;i++) h=((h<<5)+h+s.charCodeAt(i))>>>0; var h2=2166136261; for(i=0;i<s.length;i++){ h2^=s.charCodeAt(i); h2=Math.imul(h2,16777619)>>>0 } return (h.toString(36)+h2.toString(36)).slice(0,8) }
  function link(pr,id){ return base()+"#bl="+h8(pr)+"."+id }
  function drawQr(d,text,x,y,size){
    var M=qrMatrix(text), n=M.length, q=2, c=size/(n+2*q); d.rect(x,y,size,size,"#FFFFFF");
    for(var r=0;r<n;r++){ var c0=-1; for(var k=0;k<=n;k++){ var dark=k<n&&M[r][k]; if(dark&&c0<0) c0=k; if(!dark&&c0>=0){ d.rect(x+(c0+q)*c,y+(r+q)*c,(k-c0)*c+0.3,c+0.3,"#000000"); c0=-1 } } }
  }
  function label(d,col,row,title,sub,url){
    var w=257,h=190,x=40+col*(w+1), y=40+row*(h+4); d.rect(x,y,w,h,"#FFFFFF","#9AA7B5");
    drawQr(d,url,x+8,y+30,128); d.text(x+8,y+18,d.fit("BauLog · scannen",w-16,8.5,false),8.5,false,"#667085");
    var ln=d.wrap(title,w-150,15,true,3); ln.forEach(function(l,i){ d.text(x+146,y+56+i*19,l,15,true) });
    if(sub) d.wrap(sub,w-150,9,false,3).forEach(function(l,i){ d.text(x+146,y+56+ln.length*19+6+i*12,l,9,false,"#667085") });
  }
  function make(pr){
    var rooms=rmRooms(pr), d=new OdPdf(), i, per=8;
    for(i=0;i<rooms.length;i++){ if(i%per===0) d.page(); var r=rooms[i], k=i%per; label(d,k%2,Math.floor(k/2),r.n||"Raum",(r.fl?r.fl+" · ":"")+pr,link(pr,r.id)) }
    d.page(); var G=[["Foto aufnehmen","#a=foto"],["Mangel melden","#a=mangel"],["Aufgabe anlegen","#a=aufgabe"],["Dokumente","#a=doks"],["Tagesabschluss","#a=tag"],["Befehl / Sprache","#a=befehl"]];
    G.forEach(function(g,k){ label(d,k%2,Math.floor(k/2),g[0],"Direktlink (z. B. für Kurzbefehle)",base()+g[1]) });
    return {n:(typeof safeName==="function"?safeName(pr):pr)+"_QR_Etiketten.pdf",b:d.build("BauLog · QR-Etiketten · "+pr),count:rooms.length};
  }
  function open(){ if(off()) return; if(!S.project) return toast("Wähle zuerst ein Projekt."); var r=make(S.project); deliver(r.b,r.n,"application/pdf").then(function(){ toast("QR-Etiketten: "+r.count+" Raum/Räume + Direktlinks.") }) }
  window.rqOpen=open; window.rqLink=link; window.rqHash=h8;
  /* Knopf im Räume-Reiter */
  var oP=window.pjRender; window.pjRender=function(){ var r=oP.apply(this,arguments);
    try{ if(!off()&&typeof pj!=="undefined"&&pj.tab==="rm"&&!document.getElementById("rqBtn")){ var a=document.getElementById("rfBtn")||document.querySelector('#pjBody [data-r="briefAll"]'); if(a){ var b=document.createElement("button"); b.type="button"; b.id="rqBtn"; b.setAttribute("data-rq","go"); b.textContent="QR-Etiketten (PDF)"; b.style.cssText="margin:0 0 8px 8px"; a.parentNode.insertBefore(b,a.nextSibling) } } }catch(e){} return r };
  document.addEventListener("click",function(e){ var b=e.target.closest&&e.target.closest('[data-rq="go"]'); if(b){ e.preventDefault(); e.stopImmediatePropagation(); open() } },true);
  /* Raum-Blatt */
  function iso(d){ return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate()) }
  function plus(n){ var d=new Date(); d.setDate(d.getDate()+n); return iso(d) }
  function closeRoom(){ var o=document.getElementById("rqSheet"); if(o) o.remove() }
  function room(pr,r){
    closeRoom(); var l=[]; try{ l=tkList(pr).filter(function(t){ return !t.del&&t.status!=="erledigt"&&t.mg&&t.lc===r.n }) }catch(e){}
    var nf=0; try{ nf=window.voPhotos?voPhotos(pr,r.id).length:0 }catch(e){}
    var o=document.createElement("div"); o.id="rqSheet"; o.style.cssText="position:fixed;left:8px;right:8px;bottom:8px;z-index:9050;background:var(--surface,#fff);border:1px solid var(--line,#d5dee9);border-radius:16px;box-shadow:0 8px 30px rgba(0,0,0,.25);padding:12px;max-width:560px;margin:0 auto";
    var B='border:1px solid var(--line,#d5dee9);border-radius:12px;padding:10px 12px;min-height:46px;font:inherit;font-weight:600;background:var(--surface,#fff);color:inherit;flex:1;';
    o.innerHTML='<div style="font-weight:700;font-size:16px">'+esc(r.n||"Raum")+'</div><div class="sub" style="margin-bottom:8px">'+esc(pr)+(r.fl?" · "+esc(r.fl):"")+" · "+l.length+" offene(r) Mangel/Mängel · "+nf+" Foto"+(nf===1?"":"s")+'</div>'
      +'<div style="display:flex;gap:6px;margin-bottom:8px"><button type="button" data-rqs="foto" style="'+B+'background:#1F4E9C;color:#fff;border-color:#1F4E9C">Foto aufnehmen</button><button type="button" data-rqs="x" style="'+B+'flex:0 0 auto">Schließen</button></div>'
      +'<input id="rqTxt" type="text" maxlength="200" placeholder="Text, z. B. Silikonfuge fehlt" style="width:100%;min-height:44px;margin-bottom:6px;font:inherit">'
      +'<div style="display:flex;gap:6px;margin-bottom:6px"><input id="rqWer" type="text" maxlength="60" placeholder="Zuständig (optional)" style="flex:1;min-height:44px;font:inherit"><select id="rqBis" style="min-height:44px;font:inherit"><option value="">ohne Frist</option><option value="1">morgen</option><option value="3">in 3 Tagen</option><option value="7">in 1 Woche</option></select></div>'
      +'<div style="display:flex;gap:6px"><button type="button" data-rqs="mg" style="'+B+'background:#B3261E;color:#fff;border-color:#B3261E">Mangel melden</button><button type="button" data-rqs="ak" style="'+B+'">Aufgabe anlegen</button></div>';
    document.body.appendChild(o);
    o.addEventListener("click",function(e){ var b=e.target.closest("[data-rqs]"); if(!b) return; var a=b.getAttribute("data-rqs"), txt=(document.getElementById("rqTxt").value||"").trim(), wer=(document.getElementById("rqWer").value||"").trim(), bs=document.getElementById("rqBis").value, bis=bs?plus(+bs):"";
      if(a==="x") return closeRoom();
      if(a==="foto"){ var loc=(r.vo&&r.vo[0])||(allLocs().indexOf(r.n)>=0?r.n:""); if(loc) chooseLoc(loc); closeRoom(); var c=document.getElementById("cam"); if(c) c.click(); return }
      if(!txt) return toast("Bitte einen Text eingeben.");
      var t=a==="mg"?tkAdd(pr,{was:"Mangel "+r.n+": "+txt,wer:wer,bis:bis,src:"app"}):tkAdd(pr,{was:r.n+": "+txt,wer:wer,bis:bis,src:"app"});
      if(t&&a==="mg") tkUpdate(pr,t.id,{mg:1,lc:r.n}); toast(t?(a==="mg"?"Mangel angelegt.":"Aufgabe angelegt."):"Gibt es schon."); closeRoom() });
  }
  /* Deep-Link-Auswertung */
  function handle(){
    if(off()) return; var h=location.hash||""; if(h.length<4) return; var m=/^#bl=([a-z0-9]{4,12})\.([\w\-]{1,40})$/.exec(h), a=/^#a=(foto|mangel|aufgabe|doks|tag|befehl)$/.exec(h);
    if(!m&&!a) return; try{ history.replaceState(null,"",location.pathname+location.search) }catch(e){}
    if(m){ var pr=null; (typeof tkProjects==="function"?tkProjects():(S.plist||[])).concat(S.plist||[]).forEach(function(n){ if(!pr&&h8(n)===m[1]) pr=n });
      if(!pr) return toast("Dieser QR-Code gehört zu einem Projekt, das auf diesem Gerät nicht vorhanden ist.");
      var r=rmRooms(pr).filter(function(x){ return x.id===m[2] })[0]; if(!r) return toast("Der Raum ist nicht (mehr) vorhanden oder noch nicht auf diesem Gerät.");
      return Promise.resolve(S.project===pr?0:pickProject(pr)).then(function(){ setTimeout(function(){ room(pr,r) },300) }) }
    if(!S.project) return toast("Wähle zuerst ein Projekt.");
    var k=a[1]; if(k==="foto"){ var c=document.getElementById("cam"); if(c) c.click() } else if(k==="doks"){ var d=document.getElementById("dokBtn"); if(d) d.click() }
    else { try{ v6Go("start") }catch(e){} setTimeout(function(){ if(k==="tag"){ var t=document.querySelector('#taX [data-ta="sum"]'); if(t) t.click(); return } var q=document.getElementById("bfQ"); if(q){ q.value=k==="mangel"?"Mangel ":(k==="aufgabe"?"Aufgabe ":""); q.focus(); try{ q.scrollIntoView({block:"center"}) }catch(e){} } },700) }
  }
  window.addEventListener("hashchange",handle); setTimeout(handle,1800);
  window.rqHandle=handle;
})();
