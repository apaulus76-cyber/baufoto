"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 7.15: Mit der KI sprechen. Ein Satz (getippt oder diktiert) wird von der Firmen-KI (kiAsk, Fall „ki“ im Flow BauLog-Kalender)
   in Einträge umgewandelt: Termine mit Hinweisen, Aufgaben, Mängel, Montage/Demontage/Anlieferung, Notizen. Ergebnis sind die bekannten Prüfkarten
   (freitext.js). Gespeichert wird NIE ohne „Übernehmen“. Gesendet wird nur dein Satz, das heutige Datum, Projekt-, Raum- und Gewerknamen.
   Ohne KI-Adresse oder bei Fehler greift die lokale Freitext-Erkennung. Schalter: bf_skoff=true. */
(function(){
  if(typeof kiAsk!=="function"||typeof v6Start!=="function") return;
  function off(){ return store.get("bf_skoff",false)===true }
  var WDN=["Sonntag","Montag","Dienstag","Mittwoch","Donnerstag","Freitag","Samstag"];
  var TYS={task:1,anm:1,mangel:1,mo:1,dem:1,an:1,term:1,note:1};
  var st={busy:false,msg:"",say:store.get("bf_sksay",false)===true};
  function nz(s){ return String(s==null?"":s) }
  function iso(d){ return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate()) }
  function projects(){ var l=[]; try{ l=tkProjects().slice() }catch(e){} (S.plist||[]).forEach(function(n){ if(l.indexOf(n)<0) l.push(n) }); if(S.project&&l.indexOf(S.project)<0) l.push(S.project); return l.sort(function(a,b){ return a.localeCompare(b,"de") }) }
  function roomsOf(pr){ try{ return pr?rmRooms(pr):[] }catch(e){ return [] } }
  function prompt_(text){
    var d=new Date(), rs=roomsOf(S.project).map(function(r){ return nz(r.n) }).filter(Boolean);
    return "Du bist der Eingabe-Assistent der Bau-App BauLog (Montageleiter, Deutsch). Wandle meinen Satz in Einträge um. Antworte NUR mit JSON, ohne Text davor oder danach.\n\n"
      +"HEUTE: "+WDN[d.getDay()]+", "+iso(d)+"\nAKTUELLES PROJEKT: "+(S.project||"keines")+"\nPROJEKTE: "+(projects().join("; ")||"-")+"\n"
      +"RÄUME im aktuellen Projekt: "+(rs.join("; ")||"-")+"\n\n"
      +"FORMAT:\n{\"punkte\":[{\"art\":\"term|task|mangel|anm|mo|dem|an|note\",\"projekt\":\"\",\"titel\":\"\",\"datum\":\"YYYY-MM-DD\",\"datum_bis\":\"\",\"von\":\"HH:MM\",\"bis\":\"HH:MM\",\"wer\":\"\",\"ort\":\"\",\"raum\":\"\",\"terminart\":\"kd|bb|me|\",\"hinweise\":\"\"}],\"antwort\":\"ein kurzer Satz, was du verstanden hast\"}\n\n"
      +"REGELN:\n- art: term=Termin, task=Aufgabe, mangel=Mangel, anm=Anmerkung für ein Gewerk, mo=Montage, dem=Demontage, an=Anlieferung, note=Notiz.\n"
      +"- Datum immer als YYYY-MM-DD. Relative Angaben (morgen, nächsten Freitag, in zwei Wochen) rechnest du ab HEUTE selbst aus. Fehlt ein Datum, lass es leer, erfinde keines.\n"
      +"- projekt nur aus der PROJEKTE-Liste, sonst leer (dann gilt das aktuelle Projekt). raum nur aus der RÄUME-Liste.\n"
      +"- Termin mit Gewerk (z. B. Elektriker): titel = Gewerk und Grund, z. B. „Elektriker – Steckdosen Zimmer 1“. Baubesprechung/Meeting: terminart=me; Kundentermin: kd; Baustellenbesuch: bb.\n"
      +"- hinweise: Wenn ich bei einem Termin Informationen oder „was zu tun ist“ möchte, schreibe 3 bis 6 knappe Stichpunkte (Vorbereitung, Tagesordnung, mitbringen, klären), jeweils in einer eigenen Zeile mit „- “. Nur Allgemeines, das aus meinem Satz folgt oder fachlich üblich ist. Erfinde keine Namen, Zahlen oder Fakten.\n"
      +"- Mehrere Wünsche in einem Satz ergeben mehrere Punkte.\n- Ist mein Satz nur eine Frage und kein Auftrag, lass punkte leer und beantworte sie in antwort, ohne etwas zu erfinden.\n\n"
      +"MEIN SATZ:\n"+text;
  }
  function parseJson(t){ var j=null; try{ j=JSON.parse(kiJson(t)) }catch(e){} return j&&typeof j==="object"?j:null }
  function okDate(s){ return /^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(new Date(s+"T12:00:00")) ? s : "" }
  function okTime(s){ var m=/^(\d{1,2}):(\d{2})$/.exec(nz(s).trim()); if(!m||+m[1]>23||+m[2]>59) return ""; return pad(+m[1])+":"+m[2] }
  /* KI-Punkte -> Karten für freitext.js */
  function toRows(j,src){
    var pl=projects(), out=[];
    (Array.isArray(j.punkte)?j.punkte:[]).slice(0,10).forEach(function(p){
      if(!p||typeof p!=="object") return; var ty=nz(p.art).toLowerCase(); if(!TYS[ty]) ty="task";
      var pr=S.project||""; var pj=nz(p.projekt).trim(); if(pj){ pl.forEach(function(n){ if(n.toLowerCase()===pj.toLowerCase()) pr=n }) }
      var r={src:src,ty:ty,known:true,pr:pr,txt:nz(p.titel).trim().slice(0,300),wer:nz(p.wer).trim().slice(0,80),loc:nz(p.ort).trim().slice(0,60),
        d:okDate(nz(p.datum).trim()),d2:ty==="mo"?okDate(nz(p.datum_bis).trim()):"",s:"",e:"",rm:"",a:"",tp:"",nt:"",mine:false};
      if(ty==="term"){ r.s=okTime(p.von); r.e=okTime(p.bis); var a=nz(p.terminart).toLowerCase(); if(/^(kd|bb|me)$/.test(a)){ r.a=a; r.tp="1" } r.nt=nz(p.hinweise).trim().slice(0,1500); if(r.s&&!r.e){ var q=r.s.split(":"), tt=+q[0]*60+ +q[1]+60; r.e=tt<24*60?pad(Math.floor(tt/60))+":"+pad(tt%60):"23:59" } }
      if(ty==="mo"||ty==="an"||ty==="dem"){ var h=nz(p.hinweise).trim(); if(h) r.txt=(r.txt?r.txt+(/[.!?]$/.test(r.txt)?" ":". "):"")+h.replace(/\n+/g," ").slice(0,250); r.tp=ty==="dem"?"1":"" }
      var rn=nz(p.raum).trim().toLowerCase(); if(rn&&(ty==="mo"||ty==="an"||ty==="dem"||ty==="mangel")) roomsOf(pr).forEach(function(x){ if(nz(x.n).toLowerCase()===rn){ if(ty==="mangel") r.loc=r.loc||nz(x.n); else r.rm=x.id } });
      if(r.txt||ty==="term"||ty==="mo"||ty==="an"||ty==="dem") out.push(r);
    });
    return out;
  }
  function speak(t){ if(!st.say||!t||!window.speechSynthesis||!window.SpeechSynthesisUtterance) return; try{ speechSynthesis.cancel(); var u=new SpeechSynthesisUtterance(String(t).slice(0,300)); u.lang="de-DE"; speechSynthesis.speak(u) }catch(e){} }
  function hasKi(){ try{ return !!kiUrl() }catch(e){ return false } }
  function html(){
    var mic=dictClass();
    return '<section class="cp-card cp-wide" id="skX"><h2>Mit der KI sprechen</h2>'
      +'<textarea id="skQ" rows="2" maxlength="1200" autocomplete="off" spellcheck="false" placeholder="z. B. Termin für Elektriker am 14.01. wegen Steckdosen Zimmer 1 · oder: Baubesprechung am 20.01. um 9 Uhr, mit Hinweisen was vorzubereiten ist" style="width:100%;font:inherit;padding:10px;border-radius:10px;border:1px solid var(--line,#ccc);background:var(--surface,#fff);color:inherit"></textarea>'
      +'<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px;align-items:center">'
      +(mic?'<button type="button" id="skMic" class="small">Sprechen</button>':'')
      +'<button type="button" class="small primary" data-sk="go" id="skGo">Verstehen lassen</button>'
      +'<label style="display:flex;align-items:center;gap:6px;font-size:14px"><input type="checkbox" id="skSay"'+(st.say?" checked":"")+'> Antwort vorlesen</label></div>'
      +'<div class="sub" id="skSt" style="margin-top:6px">'+esc(st.msg||(hasKi()?"Du bekommst Prüfkarten. Gespeichert wird erst nach „Übernehmen“. Gesendet werden nur dein Satz, das Datum sowie Projekt- und Raumnamen an die Firmen-KI."+(mic?"":" Auf iPhone und iPad: Mikrofon der Tastatur zum Sprechen nutzen."):"Keine KI-Adresse eingetragen: BauLog nutzt die einfache Texterkennung."))+'</div></section>';
  }
  function paint(){
    var el=document.getElementById("startView"), old=document.getElementById("skX");
    if(off()||!el||!window.v6on||!v6on()||v6.view!=="start"){ if(old&&off()) old.remove(); return }
    var q=old&&document.getElementById("skQ")?document.getElementById("skQ").value:"", foc=document.activeElement&&document.activeElement.id==="skQ";
    var n=document.createElement("div"); n.innerHTML=html(); var nx=n.firstChild; nx.querySelector("#skQ").value=q;
    if(old) old.replaceWith(nx); else { var a=document.getElementById("bfX")||document.getElementById("asX")||document.getElementById("cpX"); el.insertBefore(nx,a||el.firstChild) }
    if(foc) document.getElementById("skQ").focus();
  }
  function note(m){ st.msg=m; var e=document.getElementById("skSt"); if(e) e.textContent=m }
  function localFallback(text,why){
    if(window.ftOpen&&window.ftParse&&window.ftParse(text).length){ note(why+" Die einfache Texterkennung hat den Satz geprüft."); window.ftOpen(text,false) }
    else note(why+" Der Satz konnte auch lokal nicht erkannt werden. Beginne zum Beispiel mit „Termin“ oder „Aufgabe“.");
  }
  function go(){
    if(st.busy) return; var q=document.getElementById("skQ"), text=q?q.value.trim():""; if(!text){ note("Bitte sprich oder schreibe zuerst einen Satz."); return }
    if(!window.ftOpenRows){ note("Prüfkarten sind nicht verfügbar."); return }
    if(!hasKi()){ localFallback(text,"Keine KI-Adresse eingetragen."); return }
    st.busy=true; var b=document.getElementById("skGo"); if(b) b.disabled=true; note("Die KI versteht deinen Satz … (bis zu einer Minute)");
    window.kiAsk(prompt_(text)).then(function(t){
      var j=parseJson(t); if(!j){ localFallback(text,"Die KI-Antwort war nicht lesbar."); return }
      var rows=toRows(j,text), ans=nz(j.antwort).trim().slice(0,300);
      if(!rows.length){ note(ans||"Die KI hat daraus keinen Eintrag gemacht."); speak(ans); return }
      note(ans||(rows.length+" Punkt"+(rows.length===1?"":"e")+" erkannt. Bitte prüfen.")); speak(ans);
      if(window.ftOpenRows(rows,text)&&q) q.value="";
    },function(e){ localFallback(text,(e&&e.message)||"Die KI hat nicht geantwortet.") }).then(function(){ st.busy=false; var b2=document.getElementById("skGo"); if(b2) b2.disabled=false });
  }
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("#skX [data-sk]"); if(b&&b.getAttribute("data-sk")==="go"){ e.preventDefault(); go(); return }
    var m=e.target.closest&&e.target.closest("#skMic"); if(m){ e.preventDefault(); var i=document.getElementById("skQ"); if(i) dictToggle(m,i,note) }
  });
  document.addEventListener("change",function(e){ if(e.target&&e.target.id==="skSay"){ st.say=e.target.checked; store.set("bf_sksay",st.say) } });
  var o6=window.v6Start; window.v6Start=v6Start=function(){ var r=o6.apply(this,arguments); setTimeout(function(){ try{ paint() }catch(e){} },30); return r };
  setTimeout(function(){ try{ paint() }catch(e){} },1250);
  window.skRows=toRows; window.skPrompt=prompt_; window.skGo=go;
})();
