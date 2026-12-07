"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 7.4: Cockpit-Karte „Tagesabschluss und Mail“.
   (1) Tagesabschluss: Text aus heute erledigten Aufgaben, morgen fälligen, überfälligen und offenen Rückrufen (nur Daten dieses Geräts).
       Ausgabe: Kopieren, Teilen/Mail an sich selbst (mailto bzw. Teilen-Menü), Eintrag im Notizbuch entfällt bewusst (nichts wird ungefragt gespeichert).
   (2) Mail zusammenstellen: Projekt wählen, Bausteine ankreuzen (Einsatzbrief, Fotomappe je Raum, Fotodokumentation, alle Pläne),
       Bestätigen legt sie in die Sammelmappe; der Versand läuft über deren Teilen-Menü bzw. Outlook. Es wird nichts automatisch gesendet.
   Arbeitszeiten sind nie enthalten. Abschalten: localStorage bf_tagoff = true. */
(function(){
  if(typeof cpBuild!=="function"||typeof tkProjects!=="function"||typeof v6Start!=="function") return;
  var st={txt:"",pick:null,mail:false};
  function off(){ return store.get("bf_tagoff",false)===true }
  function projects(){ return tkProjects().filter(function(p){ try{ return !tkData(p).del }catch(e){ return false } }).sort(function(a,b){ return a.localeCompare(b,"de") }) }
  function dayOf(ms){ var d=new Date(ms); return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate()) }
  function tomorrow(){ var d=new Date(); d.setDate(d.getDate()+1); return dayOf(d.getTime()) }
  function summary(){
    var iso=isoToday(), tm=tomorrow(), done=[], tmr=[], late=[];
    projects().forEach(function(k){ var l=[]; try{ l=tkData(k).list }catch(e){} l.forEach(function(t){ if(!t||t.del) return;
      if(t.status==="erledigt"){ if(t.m&&dayOf(t.m)===iso) done.push([k,t.was]); return }
      var b=/^\d{4}-\d{2}-\d{2}$/.test(t.bis||"")?t.bis:""; if(!b) return;
      if(b===tm) tmr.push([k,t.was,b]); else if(b<iso) late.push([k,t.was,b]) }) });
    var rc=[]; try{ rc=nbRueckrufe() }catch(e){}
    function sec(h,l,f){ return h+" ("+l.length+")\n"+(l.length?l.map(f).join("\n"):"– keine")+"\n" }
    var de=new Date().toLocaleDateString("de-DE",{weekday:"long",day:"2-digit",month:"2-digit",year:"numeric"});
    var t="Tagesabschluss BauLog, "+de+"\n\n"+sec("Heute erledigt",done,function(x){ return "• "+x[1]+" ["+x[0]+"]" })+"\n"+sec("Morgen fällig",tmr,function(x){ return "• "+x[1]+" ["+x[0]+"]" })+"\n"+sec("Überfällig",late.sort(function(a,b){ return a[2]<b[2]?-1:1 }),function(x){ return "• "+x[1]+" ["+x[0]+"] seit "+tkDate(x[2]) })+"\n"+sec("Offene Rückrufe",rc,function(n){ return "• "+(n.contact||n.title||"Rückruf")+(n.text?": "+String(n.text).slice(0,80):"") });
    return {text:t,done:done.length,tmr:tmr.length,late:late.length,rc:rc.length};
  }
  function html(){
    var ps=projects(), h='<section class="cp-card cp-wide" id="taX"><h2>Tagesabschluss und Mail</h2><div class="row" style="gap:8px;flex-wrap:wrap"><button type="button" class="small primary" data-ta="sum">Tagesabschluss erstellen</button><button type="button" class="small" data-ta="mail">Mail zusammenstellen</button></div>';
    if(st.txt) h+='<div style="margin-top:8px"><textarea id="taT" readonly rows="12" style="width:100%;font:13px/1.4 system-ui,sans-serif">'+esc(st.txt)+'</textarea><div class="row" style="gap:8px;flex-wrap:wrap;margin-top:6px"><button type="button" class="small" data-ta="copy">Kopieren</button><button type="button" class="small" data-ta="share">Teilen / Mail an mich</button><button type="button" class="small" data-ta="close">Schließen</button></div></div>';
    if(st.mail) h+='<div class="help" style="margin-top:8px"><b>Mail zusammenstellen</b><div style="margin:6px 0"><select id="taP" style="width:100%">'+ps.map(function(p){ return '<option'+(p===(st.pick||S.project)?' selected':'')+'>'+esc(p)+'</option>' }).join("")+'</select></div>'
      +['brief|Einsatzbrief Montage (PDF)','rfoto|Fotomappe je Raum (PDF)','doku|Fotodokumentation (PDF)','plans|Alle Pläne (PDF)'].map(function(x){ var a=x.split("|"); return '<label style="display:block;margin:4px 0"><input type="checkbox" data-tak="'+a[0]+'"> '+a[1]+'</label>' }).join("")
      +'<div class="sub" style="margin:6px 0">Bestätigen legt die Bausteine in die Sammelmappe. Dort wählst du Empfänger und Versand (Teilen-Menü/Outlook). Es wird nichts automatisch gesendet.</div><button type="button" class="small primary" data-ta="mok">Bestätigen</button> <button type="button" class="small" data-ta="close">Abbrechen</button></div>';
    return h+'</section>';
  }
  function paint(){
    var el=document.getElementById("startView"), old=document.getElementById("taX");
    if(off()||!el||!window.v6on||!v6on()||v6.view!=="start"){ if(old&&off()) old.remove(); return }
    var n=document.createElement("div"); n.innerHTML=html(); var nx=n.firstChild, anchor=document.getElementById("asX")||document.getElementById("cpX");
    if(old) old.replaceWith(nx); else el.insertBefore(nx,anchor?anchor.nextSibling:el.firstChild);
  }
  function addPlans(){ try{ plansOf().forEach(function(p){ mpAdd("plan",p.id,p.name+(p.stand?" (Stand "+p.stand.split("-").reverse().join(".")+")":"")) }) }catch(e){} }
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("#taX [data-ta]"); if(!b) return; var a=b.getAttribute("data-ta");
    if(a==="sum"){ st.txt=summary().text; st.mail=false; paint() }
    else if(a==="close"){ st.txt=""; st.mail=false; paint() }
    else if(a==="mail"){ st.mail=true; st.txt=""; paint() }
    else if(a==="copy"){ var t=st.txt; (navigator.clipboard&&navigator.clipboard.writeText?navigator.clipboard.writeText(t):Promise.reject()).then(function(){ toast("Kopiert.") },function(){ var x=document.getElementById("taT"); if(x){ x.select(); try{ document.execCommand("copy"); toast("Kopiert.") }catch(er){ toast("Bitte Text markieren und kopieren.") } } }) }
    else if(a==="share"){ var s="Tagesabschluss BauLog "+isoToday().split("-").reverse().join(".");
      if(navigator.share) navigator.share({title:s,text:st.txt}).catch(function(){}); else location.href="mailto:?subject="+encodeURIComponent(s)+"&body="+encodeURIComponent(st.txt) }
    else if(a==="mok"){ var sel=document.getElementById("taP"), pr=sel&&sel.value, ks=[].map.call(document.querySelectorAll("#taX [data-tak]:checked"),function(c){ return c.getAttribute("data-tak") });
      if(!pr) return toast("Bitte ein Projekt wählen."); if(!ks.length) return toast("Bitte mindestens einen Baustein ankreuzen.");
      st.mail=false; paint(); Promise.resolve(S.project===pr?0:pickProject(pr)).then(function(){ setTimeout(function(){
        ks.forEach(function(k){ if(k==="plans") addPlans(); else mpAdd(k,k==="doku"?"all":(k==="brief"?"all":"all"),{brief:"Einsatzbrief Montage",rfoto:"Fotomappe je Raum",doku:"Fotodokumentation"}[k]) });
        try{ mpOpen() }catch(er){} },60) });
    }
  });
  var o6=window.v6Start; window.v6Start=function(){ var r=o6.apply(this,arguments); setTimeout(function(){ try{ paint() }catch(e){} },0); return r };
  setTimeout(function(){ try{ paint() }catch(e){} },1100);
  window.taSummary=summary;
})();
