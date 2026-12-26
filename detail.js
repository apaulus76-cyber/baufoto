"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 8.8: Detailspalte zum ausgewählten Eintrag, Anzeige auf dem zweiten Bildschirm und Ablage-Vorschläge für PDF und E-Mail.
   Die Vorschläge entstehen auf dem Gerät aus dem Text der Datei; abgelegt wird erst nach deiner Bestätigung. */
(function(){
  var A=window.s3api; if(!A) return;
  var GST=["geplant","bestellt","bestätigt","geliefert","montiert","in Betrieb"];
  var AST=["offen","an Planung gesendet","neuer Plan erhalten","erledigt"];
  var KINDS=["Angebot","Auftragsbestätigung","Lieferschein","Plan","Sonstiges"];
  function v(x){ return esc(x==null?"":String(x)) }
  function live(pr,k){ try{ return pjLive(pjGet(pr),k) }catch(e){ return [] } }
  function find(pr,k,id){ return live(pr,k).filter(function(x){ return x.id===id })[0] }
  function task(pr,id){ try{ return tkList(pr).filter(function(x){ return x.id===id })[0] }catch(e){ return null } }

  var css=document.createElement("style");
  css.textContent='#eDet{background:var(--surface,#fff);border:1px solid rgba(128,128,128,.25);border-radius:10px;padding:14px;min-width:0;max-height:calc(100vh - 110px);overflow:auto;box-sizing:border-box}'
    +'@media (min-width:1280px){#s3X .s3-wrap.e-three{grid-template-columns:260px minmax(0,1fr) 340px}#s3X.s3-notree .s3-wrap.e-three{grid-template-columns:minmax(0,1fr) 360px}#eDet{position:sticky;top:8px}}'
    +'@media (max-width:1279px){#eDet{position:fixed;z-index:30;right:0;top:0;bottom:0;max-height:none;width:min(420px,100%);border-radius:0;box-shadow:-6px 0 24px rgba(0,0,0,.2)}#eDet .e-head{padding-right:56px}}'
    +'#eDet label{display:block;font-size:14px;margin:0 0 8px}#eDet input,#eDet select,#eDet textarea,#eAbl input,#eAbl select{display:block;width:100%;box-sizing:border-box;min-height:40px;font:inherit;padding:5px 8px;border:1px solid var(--line,#d5dee9);border-radius:8px;background:var(--surface,#fff);color:inherit;margin-top:3px}'
    +'#eDet .e-head{display:flex;gap:8px;align-items:center;justify-content:space-between;margin:0 0 10px}#eDet .e-head b{font-size:16px}#eDet .e-head button{width:auto;min-height:40px}'
    +'#eDet .e-acts{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}#eDet .e-acts button{width:auto;min-height:40px}#eDet img.e-prev{width:100%;border:1px solid rgba(128,128,128,.3);border-radius:6px;margin:0 0 6px}'
    +'#s3X .b4-item>div{cursor:pointer}#s3X .e-sel{background:rgba(30,90,168,.12)}'
    +'#eAbl{width:min(560px,94vw);max-height:92vh;border:1px solid rgba(128,128,128,.4);border-radius:12px;padding:16px;background:var(--surface,#fff);color:inherit}#eAbl::backdrop{background:rgba(0,0,0,.4)}#eAbl label{display:block;margin:0 0 10px;font-size:14px}'
    +'#eAbl label.e-ck{display:flex;gap:10px;align-items:center;min-height:36px}#eAbl label.e-ck input{width:20px;height:20px;min-height:0;flex:none;margin:0}';
  document.head.appendChild(css);

  /* ---------- zweiter Bildschirm ---------- */
  var win=null;
  function openWin(){
    if(!win||win.closed){ win=window.open("","baulog2","width=1100,height=900"); if(!win){ toast("Der Browser hat das zweite Fenster blockiert. Bitte Pop-ups für BauLog erlauben."); return null } }
    win.focus(); return win;
  }
  function fillWin(title,urls){
    if(!win||win.closed) return;
    var d=win.document; d.title=title; d.body.textContent=""; d.body.style.cssText="margin:0;background:#444;font:16px sans-serif;color:#fff";
    if(!urls.length){ d.body.textContent="Zu diesem Eintrag liegt auf diesem Gerät keine Anzeige vor."; return }
    urls.forEach(function(u){ var i=d.createElement("img"); i.src=u; i.alt=title; i.style.cssText="display:block;width:100%;margin:0 0 8px;cursor:zoom-in"; i.onclick=function(){ var z=i.style.width==="100%"; i.style.width=z?"220%":"100%"; i.style.cursor=z?"zoom-out":"zoom-in" }; d.body.appendChild(i) });
    win.scrollTo(0,0);
  }
  function pages(pr,id){ return rmDocGet("d|"+pr+"|"+id).then(function(r){ return r&&r.pages?r.pages.map(function(p){ return p.u }):[] },function(){ return [] }) }
  function showDoc(pr,id){ if(!openWin()) return; var d=find(pr,"dc",id)||{}; pages(pr,id).then(function(u){ fillWin(d.n||"Dokument",u) }) }
  function follow(pr,id){ if(win&&!win.closed){ var d=find(pr,"dc",id)||{}; pages(pr,id).then(function(u){ fillWin(d.n||"Dokument",u) }) } }
  function barButton(viewId,before,fn){
    var view=document.getElementById(viewId), ref=document.getElementById(before); if(!view||!ref) return;
    var b=document.createElement("button"); b.type="button"; b.className="small"; b.setAttribute("data-e2",viewId); b.textContent="Zweiter Bildschirm"; b.addEventListener("click",fn); ref.parentNode.insertBefore(b,ref);
  }
  barButton("dkView","dkvName",function(){ if(typeof dk!=="undefined"&&dk.open) showDoc(S.project,dk.open) });
  barButton("planView","pvName",function(){
    if(typeof pv==="undefined"||!pv.plan||!pv.plan.blob||!openWin()) return;
    var name=pv.plan.name, r=new FileReader(); r.onload=function(){ fillWin(name,[r.result]) }; r.readAsDataURL(pv.plan.blob);
  });

  /* ---------- Detailspalte ---------- */
  var cur=null, det=document.createElement("aside"); det.id="eDet"; det.setAttribute("aria-label","Details zum Eintrag");
  function inp(label,key,val,type){ return '<label>'+label+'<input type="'+(type||"text")+'" data-ed="'+key+'" value="'+v(val)+'"></label>' }
  function area(label,key,val){ return '<label>'+label+'<textarea rows="3" data-ed="'+key+'">'+v(val)+'</textarea></label>' }
  function sel(label,key,val,list){ return '<label>'+label+'<select data-ed="'+key+'">'+list.map(function(o){ return '<option'+(o===val?" selected":"")+'>'+v(o)+'</option>' }).join("")+'</select></label>' }
  function related(pr,x){
    var nums=[x.ang,x.ab,x.ls].filter(function(n){ return String(n||"").length>=4 });
    return live(pr,"dc").filter(function(d){ return nums.some(function(n){ return ((d.n||"")+" "+(d.pn||"")+" "+(d.nt||"")).indexOf(n)>=0 }) });
  }
  function render(){
    if(!cur) return;
    var pr=cur.pr, k=cur.kind, x=k==="task"?task(pr,cur.id):find(pr,k,cur.id);
    if(!x){ close(); return }
    var title={gr:"Gerät",ae:"Änderung",task:"Aufgabe",dc:"Dokument"}[k];
    var h='<div class="e-head"><b>'+title+'</b><button type="button" class="small" data-ex="close" aria-label="Details schließen">✕</button></div><div style="opacity:.7;margin:0 0 10px">'+v(pr)+'</div>';
    if(k==="gr"){
      var rel=related(pr,x);
      h+=inp("Gerät","n",x.n)+inp("Raum","rm",x.rm)+sel("Status","st",x.st||"geplant",GST)+inp("Liefertermin (nur wenn abweichend vom Raum)","li",x.li,"date")+inp("Hersteller","hs",x.hs)+inp("Typ","typ",x.typ)+inp("Seriennummer","sn",x.sn)+inp("Art.-Nr.","art",x.art)
        +inp("Angebot Nr.","ang",x.ang)+inp("AB-Nr.","ab",x.ab)+inp("Lieferschein Nr.","ls",x.ls)+inp("Anschlüsse","an",x.an)+area("Notiz","nt",x.nt);
      if(rel.length) h+='<div><b>Zugehörige Dokumente</b><div class="e-acts">'+rel.map(function(d){ return '<button type="button" class="small" data-ex="two" data-id="'+v(d.id)+'">'+v(d.n||"Dokument")+'</button>' }).join("")+'</div></div>';
    } else if(k==="ae"){
      h+=area("Was soll geändert werden?","n",x.n)+inp("Raum","rm",x.rm)+inp("Plan (Name, Index)","pl",x.pl)+inp("Grund","bg",x.bg)+inp("Rückmeldung bis","fr",x.fr,"date")+sel("Status","st",x.st||"offen",AST);
    } else if(k==="task"){
      var st=TK_ST.indexOf(x.status)>=0?TK_ST:TK_ST.concat([x.status]);
      h+=area("Was ist zu tun?","was",x.was)+inp("Wer","wer",x.wer)+inp("Bis","bis",x.bis,/^(\d{4}-\d{2}-\d{2})?$/.test(x.bis||"")?"date":"text")+sel("Status","status",x.status,st)+'<div class="e-acts"><button type="button" data-ex="tasks">In „Aufgaben“ öffnen</button></div>';
    } else {
      h+=inp("Name","n",x.n)+sel("Art","k",x.k||"Sonstiges",KINDS.indexOf(x.k)>=0||!x.k?KINDS:KINDS.concat([x.k]))+inp("Stand (Datum oder Index)","sd",x.sd)+area("Notiz","nt",x.nt)
        +'<div class="e-acts"><button type="button" class="primary" data-ex="two" data-id="'+v(x.id)+'">Auf zweitem Bildschirm</button><button type="button" data-ex="docs">Unter „Dokumente“ öffnen</button></div><div data-eprev></div>';
    }
    det.innerHTML=h;
    if(k==="dc") pages(pr,cur.id).then(function(u){ var p=det.querySelector("[data-eprev]"); if(!p||!cur||cur.id!==x.id) return; p.innerHTML=u.length?u.slice(0,3).map(function(s,i){ return '<img class="e-prev" alt="Seite '+(i+1)+'" src="'+s+'">' }).join(""):'<div style="opacity:.7">Kein Anhang auf diesem Gerät.</div>' });
  }
  function mark(){
    var x=document.getElementById("s3X"); if(!x) return;
    var wrap=x.querySelector(".s3-wrap"); if(!wrap) return;
    var sec=A.sel()?A.sel().pr+"|"+A.sel().sec:"";
    if(cur&&cur.sec!==sec){ cur=null }
    if(!cur){ if(det.parentNode) det.parentNode.removeChild(det); wrap.classList.remove("e-three") }
    else { if(det.parentNode!==wrap) wrap.appendChild(det); wrap.classList.add("e-three") }
    [].forEach.call(x.querySelectorAll(".s3-pane .s3-row,.s3-pane .b4-item"),function(r){ var on=!!cur&&!!r.querySelector('[data-id="'+cur.id+'"]'); if(r.classList.contains("e-sel")!==on) r.classList.toggle("e-sel",on) });
  }
  function open(kind,pr,id){ cur={kind:kind,pr:pr,id:id,sec:A.sel()?A.sel().pr+"|"+A.sel().sec:""}; render(); mark(); if(kind==="dc") follow(pr,id) }
  function close(){ cur=null; mark() }
  det.addEventListener("change",function(e){
    var k=e.target.getAttribute("data-ed"); if(!k||!cur) return;
    var val=String(e.target.value||"").trim(), pr=cur.pr;
    if(cur.kind==="task"){ if(k==="was"&&!val) return; var f={}; f[k]=val; tkUpdate(pr,cur.id,f); try{ tkBar() }catch(x){} }
    else { var x=find(pr,cur.kind,cur.id); if(!x||(k==="n"&&!val)) return; x=Object.assign({},x); x[k]=val; pjSet(pr,cur.kind,x) }
    setTimeout(function(){ A.paint() },0);
  });
  det.addEventListener("click",function(e){
    var b=e.target.closest("[data-ex]"); if(!b||!cur) return; var a=b.getAttribute("data-ex"), pr=cur.pr, id=cur.id;
    if(a==="close"){ close(); return }
    if(a==="two"){ showDoc(pr,b.getAttribute("data-id")); return }
    if(S.project!==pr) pickProject(pr);
    if(a==="tasks"){ try{ v6.tk.sel=id; v6.tk.m="list" }catch(x){} document.getElementById("tasksBtn").click() }
    if(a==="docs"){ document.getElementById("dokBtn").click(); setTimeout(function(){ if(typeof dkView==="function") dkView(id) },200) }
  });
  /* Antippen eines Eintrags zeigt ihn in der Spalte; Knöpfe und Auswahlfelder im Eintrag arbeiten wie bisher */
  window.addEventListener("click",function(e){
    var t=e.target&&e.target.closest?e.target:null; if(!t||!t.closest("#s3X .s3-pane")) return;
    var row=t.closest(".s3-main");
    if(row){
      var act=row.getAttribute("data-s3"), id=row.getAttribute("data-id"), pr=row.getAttribute("data-pr"), kind=act==="task"?"task":act==="docs"?"dc":"";
      if(kind&&id&&(kind==="task"?task(pr,id):find(pr,"dc",id))){ e.stopPropagation(); open(kind,pr,id) }
      return;
    }
    var item=t.closest(".b4-item"); if(!item||t.closest("button,select,input,textarea,a,label")) return;
    var s=item.querySelector("select[data-b4st]"), ed=item.querySelector('[data-b4^="edit-"]'), src=s||ed; if(!src) return;
    var k=s?s.getAttribute("data-b4st"):ed.getAttribute("data-b4").slice(5);
    if(k==="gr"||k==="ae"){ e.stopPropagation(); open(k,src.getAttribute("data-pr"),src.getAttribute("data-id")) }
  },true);
  document.addEventListener("keydown",function(e){ if(e.key==="Escape"&&cur&&det.contains(document.activeElement)) close() });

  /* ---------- Ablage-Vorschläge ---------- */
  function isPdf(f){ return /pdf/i.test(f.type||"")||/\.pdf$/i.test(f.name||"") }
  function isEml(f){ return /rfc822/i.test(f.type||"")||/\.eml$/i.test(f.name||"") }
  function pdfText(file){
    return plPdfLoad().then(function(L){ return file.arrayBuffer().then(function(ab){ return L.getDocument({data:ab,isEvalSupported:false,standardFontDataUrl:"pdfjs/standard_fonts/",useSystemFonts:false}).promise }) }).then(function(doc){
      var n=Math.min(doc.numPages,5), out=[], i=1;
      return (function next(){ if(i>n) return out.join("\n"); return doc.getPage(i++).then(function(pg){ return pg.getTextContent() }).then(function(tc){
        var lines=[]; tc.items.forEach(function(x){ var s=String(x.str||"").trim(); if(!s) return; var y=x.transform[5], l=lines.filter(function(q){ return Math.abs(q.y-y)<3 })[0]; if(!l) lines.push(l={y:y,p:[]}); l.p.push(s) });
        lines.sort(function(a,b){ return b.y-a.y }).forEach(function(l){ out.push(l.p.join(" ")) }); return next();
      }) })();
    }).catch(function(){ return "" });
  }
  /* E-Mail (.eml): Betreff, Absender, Textteil und angehängte PDFs */
  function bytes(bin){ var a=new Uint8Array(bin.length); for(var i=0;i<bin.length;i++) a[i]=bin.charCodeAt(i)&255; return a }
  function dec(bin,charset){ try{ return new TextDecoder(charset||"utf-8").decode(bytes(bin)) }catch(e){ return new TextDecoder().decode(bytes(bin)) } }
  function qp(s){ return s.replace(/=\r?\n/g,"").replace(/=([0-9A-Fa-f]{2})/g,function(a,h){ return String.fromCharCode(parseInt(h,16)) }) }
  function words(s){ return String(s||"").replace(/\?=\s+=\?/g,"?==?").replace(/=\?([^?]+)\?([BbQq])\?([^?]*)\?=/g,function(a,cs,m,t){ try{ return dec(m.toUpperCase()==="B"?atob(t):qp(t.replace(/_/g," ")),cs) }catch(e){ return a } }) }
  function part(raw,out,depth){
    var i=raw.search(/\r?\n\r?\n/); if(i<0) return;
    var head=raw.slice(0,i).replace(/\r?\n[ \t]+/g," "), body=raw.slice(i).replace(/^\r?\n\r?\n/,"");
    function h(n){ var m=new RegExp("^"+n+":\\s*(.*)$","im").exec(head); return m?m[1].trim():"" }
    if(!depth){ out.subject=words(dec(h("Subject"),"utf-8")); out.from=words(h("From")) }
    var ct=h("Content-Type")||"text/plain", enc=h("Content-Transfer-Encoding").toLowerCase(), disp=h("Content-Disposition");
    var bd=/boundary="?([^";]+)"?/i.exec(ct);
    if(/^multipart\//i.test(ct)&&bd&&depth<5){ body.split("--"+bd[1]).slice(1).forEach(function(p){ if(!/^--/.test(p)) part(p.replace(/^\r?\n/,""),out,depth+1) }); return }
    var bin; try{ bin=enc==="base64"?atob(body.replace(/[^A-Za-z0-9+\/=]/g,"")):enc==="quoted-printable"?qp(body):body }catch(e){ return }
    var fn=/(?:file)?name="?([^";]+)"?/i.exec(disp+";"+ct), name=fn?words(fn[1]):"";
    if(/application\/pdf/i.test(ct)||/\.pdf$/i.test(name)){ out.files.push(new File([bytes(bin)],name||"Anhang.pdf",{type:"application/pdf"})); return }
    var cs=(/charset="?([^";\s]+)/i.exec(ct)||[])[1];
    if(/^text\/plain/i.test(ct)&&!out.text) out.text=dec(bin,cs);
    else if(/^text\/html/i.test(ct)&&!out.html){ var d=new DOMParser().parseFromString(dec(bin,cs).replace(/<(br|\/p|\/div|\/tr)\b[^>]*>/gi,"$&\n"),"text/html"); [].forEach.call(d.querySelectorAll("style,script"),function(n){ n.remove() }); out.html=(d.body||{}).textContent||"" }
  }
  function eml(file){
    return file.arrayBuffer().then(function(ab){ var u=new Uint8Array(ab), s="", i; for(i=0;i<u.length;i+=32768) s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));
      var o={subject:"",from:"",text:"",html:"",files:[]}; part(s,o,0); o.text=(o.text||o.html).replace(/\n{3,}/g,"\n\n").trim(); return o });
  }
  function words4(s){ return String(s||"").toLowerCase().split(/[^a-zäöüß0-9]+/).filter(function(w){ return w.length>=4&&!/^(projekt|praxis|zahnarzt|zahnärzte|gmbh|straße|strasse|zimmer|apps)$/.test(w) }) }
  function guessProject(text){
    var t=" "+text.toLowerCase()+" ", best="", score=0, tie=false;
    A.projects().forEach(function(pr){
      var s=0, kd={}; try{ kd=pjGet(pr).kd||{} }catch(e){}
      words4(pr).forEach(function(w){ if(t.indexOf(w)>=0) s+=3 }); words4(kd.k).forEach(function(w){ if(t.indexOf(w)>=0) s+=3 });
      var street=String(kd.s||"").toLowerCase().trim(); if(street.length>5&&t.indexOf(street)>=0) s+=5;
      live(pr,"gr").forEach(function(g){ [g.sn,g.ab,g.ang,g.ls].forEach(function(n){ n=String(n||"").toLowerCase(); if(n.length>=6&&t.indexOf(n)>=0) s+=8 }) });
      if(s>score){ best=pr; score=s; tie=false } else if(s&&s===score) tie=true;
    });
    return tie?"":best;
  }
  function guessKind(name,text){
    var s=name+"\n"+text.slice(0,1500);
    if(/auftragsbest/i.test(s)) return "Auftragsbestätigung";
    if(/lieferschein/i.test(s)) return "Lieferschein";
    if(/angebot/i.test(s)) return "Angebot";
    if(/grundriss|installationsplan|werkplan|entwurfsplan/i.test(s)||/plan/i.test(name)) return "Plan";
    return "Sonstiges";
  }
  /* Auftrags-, Angebots- oder Lieferscheinnummer: damit findet das Gerät später sein Dokument */
  function guessNumber(text){ var m=/(?:auftragsbest[aä]tigung|auftrags?|angebots?|lieferschein)[\s-]*(?:nr\.?|nummer)?\s*[:.#]?\s*(\d{5,})/i.exec(text); return m?m[1]:"" }
  function guessDates(text){
    var out=[], seen={}, today=isoToday();
    text.split(/\n/).forEach(function(line){
      var m, re=/\b(\d{1,2})\.(\d{1,2})\.(\d{4}|\d{2})\b/g, kw=/(liefer|anliefer|montage|abnahme|besprechung|begehung|termin)\w*/i.exec(line); if(!kw) return;
      while((m=re.exec(line))){
        var y=+m[3]<100?2000+ +m[3]:+m[3], d=new Date(y,+m[2]-1,+m[1]); if(d.getMonth()!==+m[2]-1||d.getDate()!==+m[1]) continue;
        var iso=y+"-"+pad(+m[2])+"-"+pad(+m[1]), k=kw[1].toLowerCase(), label=/liefer/.test(k)?"Anlieferung":k==="montage"?"Montage":k==="abnahme"?"Abnahme":k==="besprechung"||k==="begehung"?"Besprechung":"Termin";
        if(iso<today||seen[iso+label]) continue; seen[iso+label]=1; out.push({d:iso,label:label,line:line.trim().slice(0,90)});
      }
    });
    return out.slice(0,6);
  }

  var queue=[], busy=false, dlg=null;
  function next(){
    if(busy) return; var job=queue.shift(); if(!job) return; busy=true;
    var file=job.file, mail=isEml(file);
    toast("„"+file.name+"“ wird gelesen …");
    (mail?eml(file):pdfText(file).then(function(t){ return {text:t,files:[file]} })).then(function(m){
      var all=[file.name,m.subject,m.from,m.text].filter(Boolean).join("\n");
      var first=mail&&m.files.length?m.files[0]:null;
      ask(job,m,{pr:job.pr||guessProject(all),kind:guessKind(first?first.name:file.name,all),name:(mail?(m.subject||file.name):file.name).replace(/\.(pdf|eml)$/i,"").slice(0,120),dates:guessDates(all),mail:mail,nr:guessNumber(all)});
    }).catch(function(){ toast("„"+file.name+"“ konnte nicht gelesen werden."); busy=false; next() });
  }
  function ask(job,m,g){
    if(!dlg){ dlg=document.createElement("dialog"); dlg.id="eAbl"; document.body.appendChild(dlg); dlg.addEventListener("close",function(){ busy=false; next() }) }
    var list=A.projects();
    dlg.innerHTML='<form method="dialog"><h2 style="margin:0 0 4px">Ablegen</h2><div style="opacity:.7;margin:0 0 10px;overflow-wrap:anywhere">'+v(job.file.name)+'</div>'
      +'<label>Projekt'+(g.pr&&!job.pr?" (Vorschlag)":"")+'<select name="pr"><option value="">– bitte wählen –</option>'+list.map(function(p){ return '<option'+(p===g.pr?" selected":"")+'>'+v(p)+'</option>' }).join("")+'</select></label>'
      +'<label>Name<input name="n" maxlength="120" value="'+v(g.name)+'"></label>'
      +(m.files.length?'<label>Art<select name="k">'+KINDS.map(function(k){ return '<option'+(k===g.kind?" selected":"")+'>'+k+'</option>' }).join("")+'</select></label>':"")
      +(g.mail?(m.files.length?'<div style="margin:0 0 6px"><b>PDF-Anhänge</b></div>'+m.files.map(function(f,i){ return '<label class="e-ck"><input type="checkbox" name="att" value="'+i+'" checked><span>'+v(f.name)+'</span></label>' }).join(""):"")
        +'<label class="e-ck"><input type="checkbox" name="note" checked><span>E-Mail-Text als Notiz ablegen</span></label><label class="e-ck"><input type="checkbox" name="task"><span>Aufgabe „'+v(g.name)+'“ anlegen</span></label>':"")
      +(g.dates.length?'<div style="margin:8px 0 4px"><b>Termine eintragen?</b></div>'+g.dates.map(function(d,i){ return '<label class="e-ck"><input type="checkbox" name="date" value="'+i+'"><span>'+d.label+" "+d.d.split("-").reverse().join(".")+'<br><small style="opacity:.7">'+v(d.line)+'</small></span></label>' }).join(""):"")
      +'<div data-egl></div>'
      +'<div style="display:flex;gap:8px;margin-top:12px"><button type="button" class="primary" data-eok>Ablegen</button><button type="button" data-ecancel>Abbrechen</button></div></form>';
    /* Auftragsbestätigung: gleich fragen, welche Geräte damit bestätigt sind. Vorangekreuzt ist, was im Text vorkommt. */
    function geraete(){
      var f=dlg.querySelector("form"), box=f.querySelector("[data-egl]"), pr=f.pr.value, k=f.k?f.k.value:g.kind;
      var l=pr&&k==="Auftragsbestätigung"?live(pr,"gr").filter(function(x){ return !x.st||x.st==="geplant"||x.st==="bestellt" }):[];
      if(!l.length){ box.innerHTML=""; return }
      var text=[m.subject,m.text,job.file.name].join(" ").toLowerCase().replace(/\s+/g," ");
      box.innerHTML='<div style="margin:10px 0 4px"><b>Welche Geräte sind damit bestätigt?</b></div>'
        +(l.length>1?'<label class="e-ck"><input type="checkbox" data-eall><span><b>Alle</b></span></label>':"")
        +l.map(function(x){ var hit=[x.n,x.sn,x.ang].some(function(n){ n=String(n||"").trim().toLowerCase(); return n.length>=3&&text.indexOf(n)>=0 });
          return '<label class="e-ck"><input type="checkbox" name="gr" value="'+v(x.id)+'"'+(hit?" checked":"")+'><span>'+v(x.n)+'<br><small style="opacity:.7">'+v([x.rm,x.hs,x.st||"geplant"].filter(Boolean).join(" · "))+'</small></span></label>' }).join("");
      var all=box.querySelector("[data-eall]"); if(all) all.onchange=function(){ [].forEach.call(box.querySelectorAll("[name=gr]"),function(c){ c.checked=all.checked }) };
    }
    [].forEach.call(dlg.querySelectorAll("select"),function(s){ s.onchange=geraete }); geraete();
    dlg.querySelector("[data-ecancel]").onclick=function(){ dlg.close() };
    dlg.querySelector("[data-eok]").onclick=function(){
      var f=dlg.querySelector("form"), pr=f.pr.value; if(!pr){ toast("Bitte ein Projekt wählen."); return }
      var q=function(s){ return [].map.call(f.querySelectorAll(s),function(x){ return +x.value }) };
      var name=f.n.value.trim()||g.name, kind=f.k?f.k.value:"";
      var best=[].map.call(f.querySelectorAll("[name=gr]:checked"),function(x){ return x.value });
      var docs=g.mail?q('[name=att]:checked').map(function(i){ return {file:m.files[i],n:m.files[i].name.replace(/\.pdf$/i,"")} }):[{file:job.file,n:name}];
      q('[name=date]:checked').forEach(function(i){ var d=g.dates[i]; k2Save({t:d.label+": "+name,d:d.d,s:"",e:"",ad:true,c:"gruen",loc:"",pr:pr,nt:"aus "+job.file.name}) });
      if(g.mail&&f.note.checked){
        var now=Date.now(), note={id:"n"+now.toString(36)+Math.random().toString(36).slice(2,6),project:pr,time:now,title:name.slice(0,60),folder:"",pages:[noteBlank()],rev:1,ready:false,edited:true,up:{},fail:null,loc:"",photoId:"",photoUrl:"",tpl:"",tplText:"",deleted:false,text:((m.from?"Von: "+m.from+"\n":"")+name+"\n\n"+m.text).slice(0,4000)};
        S.notes.push(note); saveNote(note); try{ renderNotes() }catch(e){}
      }
      if(g.mail&&f.task.checked) tkAdd(pr,{was:name,src:"app"});
      dlg.close(); if(S.project!==pr) pickProject(pr);
      docs.reduce(function(ch,d){ return ch.then(function(){
        if(S.project!==pr) pickProject(pr);
        var before={}; live(pr,"dc").forEach(function(x){ before[x.id]=1 });
        return Promise.resolve(dkUpload(d.file)).then(function(){ var it=live(pr,"dc").filter(function(x){ return !before[x.id] })[0]; if(it){ it=Object.assign({},it,{n:d.n.slice(0,120),k:kind||it.k},g.nr?{nt:"Nr. "+g.nr}:{}); pjSet(pr,"dc",it) } });
      }) },Promise.resolve()).then(function(){
        var n=0; live(pr,"gr").forEach(function(x){ if(best.indexOf(x.id)<0) return; pjSet(pr,"gr",Object.assign({},x,{st:"bestätigt"},g.nr&&!x.ab?{ab:g.nr}:{})); n++ });
        toast("In „"+pr+"“ abgelegt."+(n?" "+n+(n===1?" Gerät":" Geräte")+" bestätigt.":"")); A.paint() });
    };
    dlg.showModal();
  }
  /* gibt true zurück, wenn die Vorschläge übernehmen (nur PDF und .eml) */
  window.eAblage=function(files,pr){
    files=[].slice.call(files||[]);
    if(files.some(function(f){ return /\.msg$/i.test(f.name||"") })){ toast("Outlook-Dateien (.msg) kann BauLog nicht lesen. Bitte die E-Mail als .eml speichern oder den Anhang hineinziehen."); if(files.every(function(f){ return /\.msg$/i.test(f.name||"") })) return true }
    var ok=files.filter(function(f){ return isPdf(f)||isEml(f) }); if(!ok.length) return false;
    var rest=files.length-ok.length; if(rest) toast(rest+" Datei(en) übersprungen: hier nur PDF und E-Mail.");
    ok.forEach(function(f){ queue.push({file:f,pr:pr||""}) }); next(); return true;
  };

  /* Knopf auf „Heute“ (für iPad und Handy ohne Ziehen) */
  var pick=document.createElement("input"); pick.type="file"; pick.accept=".pdf,.eml,application/pdf,message/rfc822"; pick.multiple=true; pick.hidden=true; pick.id="ePick"; document.body.appendChild(pick);
  pick.addEventListener("change",function(){ if(pick.files.length) window.eAblage(pick.files,""); pick.value="" });
  function addButton(){
    var x=document.getElementById("s3X"); if(!x) return;
    var t=x.querySelector('.s3-pane .s3-bar [data-b4="neu"][data-type="task"]'); if(!t||t.parentNode.querySelector("[data-eabl]")) return;
    var b=document.createElement("button"); b.type="button"; b.setAttribute("data-eabl",""); b.textContent="PDF / E-Mail ablegen"; b.onclick=function(){ pick.click() }; t.parentNode.appendChild(b);
  }
  setInterval(function(){ if(!document.hidden){ addButton(); mark() } },500);
  var sv=document.getElementById("startView"); if(sv) new MutationObserver(function(){ addButton(); mark() }).observe(sv,{childList:true,subtree:true});
})();
