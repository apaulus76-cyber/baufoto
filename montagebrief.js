"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Montagebrief-Assistent.
   - Gesamt-Montagebrief (Projektübersicht, Beteiligte, Termine, Lieferung, Räume, kritische Punkte, Entscheidungen, Dokumente)
   - Technikerbrief je Techniker (nur dessen Räume, Termine, Aufgaben, Geräte, Material, Besonderheiten, Fotos, Kontakte, Dokumente)
   Die Briefe werden bei jeder Erstellung neu aus den Originaldaten berechnet und als PDF ausgegeben. Es wird nichts gespeichert.
   Gelesen wird nur: Projektdatensatz (Räume, Beteiligte, Kollegen, Lieferung, Dokumente, Besprechungen, Planrückläufer, Betriebsurlaub),
   Terminplan, Aufgaben, Fotos (nur Ort und Anzahl) und beim Erstellen die Geräte aus den Grundrissen (nur lesen).
   Nie im Brief: Flow-Adressen, Schlüssel, Kennwörter, Zeiterfassung, Arbeitszeiten, Stundenfelder der Termine (hp, hi).
   Neue optionale Felder (alle additiv):
     pj.kd      Objekt: k Kunde, s Straße, o PLZ Ort (Reiter „Objekt“)
     Raum.ap    Ansprechpartner im Raum, Verweis auf die Id eines Beteiligten
     Termin.rb  Raum-Id des Termins (im Termin-Dialog)
   Was sich nicht eindeutig zuordnen lässt, steht als „Zuordnung unsicher“ im Brief. Es wird nicht geraten. */
