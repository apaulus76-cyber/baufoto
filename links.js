"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Pin-Kategorien (Mangel, Hinweis, Aufgabe, Foto-Standort) und Verknüpfungen zwischen Foto, Pin, Aufgabe, Notiz und Termin.
   Verknüpfungen gelten in beide Richtungen, liegen je Projekt in einer Datei und werden über Teams auf allen Geräten gleich gehalten. */

/* ---------- Pin-Kategorien ---------- */
var PIN_CATS=[["m","Mangel"],["h","Hinweis"],["a","Aufgabe"],["f","Foto-Standort"]];
var PIN_CAT_SHORT={m:"Mangel",h:"Hinweis",a:"Aufgabe",f:"Foto"};
function pinCat(x){ var c=x&&x.cat; return (c==="h"||c==="a"||c==="f")?c:"m" }   /* alte Pins ohne Kategorie bleiben Mangel */
function pinCatName(c){ return (PIN_CATS.filter(function(k){return k[0]===c})[0]||PIN_CATS[0])[1] }
function pinCatCur(){ var c=store.get("bf_pincat","m"); return pinCat({cat:c}) }
function pinIsMangel(x){ return pinCat(x)==="m" }

/* ---------- Datenmodell ---------- */
/* Bezug: "ph:<Foto-Basis>", "pin:<Plan>/<Pin>", "tk:<Aufgabe>", "nt:<Notiz>", "tm:<Termin>" */
var lk={busy:false,last:0,seen:{},self:null};
function lkKey(pr){ return "bf_lk|"+pr }
function lkData(pr){ var d=store.get(lkKey(pr),null); if(!d||typeof d.e!=="object") d={e:{},up:""}; return d }
function lkSave(pr,d){ store.set(lkKey(pr),d); lk.last=0 }
function lkPair(a,b){ return a<b?a+"~"+b:b+"~"+a }
function lkAdd(a,b,pr){
  pr=pr||S.project; if(!pr||!a||!b||a===b) return;
  var d=lkData(pr), k=lkPair(a,b); d.e[k]={a:a<b?a:b,b:a<b?b:a,t:Date.now()}; lkSave(pr,d);
}
function lkDel(a,b,pr){
  pr=pr||S.project; if(!pr) return;
  var d=lkData(pr), k=lkPair(a,b); if(!d.e[k]) return; d.e[k]={a:d.e[k].a,b:d.e[k].b,t:Date.now(),del:1}; lkSave(pr,d);
}
function lkPhRef(p){ return "ph:"+p.base }
function lkPinRef(plan,pin){ return "pin:"+plan+"/"+pin }
/* alle Partner eines Bezugs; imp = automatisch (Foto am Pin), nicht löschbar */
function lkOf(ref,pr){
  pr=pr||S.project; var out=[], have={};
  var d=lkData(pr); Object.keys(d.e).forEach(function(k){ var e=d.e[k]; if(e.del) return; var o=e.a===ref?e.b:e.b===ref?e.a:null; if(o&&!have[o]){ have[o]=1; out.push({ref:o}) } });
  if(ref.indexOf("ph:")===0){ var p=lkPhoto(ref.slice(3),pr); if(p&&p.pin){ var r=lkPinRef(p.pin.plan,p.pin.id); if(!have[r]){ have[r]=1; out.unshift({ref:r,imp:1}) } } }
  return out;
}
function lkPhoto(base,pr){ return S.photos.filter(function(p){ return p.project===(pr||S.project)&&p.base===base&&!p.deleted })[0] }
function lkFmtD(t){ try{ return new Date(t).toLocaleDateString("de-DE",{day:"2-digit",month:"2-digit"}) }catch(e){ return "" } }
/* Bezug in Anzeige auflösen: {k, t (Text), go} oder null, wenn es das Ziel nicht mehr gibt */
function lkRes(ref,pr){
  pr=pr||S.project; var i=ref.indexOf(":"), k=ref.slice(0,i), id=ref.slice(i+1);
  try{
    if(k==="ph"){ var p=lkPhoto(id,pr); return p?{k:"Foto",t:p.loc+" · "+lkFmtD(p.time)}:null }
    if(k==="pin"){ var j=id.indexOf("/"), pl=plById(id.slice(0,j)); if(!pl||pl.deleted) return null; var pn=pinsOf(pl).filter(function(x){return x.id===id.slice(j+1)})[0]; return pn?{k:"Pin",t:"„"+pn.label+"“ · "+pl.name}:null }
    if(k==="tk"){ var t=tkList(pr).filter(function(x){return x.id===id})[0]; return t?{k:"Aufgabe",t:t.was.slice(0,50)+(t.status==="erledigt"?" (erledigt)":"")}:null }
    if(k==="nt"){ var n=S.notes.filter(function(x){return x.id===id&&x.project===pr&&!x.deleted})[0]; return n?{k:"Notiz",t:(n.title||"Ohne Titel")+" · "+lkFmtD(n.time)}:null }
    if(k==="tm"){ var it=schLive(schGet(pr)).filter(function(x){return x.id===id})[0]; return it?{k:"Termin",t:it.n||"(ohne Namen)"}:null }
  }catch(e){}
  return null;
}

