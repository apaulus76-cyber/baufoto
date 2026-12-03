"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Parallelarbeit auf mehreren Geräten (zum Beispiel iPad zeichnet, PC bearbeitet Projektdaten).
   1. Grundrisse: Dreiwege-Abgleich je Element (Wand, Punkt, Objekt, Form, Pin, Raum) statt „der letzte gewinnt“.
   2. Hintergrund-Abgleich: regelmäßig nachsehen, ob im Team etwas Neueres liegt; offene Ansichten aktualisieren,
      aber nie, während du gerade in ein Feld tippst. */

/* ---------- Dreiwege-Zusammenführung eines Grundrisses ---------- */
var PM_COLL=[["nodes","nid"],["walls","wid"],["objs","oid"],["shapes","shid"],["pins","pinid"],["texts","zid"],["guides","zid"],["mk","zid"]];   /* Textfelder, Hilfslinien und Markierungen teilen sich den Zähler „zid“ */
function pmJ(x){ return JSON.stringify(x===undefined?null:x) }
/* Nur die zusammenführbaren Inhalte (ohne Bild, ohne Versions- und Zeitfelder) */
function pmCore(f){
  var c={name:f.name||"",dim:f.dim||null,hcat:f.hcat||null,lcat:f.lcat||null,htxt:!!f.htxt,rooms:f.rooms||{},
    bg:f.bg?{ox:f.bg.ox,oy:f.bg.oy,s:f.bg.s,cal:f.bg.cal,lock:f.bg.lock,how:f.bg.how,scaleN:f.bg.scaleN,w:f.bg.w,h:f.bg.h,name:f.bg.name}:null,bgv:f.bgv||1,
    usym:f.usym||null,symStyle:f.symStyle||null,cad:f.cad===false?false:true,sheet:f.sheet||null,guidesOn:f.guidesOn===false?false:true};
  PM_COLL.forEach(function(p){ c[p[0]]=f[p[0]]||[]; c[p[1]]=f[p[1]]||1 });
  return JSON.parse(JSON.stringify(c));
}
function pmMaxId(list){ var m=0; list.forEach(function(x){ if(x&&+x.id>m) m=+x.id }); return m }
function pmMergeList(B,L,R,nextId,stat){
  var mb={},ml={},mr={},ids={},out=[],remap={};
  B.forEach(function(x){mb[x.id]=x}); L.forEach(function(x){ml[x.id]=x}); R.forEach(function(x){mr[x.id]=x});
  [B,L,R].forEach(function(a){ a.forEach(function(x){ ids[x.id]=1 }) });
  Object.keys(ids).forEach(function(k){
    var id=+k, b=mb[id], l=ml[id], r=mr[id], inB=!!b, inL=!!l, inR=!!r;
    if(inB){
      var lc=inL&&pmJ(l)!==pmJ(b), rc=inR&&pmJ(r)!==pmJ(b);
      if(inL&&inR){ if(lc&&rc&&pmJ(l)!==pmJ(r)){ stat.conf++; out.push({v:l,src:"l"}) } else if(rc&&!lc) { out.push({v:r,src:"r"}); stat.fromR++ } else out.push({v:l,src:"l"}); return }
      if(inL&&!inR){ if(lc){ stat.conf++; out.push({v:l,src:"l"}) } else stat.del++; return }
      if(!inL&&inR){ if(rc){ stat.conf++; out.push({v:r,src:"r"}) } else stat.del++; return }
      return;
    }
    if(inL&&inR){
      if(pmJ(l)===pmJ(r)){ out.push({v:l,src:"l"}); return }
      var nid=nextId.v++; remap[id]=nid; var c=JSON.parse(JSON.stringify(r)); c.id=nid; out.push({v:l,src:"l"},{v:c,src:"r"}); stat.coll++; stat.fromR++; return;
    }
    if(inL) out.push({v:l,src:"l"});
    else { out.push({v:r,src:"r"}); stat.fromR++ }
  });
  out.sort(function(a,b){return a.v.id-b.v.id});
  return {out:out,remap:remap};
}
function pmMerge3(B,L,R){
  var stat={conf:0,del:0,coll:0,fromR:0,drop:0}, M={}, maps={};
  /* neue IDs für kollidierende Elemente ab dem höchsten Zähler beider Seiten */
  var nextIds={};
  PM_COLL.forEach(function(p){ var all=(B[p[0]]||[]).concat(L[p[0]]||[],R[p[0]]||[]); nextIds[p[0]]={v:Math.max(pmMaxId(all)+1,L[p[1]]||1,R[p[1]]||1,B[p[1]]||1)} });
  var res={};
  function cp(x){ return JSON.parse(JSON.stringify(x)) }
  /* Reihenfolge: Punkte, dann Wände (Verweis auf Punkte), dann Objekte (Verweis auf Wände), dann Formen und Pins.
     Gegenseitig neu nummerierte Elemente werden in den Verweisen der Gegenseite vor dem Vergleich umgeschrieben. */
  var Rl={}; PM_COLL.forEach(function(p){ Rl[p[0]]=cp(R[p[0]]||[]) });
  PM_COLL.forEach(function(p){
    var k=p[0];
    if(k==="walls") Rl.walls.forEach(function(w){ if(maps.nodes[w.a]!=null) w.a=maps.nodes[w.a]; if(maps.nodes[w.b]!=null) w.b=maps.nodes[w.b] });
    if(k==="objs") Rl.objs.forEach(function(o){ if(o.wall!=null&&maps.walls[o.wall]!=null) o.wall=maps.walls[o.wall] });
    res[k]=pmMergeList(B[k]||[],L[k]||[],Rl[k],nextIds[k],stat); maps[k]=res[k].remap;
  });
  PM_COLL.forEach(function(p){ M[p[0]]=res[p[0]].out.map(function(e){return e.v}) });
  /* Verwaiste Verweise entfernen (Wand ohne Punkt, Tür ohne Wand) */
  var nodeIds={}; M.nodes.forEach(function(n){nodeIds[n.id]=1});
  var before=M.walls.length; M.walls=M.walls.filter(function(w){ return nodeIds[w.a]&&nodeIds[w.b] }); stat.drop+=before-M.walls.length;
  var wallIds={}; M.walls.forEach(function(w){wallIds[w.id]=1});
  before=M.objs.length; M.objs=M.objs.filter(function(o){ return o.wall==null||wallIds[o.wall] }); stat.drop+=before-M.objs.length;
  /* Zähler */
  PM_COLL.forEach(function(p){ M[p[1]]=Math.max(pmMaxId(M[p[0]])+1,L[p[1]]||1,R[p[1]]||1) });
  M.zid=Math.max(pmMaxId(M.texts)+1,pmMaxId(M.guides)+1,pmMaxId(M.mk)+1,L.zid||1,R.zid||1,B.zid||1);
  /* Räume (Schlüssel = kleinste Punkt-ID des Raums) */
  var rb=B.rooms||{},rl=L.rooms||{},rr=R.rooms||{},rk={},rooms={};
  [rb,rl,rr].forEach(function(o){ Object.keys(o).forEach(function(k){rk[k]=1}) });
  Object.keys(rk).forEach(function(k){
    var b=rb[k],l=rl[k],r=rr[k],inB=b!==undefined,inL=l!==undefined,inR=r!==undefined;
    if(inB){ var lc=inL&&pmJ(l)!==pmJ(b), rc=inR&&pmJ(r)!==pmJ(b);
      if(inL&&inR) rooms[k]=(rc&&!lc)?r:l; else if(inL) { if(lc) rooms[k]=l } else if(inR){ if(rc) rooms[k]=r } }
    else if(inL) rooms[k]=l; else if(inR){ var nk=maps.nodes[k]!=null?String(maps.nodes[k]):k; if(rooms[nk]===undefined) rooms[nk]=r }
  });
  M.rooms=rooms;
  /* Einzelwerte: eigene Änderung gewinnt, sonst die Änderung der Gegenseite */
  ["name","dim","hcat","lcat","htxt","bg","bgv","usym","symStyle","cad","sheet","guidesOn"].forEach(function(k){
    var lc=pmJ(L[k])!==pmJ(B[k]), rc=pmJ(R[k])!==pmJ(B[k]);
    if(lc||!rc) M[k]=L[k]; else { M[k]=R[k]; stat.fromR++; if(k==="bg"||k==="bgv") stat.bgFromR=true }
  });
  if(R.usym&&M.usym!==R.usym){ var u=Object.assign({},R.usym||{},M.usym||{}); M.usym=Object.keys(u).length?u:null }
  return {core:M,stat:stat};
}

