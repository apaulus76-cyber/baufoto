"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 7.1: Projektvorlage für den Terminplan und Meilensteinregeln.
   Vorlage: 5 Phasen, 14 Vorgänge, 6 Meilensteine (25 Einträge) mit festen IDs (tp1-…), damit das Anlegen auf zwei Geräten nach dem Abgleich
   nie doppelte Einträge ergibt. Angeboten wird sie nur bei leerem Terminplan ohne Vorlageneintrag; bestehende Projekte werden nie verändert.
   Regeln: Erreicht ein Meilenstein "Montage gestartet" bzw. "Montage abgeschlossen" Fortschritt 100 %, werden einmalig Aufgaben angelegt
   (Feld src "meilenstein", rg = Regel, mi = Meilenstein, feste ID, m = 1). Der Meilenstein merkt die Ausführung im Feld ar.
   Mit m = 1 gewinnt bei jedem Abgleich ein Löschvermerk oder jede Änderung des Anwenders gegen eine erneut erzeugte Kopie eines veralteten Geräts.
   Geprüft wird nur nach dem Speichern im Terminplan und nach einem Abgleich mit dem Team.
   Schalter (localStorage): bf_tplon=false schaltet alles ab; bf_tplrules={"r-mg":false,"r-ma":false} einzelne Regeln; bf_tplno={Projekt:true} kein Angebot. */