/* ---------- Anzeige: Leiste „Verknüpft mit“ ---------- */
function lkBarHtml(self){
  var items=lkOf(self).map(function(o){ var r=lkRes(o.ref); return r?{o:o,r:r}:null }).filter(Boolean);
  return '<span class="lkl">Verknüpft mit</span>'+items.map(function(x){
    return '<span class="lkc"><button type="button" class="lkgo" data-ref="'+esc(x.o.ref)+'"><em>'+esc(x.r.k)+'</em> '+esc(x.r.t)+'</button>'+(x.o.imp?'':'<button type="button" class="lkx" data-ref="'+esc(x.o.ref)+'" aria-label="Verknüpfung lösen">×</button>')+'</span>';
  }).join("")+'<button type="button" class="lkadd">+ verknüpfen</button>';
}
function lkFill(el,self){
  if(!el) return; if(self!==undefined) el.setAttribute("data-self",self||"");
  var s=el.getAttribute("data-self"); el.hidden=!s||!S.project; if(!el.hidden) el.innerHTML=lkBarHtml(s);
}
function lkBar(id,after){
  var el=$(id); if(el) return el;
  el=document.createElement("div"); el.id=id; el.className="lkbar"; el.hidden=true;
  if(after&&after.parentNode) after.parentNode.insertBefore(el,after.nextSibling);
  return el;
}
function lkRefreshAll(){ ["mLk","pnLk","tkLk","ntLk","schLk"].forEach(function(id){ var el=$(id); if(el&&!el.hidden) lkFill(el) }); try{ if(lk.ntBtn) lk.ntBtn() }catch(e){} }

/* ---------- Springen ---------- */
function lkCloseAll(k){
  /* Planansicht liegt über den Fenstern: ausblenden; beim Sprung zu einem Foto führt „Schließen“ zurück zum Pin */
  var pvw=$("planView"); if(pvw&&!pvw.hidden){ pv.resume=(k==="ph"&&pv.plan)?{plan:pv.plan.id,pin:pv.pin?pv.pin.id:null,s:pv.s,tx:pv.tx,ty:pv.ty}:null; pvw.hidden=true; pv.mode=""; pv.moving=null }
  else pv.resume=null;
  ["lkPick","lkSheet","modal","pinModal","tasks","schEdit"].forEach(function(id){ var m=$(id); if(m) m.hidden=true });
  try{ if($("noteEd")&&!$("noteEd").hidden) closeNote() }catch(e){}
  try{ dictStop() }catch(e){}
}
function lkGo(ref){
  var pr=S.project, i=ref.indexOf(":"), k=ref.slice(0,i), id=ref.slice(i+1);
  if(!lkRes(ref,pr)){ toast("Das verknüpfte Element gibt es nicht mehr."); return }
  lkCloseAll(k);
  if(k==="ph"){ var p=lkPhoto(id,pr); if(p) openModal(p) }
  else if(k==="pin"){ var j=id.indexOf("/"), pl=plById(id.slice(0,j)); if(pl){ $("plans").hidden=false; plView(pl); plPinOpen(id.slice(j+1)) } }
  else if(k==="tk"){ tkOpen(); var t=tkList(pr).filter(function(x){return x.id===id})[0]; if(t){ tk.edit=id; $("tkWas").value=t.was; $("tkWer").value=t.wer||""; $("tkBis").value=/^\d{4}-\d{2}-\d{2}$/.test(t.bis||"")?t.bis:""; tkRender() } }
  else if(k==="nt"){ var n=S.notes.filter(function(x){return x.id===id})[0]; if(n){ $("notes").hidden=false; try{ renderNoteList() }catch(e){} openNote(n) } }
  else if(k==="tm"){ var it=schLive(schGet(pr)).filter(function(x){return x.id===id})[0]; if(it){ schOpen(); schOpenEdit(it,false) } }
}

