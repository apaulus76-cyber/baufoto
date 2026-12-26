"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 8.2: „+ Neu“, Geräteliste mit Status, Änderungen an die Planung, Anlieferblatt, Suche über alle Projekte.
   Geräte (pj-Liste "gr") und Änderungen (pj-Liste "ae") liegen im Projektstand und werden wie Aufgaben abgeglichen. */
(function(){
  if(!window.s3api) return;
  var A=window.s3api;
  var GST=["geplant","bestellt","bestätigt","geliefert","montiert","in Betrieb"];
  var AST=["offen","an Planung gesendet","neuer Plan erhalten","erledigt"];
  function nid(p){ return p+Date.now().toString(36)+Math.random().toString(36).slice(2,6) }
  function live(pr,k){ try{ return pjLive(pjGet(pr),k) }catch(e){ return [] } }
  function find(pr,k,id){ return live(pr,k).filter(function(x){ return x.id===id })[0] }
  function v(x){ return esc(x==null?"":String(x)) }
  function opts(list,cur){ return list.map(function(o){ return '<option'+(o===cur?" selected":"")+'>'+esc(o)+'</option>' }).join("") }
  function btn(a,pr,id,t,cls){ return '<button type="button" class="'+(cls||"small")+'" data-b4="'+a+'" data-pr="'+esc(pr)+'" data-id="'+esc(id||"")+'">'+t+'</button>' }

  var css=document.createElement("style");
  css.textContent='.b4-item{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;border-top:1px solid rgba(128,128,128,.2);padding:8px 0}.b4-item>div{flex:1 1 220px;min-width:0}'
    +'.b4-item select,.b4-form input,.b4-form textarea,.b4-form select{min-height:38px;font:inherit;padding:4px 8px;box-sizing:border-box}'
    +'.b4-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(240px,100%),1fr));gap:10px}.b4-form label{display:flex;flex-direction:column;gap:3px;font-size:14px}.b4-form .b4-wide{grid-column:1/-1}'
    +'#b4Dlg{width:min(560px,94vw);border:1px solid rgba(128,128,128,.4);border-radius:12px;padding:16px;background:var(--surface,#fff);color:inherit}#b4Dlg::backdrop{background:rgba(0,0,0,.4)}'
    +'#b4Dlg .b4-types{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px}#b4Dlg [aria-pressed=true]{background:#1e2a3a;color:#fff}'
    +'#b4Print{display:none}@media print{body.b4printing>*{display:none!important}body.b4printing>#b4Print{display:block!important;color:#000;font:13pt sans-serif}#b4Print td{padding:5px 14px 5px 0;vertical-align:top;border-bottom:1px solid #ccc}}';
  document.head.appendChild(css);

  /* ---------- „+ Neu“ ---------- */
  var TYPES=[["task","Aufgabe"],["term","Termin"],["note","Notiz"],["gr","Gerät"],["ae","Änderung"]];
  var dlg=null, st={type:"task",pr:"",id:""};
  function rooms(pr){ return live(pr,"rm").map(function(r){ return r.n||"" }).filter(Boolean) }
  function field(id,label,type,val,extra){ return '<label>'+label+'<input id="'+id+'" type="'+(type||"text")+'" value="'+v(val)+'" '+(extra||"")+'></label>' }
  function form(){
    var t=st.type, x=st.id?find(st.pr,t,st.id)||{}:{};
    var h='<label class="b4-wide">Projekt<select id="b4Pr"'+(st.id?" disabled":"")+'>'+opts(A.projects(),st.pr)+'</select></label>';
    var rl=t==="gr"||t==="ae"?'<label>Raum<input id="b4Rm" list="b4Rms" value="'+v(x.rm||st.rm)+'"><datalist id="b4Rms">'+rooms(st.pr).map(function(n){ return '<option value="'+v(n)+'">' }).join("")+'</datalist></label>':"";
    if(t==="task") h+=field("b4N","Was ist zu tun?","text","",'maxlength="300"')+field("b4W","Wer?")+field("b4D","Bis","date");
    if(t==="term") h+=field("b4N","Termin","text","")+field("b4D","Datum","date",isoToday())+field("b4S","Von","time")+field("b4E","Bis","time")+'<label>Art<select id="b4Art">'+opts(["Termin","Montage","Anlieferung","Abnahme","Besprechung"],"Termin")+'</select></label>'+field("b4W","Wer?");
    if(t==="note") h+='<label class="b4-wide">Notiz<textarea id="b4N" rows="4"></textarea></label>';
    if(t==="gr") h+=field("b4N","Gerät","text",x.n)+rl+field("b4Hs","Hersteller","text",x.hs)+field("b4Sn","Seriennummer","text",x.sn)+field("b4Ab","Auftragsbestätigung Nr.","text",x.ab)+field("b4D","Liefertermin","date",x.li)
      +'<label>Status<select id="b4St">'+opts(GST,x.st||"geplant")+'</select></label>'
      +'<details class="b4-wide"'+(x.typ||x.art||x.ang||x.ls||x.an||x.nt||x.ph?" open":"")+'><summary style="min-height:32px;cursor:pointer">Mehr Angaben</summary><div class="b4-form">'+field("b4Typ","Typ","text",x.typ)+field("b4Art","Artikelnummer","text",x.art)+field("b4Ang","Angebot Nr.","text",x.ang)+field("b4Ls","Lieferschein Nr.","text",x.ls)+field("b4An","Anschlüsse (Strom, Wasser, Luft, Netz)","text",x.an)
      +'<label class="b4-wide">Notiz<textarea id="b4Nt" rows="2">'+v(x.nt)+'</textarea></label>'+photoPick(x.ph)+'</div></details>';
    if(t==="ae") h+='<label class="b4-wide">Was soll geändert werden?<textarea id="b4N" rows="3">'+v(x.n)+'</textarea></label>'+rl+'<label>Plan (Name, Index)<input id="b4Pl" list="b4Pls" value="'+v(x.pl)+'"><datalist id="b4Pls">'+live(st.pr,"dc").filter(function(d){ return d.k==="Plan" }).map(function(d){ return '<option value="'+v([d.n,d.sd].filter(Boolean).join(", "))+'">' }).join("")+'</datalist></label>'+field("b4Bg","Grund","text",x.bg)+field("b4D","Antwort benötigt bis","date",x.fr)+'<label>Status<select id="b4St">'+opts(AST,x.st||"offen")+'</select></label>';
    return h;
  }
  function photos(pr){ return (S.photos||[]).filter(function(p){ return p&&p.project===pr&&p.blob&&!p.deleted }).sort(function(a,b){ return (b.time||0)-(a.time||0) }) }
  var urls={};
  function purl(p){ if(!urls[p.id]) urls[p.id]=URL.createObjectURL(p.annBlob||p.blob); return urls[p.id] }
  function photoPick(cur){
    var l=photos(st.pr).slice(0,40); if(!l.length) return '<div class="b4-wide" style="opacity:.7;font-size:14px">Foto: In diesem Projekt liegt noch keines.</div>';
    return '<div class="b4-wide"><div style="font-size:14px;margin-bottom:4px">Foto (antippen)</div><div style="display:flex;gap:6px;overflow:auto">'+l.map(function(p){ return '<label style="flex:none;display:block;text-align:center"><img src="'+purl(p)+'" alt="'+v(p.loc||"Foto")+'" style="width:80px;height:60px;object-fit:cover;border-radius:6px;display:block"><input type="radio" name="b4Ph" value="'+v(p.id)+'"'+(p.id===cur?" checked":"")+'></label>' }).join("")+'<label style="flex:none;align-self:center"><input type="radio" name="b4Ph" value="">kein Foto</label></div></div>';
  }
  function draw(){
    dlg.innerHTML='<form method="dialog" id="b4F"><h2 style="margin:0 0 10px">'+(st.id?"Bearbeiten":"Neu")+'</h2>'
      +(st.id?"":'<div class="b4-types">'+TYPES.map(function(t){ return '<button type="button" class="small" data-b4type="'+t[0]+'" aria-pressed="'+(t[0]===st.type)+'">'+t[1]+'</button>' }).join("")+'<button type="button" class="small" data-b4type="doc">Dokument (PDF)</button><button type="button" class="small" data-b4type="proj">Neues Projekt</button></div>')
      +'<div class="b4-form">'+form()+'</div><div class="s3-bar" style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap"><button type="submit" class="primary">Speichern</button><button type="button" data-b4type="cancel">Abbrechen</button>'
      +(st.id?'<button type="button" data-b4type="remove" style="margin-left:auto">Löschen</button>':"")+'</div></form>';
  }
  function openNew(type,pr,id,rm){
    var list=A.projects(); if(!list.length){ window.newProject(); return }
    st={type:type||"task",pr:pr||(list.indexOf(S.project)>=0?S.project:list[0]),id:id||"",rm:rm||""};
    if(!dlg){
      dlg=document.createElement("dialog"); dlg.id="b4Dlg"; document.body.appendChild(dlg);
      dlg.addEventListener("click",function(e){
        var b=e.target.closest("[data-b4type]"); if(!b) return; var t=b.getAttribute("data-b4type");
        if(t==="cancel"){ dlg.close(); return }
        if(t==="proj"){ dlg.close(); window.newProject(); return }
        if(t==="doc"){ var p=val("b4Pr"); dlg.close(); pickProject(p); document.getElementById("dokBtn").click(); return }
        if(t==="remove"){ if(confirm("Diesen Eintrag löschen?")){ pjRemove(st.pr,st.type,st.id); dlg.close(); A.paint() } return }
        var keep=val("b4N"); st.type=t; draw(); if(keep&&$("b4N")) $("b4N").value=keep;
      });
      dlg.addEventListener("change",function(e){ if(e.target.id==="b4Pr"){ st.pr=e.target.value; var keep=val("b4N"); draw(); $("b4N").value=keep } });
      dlg.addEventListener("submit",function(e){ e.preventDefault(); if(save()){ dlg.close(); A.paint() } });
    }
    draw(); dlg.showModal(); var n=$("b4N"); if(n) n.focus();
  }
  function val(id){ var e=$(id); return e?String(e.value||"").trim():"" }
  function save(){
    var t=st.type, pr=val("b4Pr")||st.pr, n=val("b4N");
    if(!n){ toast("Bitte das erste Feld ausfüllen."); return false }
    if(t==="task") tkAdd(pr,{was:n,wer:val("b4W"),bis:val("b4D"),src:"app"});
    if(t==="term"){ if(!val("b4D")){ toast("Bitte ein Datum wählen."); return false } var s=val("b4S"); var art=val("b4Art"); k2Save({t:(art&&art!=="Termin"?art+": ":"")+n,d:val("b4D"),s:s,e:s?val("b4E"):"",ad:!s,c:"gruen",loc:"",pr:pr,nt:val("b4W")?"Wer: "+val("b4W"):""}) }
    if(t==="note"){
      var d=new Date(), note={id:nid("n"),project:pr,time:d.getTime(),title:n.split(/\n/)[0].slice(0,60),folder:"",pages:[noteBlank()],rev:1,ready:false,edited:true,up:{},fail:null,loc:"",photoId:"",photoName:"",text:n};
      S.notes.push(note); saveNote(note); try{ renderNotes() }catch(e){}
    }
    if(t==="gr"){ var g=st.id?find(pr,"gr",st.id):null; pjSet(pr,"gr",Object.assign({},g||{id:nid("g")},{n:n,rm:val("b4Rm"),hs:val("b4Hs"),sn:val("b4Sn"),ab:val("b4Ab"),li:val("b4D"),st:val("b4St"),ph:(function(){ var c=dlg.querySelector("[name=b4Ph]:checked"); return c?c.value:(g&&g.ph)||"" })(),nt:val("b4Nt"),typ:val("b4Typ"),art:val("b4Art"),ang:val("b4Ang"),ls:val("b4Ls"),an:val("b4An")})) }
    if(t==="ae"){ var a=st.id?find(pr,"ae",st.id):null; pjSet(pr,"ae",Object.assign({d:isoToday()},a||{id:nid("a")},{n:n,rm:val("b4Rm"),bg:val("b4Bg"),pl:val("b4Pl"),fr:val("b4D"),st:val("b4St")})) }
    toast("Gespeichert."); return true;
  }

  /* ---------- Geräte ---------- */
  function fromRooms(pr){
    var have={}, n=0; live(pr,"gr").forEach(function(g){ have[g.rm+"|"+g.n]=(have[g.rm+"|"+g.n]||0)+1 });
    live(pr,"rm").forEach(function(r){ String(r.dev||"").split(/\r?\n/).forEach(function(z){
      z=z.trim(); if(!z) return; var k=(r.n||"")+"|"+z; if(have[k]){ have[k]--; return }
      pjSet(pr,"gr",{id:nid("g"),n:z,rm:r.n||"",st:"geplant"}); n++ }) });
    return n;
  }
  /* Abweichungen zwischen Auftragsbestätigung und Lieferung, soweit sie aus den Geräteangaben ablesbar sind */
  function warn(g){
    var s=GST.indexOf(g.st||"geplant"), w=[];
    if(g.li&&g.li<isoToday()&&s<3) w.push("Liefertermin überschritten");
    if(s>=3&&!g.ls) w.push("geliefert ohne Lieferschein-Nr.");
    if(g.ls&&!g.ab) w.push("Lieferschein ohne AB-Nr.");
    if(g.ls&&s<3) w.push("Lieferschein da, Status noch nicht „geliefert“");
    return w.join(" · ");
  }
  window.b4Warn=warn;
  function deviations(l){ var n=l.filter(warn).length; return n?'<div style="color:var(--bad,#B3261E);margin:4px 0">'+n+(n===1?" Gerät":" Geräte")+' mit Abweichung</div>':"" }
  /* Neuer Stil: nach Raum gruppiert, abhaken wie auf „Heute“, Details beim Antippen der Zeile */
  function dzDevices(pr,l){
    var I=function(n,s){ return window.dzIcon?dzIcon(n,s):"" };
    var lief=l.filter(function(g){ return GST.indexOf(g.st||"geplant")>=3 }).length, mont=l.filter(function(g){ return GST.indexOf(g.st||"geplant")>=4 }).length;
    var rm=[], by={}; l.forEach(function(g){ var r=g.rm||"Ohne Raum"; if(!by[r]){ by[r]=[]; rm.push(r) } by[r].push(g) });
    function row(g){
      var s=GST.indexOf(g.st||"geplant"), w=warn(g).replace("geliefert ohne Lieferschein-Nr.","Lieferschein-Nr. fehlt"), cl=s>=4?" ok":s===3?" da":"";
      return '<div class="dz-g'+cl+'"><button type="button" class="dz-x" data-b4="tick" data-pr="'+v(pr)+'" data-id="'+v(g.id)+'" aria-label="'+v(g.n+(s>=4?": montiert":s===3?" als montiert abhaken":" als geliefert abhaken"))+'"><i>'+(s>=4?I("check",28):s===3?I("package-check",26):"")+'</i></button>'
        +'<button type="button" class="dz-t" data-b4="edit-gr" data-pr="'+v(pr)+'" data-id="'+v(g.id)+'"><span><b>'+v(g.n)+'</b><small'+(w?' class="w"':"")+'>'+v(g.st||"geplant")+(w?" · "+v(w):"")+'</small></span>'+I("chevron-right",24)+'</button></div>';
    }
    return '<div class="dz-dev"><div class="dz-gh"><button type="button" class="dz-back" data-s3="home" aria-label="Zurück">'+I("arrow-left",24)+'</button><div><h1>Geräte</h1><p>'+(l.length?lief+" von "+l.length+" geliefert · "+mont+" montiert":"Noch keine Geräte")+'</p></div></div>'
      +(l.length?'<div class="dz-rooms">'+rm.map(function(r){ return '<div class="dz-room"><h3>'+v(r)+'</h3>'+by[r].map(row).join("")+'</div>' }).join("")+'</div>':'<p class="dz-leer">Lege das erste Gerät an oder übernimm die Geräte aus den Räumen.</p>')
      +'<div class="dz-gbar">'+btn("new-gr",pr,"",I("plus",24)+" Gerät","dz-plus")+'<details class="dz-more"><summary aria-label="Weitere Aktionen">'+I("ellipsis",24)+'</summary><div>'+btn("rooms",pr,"","Aus Räumen übernehmen","dz-mi")+btn("excel",pr,"","Aus Excel einfügen","dz-mi")+'</div></details></div></div>';
  }
  function tick(pr,id){
    var g=find(pr,"gr",id); if(!g) return; var s=GST.indexOf(g.st||"geplant");
    if(s>=4){ toast("Schon "+g.st+". Ändern: Zeile antippen."); return }
    var alt=g.st||"geplant", neu=s<3?"geliefert":"montiert";
    pjSet(pr,"gr",Object.assign({},g,{st:neu})); A.paint();
    if(window.jtUndo) jtUndo(g.n+": "+neu,function(){ var x=find(pr,"gr",id); if(x){ pjSet(pr,"gr",Object.assign({},x,{st:alt})); A.paint() } });
  }
  function devices(pr){
    var l=live(pr,"gr").slice().sort(function(a,b){ return String(a.rm||"").localeCompare(String(b.rm||""),"de")||String(a.n).localeCompare(String(b.n),"de") });
    if(window.v6on&&v6on()) return dzDevices(pr,l);
    var count=GST.map(function(s){ var c=l.filter(function(g){ return (g.st||"geplant")===s }).length; return c?c+" "+s:"" }).filter(Boolean).join(" · ");
    return '<div class="s3-bar">'+btn("new-gr",pr,"","+ Gerät","primary")+btn("rooms",pr,"","Aus Räumen übernehmen")+btn("excel",pr,"","Aus Excel einfügen")+'</div><section>'+(count?'<div style="opacity:.75">'+count+'</div>':"")
      +deviations(l)+(l.length?l.map(function(g){
        var ph=g.ph&&photos(pr).filter(function(p){ return p.id===g.ph })[0], w=warn(g);
        return '<div class="b4-item">'+(ph?'<img src="'+purl(ph)+'" alt="Foto '+v(g.n)+'" style="width:64px;height:48px;object-fit:cover;border-radius:6px">':"")+'<div><b>'+v(g.n)+'</b>'+(w?'<div style="color:var(--bad,#B3261E);font-size:14px">⚠ '+w+'</div>':"")+'<div style="opacity:.75">'+v([g.rm,g.hs,g.typ,g.art&&"Art. "+g.art,g.sn&&"SN "+g.sn,g.ang&&"Angebot "+g.ang,g.ab&&"AB "+g.ab,g.ls&&"LS "+g.ls,g.an,g.li&&"Lieferung "+A.de(g.li),g.nt].filter(Boolean).join(" · "))+'</div></div>'
          +'<select data-b4st="gr" data-pr="'+v(pr)+'" data-id="'+v(g.id)+'" aria-label="Status von '+v(g.n)+'">'+opts(GST,g.st||"geplant")+'</select>'+btn("edit-gr",pr,g.id,"Bearbeiten")+'</div>';
      }).join(""):'<div class="s3-empty">Noch keine Geräte.</div>')+'</section>';
  }

  /* ---------- Änderungen an die Planung ---------- */
  function mailText(pr,l){
    return "Hallo,\n\nfür das Projekt "+pr+" bitte folgende Planänderung:\n\n"+l.map(function(a,i){ return (i+1)+". "+(a.rm?a.rm+": ":"")+a.n+(a.pl?"\n   Plan: "+a.pl:"")+(a.bg?"\n   Grund: "+a.bg:"")+(a.fr?"\n   Rückmeldung bitte bis "+A.de(a.fr):"") }).join("\n")+"\n\nViele Grüße";
  }
  function changes(pr){
    var l=live(pr,"ae"), open=l.filter(function(a){ return (a.st||"offen")==="offen" });
    return '<section><h2>Änderungswünsche</h2>'+(l.length?l.map(function(a){
        return '<div class="b4-item"><div><b>'+v((a.rm?a.rm+": ":"")+a.n)+'</b><div style="opacity:.75">'+v([a.d&&"erfasst "+A.de(a.d),a.pl&&"Plan "+a.pl,a.bg,a.fr&&"bis "+A.de(a.fr)].filter(Boolean).join(" · "))+'</div></div>'
          +'<select data-b4st="ae" data-pr="'+v(pr)+'" data-id="'+v(a.id)+'" aria-label="Status der Änderung">'+opts(AST,a.st||"offen")+'</select>'+btn("edit-ae",pr,a.id,"Bearbeiten")+'</div>';
      }).join(""):'<div class="s3-empty">Keine Änderungswünsche.</div>')
      +'<div class="s3-bar">'+btn("new-ae",pr,"","+ Änderung","primary")+(open.length?btn("mail-ae",pr,"","E-Mail mit "+open.length+" offenen vorbereiten")+btn("copy-ae",pr,"","Text kopieren"):"")+'</div></section>';
  }

  /* ---------- Anlieferblatt ---------- */
  var LF=[["kd","k","Kunde / Praxis"],["kd","s","Straße"],["kd","o","PLZ und Ort"],["lf","d","Liefertermin","date"],["lf","zf","Zeitfenster"],["lf","c","Ansprechpartner vor Ort (Name, Telefon)"],["lf","p","Zufahrt / Parken"],["lf","et","Etage"],["lf","a","Aufzug (Maße, Tragkraft)"],["lf","th","Treppenhaus"],["lf","tm","Schmalste Tür (Breite × Höhe)"],["lf","l","Lager vor Ort"],["lf","nt","Sonstiges","area"]];
  function sheetRows(pr){ var p=pjGet(pr); return LF.map(function(f){ var x=(p[f[0]]||{})[f[1]]||""; return [f[2],f[3]==="date"&&x?x.split("-").reverse().join("."):x] }).concat([].concat((p.lf||{}).rd||[]).filter(function(r){return r.d}).map(function(r){ return ["Liefertermin "+r.r,r.d.split("-").reverse().join(".")] })) }
  function sheetText(pr){ return "Anlieferblatt "+pr+"\n\n"+sheetRows(pr).map(function(r){ return r[0]+": "+(r[1]||"–") }).join("\n") }
  function sheet(pr){
    var p=pjGet(pr), miss=sheetRows(pr).filter(function(r){ return !r[1] }).length;
    return '<section><div style="opacity:.75">Angaben für die Einrichtungsabteilung. Jede Eingabe wird beim Verlassen des Felds gespeichert.'+(miss?" Noch "+miss+" Felder leer.":" Vollständig.")+'</div><div class="b4-form">'
      +LF.map(function(f){
        var x=(p[f[0]]||{})[f[1]]||"", a='data-b4f="'+f[0]+'.'+f[1]+'" data-pr="'+v(pr)+'" maxlength="'+(f[3]==="area"?600:120)+'"';
        return f[3]==="area"?'<label class="b4-wide">'+f[2]+'<textarea rows="3" '+a+'>'+v(x)+'</textarea></label>':'<label>'+f[2]+'<input type="'+(f[3]||"text")+'" value="'+v(x)+'" '+a+'></label>';
      }).join("")+'</div>'+(window.lfApi?lfApi.box(pr):"")+'<div class="s3-bar">'+btn("print",pr,"","Drucken / als PDF speichern","primary")+btn("mail-lf",pr,"","E-Mail vorbereiten")+btn("copy-lf",pr,"","Text kopieren")+'</div></section>';
  }
  function print(pr){
    var d=$("b4Print"); if(!d){ d=document.createElement("div"); d.id="b4Print"; document.body.appendChild(d) }
    d.innerHTML='<h1>Anlieferblatt</h1><h2>'+v(pr)+'</h2><table>'+sheetRows(pr).map(function(r){ return '<tr><td><b>'+v(r[0])+'</b></td><td style="white-space:pre-line">'+v(r[1]||"–")+'</td></tr>' }).join("")+'</table>'+(window.a6Photos?a6Photos(pr):"");
    document.body.classList.add("b4printing"); window.addEventListener("afterprint",function(){ document.body.classList.remove("b4printing") },{once:true});
    Promise.all([].map.call(d.querySelectorAll("img"),function(i){ return i.decode().catch(function(){}) })).then(function(){ window.print() });
  }
  function mail(subject,body){ var a=document.createElement("a"); a.href="mailto:?subject="+encodeURIComponent(subject)+"&body="+encodeURIComponent(body.replace(/\n/g,"\r\n")); a.click() }
  function copy(t){ navigator.clipboard.writeText(t).then(function(){ toast("Text kopiert.") },function(){ toast("Kopieren nicht möglich.") }) }

  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("[data-b4]"); if(!b) return;
    var a=b.getAttribute("data-b4"), pr=b.getAttribute("data-pr"), id=b.getAttribute("data-id");
    if(a==="neu") openNew(b.getAttribute("data-type")||"task",A.sel()?A.sel().pr:"");
    else if(a==="new-gr") openNew("gr",pr,"",b.getAttribute("data-rm")||"");
    else if(a==="new-ae") openNew("ae",pr);
    else if(a==="edit-gr") openNew("gr",pr,id);
    else if(a==="tick") tick(pr,id);
    else if(a==="edit-ae") openNew("ae",pr,id);
    else if(a==="rooms"){ var n=fromRooms(pr); toast(n?n+" Geräte übernommen.":"In den Räumen steht nichts Neues."); A.paint() }
    else if(a==="print") print(pr);
    else if(a==="copy-lf") copy(sheetText(pr));
    else if(a==="mail-lf") mail("Anlieferung "+pr,sheetText(pr));
    else if(a==="copy-ae"||a==="mail-ae"){ var l=live(pr,"ae").filter(function(x){ return (x.st||"offen")==="offen" }); if(a==="copy-ae") copy(mailText(pr,l)); else mail("Planänderung "+pr,mailText(pr,l)) }
  });
  document.addEventListener("change",function(e){
    var el=e.target; if(!el||!el.getAttribute) return;
    var k=el.getAttribute("data-b4st"), f=el.getAttribute("data-b4f"), pr=el.getAttribute("data-pr");
    if(k){ var x=find(pr,k,el.getAttribute("data-id")); if(x){ x.st=el.value; pjSet(pr,k,x); el.blur(); A.paint() } }
    /* erst speichern, wenn der Fokus im nächsten Feld ist, sonst geht er beim Neuzeichnen verloren */
    if(f){ var val=el.value.trim(); setTimeout(function(){ var q=f.split("."), p=pjGet(pr), o=p[q[0]]||{}; o[q[1]]=val; o.m=Date.now(); p[q[0]]=o; pjPut(pr,p) },0) }
  });

  /* ---------- Suche über alle Projekte (ergänzt die Suche im gewählten Projekt) ---------- */
  window.b4More=function(terms){
    var out=[], cur=S.project;
    function hit(h){ h=String(h).toLowerCase(); return terms.every(function(t){ return h.indexOf(t)>=0 }) }
    function add(type,title,sub,pr,go){ out.push({type:type,title:title,sub:pr+(sub?" · "+sub:""),go:go}) }
    function sec(pr,s){ return function(){ A.open(pr,s) } }
    A.projects().forEach(function(pr){
      if(hit(pr)) add("Projekt",pr,"",pr,sec(pr,"ueb"));
      live(pr,"gr").forEach(function(g){ if(hit([pr,g.n,g.rm,g.hs,g.typ,g.art,g.sn,g.ang,g.ab,g.ls,g.an,g.st,g.nt].join(" "))) add("Gerät",g.n,[g.rm,g.sn&&"SN "+g.sn,g.st].filter(Boolean).join(" · "),pr,sec(pr,"geraete")) });
      live(pr,"ae").forEach(function(a){ if(hit([pr,a.n,a.rm,a.bg].join(" "))) add("Änderung",a.n,a.st,pr,sec(pr,"plan")) });
      live(pr,"rm").forEach(function(r){ if(hit([pr,r.n,r.dev,r.bes,r.mat].join(" "))) add("Raum",r.n||"Raum","",pr,sec(pr,"raum")) });
      live(pr,"dc").forEach(function(d){ if(hit([pr,d.n,d.k,d.pn,d.nt].join(" "))) add("Dokument",d.n||"Dokument",d.k,pr,sec(pr,d.k==="Plan"?"plan":"einr")) });
      schGet(pr).items.forEach(function(it){ if(!it.ms&&it.id!=="mpM"&&hit([pr,it.n,it.g,it.wv,it.mr,it.nt].join(" "))) add("Termin",it.n||"Termin",[it.s&&it.s.split("-").reverse().join("."),it.wv||it.g].filter(Boolean).join(" · "),pr,function(){ pickProject(pr); $("schedBtn").click() }) });
      var s=sheetRows(pr).filter(function(r){ return r[1]&&hit(pr+" "+r[0]+" "+r[1]) });
      if(s.length) add("Anlieferung",s[0][0]+": "+s[0][1],"",pr,sec(pr,"liefer"));
      if(pr!==cur){
        tkList(pr).forEach(function(t){ if(hit(pr+" "+t.was+" "+(t.wer||""))) add("Aufgabe",t.was,t.status,pr,function(){ pickProject(pr); tkOpen() }) });
        S.notes.forEach(function(n){ if(!n.deleted&&n.project===pr&&hit(pr+" "+(n.title||"")+" "+(n.text||""))) add("Notiz",n.title||"Ohne Titel","",pr,function(){ pickProject(pr); $("notes").hidden=false; renderNoteList(); openNote(n) }) });
      }
    });
    (window.k2Own?k2Own():[]).forEach(function(o){ if(!o.del&&hit([o.t,o.pr,o.nt,o.loc].join(" "))) add("Termin",o.t,A.de(o.d),o.pr||"ohne Projekt",function(){ if(o.pr) pickProject(o.pr); document.getElementById("schedBtn").click() }) });
    return out;
  };

  A.views={ geraete:devices, liefer:sheet, changes:changes };
  A.paint();
})();
