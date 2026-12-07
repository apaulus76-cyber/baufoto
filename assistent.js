"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 7.2: Textauskunft im Cockpit (Assistent Stufe 1). Rein lokal, ohne KI, nur lesend: Stichwörter erkennen den Baustein,
   vor der Auswertung erscheint eine Vorschau, nach Bestätigung das Ergebnis mit Direktsprung. Es wird nichts geändert, gesendet oder erzeugt.
   Bausteine: rote/gelbe Projekte, überfällige Aufgaben (heute, diese Woche, alle), Projekte ohne Änderung seit N Tagen, offene Rückrufe, nächste Meilensteine.
   Abschalten: localStorage bf_assistoff = true. Zuletzt benutzte Befehle: bf_asklast (nur lokal). */
(function(){
  if(typeof cpBuild!=="function"||typeof tkProjects!=="function"||typeof v6Start!=="function") return;
  var st={q:"",plan:null,res:null};
  function off(){ return store.get("bf_assistoff",false)===true }
  function norm(t){ return String(t||"").toLowerCase().replace(/ä/g,"ae").replace(/ö/g,"oe").replace(/ü/g,"ue").replace(/ß/g,"ss") }
  function projects(){ return tkProjects().filter(function(p){ try{ return !tkData(p).del }catch(e){ return false } }).sort(function(a,b){ return a.localeCompare(b,"de") }) }
  function parse(q){
    var t=norm(q), pl=null, days=null, m, scope="alle", prj=projects().filter(function(p){ return norm(p).length>2&&t.indexOf(norm(p))>=0 });
    if(m=/(\d{1,3})\s*tag/.exec(t)) days=+m[1];
    if(/heute/.test(t)) scope="heute"; else if(/woche/.test(t)) scope="woche";
    if(/rueckruf/.test(t)) pl={b:"rueckruf",l:"offene Rückrufe"};
    else if(/meilenstein/.test(t)) pl={b:"meilenstein",l:"nächste Meilensteine"};
    else if(/(nicht bearbeitet|inaktiv|ohne aenderung|nicht geaendert|keine aktivitaet|lange nicht)/.test(t)) pl={b:"inaktiv",l:"Projekte ohne Änderung seit "+(days||30)+" Tagen",days:days||30};
    else if(/aufgabe|ueberfaellig|faellig|offen/.test(t)) pl={b:"aufgaben",l:"überfällige Aufgaben"+(scope==="heute"?" (heute fällig und überfällig)":scope==="woche"?" (bis Ende dieser Woche)":""),scope:scope};
    else if(/\brot|kritisch/.test(t)) pl={b:"rot",l:"rote Projekte"};
    else if(/gelb/.test(t)) pl={b:"gelb",l:"gelbe Projekte"};
    if(pl) pl.prj=prj; return pl;
  }
  function pick(p,list){ return !p.prj.length||p.prj.indexOf(list)>=0 }
  function run(p){
    var out=[], all=cpBuild(), today=sdToday(), iso=isoToday();
    if(p.b==="rot"||p.b==="gelb"){ var c=p.b==="rot"?"r":"y"; Object.keys(all).filter(function(k){ return all[k].c===c&&pick(p,k) }).forEach(function(k){ out.push({pr:k,t:k,d:all[k].why.join(" · ")}) }) }
    if(p.b==="aufgaben"){
      var end=iso; if(p.scope==="woche") end=sdStr(today+(6-((sdDow(today)+6)%7)));
      projects().filter(function(k){ return pick(p,k) }).forEach(function(k){ tkOpenList(k).forEach(function(t){
        var b=/^\d{4}-\d{2}-\d{2}$/.test(t.bis||"")?t.bis:""; if(!b) return;
        if(p.scope==="alle"?b<iso:b<=end) out.push({pr:k,t:t.was,d:k+" · bis "+tkDate(b)+(b<iso?" (überfällig)":""),k:b}) }) });
      out.sort(function(a,b){ return a.k<b.k?-1:1 });
    }
    if(p.b==="inaktiv"){ projects().filter(function(k){ return pick(p,k) }).forEach(function(k){ var l=cpLast(k); if(!l) return; var d=Math.floor((Date.now()-l)/864e5); if(d>=p.days) out.push({pr:k,t:k,d:d+" Tage ohne Änderung",k:-d}) }); out.sort(function(a,b){ return a.k-b.k }) }
    if(p.b==="rueckruf"){ try{ nbRueckrufe().forEach(function(n){ out.push({pr:"",t:(n.contact||n.title||"Rückruf"),d:String(n.text||"").slice(0,80)}) }) }catch(e){} }
    if(p.b==="meilenstein"){ Object.keys(all).filter(function(k){ return all[k].next&&pick(p,k) }).sort(function(a,b){ return all[a].next.s-all[b].next.s }).forEach(function(k){ out.push({pr:k,t:all[k].next.n,d:k+" · "+sdShort(all[k].next.s)}) }) }
    return out;
  }
  var HELP="Ich verstehe zum Beispiel: „welche projekte sind rot“, „welche projekte sind gelb“, „überfällige aufgaben“, „aufgaben diese woche“, „aufgaben heute“, „projekte seit 30 tagen nicht bearbeitet“, „offene rückrufe“, „nächste meilensteine“. Ein Projektname im Satz begrenzt die Auswertung auf dieses Projekt.";
  function html(){
    var h='<section class="cp-card cp-wide" id="asX"><h2>Fragen an das Cockpit</h2><div class="row" style="gap:8px"><input type="text" id="asQ" maxlength="200" placeholder="z. B. welche projekte sind rot" value="'+esc(st.q)+'" style="flex:1" autocomplete="off"><button type="button" class="small primary" data-as="go">Los</button></div>';
    if(st.plan) h+='<div class="help" style="margin-top:8px"><b>Ich werte aus:</b> '+esc(st.plan.l)+', '+(st.plan.prj.length?esc(st.plan.prj.join(", ")):"alle Projekte")+'. <button type="button" class="small primary" data-as="ok">Bestätigen</button> <button type="button" class="small" data-as="no">Abbrechen</button></div>';
    else if(st.res&&st.res.none) h+='<div class="help" style="margin-top:8px">Das habe ich nicht verstanden. '+esc(HELP)+'</div>';
    if(st.res&&st.res.rows){ h+='<div style="margin-top:8px">'+(st.res.rows.length?st.res.rows.slice(0,20).map(function(r){ return '<button type="button" class="cp-row" '+(r.pr?'data-as="open" data-pr="'+esc(r.pr)+'"':'')+'><span class="cp-main"><b>'+esc(r.t)+'</b><span>'+esc(r.d||"")+'</span></span></button>' }).join(""):'<div class="cp-empty">Nichts gefunden.</div>')+(st.res.rows.length>20?'<div class="cp-more">… und '+(st.res.rows.length-20)+' weitere.</div>':"")+'<div class="cp-more">Stand dieses Geräts.</div></div>' }
    var last=store.get("bf_asklast",[]); if(!st.plan&&!st.res&&Array.isArray(last)&&last.length) h+='<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px">'+last.slice(0,5).map(function(q){ return '<button type="button" class="small" data-as="re" data-q="'+esc(q)+'">'+esc(q)+'</button>' }).join("")+'</div>';
    return h+'</section>';
  }
  function paint(){
    var el=document.getElementById("startView"); if(!el||off()||!window.v6on||!v6on()||v6.view!=="start") { var o=document.getElementById("asX"); if(o&&off()) o.remove(); return }
    var n=document.createElement("div"); n.innerHTML=html(); var nx=n.firstChild, old=document.getElementById("asX"), f=document.activeElement&&document.activeElement.id==="asQ";
    var cx=document.getElementById("cpX"), pos=cx?cx.nextSibling:el.firstChild;
    if(old) old.replaceWith(nx); else el.insertBefore(nx,pos);
    if(f){ var i=document.getElementById("asQ"); if(i){ i.focus(); try{ i.setSelectionRange(i.value.length,i.value.length) }catch(e){} } }
  }
  function ask(q){
    st.q=q; st.res=null; st.plan=parse(q); if(!st.plan) st.res={none:true}; paint();
  }
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("#asX [data-as]"); if(!b) return; var a=b.getAttribute("data-as");
    if(a==="go"){ ask((document.getElementById("asQ")||{}).value||"") }
    else if(a==="re"){ ask(b.getAttribute("data-q")) }
    else if(a==="no"){ st.plan=null; st.res=null; paint() }
    else if(a==="ok"&&st.plan){ var rows=[]; try{ rows=run(st.plan) }catch(x){} st.res={rows:rows}; st.plan=null; var l=store.get("bf_asklast",[]); if(!Array.isArray(l)) l=[]; l=l.filter(function(x){ return x!==st.q }); l.unshift(st.q); store.set("bf_asklast",l.slice(0,5)); paint() }
    else if(a==="open"){ var pr=b.getAttribute("data-pr"); if(pr&&typeof pickProject==="function"){ pickProject(pr); setTimeout(function(){ try{ v6Go("start") }catch(x){} },0) } }
  });
  document.addEventListener("keydown",function(e){ if(e.key==="Enter"&&e.target&&e.target.id==="asQ"){ e.preventDefault(); ask(e.target.value) } });
  var o6=window.v6Start; window.v6Start=function(){ var r=o6.apply(this,arguments); setTimeout(function(){ try{ paint() }catch(e){} },0); return r };
  setTimeout(function(){ try{ paint() }catch(e){} },1000);
  window.asParse=parse; window.asRun=run; window.asAsk=ask;
})();
