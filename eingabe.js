"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 8.7: IT-Bereich übersichtlich zum Eintragen (IT & Netz, Geräte & IP, Röntgen, CAD/CAM), kürzeres Terminformular,
   Geräte aus einem PDF wählen. Gespeichert wird in denselben Feldern wie bisher; Report und Word-Formulare bleiben unverändert. */
(function(){
  var css=document.createElement("style");
  css.textContent='.e-card{border:1px solid var(--line,#d5dee9);border-radius:10px;margin:0 0 8px;background:var(--surface,#fff)}'
    +'.e-card>summary{padding:12px;cursor:pointer;font-weight:700;display:flex;justify-content:space-between;gap:8px}.e-card>summary span+span{font-weight:400;opacity:.75;white-space:nowrap}'
    +'.e-card.e-req>summary{color:#9a2a22}.e-card.e-req.e-full>summary{color:inherit}.e-in{padding:0 12px 10px}.e-hint{font-size:14px;opacity:.7;margin:0 0 8px}'
    +'.e-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(230px,100%),1fr));gap:12px 10px}.e-f{min-width:0}.e-f.e-wide{grid-column:1/-1}.e-f>span{display:block;font-size:14px;margin:0 0 3px}'
    +'.e-card input[type=text],.e-card input[type=tel],.e-card input[type=email],.e-card input[type=date],.e-card select,.e-card textarea,.e-add input{width:100%;box-sizing:border-box;min-height:44px;font:inherit;padding:6px 10px;border:1px solid var(--line,#d5dee9);border-radius:8px;background:var(--surface,#fff);color:inherit}'
    +'.e-seg{display:flex;flex-wrap:wrap;gap:6px}.e-seg button,.e-chip{min-height:44px;min-width:56px;width:auto;padding:4px 12px;font:inherit;border:1px solid var(--line,#d5dee9);border-radius:8px;background:var(--surface,#fff);color:inherit;cursor:pointer}'
    +'.e-seg button[aria-pressed=true]{background:#1e2a3a;border-color:#1e2a3a;color:#fff}'
    +'.e-row{border-top:1px solid rgba(128,128,128,.2);padding:6px 0;display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center}.e-row>.e-name{flex:1 1 220px;min-width:0}'
    +'.e-row>label.e-name{display:flex;gap:12px;align-items:center;min-height:44px;cursor:pointer}.e-row input[type=checkbox]{width:22px;height:22px;flex:none;margin:0}'
    +'.e-more>summary{cursor:pointer;min-height:44px;line-height:44px;font-size:14px;opacity:.7;max-width:320px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.e-more[open]{flex-basis:100%}.e-more[open]>summary{max-width:none}'
    +'.e-sub{font-weight:700;font-size:14px;margin:10px 0 2px}.e-dev>summary{justify-content:flex-start}.e-dev>summary span+span{margin-left:auto}.e-bad{color:#B3261E!important;opacity:1!important}'
    +'.e-add{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px}';
  document.head.appendChild(css);
  var openSet={}, onlyEmpty=false;
  function keep(key,def){ return openSet[key]===undefined?def:openSet[key] }

  if(typeof itSecHtml==="function"&&typeof IT_SPEC==="object"){
    /* ---------- ein Feld ---------- */
    var chips=function(k,opts,label){
      var v=itV(k);
      return '<div class="e-seg" role="group" aria-label="'+esc(label)+'">'+opts.filter(Boolean).map(function(o){ return '<button type="button" data-ek="'+esc(k)+'" data-v="'+esc(o)+'" aria-pressed="'+(v===o)+'">'+esc(o)+'</button>' }).join("")+'</div>';
    };
    var isChips=function(f){ return f.t==="sel"&&f.o&&f.o.filter(Boolean).length<=4 };
    var field=function(f){
      if(f.t==="chk") return "";
      var wide=f.t==="area"||isChips(f)&&f.o.filter(Boolean).join("").length>24;
      return '<div class="e-f'+(wide?" e-wide":"")+'" data-has="'+(itV(f.k)?1:0)+'"><span>'+esc(f.l)+(f.req?' <b class="itreq">*</b>':'')+'</span>'+(isChips(f)?chips(f.k,f.o,f.l):itInput(f.k,f))+'</div>';
    };
    var check=function(c,l){
      var w=itV(c+".w"), b=itV(c+".b"), info=[w,b&&"bis "+b.split("-").reverse().join(".")].filter(Boolean).join(" · ");
      return '<div class="e-row" data-has="'+(itV(c+".d")?1:0)+'"><label class="e-name"><input type="checkbox" data-itf="'+c+'.d"'+(itV(c+".d")?" checked":"")+'><span>'+esc(l)+'</span></label><details class="e-more"><summary>'+esc(info||"wer / bis")+'</summary><div class="e-grid"><input type="text" data-itf="'+c+'.w" value="'+esc(w)+'" placeholder="wer" aria-label="wer" maxlength="60"><input type="date" data-itf="'+c+'.b" value="'+esc(b)+'" aria-label="bis"></div></details></div>';
    };
    /* ---------- eine Zeile (Geräte, Prüfpunkte): das Wichtige sichtbar, der Rest zum Aufklappen ---------- */
    var line=function(f,cols){
      var front="", rest=[], filled=cols.some(function(c){ return itV(f.k+"."+c[0]) });
      cols.forEach(function(c){
        var k=f.k+"."+c[0], label=f.l+" "+c[1];
        if(c[2]==="chk") front+='<label class="chk" style="display:flex;gap:8px;align-items:center;min-height:44px"><input type="checkbox" data-itf="'+k+'" aria-label="'+esc(label)+'"'+(itV(k)?" checked":"")+'><span>'+esc(c[1])+'</span></label>';
        else if(c[2]==="sel") front+=chips(k,c[3],label);
        else rest.push(c);
      });
      var sum=rest.map(function(c){ var v=itV(f.k+"."+c[0]); return v&&c[2]==="date"?v.split("-").reverse().join("."):v }).filter(Boolean).join(" · ");
      var more=rest.length?'<details class="e-more"><summary>'+esc(sum||"Angaben")+'</summary><div class="e-grid">'+rest.map(function(c){ var k=f.k+"."+c[0]; return '<div class="e-f"><span>'+esc(c[1])+'</span>'+itInput(k,{l:f.l+" "+c[1],t:c[2]})+'</div>' }).join("")+'</div></details>':"";
      return '<div class="e-row" data-has="'+(filled?1:0)+'"><div class="e-name">'+esc(f.l)+(f.ref?'<div class="e-hint" style="margin:0">'+esc(f.ref)+'</div>':'')+'</div>'+front+more+'</div>';
    };
    var keysOf=function(f,b){
      if(f.c) return [f.c+".d"];
      var cols=b.rows?IT_ROWCOLS[b.rows]:b.pc?IT_ROWCOLS.pc:null;
      return cols?cols.map(function(c){ return f.k+"."+c[0] }):[f.k];
    };
    var card=function(key,title,fields,b,body,def,cls){
      var n=0; fields.forEach(function(f){ if(keysOf(f,b).some(function(k){ return itV(k) })) n++ });
      var count=fields.map(function(f){ return keysOf(f,b).join(",") }).join(";");
      return '<details class="e-card'+(cls?" "+cls+(n===fields.length?" e-full":""):"")+'" data-ekey="'+key+'"'+(keep(key,def)?" open":"")+'><summary><span>'+esc(title)+'</span><span data-count="'+esc(count)+'">'+n+' von '+fields.length+'</span></summary><div class="e-in">'+body+'</div></details>';
    };
    var blockBody=function(b){
      var hint=b.hint?'<div class="e-hint">'+esc(b.hint)+'</div>':"", cols=b.rows?IT_ROWCOLS[b.rows]:b.pc?IT_ROWCOLS.pc:null;
      if(cols) return hint+b.r.map(function(f){ return line(f,cols) }).join("");
      if(b.r[0].c){
        var group="";
        return hint+b.r.map(function(f){ var m=/^([^:]+): (.*)$/.exec(f.l), g=m?m[1]:"", head=g&&g!==group?'<div class="e-sub">'+esc(g)+'</div>':""; group=g; return head+check(f.c,m?m[2]:f.l) }).join("");
      }
      var tick=b.r.filter(function(f){ return f.t==="chk" });
      return hint+(tick.length?'<div class="e-seg" style="margin:0 0 12px">'+tick.map(function(f){ return '<button type="button" data-ek="'+f.k+'" data-v="1" aria-pressed="'+(itV(f.k)==="1")+'">'+esc(f.l)+'</button>' }).join("")+'</div>':"")
        +'<div class="e-grid">'+b.r.map(field).join("")+'</div>';
    };
    var oSec=itSecHtml;
    window.itSecHtml=itSecHtml=function(pr,s){
      if(s==="ck") return oSec.apply(this,arguments);
      var req=[]; IT_SPEC[s].forEach(function(b){ if(!b.rows&&!b.pc) b.r.forEach(function(f){ if(f.req) req.push(f) }) });
      var h='<div class="e-add" style="margin-top:8px"><button type="button" class="e-chip" data-e="empty" aria-pressed="'+onlyEmpty+'">'+(onlyEmpty?"Alles anzeigen":"Nur Fehlendes anzeigen")+'</button></div>';
      if(req.length) h+=card(s+".req","Das Wichtigste",req,{},'<div class="e-grid">'+req.map(field).join("")+'</div>',true,"e-req");
      IT_SPEC[s].forEach(function(b,i){
        var fields=b.r.filter(function(f){ return b.rows||b.pc||!f.req }); if(!fields.length) return;
        h+=card(s+"."+i,b.h,fields,b,blockBody({h:b.h,hint:b.hint,rows:b.rows,pc:b.pc,r:fields}),!req.length&&i===0);
      });
      if(s==="it") h+='<details class="e-card" data-ekey="it.ref"'+(keep("it.ref",false)?" open":"")+'><summary><span>Herstellerangaben und Ports</span></summary><div class="e-in"><p class="help">'+esc(IT_REF_NET)+'</p><p class="help">'+esc(IT_REF_PORT)+'</p></div></details>';
      return h;
    };

    /* ---------- Geräte & IP ---------- */
    var QUICK=["Router","Switch","Access Point","NAS / Server","CAD-PC","Röntgen-PC","Drucker"];
    var newId="";
    var addDev=function(name,room){
      var id=Date.now().toString(36)+Math.random().toString(36).slice(2,5);
      itSet("dev."+id,"1"); if(name) itSet("dev."+id+".n",name); if(room) itSet("dev."+id+".r",room); newId=id; openSet["dev."+id]=true;
    };
    var fromProject=function(pr){
      var have={}; itDevs().forEach(function(d){ var k=(itV("dev."+d.id+".n")+"|"+itV("dev."+d.id+".r")).toLowerCase(); have[k]=(have[k]||0)+1 });
      var list=[]; try{ list=pjLive(pjGet(pr),"gr") }catch(e){}
      return list.filter(function(g){ var k=(String(g.n||"").slice(0,60)+"|"+String(g.rm||"").slice(0,60)).toLowerCase(); if(have[k]){ have[k]--; return false } return !!g.n });
    };
    var pick=[];
    window.itDevHtml=itDevHtml=function(){
      var l=itDevs(), ips={}; l.forEach(function(d){ var ip=itV("dev."+d.id+".ip").trim(); if(ip) ips[ip]=(ips[ip]||0)+1 });
      var gw=/^(\d{1,3}\.\d{1,3}\.\d{1,3}\.)\d{1,3}$/.exec(itV("it.gw").trim()), pre=gw?gw[1]+"…":"z. B. 192.168.1.20";
      pick=fromProject(it.pr);
      var h='<div class="e-hint" style="margin:10px 0 6px">Antippen fügt ein Gerät hinzu. Keine Passwörter eintragen.</div><div class="e-add">'+QUICK.map(function(n){ return '<button type="button" class="e-chip" data-e="quick" data-v="'+esc(n)+'">+ '+esc(n)+'</button>' }).join("")+'<button type="button" class="e-chip" data-it="devAdd">+ Anderes Gerät</button></div>';
      if(pick.length) h+='<details class="e-card" data-ekey="pick"'+(keep("pick",false)?" open":"")+'><summary><span>Aus der Geräteliste des Projekts übernehmen</span><span>'+pick.length+'</span></summary><div class="e-in">'+pick.map(function(g,i){ return '<div class="e-row"><label class="e-name"><input type="checkbox" data-epick="'+i+'"><span>'+esc(g.n)+(g.rm?" · "+esc(g.rm):"")+'</span></label></div>' }).join("")+'<button type="button" class="primary" data-e="take">Markierte übernehmen</button></div></details>';
      h+='<datalist id="itDevNames">'+IT_DEVS.map(function(x){return '<option value="'+esc(x)+'">'}).join("")+'</datalist>';
      h+=l.map(function(d){
        var id=d.id, g=function(c){ return itV("dev."+id+"."+c) }, ip=g("ip"), t=ip.trim(), bad=!itIpOk(ip)||(t&&ips[t]>1);
        var inp=function(c,label,extra){ return '<div class="e-f"><span>'+label+'</span><input type="text" data-itf="dev.'+id+'.'+c+'" value="'+esc(g(c))+'" aria-label="'+label+'" maxlength="60"'+(extra||"")+'></div>' };
        return '<details class="e-card e-dev itdev" data-id="'+id+'" data-ekey="dev.'+id+'"'+(keep("dev."+id,!g("n"))?" open":"")+'><summary><span data-dn>'+esc(g("n")||"Neues Gerät")+(g("r")?" · "+esc(g("r")):"")+'</span><span data-dip class="'+(bad?"e-bad":"")+'">'+esc(t||"ohne IP")+(bad?(itIpOk(ip)?" (doppelt)":" (ungültig)"):"")+'</span></summary><div class="e-in"><div class="e-grid">'
          +inp("n","Gerät",' list="itDevNames"')+inp("r","Raum")+inp("ip","IP-Adresse",' inputmode="decimal" placeholder="'+pre+'"')
          +'<div class="e-f"><span>Vergabe</span>'+chips("dev."+id+".md",["DHCP","DHCP-Reservierung","statisch"],"Vergabe")+'</div>'
          +inp("h","Hostname")+inp("mac","MAC-Adresse")+inp("po","Dose / Switch-Port")
          +'</div><div style="margin-top:10px;text-align:right"><button type="button" class="small danger" data-it="devDel">✕</button></div></div></details>';
      }).join("")||'<div class="empty">Noch kein Gerät eingetragen.</div>';
      if(newId){ var want=newId; newId=""; setTimeout(function(){ var e=document.querySelector('.itdev[data-id="'+want+'"]'); if(!e) return; e.scrollIntoView({block:"nearest"}); var i=e.querySelector('input[data-itf$=".'+(itV("dev."+want+".n")?"ip":"n")+'"]'); if(i) i.focus() },60) }
      return h;
    };

    /* ---------- Bedienung ---------- */
    var body=document.getElementById("pjBody");
    var filter=function(){
      if(!body) return;
      [].forEach.call(body.querySelectorAll(".e-card .e-f[data-has],.e-card .e-row[data-has]"),function(x){ x.hidden=onlyEmpty&&x.getAttribute("data-has")==="1" });
      [].forEach.call(body.querySelectorAll(".e-card:not(.e-dev)"),function(c){ var a=c.querySelectorAll("[data-has]"); c.hidden=onlyEmpty&&a.length>0&&![].some.call(a,function(x){ return !x.hidden }) });
    };
    var recount=function(){
      [].forEach.call(body.querySelectorAll("[data-count]"),function(s){
        var parts=s.getAttribute("data-count").split(";"), n=parts.filter(function(p){ return p.split(",").some(function(k){ return itV(k) }) }).length;
        s.textContent=n+" von "+parts.length; var c=s.closest(".e-req"); if(c) c.classList.toggle("e-full",n===parts.length);
      });
      var hd=$("itHeadW"), a=document.activeElement; if(hd&&!(a&&hd.contains(a))){ var o=hd.querySelector("details"), was=o&&o.open; hd.innerHTML=itHeadIn(); if(was&&hd.querySelector("details")) hd.querySelector("details").open=true }
    };
    body.addEventListener("toggle",function(e){ var k=e.target.getAttribute&&e.target.getAttribute("data-ekey"); if(k) openSet[k]=e.target.open },true);
    body.addEventListener("change",function(e){ if(pj.tab==="it"&&it.kv&&e.target.getAttribute("data-itf")) setTimeout(recount,0) });
    body.addEventListener("input",function(e){
      if(pj.tab!=="it") return; var d=e.target.closest(".itdev"); if(!d) return;
      var id=d.getAttribute("data-id"), g=function(c){ return itV("dev."+id+"."+c) };
      d.querySelector("[data-dn]").textContent=(g("n")||"Neues Gerät")+(g("r")?" · "+g("r"):"");
      var t=g("ip").trim(), twice=t&&itDevs().filter(function(x){ return itV("dev."+x.id+".ip").trim()===t }).length>1, bad=!itIpOk(t)||twice, out=d.querySelector("[data-dip]");
      out.textContent=(t||"ohne IP")+(bad?(itIpOk(t)?" (doppelt)":" (ungültig)"):""); out.className=bad?"e-bad":"";
    });
    body.addEventListener("click",function(e){
      if(pj.tab!=="it") return;
      if(e.target.closest('[data-it="devAdd"]')){ setTimeout(function(){ var l=itDevs(); if(!l.length) return; var id=l[l.length-1].id; openSet["dev."+id]=true; var x=body.querySelector('.itdev[data-id="'+id+'"]'); if(x){ x.open=true; var i=x.querySelector("input"); if(i) i.focus() } },0); return }
      var c=e.target.closest("[data-ek]");
      if(c&&it.kv){
        var k=c.getAttribute("data-ek"), v=c.getAttribute("data-v"), on=itV(k)!==v; itSet(k,on?v:"");
        [].forEach.call(c.parentNode.querySelectorAll('[data-ek="'+k+'"]'),function(b){ b.setAttribute("aria-pressed",String(on&&b===c)) });
        var row=c.closest("[data-has]"); if(row) row.setAttribute("data-has",on?"1":"0");
        recount(); return;
      }
      var a=e.target.closest("[data-e]"); if(!a) return; var act=a.getAttribute("data-e");
      if(act==="empty"){ onlyEmpty=!onlyEmpty; pjRender(); return }
      if(!itOn(S.project)) return;
      if(act==="quick"){ addDev(a.getAttribute("data-v")); pjRender(); return }
      if(act==="take"){
        var sel=body.querySelectorAll("[data-epick]:checked"); if(!sel.length){ toast("Bitte zuerst Geräte ankreuzen."); return }
        [].forEach.call(sel,function(x){ var g=pick[+x.getAttribute("data-epick")]; if(g){ addDev(String(g.n).slice(0,60),String(g.rm||"").slice(0,60)); openSet["dev."+newId]=false } });
        newId=""; openSet.pick=false; toast(sel.length+(sel.length===1?" Gerät":" Geräte")+" übernommen."); pjRender();
      }
    });
    new MutationObserver(function(){ if(pj.tab==="it"&&onlyEmpty) filter() }).observe(body,{childList:true});
  }

  /* ---------- Terminformular: seltene Angaben unter „Mehr Angaben“ ---------- */
  var modal=document.getElementById("schEdit");
  if(modal){
    var rows=["schERowM","schERowSI","schERowPre","schERowPr"].map(function(i){ return document.getElementById(i) }).filter(Boolean);
    if(rows.length){
      var det=document.createElement("details"), sum=document.createElement("summary"); det.id="eSchMore"; sum.textContent="Mehr Angaben (Vorgänger, Soll-Ist, Stunden, Fortschritt)"; sum.style.cssText="min-height:44px;line-height:44px;cursor:pointer";
      det.appendChild(sum); rows[0].parentNode.insertBefore(det,rows[0]); rows.forEach(function(r){ det.appendChild(r) });
      new MutationObserver(function(){
        if(modal.hidden) return;
        det.open=!!(modal.querySelector("#schEPre input:checked")||["schEAs","schEAe","schEHp","schEHi"].some(function(i){ return (document.getElementById(i)||{}).value }));
        det.hidden=rows.every(function(r){ return r.hidden });
      }).observe(modal,{attributes:true,attributeFilter:["hidden"]});
    }
  }

  /* ---------- Geräte aus einem PDF wählen (Auftragsbestätigung, Angebot, Lieferschein) ---------- */
  function pdfLines(file){
    return plPdfLoad().then(function(L){ return file.arrayBuffer().then(function(ab){ return L.getDocument({data:ab,isEvalSupported:false,standardFontDataUrl:"pdfjs/standard_fonts/",useSystemFonts:false}).promise }) }).then(function(doc){
      var n=Math.min(doc.numPages,20), out=[], i=1;
      return (function next(){ if(i>n) return out; return doc.getPage(i++).then(function(pg){ return pg.getTextContent() }).then(function(tc){
        var lines=[]; tc.items.forEach(function(x){ var s=String(x.str||"").trim(); if(!s) return; var y=x.transform[5], l=lines.filter(function(q){ return Math.abs(q.y-y)<3 })[0]; if(!l) lines.push(l={y:y,p:[]}); l.p.push({x:x.transform[4],s:s}) });
        lines.sort(function(a,b){ return b.y-a.y }).forEach(function(l){ out.push(l.p.sort(function(a,b){ return a.x-b.x }).map(function(q){ return q.s }).join(" ").replace(/\s+/g," ")) });
        return next();
      }) })();
    });
  }
  /* nur Vorschlag: führende Position/Menge und Preise weg, Artikel- und Seriennummer in eigene Spalten */
  function guess(line){
    var sn="", art="", s=line;
    s=s.replace(/\b(?:S\/N|SN|Serien-?(?:nummer|nr\.?))\s*[:.]?\s*([A-Z0-9][A-Z0-9\-\/]{3,})/i,function(a,b){ sn=b; return "" });
    s=s.replace(/(?:€|EUR)?\s*-?\d{1,3}(?:\.\d{3})*,\d{2}\s*(?:€|EUR)?/g," ").replace(/^\s*(?:\d{1,3}[.)]?\s+){0,2}(?:(?:x|Stk\.?|Stück|ST)\s+)?/i,"");
    s=s.replace(/\b(\d{6,9})\b/,function(a){ art=a; return "" });
    return {n:s.replace(/\s+/g," ").trim().slice(0,120),art:art,sn:sn};
  }
  function addPdfButton(dlg){
    var ta=dlg.querySelector("textarea"); if(!ta||dlg.querySelector("[data-epdf]")) return;
    var box=document.createElement("div"); box.style.cssText="margin:0 0 8px";
    box.innerHTML='<label style="display:block">Oder aus einem PDF wählen (Angebot, Auftragsbestätigung, Lieferschein)<input type="file" data-epdf accept="application/pdf" style="display:block;min-height:44px"></label><div data-elines></div>';
    ta.parentNode.insertBefore(box,ta);
    var out=box.querySelector("[data-elines]"), lines=[], ab="";
    box.querySelector("[data-epdf]").addEventListener("change",function(e){
      e.stopPropagation(); var f=e.target.files[0]; if(!f) return; out.textContent="Lese PDF …";
      pdfLines(f).then(function(all){
        var m=/Auftrags(?:bestätigung)?\s*(?:-?Nr\.?|Nummer)?\s*[:.]?\s*(\d{5,})/i.exec(all.join("\n")); ab=m&&/Auftragsbest/i.test(all.join(" "))?m[1]:"";
        lines=all.filter(function(l){ return /[A-Za-zÄÖÜäöü]{3}/.test(l) }).slice(0,400);
        if(!lines.length){ out.textContent="Kein Text gefunden. Ein gescanntes PDF kann BauLog nicht lesen."; return }
        out.innerHTML='<p style="margin:6px 0">Kreuze die Zeilen mit Geräten an.'+(ab?" AB-Nr. "+esc(ab)+" wird mit eingetragen.":"")+'</p><div style="max-height:30vh;overflow:auto;border:1px solid rgba(128,128,128,.3);border-radius:8px;padding:4px 8px">'+lines.map(function(l,i){ return '<label style="display:flex;gap:10px;align-items:center;min-height:36px"><input type="checkbox" data-eline="'+i+'" style="width:20px;height:20px;flex:none"><span>'+esc(l)+'</span></label>' }).join("")+'</div>';
      }).catch(function(){ out.textContent="Das PDF konnte nicht gelesen werden." });
    });
    out.addEventListener("change",function(e){
      if(!e.target.hasAttribute("data-eline")) return; e.stopPropagation();
      var rows=[].map.call(out.querySelectorAll("[data-eline]:checked"),function(c){ var g=guess(lines[+c.getAttribute("data-eline")]); return [g.n,g.art,g.sn,ab].map(function(x){ return String(x).replace(/[\t\n"]/g," ") }).join("\t") });
      ta.value=rows.length?"Gerät\tArt.-Nr.\tSeriennummer\tAB-Nr.\n"+rows.join("\n"):"";
      ta.dispatchEvent(new Event("input",{bubbles:true}));
    });
    out.addEventListener("input",function(e){ e.stopPropagation() });
  }
  new MutationObserver(function(){ var d=document.getElementById("a5Dlg"); if(!d) return; addPdfButton(d);
    if(!d._e){ d._e=1; new MutationObserver(function(){ addPdfButton(d) }).observe(d,{childList:true}) }
  }).observe(document.body,{childList:true});
})();
