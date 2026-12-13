"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 7.3: Elementverknüpfungen. Aufgabe, Raum, Dokument und Termin können auf andere Elemente desselben Projekts verweisen.
   Das Feld lk = [{t:"task"|"raum"|"doc"|"term", id}] liegt am jeweiligen Element und wird mit dem Projekt abgeglichen. Rückverweise werden nur berechnet.
   Ziele, die es nicht (mehr) gibt, werden als „nicht mehr vorhanden“ bzw. „noch nicht auf diesem Gerät“ angezeigt, nichts wird gelöscht.
   Nicht verknüpfbar: Fotos und Plan-Pins (liegen nur auf dem Gerät). Bei gleichzeitiger Änderung am selben Element gewinnt wie überall die neuere Änderung.
   Abschalten: localStorage bf_lkoff = true. */
(function(){
  if(typeof pjRender!=="function"||typeof tkData!=="function"||typeof schGet!=="function"||typeof pjSet!=="function") return;
  var TY=[["task","Aufgabe"],["raum","Raum"],["doc","Dokument"],["term","Termin"]], MAXL=20;
  function off(){ return store.get("bf_lkoff",false)===true }
  function tyN(t){ for(var i=0;i<TY.length;i++) if(TY[i][0]===t) return TY[i][1]; return t }
  function lkOf(it){ var o=[]; (it&&Array.isArray(it.lk)?it.lk:[]).forEach(function(x){ if(x&&typeof x.t==="string"&&typeof x.id==="string"&&x.id&&TY.some(function(q){return q[0]===x.t})&&!o.some(function(y){return y.t===x.t&&y.id===x.id})) o.push({t:x.t,id:x.id}) }); return o.slice(0,MAXL) }
  function all(pr,t){   /* alle Elemente (auch gelöschte) einer Art */
    if(t==="task") return tkData(pr).list; if(t==="term") return schGet(pr).items;
    var p=pjGet(pr); return (p[t==="raum"?"rm":"dc"]||{l:[]}).l;
  }
  function title(t,x){ return t==="task"?(x.was||"Aufgabe"):t==="raum"?(x.n||"Raum"):t==="doc"?((x.k||"Dokument")+": "+(x.n||"ohne Namen")):(x.n||"Termin") }
  function find(pr,t,id){ var x=all(pr,t).filter(function(q){ return q&&q.id===id })[0]; return x?{n:title(t,x),s:x.del?"del":"ok",x:x}:{n:"",s:"unk"} }
  function live(pr,t){ return all(pr,t).filter(function(x){ return x&&x.id&&!x.del&&!(t==="term"&&x.ph) }) }
  function save(pr,t,id,lk){
    if(t==="task"){ tkUpdate(pr,id,{lk:lk}); return }
    if(t==="term"){ var s=schGet(pr); s.items.forEach(function(x){ if(x.id===id){ x.lk=lk; x.m=Date.now() } }); schPut(pr,s); try{ if(typeof sc!=="undefined"&&sc.edit&&sc.edit.id===id) sc.edit.it.lk=lk }catch(e){} return }
    var k=t==="raum"?"rm":"dc", it=pjLive(pjGet(pr),k).filter(function(x){ return x.id===id })[0]; if(it){ it.lk=lk; pjSet(pr,k,it) }
  }
  function back(pr,t,id){
    var o=[]; TY.forEach(function(q){ all(pr,q[0]).forEach(function(x){ if(x&&!x.del&&lkOf(x).some(function(l){ return l.t===t&&l.id===id })) o.push({t:q[0],id:x.id,n:title(q[0],x)}) }) }); return o;
  }
  function block(pr,t,id){
    var cur=find(pr,t,id), it=cur.x||{}, ls=lkOf(it), bk=back(pr,t,id), h='<div class="field lkblk" data-lkb="'+esc(t+"|"+id)+'"><label class="sub">Verknüpfungen</label>';
    h+=ls.map(function(l,i){ var f=find(pr,l.t,l.id), nm=f.s==="ok"?f.n:f.s==="del"?(f.n||"Element")+" (nicht mehr vorhanden)":"noch nicht auf diesem Gerät";
      return '<div class="row" style="align-items:center;gap:6px;margin:2px 0"><button type="button" class="small" style="flex:1;text-align:left'+(f.s==="ok"?'':';opacity:.7')+'" data-lk="open" data-t="'+l.t+'" data-id="'+esc(l.id)+'"'+(f.s==="ok"?'':' disabled')+'>'+esc(tyN(l.t))+': '+esc(nm)+'</button><button type="button" class="small danger" data-lk="del" data-i="'+i+'" aria-label="Verknüpfung entfernen">✕</button></div>' }).join("");
    if(bk.length) h+='<div class="help" style="margin:4px 0">Verwiesen von: '+bk.slice(0,8).map(function(b){ return '<button type="button" class="small" data-lk="open" data-t="'+b.t+'" data-id="'+esc(b.id)+'">'+esc(tyN(b.t))+': '+esc(b.n)+'</button>' }).join(" ")+'</div>';
    if(ls.length<MAXL){ h+='<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:4px"><select data-lk="ty" aria-label="Art">'+TY.map(function(q){ return '<option value="'+q[0]+'">'+q[1]+'</option>' }).join("")+'</select><select data-lk="tg" aria-label="Ziel" style="flex:1;min-width:140px">'+opts(pr,"task",t,id,ls)+'</select><button type="button" class="small" data-lk="add">+ Verknüpfen</button></div>' }
    return h+'</div>';
  }
  function opts(pr,ty,t,id,ls){
    var o=live(pr,ty).filter(function(x){ return !(ty===t&&x.id===id)&&!ls.some(function(l){ return l.t===ty&&l.id===x.id }) }).slice(0,300);
    return o.length?o.map(function(x){ return '<option value="'+esc(x.id)+'">'+esc(title(ty,x).slice(0,70))+'</option>' }).join(""):'<option value="">– keine verfügbar –</option>';
  }
  /* ---- Einbau ---- */
  function ctxOf(el){   /* Art und ID aus dem umgebenden Element */
    var c=el.closest&&el.closest(".rmc[data-k]"); if(c){ var k=c.getAttribute("data-k"); return {t:k==="rm"?"raum":k==="dc"?"doc":"",id:c.getAttribute("data-id")} }
    if(el.closest&&el.closest("#lkTk")) return {t:"task",id:typeof tk!=="undefined"?tk.edit:""};
    if(el.closest&&el.closest("#lkSc")) return {t:"term",id:typeof sc!=="undefined"&&sc.edit?sc.edit.id:""};
    return {t:"",id:""};
  }
  function repaint(el){ var b=el.closest(".lkblk"), c=ctxOf(b); if(!c.t||!c.id) return; var d=document.createElement("div"); d.innerHTML=block(S.project,c.t,c.id); b.replaceWith(d.firstChild) }
  function paintPj(){
    if(off()||typeof pj==="undefined"||!S.project) return;
    [].slice.call(document.querySelectorAll('#pjBody .rmc[data-k="rm"],#pjBody .rmc[data-k="dc"]')).forEach(function(c){
      if(c.querySelector(".lkblk")) return; var k=c.getAttribute("data-k"), d=document.createElement("div"); d.innerHTML=block(S.project,k==="rm"?"raum":"doc",c.getAttribute("data-id")); c.appendChild(d.firstChild) });
  }
  function paintTk(){
    var old=document.getElementById("lkTk"); if(old) old.remove(); if(off()||typeof tk==="undefined"||!tk.edit||!S.project) return;
    var anchor=document.getElementById("tkAdd"); anchor=anchor&&anchor.parentNode; if(!anchor||!anchor.parentNode) return;
    var d=document.createElement("div"); d.id="lkTk"; d.innerHTML=block(S.project,"task",tk.edit); anchor.parentNode.insertBefore(d,anchor);
  }
  var oP=window.pjRender; window.pjRender=function(){ var r=oP.apply(this,arguments); try{ paintPj() }catch(e){} return r };
  var oT=window.tkRender; if(typeof oT==="function") window.tkRender=function(){ var r=oT.apply(this,arguments); try{ paintTk() }catch(e){} return r };
  var oS=window.schOpenEdit; if(typeof oS==="function") window.schOpenEdit=function(it,isNew){
    var r=oS.apply(this,arguments);
    try{ var old=document.getElementById("lkSc"); if(old) old.remove(); var g=$("schEG"), f=g&&(g.closest(".field")||g.parentNode);
      if(!off()&&!isNew&&f&&f.parentNode){ var d=document.createElement("div"); d.id="lkSc"; d.innerHTML=block(S.project,"term",it.id); f.parentNode.insertBefore(d,f.nextSibling) } }catch(e){}
    return r;
  };
  /* ---- Bedienung ---- */
  function openT(t,id){
    var pr=S.project;
    if(t==="term"){ try{ var m=$("projSet"); if(m) m.hidden=true; schOpen(); sc.sel=id; schRender() }catch(e){} return }
    if(t==="task"){ try{ var m2=$("projSet"); if(m2) m2.hidden=true; tkOpen(); tk.showDone=true; tkRender(); setTimeout(function(){ var b=document.querySelector('#tkList .trow[data-id="'+id+'"] [data-act="edit"]'); if(b) b.click() },200) }catch(e){} return }
    pjOpen(t==="raum"?"rm":"dc"); setTimeout(function(){ var c=document.querySelector('#pjBody .rmc[data-id="'+id+'"]'); if(c){ c.scrollIntoView({block:"center"}); c.style.outline="2px solid var(--accent,#1E5AA8)"; setTimeout(function(){ c.style.outline="" },2500) } },150);
  }
  document.addEventListener("change",function(e){
    var el=e.target; if(!el||!el.getAttribute||el.getAttribute("data-lk")!=="ty"||!el.closest(".lkblk")) return;
    var c=ctxOf(el), pr=S.project, tg=el.closest(".lkblk").querySelector('[data-lk="tg"]'); if(!c.t||!tg) return;
    tg.innerHTML=opts(pr,el.value,c.t,c.id,lkOf(find(pr,c.t,c.id).x));
  });
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("[data-lk]"); if(!b||!b.closest(".lkblk")&&!b.closest("#lkTk,#lkSc")) return; var a=b.getAttribute("data-lk"); if(a==="ty"||a==="tg") return;
    e.stopImmediatePropagation(); e.preventDefault(); var pr=S.project, c=ctxOf(b); if(a==="open"){ openT(b.getAttribute("data-t"),b.getAttribute("data-id")); return }
    if(!c.t||!c.id||!pr) return; var ls=lkOf(find(pr,c.t,c.id).x);
    if(a==="del"){ ls.splice(+b.getAttribute("data-i"),1); save(pr,c.t,c.id,ls) }
    if(a==="add"){ var blk=b.closest(".lkblk"), ty=blk.querySelector('[data-lk="ty"]').value, tg=blk.querySelector('[data-lk="tg"]').value;
      if(!tg||(ty===c.t&&tg===c.id)||ls.some(function(l){ return l.t===ty&&l.id===tg })||ls.length>=MAXL) return; ls.push({t:ty,id:tg}); save(pr,c.t,c.id,ls) }
    repaint(b);
  },true);
  /* Namen mit elk…: links.js (Pin/Foto/Notiz-Verknüpfungen) besitzt die globalen Funktionen lkOf/lkSave/lkFind/lkBack; frühere Exporte hier überschrieben sie und die Leiste „Verknüpft mit“ blieb leer. */
  window.elkOf=lkOf; window.elkFind=find; window.elkBack=back; window.elkSave=save;
})();