(function(){
  if(typeof schGet!=="function"||typeof schPut!=="function"||typeof schCompute!=="function"||typeof tkData!=="function") return;
  var PH=[["Anfrage",["Anfrage eingegangen","Objekt angelegt"]],["Planung",["Aufmaß","Planprüfung","Freigaben"]],["Vorbereitung",["Bestellung","Materialprüfung","Terminplanung"]],["Ausführung",["Montage","Teilabnahmen","Mängelbearbeitung"]],["Abschluss",["Endabnahme","Revisionsunterlagen","Schlussrechnung"]]];
  var MS=[["Planung freigegeben",2],["Material geliefert",3],["Montage gestartet",4],["Montage abgeschlossen",4],["Abnahme erfolgt",5],["Rechnung gestellt",5]];
  var RULES=[{id:"r-mg",name:"Montage gestartet",tasks:["Wöchentlicher Baustellenbericht"]},{id:"r-ma",name:"Montage abgeschlossen",tasks:["Restmängel prüfen","Abnahme vereinbaren","Dokumentation erstellen"]}];
  var busy=false, later={};
  function on(){ return store.get("bf_tplon",true)!==false }
  function norm(n){ return String(n||"").toLowerCase().replace(/\s+/g," ").trim() }
  function ruleOn(id){ var r=store.get("bf_tplrules",null); return !(r&&typeof r==="object"&&r[id]===false) }
  function noAsk(pr){ var o=store.get("bf_tplno",null); return !!(o&&typeof o==="object"&&o[pr]===true) }
  function hasTpl(s){ return s.items.some(function(x){ return typeof x.tpl==="string"&&x.tpl.indexOf("v1:")===0 }) }
  function canOffer(pr){ var s=schGet(pr); return schLive(s).length===0&&!hasTpl(s) }

  /* ---- Vorlage anlegen ---- */
  function items(){
    var out=[], o=0, st=sdStr(sdToday()), now=Date.now();
    function mk(id,tpl,p,n,x){ var e={id:id,p:p,n:n,g:"",s:st,d:1,md:"a",dp:[],pr:0,tk:[],nt:"",o:++o,m:now,tpl:tpl}; for(var k in x) e[k]=x[k]; return e }
    PH.forEach(function(ph,i){
      var pid="tp1-p"+(i+1); out.push(mk(pid,"v1:p"+(i+1),"","Phase "+(i+1)+" - "+ph[0],{ph:true}));
      ph[1].forEach(function(n,j){ out.push(mk(pid+"-"+String.fromCharCode(97+j),"v1:p"+(i+1)+String.fromCharCode(97+j),pid,n,{})) });
      MS.forEach(function(m,k){ if(m[1]===i+1) out.push(mk("tp1-m"+(k+1),"v1:m"+(k+1),pid,m[0],{ms:true})) });
    });
    return out;
  }
  function apply(pr){
    if(!on()) return 0; var s=schGet(pr); if(hasTpl(s)||schLive(s).length) return 0;
    var have={}; s.items.forEach(function(x){ have[x.id]=1 }); var add=items().filter(function(x){ return !have[x.id] });
    s.items=s.items.concat(add); schPut(pr,s); return add.length;
  }

  /* ---- Meilensteinregeln ---- */
  function run(pr){
    if(!on()||busy||!pr) return 0; busy=true; var made=0, names=[];
    try{
      var s=schGet(pr), C=schCompute(s,sdToday(),schTaskMap(pr)), d=tkData(pr), ch=false;
      s.items.forEach(function(it){
        if(it.del||!it.ms||it.ar) return;
        var rule=RULES.filter(function(r){ return norm(r.name)===norm(it.n) })[0]; if(!rule||!ruleOn(rule.id)) return;
        var r=C.res[it.id]; if(!r||(r.prog||0)<100) return;
        rule.tasks.forEach(function(t,i){
          var id=("tr-"+rule.id+"-"+it.id+"-"+(i+1)).slice(0,40);
          if(d.list.some(function(x){ return x.id===id })) return;
          d.list.push({id:id,was:t,wer:"",bis:"",status:"offen",m:1,src:"meilenstein",rg:rule.id,mi:it.id}); made++;
        });
        it.ar=rule.id; it.m=Date.now(); ch=true; names.push(it.n);
      });
      if(ch){ d.sch=s; tkWrite(pr,d) }
    }catch(e){ made=0 }
    busy=false;
    if(made){ try{ toast(made+" Aufgabe"+(made===1?"":"n")+" aus Meilenstein „"+names.join("“, „")+"“ angelegt.") }catch(e){} try{ if(!$("tasks").hidden) tkRender() }catch(e2){} }
    return made;
  }

  /* ---- Oberfläche ---- */
  function bar(){
    var old=document.getElementById("tplBar"); if(old) old.remove();
    var pr=S.project; if(!pr||!on()||typeof $!=="function"||!$("sched")||$("sched").hidden||!canOffer(pr)) return;
    var ask=!noAsk(pr)&&!later[pr], d=document.createElement("div"); d.id="tplBar"; d.className="help";
    d.style.cssText="margin:8px 10px;padding:10px;border:1px solid var(--line);border-radius:12px;background:var(--surface)";
    d.innerHTML=ask?'<b>Standardphasen anlegen?</b> 5 Phasen, 14 Vorgänge und 6 Meilensteine. Daten und Dauern passt du danach an.<div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap"><button type="button" class="small primary" data-tpl="ja">Anlegen</button><button type="button" class="small" data-tpl="later">Später</button><button type="button" class="small" data-tpl="no">Nicht mehr fragen</button></div>':'<button type="button" class="small" data-tpl="ja">Standardphasen</button>';
    d.addEventListener("click",function(e){
      var b=e.target&&e.target.closest?e.target.closest("[data-tpl]"):null; if(!b) return; var k=b.getAttribute("data-tpl");
      if(k==="ja"){ var n=apply(pr); try{ toast(n+" Einträge angelegt. Termine und Dauern kannst du jetzt anpassen.") }catch(x){} schRender(); return }
      if(k==="later") later[pr]=true; else { var o=store.get("bf_tplno",null); if(!o||typeof o!=="object") o={}; o[pr]=true; store.set("bf_tplno",o) }
      bar();
    });
    var ref=$("schAdd")&&$("schAdd").parentNode; if(ref&&ref.parentNode) ref.parentNode.insertBefore(d,ref); else $("sched").insertBefore(d,$("sched").firstChild);
  }
  var oR=window.schRender; if(typeof oR==="function") window.schRender=function(){ var r=oR.apply(this,arguments); try{ bar() }catch(e){} return r };
  var oP=window.schPut; window.schPut=function(pr){ var r=oP.apply(this,arguments); try{ if(!busy) run(pr) }catch(e){} return r };
  var oT=window.tkRender; if(typeof oT==="function") window.tkRender=function(){
    var r=oT.apply(this,arguments);
    try{ var pr=S.project, m={}; tkList(pr).forEach(function(t){ if(t.src==="meilenstein") m[t.id]=t });
      [].slice.call(document.querySelectorAll("#tkList .trow[data-id]")).forEach(function(row){ var t=m[row.getAttribute("data-id")]; if(!t||row.querySelector(".tplauto")) return;
        var s=schGet(pr).items.filter(function(x){ return x.id===t.mi })[0], b=row.querySelector(".ttxt b"); if(!b) return;
        var sp=document.createElement("span"); sp.className="tplauto"; sp.textContent=" Auto"; sp.title="automatisch angelegt aus Meilenstein"+(s?" „"+s.n+"“":""); sp.style.cssText="font-size:11px;font-weight:600;color:var(--muted,#667085);border:1px solid var(--line);border-radius:6px;padding:0 4px;margin-left:6px"; b.appendChild(sp) }) }catch(e){}
    return r;
  };
  window.addEventListener("bf-remote",function(){ try{ run(S.project) }catch(e){} });
  window.tplApply=apply; window.tplRun=run; window.tplItems=items; window.tplCanOffer=canOffer;
})();
