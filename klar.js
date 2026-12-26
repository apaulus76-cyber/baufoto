"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 8.6: vereinfachte Checklisten (Montage, Erstbegehung) und Dokumente als Ordnerbaum mit Vorschaubild.
   Die Ansichten ordnen nur neu an; Dateien und bisherige Häkchen bleiben erhalten. */
(function(){
  var css=document.createElement("style");
  css.textContent='.k-ph{border:1px solid var(--line,#d5dee9);border-radius:10px;margin:0 0 8px;background:var(--surface,#fff)}.k-ph>summary{padding:12px;cursor:pointer;font-weight:700;display:flex;justify-content:space-between;gap:8px}'
    +'.k-row{border-top:1px solid rgba(128,128,128,.2);padding:2px 12px;display:flex;flex-wrap:wrap;align-items:flex-start;column-gap:10px}.k-row>label{flex:1 1 260px;display:flex;gap:12px;align-items:center;min-height:44px;cursor:pointer}'
    +'.k-row input[type=checkbox]{width:22px;height:22px;flex:none;margin:0}.k-row input:checked+span{opacity:.55;text-decoration:line-through}'
    +'.k-who>summary{cursor:pointer;min-height:44px;line-height:44px;font-size:14px;opacity:.7}.k-who[open]{flex-basis:100%}.k-who input{min-height:38px;font:inherit;margin:0 6px 8px 0;padding:4px 8px}'
    +'.rmc.k-eb{padding:4px 10px!important;margin:0 0 6px!important}.k-eb>.row:first-child{gap:10px;min-height:44px}.k-eb>.row:first-child b{flex:1;font-weight:600}.k-eb>.row:first-child input[type=checkbox]{width:22px;height:22px;flex:none}.k-eb summary{cursor:pointer;font-size:14px;opacity:.7;min-height:32px}'
    +'#dkGrid.k-tree{display:block!important}#dkGrid details.k-dir{margin:0 0 4px}#dkGrid .k-dir>summary{cursor:pointer;min-height:40px;display:flex;align-items:center;gap:8px;font-weight:600}'
    +'#dkGrid .k-files{margin-left:11px;padding-left:14px;border-left:1px solid var(--line,#d5dee9)}'
    +'#dkGrid .k-files>.dkt{display:grid!important;grid-template-columns:56px minmax(0,1fr) auto;grid-template-rows:auto auto;column-gap:12px;align-items:center;width:100%;text-align:left;margin:0 0 4px;padding:6px 8px;min-height:84px;height:auto}'
    +'#dkGrid .k-files .dkimg{grid-row:1/3;width:56px!important;height:72px!important;aspect-ratio:auto!important;overflow:hidden;display:flex;align-items:center;justify-content:center}#dkGrid .k-files .dkimg img{width:100%;height:100%;object-fit:cover}'
    +'#dkGrid .k-files .dkn{grid-column:2;align-self:end}#dkGrid .k-files .dkm{grid-column:2;align-self:start}#dkGrid .k-files .dkst{grid-column:3;grid-row:1/3}';
  document.head.appendChild(css);

  /* ---------- Montage-Checkliste: bisherige Häkchen auf die zusammengefassten Punkte übertragen ---------- */
  var OLD={m1:["a1","a2"],m2:["a3"],m3:["a4"],m4:["b1"],m5:["b2","b3"],m6:["b4","b5"],m7:["c1"],m8:["c2","c3"],m9:["c4"],m10:["d1","d2","d3"],m11:["d4"],m12:["d5"],m13:["e1"],m14:["e2"],m15:["e3"],m16:["e4"],m17:["e5","e6"]};
  function migrate(){
    if(typeof it==="undefined"||!it.kv) return;
    Object.keys(OLD).forEach(function(n){
      var o=OLD[n];
      /* nur, solange der neue Punkt nie angefasst wurde; erledigt nur, wenn alle alten Teilpunkte erledigt waren */
      if(!it.kv[n+".d"]&&o.every(function(k){ return itV(k+".d") })) itSet(n+".d","1");
      ["w","b"].forEach(function(f){ if(it.kv[n+"."+f]) return; var l=o.map(function(k){ return itV(k+"."+f) }).filter(Boolean); if(!l.length) return;
        itSet(n+"."+f,f==="w"?l.filter(function(x,i){ return l.indexOf(x)===i }).join(", ").slice(0,60):l.sort()[0]) });
    });
  }
  if(typeof itSecHtml==="function"){
    var oS=itSecHtml;
    window.itSecHtml=itSecHtml=function(pr,s){
      if(s!=="ck") return oS.apply(this,arguments);
      migrate();
      var first=true;
      return IT_SPEC.ck.map(function(b){
        var pts=b.r.filter(function(f){ return f.c });
        if(!pts.length) return b.r.map(function(f){ return '<div class="itgrid">'+itRow(f,b)+'</div>' }).join("");
        var done=pts.filter(function(f){ return itV(f.c+".d") }).length, open=first&&done<pts.length; if(open) first=false;
        return '<details class="k-ph"'+(open?" open":"")+'><summary><span>'+esc(b.h)+'</span><span data-kn>'+done+' von '+pts.length+'</span></summary>'+pts.map(function(f){
          var k=f.c, w=itV(k+".w"), bis=itV(k+".b"), info=[w,bis&&"bis "+bis.split("-").reverse().join(".")].filter(Boolean).join(" · ");
          return '<div class="k-row"><label><input type="checkbox" data-itf="'+k+'.d"'+(itV(k+".d")?" checked":"")+'><span>'+esc(f.l)+'</span></label><details class="k-who"><summary>'+esc(info||"wer / bis")+'</summary><input type="text" data-itf="'+k+'.w" value="'+esc(w)+'" placeholder="wer" aria-label="wer" maxlength="60"><input type="date" data-itf="'+k+'.b" value="'+esc(bis)+'" aria-label="bis"></details></div>';
        }).join("")+'</details>';
      }).join("");
    };
    document.addEventListener("change",function(e){
      var d=e.target&&e.target.closest&&e.target.closest(".k-ph"); if(!d||e.target.type!=="checkbox") return;
      var a=d.querySelectorAll("input[type=checkbox]"); d.querySelector("[data-kn]").textContent=[].filter.call(a,function(x){ return x.checked }).length+" von "+a.length;
    });
  }

  /* ---------- Erstbegehung: eine Zeile je Punkt, Einzelheiten zum Aufklappen ---------- */
  var openEb={};
  function compactEb(){
    var body=document.getElementById("pjBody"); if(!body) return;
    var cards=body.querySelectorAll('.rmc[data-k="eb"]:not(.k-eb)'); if(!cards.length) return;
    [].forEach.call(cards,function(c){
      var head=c.firstElementChild, ok=c.querySelector('input[data-rf="ok"]'), id=c.getAttribute("data-id"); if(!head||!ok) return;
      c.classList.add("k-eb"); var lab=ok.parentNode, title=head.querySelector("b");
      ok.setAttribute("aria-label","erledigt: "+(title?title.textContent:"")); head.insertBefore(ok,head.firstChild); if(lab&&lab!==c) lab.remove();
      var d=document.createElement("details"), s=document.createElement("summary"); d.open=!!openEb[id]||(title&&title.textContent==="Neuer Punkt");
      var has=(c.querySelector('[data-rf="nt"]')||{}).value, foto=c.querySelector("img");
      s.textContent="Notiz, Foto, Name"+(has?" · Notiz vorhanden":"")+(foto?" · Foto vorhanden":""); d.appendChild(s);
      while(head.nextSibling) d.appendChild(head.nextSibling); c.appendChild(d);
      d.addEventListener("toggle",function(){ openEb[id]=d.open });
    });
    var all=body.querySelectorAll('.rmc[data-k="eb"] input[data-rf="ok"]'), old=body.querySelector("#kEbN"); if(old) old.remove();
    var p=document.createElement("div"); p.id="kEbN"; p.style.cssText="font-weight:700;margin:0 0 8px"; p.textContent=[].filter.call(all,function(x){ return x.checked }).length+" von "+all.length+" geprüft";
    var f=body.querySelector('.rmc[data-k="eb"]'); f.parentNode.insertBefore(p,f);
  }
  var pb=document.getElementById("pjBody"); if(pb){ new MutationObserver(compactEb).observe(pb,{childList:true,subtree:false});
    pb.addEventListener("change",function(e){ if(e.target.getAttribute("data-rf")!=="ok") return; var n=pb.querySelector("#kEbN"), a=pb.querySelectorAll('.rmc[data-k="eb"] input[data-rf="ok"]'); if(n) n.textContent=[].filter.call(a,function(x){ return x.checked }).length+" von "+a.length+" geprüft" }) }

  /* ---------- Dokumente als Ordnerbaum ---------- */
  var closed={};
  function folder(kind,id){
    var pr=S.project;
    if(kind==="plan") return DK_ORD[1];
    if(kind==="dc"){ var d=dkDocs(pr).filter(function(x){ return x.id===id })[0]||{}; return (d.tf&&d.tf.o)||d.tq||dkGuessOrd((d.n||"")+" "+(d.k&&d.k!=="Dokument"?d.k:"")) }
    var p=String(id).split("|"), area=kind==="tf"?p[2]:p[1], name=p.slice(kind==="tf"?3:2).join("|");
    if(/protokoll/i.test(area||"")) return DK_ORD[3];
    return DK_ORD.indexOf(area)>=0?area:dkGuessOrd(name);
  }
  var obs=null;
  function tree(){
    var g=document.getElementById("dkGrid"); if(!g) return;
    var fresh=[].filter.call(g.children,function(x){ return x.classList.contains("dkt") }); if(!fresh.length){ if(!g.querySelector(".k-dir")) g.classList.remove("k-tree"); return }
    g.classList.add("k-tree");
    var dirs={}; fresh.forEach(function(t){ var f=folder(t.getAttribute("data-dk"),t.getAttribute("data-id")); (dirs[f]=dirs[f]||[]).push(t) });
    Object.keys(dirs).sort().forEach(function(name){
      var d=document.createElement("details"), s=document.createElement("summary"), box=document.createElement("div");
      d.className="k-dir"; d.open=!closed[name]; box.className="k-files";
      s.textContent="📁 "+name.replace(/^\d\d /,"")+" ("+dirs[name].length+")"; d.appendChild(s); d.appendChild(box);
      dirs[name].sort(function(a,b){ return a.querySelector(".dkn").textContent.localeCompare(b.querySelector(".dkn").textContent,"de",{numeric:true}) }).forEach(function(t){ box.appendChild(t) });
      d.addEventListener("toggle",function(){ closed[name]=!d.open });
      g.appendChild(d);
    });
  }
  var grid=document.getElementById("dkGrid");
  if(grid){ obs=new MutationObserver(tree); obs.observe(grid,{childList:true}); }
})();