/* Zusammengeführtes Ergebnis in ein Grundriss-Objekt schreiben (an Ort und Stelle, damit offene Ansicht gültig bleibt) */
function pmApply(f,core){
  PM_COLL.forEach(function(p){ f[p[0]]=core[p[0]]; f[p[1]]=core[p[1]] });
  f.rooms=core.rooms; f.name=core.name; f.dim=core.dim; f.hcat=core.hcat; f.lcat=core.lcat||undefined; f.htxt=core.htxt||undefined; f.usym=core.usym; f.symStyle=core.symStyle||undefined; f.cad=core.cad===false?false:undefined;
  if(core.bg){ f.bg=Object.assign({},f.bg||{},core.bg); } else f.bg=null;
  f.bgv=core.bgv;
  if(core.sheet) f.sheet=core.sheet; else delete f.sheet;
  if(core.guidesOn===false) f.guidesOn=false; else delete f.guidesOn;
}

/* ---------- Hintergrund-Abgleich ---------- */
var pm={busy:false,pending:false,t:null};
function pmEditing(){
  var a=document.activeElement; if(!a) return false;
  if(!/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return false;
  return !/^(checkbox|radio|button|file|submit)$/.test(a.type||"");
}
function pmVisible(id){ var e=$(id); return !!(e&&!e.hidden&&!e.closest("[hidden]")) }
function pmRefreshUi(){
  if(pmEditing()){ pm.pending=true; clearTimeout(pm.t); pm.t=setTimeout(pmRefreshUi,3000); return }
  pm.pending=false;
  try{
    if(pmVisible("pjBody")) pjRender();
    if(pmVisible("tasks")) tkRender();
    if(pmVisible("overview")) ovRender();
  }catch(e){}
}
window.addEventListener("bf-remote",function(ev){ toast("Änderungen von einem anderen Gerät übernommen."); pmRefreshUi() });
function pmPoll(){
  if(document.hidden||pm.busy) return;
  if(typeof remStau==="function"&&remStau()) return;
  var cfg=getCfg(); if(!cfg||!cfg.listUrl||!online()||!S.project) return;
  pm.busy=true;
  var p=tkSync(false);
  p=p.then(function(){
    if(typeof fvSyncDown==="function"&&(pmVisible("floors")||pmVisible("floorView"))) return fvSyncDown(false).then(function(){ return fvSyncUp() });
  });
  p.then(function(){ pm.busy=false },function(){ pm.busy=false });
}
/* Grundriss offen: im Takt des Live-Abgleichs (WLAN 5 s, Mobilfunk 15 s), sonst jede Minute */
var pmLast=0;
setInterval(function(){
  var open=pmVisible("floors")||pmVisible("floorView"), gap=open&&typeof syTakt==="function"?syTakt():60000*(typeof remCalm==="function"?Math.min(remCalm(),3):1);
  if(Date.now()-pmLast>=gap-500){ pmLast=Date.now(); pmPoll() }
},4000);
document.addEventListener("visibilitychange",function(){ if(!document.hidden) setTimeout(pmPoll,800) });
