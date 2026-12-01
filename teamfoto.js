"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Fotos von anderen Geräten automatisch aus Teams unter der Galerie zeigen (gleiche Daten auf allen Geräten). */
var tp={proj:"",items:[],cache:{},busy:false,last:0,err:""};
function tpHave(proj,base){return S.photos.some(function(p){return p.project===proj&&p.base===base})}
/* In Teams gelöschte Fotos (auf einem anderen Gerät) hier entfernen: nur wenn das Foto nachweislich in Teams war und die Liste vollständig geladen wurde */
function tpPrune(proj,tpOk){
  var gone=S.photos.filter(function(p){
    if(p.project!==proj||!(p.vk&&p.vk.jpg)||p.deleted||pendingParts(p).length||Date.now()-(p.time||0)<600000) return false;
    var names=tpOk[p.loc]; if(!names) return false;
    return !names.some(function(n){ return n.indexOf(p.base)===0&&/^(_bemasst(_r\d+)?)?\.jpg$/i.test(n.slice(p.base.length)) });
  });
  if(!gone.length||gone.length>10) return;   /* Sicherung: bei auffällig vielen Treffern lieber nichts löschen */
  var ids=gone.map(function(p){return p.id});
  gone.forEach(function(p){p.deleted=true});
  S.photos=S.photos.filter(function(x){return ids.indexOf(x.id)<0});
  Promise.all(ids.map(removePhoto)).then(function(){ renderAll(); toast(gone.length+" Foto"+(gone.length>1?"s":"")+" in Teams gelöscht und hier entfernt.") });
}
function tpRender(){
  var box=$("teamPh"); if(!box) return;
  if(!tp.items.length&&!tp.err){ box.innerHTML=""; return }
  var h='<div class="gh">Im Team von anderen Geräten<span>'+tp.items.length+' Fotos</span></div>';
  if(tp.err) h+='<div class="empty">'+esc(tp.err)+'</div>';
  h+='<div class="photos">'+tp.items.map(function(it){
    var rec=tp.cache[it.loc+"|"+it.name];
    return '<button type="button" class="ph" data-tl="'+esc(it.loc)+'" data-tn="'+esc(it.name)+'" title="'+esc(it.loc+" · "+remLabel(it.base))+'">'+
      (rec?'<img alt="" src="'+rec.thumb+'">':'<div class="ph0" style="padding:18px 6px;text-align:center;font-size:12px">lädt …</div>')+
      '<span class="badge u">im Team</span><span class="v6cap">'+esc(it.loc)+' · '+esc(remLabel(it.base))+'</span></button>';
  }).join("")+'</div>';
  box.innerHTML=h;
}
function tpLoadThumbs(proj){
  var todo=tp.items.filter(function(it){return !tp.cache[it.loc+"|"+it.name]}).slice(0,8), i=0;
  function next(){
    if(i>=todo.length||tp.proj!==proj) return Promise.resolve();
    var it=todo[i++];
    return remFetchPhoto(it.name,it.loc).then(function(rec){tp.cache[it.loc+"|"+it.name]=rec;tpRender()},function(){}).then(next);
  }
  return next();
}
function tpSync(force){
  var c=getCfg(), proj=S.project;
  if(tp.busy||!proj||!c||!c.listUrl||!online()||S.plist.indexOf(proj)<0) return;
  if(!force&&tp.proj===proj&&Date.now()-tp.last<120000) return;
  tp.busy=true; tp.err="";
  if(tp.proj!==proj){ tp.items=[]; tp.cache={}; tp.proj=proj; tpRender() }
  var locs=allLocs().slice(), found=[], failed=0, idx=0, tpOk={};
  dbAllS("remote").then(function(all){ all.forEach(function(r){ if(r.project===proj) tp.cache[r.loc+"|"+r.name]=r }) },function(){}).then(function(){
    function worker(){
      if(idx>=locs.length) return Promise.resolve();
      var loc=locs[idx++];
      return remCall({action:"files",project:projForFlow(proj),location:safeName(loc)}).then(function(j){
        var fl=(j&&j.files)||[];
        remGroup(fl).forEach(function(g){ if(!tpHave(proj,g.base)) found.push({loc:loc,name:g.name,base:g.base,size:g.size}) });
        tpOk[loc]=fl.length<250?fl.map(function(f){return f.name}):null;
      },function(e){ if(e&&e.code===404) tpOk[loc]=null; else failed++ }).then(worker);
    }
    return Promise.all([worker(),worker(),worker()]);
  }).then(function(){
    tp.busy=false; tp.last=Date.now();
    if(S.project!==proj) return;
    found.sort(function(a,b){return a.base<b.base?1:-1});
    tpPrune(proj,tpOk);
    tp.items=found; if(failed&&!found.length) tp.err="Fotos aus Teams konnten nicht vollständig geladen werden.";
    tpRender(); return tpLoadThumbs(proj);
  }).catch(function(){ tp.busy=false });
}
document.addEventListener("click",function(e){
  var b=e.target.closest&&e.target.closest("#teamPh .ph"); if(!b) return;
  var loc=b.getAttribute("data-tl"), name=b.getAttribute("data-tn"), rec=tp.cache[loc+"|"+name];
  if(rec&&typeof remShow==="function"){ remShow(rec); return }
  remFetchPhoto(name,loc).then(function(r){ tp.cache[loc+"|"+name]=r; tpRender(); remShow(r); },function(){});
});
setInterval(function(){ if(document.visibilityState!=="hidden") tpSync(false) },5000);
window.addEventListener("online",function(){ setTimeout(function(){tpSync(true)},1500) });
setTimeout(function(){tpSync(true)},3000);
