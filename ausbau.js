"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 8.6: Notizen je Raum, Fotos im Anlieferblatt, Dateien auf ein Projekt ziehen. BauLog 8.5: Geräte aus Excel einfügen, sortierbare Projekttabelle auf „Heute“, Raumansicht mit Geräten, Aufgaben und Fotos.
   Aufgaben werden dem Raum über die Liste tk am Raum zugeordnet; die Aufgabe selbst bleibt unverändert. */
(function(){
  var A=window.s3api; if(!A||!A.views) return;
  var GST=["geplant","bestellt","bestätigt","geliefert","montiert","in Betrieb"];
  function v(x){ return esc(x==null?"":String(x)) }
  function live(pr,k){ try{ return pjLive(pjGet(pr),k) }catch(e){ return [] } }
  function tasks(pr){ try{ return tkList(pr) }catch(e){ return [] } }
  function room(pr,id){ return live(pr,"rm").filter(function(r){ return r.id===id })[0] }
  function iso(n){ var d=new Date(); d.setDate(d.getDate()+n); return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate()) }
  function full(i){ return /^\d{4}-\d{2}-\d{2}$/.test(i||"")?i.split("-").reverse().join("."):"" }
  function same(a,b){ return String(a||"").trim().toLowerCase()===String(b||"").trim().toLowerCase() }

  var css=document.createElement("style");
  css.textContent='#s3X .a5-scroll{overflow-x:auto}#s3X .a5-t{border-collapse:collapse;width:100%;font-size:14px}#s3X .a5-t th,#s3X .a5-t td{text-align:left;padding:4px 8px;border-top:1px solid rgba(128,128,128,.2);white-space:nowrap}'
    +'#s3X .a5-t button{background:none;border:0;padding:6px 0;min-height:36px;width:auto;font:inherit;color:inherit;cursor:pointer;text-align:left}#s3X .a5-t td:first-child{white-space:normal;min-width:160px}#s3X .a5-late{color:var(--bad,#B3261E)}'
    +'#s3X .a5-add{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}#s3X .a5-add input,#s3X .a5-add select{flex:1 1 200px;min-width:0;min-height:40px;font:inherit;padding:4px 8px}#s3X .a5-add button{width:auto;min-height:40px}'
    +'#s3X .a5-ph{display:flex;flex-wrap:wrap;gap:8px}#s3X .a5-ph img{width:110px;height:82px;object-fit:cover;border-radius:6px}'
    +'#a5Dlg{width:min(760px,96vw);max-height:92vh;border:1px solid rgba(128,128,128,.4);border-radius:12px;padding:16px;background:var(--surface,#fff);color:inherit}#a5Dlg::backdrop{background:rgba(0,0,0,.4)}'
    +'#a5Dlg textarea{width:100%;box-sizing:border-box;font:13px monospace}#a5Dlg table{border-collapse:collapse;font-size:13px}#a5Dlg td,#a5Dlg th{border:1px solid rgba(128,128,128,.3);padding:3px 6px;text-align:left}';
  document.head.appendChild(css);

  /* ---------- Excel einfügen ---------- */
  var COLS=[["n","Gerät",/^(ger[aä]t|bezeichnung|artikel|produkt|beschreibung)$/],["rm","Raum",/^(raum|zimmer)/],["hs","Hersteller",/^(hersteller|marke)/],["sn","Seriennummer",/^(serien|sn$|s\/n)/],
    ["ab","AB-Nr.",/^(ab\b|ab-|auftragsbest)/],["li","Liefertermin",/^(liefer(termin|datum)?|termin)$/],["st","Status",/^status/],["nt","Notiz",/^(notiz|bemerkung|hinweis)/],
    ["typ","Typ",/^(typ|modell)/],["art","Art.-Nr.",/^(art\.?-?\s?n|artikel-?n|materialn)/],
    ["ang","Angebot",/^angebot/],["ls","Lieferschein",/^(lieferschein|ls\b|ls-)/],["an","Anschlüsse",/^(anschl)/]];
  function cells(text){
    var sep=text.indexOf("\t")>=0?"\t":";", rows=[], row=[], c="", q=false;
    for(var i=0;i<text.length;i++){ var ch=text[i];
      if(q){ if(ch==='"'){ if(text[i+1]==='"'){ c+='"'; i++ } else q=false } else c+=ch; continue }
      if(ch==='"'&&!c) q=true; else if(ch===sep){ row.push(c); c="" } else if(ch==="\n"){ row.push(c); rows.push(row); row=[]; c="" } else if(ch!=="\r") c+=ch;
    }
    row.push(c); rows.push(row);
    return rows.map(function(r){ return r.map(function(x){ return x.trim() }) }).filter(function(r){ return r.some(Boolean) });
  }
  function date(s){ s=String(s||"").trim(); var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s), y,mo,d;
    if(m){ y=+m[1]; mo=+m[2]; d=+m[3] } else { m=/^(\d{1,2})\.(\d{1,2})\.(\d{4}|\d{2})$/.exec(s); if(!m) return ""; d=+m[1]; mo=+m[2]; y=+m[3]; if(y<100) y+=2000 }
    var t=new Date(y,mo-1,d); return t.getMonth()===mo-1&&t.getDate()===d?y+"-"+pad(mo)+"-"+pad(d):"" }
  function parse(text){
    var rows=cells(text); if(!rows.length) return {items:[],head:false,warn:[]};
    var map=rows[0].map(function(h){ h=h.toLowerCase(); var c=COLS.filter(function(x){ return x[2].test(h) })[0]; return c?c[0]:"" });
    /* Gibt es „Gerät“ oder „Bezeichnung“, ist eine Spalte „Artikel“ die Artikelnummer */
    if(rows[0].some(function(h){ return /^(ger[aä]t|bezeichnung)$/i.test(h) })) rows[0].forEach(function(h,j){ if(/^artikel$/i.test(h)) map[j]="art" });
    var head=map.indexOf("n")>=0; if(!head) map=["n","rm","hs","sn","ab","li","st","nt"]; else rows=rows.slice(1);
    var warn=[], items=[];
    rows.forEach(function(r,i){
      var o={}, extra=[];
      map.forEach(function(k,j){ var x=r[j]||""; if(!k||!x) return; if(!o[k]) o[k]=x });
      var line="Zeile "+(i+(head?2:1));
      if(!o.n){ warn.push(line+": ohne Gerätename, wird ausgelassen."); return }
      if(o.li){ var d=date(o.li); if(!d){ warn.push(line+": Datum „"+o.li+"“ nicht erkannt, steht in der Notiz."); extra.push("Liefertermin: "+o.li) } o.li=d }
      if(o.st){ var s=GST.filter(function(g){ return same(g,o.st) })[0]; if(!s){ warn.push(line+": Status „"+o.st+"“ unbekannt, steht in der Notiz."); extra.push("Status: "+o.st) } o.st=s||"" }
      if(extra.length) o.nt=[o.nt].concat(extra).filter(Boolean).join(" · ");
      items.push(o);
    });
    return {items:items,head:head,warn:warn};
  }
  /* Gleiche Seriennummer: ergänzen. Ohne Seriennummer: nur so viele neu anlegen, wie noch nicht vorhanden sind. */
  function plan(pr,items){
    var have=live(pr,"gr"), used={}, out={add:[],upd:[],same:0};
    items.forEach(function(o){
      var ex=have.filter(function(g){ if(used[g.id]) return false;
        if(o.sn&&g.sn) return same(g.sn,o.sn);
        return same(g.n,o.n)&&same(g.rm,o.rm)&&(!o.hs||!g.hs||same(g.hs,o.hs)) })[0];
      if(!ex){ out.add.push(o); return }
      used[ex.id]=1;
      var c=Object.assign({},ex), ch=false; Object.keys(o).forEach(function(k){ if(o[k]&&!same(c[k],o[k])){ c[k]=o[k]; ch=true } });
      if(ch) out.upd.push(c); else out.same++;
    });
    return out;
  }
  function apply(pr,p){
    p.add.forEach(function(o,i){ pjSet(pr,"gr",Object.assign({id:"g"+Date.now().toString(36)+i.toString(36)+Math.random().toString(36).slice(2,6),st:"geplant"},o,o.st?{}:{st:"geplant"})) });
    p.upd.forEach(function(o){ pjSet(pr,"gr",o) });
  }
  function used(items){ return COLS.filter(function(c,i){ return i<8||items.some(function(o){ return o[c[0]] }) }) }
  var dlg=null, dpr="", cur=null;
  function preview(){
    var r=parse(dlg.querySelector("textarea").value); cur=r.items.length?plan(dpr,r.items):null;
    var out=dlg.querySelector("[data-a5out]"), ok=dlg.querySelector("[data-a5ok]");
    ok.disabled=!cur||!(cur.add.length+cur.upd.length);
    if(!r.items.length){ out.innerHTML=r.warn.map(v).join("<br>"); return }
    out.innerHTML='<p><b>'+cur.add.length+' neu · '+cur.upd.length+' werden ergänzt · '+cur.same+' schon vorhanden</b><br>'+(r.head?"Spalten aus der Überschrift erkannt.":"Keine Überschrift erkannt, Reihenfolge wie oben beschrieben.")+'</p>'
      +(r.warn.length?'<p style="color:var(--bad,#B3261E)">'+r.warn.slice(0,8).map(v).join("<br>")+(r.warn.length>8?"<br>… "+(r.warn.length-8)+" weitere":"")+'</p>':"")
      +'<div style="overflow:auto;max-height:32vh"><table><tr>'+used(r.items).map(function(c){ return "<th>"+c[1]+"</th>" }).join("")+'</tr>'
      +r.items.slice(0,30).map(function(o){ return "<tr>"+used(r.items).map(function(c){ return "<td>"+v(c[0]==="li"?full(o.li):o[c[0]])+"</td>" }).join("")+"</tr>" }).join("")+'</table></div>'+(r.items.length>30?"<div>… und "+(r.items.length-30)+" weitere Zeilen</div>":"");
  }
  function excel(pr){
    dpr=pr; cur=null;
    if(!dlg){
      dlg=document.createElement("dialog"); dlg.id="a5Dlg"; document.body.appendChild(dlg);
      dlg.addEventListener("input",preview);
      dlg.addEventListener("click",function(e){
        if(e.target.closest("[data-a5x]")) dlg.close();
        else if(e.target.closest("[data-a5ok]")&&cur){ apply(dpr,cur); toast(cur.add.length+" neu, "+cur.upd.length+" ergänzt."); cur=null; dlg.close(); A.paint() }
      });
    }
    dlg.innerHTML='<h2 style="margin:0 0 6px">Geräte aus Excel einfügen</h2><p style="margin:0 0 8px">Projekt <b>'+v(pr)+'</b>. In Excel die Zellen mit Überschrift markieren, kopieren und hier einfügen. Ohne Überschrift gilt: Gerät, Raum, Hersteller, Seriennummer, AB-Nr., Liefertermin, Status, Notiz.</p>'
      +'<textarea rows="6" aria-label="Zellen aus Excel"></textarea><div data-a5out></div><div style="display:flex;gap:8px;margin-top:10px"><button type="button" class="primary" data-a5ok disabled>Übernehmen</button><button type="button" data-a5x>Abbrechen</button></div>';
    dlg.showModal(); dlg.querySelector("textarea").focus();
  }

  /* ---------- Projekttabelle: alle Projekte auf einen Blick ---------- */
  var HEAD=[["amp","Ampel"],["name","Projekt"],["ph","Phase"],["term","Nächster Termin"],["late","Aufgaben"],["wait","Wartet auf"],["dev","Geräte"],["lf","Liefertermin"],["next","Nächster Schritt"]];
  var PHASES=["Anfrage","Planung","Bestellt","Montage","Abnahme","Fertig"];
  function phase(p,g,dc){
    var k=(p.kd||{}).phase; if(PHASES.indexOf(k)>=0) return k;
    var s=g.map(function(x){ return GST.indexOf(x.st) });
    if(g.length&&s.every(function(x){ return x>=5 })) return "Fertig";
    if(s.some(function(x){ return x>=3 })) return "Montage";
    if(s.some(function(x){ return x>=1 })||dc.some(function(d){ return d.k==="Auftragsbestätigung" })) return "Bestellt";
    if(g.length||dc.length) return "Planung";
    return "Anfrage";
  }
  function folder(n){ return /^\d/.test(n)||/^apps$/i.test(n) }
  function row(pr,next){
    var p={}; try{ p=pjGet(pr) }catch(e){}
    var today=isoToday(), week=iso(7), kd=p.kd||{}, lf=p.lf||{}, now=Date.now();
    var t=tasks(pr).filter(function(x){ return x.status!=="erledigt" }).sort(function(a,b){ return String(a.bis||"9999").localeCompare(String(b.bis||"9999")) });
    var g=live(pr,"gr"), dc=live(pr,"dc"), wait=[];
    t.forEach(function(x){ if(x.status==="blockiert") wait.push({t:x.was,wer:x.wer,m:+x.m||0}) });
    live(pr,"rl").forEach(function(x){ if(x.st==="zur Freigabe") wait.push({t:"Planfreigabe",wer:x.n,m:+x.m||0,fr:x.fr}) });
    live(pr,"ae").forEach(function(x){ if(x.st==="an Planung gesendet") wait.push({t:x.n,wer:"Planung",m:+x.m||0}) });
    g.forEach(function(x){ if(x.st==="bestellt") wait.push({t:x.n,wer:"Auftragsbestätigung",m:+x.m||0}) });
    wait.sort(function(a,b){ return (a.m||now)-(b.m||now) });
    var late=t.filter(function(x){ return tkIsoLate(x.bis) }).length, dev=g.filter(function(x){ return window.b4Warn&&b4Warn(x) }).length;
    var rlLate=wait.filter(function(w){ return w.fr&&w.fr<today }).length;
    var r={name:pr,ort:kd.o||"",term:next?next.d:"",tname:next?next.t:"",open:t.length,late:late,total:g.length,
      dev:g.filter(function(x){ return GST.indexOf(x.st)>=3 }).length,lf:window.lfApi?lfApi.next(pr):lf.d||"",ph:phase(p,g,dc),wait:wait.length,
      wdays:wait.length&&wait[0].m?Math.floor((now-wait[0].m)/864e5):0,wwho:wait.length?(wait[0].wer||wait[0].t):"",
      next:lf.ns||(t.length?t[0].was:""),nextby:lf.ns?[lf.nsw,lf.nsd?full(lf.nsd):""].filter(Boolean).join(" · "):"",nextlate:!!(lf.ns&&lf.nsd&&lf.nsd<today),closed:lf.closed==="1",data:!!(lf.ns||t.length||g.length||dc.length||lf.d||kd.k||kd.o||next||live(pr,"rm").length)};
    var red=[], yel=[], miss=[];
    if(late) red.push(late+" überfällig");
    if(r.nextlate) red.push("Nächster Schritt überfällig");
    if(dev) red.push(dev+(dev===1?" Gerät":" Geräte")+" mit Abweichung");
    if(rlLate) red.push("Freigabefrist überschritten");
    if(r.term&&r.term<=week) yel.push("Termin in 7 Tagen");
    if(t.some(function(x){ return /^\d{4}/.test(x.bis||"")&&x.bis>=today&&x.bis<=week })) yel.push("Aufgabe fällig");
    if(!kd.k&&!kd.o) miss.push("Kunde"); if(!kd.ap&&!lf.c&&!live(pr,"ppl").length) miss.push("Ansprechpartner");
    if(miss.length) yel.push("fehlt: "+miss.join(", "));
    if(!r.data){ yel=[] }
    r.amp=r.closed||!r.data?3:red.length?0:yel.length?1:2; r.why=r.data?red.concat(yel).join(" · "):"";
    return r;
  }
  function rows(){
    var today=isoToday(), ev={}, next={};
    try{ ev=window.hdEvents?hdEvents(today,iso(365)):{} }catch(e){}
    Object.keys(ev).sort().forEach(function(d){ ev[d].forEach(function(e){ if(e.pr&&!next["_"+e.pr]) next["_"+e.pr]={d:d,t:e.t} }) });
    var all=A.projects().filter(function(n){ return !folder(n) }).map(function(pr){ return row(pr,next["_"+pr]) });
    /* 10.1: Zählung wie im Baum; nur der leere Platzhalter allein bleibt weg */
    var real=all.length===1&&all[0].name==="Mein Projekt"&&!all[0].data?[]:all;
    return real;
  }
  function sorting(){ var s=store.get("bf_a9sort",null); return s&&typeof s.k==="string"?s:{k:"amp",d:1} }
  var AMP=[["#B3261E","Rot"],["#D99000","Gelb"],["#2E7D32","Grün"],["#8A8F98","Ohne Daten oder abgeschlossen"]];
  function table(){
    var every=rows(), closed=every.filter(function(r){ return r.closed }).length, show=!!store.get("bf_a9closed",false);
    var full_=!!store.get("bf_a9all",false), pins=store.get("bf_s3pin",[]); if(!Array.isArray(pins)) pins=[];
    var open_=every.filter(function(r){ return show||!r.closed }), l=open_.filter(function(r){ return full_||r.data||pins.indexOf(r.name)>=0 }), rest=0, s=sorting();
    if(!l.length) l=open_; rest=open_.length-l.length; if(!every.length) return "";
    l.sort(function(a,b){
      var x=a[s.k], y=b[s.k];
      if(s.k==="term"||s.k==="lf"){ if(!x!==!y) return x?-1:1 }   /* leere Termine immer unten */
      var c=typeof x==="number"?x-y:String(x).localeCompare(String(y),"de");
      return c*s.d||String(a.term||"9").localeCompare(String(b.term||"9"))||a.name.localeCompare(b.name,"de");
    });
    var n=[0,0,0,0]; l.forEach(function(r){ n[r.amp]++ });
    function td(label,body,cls){ return '<td data-l="'+label+'"'+(cls?' class="'+cls+'"':"")+'>'+body+'</td>' }
    return '<section class="a9"><h2>'+(rest?"Projekte mit Daten":"Alle Projekte")+' ('+l.length+') <span class="a9-sum">'+[0,1,2].map(function(i){ return '<span><i style="background:'+AMP[i][0]+'"></i>'+n[i]+" "+AMP[i][1].toLowerCase()+'</span>' }).join("")+'</span></h2><div class="a5-scroll"><table class="a5-t a9-t"><tr>'
      +HEAD.map(function(h){ return '<th aria-sort="'+(s.k===h[0]?(s.d>0?"ascending":"descending"):"none")+'"><button type="button" data-a5="sort" data-id="'+h[0]+'">'+h[1]+(s.k===h[0]?(s.d>0?" ▲":" ▼"):"")+'</button></th>' }).join("")+'</tr>'
      +l.map(function(r){ return '<tr>'
        +td("Ampel",'<i class="a9-amp" style="background:'+AMP[r.amp][0]+'" title="'+v(r.why||AMP[r.amp][1])+'" role="img" aria-label="'+AMP[r.amp][1]+'"></i>',"a9-c")
        +td("Projekt",'<button type="button" data-s3="prow" data-pr="'+v(r.name)+'"><b>'+v(r.name)+'</b></button>'+(r.ort?'<small>'+v(r.ort)+'</small>':"")+(r.why?'<small class="a9-why'+(r.amp===0?" a5-late":"")+'">'+v(r.why)+'</small>':""),"a9-n")
        +td("Phase",v(r.ph))
        +td("Nächster Termin",r.term?full(r.term)+'<small>'+v(r.tname)+'</small>':"")
        +td("Aufgaben",r.open?r.open+" offen"+(r.late?'<small class="a5-late">'+r.late+' überfällig</small>':""):"")
        +td("Wartet auf",r.wait?v(r.wwho)+'<small>'+(r.wdays>0?"seit "+r.wdays+(r.wdays===1?" Tag":" Tagen"):"seit heute")+(r.wait>1?" · +"+(r.wait-1)+" weitere":"")+'</small>':"")
        +td("Geräte",r.total?r.dev+" von "+r.total+" geliefert":"")
        +td("Liefertermin",full(r.lf))
        +td("Nächster Schritt",v(r.next)+(r.nextby?'<small'+(r.nextlate?' style="color:#B3261E"':"")+'>'+v(r.nextby)+'</small>':""),"a9-s")+'</tr>' }).join("")
      +'</table></div>'+(rest||full_?'<button type="button" class="small" data-a5="all">'+(full_?"Nur Projekte mit Daten":"Alle "+open_.length+" Projekte zeigen")+'</button> ':"")+(closed?'<button type="button" class="small" data-a5="closed">'+(show?"Abgeschlossene ausblenden":"Abgeschlossene zeigen ("+closed+")")+'</button>':"")+'</section>';
  }
  css.textContent+='#s3X .a9 h2{display:flex;flex-wrap:wrap;gap:12px;align-items:center}#s3X .a9-sum{display:flex;gap:10px;font-size:13px;font-weight:400}#s3X .a9-sum i,#s3X .a9-amp{display:inline-block;width:12px;height:12px;border-radius:50%;margin-right:4px}'
    +'#s3X .a9-t td{vertical-align:top;white-space:normal}#s3X .a9-t th{white-space:nowrap;padding:4px 5px}#s3X .a9-t td{padding:4px 5px}#s3X .a9-t small{display:block;font-size:12px;opacity:.75}#s3X .a9-t small.a5-late{opacity:1}#s3X .a9-t td.a9-n{min-width:150px}#s3X .a9-t td.a9-s{min-width:130px}#s3X .a9-t .a9-amp{width:14px;height:14px;margin-top:11px}'
    +'@media (min-width:900px){#s3X .a9-t{font-size:13px}#s3X .a9-t td:first-child{min-width:0;width:26px}#s3X .a9-t th:first-child button{width:26px;overflow:hidden;white-space:nowrap;font-size:0}#s3X .a9-t th:first-child button::before{content:"●";font-size:13px}#s3X .a9-t th{white-space:normal;vertical-align:bottom}#s3X .a9-t td.a9-n{min-width:120px}#s3X .a9-t td.a9-s{min-width:90px}}'
    +'@media (max-width:899px){#s3X .a9-t,#s3X .a9-t tbody,#s3X .a9-t tr,#s3X .a9-t td{display:block}#s3X .a9-t tr:first-child{display:none}#s3X .a9-t tr{position:relative;border-top:1px solid rgba(128,128,128,.3);padding:6px 0}#s3X .a9-t td{border:0;padding:1px 0 1px 26px;min-width:0}#s3X .a9-t td:empty{display:none}'
    +'#s3X .a9-t td.a9-c{position:absolute;left:0;top:6px;padding:0}#s3X .a9-t td:not(.a9-c):not(.a9-n)::before{content:attr(data-l)": ";opacity:.6}#s3X .a9-t td small{display:inline;margin-left:6px}#s3X .a9-t td.a9-n small{display:block;margin:0}}';
  window.a9={rows:rows,phases:PHASES,phase:function(pr){ var p=pjGet(pr); return phase(p,live(pr,"gr"),live(pr,"dc")) }};

  /* ---------- Raum ---------- */
  var urls={};
  function thumb(p){ if(!urls[p.id]) urls[p.id]=URL.createObjectURL(p.annBlob||p.blob); return urls[p.id] }
  function roomView(pr,rid){
    var r=room(pr,rid), name=r.n||"Raum", ids=Array.isArray(r.tk)?r.tk:[], all=tasks(pr);
    var mine=all.filter(function(t){ return ids.indexOf(t.id)>=0 }), open=mine.filter(function(t){ return t.status!=="erledigt" }), rest=all.filter(function(t){ return t.status!=="erledigt"&&ids.indexOf(t.id)<0 });
    var gr=live(pr,"gr").filter(function(g){ return r.n&&same(g.rm,r.n) });
    var vo=Array.isArray(r.vo)?r.vo:[], ph=(S.photos||[]).filter(function(p){ return p&&p.project===pr&&p.blob&&!p.deleted&&vo.indexOf(p.loc)>=0 }).sort(function(a,b){ return (b.time||0)-(a.time||0) });
    var d=' data-pr="'+v(pr)+'" data-id="'+v(r.id)+'"';
    var h='<h2 style="margin:0;font-size:20px">'+v(pr)+" · "+v(name)+'</h2>';
    var info=[["Etage",r.fl],["Montagestart",full(r.ms)],["Geplante Geräte",r.dev],["Besonderheiten",r.bes]].filter(function(x){ return x[1] });
    if(info.length) h+='<section><dl>'+info.map(function(x){ return '<dt>'+x[0]+'</dt><dd style="white-space:pre-line">'+v(x[1])+'</dd>' }).join("")+'</dl></section>';
    h+='<section><h2>Geräte ('+gr.length+')</h2>'+(gr.length?gr.map(function(g){
        return '<div class="b4-item"><div><b>'+v(g.n)+'</b><div style="opacity:.75">'+v([g.hs,g.typ,g.sn&&"SN "+g.sn,g.an,(g.li||(window.lfApi&&lfApi.date(pr,g.rm)))&&"Lieferung "+full(g.li||lfApi.date(pr,g.rm))+(g.li&&window.lfApi&&lfApi.date(pr,g.rm)&&g.li!==lfApi.date(pr,g.rm)?" (abweichend vom Raum: "+full(lfApi.date(pr,g.rm))+")":""),g.nt].filter(Boolean).join(" · "))+'</div></div>'
          +'<select data-b4st="gr" data-pr="'+v(pr)+'" data-id="'+v(g.id)+'" aria-label="Status von '+v(g.n)+'">'+GST.map(function(s){ return '<option'+(s===(g.st||"geplant")?" selected":"")+'>'+s+'</option>' }).join("")+'</select>'
          +'<button type="button" class="small" data-b4="edit-gr" data-pr="'+v(pr)+'" data-id="'+v(g.id)+'">Bearbeiten</button></div>' }).join(""):'<div class="s3-empty">Keine Geräte in diesem Raum.</div>')
      +(r.n?'<div class="s3-bar"><button type="button" class="small" data-b4="new-gr" data-pr="'+v(pr)+'" data-rm="'+v(r.n)+'">+ Gerät in '+v(name)+'</button></div>':"")+'</section>';
    h+='<section><h2>Aufgaben ('+open.length+' offen)</h2>'+(open.length?open.map(function(t){
        return '<div class="s3-row"><button type="button" class="s3-ok" data-s3="done" data-pr="'+v(pr)+'" data-id="'+v(t.id)+'" aria-label="Erledigt">✓</button><button type="button" class="s3-main" data-s3="task" data-pr="'+v(pr)+'" data-id="'+v(t.id)+'"><b>'+v(t.was)+'</b><span>'+v([t.wer,t.bis&&"bis "+(full(t.bis)||t.bis),t.status].filter(Boolean).join(" · "))+'</span></button></div>' }).join(""):'<div class="s3-empty">Keine offenen Aufgaben.</div>')
      +'<div class="a5-add"><input data-a5new maxlength="300" placeholder="Neue Aufgabe für diesen Raum" aria-label="Neue Aufgabe"><button type="button" data-a5="add"'+d+'>+ Aufgabe</button></div>'
      +(rest.length?'<div class="a5-add"><select data-a5pick'+d+' aria-label="Vorhandene Aufgabe zuordnen"><option value="">Vorhandene Aufgabe zuordnen …</option>'+rest.map(function(t){ return '<option value="'+v(t.id)+'">'+v(t.was)+'</option>' }).join("")+'</select></div>':"")+'</section>';
    h+='<section><h2>Notizen</h2><textarea data-a6nz data-pr="'+v(pr)+'" data-id="'+v(r.id)+'" rows="3" maxlength="3000" aria-label="Notizen zum Raum" placeholder="Was zu diesem Raum wichtig ist" style="width:100%;box-sizing:border-box;font:inherit;padding:8px">'+v(r.nz)+'</textarea></section>';
    h+='<section><h2>Fotos ('+ph.length+')</h2>'+(ph.length?'<div class="a5-ph">'+ph.slice(0,24).map(function(p){ return '<img src="'+thumb(p)+'" alt="'+v(p.loc+", "+new Date(p.time).toLocaleDateString("de-DE"))+'">' }).join("")+'</div>'
        :'<div class="s3-empty">'+(vo.length?"Auf diesem Gerät liegen keine Fotos zu "+v(vo.join(", "))+".":"Dem Raum ist noch keine Foto-Verortung zugeordnet. Das geht unter „Räume bearbeiten“.")+'</div>')
      +'<div class="s3-bar"><button type="button" class="small" data-s3="sec" data-pr="'+v(pr)+'" data-id="fotos">Alle Fotos öffnen</button><button type="button" class="small" data-s3="pj" data-pr="'+v(pr)+'" data-id="rm">Räume bearbeiten</button></div></section>';
    return h;
  }
  function link(pr,rid,tid){
    var r=room(pr,rid); if(!r||!tid) return;
    var c=Object.assign({},r), l=(Array.isArray(c.tk)?c.tk:[]).filter(function(x){ return tasks(pr).some(function(t){ return t.id===x }) });
    if(l.indexOf(tid)<0) l.push(tid); c.tk=l; pjSet(pr,"rm",c);
  }
  function addTask(btn){
    var pr=btn.getAttribute("data-pr"), inp=btn.parentNode.querySelector("[data-a5new]"), was=inp.value.trim();
    if(!was){ toast("Bitte die Aufgabe eintragen."); inp.focus(); return }
    var t=tkAdd(pr,{was:was,src:"app"}); if(t){ link(pr,btn.getAttribute("data-id"),t.id); inp.value=""; inp.blur(); toast("Aufgabe gespeichert.") }
    A.paint();
  }

  document.addEventListener("click",function(e){
    if(!e.target.closest) return;
    var x=e.target.closest('[data-b4="excel"]'); if(x){ excel(x.getAttribute("data-pr")); return }
    var b=e.target.closest("[data-a5]"); if(!b) return; var a=b.getAttribute("data-a5");
    if(a==="sort"){ var s=sorting(), k=b.getAttribute("data-id"); store.set("bf_a9sort",{k:k,d:s.k===k?-s.d:(k==="late"||k==="wait"||k==="dev"?-1:1)}); A.paint() }
    else if(a==="all"){ store.set("bf_a9all",!store.get("bf_a9all",false)); A.paint() }
    else if(a==="closed"){ store.set("bf_a9closed",!store.get("bf_a9closed",false)); A.paint() }
    else if(a==="add") addTask(b);
  });
  document.addEventListener("keydown",function(e){ if(e.key==="Enter"&&e.target.hasAttribute&&e.target.hasAttribute("data-a5new")){ e.preventDefault(); var b=e.target.parentNode.querySelector("[data-a5=add]"); e.target.blur(); addTask(b) } });
  document.addEventListener("change",function(e){ var el=e.target; if(el&&el.hasAttribute&&el.hasAttribute("data-a5pick")&&el.value){ link(el.getAttribute("data-pr"),el.getAttribute("data-id"),el.value); el.blur(); A.paint() } });

  /* ---------- Notiz am Raum ---------- */
  document.addEventListener("change",function(e){
    var el=e.target; if(!el||!el.hasAttribute||!el.hasAttribute("data-a6nz")) return;
    var pr=el.getAttribute("data-pr"), r=room(pr,el.getAttribute("data-id")); if(!r) return;
    var c=Object.assign({},r); c.nz=el.value.trim(); pjSet(pr,"rm",c); toast("Notiz gespeichert.");
  });

  /* ---------- Fotos im Anlieferblatt (höchstens 6; die Fotos selbst liegen nur auf diesem Gerät) ---------- */
  function local(pr){ return (S.photos||[]).filter(function(p){ return p&&p.project===pr&&p.blob&&!p.deleted }).sort(function(a,b){ return (b.time||0)-(a.time||0) }) }
  function chosen(pr){ var l=[]; try{ l=(pjGet(pr).lf||{}).ph||[] }catch(e){} return Array.isArray(l)?l:[] }
  var oL=A.views.liefer;
  A.views.liefer=function(pr){
    var all=local(pr), c=chosen(pr), show=all.filter(function(p){ return c.indexOf(p.id)>=0 }).concat(all.filter(function(p){ return c.indexOf(p.id)<0 }).slice(0,18));
    return oL(pr)+'<section><h2>Fotos fürs Anlieferblatt</h2>'+(show.length?'<div style="opacity:.75">Bis zu 6 Fotos ankreuzen. Sie werden mitgedruckt bzw. im PDF gespeichert, nicht an die E-Mail angehängt.</div><div class="a5-ph">'
      +show.map(function(p){ return '<label><input type="checkbox" data-a6ph="'+v(p.id)+'" data-pr="'+v(pr)+'"'+(c.indexOf(p.id)>=0?" checked":"")+'> '+v(p.loc||"Foto")+'<br><img src="'+thumb(p)+'" alt=""></label>' }).join("")+'</div>'
      :'<div class="s3-empty">Auf diesem Gerät liegen keine Fotos zu diesem Projekt.</div>')+'</section>';
  };
  window.a6Photos=function(pr){
    var c=chosen(pr), l=local(pr).filter(function(p){ return c.indexOf(p.id)>=0 });
    return l.length?'<h2>Fotos</h2>'+l.map(function(p){ return '<figure style="display:inline-block;width:46%;margin:0 2% 12px 0;vertical-align:top;break-inside:avoid"><img src="'+thumb(p)+'" style="width:100%"><figcaption>'+v([p.loc,p.note].filter(Boolean).join(": "))+'</figcaption></figure>' }).join(""):"";
  };
  document.addEventListener("change",function(e){
    var el=e.target; if(!el||!el.hasAttribute||!el.hasAttribute("data-a6ph")) return;
    var pr=el.getAttribute("data-pr"), id=el.getAttribute("data-a6ph"), here=local(pr).map(function(p){ return p.id }), l=chosen(pr).filter(function(x){ return x!==id });
    if(el.checked){ if(l.filter(function(x){ return here.indexOf(x)>=0 }).length>=6){ el.checked=false; toast("Höchstens 6 Fotos."); return } l.push(id) }
    var p=pjGet(pr), o=p.lf||{}; o.ph=l; o.m=Date.now(); p.lf=o; pjPut(pr,p); el.blur(); A.paint();
  });

  /* ---------- PDF oder Foto auf ein Projekt ziehen ---------- */
  function target(e){
    var t=e.target&&e.target.closest?e.target:null; if(!t||!t.closest("#s3X")) return "";
    var n=t.closest(".s3-tree [data-pr]"); if(n&&n.getAttribute("data-pr")) return n.getAttribute("data-pr");
    return t.closest(".s3-pane")&&A.sel()?A.sel().pr:"";
  }
  function hasFiles(e){ return e.dataTransfer&&[].indexOf.call(e.dataTransfer.types||[],"Files")>=0 }
  document.addEventListener("dragover",function(e){ if(hasFiles(e)&&e.target.closest&&e.target.closest("#s3X")){ e.preventDefault(); e.dataTransfer.dropEffect=target(e)?"copy":"none" } });
  document.addEventListener("drop",function(e){
    if(!hasFiles(e)||!e.target.closest||!e.target.closest("#s3X")) return; e.preventDefault(); e.stopPropagation();
    var pr=target(e), files=[].slice.call(e.dataTransfer.files||[]);
    var o=document.getElementById("dkDrop"); if(o) o.hidden=true;
    if(window.eAblage&&files.length&&eAblage(files,pr)) return;   /* ohne Projekt (auf „Heute“) wird eines vorgeschlagen */
    if(!pr||!files.length||typeof dkUpload!=="function") return;
    if(!confirm(files.length+(files.length===1?" Datei":" Dateien")+" in „"+pr+"“ unter Dokumente ablegen?\n"+files.map(function(f){ return f.name }).slice(0,8).join("\n"))) return;
    if(S.project!==pr) pickProject(pr);
    files.reduce(function(ch,f){ return ch.then(function(){ if(S.project!==pr) pickProject(pr); return dkUpload(f) }) },Promise.resolve()).then(function(){ A.paint() });
  },true);

  /* ---------- Weniger Einstiege: auf „Heute“ und in der Projektansicht ohne Stift und Seitenlasche ---------- */
  css.textContent+='body.a6-clean #nbFab,body.a6-clean #qkH{display:none!important}';
  function clean(){ var x=document.getElementById("s3X"), s=document.getElementById("startView"); document.body.classList.toggle("a6-clean",!!(x&&x.offsetParent&&s&&!s.classList.contains("s3-all"))) }
  setInterval(clean,400); document.addEventListener("click",function(){ setTimeout(clean,150) });

  A.views.table=table; A.views.room=roomView; window.a5={parse:parse,plan:plan};
  A.paint();
})();