(function(){
  if(typeof rmTextPdf!=="function"||typeof rmList!=="function"||typeof schCompute!=="function") return;
  var AP_ROLES=["Kunde","Praxisinhaber","Ansprechpartner Praxis","Montageleiter"];
  var mb={who:"all",att:true,busy:false};
  window.MB_EXT=window.MB_EXT||[];   /* spätere Abschnitte (z. B. IT): function(pr,ctx,tech) -> Zeilenliste [{t,b,g,s}] */
  var UNS="Zuordnung unsicher";

  function nz(s){ return tkNorm(s) }
  function de(s){ return rmDe(s) }
  function lines(t){ return String(t||"").split(/\n/).map(function(s){return s.trim()}).filter(Boolean) }
  function splitNames(s){ return String(s||"").split(/[,;\n&]|\s+und\s+|\s*\/\s*/).map(function(x){return x.trim()}).filter(Boolean) }
  function tel(x){ return x&&x.t?" · Tel. "+x.t:"" }
  function mail(x){ return x&&x.e?" · "+x.e:"" }
  function rng(a,b){ return a&&b?(a===b?de(a):de(a)+" bis "+de(b)):(a?"ab "+de(a):b?"bis "+de(b):"") }

  /* ---------- Datensammler (nur lesen) ---------- */
  function collect(pr,withPlan){
    var p=pjGet(pr), today=isoToday(), rooms=rmRooms(pr), ppl=pjLive(p,"ppl"), cr=pjLive(p,"cr"), D={pr:pr,p:p,today:today,rooms:rooms,ppl:ppl,cr:cr};
    D.pplBy={}; ppl.forEach(function(x){D.pplBy[x.id]=x});
    D.roomBy={}; rooms.forEach(function(r){D.roomBy[r.id]=r});
    var cnt={}; rooms.forEach(function(r){ var k=nz(r.n); cnt[k]=(cnt[k]||0)+1 }); D.dup=function(r){ return (cnt[nz(r.n)]||0)>1 };
    D.kd=p.kd||{}; D.lf=p.lf||{};
    /* Techniker (rm.tech, mehrere Namen getrennt) */
    D.techs=[]; var tm={};
    /* Ohne Eintrag am Raum zählt der Kollege aus dem Montageplan */
    var plan={}; try{ schLive(schGet(pr)).forEach(function(x){ if(x.mp==="m"&&x.mr&&x.wv) plan[nz(x.mr)]=x.wv }) }catch(e){}
    rooms.forEach(function(r){ r._t=splitNames(r.tech); if(!r._t.length&&plan[nz(r.n)]) r._t=splitNames(plan[nz(r.n)]); r._t.forEach(function(n){ var k=nz(n); if(!tm[k]){ tm[k]={n:n,k:k,rooms:[]}; D.techs.push(tm[k]) } tm[k].rooms.push(r) }) });
    D.techs.sort(function(a,b){return a.n.localeCompare(b.n,"de")});
    D.crBy={}; cr.forEach(function(x){ D.crBy[nz(x.n)]=x });
    /* Termine */
    var s=schGet(pr), C=schCompute(s,sdToday(),schTaskMap(pr),pr); D.C=C; D.sched=[];
    s.items.filter(function(x){return x&&!x.del&&!x.ph}).forEach(function(it){ var r=C.res[it.id]; if(!r||r.s==null) return; D.sched.push({it:it,r:r,room:it.rb?D.roomBy[it.rb]||null:null,phase:it.p&&C.by[it.p]?C.by[it.p].n:""}) });
    D.sched.sort(function(a,b){return a.r.s-b.r.s||(a.it.o||0)-(b.it.o||0)});
    D.overlaps=[]; D.sched.forEach(function(a,i){ if(!a.it.rb||a.it.ms) return; D.sched.slice(i+1).forEach(function(b){ if(b.it.rb===a.it.rb&&!b.it.ms&&a.r.s<=b.r.e&&b.r.s<=a.r.e) D.overlaps.push([a,b]) }) });
    /* Aufgaben */
    D.tasks=tkList(pr);
    D.open=D.tasks.filter(function(t){return t.status!=="erledigt"});
    D.late=D.open.filter(function(t){ return /^\d{4}-\d{2}-\d{2}$/.test(t.bis||"")&&t.bis<today });
    /* Dokumente: aktuelle Fassungen */
    D.docs=pjLive(p,"dc").filter(function(d){return !d.sup});
    /* Fotos je Raum (nur über gleichen Ortsnamen) */
    D.photos=function(r){ var k=nz(r.n); if(!k) return 0; return S.photos.filter(function(x){ return x.project===pr&&!x.deleted&&nz(x.loc)===k }).length };
    /* Geräte aus den Grundrissen (nur beim Erstellen, Raumname muss gleich lauten) */
    D.plan={};
    if(withPlan){ var keep=null, hadFv=false; try{ hadFv=typeof fv!=="undefined"; if(hadFv) keep=fv.f; fvObjRows().forEach(function(o){ if(!o.room) return; var k=nz(o.room); (D.plan[k]=D.plan[k]||[]).push((o.q>1?o.q+" x ":"")+o.name+(o.art?" · Art.-Nr. "+o.art:"")+(o.z?" · +"+o.z+" mm":"")) }) }catch(e){} finally{ try{ if(hadFv) fv.f=keep }catch(e2){} } }
    /* Geräteliste des Projekts, zugeordnet über den Raumnamen */
    var gl={}; pjLive(D.p,"gr").forEach(function(x){ var k=nz(x.rm); if(!k) return; (gl[k]=gl[k]||[]).push([x.n,x.hs,x.typ,x.sn&&"SN "+x.sn,x.an&&"Anschlüsse: "+x.an].filter(Boolean).join(" · ")) });
    D.devOf=function(r){ var d=lines(r.dev); if(d.length) return {l:d,src:""}; var l=gl[nz(r.n)]; if(l&&!D.dup(r)) return {l:l,src:" (aus der Geräteliste)"}; var g=D.plan[nz(r.n)]; return g&&g.length&&!D.dup(r)?{l:g,src:" (aus dem Grundriss, Raumname gleich)"}:{l:[],src:""} };
    D.apOf=function(r){ if(!r.ap) return null; return D.pplBy[r.ap]||{n:"nicht mehr in den Beteiligten",gone:true} };
    D.crit=crit(D);
    return D;
  }
  function names(a){ return a.map(function(r){return r.n||"(ohne Namen)"}).join(", ") }
  function crit(D){
    var L=[], rs=D.rooms;
    function add(t,a){ if(a.length) L.push(t+": "+names(a)) }
    add("Räume ohne Techniker",rs.filter(function(r){return !r._t.length}));
    add("Räume ohne Montagebeginn",rs.filter(function(r){return !r.ms}));
    add("Räume ohne Geräteangabe",rs.filter(function(r){return !D.devOf(r).l.length}));
    add("Räume ohne Materialangabe",rs.filter(function(r){return !lines(r.mat).length}));
    add("Räume ohne Ansprechpartner",rs.filter(function(r){return r.ap?D.apOf(r).gone:!D.kd.ap}));
    if(D.late.length) L.push("Überfällige Aufgaben ("+D.late.length+"): "+D.late.slice(0,6).map(function(t){return t.was+(t.wer?" ("+t.wer+")":"")+" bis "+tkDate(t.bis)}).join("; ")+(D.late.length>6?"; …":""));
    var ov=D.overlaps.map(function(q){ return (q[0].it.n||"Termin")+" und "+(q[1].it.n||"Termin")+" im Raum "+(q[0].room?q[0].room.n:UNS) }); if(ov.length) L.push("Terminüberschneidungen im selben Raum: "+ov.slice(0,5).join("; ")+(ov.length>5?"; …":""));
    var cf=D.sched.filter(function(x){return x.r.conflict}); if(cf.length) L.push("Termine mit Konflikt zum Vorgänger: "+cf.slice(0,6).map(function(x){return x.it.n||"Termin"}).join(", ")+(cf.length>6?", …":""));
    var lt=D.sched.filter(function(x){return x.r.late}); if(lt.length) L.push("Verspätete Termine: "+lt.slice(0,6).map(function(x){return (x.it.n||"Termin")+" (Ende "+sdShort(x.r.e)+")"}).join(", ")+(lt.length>6?", …":""));
    var rl=pjLive(D.p,"rl").filter(function(x){return x.st==="zur Freigabe"&&x.fr&&x.fr<D.today}); if(rl.length) L.push("Überfällige Planrückläufer: "+rl.map(function(x){return (x.n||"Plan")+" (Frist "+de(x.fr)+")"}).join(", "));
    var nd=D.docs.filter(function(d){return !d.sd}); if(nd.length) L.push("Dokumente ohne Stand: "+nd.slice(0,8).map(function(d){return d.n||d.k}).join(", ")+(nd.length>8?", …":""));
    return L;
  }

  /* ---------- Zeilenaufbau ---------- */
  function H(t){ return {t:t,b:1,g:8} }
  function P(t){ return {t:t} }
  function addrOf(D){
    var k=D.kd, a=[k.s,k.o].filter(Boolean).join(", ");
    if(a) return a;
    try{ var f=JSON.parse(store.get("bf_protform|"+D.pr,"")||"null"); var b=f?[f.strasse,f.plz_ort].filter(Boolean).join(", "):""; if(b) return b+" (aus dem Protokollentwurf)" }catch(e){}
    return "nicht erfasst";
  }
  function zeitraum(D,rooms){
    var ms=[], out=[];
    rooms.forEach(function(r){ if(r.ms) ms.push(r.ms); if(r.ds) ms.push(r.ds) }); ms.sort();
    if(ms.length) out.push("Raumtermine: "+rng(ms[0],ms[ms.length-1]));
    var sc0=D.sched.filter(function(x){ return !rooms.length||D.rooms.length===rooms.length||x.it.rb&&rooms.some(function(r){return r.id===x.it.rb}) });
    if(sc0.length){ var a=sc0[0].r.s, b=sc0.reduce(function(m,x){return Math.max(m,x.r.e)},0); out.push("Terminplan: "+sdFmt(a)+" bis "+sdFmt(b)) }
    return out.length?out:["nicht erfasst"];
  }
  function apLines(D){
    var L=[]; D.ppl.filter(function(x){return AP_ROLES.indexOf(x.r)>=0}).forEach(function(x){ L.push("- "+x.n+" ("+x.r+(x.f?", "+x.f:"")+")"+tel(x)+mail(x)) });
    if(!L.length&&D.kd.ap) L.push("- "+D.kd.ap+" (Kunde)"+(D.kd.tel?" · Tel. "+D.kd.tel:""));
    if(D.lf.c) L.push("- Anlieferung: "+D.lf.c);
    return L.length?L:["- kein Ansprechpartner erfasst"];
  }
  function bu(D){ return pjLive(D.p,"bu").filter(function(x){return x.b&&x.b>=D.today||x.a&&x.a>=D.today}).map(function(x){return "Betriebsurlaub: "+(x.n||"")+" "+rng(x.a,x.b)}) }
  function termLines(D,filter){
    var L=[], l=D.sched.filter(filter||function(){return true});
    if(!l.length) return [P("keine Termine erfasst")];
    l.forEach(function(x){
      var it=x.it, fl=[]; if(x.r.late) fl.push("VERSPÄTET"); if(x.r.conflict) fl.push("KONFLIKT"); if(it.rb&&!x.room) fl.push("Raum nicht mehr vorhanden");
      L.push(P("- "+(it.ms?sdFmt(x.r.s):sdShort(x.r.s)+" - "+sdFmt(x.r.e))+" · "+(it.ms?"Meilenstein: ":"")+(it.n||"ohne Namen")+(x.phase?" ("+x.phase+")":"")+(it.g?" · Gewerk "+it.g:"")+(it.wv?" · Zuständig "+it.wv:"")+(x.room?" · Raum "+x.room.n:"")+(it.ms?"":" · "+x.r.prog+" %")+(fl.length?" · "+fl.join(", "):"")));
      if(it.nt) L.push(P("    Notiz: "+String(it.nt).replace(/\s+/g," ").slice(0,200)));
    });
    return L;
  }
  function lieferLines(D){
    var f=D.lf, L=[]; if(f.d) L.push(P("Liefertermin: "+de(f.d))); [].concat(f.rd||[]).filter(function(x){return x.d}).forEach(function(x){ L.push(P("Liefertermin "+x.r+": "+de(x.d))) }); if(f.a) L.push(P("Aufzug: "+f.a)); if(f.l) L.push(P("Lager vor Ort: "+f.l)); if(f.p) L.push(P("Parken / Zufahrt: "+f.p)); if(f.c) L.push(P("Ansprechpartner Anlieferung: "+f.c)); if(f.nt) L.push(P(String(f.nt)));
    return L.length?L:[P("keine Angaben erfasst")];
  }
  function roomLines(D,r,mine){
    var L=[], dv=D.devOf(r), mt=lines(r.mat), ap=D.apOf(r), ph=D.photos(r), low=nz(r.n);
    L.push({t:"Raum: "+(r.n||"(ohne Namen)")+(r.fl?" ("+r.fl+")":""),b:1,g:6});
    L.push(P("Montagestart: "+(de(r.ms)||"offen")+(r.ds?" · Demontagestart: "+de(r.ds):"")));
    L.push(P("Techniker: "+(r._t.length?r._t.join(", "):"nicht zugeordnet")));
    L.push(P("Ansprechpartner im Raum: "+(ap?ap.n+(ap.gone?"":(ap.r?" ("+ap.r+")":"")+tel(ap)+mail(ap)):(D.kd.ap?D.kd.ap+" (Ansprechpartner beim Kunden)"+(D.kd.tel?" · Tel. "+D.kd.tel:""):"nicht erfasst"))));
    var bes=[]; bes.push("Fußbodenheizung: "+(r.fb?"JA, Vorsicht beim Bohren":"nein")); if(r.ori) bes.push("Ausrichtung der Geräte: "+r.ori); if(r.bes) bes.push(r.bes); if(r.ds||r.dm){ bes.push("Altgerät bei Demontage: "+(r.dm||"nicht festgelegt")); if(r.dmi) bes.push(r.dmi) }
    L.push(P("Besonderheiten:")); bes.forEach(function(b){ L.push(P("  "+b)) });
    L.push(P("Geräte"+dv.src+":")); if(dv.l.length) dv.l.forEach(function(s){ L.push(P("  - "+s)) }); else L.push(P("  keine Angaben"));
    L.push(P("Material:")); if(mt.length) mt.forEach(function(s){ L.push(P("  - "+s)) }); else L.push(P("  keine Angaben"));
    L.push(P("Fotos: "+ph+" unter dem Ort "+(r.n||"")+(D.dup(r)?" ("+UNS+", Raumname mehrfach vorhanden)":"")));
    var tk=low&&low.length>=3?D.open.filter(function(t){ return nz(t.was).indexOf(low)>=0 }):[];
    if(tk.length){ L.push(P("Offene Aufgaben mit dem Raumnamen im Text ("+UNS+"):")); tk.forEach(function(t){ L.push(P("  - "+t.was+(t.wer?" ("+t.wer+")":"")+(t.bis?" bis "+tkDate(t.bis):""))) }) }
    return L;
  }
  function peopleLines(D){
    var L=[]; D.ppl.slice().sort(function(a,b){return (a.r||"").localeCompare(b.r||"","de")||(a.n||"").localeCompare(b.n||"","de")}).forEach(function(x){ L.push(P("- "+x.n+" ("+(x.r||"ohne Rolle")+(x.f?", "+x.f:"")+")"+tel(x)+mail(x))) });
    return L.length?L:[P("keine erfasst")];
  }
  function decisionLines(D){
    var L=[], bs=pjLive(D.p,"bs").sort(function(a,b){return (b.d||"").localeCompare(a.d||"")}).slice(0,4);
    bs.forEach(function(b){ (b.p||[]).filter(function(q){return q.st==="entschieden"&&q.t}).forEach(function(q){ if(L.length<14) L.push(P("- "+de(b.d)+" "+(b.ty||"")+": "+q.t+(q.w?" – "+q.w:"")+(q.bis?" – bis "+de(q.bis):""))) }) });
    return L.length?L:[P("keine erfasst")];
  }
  function docLine(D,d){
    var rm=d.rm?D.roomBy[d.rm]:null;
    return "- "+(d.k||"Dokument")+(d.hk?" ("+d.hk+(d.gw?" "+d.gw:"")+")":"")+": "+(d.pn?d.pn+" ":"")+(d.n||"ohne Namen")+" · "+((d.v||1)>1?"Fassung "+(d.v||1)+" · ":"")+"Stand "+(d.sd||"fehlt")+(d.rm?" · Raum "+(rm?rm.n:"nicht mehr vorhanden"):"")+(d.u?" · "+d.u:"")+(d.at?" (Anlage im Brief)":"");
  }
  function extraLines(D,tech){ var L=[]; (window.MB_EXT||[]).forEach(function(f){ try{ var x=f(D.pr,D,tech); if(x&&x.length) L=L.concat(x) }catch(e){} }); return L }

  function gesamtLines(D){
    var L=[], nm=D.techs.length;
    L.push({t:"Montagebrief",s:15,b:1}); L.push({t:D.pr+" · Stand "+de(D.today),s:12,b:1,g:2});
    L.push(H("Projektübersicht")); L.push(P("Projekt: "+D.pr)); L.push(P("Kunde: "+(D.kd.k||"nicht erfasst"))); L.push(P("Adresse: "+addrOf(D)));
    zeitraum(D,D.rooms).forEach(function(z){ L.push(P("Einsatzzeitraum, "+z)) }); bu(D).forEach(function(z){ L.push(P(z)) });
    L.push(P("Techniker im Einsatz: "+(nm?D.techs.map(function(t){return t.n}).join(", "):"keine zugeordnet")));
    L.push(P("Ansprechpartner:")); apLines(D).forEach(function(z){ L.push(P(z)) });
    L.push(H("Beteiligte")); peopleLines(D).forEach(function(z){ L.push(z) });
    if(D.cr.length){ L.push(P("Kollegen im Projekt:")); D.cr.forEach(function(x){ L.push(P("- "+x.n+(x.f?" ("+x.f+")":"")+tel(x))) }) }
    L.push(H("Terminübersicht")); termLines(D).forEach(function(z){ L.push(z) });
    L.push(H("Lieferübersicht")); lieferLines(D).forEach(function(z){ L.push(z) });
    L.push(H("Raumübersicht")); if(D.rooms.length) D.rooms.forEach(function(r){ roomLines(D,r).forEach(function(z){ L.push(z) }) }); else L.push(P("keine Räume erfasst"));
    L.push(H("Kritische Punkte")); if(D.crit.length) D.crit.forEach(function(z){ L.push(P("- "+z)) }); else L.push(P("Keine kritischen Punkte in den erfassten Daten erkannt."));
    L.push(H("Bereits getroffene Entscheidungen")); decisionLines(D).forEach(function(z){ L.push(z) });
    L.push(H("Dokumente (aktuelle Fassung, mit Stand)")); if(D.docs.length) D.docs.forEach(function(d){ L.push(P(docLine(D,d))) }); else L.push(P("keine"));
    return L.concat(extraLines(D,null));
  }
  function techDocs(D,t){
    var ids={}; t.rooms.forEach(function(r){ ids[r.id]=1 });
    return rmDocSel(D.p,"both",null).filter(function(d){ return !d.sup&&(!d.rm||ids[d.rm]) });
  }
  function techLines(D,t){
    var L=[], me=D.crBy[t.k], rs=t.rooms.slice().sort(function(a,b){return (a.ms||"9999").localeCompare(b.ms||"9999")||(a.n||"").localeCompare(b.n||"","de")}), ids={}; rs.forEach(function(r){ ids[r.id]=1 });
    L.push({t:"Montagebrief für "+t.n,s:15,b:1}); L.push({t:D.pr+" · Stand "+de(D.today),s:12,b:1,g:2});
    L.push(H("Einsatz")); L.push(P("Projekt: "+D.pr)); L.push(P("Kunde: "+(D.kd.k||"nicht erfasst"))); L.push(P("Adresse: "+addrOf(D)));
    zeitraum(D,rs).forEach(function(z){ L.push(P("Einsatzzeitraum deiner Räume, "+z)) }); bu(D).forEach(function(z){ L.push(P(z)) });
    L.push(P("Deine Räume: "+rs.map(function(r){return r.n||"(ohne Namen)"}).join(", ")));
    if(me&&me.t) L.push(P("Deine Telefonnummer im Projekt: "+me.t));
    L.push(H("Ansprechpartner")); apLines(D).forEach(function(z){ L.push(P(z)) });
    L.push(H("Kontakte Gewerke und Projektbeteiligte")); peopleLines(D).forEach(function(z){ L.push(z) });
    if(D.cr.length){ L.push(P("Kollegen im Projekt:")); D.cr.forEach(function(x){ L.push(P("- "+x.n+(x.f?" ("+x.f+")":"")+tel(x))) }) }
    L.push(H("Deine Termine")); L.push(P("Raumtermine:")); rs.forEach(function(r){ L.push(P("- "+(de(r.ms)||"Montagestart offen")+" · "+(r.n||"Raum")+(r.ds?" · Demontage "+de(r.ds):""))) });
    L.push(P("Vorgänge im Terminplan (Raum zugeordnet oder du bist zuständig):"));
    termLines(D,function(x){ return x.it.rb&&ids[x.it.rb]||nz(x.it.wv)&&splitNames(x.it.wv).some(function(n){return nz(n)===t.k}) }).forEach(function(z){ L.push(z) });
    var mine=D.open.filter(function(a){ return splitNames(a.wer).some(function(n){return nz(n)===t.k}) });
    L.push(H("Deine offenen Aufgaben")); if(mine.length) mine.forEach(function(a){ L.push(P("- "+a.was+(a.bis?" bis "+tkDate(a.bis):"")+(a.bis&&a.bis<D.today?" · ÜBERFÄLLIG":""))) }); else L.push(P("keine (nur Aufgaben mit deinem Namen im Feld „Wer“)"));
    L.push(H("Lieferung")); lieferLines(D).forEach(function(z){ L.push(z) });
    L.push(H("Deine Räume im Detail")); rs.forEach(function(r){ roomLines(D,r,true).forEach(function(z){ L.push(z) }) });
    var my=D.crit.length?rs.map(function(r){ var m=[]; if(!r.ms) m.push("Montagebeginn fehlt"); if(!D.devOf(r).l.length) m.push("Geräte fehlen"); if(!lines(r.mat).length) m.push("Material fehlt"); if(!r.ap||D.apOf(r).gone) m.push("Ansprechpartner fehlt"); return m.length?r.n+": "+m.join(", "):"" }).filter(Boolean):[];
    L.push(H("Offene Punkte in deinen Räumen")); if(my.length) my.forEach(function(z){ L.push(P("- "+z)) }); else L.push(P("keine erkannt"));
    L.push(H("Bereits getroffene Entscheidungen")); decisionLines(D).forEach(function(z){ L.push(z) });
    var dc=techDocs(D,t); L.push(H("Dokumente (vorgewählt für den Einsatzbrief)")); if(dc.length) dc.forEach(function(d){ L.push(P(docLine(D,d))) }); else L.push(P("keine vorgewählt"));
    return L.concat(extraLines(D,t));
  }

  /* ---------- Anlagen (Bilder von Dokumenten, Raumbildern, Grundrissen) ---------- */
  function attach(D,rooms,docs,out,missing,seen){
    var floors=[]; try{ floors=fvFloorsOfProject() }catch(e){}
    var ch=Promise.resolve();
    rooms.forEach(function(r){
      ch=ch.then(function(){
        (r.fg||[]).forEach(function(fid){ if(seen["f"+r.id+fid]) return; seen["f"+r.id+fid]=1; var f=floors.filter(function(x){return x.id===fid})[0]; if(!f) return; var c=null; try{ c=fvRenderFloor(f) }catch(e){} if(c&&c.width) out.push({img:{jpeg:u8(atob(c.toDataURL("image/jpeg",0.82).split(",")[1])),w:c.width,h:c.height},cap:"Raum "+(r.n||"")+" · Grundriss "+f.name+" (Installationspunkte, Maße)"}) });
        var ic=Promise.resolve();
        (r.im||[]).filter(function(im){return im.on!==false}).forEach(function(im){ ic=ic.then(function(){ return rmDocGet("r|"+D.pr+"|"+r.id+"|"+im.id).then(function(rec){ if(rec&&rec.pages) rmPagesImgs(rec.pages,"Raum "+(r.n||"")+" · "+(im.c||"Bild")).forEach(function(x){out.push(x)}); else missing.push(im.c||"Raumbild") }) }) });
        return ic;
      });
    });
    docs.forEach(function(d){ if(!d.at||seen["d"+d.id]) return; seen["d"+d.id]=1;
      ch=ch.then(function(){ return rmDocGet("d|"+D.pr+"|"+d.id).then(function(rec){ if(!rec||!rec.pages||!rec.pages.length){ missing.push(d.n||d.k); return } rmPagesImgs(rmPageSel(d.ps,rec.pages.length).map(function(k){return rec.pages[k-1]}),"Anlage: "+d.k+" · "+(d.n||"")).forEach(function(x){out.push(x)}) }) }) });
    return ch;
  }

  /* ---------- Ausgabe ---------- */
  function make(pr,who,att){
    var D=collect(pr,true), out=[], missing=[], name, chain=Promise.resolve();
    if(!D.rooms.length&&who!=="all") return Promise.reject(new Error("Es gibt noch keinen Raum."));
    if(who==="all"){
      name="Montagebrief_"+safeName(pr)+".pdf";
      rmPaginate([gesamtLines(D)]).forEach(function(pg){ out.push(pg) });
      if(att) chain=attach(D,D.rooms,rmDocSel(D.p,"both",null).filter(function(d){return !d.sup}),out,missing,{});
    } else {
      var ts=who==="techs"?D.techs:D.techs.filter(function(t){return t.k===who});
      if(!ts.length) return Promise.reject(new Error("Dieser Techniker ist in keinem Raum eingetragen."));
      name="Montagebrief_"+safeName(pr)+"_"+(who==="techs"?"alle_Techniker":safeName(ts[0].n))+".pdf";
      ts.forEach(function(t){ chain=chain.then(function(){ rmPaginate([techLines(D,t)]).forEach(function(pg){ out.push(pg) }); return att?attach(D,t.rooms,techDocs(D,t),out,missing,{}):null }) });
    }
    return chain.then(function(){ return deliver(rmTextPdf(out),name,"application/pdf").then(function(){ toast("Montagebrief erstellt: "+name+(missing.length?". Auf diesem Gerät fehlen Anlagen: "+missing.slice(0,3).join(", ")+".":"")) }) });
  }
  window.mbCollect=collect; window.mbGesamtLines=gesamtLines; window.mbTechLines=techLines;   /* für Tests und spätere Erweiterungen */
  window.mbMake=make;

  /* ---------- Oberfläche: Bereich „Räume & Einsatzbrief“ ---------- */
  var ol=window.rmList;
  window.rmList=function(pr,k){
    var h=ol.apply(this,arguments); if(k!=="rm") return h;
    try{ return panel(pr)+h }catch(e){ return h }
  };
  function panel(pr){
    var D=collect(pr,false), o='<option value="all"'+(mb.who==="all"?" selected":"")+'>Gesamt-Montagebrief (Projekt)</option>';
    D.techs.forEach(function(t){ o+='<option value="'+esc(t.k)+'"'+(mb.who===t.k?" selected":"")+'>Techniker: '+esc(t.n)+' ('+t.rooms.length+' Raum'+(t.rooms.length===1?"":"räume")+')</option>' });
    if(D.techs.length>1) o+='<option value="techs"'+(mb.who==="techs"?" selected":"")+'>Alle Techniker (eine PDF, je Techniker eigene Seiten)</option>';
    var cr=D.crit.length?'<ul style="margin:6px 0 0;padding-left:18px">'+D.crit.slice(0,10).map(function(z){return '<li>'+esc(z)+'</li>'}).join("")+(D.crit.length>10?'<li>…</li>':'')+'</ul>':'<div class="help" style="margin:6px 0 0">Keine kritischen Punkte in den erfassten Daten erkannt.</div>';
    return '<div id="mbPanel" style="border:1px solid var(--accent);border-radius:12px;padding:10px;margin-bottom:12px;background:var(--surface)"><b>Montagebrief</b><div class="help" style="margin:4px 0 8px">Wird bei jeder Erstellung neu aus deinen Projektdaten zusammengestellt und nicht gespeichert. Ein Techniker wird über das Feld „Techniker“ der Räume erkannt (mehrere Namen mit Komma). Was sich nicht eindeutig zuordnen lässt, steht als „'+UNS+'“ im Brief. Der Brief ist nur für den internen Gebrauch.</div>'
      +'<div class="row" style="gap:8px;flex-wrap:wrap"><select id="mbWho" aria-label="Montagebrief für" style="flex:1;min-width:200px">'+o+'</select><button type="button" class="primary" data-mb="go"'+(D.rooms.length||mb.who==="all"?'':' disabled')+'>PDF erstellen</button></div>'
      +'<label class="chk" style="margin:8px 0 0"><input type="checkbox" id="mbAtt"'+(mb.att?" checked":"")+'><span>Anlagen anhängen (vorgewählte Dokumente, Raumbilder, Grundrisse; macht die Datei größer)</span></label>'
      +'<div class="sub" style="margin-top:10px"><b>Prüfung der erfassten Daten</b></div>'+cr+'</div>';
  }
  $("pjBody").addEventListener("change",function(e){
    var el=e.target; if(!el||!el.id) return;
    if(el.id==="mbWho") mb.who=el.value; else if(el.id==="mbAtt") mb.att=el.checked;
  });
  $("pjBody").addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("[data-mb]"); if(!b||b.getAttribute("data-mb")!=="go"||!S.project) return;
    if(mb.busy) return; mb.busy=true; b.disabled=true; var t0=b.textContent; b.textContent="Erstelle …";
    var sel=$("mbWho"), ck=$("mbAtt"); if(sel) mb.who=sel.value; if(ck) mb.att=ck.checked;
    var done=function(){ mb.busy=false; if(b.isConnected){ b.disabled=false; b.textContent=t0 } };
    make(S.project,mb.who,mb.att).then(done,function(err){ done(); toast(err&&err.message?err.message:"Der Montagebrief konnte nicht erstellt werden.") });
  });

  /* ---------- Neues Feld: Raum-Ansprechpartner (Verweis auf Beteiligte) ---------- */
  try{
    var rf=RM_SPEC.rm.f, ix=-1; rf.forEach(function(f,i){ if(f.f==="tech") ix=i });
    if(!rf.some(function(f){return f.f==="ap"})) rf.splice(ix>=0?ix+1:rf.length,0,{f:"ap",l:"Ansprechpartner im Raum (aus Beteiligte)",t:"sel",o:function(){
      return [["","–"]].concat(pjLive(pjGet(S.project),"ppl").sort(function(a,b){return (a.n||"").localeCompare(b.n||"","de")}).map(function(x){ return [x.id,(x.n||"Person")+(x.r?" ("+x.r+")":"")] }));
    }});
  }catch(e){}

  /* ---------- Neues Feld: Objekt (Kunde, Einsatzadresse) ---------- */
  RM_TABS.ob="Objekt";
  RM_EXT.ob=function(pr,p){
    var k=p.kd||{};
    function f(key,l,mx){ return '<div class="field"><label class="sub">'+l+'</label><input type="text" data-kd="'+key+'" maxlength="'+mx+'" value="'+esc(k[key]||"")+'" style="width:100%" autocomplete="off"></div>' }
    return '<div class="help" style="margin:0 0 10px">Kunde und Einsatzadresse erscheinen im Montagebrief. Die Angaben werden mit dem Projekt im Team abgeglichen.</div>'+f("k","Kunde",80)+f("s","Straße und Hausnummer",80)+f("o","PLZ und Ort",60);
  };
  $("pjBody").addEventListener("change",function(e){
    var el=e.target, pr=S.project; if(!pr||!el||!el.hasAttribute||!el.hasAttribute("data-kd")) return;
    var p=pjGet(pr), kd=p.kd||{}; kd[el.getAttribute("data-kd")]=String(el.value||"").trim().slice(0,120); kd.m=Date.now(); p.kd=kd; pjPut(pr,p);
  });

  /* ---------- Neues Feld: Raum des Termins ---------- */
  var so=window.schOpenEdit;
  if(typeof so==="function") window.schOpenEdit=function(it,isNew){
    var r=so.apply(this,arguments);
    try{
      var old=document.getElementById("mbRbF"); if(old) old.remove();
      var g=$("schEG"), e=sc.edit&&sc.edit.it; if(!g||!e||e.ph) return r;
      var rooms=rmRooms(S.project), box=document.createElement("div"); box.id="mbRbF"; box.className="field";
      var cur=e.rb||"", has=!cur||rooms.some(function(x){return x.id===cur});
      box.innerHTML='<label class="sub" for="mbRb">Raum (für den Montagebrief)</label><select id="mbRb" style="width:100%"><option value="">– kein Raum –</option>'+rooms.map(function(x){return '<option value="'+esc(x.id)+'"'+(x.id===cur?" selected":"")+'>'+esc(x.n||"Raum")+(x.fl?" ("+esc(x.fl)+")":"")+'</option>'}).join("")+(has?"":'<option value="'+esc(cur)+'" selected>Raum nicht mehr vorhanden</option>')+'</select>';
      var anchor=g.closest(".field")||g.parentNode; anchor.parentNode.insertBefore(box,anchor.nextSibling);
      box.querySelector("select").addEventListener("change",function(ev){ if(!sc.edit) return; if(ev.target.value) sc.edit.it.rb=ev.target.value; else delete sc.edit.it.rb });
    }catch(x){}
    return r;
  };
})();
