"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 7.1: Raum-Verortung. Ein Raum führt optional die Liste "vo" der Verortungen (Aufnahmeorte), deren Fotos zu ihm gehören.
   Die Liste liegt im Raumdatensatz (Projekt-Datensatz, wird mit dem Team abgeglichen). "vox" merkt abgelehnte Namensvorschläge.
   Am Foto wird nichts geändert; Fotos liegen nur auf diesem Gerät, die Zählung gilt daher nur für dieses Gerät.
   Abschalten: localStorage bf_vooff = true. Ohne Zugriff bleibt jeder Raumdatensatz unverändert. */
(function(){
  if(typeof pjRender!=="function"||typeof pjSet!=="function"||typeof allLocs!=="function"||typeof rmRooms!=="function") return;
  function off(){ return store.get("bf_vooff",false)===true }
  function strs(a,n){ var o=[]; (Array.isArray(a)?a:[]).forEach(function(x){ if(typeof x==="string"&&x&&x.length<=60&&o.indexOf(x)<0&&o.length<(n||40)) o.push(x) }); return o }
  function room(pr,id){ return rmRooms(pr).filter(function(r){ return r.id===id })[0] }
  function photos(pr,vo){ var n=0; try{ (S.photos||[]).forEach(function(p){ if(p&&p.project===pr&&vo.indexOf(p.loc)>=0) n++ }) }catch(e){} return n }
  function others(pr,id,l){ return rmRooms(pr).filter(function(r){ return r.id!==id&&strs(r.vo).indexOf(l)>=0 }).map(function(r){ return r.n||"Raum" }) }
  function block(pr,r){
    var vo=strs(r.vo), all=allLocs(), miss=vo.filter(function(l){ return all.indexOf(l)<0 }), h="", multi=[];
    vo.forEach(function(l){ var o=others(pr,r.id,l); if(o.length) multi.push(l+" (auch: "+o.join(", ")+")") });
    h+='<div class="field voblk" data-voblk="'+esc(r.id)+'"><label class="sub">Verortungen dieses Raums (Aufnahmeorte der Fotos)</label>';
    h+='<details'+(vo.length?'':'')+'><summary class="help" style="cursor:pointer">'+(vo.length?esc(vo.join(", ")):"keine zugeordnet")+'</summary><div style="margin-top:6px">';
    all.concat(miss).forEach(function(l){
      h+='<label class="chk" style="margin:2px 0"><input type="checkbox" data-vo="'+esc(l)+'"'+(vo.indexOf(l)>=0?" checked":"")+'><span>'+esc(l)+(all.indexOf(l)<0?" (nicht mehr vorhanden)":"")+'</span></label>';
    });
    h+='</div></details>';
    h+='<div class="help vocount">'+(vo.length?"Fotos auf diesem Gerät: "+photos(pr,vo):"Keine Verortung zugeordnet.")+'</div>';
    if(multi.length) h+='<div class="help" style="color:var(--warn,#B4600A)">Verortung gehört zu mehreren Räumen: '+esc(multi.join("; "))+'. Das Foto erscheint in jedem dieser Räume.</div>';
    if(!vo.length&&r.n&&all.indexOf(r.n)>=0&&strs(r.vox).indexOf(r.n)<0)
      h+='<div class="row" style="align-items:center;gap:8px;flex-wrap:wrap"><span class="help" style="margin:0">Verortung „'+esc(r.n)+'“ zuordnen?</span><button type="button" class="small" data-vos="ja">Zuordnen</button><button type="button" class="small" data-vos="nein">Nein</button></div>';
    return h+'</div>';
  }
  function paint(){
    if(off()||typeof pj==="undefined"||pj.tab!=="rm") return; var pr=S.project; if(!pr) return;
    [].slice.call(document.querySelectorAll('#pjBody .rmc[data-k="rm"]')).forEach(function(c){
      var r=room(pr,c.getAttribute("data-id")); if(!r||c.querySelector(".voblk")) return;
      var d=document.createElement("div"); d.innerHTML=block(pr,r); c.appendChild(d.firstChild);
    });
  }
  function repaint(card,r){ var old=card.querySelector(".voblk"), open=old&&old.querySelector("details")&&old.querySelector("details").open; var d=document.createElement("div"); d.innerHTML=block(S.project,r); if(old) card.replaceChild(d.firstChild,old); else card.appendChild(d.firstChild); if(open){ var dt=card.querySelector(".voblk details"); if(dt) dt.open=true } }
  function save(pr,r,vo,vox){ r.vo=strs(vo); if(vox!==undefined) r.vox=strs(vox); if(!r.vo.length) delete r.vo; if(r.vox&&!r.vox.length) delete r.vox; pjSet(pr,"rm",r) }
  var o=window.pjRender; window.pjRender=function(){ var r=o.apply(this,arguments); try{ paint() }catch(e){} return r };
  var body=document.getElementById("pjBody"); if(!body) return;
  body.addEventListener("change",function(e){
    var el=e.target; if(!el||!el.hasAttribute||!el.hasAttribute("data-vo")) return;
    e.stopImmediatePropagation(); var pr=S.project, card=el.closest(".rmc"); if(!pr||!card) return;
    var r=room(pr,card.getAttribute("data-id")); if(!r) return;
    var vo=strs(r.vo), l=el.getAttribute("data-vo"), i=vo.indexOf(l);
    if(el.checked&&i<0) vo.push(l); if(!el.checked&&i>=0) vo.splice(i,1);
    save(pr,r,vo); repaint(card,room(pr,r.id));
  },true);
  body.addEventListener("click",function(e){
    var b=e.target&&e.target.closest?e.target.closest("[data-vos]"):null; if(!b) return;
    e.stopImmediatePropagation(); e.preventDefault(); var pr=S.project, card=b.closest(".rmc"); if(!pr||!card) return;
    var r=room(pr,card.getAttribute("data-id")); if(!r) return;
    if(b.getAttribute("data-vos")==="ja") save(pr,r,[r.n]); else save(pr,r,strs(r.vo),strs(r.vox).concat([r.n]));
    repaint(card,room(pr,r.id));
  },true);
  window.voPhotos=function(pr,id){ var r=room(pr,id); return r?photos(pr,strs(r.vo)):0 };
})();