/* ---------- Auswahl zum Verknüpfen ---------- */
function lkCands(self){
  var pr=S.project, out=[];
  S.photos.filter(function(p){return p.project===pr&&!p.deleted&&p.base}).sort(function(a,b){return b.time-a.time}).slice(0,300).forEach(function(p){ out.push({ref:lkPhRef(p),k:"Foto",t:p.loc+" · "+lkFmtD(p.time)+(p.note?" · "+p.note.slice(0,40):""),th:p.thumbAnn||p.thumb}) });
  try{ plansOf().forEach(function(pl){ pinsOf(pl).forEach(function(x){ out.push({ref:lkPinRef(pl.id,x.id),k:"Pin",t:"„"+x.label+"“ · "+pl.name+" · "+pinCatName(pinCat(x))}) }) }) }catch(e){}
  try{ tkList(pr).forEach(function(t){ out.push({ref:"tk:"+t.id,k:"Aufgabe",t:t.was.slice(0,70)+(t.wer?" · "+t.wer:"")}) }) }catch(e){}
  S.notes.filter(function(n){return n.project===pr&&!n.deleted}).forEach(function(n){ out.push({ref:"nt:"+n.id,k:"Notiz",t:(n.title||"Ohne Titel")+" · "+lkFmtD(n.time)}) });
  try{ schLive(schGet(pr)).forEach(function(it){ out.push({ref:"tm:"+it.id,k:"Termin",t:(it.n||"(ohne Namen)")+(it.g?" · "+it.g:"")}) }) }catch(e){}
  var have={}; lkOf(self).forEach(function(o){have[o.ref]=1});
  return out.filter(function(c){ return c.ref!==self&&!have[c.ref] });
}
function lkPickOpen(self,src){
  lk.self=self; lk.src=src; var m=lkPickEl(); $("lkQ").value=""; lk.kind=""; lkPickRender(); m.hidden=false; setTimeout(function(){ try{ $("lkQ").focus() }catch(e){} },50);
}
function lkPickEl(){
  var m=$("lkPick"); if(m) return m;
  m=document.createElement("div"); m.className="modal"; m.id="lkPick"; m.hidden=true; m.style.zIndex="70";
  m.innerHTML='<div class="sheet" role="dialog" aria-modal="true" aria-label="Verknüpfen"><h2 style="margin-top:0">Verknüpfen mit …</h2>'+
    '<div class="lkseg" id="lkKinds" role="tablist">'+[["","Alle"],["Foto","Fotos"],["Pin","Pins"],["Aufgabe","Aufgaben"],["Notiz","Notizen"],["Termin","Termine"]].map(function(k){return '<button type="button" data-k="'+k[0]+'">'+k[1]+'</button>'}).join("")+'</div>'+
    '<input type="search" id="lkQ" placeholder="Suchen …" aria-label="Suchen" autocomplete="off" style="width:100%;margin:8px 0">'+
    '<div id="lkList" class="lklist"></div><div class="acts"><button type="button" id="lkPickClose">Schließen</button></div></div>';
  document.body.appendChild(m);
  $("lkQ").addEventListener("input",lkPickRender);
  $("lkKinds").addEventListener("click",function(e){ var b=e.target.closest("button"); if(!b) return; lk.kind=b.getAttribute("data-k"); lkPickRender() });
  $("lkPickClose").addEventListener("click",function(){ m.hidden=true });
  $("lkList").addEventListener("click",function(e){ var b=e.target.closest("[data-ref]"); if(!b) return; lkAdd(lk.self,b.getAttribute("data-ref")); m.hidden=true; lkRefreshAll(); toast("Verknüpft.") });
  return m;
}
function lkPickRender(){
  var q=($("lkQ").value||"").trim().toLowerCase(), all=lkCands(lk.self);
  Array.prototype.forEach.call($("lkKinds").children,function(b){ b.setAttribute("aria-pressed",b.getAttribute("data-k")===(lk.kind||"")?"true":"false") });
  var l=all.filter(function(c){ return (!lk.kind||c.k===lk.kind)&&(!q||(c.k+" "+c.t).toLowerCase().indexOf(q)>=0) }).slice(0,120);
  $("lkList").innerHTML=l.length?l.map(function(c){ return '<button type="button" class="lkrow" data-ref="'+esc(c.ref)+'">'+(c.th?'<img alt="" src="'+c.th+'">':'<span class="lkic">'+esc(c.k.charAt(0))+'</span>')+'<span><em>'+esc(c.k)+'</em> '+esc(c.t)+'</span></button>' }).join(""):'<div class="empty">Nichts gefunden.</div>';
}

