"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Freitext-Erkennung. Ein Text mit mehreren Punkten wird zerlegt und erkannt, zum Beispiel
     „Sanitär Anmerkung Revisionsöffnung fehlt, Montagetermin 12.01.2027 bis 15.01.2027 für Röntgen,
      Demontagetermin 20.01. für Röntgen, Anlieferung 10.01., mein Termin 14.01. um 9 Uhr Baustellenbesuch,
      Aufgabe für mich Angebot prüfen bis Freitag“
   Jeder Punkt erscheint als Karte zur Kontrolle (Art, Projekt, Text, Datum, Raum … änderbar, abwählbar). Gespeichert wird erst nach „Übernehmen“,
   und zwar in die vorhandenen Stellen: Aufgaben, Mängel, Termine (Kalender), Montage-/Anlieferungstermine, Demontagestart im Raum.
   Die Erkennung läuft nur auf dem Gerät nach festen Regeln, es wird nichts gesendet. Einstieg: Knopf „Freitext erkennen“ im Cockpit unter „Befehl“,
   Einfügen oder Enter im Befehl-Feld bei mehreren Punkten, Notizen → „Text erkennen“. Abschaltbar: store bf_ftoff = 1. */
(function(){
  var ft={text:"",rows:[],fromBf:false};
  function ftOff(){ return !!store.get("bf_ftoff",0) }
  /* Vorgewählte Art aus der Auswahl „Art“ im Befehlsfeld (leer = automatisch erkennen) */
  function ftForce(){ var s=document.getElementById("bfArt"); var v=s?String(s.value||""):""; return /^(task|term|mo|an|dem|note|mangel|anm)$/.test(v)?v:"" }
  function nz(s){ return String(s==null?"":s) }
  function cutm(s,m){ return (s.slice(0,m.index)+" "+s.slice(m.index+m[0].length)).replace(/\s+/g," ").trim() }
  function iso(d){ return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate()) }
  function addD(n){ var d=new Date(); d=new Date(d.getFullYear(),d.getMonth(),d.getDate()); d.setDate(d.getDate()+n); return d }

  /* ---------- Schlüsselwörter und Gewerke ---------- */
  var GW="sanit(?:ä|ae)r|elektro|heizung|l(?:ü|ue)ftung|klima|k(?:ä|ae)lte|trockenbau|maler|fliesen(?:leger)?|estrich|boden(?:leger)?|schreiner|tischler|schlosser|netzwerk|it|bauleitung|rohbau|ger(?:ü|ue)stbau|dachdecker|zimmerer";
  var KW="mein\\s+termin|notiz|aufgabe|todo|to-do|erinnerung|anmerkung|hinweis|mangel|demontage(?:termin)?|montage(?:termin)?|anlieferung|lieferung|kundentermin|baustellenbesuch|baustellentermin|besprechung|meeting|termin";
  var KWONLY=new RegExp("(?:^|[^A-Za-zÄÖÜäöüß])("+KW+")(?=[\\s:,\\-–.]|$)","i");
  function canon(g){ g=nz(g).toLowerCase().replace(/ae/g,"ä").replace(/ue/g,"ü"); if(g==="it") return "IT"; if(g==="sanitär"||g==="lüftung"||g==="kälte") return g.charAt(0).toUpperCase()+g.slice(1); return nz(g).charAt(0).toUpperCase()+nz(g).slice(1) }
  function typeOf(k){
    k=nz(k).toLowerCase().replace(/\s+/g," ");
    if(/^(aufgabe|todo|to-do|erinnerung)$/.test(k)) return "task";
    if(/^(anmerkung|hinweis)$/.test(k)) return "anm";
    if(k==="mangel") return "mangel";
    if(k==="notiz") return "note";
    if(/^demontage/.test(k)) return "dem";
    if(/^montage/.test(k)) return "mo";
    if(/^(anlieferung|lieferung)$/.test(k)) return "an";
    return "term";
  }
  function artOf(s){
    var m=/\b(kundentermin|baustellenbesuch|baustellentermin|besprechung|meeting)\b/i.exec(s); if(!m) return "";
    var k=m[1].toLowerCase(); return k==="kundentermin"?"kd":/^baustelle/.test(k)?"bb":"me";
  }
  /* Art eines Abschnitts: {ty, mein, kwStart, kwEnd} */
  function ftClass(seg){
    var m=KWONLY.exec(seg); if(!m) return {ty:"",mein:false,kwStart:0,kwEnd:0};
    var st=m.index+m[0].indexOf(m[1]), kw=m[1];
    return {ty:typeOf(kw),mein:/^mein/i.test(kw),kwStart:st,kwEnd:st+kw.length};
  }

  /* ---------- Zerlegen ---------- */
  /* Ein Absatz mit mehreren Sätzen wird satzweise gelesen. Nicht getrennt wird nach Zahlen (Datum, „1. OG“) und Abkürzungen;
     kurze Nachsätze („Bis Freitag.“, „Das …“) bleiben beim Satz davor. */
  var ABK=/^(bzw|inkl|exkl|evtl|ggf|max|min|str|usw|etc|zzgl|abzgl|ca|nr|dr|hr|fr|herr|tel|std|stk|pos|abs|bez|vgl|sog|gem|lt)$/i;
  function sentences(line){
    if(/^notiz\b/i.test(line)) return [line];
    var re=/([A-Za-zÄÖÜäöüß]{3,}|\d{4}|\))([.!?])\s+(?=[A-ZÄÖÜ])/g, out=[], a=0, m;
    while((m=re.exec(line))){ if(m[2]==="."&&ABK.test(m[1])) continue; var cut=m.index+m[1].length+1; out.push(line.slice(a,cut)); a=cut }
    out.push(line.slice(a));
    return out.reduce(function(l,s){
      s=s.trim(); if(!s) return l;
      if(l.length&&(s.split(/\s+/).length<3||/^(Bis|Und|Das|Dies|Diese|Dieser|Er|Sie|Es|Dafür|Dazu|Dabei|Danach|Sonst|Aber|Weil|Damit)\b/.test(s))) l[l.length-1]+=" "+s; else l.push(s);
      return l;
    },[]);
  }
  function ftSplit(text){
    var raw=nz(text).replace(/\r\n?/g,"\n").replace(/[   ]/g," "), parts=[];
    var lines=[]; raw.split(/\n+|;/).forEach(function(l){ l=l.replace(/^[\s•*\-–>]+/,"").replace(/\s+/g," ").trim(); if(l) lines.push.apply(lines,sentences(l)) });
    lines.forEach(function(line){
      var re=new RegExp("(^|[,]\\s*|\\.\\s+|\\s+und\\s+)((?:(?:"+GW+")\\s+)?(?:"+KW+"))(?=[\\s:,\\-–.]|$)","ig"), starts=[], m;
      while((m=re.exec(line))){ starts.push(m.index+m[1].length); if(re.lastIndex===m.index) re.lastIndex++ }
      if(!starts.length){ parts.push(line); return }
      if(starts[0]>0&&line.slice(0,starts[0]).replace(/[\s,.]/g,"")) starts.unshift(0);
      starts.forEach(function(a,i){ var seg=line.slice(a,i+1<starts.length?starts[i+1]:line.length).replace(/[\s,;]+$/,"").replace(/\s+und$/i,"").trim(); if(seg) parts.push(seg) });
    });
    /* Alleinstehendes Terminart-Wort nach einem Termin gehört dazu (z. B. „mein Termin 14.01., Baustellenbesuch“) */
    var out=[];
    parts.forEach(function(p){
      var c=ftClass(p), prev=out.length?out[out.length-1]:null;
      if(prev&&c.ty==="term"&&c.kwStart===0&&!p.slice(c.kwEnd).replace(/[\s,.:;\-–]/g,"")&&ftClass(prev).ty==="term") out[out.length-1]=prev+" "+p;
      else out.push(p);
    });
    return out;
  }

  /* ---------- Datum ---------- */
  var MON={jan:1,januar:1,feb:2,februar:2,"mär":3,"märz":3,maerz:3,mrz:3,apr:4,april:4,mai:5,jun:6,juni:6,jul:7,juli:7,aug:8,august:8,sep:9,sept:9,september:9,okt:10,oktober:10,nov:11,november:11,dez:12,dezember:12};
  var MN="januar|jan|februar|feb|märz|maerz|mär|mrz|april|apr|mai|juni|jun|juli|jul|august|aug|september|sept|sep|oktober|okt|november|nov|dezember|dez";
  var PRE="(?:\\b(?:am|bis|zum|ab|vom|von)\\s+)?";
  function okD(y,m,d){ if(m<1||m>12||d<1||d>31) return false; var t=new Date(y,m-1,d); return t.getMonth()===m-1&&t.getDate()===d }
  function mkD(d,m,y){
    d=+d; m=+m; var hasY=!!y, Y=hasY?(+y<100?+y+2000:+y):new Date().getFullYear(); if(!okD(Y,m,d)) return null;
    var t=new Date(Y,m-1,d); if(!hasY&&t<addD(-30)){ Y++; if(!okD(Y,m,d)) return null; t=new Date(Y,m-1,d) } return t;
  }
  function hasDate(s){ return /\d{1,2}\.\s*\d{1,2}\.|\d{1,2}\.?\s*(?:januar|jan|februar|feb|märz|maerz|mär|mrz|april|apr|mai|juni|jun|juli|jul|august|aug|september|sept|sep|oktober|okt|november|nov|dezember|dez)\b|\bKW\s*\d/i.test(s) }
  function ftDates(s){
    var t=s, m, a, b, R=function(re){ var x=re.exec(t); if(x) t=cutm(t,x); return x };
    if((m=R(new RegExp(PRE+"(\\d{1,2})\\.(\\d{1,2})\\.(\\d{4}|\\d{2}(?!\\d))?\\s*(?:bis|-|–|—)\\s*(\\d{1,2})\\.(\\d{1,2})\\.?(\\d{4}|\\d{2}(?!\\d))?","i")))){
      var y1=m[3]||m[6], y2=m[6]||m[3]; a=mkD(m[1],m[2],y1); b=mkD(m[4],m[5],y2);
      if(a&&b){ if(!y2&&b<a) b=mkD(m[4],m[5],a.getFullYear()+1)||b; return {d:iso(a),d2:iso(b),rest:t} }
    }
    if((m=R(new RegExp(PRE+"(\\d{1,2})\\.\\s*(?:bis|-|–|—)\\s*(\\d{1,2})\\.(\\d{1,2})\\.(\\d{4}|\\d{2}(?!\\d))?","i")))){
      a=mkD(m[1],m[3],m[4]); b=mkD(m[2],m[3],m[4]); if(a&&b){ if(b<a) b=mkD(m[2],m[3],a.getFullYear()+1)||b; return {d:iso(a),d2:iso(b),rest:t} }
    }
    if((m=R(new RegExp(PRE+"(\\d{1,2})\\.?\\s*(?:bis|-|–|—)\\s*(\\d{1,2})\\.?\\s*("+MN+")\\b\\.?(?:\\s*(\\d{4}))?","i")))){
      var mo=MON[m[3].toLowerCase()]; a=mkD(m[1],mo,m[4]); b=mkD(m[2],mo,m[4]); if(a&&b){ if(b<a) b=mkD(m[2],mo,a.getFullYear()+1)||b; return {d:iso(a),d2:iso(b),rest:t} }
    }
    if((m=R(new RegExp(PRE+"(\\d{1,2})\\.(\\d{1,2})\\.(\\d{4}|\\d{2}(?!\\d))?(?!\\d)(?!\\s*uhr)","i")))){ a=mkD(m[1],m[2],m[3]); if(a) return {d:iso(a),d2:"",rest:t} }
    if((m=R(/\b(?:am|bis|zum|ab|vom)\s+(\d{1,2})\.(\d{1,2})(?![\d.:])(?!\s*uhr)/i))){ a=mkD(m[1],m[2],""); if(a) return {d:iso(a),d2:"",rest:t} }
    if((m=R(new RegExp(PRE+"(\\d{1,2})\\.?\\s*("+MN+")\\b\\.?(?:\\s*(\\d{4}))?","i")))){ a=mkD(m[1],MON[m[2].toLowerCase()],m[3]); if(a) return {d:iso(a),d2:"",rest:t} }
    if((m=R(/\b(?:in\s+)?KW\s*(\d{1,2})\b(?:\s*\/?\s*(\d{4}))?/i))){
      var w=+m[1]; if(w>=1&&w<=53){
        var wk=function(Y){ var j4=new Date(Y,0,4); return new Date(Y,0,4-((j4.getDay()+6)%7)+(w-1)*7) };
        var Y0=m[2]?+m[2]:new Date().getFullYear(), mon=wk(Y0); if(!m[2]&&mon<addD(-30)) mon=wk(Y0+1);
        var fr=new Date(mon.getFullYear(),mon.getMonth(),mon.getDate()+4); return {d:iso(mon),d2:iso(fr),rest:t};
      }
    }
    var H=window.bfH; if(H){ var r=H.dateOf(t); if(r.iso) return {d:r.iso,d2:"",rest:r.rest} }
    return {d:"",d2:"",rest:t};
  }

  /* ---------- Raum ---------- */
  function rooms(pr){ try{ return pr?rmRooms(pr):[] }catch(e){ return [] } }
  function ftRoom(pr,s,withLocs){
    var best=null, bl=0, rs=rooms(pr), low=s.toLowerCase(), toks=s.split(/[\s,.:;()]+/).filter(function(x){ return x.length>=4 });
    rs.forEach(function(r){
      var n=nz(r.n).trim(), nl=n.toLowerCase(); if(nl.length<2) return;
      if(low.indexOf(nl)>=0){ if(nl.length>bl){ best={rm:r,word:n}; bl=nl.length } return }
      toks.forEach(function(w){ if(nl.indexOf(w.toLowerCase())===0&&w.length>bl){ best={rm:r,word:w}; bl=w.length } });
    });
    if(!best&&withLocs){ var ls=[]; try{ ls=allLocs().slice() }catch(e){} ls.forEach(function(n){ if(n&&n.length>=2&&low.indexOf(n.toLowerCase())>=0&&n.length>bl){ best={rm:null,word:n,loc:n}; bl=n.length } }) }
    if(!best) return {rm:null,loc:"",rest:s};
    var re=new RegExp("(?:\\b(?:für|fuer|im|in|raum|bei|zu|nach)\\s+)?"+best.word.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"),"i");
    return {rm:best.rm,loc:best.loc||"",rest:s.replace(re," ").replace(/\s+/g," ").trim()};
  }

  /* ---------- Zuständiger ---------- */
  function ftWho(body){
    var H=window.bfH, me=store.get("bf_me",""), m;
    if((m=/\b(?:für|fuer|an)\s+mich(?:\s+selbst)?\b|\bmir\b/i.exec(body))) return {wer:me||"",mine:true,rest:cutm(body,m)};
    var w=H?H.werOf(body):{wer:"",rest:body}; if(w.wer) return {wer:w.wer,rest:w.rest};
    if((m=new RegExp("\\b("+GW+")\\b","i").exec(body))) return {wer:canon(m[1]),rest:body};
    return {wer:"",rest:body};
  }

  /* ---------- Einen Abschnitt erkennen ---------- */
  function ftParseSeg(seg){
    var H=window.bfH||{}, c=ftClass(seg), pre="", body=seg;
    var fo=c.ty?"":ftForce();
    var r={src:seg,ty:c.ty||fo||"task",known:!!(c.ty||fo),tp:"",pr:S.project||"",txt:"",wer:"",d:"",d2:"",s:"",e:"",rm:"",a:"",loc:"",mine:false};
    if(c.ty){ pre=seg.slice(0,c.kwStart).trim(); body=seg.slice(c.kwEnd).replace(/^[\s:,\-–]+/,"") }
    var preWer=""; if(pre){ if(new RegExp("^(?:"+GW+")$","i").test(pre)) preWer=canon(pre); else body=pre+" "+body }
    if(r.ty==="note"){ var pjn=H.projectOf?H.projectOf(body):{pr:S.project,rest:body,explicit:false}; if(pjn.explicit){ r.pr=pjn.pr; body=pjn.rest } r.txt=nz(H.wasOf?H.wasOf(body):body.trim()).slice(0,1500); return r }
    var pj=H.projectOf?H.projectOf(body):{pr:S.project,rest:body,explicit:false}; if(pj.explicit){ r.pr=pj.pr; body=pj.rest }
    var dd=ftDates(body); r.d=dd.d; r.d2=dd.d2; body=dd.rest;
    if(r.ty==="term"){ var tm=H.timeOf?H.timeOf(body):{s:"",e:"",rest:body}; r.s=tm.s; r.e=tm.e; body=tm.rest; r.a=artOf(seg); if(c.mein&&!r.a) r.a=""; r.tp=r.a?"1":"" }
    if(r.ty==="dem") r.tp="1";
    if(r.ty==="mo"||r.ty==="dem"||r.ty==="an"||r.ty==="mangel"){
      var rr=ftRoom(r.pr,body,r.ty==="mangel"); body=rr.rest;
      if(rr.rm){ r.rm=rr.rm.id; if(r.ty==="an"){ body="Raum: "+nz(rr.rm.n)+(body?". "+body:"") } if(r.ty==="mangel") r.loc=nz(rr.rm.n) } else if(rr.loc) r.loc=rr.loc;
    }
    if(r.ty==="task"||r.ty==="anm"||r.ty==="mangel"){
      var w=ftWho(body); r.wer=preWer||w.wer; r.mine=!!w.mine; body=w.rest;
      if(preWer&&new RegExp("^(?:"+GW+")\\b","i").test(body)&&r.ty==="anm") body=body.replace(new RegExp("^(?:"+GW+")\\b[\\s:,\\-–]*","i"),"");
      if(r.ty==="anm"&&!preWer){ var g=new RegExp("^("+GW+")\\b[\\s:,\\-–]*","i").exec(body); if(g){ r.wer=canon(g[1]); body=body.slice(g[0].length) } }
    }
    if(r.ty==="term"){
      var lo="", ml=/\b(?:in|bei|im)\s+([A-ZÄÖÜ][\wäöüß.\-]*(?:\s+[A-ZÄÖÜ][\wäöüß.\-]*)?)\s*$/.exec(body); if(ml){ lo=ml[1]; body=body.slice(0,ml.index) } r.loc=lo;
    }
    r.txt=(H.wasOf?H.wasOf(body):body.trim()).replace(/^(?:bitte|dass)\s+/i,"").slice(0,300);
    if(r.ty==="term"&&r.s&&!r.e){ var q=r.s.split(":"), tt=+q[0]*60+ +q[1]+60; r.e=tt<24*60?pad(Math.floor(tt/60))+":"+pad(tt%60):"23:59" }
    if(r.ty==="term"&&/^(kundentermin|baustellenbesuch|baustellentermin|besprechung|meeting)$/i.test(r.txt)) r.txt="";
    if(r.ty==="term"&&!r.txt&&r.a&&window.k2Art&&k2Art[r.a]) r.txt=k2Art[r.a][0]+(r.pr?" – "+r.pr:"");
    return r;
  }
  function ftParse(text){ return ftSplit(text).map(ftParseSeg) }

  /* ---------- Speichern ---------- */
  var COL={kd:"lila",bb:"blau",me:"grau"};
  /* Notiz (nur Text) im Projekt anlegen, wie die Übernahme aus dem Notizbuch */
  function ftNote(pr,txt){
    if(!pr||!txt||typeof noteBlank!=="function"||typeof saveNote!=="function") return false;
    var d=new Date(), first=String(txt).split(/\n/)[0].slice(0,60);
    var n={id:"n"+Date.now().toString(36)+Math.random().toString(36).slice(2,6),project:pr,time:d.getTime(),title:first||("Notiz "+pad(d.getDate())+"."+pad(d.getMonth()+1)+"."+d.getFullYear()),folder:"",pages:[noteBlank()],rev:1,ready:false,edited:true,up:{},fail:null,loc:"",photoId:"",photoName:"",text:txt};
    S.notes.push(n); saveNote(n); try{ if(typeof renderNotes==="function") renderNotes() }catch(e){} return true;
  }
  function ftSave(r){
    var pr=r.pr, t, o;
    if(r.ty==="note"){ return ftNote(pr,r.txt)?"Notiz":"" }
    if(r.ty==="task"){ t=tkAdd(pr,{was:r.txt,wer:r.wer,bis:r.d,src:"app"}); return t?"Aufgabe":"" }
    if(r.ty==="anm"){ t=tkAdd(pr,{was:"Anmerkung"+(r.wer?" "+r.wer:"")+": "+r.txt,wer:r.wer,bis:"",src:"app"}); return t?"Anmerkung":"" }
    if(r.ty==="mangel"){ t=tkAdd(pr,{was:"Mangel "+(r.loc?r.loc+": ":"")+r.txt,wer:r.wer,bis:r.d,src:"app"}); if(t) tkUpdate(pr,t.id,{mg:1,lc:r.loc}); return t?"Mangel":"" }
    if(r.ty==="mo"||r.ty==="an"){
      o={t:"",d:r.d,s:"",e:"",ad:true,c:"gruen",loc:"",pr:pr,nt:r.txt,k:r.ty,rm:r.ty==="mo"?r.rm:"",d2:r.ty==="mo"?r.d2:"",db:false};
      k2Save(o); return r.ty==="mo"?"Montage":"Anlieferung";
    }
    if(r.ty==="dem"){
      var rm=null; if(r.rm) rooms(pr).forEach(function(x){ if(x.id===r.rm) rm=x });
      if(rm){ var cp=Object.assign({},rm); cp.ds=r.d; if(r.txt) cp.dmi=nz(cp.dmi)?nz(cp.dmi)+"\n"+r.txt:r.txt; pjSet(pr,"rm",cp); return "Demontage (Raum "+nz(rm.n)+")" }
      k2Save({t:"Demontage – "+pr,d:r.d,s:"",e:"",ad:true,c:"orange",loc:"",pr:pr,nt:r.txt,tp:1}); return "Demontage";
    }
    var a=(r.a&&window.k2Art&&k2Art[r.a]&&!store.get("bf_k2artoff",false))?r.a:"";
    o={t:r.txt||"Termin",d:r.d,s:r.s,e:r.e,ad:!r.s,c:a?(COL[a]||"gruen"):"gruen",loc:r.loc,pr:pr,nt:nz(r.nt).slice(0,1500)}; if(a) o.a=a; if(r.tp) o.tp=1;
    k2Save(o); return a&&k2Art[a]?k2Art[a][0]:"Termin";
  }

  /* ---------- Dialog ---------- */
  var TY=[["task","Aufgabe"],["anm","Anmerkung (Gewerk)"],["mangel","Mangel"],["mo","Montage"],["dem","Demontage"],["an","Anlieferung"],["term","Termin"],["note","Notiz"]];
  var AR=[["","Eigener Termin"],["kd","Kundentermin"],["bb","Baustellenbesuch"],["me","Meeting"]];
  function projList(){ var l=[]; try{ l=tkProjects().slice() }catch(e){} (S.plist||[]).forEach(function(n){ if(l.indexOf(n)<0) l.push(n) }); if(S.project&&l.indexOf(S.project)<0) l.push(S.project); return l.sort(function(a,b){ return a.localeCompare(b,"de") }) }
  function opts(a,cur){ return a.map(function(o){ return '<option value="'+esc(o[0])+'"'+(String(cur||"")===o[0]?" selected":"")+'>'+esc(o[1])+'</option>' }).join("") }
  function fld(k,lab,inner,show){ return '<label class="ftf" data-k="'+show+'" style="display:flex;flex-direction:column;gap:2px;font-size:14px">'+lab+inner+'</label>' }
  function ftClose(){ var d=document.getElementById("ftDlg"); if(d){ d.remove(); try{ if(window.bfArtReset) bfArtReset() }catch(e){} } }
  function rowHtml(r,i){
    var pl=projList().map(function(n){ return [n,n] }), rs=rooms(r.pr).map(function(x){ return [x.id,nz(x.n)||"Raum"] });
    var st='width:100%;font:inherit;min-height:38px', h='<div class="ftr" data-i="'+i+'" style="border:1px solid var(--line,#ddd);border-radius:12px;padding:10px;margin:0 0 8px">';
    h+='<label class="chk" style="display:flex;gap:8px;align-items:center;margin:0 0 4px"><input type="checkbox" data-f="ok"'+(r.known?' checked':'')+'><span><b>Übernehmen</b>'+(r.known?'':' <span style="color:var(--bad,#B3261E)">· Art nicht erkannt, bitte wählen</span>')+'</span></label>';
    h+='<div class="sub" style="margin:0 0 6px;opacity:.8">Erkannt aus: „'+esc(r.src)+'“</div>';
    h+='<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:6px">';
    h+=fld("ty",'Art','<select data-f="ty" style="'+st+'">'+opts(TY,r.ty)+'</select>',"task anm mangel mo dem an term");
    h+=fld("pr",'Projekt','<select data-f="pr" style="'+st+'"><option value="">– wählen –</option>'+opts(pl,r.pr)+'</select>',"task anm mangel mo dem an term note");
    h+=fld("a",'Terminart','<select data-f="a" style="'+st+'">'+opts(AR,r.a)+'</select>',"term");
    h+=fld("tp",'Im Terminplan des Projekts','<select data-f="tp" style="'+st+'"><option value="1'+'"'+(r.tp?" selected":"")+'>Ja (alle im Team sehen ihn)</option><option value=""'+(r.tp?"":" selected")+'>Nein, nur mein Kalender</option></select>',"term");
    h+=fld("d",'<span data-lb="d">Datum</span>','<input type="date" data-f="d" value="'+esc(r.d)+'" style="'+st+'">',"task mangel mo dem an term");
    h+=fld("d2",'bis (Datum)','<input type="date" data-f="d2" value="'+esc(r.d2)+'" style="'+st+'">',"mo");
    h+=fld("s",'von (Uhrzeit)','<input type="time" data-f="s" value="'+esc(r.s)+'" style="'+st+'">',"term");
    h+=fld("e",'bis (Uhrzeit)','<input type="time" data-f="e" value="'+esc(r.e)+'" style="'+st+'">',"term");
    h+=fld("rm",'Raum','<select data-f="rm" style="'+st+'"><option value="">– kein Raum –</option>'+opts(rs,r.rm)+'</select>',"mo dem");
    h+=fld("wer",'Zuständig / Gewerk','<input type="text" data-f="wer" maxlength="80" value="'+esc(r.wer)+'" style="'+st+'">',"task anm mangel");
    h+=fld("loc",'Ort','<input type="text" data-f="loc" maxlength="60" value="'+esc(r.loc)+'" style="'+st+'">',"mangel term");
    h+='</div><label class="ftf" style="display:flex;flex-direction:column;gap:2px;font-size:14px;margin-top:6px"><span data-lb="txt">Text</span><input type="text" data-f="txt" maxlength="300" value="'+esc(r.txt)+'" style="width:100%;font:inherit;min-height:38px"></label>';
    h+=fld("nt",'Hinweise zum Termin (was ist zu tun?)','<textarea data-f="nt" rows="3" maxlength="1500" style="width:100%;font:inherit;padding:8px">'+esc(r.nt||"")+'</textarea>',"term").replace('<label class="ftf"','<label class="ftf" style="margin-top:6px"').replace('style="margin-top:6px" style="display:flex','style="margin-top:6px;display:flex');
    if(r.mine&&!r.wer) h+='<div class="sub" style="margin-top:4px">„für mich“ erkannt. Trage unter Einstellungen / Kollegen deinen Namen ein, dann wird er hier automatisch gesetzt.</div>';
    h+='<div class="help bad ftErr" style="margin-top:4px" hidden></div></div>';
    return h;
  }
  function sync(row){
    var ty=row.querySelector('[data-f="ty"]').value;
    [].forEach.call(row.querySelectorAll(".ftf[data-k]"),function(f){ f.hidden=(" "+f.getAttribute("data-k")+" ").indexOf(" "+ty+" ")<0 });
    var lb=function(n,t){ var e=row.querySelector('[data-lb="'+n+'"]'); if(e) e.textContent=t };
    lb("d",ty==="task"||ty==="mangel"?"Frist (bis)":ty==="mo"?"von (Datum)":"Datum");
    lb("txt",ty==="note"?"Notiz":ty==="term"?"Titel":ty==="task"?"Aufgabe":ty==="anm"?"Anmerkung":ty==="mangel"?"Mangel":"Hinweis (optional)");
  }
  function readRow(row){
    var g=function(f){ return nz((row.querySelector('[data-f="'+f+'"]')||{}).value).trim() };
    return {ok:row.querySelector('[data-f="ok"]').checked,ty:g("ty"),pr:g("pr"),a:g("a"),d:g("d"),d2:g("d2"),s:g("s"),e:g("e"),rm:g("rm"),wer:g("wer"),loc:g("loc"),txt:g("txt"),tp:g("tp"),nt:g("nt")};
  }
  function check(r){
    if(!r.pr) return "Projekt fehlt.";
    if((r.ty==="task"||r.ty==="anm"||r.ty==="mangel"||r.ty==="note")&&!r.txt) return "Text fehlt.";
    if(r.ty!=="anm"&&r.ty!=="task"&&r.ty!=="mangel"&&r.ty!=="note"&&!/^\d{4}-\d{2}-\d{2}$/.test(r.d)) return "Datum fehlt.";
    if(r.ty==="mo"&&r.d2&&r.d2<r.d) return "Das Ende liegt vor dem Start.";
    if(r.ty==="term"&&r.s&&!/^\d{2}:\d{2}$/.test(r.s)) return "Uhrzeit prüfen.";
    if(r.ty==="term"&&r.s&&!r.e){ var q=r.s.split(":"), tt=+q[0]*60+ +q[1]+60; r.e=tt<24*60?pad(Math.floor(tt/60))+":"+pad(tt%60):"23:59" }
    if(r.ty==="term"&&r.s&&r.e&&r.e<=r.s) return "Das Ende liegt vor dem Beginn.";
    return "";
  }
  function ftDialog(rows,opt){
    ftClose(); opt=opt||{}; ft.rows=rows||[];
    var d=document.createElement("div"); d.id="ftDlg"; d.setAttribute("role","dialog"); d.setAttribute("aria-modal","true"); d.setAttribute("aria-label","Freitext erkennen");
    d.style.cssText="position:fixed;inset:0;z-index:9000;background:rgba(15,23,42,.5);display:flex;align-items:flex-start;justify-content:center;padding:max(12px,env(safe-area-inset-top)) 12px 12px;overflow:auto";
    var h='<div style="background:var(--surface,#fff);color:var(--ink,#1a1a1a);border-radius:16px;max-width:820px;width:100%;padding:16px;box-shadow:0 12px 40px rgba(0,0,0,.3)"><h2 style="margin:0 0 6px;font-size:18px">Freitext erkennen</h2>';
    if(!rows||!rows.length){
      h+='<div class="help">Schreibe oder diktiere alles in einem Text, mehrere Punkte nacheinander. BauLog erkennt Aufgaben, Anmerkungen für Gewerke, Mängel, Montage-, Demontage- und Anlieferungstermine sowie eigene Termine. Du kontrollierst alles, bevor etwas gespeichert wird.</div>'+
        '<div class="sub" style="margin:6px 0">Beispiel: Sanitär Anmerkung Revisionsöffnung fehlt, Montagetermin 12.01.2027 bis 15.01.2027 für Röntgen, Demontagetermin 20.01. für Röntgen, Anlieferung 10.01., mein Termin 14.01. um 9 Uhr Baustellenbesuch, Aufgabe für mich Angebot prüfen bis Freitag</div>'+
        '<textarea id="ftTxt" rows="8" style="width:100%;margin:8px 0;font:inherit;border:1px solid var(--line,#ccc);border-radius:10px;padding:10px;background:var(--surface,#fff);color:inherit" placeholder="Text hier eingeben oder einfügen …">'+esc(ft.text)+'</textarea>'+
        '<div class="acts" style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="primary" data-ft="read">Erkennen</button><button type="button" data-ft="cancel">Abbrechen</button></div><div class="help bad" id="ftNo" hidden></div></div>';
    } else {
      h+='<div class="help" style="margin:0 0 8px">'+rows.length+' Punkt'+(rows.length===1?'':'e')+' erkannt. Bitte prüfen, bei Bedarf ändern oder abwählen. Es wird nur hinzugefügt, nichts überschrieben.</div><div id="ftRows">'+rows.map(rowHtml).join("")+'</div>'+
        '<div class="acts" style="display:flex;gap:8px;flex-wrap:wrap;position:sticky;bottom:0;background:var(--surface,#fff);padding-top:8px"><button type="button" class="primary" data-ft="ok">Übernehmen</button><button type="button" data-ft="back">Text ändern</button><button type="button" data-ft="cancel">Abbrechen</button></div><div class="help" id="ftMsg"></div></div>';
    }
    d.innerHTML=h; document.body.appendChild(d);
    [].forEach.call(d.querySelectorAll(".ftr"),sync);
    var ta=d.querySelector("#ftTxt"); if(ta) ta.focus();
    d.addEventListener("change",function(e){
      var row=e.target.closest&&e.target.closest(".ftr"); if(!row) return;
      if(e.target.getAttribute("data-f")==="ty") sync(row);
      if(e.target.getAttribute("data-f")==="pr"){ var rs=rooms(e.target.value), sel=row.querySelector('[data-f="rm"]'), cur=sel.value; sel.innerHTML='<option value="">– kein Raum –</option>'+rs.map(function(x){ return '<option value="'+esc(x.id)+'">'+esc(nz(x.n)||"Raum")+'</option>' }).join(""); sel.value=cur }
    });
    d.addEventListener("click",function(e){
      var b=e.target.closest&&e.target.closest("[data-ft]"), a=b&&b.getAttribute("data-ft");
      if(e.target===d){ ftClose(); return }
      if(a==="cancel"){ ftClose(); return }
      if(a==="back"){ ftDialog([],opt); return }
      if(a==="read"){ ft.text=d.querySelector("#ftTxt").value; var l=ftParse(ft.text); var no=d.querySelector("#ftNo"); if(!l.length){ no.hidden=false; no.textContent="Nichts erkannt. Schreibe zum Beispiel „Aufgabe …“, „Montagetermin 12.01.2027 für Röntgen“ oder „Sanitär Anmerkung …“."; return } ftDialog(l,opt); return }
      if(a==="ok") ftApply(d);
    });
    d.addEventListener("keydown",function(e){ if(e.key==="Escape") ftClose() });
  }
  function ftApply(d){
    var rowsEl=[].slice.call(d.querySelectorAll(".ftr")), bad=0, todo=[];
    rowsEl.forEach(function(row,i){
      var r=readRow(row), er=row.querySelector(".ftErr"); er.hidden=true; row.style.borderColor="";
      if(!r.ok) return; var m=check(r); if(m){ bad++; er.hidden=false; er.textContent=m; row.style.borderColor="var(--bad,#B3261E)"; return }
      todo.push(r);
    });
    var msg=d.querySelector("#ftMsg");
    if(bad){ msg.className="help bad"; msg.textContent=bad+" Punkt"+(bad===1?"":"e")+" bitte ergänzen oder abwählen. Es wurde noch nichts gespeichert."; return }
    if(!todo.length){ ftClose(); toast("Nichts übernommen."); return }
    var done=[], fail=0;
    todo.forEach(function(r){ try{ var k=ftSave(r); if(k) done.push(k); else fail++ }catch(x){ fail++ } });
    try{ if(typeof k2Push==="function") k2Push() }catch(x){}
    try{ if(typeof v6Pills==="function") v6Pills() }catch(x){}
    if(ft.fromBf){ var i2=document.getElementById("bfQ"); if(i2) i2.value="" } ft.fromBf=false; ft.text="";
    ftClose();
    toast(done.length?done.length+" Eintrag"+(done.length===1?"":"e")+" angelegt: "+done.join(", ")+(fail?" ("+fail+" gab es schon oder ging nicht)":""):"Nichts angelegt (gibt es schon).");
  }
  function ftOpen(text,fromBf){
    if(ftOff()) return; ft.fromBf=!!fromBf; ft.text=nz(text);
    ftDialog(ft.text.trim()?ftParse(ft.text):[],{});
  }

  /* Fertige Punkte (z. B. von der Sprach-KI) als Prüfkarten zeigen; gespeichert wird erst nach „Übernehmen“ */
  function ftOpenRows(rows,src){
    if(ftOff()||!rows||!rows.length) return false; ft.fromBf=false; ft.text="";
    ftDialog(rows.map(function(r){ var x={src:src||"",ty:"task",known:true,tp:"",pr:S.project||"",txt:"",wer:"",d:"",d2:"",s:"",e:"",rm:"",a:"",loc:"",mine:false,nt:""}; for(var k in r) x[k]=r[k]; return x }),{}); return true;
  }

  /* ---------- Einstieg ---------- */
  function today(){ return iso(addD(0)) }
  function ftWant(q){
    if(ftOff()) return false; if(ftForce()&&nz(q).trim()) return true; var segs=ftSplit(q); if(!segs.length) return false;
    if(segs.length>=2) return true;
    var c=ftClass(segs[0]); if(!c.ty) return false;
    if(c.ty==="dem"||c.ty==="anm"||c.mein) return true;
    var p=window.bfParse?window.bfParse(q):null; if(!p||p.kind==="ask") return hasDate(q)||(c.kwStart===0&&segs[0].split(" ").length>=2);
    var num=/\d{1,2}\.\s*\d{1,2}\.|\bKW\s*\d/i.test(q)||new RegExp("\\d{1,2}\\.?\\s*(?:"+MN+")\\b","i").test(q);
    if(num&&((p.kind==="termin"&&p.d===today())||((p.kind==="task"||p.kind==="mangel")&&!p.bis))) return true;
    return false;
  }
  window.ftDecorate=function(){
    if(ftOff()) return; var x=document.getElementById("bfX"); if(!x||document.getElementById("ftBtn")) return;
    var mg=x.querySelector('[data-bf="mg"]'), row=mg&&mg.parentNode; if(!row) return;
    var b=document.createElement("button"); b.type="button"; b.className="small"; b.id="ftBtn"; b.setAttribute("data-ft","open"); b.textContent="Freitext erkennen"; row.insertBefore(b,row.firstChild);
    var sb=document.createElement("div"); sb.className="sub"; sb.style.marginTop="6px"; sb.textContent="Mehrere Punkte in einem Text (Aufgaben, Montage-, Demontage-, Anlieferungstermine, Anmerkungen für Gewerke, eigene Termine): Text hier einfügen oder „Freitext erkennen“ tippen.";
    row.parentNode.insertBefore(sb,row);
  };
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest('[data-ft="open"]'); if(b&&!e.target.closest("#ftDlg")){ e.preventDefault(); var i=document.getElementById("bfQ"); ftOpen(i?i.value:"",!!(i&&i.value.trim())); return }
    var g=e.target.closest&&e.target.closest('#bfX [data-bf="go"]'); if(g){ var q=document.getElementById("bfQ"); if(q&&ftWant(q.value)){ e.preventDefault(); e.stopImmediatePropagation(); ftOpen(q.value,true) } }
  },true);
  document.addEventListener("keydown",function(e){
    if(e.key!=="Enter"||!e.target||e.target.id!=="bfQ") return; if(ftWant(e.target.value)){ e.preventDefault(); e.stopImmediatePropagation(); ftOpen(e.target.value,true) }
  },true);
  document.addEventListener("paste",function(e){
    if(ftOff()||!e.target||e.target.id!=="bfQ") return; var dt=e.clipboardData; if(!dt) return; var tx=dt.getData("text/plain")||"";
    if(!tx||(typeof ktLooks==="function"&&ktLooks(tx))) return;   /* Kontaktdaten übernimmt kontakte.js */
    if(/\n/.test(tx)||ftSplit(tx).length>=2){ e.preventDefault(); ftOpen(tx,true) }
  },true);
  window.ftParse=ftParse; window.ftSplit=ftSplit; window.ftOpen=ftOpen; window.ftOpenRows=ftOpenRows; window.ftDates=ftDates;
})();
