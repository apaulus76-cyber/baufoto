"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Ein Termin, überall sichtbar.
   Bisher gab es zwei getrennte Speicher: den Kalender (eigene Termine, gehen nach Outlook) und den Terminplan des Projekts (Balkenplan, geht nach Teams).
   Ein Termin, den man im Kalender, im Befehlsfeld oder per Freitext anlegt, stand deshalb nur im Kalender.
   Jetzt werden Termine mit Projektbezug automatisch auch in den Terminplan des Projekts übernommen und beide Seiten bleiben gleich:
     - Montage, Anlieferung, Kundentermin, Baustellenbesuch, Meeting, Demontage sowie alles, was im Freitext „im Terminplan“ auf Ja steht.
     - Datum, Dauer oder Titel auf einer Seite ändern → die andere Seite zieht nach. Löschen ebenso.
     - In Kalender und Outlook erscheint der Termin nur einmal (die Kalenderfassung mit Uhrzeit), im Terminplan als Balken oder Meilenstein.
   Rein private Termine ohne diese Art bleiben wie bisher nur im eigenen Kalender. Schalter: store bf_tloff = true (dann arbeiten beide wie vorher). */
(function(){
  if(typeof k2Own!=="function"||typeof schGet!=="function"||typeof schPut!=="function"||typeof sdNum!=="function") return;
  function off(){ return store.get("bf_tloff",false)===true }
  var busy=false, ownIds={t:0,m:{}};
  function lks(){ var m=store.get("bf_tllinks",{}); return m&&typeof m==="object"&&!Array.isArray(m)?m:{} }
  function linkable(o){ return !!(o&&!o.del&&o.pr&&(o.k==="mo"||o.k==="an"||o.tp===1||(o.a&&/^(kd|bb|me)$/.test(o.a)))) }
  function sigO(o){ return String(o.t||"")+"|"+(o.d||"")+"|"+(o.d2||"") }
  function sigI(it){ return String(it.n||"")+"|"+(it.s||"")+"|"+(it.d||1)+"|"+(it.ms?1:0) }
  function durOf(d,d2,pr){ var a=sdNum(d), b=d2?sdNum(d2):a; if(isNaN(a)) return 1; if(isNaN(b)||b<a) b=a; try{ sdLoadBu(pr) }catch(e){} var c=sdCount(a,b,5); return Math.max(1,c||1) }
  function endOf(it,pr){ var a=sdNum(it.s), n=parseInt(it.d,10)||1; if(isNaN(a)||it.ms||n<=1) return ""; try{ sdLoadBu(pr) }catch(e){} return sdStr(sdAdd(a,n-1,5)) }
  function noteOf(o){ var l=[]; if(!o.ad&&o.s) l.push("Uhrzeit: "+o.s+(o.e?"–"+o.e:"")); if(o.loc) l.push("Ort: "+o.loc); if(o.nt) l.push(String(o.nt)); l.push("(aus dem Kalender, Änderungen gelten auch dort)"); return l.join("\n").slice(0,500) }
  function find(s,id){ for(var i=0;i<s.items.length;i++) if(s.items[i].id===id) return s.items[i]; return null }
  function findOe(s,id){ for(var i=0;i<s.items.length;i++) if(s.items[i].oe===id) return s.items[i]; return null }
  function mkItem(o,s){
    var single=!(o.k==="mo"||o.k==="an")&&!(o.d2&&o.d2>o.d), mx=s.items.reduce(function(m,x){ return Math.max(m,x.o||0) },0)+1;
    var it={id:schNewId(),p:"",n:String(o.t||"Termin").slice(0,120),g:"",s:o.d,d:single?1:durOf(o.d,o.d2,o.pr),md:"f",dp:[],pr:0,tk:[],nt:noteOf(o),o:mx,m:Date.now(),oe:o.id};
    if(single){ it.ms=true } return it;
  }
  function fromOwn(it,o){ it.n=String(o.t||"Termin").slice(0,120); it.s=o.d; if(it.ms) it.d=1; else it.d=durOf(o.d,o.d2,o.pr); it.nt=noteOf(o); it.m=Date.now() }
  function fromItem(o,it){ o.t=it.n; o.d=it.s; var e=endOf(it,o.pr); if(e) o.d2=e; else delete o.d2; o.m=Date.now() }
  function killOwn(o){ o.del=true; o.m=Date.now(); if(!(o.ol&&o.ol.id)) o.ol={x:1} }
  function sync(){
    if(off()||busy) return 0; busy=true; var changed=0;
    try{
      if(!S.plist||!S.plist.length) return 0;
      var l=k2Own(), links=lks(), byId={}, plans={}, dirtyOwn=false, dirtyLinks=false;
      l.forEach(function(o){ byId[o.id]=o });
      function plan(pr){ return plans[pr]||(plans[pr]={s:schGet(pr),dirty:false}) }
      /* Verknüpfungen, deren Termin nicht mehr existiert (gelöscht und aus Outlook bereinigt) */
      var okOwn=Array.isArray(store.get("bf_ownev",null));
      Object.keys(links).forEach(function(id){
        if(!okOwn||byId[id]) return; var lk=links[id], P=plan(lk.pr), it=find(P.s,lk.sid);
        if(it&&!it.del){ it.del=true; it.m=Date.now(); P.dirty=true; changed++ } delete links[id]; dirtyLinks=true;
      });
      l.forEach(function(o){
        var lk=links[o.id];
        if(lk&&(o.del||!linkable(o)||lk.pr!==o.pr)){   /* gelöscht, nicht mehr passend oder anderes Projekt: alter Terminplan-Eintrag entfällt */
          var P0=plan(lk.pr), i0=find(P0.s,lk.sid); if(i0&&!i0.del){ i0.del=true; i0.m=Date.now(); P0.dirty=true; changed++ }
          delete links[o.id]; dirtyLinks=true; lk=null;
        }
        if(!linkable(o)||S.plist.indexOf(o.pr)<0) return;
        var P=plan(o.pr), it=lk?find(P.s,lk.sid):null;
        if(!lk||!it){
          it=findOe(P.s,o.id);
          if(it&&it.del) return;   /* im Terminplan gelöscht, bevor die Verknüpfung stand: nicht neu anlegen */
          if(!it){ it=mkItem(o,P.s); P.s.items.push(it); P.dirty=true; changed++ }
          links[o.id]={pr:o.pr,sid:it.id,so:sigO(o),si:sigI(it)}; dirtyLinks=true; return;
        }
        if(it.del){   /* im Terminplan gelöscht → auch der Kalendertermin */
          killOwn(o); dirtyOwn=true; delete links[o.id]; dirtyLinks=true; changed++; return;
        }
        var oc=sigO(o)!==lk.so, ic=sigI(it)!==lk.si;
        if(oc){ fromOwn(it,o); P.dirty=true; changed++; lk.so=sigO(o); lk.si=sigI(it); dirtyLinks=true }
        else if(ic){ fromItem(o,it); dirtyOwn=true; changed++; lk.so=sigO(o); lk.si=sigI(it); dirtyLinks=true }
      });
      Object.keys(plans).forEach(function(pr){ if(plans[pr].dirty) schPut(pr,plans[pr].s) });
      if(dirtyOwn){ store.set("bf_ownev",l.filter(function(o){ return !(o.del&&o.ol&&o.ol.x) })); ownIds.t=0; try{ k2Push() }catch(e){} }
      if(dirtyLinks) store.set("bf_tllinks",links);
      if(changed){ try{ if(typeof schRefresh==="function") schRefresh() }catch(e){} try{ var ovEl=document.getElementById("overview"); if(ovEl&&!ovEl.hidden&&typeof ovRender==="function") ovRender() }catch(e){} }
    }catch(e){} finally { busy=false }
    return changed;
  }
  /* Gibt es den Kalendertermin zu diesem Terminplan-Eintrag auf diesem Gerät? (dann zeigt der Kalender nur den Kalendertermin) */
  window.tlHas=function(id){
    if(!id||off()) return false;
    if(Date.now()-ownIds.t>2000){ ownIds.t=Date.now(); ownIds.m={}; try{ k2Own().forEach(function(o){ if(!o.del) ownIds.m[o.id]=1 }) }catch(e){} }
    return !!ownIds.m[id];
  };
  window.tlSync=sync;
  var kp=window.k2Push; if(typeof kp==="function") window.k2Push=function(){ var r=kp.apply(this,arguments); setTimeout(sync,200); return r };
  var _ss=window.schSave; if(typeof _ss==="function") window.schSave=schSave=function(){ var r=_ss.apply(this,arguments); if(r) setTimeout(sync,400); return r };
  var del=document.getElementById("schEDel"); if(del) del.addEventListener("click",function(){ setTimeout(sync,600) });
  setInterval(function(){ if(document.visibilityState!=="hidden") sync() },5000);
  setTimeout(sync,4000);
})();