/* ---------- Klicks in den Leisten ---------- */
document.addEventListener("click",function(e){
  var t=e.target; if(!t||!t.closest) return; var bar=t.closest(".lkbar"); if(!bar) return;
  var self=bar.getAttribute("data-self"), b=t.closest("button"); if(!b||!self) return;
  if(b.classList.contains("lkgo")){ lkGo(b.getAttribute("data-ref")) }
  else if(b.classList.contains("lkx")){ lkDel(self,b.getAttribute("data-ref")); lkFill(bar) }
  else if(b.classList.contains("lkadd")){ lkPickOpen(self,bar.id) }
});

/* ---------- Einbau in Foto, Pin, Aufgabe, Notiz, Termin ---------- */
(function(){
  /* Foto */
  var _om=openModal; openModal=function(p){ _om(p); lkFill(lkBar("mLk",$("mNotes")),p&&p.base?lkPhRef(p):"") };
  /* Pin: Kategorie, Leiste, „Als Aufgabe übernehmen“ */
  var catSel=document.createElement("div"); catSel.className="field"; catSel.innerHTML='<label for="pnCat">Kategorie</label><select id="pnCat" style="width:100%">'+PIN_CATS.map(function(c){return '<option value="'+c[0]+'">'+c[1]+'</option>'}).join("")+'</select><div class="help" id="pnCatHelp" style="margin:4px 0 0"></div>';
  var nm=$("pnName"); if(nm&&nm.parentNode) nm.parentNode.parentNode.insertBefore(catSel,nm.parentNode.nextSibling);
  function catHelp(c){ return c==="m"?"Erscheint in der Mängelliste (mit Frist und Status).":c==="a"?"Mit „Als Aufgabe übernehmen“ wird daraus eine Aufgabe, die mit diesem Pin verknüpft ist.":c==="f"?"Markiert, wo Fotos aufgenommen wurden. Nicht in der Mängelliste.":"Nur zum schnellen Wiederfinden. Nicht in der Mängelliste." }
  var tkBtn=document.createElement("button"); tkBtn.type="button"; tkBtn.id="pnTask"; tkBtn.textContent="Als Aufgabe übernehmen"; tkBtn.hidden=true;
  var mv=$("pnMove"); if(mv&&mv.parentNode) mv.parentNode.insertBefore(tkBtn,mv);
  function pinUi(){
    var pin=pv.pin, p=pv.plan; if(!pin||!p) return; var c=pinCat(pin);
    $("pnCat").value=c; $("pnCatHelp").textContent=catHelp(c);
    ["pnDue","pnSt"].forEach(function(id){ var fd=$(id)&&$(id).closest(".field"); if(fd) fd.style.display=(c==="m"||c==="a")?"":"none" });
    tkBtn.hidden=c!=="a";
    lkFill(lkBar("pnLk",$("pnMsg")),lkPinRef(p.id,pin.id));
  }
  var _po=plPinOpen; plPinOpen=function(id,fresh){ _po(id,fresh); pinUi() };
  $("pnCat").addEventListener("change",function(){ var pin=pv.pin; if(!pin) return; pin.cat=$("pnCat").value; pin.m=Date.now(); store.set("bf_pincat",pin.cat); plPinSaved(); pinUi() });
  tkBtn.addEventListener("click",function(){
    var pin=pv.pin, p=pv.plan; if(!pin||!p) return;
    var self=lkPinRef(p.id,pin.id), ex=lkOf(self).filter(function(o){return o.ref.indexOf("tk:")===0&&lkRes(o.ref)})[0];
    if(ex){ toast("Zu diesem Pin gibt es schon eine Aufgabe."); return }
    var t=tkAdd(S.project,{was:(pin.kom||pin.label)+" ("+p.name+(pin.loc?", "+pin.loc:"")+")",wer:pin.wer||"",bis:pin.due||""});
    if(!t){ toast("Aufgabe konnte nicht angelegt werden."); return }
    lkAdd(self,"tk:"+t.id); pinUi(); toast("Aufgabe angelegt und mit dem Pin verknüpft.");
  });
  /* Aufgabe: Leiste nur beim Bearbeiten */
  var _tr=tkRender; tkRender=function(){ _tr(); lkFill(lkBar("tkLk",$("tkMsg")),tk.edit?"tk:"+tk.edit:"") };
  /* Notiz */
  var nb=document.createElement("button"); nb.type="button"; nb.id="ntLkBtn"; nb.className="tool"; nb.textContent="Verknüpft"; nb.title="Verknüpfungen dieser Notiz";
  var tb=document.querySelector("#noteEd .edtools"); if(tb) tb.appendChild(nb);   /* Werkzeugleiste scrollt; die Kopfzeile bleibt frei für „Fertig“ */
  function ntBtn(){ var n=nt&&nt.n; var c=n&&n.id?lkOf("nt:"+n.id).filter(function(o){return lkRes(o.ref)}).length:0; nb.textContent="Verknüpft"+(c?" ("+c+")":"") }
  lk.ntBtn=ntBtn;
  var _on=openNote; openNote=function(n){ _on(n); ntBtn() };   /* Knopf statt Leiste: die Zeichenfläche behält ihre Höhe */
  nb.addEventListener("click",function(){
    var n=nt&&nt.n; if(!n||!n.id) return;
    var m=$("lkSheet"); if(!m){ m=document.createElement("div"); m.className="modal"; m.id="lkSheet"; m.style.zIndex="60"; m.innerHTML='<div class="sheet" role="dialog" aria-modal="true" aria-label="Verknüpfungen"><h2 style="margin-top:0">Verknüpfungen der Notiz</h2><div class="lkbar" id="ntLk"></div><div class="acts"><button type="button" id="lkSheetClose" class="primary">Schließen</button></div></div>'; document.body.appendChild(m); $("lkSheetClose").addEventListener("click",function(){ m.hidden=true; ntBtn() }) }
    lkFill($("ntLk"),"nt:"+n.id); m.hidden=false;
  });
  /* Termin */
  var _se=schOpenEdit; schOpenEdit=function(it,isNew){ _se(it,isNew); var f=$("schENt")&&$("schENt").closest(".field"); lkFill(lkBar("schLk",f),isNew?"":"tm:"+it.id) };
  /* Plan: Kategorie vor dem Setzen wählen */
  var seg=document.createElement("div"); seg.className="lkseg pcat"; seg.id="pvCat"; seg.setAttribute("role","radiogroup"); seg.setAttribute("aria-label","Kategorie für neue Pins");
  seg.innerHTML=PIN_CATS.map(function(c){return '<button type="button" data-c="'+c[0]+'" class="pc'+c[0]+'" role="radio" title="'+c[1]+'">'+PIN_CAT_SHORT[c[0]]+'</button>'}).join("");
  var add=$("pvAdd"); if(add&&add.parentNode) add.parentNode.insertBefore(seg,add.nextSibling);
  function segUi(){ var c=pinCatCur(); Array.prototype.forEach.call(seg.children,function(b){ var on=b.getAttribute("data-c")===c; b.setAttribute("aria-checked",on?"true":"false"); b.setAttribute("aria-pressed",on?"true":"false") }) }
  seg.addEventListener("click",function(e){ var b=e.target.closest("button"); if(!b) return; store.set("bf_pincat",b.getAttribute("data-c")); segUi() });
  segUi();
})();

