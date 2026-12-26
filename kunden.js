/* BauLog – Kunden mit mehreren Projekten.
   Teams: ein Kanal je Kunde, darin je Projekt ein Ordner "Projekt <Name>". In der App heißt so ein Projekt "Kunde/Projekt <Name>".
   Alte Projekte ohne "/" bleiben unverändert. Ausschalten: localStorage bf_kdoff=1. */
(function(){
  "use strict";
  function off(){ try{ return localStorage.getItem("bf_kdoff")==="1" }catch(e){ return false } }
  var PRE="Projekt ";
  function partOk(n){ return n&&n.length<=50&&!/[\\\/:*?"<>|#%~&{}]/.test(n)&&!/^[.\s]|[.\s]$/.test(n) }
  function split(n){ var i=String(n).indexOf("/"); return i>0?{k:n.slice(0,i),p:n.slice(i+1)}:null }
  function customers(){
    var m={}, l=[];
    (S.plist||[]).concat(S.projects||[]).forEach(function(n){ var s=split(n); if(s&&!m[s.k]){ m[s.k]=1; l.push(s.k) } });
    /* auch ein Kundenordner ohne Projekt gilt als Kunde, wenn es Projekte mit seinem Namen als Vorsilbe gibt */
    l.sort(function(a,b){ return a.localeCompare(b,"de") });
    return l;
  }
  function projName(p){ p=String(p||"").trim().replace(/\s+/g," "); if(!p) return ""; return /^projekt(\s|$)/i.test(p)?p:PRE+p }

  /* Namen mit genau einem "/" erlauben (Kunde/Projekt …), jeder Teil nach den Teams-Regeln */
  var origOk=window.ovNameOk;
  window.ovNameOk=function(n){
    if(off()||typeof n!=="string"||n.indexOf("/")<0) return origOk?origOk(n):false;
    var a=n.split("/"); return !!(a.length===2&&partOk(a[0])&&partOk(a[1])&&n.length<=101);
  };
  /* Dem Flow Kunde und Projektordner getrennt mitgeben */
  var origSend=window.pnSend;
  if(origSend) window.pnSend=function(url,body){
    try{ if(!off()&&body&&body.action==="createProject"){ var s=split(body.project||body.name||""); if(s){ body.customer=s.k; body.folder=s.p } } }catch(e){}
    return origSend(url,body);
  };

  /* Projektliste nach Kunde gruppieren */
  var origRender=window.renderProjList;
  window.renderProjList=function(){
    origRender();
    if(off()) return;
    try{
      var box=$("projList"), last=null;
      [].slice.call(box.querySelectorAll("button[data-p]")).forEach(function(b){
        var n=b.getAttribute("data-p"), s=split(n);
        if(!s){ last=null; return }
        if(s.k!==last){ var h=document.createElement("div"); h.className="kdHead"; h.setAttribute("role","presentation"); h.textContent=s.k; box.insertBefore(h,b); last=s.k }
        b.classList.add("kdSub"); b.setAttribute("aria-label",n);
        if(b.firstChild&&b.firstChild.nodeType===3) b.firstChild.nodeValue=s.p;
      });
    }catch(e){}
  };

  /* Neues Projekt: Kunde wählen oder neu, dann Projektname */
  function build(){
    if($("kdBox")) return $("kdBox");
    var d=document.createElement("div"); d.id="kdBox"; d.className="field";
    d.innerHTML='<label class="sub" for="kdSel">Kunde (ein Teams-Kanal je Kunde)</label>'+
      '<select id="kdSel" style="width:100%"></select>'+
      '<input id="kdNew" type="text" maxlength="50" placeholder="Name des neuen Kunden" style="width:100%;margin-top:6px" hidden>'+
      '<label class="sub" for="kdPrj" style="margin-top:8px">Projekt beim Kunden (z. B. Labor, Zimmer 1, Hygiene)</label>'+
      '<input id="kdPrj" type="text" maxlength="42" placeholder="z. B. Labor" style="width:100%">'+
      '<div class="help" id="kdOut"></div>';
    var w=$("projNewWarn"); w.parentNode.insertBefore(d,w);
    $("kdSel").addEventListener("change",sync); $("kdNew").addEventListener("input",sync); $("kdPrj").addEventListener("input",sync);
    return d;
  }
  function fillSel(sel){
    var cs=customers(), h='<option value="">Kein Kunde (einzelnes Projekt)</option>';
    cs.forEach(function(k){ h+='<option>'+esc(k)+'</option>' });
    /* alle übrigen Ordner/Kanäle des Teams, damit auch bestehende Kunden ohne "/"-Projekt wählbar sind */
    var more=[], seen={}; cs.forEach(function(k){ seen[k]=1 });
    (S.plist||[]).forEach(function(n){ n=String(n); if(n&&n.indexOf("/")<0&&!seen[n]&&partOk(n)){ seen[n]=1; more.push(n) } });
    more.sort(function(a,b){ return a.localeCompare(b,"de") });
    if(more.length){ h+='<optgroup label="Weitere Ordner im Team (als Kunde nutzen)">'; more.forEach(function(k){ h+='<option>'+esc(k)+'</option>' }); h+='</optgroup>' }
    h+='<option value="__new">Neuer Kunde …</option>';
    $("kdSel").innerHTML=h; $("kdSel").value=sel||"";
  }
  function compose(){
    var sel=$("kdSel").value, k=sel==="__new"?$("kdNew").value.trim().replace(/\s+/g," "):sel, p=$("kdPrj").value;
    if(!k) return p.trim().slice(0,80);                         /* kein Kunde: wie bisher */
    var pn=projName(p); if(!pn) return "";
    return k+"/"+pn;
  }
  function sync(){
    $("kdNew").hidden=$("kdSel").value!=="__new";
    var n=compose(), out=$("kdOut"), sp=split(n);
    pendingNew=n||null;
    if(!n){ out.textContent="Bitte Projektnamen eingeben."; return }
    if(sp){
      if(!window.ovNameOk(n)){ out.textContent="Kunde oder Projekt enthält unerlaubte Zeichen oder ist länger als 50 Zeichen."; pendingNew=null; return }
      out.textContent="Ordner in Teams: Kanal „"+sp.k+"“ → Dateien → Ordner „"+sp.p+"“. Das legt BauLog an, oder du legst ihn dort von Hand an.";
    } else out.textContent="Einzelprojekt: eigener Kanalordner „"+n+"“ wie bisher.";
  }
  function open(){
    if(off()||$("projModal").hidden) return;
    var box=$("projNewBox"); build();
    var t=$("projSearch").value.trim(), s=split(t), sel="";
    fillSel(s?s.k:""); if(s&&customers().indexOf(s.k)<0){ $("kdSel").value="__new"; $("kdNew").value=s.k }
    $("kdPrj").value=s?s.p.replace(/^projekt\s*/i,""):t.replace(/^projekt\s*/i,"");
    $("projInfo").removeAttribute("data-msg");
    box.hidden=false; sync();
    try{ ovNewBox() }catch(e){}
    $("kdPrj").focus();
  }
  var b=$("projNew"); if(b) b.addEventListener("click",function(){ setTimeout(open,0) });
  var go=$("pnGo"); if(go) go.addEventListener("click",function(){ try{ sync() }catch(e){} },true);
  /* Beim Anlegen wird der Kunde gleich ins Projekt eingetragen (Montagebrief, "fehlt: Kunde") */
  function fillCustomer(n){ var sp=split(n); if(!sp||S.project!==n) return; var q=pjGet(n); if(q.kd.k) return; q.kd.k=sp.k; q.kd.m=Date.now(); pjPut(n,q) }
  var yes=$("projNewYes"); if(yes) yes.addEventListener("click",function(){ try{ if(!off()&&$("kdBox")&&!$("projNewBox").hidden){ sync(); var n=compose(); if(n) setTimeout(function(){ try{ fillCustomer(n) }catch(e){} },0) } }catch(e){} },true);
  window.kdCustomers=customers;
})();
