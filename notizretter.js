"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 7.4c: Gelöschte Notizen im Papierkorb auch auf Geräten, auf denen sie nicht selbst gelöscht wurden.
   Wird eine Notiz auf einem Gerät gelöscht, entfernt der Abgleich sie auf den anderen Geräten (Teams behält nur eine Löschmarke).
   Bisher fehlte dort die Sicherung. Jetzt legt jedes Gerät die Notiz vor dem Entfernen in den eigenen Papierkorb (30 Tage), so dass sie
   auf jedem Gerät zurückgeholt werden kann. Beim Zurückholen wird die Löschmarke verworfen und die Notiz neu hochgeladen,
   damit sie nicht beim nächsten Abgleich wieder verschwindet (das passierte bisher auch auf dem löschenden Gerät).
   Fotos werden nur auf dem jeweiligen Gerät gelöscht und bleiben in Teams; sie lassen sich mit „Gelöschte Fotos neu holen“ zurückholen.
   Abschalten: localStorage bf_noretoff = true. */
(function(){
  if(typeof removeNote!=="function"||typeof ptRestore!=="function"||typeof ptDbGet!=="function") return;
  function off(){ return store.get("bf_noretoff",false)===true }
  function getNote(id){ return openDB().then(function(db){ return new Promise(function(res){ try{ var q=db.transaction("notes").objectStore("notes").get(id); q.onsuccess=function(){ res(q.result) }; q.onerror=function(){ res(null) } }catch(e){ res(null) } }) }) }
  var oR=window.removeNote; window.removeNote=removeNote=function(id){
    var args=arguments, self=this;
    if(off()||S.noDb) return oR.apply(self,args);
    return getNote(id).then(function(n){
      if(!n||!n.pages||!n.pages.length||!n.project) return;
      return ptDbGet("note:"+id).then(function(ex){ if(!ex) return ptSnap("note",n) });
    }).catch(function(){}).then(function(){ return oR.apply(self,args) });
  };
  var oP=window.ptRestore; window.ptRestore=ptRestore=function(key){
    if(off()||String(key).indexOf("note:")!==0) return oP.apply(this,arguments);
    var id=key.slice(5), self=this, a=arguments;
    return ptDbGet(key).then(function(r){
      if(!r||!r.obj) return;
      var n=r.obj, pr=n.project||S.project;
      try{ var t=store.get("bf_sydel",{}); delete t[pr+"|"+id]; store.set("bf_sydel",t); if(typeof sy!=="undefined"&&sy.tombDone) delete sy.tombDone[pr+"|"+id] }catch(e){}
      n.mt=Date.now(); n.syH=""; n.syM=0; delete n.imported; n.deleted=false;
      return dbWriteS("trash",function(st){ st.put(r) });
    }).catch(function(){}).then(function(){ return oP.apply(self,a) }).then(function(x){ try{ if(typeof sySync==="function") setTimeout(function(){ sySync(true) },800) }catch(e){} return x });
  };
})();