/* ---------- Abgleich über Teams (eine Datei je Projekt, neuere Fassung ersetzt die alte) ---------- */
var LK_RE=/^Verknuepfungen_([0-9a-z]+)\.json$/;
function lkHash(d){ return shHash(JSON.stringify(d.e)) }
function lkMerge(d,R){
  var ch=false; Object.keys((R&&R.e)||{}).forEach(function(k){ var r=R.e[k], l=d.e[k]; if(!r||!r.a||!r.b) return; if(!l||(r.t||0)>(l.t||0)){ d.e[k]={a:r.a,b:r.b,t:r.t||0}; if(r.del) d.e[k].del=1; ch=true } });
  var old=Date.now()-60*864e5; Object.keys(d.e).forEach(function(k){ if(d.e[k].del&&(d.e[k].t||0)<old){ delete d.e[k]; ch=true } });
  return ch;
}
function lkSync(force){
  if(force){ try{ remBust() }catch(e){} }   /* erzwungener Abgleich: frische Listen (M1) */
  var pr=S.project; if(lk.busy||typeof syOk!=="function"||!syOk(pr)) return Promise.resolve();
  var d=lkData(pr), dirty=d.up!==lkHash(d);
  if(!force&&((typeof remStau==="function"&&remStau())||Date.now()-lk.last<(dirty?4000:60000*(typeof remCalm==="function"?Math.min(remCalm(),5):1)))) return Promise.resolve();
  lk.busy=true; lk.last=Date.now();
  return syFiles(pr,SY_LOC,SY_AREA).then(function(fl){
    var mine=fl.filter(function(f){return LK_RE.test(f.name||"")}).sort(function(a,b){ return parseInt(LK_RE.exec(b.name)[1],36)-parseInt(LK_RE.exec(a.name)[1],36) });
    var top=mine[0], get=top&&lk.seen[pr]!==top.name?syGet(pr,SY_LOC,SY_AREA,top.name).then(function(R){ d=lkData(pr); if(lkMerge(d,R)){ store.set(lkKey(pr),d); lkRefreshAll() } lk.seen[pr]=top.name; if(!dirty&&lkHash(d)===lkHash({e:(R&&R.e)||{}})){ d.up=lkHash(d); store.set(lkKey(pr),d) } }):Promise.resolve();
    return get.then(function(){
      d=lkData(pr); var h=lkHash(d); if(d.up===h&&top) return mine.slice(1);
      if(!Object.keys(d.e).length&&!top){ d.up=h; store.set(lkKey(pr),d); return [] }   /* nichts abzugleichen: merken, sonst fragt es alle 4 s */
      var nm="Verknuepfungen_"+Date.now().toString(36)+".json";
      return syUp(pr,SY_LOC,SY_AREA,nm,{v:1,e:d.e}).then(function(){ d=lkData(pr); d.up=h; store.set(lkKey(pr),d); lk.seen[pr]=nm; return mine });
    }).then(function(old){ return (old||[]).reduce(function(ch,f){ return ch.then(function(){ return syDelete(pr,SY_LOC,SY_AREA,f.name) }).catch(function(){}) },Promise.resolve()) });
  }).catch(function(){ lk.last=Date.now()+60000 }).then(function(){ lk.busy=false });   /* nach Fehler 2 Minuten Pause */
}
setInterval(function(){ if(document.visibilityState!=="hidden") lkSync(false) },5000);
window.addEventListener("online",function(){ setTimeout(function(){ lkSync(true) },3000) });
