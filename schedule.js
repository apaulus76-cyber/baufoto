"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Terminplan (Phasen, Vorgänge, Meilensteine, Balkenplan, Ende-Start-Abhängigkeiten, 5- oder 7-Tage-Woche je Gewerk) und Statistik.
   Die Termine liegen im selben Datensatz wie die Aufgaben (bf_tasks|<Projekt>, Feld "sch") und werden im Team in Aufgaben_rN.json (Feld "sched") gesichert.
   Dafür ist keine Änderung am Flow nötig. */
var SC_MON=["Januar","Februar","März","April","Mai","Juni","Juli","August","September","Oktober","November","Dezember"];
var SC_DOW=["So","Mo","Di","Mi","Do","Fr","Sa"];
var SC_ZOOMS=[8,12,18,26,36,52];
var SC_RH=38;
var sc={zoom:store.get("bf_schzoom",26),view:store.get("bf_schview","both"),col:{},sel:null,edit:null,drag:null,lo:0,hi:0,C:null,rows:[],delArm:0};

/* ---------- Kalender: Tage als ganze Zahlen (Tage seit 1.1.1970) ---------- */
function sdNum(s){var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s||""); return m?Math.round(Date.UTC(+m[1],+m[2]-1,+m[3])/864e5):NaN}
function sdStr(n){var d=new Date(n*864e5); return d.getUTCFullYear()+"-"+pad(d.getUTCMonth()+1)+"-"+pad(d.getUTCDate())}
function sdDow(n){return (((n+4)%7)+7)%7}
/* Arbeitswoche: 5 = Mo–Fr ohne bayerische Feiertage und Betriebsurlaub, 6 = Mo–Fr (Feiertage zählen als Arbeitstag), 7 = alle Tage */
function sdWdN(x){x=parseInt(x,10); return x===7?7:(x===6?6:5)}
var SD_HC={}, SD_BU={}, SD_BUK="";
function sdEaster(y){var a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),mo=Math.floor((h+l-7*m+114)/31),da=((h+l-7*m+114)%31)+1; return Math.round(Date.UTC(y,mo-1,da)/864e5)}
/* gesetzliche Feiertage in Bayern (ohne Mariä Himmelfahrt und Augsburger Friedensfest, die nur in Teilen gelten) */
function sdHol(y){
  if(SD_HC[y]) return SD_HC[y];
  var e=sdEaster(y), D=function(m,d){return Math.round(Date.UTC(y,m-1,d)/864e5)}, h={};
  h[D(1,1)]="Neujahr"; h[D(1,6)]="Heilige Drei Könige"; h[e-2]="Karfreitag"; h[e+1]="Ostermontag"; h[D(5,1)]="Tag der Arbeit"; h[e+39]="Christi Himmelfahrt"; h[e+50]="Pfingstmontag"; h[e+60]="Fronleichnam"; h[D(10,3)]="Tag der Deutschen Einheit"; h[D(11,1)]="Allerheiligen"; h[D(12,25)]="1. Weihnachtstag"; h[D(12,26)]="2. Weihnachtstag";
  return (SD_HC[y]=h);
}
function sdHolName(n){return sdHol(new Date(n*864e5).getUTCFullYear())[n]||""}
function sdWork(n,wd){
  var w=sdDow(n); if(wd===7) return true; if(!(w>=1&&w<=5)) return false;
  if(wd===6) return true;
  return !sdHolName(n)&&!SD_BU[n];
}
/* Betriebsurlaub des Projekts (Zeiträume aus den Projekt-Einstellungen) für die Berechnung bereitstellen */
function sdLoadBu(pr){
  var l=[]; try{ l=pr&&typeof pjGet==="function"?(pjGet(pr).bu.l||[]).filter(function(x){return !x.del}):[] }catch(e){}
  var k=JSON.stringify(l.map(function(x){return [x.a,x.b]})); if(k===SD_BUK) return; SD_BUK=k; SD_BU={};
  l.forEach(function(x){ var a=sdNum(x.a), b=sdNum(x.b); if(isNaN(a)||isNaN(b)) return; for(var n=a;n<=b&&n-a<400;n++) SD_BU[n]=1 });
}
function sdNext(n,wd){var i=0; while(!sdWork(n,wd)&&i++<10) n++; return n}
function sdAdd(n,k,wd){ n=sdNext(n,wd); while(k>0){ n++; if(sdWork(n,wd)) k-- } return n }
function sdCount(a,b,wd){var c=0; for(var n=a;n<=b;n++) if(sdWork(n,wd)) c++; return c}
function sdFmt(n){var s=sdStr(n); return s.slice(8)+"."+s.slice(5,7)+"."+s.slice(0,4)}
function sdShort(n){var s=sdStr(n); return s.slice(8)+"."+s.slice(5,7)+"."}
function sdLong(n){return SC_DOW[sdDow(n)]+" "+sdFmt(n)}
function sdToday(){var d=new Date(); return sdNum(d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate()))}
function sdWeek(n){var d=new Date(n*864e5), t=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate())), day=(t.getUTCDay()+6)%7; t.setUTCDate(t.getUTCDate()-day+3); var fy=new Date(Date.UTC(t.getUTCFullYear(),0,4)); return 1+Math.round(((t-fy)/864e5-3+((fy.getUTCDay()+6)%7))/7)}

/* ---------- Gewerke: Standardliste und Farben ---------- */
var SC_GW=[{n:"Henry Schein",c:"#1E5AA8",wd:5},{n:"Fa. Denk",c:"#E07B00",wd:5},{n:"Mann Möbel",c:"#7B5E3B",wd:5},{n:"Praxis",c:"#2E7D32",wd:5},{n:"Elektro",c:"#C62828",wd:5},{n:"Sanitär",c:"#00838F",wd:5},{n:"Trockenbau",c:"#8D6E63",wd:5},{n:"Estrich",c:"#9E9D24",wd:5},{n:"Maler",c:"#7B1FA2",wd:5},{n:"Netzwerk / IT",c:"#5E35B1",wd:5},{n:"Schreiner",c:"#A1887F",wd:5},{n:"Architekt / Bauleitung",c:"#546E7A",wd:5}];
var SC_PAL=["#D81B60","#F4511E","#6D4C41","#039BE5","#00897B","#7CB342","#FDD835","#8E24AA","#3949AB","#455A64"];
function schHex(c){return /^#[0-9a-fA-F]{6}$/.test(c||"")}
function schGwDef(){
  var l=store.get("bf_gwdef",null);
  if(Array.isArray(l)&&l.length){ var o=l.filter(function(x){return x&&typeof x.n==="string"&&x.n}).map(function(x){return {n:x.n.slice(0,40),c:schHex(x.c)?x.c:"#667085",wd:sdWdN(x.wd)}}); if(o.length) return o }
  return JSON.parse(JSON.stringify(SC_GW));
}
function schGColor(s,g){
  g=String(g||"").trim(); if(!g) return "";
  if(s&&s.tc&&schHex(s.tc[g])) return s.tc[g];
  var d=schGwDef().filter(function(x){return x.n===g})[0]; if(d) return d.c;
  var h=0; for(var i=0;i<g.length;i++) h=(h*31+g.charCodeAt(i))>>>0; return SC_PAL[h%SC_PAL.length];
}

/* ---------- Daten ---------- */
function schGet(pr){
  var d=tkData(pr), s=d.sch; if(!s||!Array.isArray(s.items)) s={items:[],tr:{},trm:0}; if(!s.tr||typeof s.tr!=="object"||Array.isArray(s.tr)) s.tr={};
  if(!s.bl||typeof s.bl!=="object"||!s.bl.it||typeof s.bl.it!=="object") s.bl=null;
  if(!s.tc||typeof s.tc!=="object"||Array.isArray(s.tc)) s.tc={};
  s.items=s.items.filter(function(x){return x&&typeof x==="object"&&typeof x.id==="string"&&x.id});
  s.items.forEach(function(x){ if(!Array.isArray(x.dp)) x.dp=[]; if(!Array.isArray(x.tk)) x.tk=[]; x.n=String(x.n==null?"":x.n); if(typeof x.p!=="string") x.p="" });
  return s;
}
function schPut(pr,s){var d=tkData(pr); d.sch=s; tkWrite(pr,d)}
function schNewId(){return "s"+Date.now().toString(36)+Math.random().toString(36).slice(2,6)}
function schLive(s){return s.items.filter(function(i){return i&&i.id&&!i.del})}
function schWd(s,it){var g=String(it.g||"").trim(); return g&&Object.prototype.hasOwnProperty.call(s.tr,g)&&sdWdN(s.tr[g])}
function schSig(s){ if(!s||(!(s.items&&s.items.length)&&!Object.keys(s.tr||{}).length&&!(s.bl&&s.bl.m)&&!(s.tc&&Object.keys(s.tc).length))) return ""; return plSig(s.items||[])+"|"+JSON.stringify(s.tr||{})+(s.bl&&s.bl.m?"|"+s.bl.m:"")+(s.tc&&Object.keys(s.tc).length?"|"+JSON.stringify(s.tc):"") }
/* Abgleich: je Vorgang gewinnt die neuere Änderung, die Gewerke-Tabelle als Ganzes die neuere */
function schMerge(a,b){
  a=a&&Array.isArray(a.items)?a:{items:[],tr:{},trm:0}; b=b&&Array.isArray(b.items)?b:{items:[],tr:{},trm:0};
  var useB=(b.trm||0)>(a.trm||0);
  var bl=(b.bl&&b.bl.m||0)>(a.bl&&a.bl.m||0)?b.bl:(a.bl||null);
  var ol={}; [a.ol||{},b.ol||{}].forEach(function(m){ Object.keys(m).forEach(function(k){ var e=m[k]; if(e&&(!ol[k]||(e.t||0)>(ol[k].t||0))) ol[k]=e }) });   /* Outlook-IDs der Termine (Kalender „BauLog“) */
  return {items:tkMerge(a.items,b.items),tr:useB?(b.tr||{}):(a.tr||{}),trm:Math.max(a.trm||0,b.trm||0),bl:bl,tc:useB?(b.tc||{}):(a.tc||{}),ol:ol};
}
function schTaskMap(pr){var m={}; tkList(pr).forEach(function(t){m[t.id]=t}); return m}
function schTaskProg(it,tmap){
  var ids=(it.tk||[]).filter(function(id){return tmap[id]}); if(!ids.length) return null;
  var sum=0; ids.forEach(function(id){var st=tmap[id].status; sum+=st==="erledigt"?1:st==="in Arbeit"?.5:0});
  return Math.round(sum/ids.length*100);
}

/* Berechnet Start, Ende, Fortschritt je Eintrag. Automatische Vorgänge starten am Tag nach dem spätesten Vorgänger (Ende→Start). */
function schCompute(s,today,tmap,pr){
  sdLoadBu(pr||S.project);
  var live=schLive(s), by={}, kids={}, out={}, vis={}, cycN=0, i;
  live.forEach(function(x){by[x.id]=x});
  live.forEach(function(x){var p=x.p&&by[x.p]&&by[x.p].ph&&x.p!==x.id?x.p:""; (kids[p]=kids[p]||[]).push(x)});
  Object.keys(kids).forEach(function(k){kids[k].sort(function(a,b){return (a.o||0)-(b.o||0)||(a.m||0)-(b.m||0)})});
  function res(x){
    if(out[x.id]) return out[x.id];
    if(vis[x.id]){ cycN++; var b=sdNext(sdNum(x.s)||today,5); return {s:b,e:b,dur:1,prog:0,cyc:true} }
    vis[x.id]=1;
    var ch=kids[x.id]||[], r;
    if(ch.length){
      var s0=1e9,e0=-1e9,tw=0,pw=0,late=false,conf=false;
      ch.forEach(function(c){var q=res(c); if(q.s<s0)s0=q.s; if(q.e>e0)e0=q.e; var w=Math.max(1,q.dur||1); tw+=w; pw+=w*q.prog; if(q.late||q.lateKid)late=true; if(q.conflict||q.confKid)conf=true});
      r={s:s0,e:e0,dur:tw,prog:Math.round(pw/Math.max(1,tw)),parent:true,lateKid:late,confKid:conf,wd:5};
      r.late=r.e<today&&r.prog<100;
    } else {
      var wd=schWd(s,x), base=sdNum(x.s); if(isNaN(base)) base=today;
      var preds=x.ph?[]:(x.dp||[]).map(function(id){return by[id]}).filter(function(p){return p&&p.id!==x.id}), need=-1e9, names=[];
      preds.forEach(function(p){var q=res(p); if(q.e+1>need) need=q.e+1; names.push(p.id)});
      var start=sdNext(base,wd), conflict=false, auto=x.md!=="f"&&!x.ph;
      if(preds.length){ var nd=sdNext(need,wd); if(auto) start=nd; else if(start<nd) conflict=true }
      var dur=x.ms?1:Math.max(1,Math.min(3650,parseInt(x.d,10)||1)), end=x.ms?start:sdAdd(start,dur-1,wd);
      var tp=x.ph?null:schTaskProg(x,tmap||{}), pr=tp!=null?tp:Math.max(0,Math.min(100,parseInt(x.pr,10)||0));
      r={s:start,e:end,dur:x.ms?1:sdCount(start,end,wd),prog:pr,derived:tp!=null,conflict:conflict,wd:wd,auto:auto&&preds.length>0,preds:names};
      r.late=r.e<today&&r.prog<100;
    }
    vis[x.id]=0; out[x.id]=r; return r;
  }
  live.forEach(function(x){res(x)});
  var ps=1e9,pe=-1e9,tw=0,pw=0,nLate=0,nConf=0;
  live.forEach(function(x){
    var r=out[x.id]; if(r.parent) return;
    if(r.s<ps)ps=r.s; if(r.e>pe)pe=r.e; var w=Math.max(1,r.dur); tw+=w; pw+=w*r.prog; if(r.late)nLate++; if(r.conflict)nConf++;
  });
  return {res:out,kids:kids,by:by,cycN:cycN,ps:ps>1e8?null:ps,pe:pe<-1e8?null:pe,prog:tw?Math.round(pw/tw):0,nLate:nLate,nConf:nConf,n:live.length,today:today};
}
function schRowsOf(C){
  var rows=[];
  (function walk(list,depth){ list.forEach(function(x){ rows.push({it:x,depth:depth,r:C.res[x.id]}); var k=C.kids[x.id]||[]; if(k.length&&!sc.col[x.id]) walk(k,depth+1) }) })(C.kids[""]||[],0);
  return rows;
}
function schDepth(C,id){var d=0,x=C.by[id]; while(x&&x.p&&C.by[x.p]&&d<10){d++;x=C.by[x.p]} return d}
function schDescend(C,id){var out={}; (function w(i){(C.kids[i]||[]).forEach(function(c){out[c.id]=1; w(c.id)})})(id); return out}

/* ---------- Anzeige ---------- */
function schEff(){var narrow=window.matchMedia&&window.matchMedia("(max-width:699px)").matches; return sc.view==="both"&&narrow?"list":sc.view}
function schDepPts(x1,y1,x2,y2){
  var m=x1+7;
  if(x2-7>=m) return [[x1,y1],[m,y1],[m,y2],[x2,y2]];
  var yb=y2>y1?y1+SC_RH/2:y1-SC_RH/2; if(y2===y1) yb=y1+SC_RH/2;
  return [[x1,y1],[m,y1],[m,yb],[x2-8,yb],[x2-8,y2],[x2,y2]];
}
function schRender(){
  var pr=S.project; if(!pr) return;
  var s=schGet(pr), today=sdToday(), C=schCompute(s,today,schTaskMap(pr)); sc.C=C;
  var rows=schRowsOf(C); sc.rows=rows;
  var eff=schEff(), z=sc.zoom;
  $("sched").className="editor v-"+eff;
  $("schTitle").textContent="Termine · "+pr;
  $("schView").textContent="Ansicht: "+(sc.view==="both"?"Beides":sc.view==="list"?"Liste":"Balken");
  $("schZoom").textContent=z+" px/Tag";
  var lo=Math.min(C.ps==null?today:C.ps,today)-3, hi=Math.max(C.pe==null?today+56:C.pe,today)+14;
  lo-=((sdDow(lo)+6)%7); if(hi-lo<63) hi=lo+63; sc.lo=lo; sc.hi=hi;
  var W=(hi-lo+1)*z, H=rows.length*SC_RH, i;
  /* Zusammenfassung */
  var sum=[];
  if(C.n){
    sum.push("<b>"+C.prog+" %</b> fertig");
    if(C.ps!=null) sum.push(sdFmt(C.ps)+" bis "+sdFmt(C.pe));
    sum.push(C.nLate?'<span class="bad">'+C.nLate+" überfällig</span>":"keine überfälligen");
    if(C.nConf) sum.push('<span class="warn">'+C.nConf+" Konflikt"+(C.nConf>1?"e":"")+"</span>");
    if(C.cycN) sum.push('<span class="bad">Vorgänger bilden einen Kreis</span>');
  } else sum.push("Noch keine Termine. Mit „+ Phase“ und „+ Vorgang“ anfangen.");
  $("schSum").innerHTML=sum.join(" · ");
  /* linke Liste */
  var L='<div class="sc-lh"><span class="sc-n">Bezeichnung</span><span class="sc-g">Gewerk</span><span class="sc-s">Start</span><span class="sc-e">Ende</span><span class="sc-d">Tage</span><span class="sc-p">%</span></div>';
  rows.forEach(function(w){
    var x=w.it, r=w.r, par=!!r.parent, hasK=(C.kids[x.id]||[]).length>0;
    var meta=[(x.g||""),(x.wv||""),(x.ms?sdShort(r.s):sdShort(r.s)+"–"+sdShort(r.e)),(x.ms?"Meilenstein":r.dur+" T"),r.prog+" %"].filter(Boolean).join(" · ");
    L+='<div class="sc-r'+(sc.sel===x.id?" sel":"")+(par?" par":"")+(r.late||r.lateKid?" late":"")+(r.conflict||r.confKid?" conf":"")+(r.prog>=100?" done":"")+'" data-id="'+esc(x.id)+'" style="--d:'+w.depth+'">'+
      (hasK?'<button type="button" class="sc-tg" data-act="tog" aria-label="'+(sc.col[x.id]?"Aufklappen":"Zuklappen")+'">'+(sc.col[x.id]?"▸":"▾")+'</button>':'<span class="sc-tg"></span>')+
      '<button type="button" class="sc-n" data-act="open"><b>'+(x.ms?"◆ ":"")+(x.g?'<i class="gdot" style="background:'+esc(schGColor(s,x.g))+'"></i>':'')+esc(x.n||"(ohne Namen)")+'</b><span class="sc-m">'+esc(meta)+(r.conflict?" · Konflikt":"")+'</span></button>'+
      '<span class="sc-g">'+esc(x.g||"")+(x.g&&r.wd===7?" · 7 T":x.g&&r.wd===6?" · Feiertage":"")+'</span><span class="sc-s">'+sdShort(r.s)+'</span><span class="sc-e">'+(x.ms?"":sdShort(r.e))+'</span><span class="sc-d">'+(x.ms?"":r.dur)+'</span><span class="sc-p">'+r.prog+'</span>'+(sc.sel===x.id?'<span class="sc-mv"><button type="button" data-act="up" aria-label="Nach oben">↑</button><button type="button" data-act="dn" aria-label="Nach unten">↓</button></span>':'')+'</div>';
  });
  if(!rows.length) L+='<div class="empty" style="margin:16px">Noch keine Termine.</div>';
  /* Balken */
  var hm="", hd="", n, segS=lo, mo=-1;
  for(n=lo;n<=hi+1;n++){
    var dt=new Date(n*864e5), key=dt.getUTCFullYear()*12+dt.getUTCMonth();
    if(mo<0) mo=key;
    if(key!==mo||n>hi){ var d0=new Date(segS*864e5); hm+='<div class="sc-mo" style="left:'+(segS-lo)*z+'px;width:'+(n-segS)*z+'px">'+SC_MON[d0.getUTCMonth()]+" "+d0.getUTCFullYear()+'</div>'; segS=n; mo=key }
  }
  if(z>=18){ for(n=lo;n<=hi;n++) hd+='<div class="sc-dy'+(sdDow(n)%6===0?" we":"")+(n===today?" td":"")+'" style="left:'+(n-lo)*z+'px;width:'+z+'px">'+(+sdStr(n).slice(8))+(z>=26?'<small>'+SC_DOW[sdDow(n)]+'</small>':"")+'</div>' }
  else { for(n=lo;n<=hi;n++) if(sdDow(n)===1) hd+='<div class="sc-dy wk" style="left:'+(n-lo)*z+'px;width:'+7*z+'px">KW '+sdWeek(n)+'</div>' }
  var G="";
  for(n=lo;n<=hi;n++){ if(sdDow(n)%6===0) G+='<div class="sc-we" style="left:'+(n-lo)*z+'px;width:'+z+'px"></div>'; if(sdDow(n)===1) G+='<div class="sc-wl" style="left:'+(n-lo)*z+'px"></div>' }
  if(today>=lo&&today<=hi) G+='<div class="sc-today" style="left:'+((today-lo)*z+z/2)+'px"></div>';
  var idx={}; rows.forEach(function(w,k){idx[w.it.id]=k});
  var R="";
  rows.forEach(function(w,k){
    var x=w.it, r=w.r, left=(r.s-lo)*z, wd=(r.e-r.s+1)*z, par=!!r.parent, cls="gb", label=esc(x.n||""), tip=esc((x.n||"")+" · "+sdFmt(r.s)+(x.ms?"":" bis "+sdFmt(r.e)+" · "+r.dur+" Arbeitstage")+" · "+r.prog+" %"+(r.conflict?" · Konflikt: beginnt vor dem Ende eines Vorgängers":""));
    var bar="";
    if(x.ms) bar='<div class="gb ms'+(r.prog>=100?" done":"")+(r.late?" late":"")+'" data-id="'+esc(x.id)+'" style="left:'+(left+z/2-10)+'px'+(x.g?';--gc:'+schGColor(s,x.g):'')+'" title="'+tip+'" role="button" aria-label="'+tip+'"></div><span class="gbo" style="left:'+(left+z/2+14)+'px">'+label+'</span>';
    else if(par) bar='<div class="gb par'+(r.late||r.lateKid?" late":"")+'" style="left:'+left+'px;width:'+wd+'px" title="'+tip+'"><i class="gbp" style="width:'+r.prog+'%"></i></div><span class="gbo" style="left:'+(left+wd+6)+'px">'+label+'</span>';
    else {
      cls+=" t"+(r.prog>=100?" done":"")+(r.late?" late":"")+(r.conflict?" conf":"")+(x.md==="f"||x.ph?" fix":"")+(x.ph?" par ph":"");
      bar='<div class="'+cls+'" data-id="'+esc(x.id)+'" style="left:'+left+'px;width:'+wd+'px'+(x.g&&!x.ph?';--gc:'+schGColor(s,x.g):'')+'" title="'+tip+'" role="button" aria-label="'+tip+'"><i class="gbp" style="width:'+r.prog+'%"></i>'+(wd>=80?'<span class="gbt">'+label+'</span>':'')+'<b class="gbh"></b></div>'+(wd<80?'<span class="gbo" style="left:'+(left+wd+6)+'px">'+label+'</span>':'');
    }
    var bz=s.bl&&s.bl.it&&s.bl.it[x.id];
    if(bz){ var bl0=(sdNum(bz.s)-lo)*z, bw=(sdNum(bz.e)-sdNum(bz.s)+1)*z; bar+='<div class="gsl" style="left:'+bl0+'px;width:'+bw+'px" title="Soll: '+sdFmt(sdNum(bz.s))+(x.ms?"":" bis "+sdFmt(sdNum(bz.e)))+'"></div>' }
    if(x.as&&!x.ph){ var a0=sdNum(x.as), a1=x.ae?sdNum(x.ae):today; if(!isNaN(a0)){ if(isNaN(a1)||a1<a0) a1=a0; var late2=bz&&a1>sdNum(bz.e); bar+='<div class="gia'+(late2?" late":"")+(x.ae?"":" run")+'" style="left:'+(a0-lo)*z+'px;width:'+(a1-a0+1)*z+'px" title="Ist: '+sdFmt(a0)+(x.ae?" bis "+sdFmt(a1):" bis heute (läuft)")+'"></div>' } }
    R+='<div class="sc-cr'+(sc.sel===x.id?" sel":"")+'" style="top:'+k*SC_RH+'px">'+bar+'</div>';
  });
  var svg="";
  rows.forEach(function(w,k){
    var r=w.r; if(!r.preds) return;
    r.preds.forEach(function(pid){
      var j=idx[pid]; if(j==null) return; var q=C.res[pid], px=((q.e+1-lo)*z), sx=((r.s-lo)*z);
      if(C.by[pid]&&C.by[pid].ms) px=(q.e-lo)*z+z/2+10;
      if(w.it.ms) sx=(r.s-lo)*z+z/2-10;
      var pts=schDepPts(px,j*SC_RH+SC_RH/2,sx,k*SC_RH+SC_RH/2);
      svg+='<path d="M'+pts.map(function(p){return p[0].toFixed(1)+","+p[1].toFixed(1)}).join(" L")+'" class="'+(r.conflict?"cf":"")+'" marker-end="url(#scar)"/>';
    });
  });
  var chart='<div class="sc-ch" style="width:'+W+'px"><div class="sc-hd"><div class="sc-hm">'+hm+'</div><div class="sc-hy">'+hd+'</div></div>'+
    '<div class="sc-cb" id="schCB" style="width:'+W+'px;height:'+Math.max(H,60)+'px">'+G+R+
    '<svg class="sc-dep" width="'+W+'" height="'+Math.max(H,60)+'" aria-hidden="true"><defs><marker id="scar" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L8,4 L0,8 z" class="scarh"/></marker></defs>'+svg+'</svg></div></div>';
  var keepX=$("schBody").scrollLeft, keepY=$("schBody").scrollTop;
  $("schBody").innerHTML='<div class="sc-in"><div class="sc-l" id="schL">'+L+'</div>'+chart+'</div>';
  $("schBody").scrollLeft=keepX; $("schBody").scrollTop=keepY;
}
function schScrollTo(day){
  var b=$("schBody"), eff=schEff(); if(eff==="list") return;
  var lw=eff==="both"?($("schL")?$("schL").offsetWidth:0):0;
  b.scrollLeft=Math.max(0,(day-sc.lo)*sc.zoom-(b.clientWidth-lw)/3);
}
function schScrollToday(){schScrollTo(sdToday())}
/* beim Öffnen: heute zeigen, liegt der Plan weit in der Zukunft, dann den Planbeginn */
function schScrollStart(){ var C=sc.C, t=sdToday(); schScrollTo(C&&C.ps!=null&&C.ps>t+21?C.ps:(C&&C.ps!=null?Math.min(C.ps,t):t)) }
function schMsg(t,cls){var m=$("schMsg"); m.textContent=t||""; m.className="schmsg"+(cls?" "+cls:""); clearTimeout(schMsg.t); if(t) schMsg.t=setTimeout(function(){m.textContent=""},6000)}
function schRefresh(){ if(!$("sched").hidden) schRender(); if(!$("stats").hidden) stRender() }

/* ---------- Öffnen, Ansicht ---------- */
function schOpen(){
  if(!S.project){toast("Bitte zuerst ein Projekt wählen.");return}
  sc.sel=null; $("sched").hidden=false; schRender(); schScrollStart();
  tkSync(false).then(function(){ if(!$("sched").hidden) schRender() });
}
function schZoom(d){
  var i=SC_ZOOMS.indexOf(sc.zoom); if(i<0) i=3; var b=$("schBody"), eff=schEff(), lw=eff==="both"&&$("schL")?$("schL").offsetWidth:0, cd=sc.lo+(b.scrollLeft+(b.clientWidth-lw)/2)/sc.zoom;
  i=Math.max(0,Math.min(SC_ZOOMS.length-1,i+d)); sc.zoom=SC_ZOOMS[i]; store.set("bf_schzoom",sc.zoom);
  schRender(); if(eff!=="list") b.scrollLeft=Math.max(0,(cd-sc.lo)*sc.zoom-(b.clientWidth-lw)/2);
}
$("schedBtn").addEventListener("click",schOpen);
$("schClose").addEventListener("click",function(){$("sched").hidden=true});
$("schMinus").addEventListener("click",function(){schZoom(-1)});
$("schPlus").addEventListener("click",function(){schZoom(1)});
$("schToday").addEventListener("click",function(){schScrollToday()});
$("schView").addEventListener("click",function(){
  var narrow=window.matchMedia("(max-width:699px)").matches, order=narrow?["list","chart"]:["both","list","chart"], cur=schEff(), i=order.indexOf(cur);
  sc.view=order[(i+1)%order.length]; store.set("bf_schview",sc.view); schRender(); if(schEff()!=="list") schScrollStart();
});
$("schBl").addEventListener("click",function(){
  var s=schGet(S.project); if(s.bl&&s.bl.m){ if(!confirm("Der Soll-Plan wurde schon eingefroren. Neu einfrieren und den alten Stand ersetzen?")) return }
  schFreeze();
});
$("schAll").addEventListener("click",function(){
  var C=sc.C; if(!C) return; var anyOpen=false, ids=Object.keys(C.kids).filter(function(k){return k}); ids.forEach(function(k){if(!sc.col[k]) anyOpen=true});
  sc.col={}; if(anyOpen) ids.forEach(function(k){sc.col[k]=1}); schRender();
});
$("schSync").addEventListener("click",function(){
  var c=getCfg(); if(!c||!c.listUrl){ schMsg("Der Abfrage-Flow ist nicht eingerichtet (Einstellungen).","bad"); return }
  if(!online()){ schMsg("Offline. Der Abgleich läuft, sobald du online bist.","bad"); return }
  schMsg("Gleiche mit Teams ab …"); try{ remBust() }catch(e){} tkSync(false).then(function(){ schRender(); schMsg("Abgleich fertig.") });
});
window.addEventListener("resize",function(){ if(!$("sched").hidden) schRender() });

/* ---------- Bedienen: Liste und Balken ---------- */
$("schBody").addEventListener("click",function(e){
  var row=e.target.closest(".sc-r"); if(!row){ return }
  var id=row.getAttribute("data-id"), act=e.target.closest("[data-act]");
  if(act&&act.getAttribute("data-act")==="tog"){ sc.col[id]=!sc.col[id]; if(!sc.col[id]) delete sc.col[id]; schRender(); return }
  if(act&&(act.getAttribute("data-act")==="up"||act.getAttribute("data-act")==="dn")){ sc.sel=id; schMove(id,act.getAttribute("data-act")==="up"?-1:1); return }
  var it=schGet(S.project).items.filter(function(x){return x.id===id&&!x.del})[0]; if(it){ sc.sel=id; schOpenEdit(it,false) }
});
/* Reihenfolge: nur unter Geschwistern (gleiche Phase oder oberste Ebene). Termine ändern sich dadurch nicht, nur die Anzeige-Reihenfolge. */
function schMove(id,dir){
  var pr=S.project, s=schGet(pr), C=schCompute(s,sdToday(),schTaskMap(pr)), it=C.by[id]; if(!it) return false;
  var par=(it.p&&C.by[it.p]&&C.by[it.p].ph)?it.p:"", sib=(C.kids[par]||[]).slice(), i=sib.indexOf(it), j=i+dir;
  if(i<0||j<0||j>=sib.length){ toast(dir<0?"Das ist schon der erste Eintrag in dieser Ebene.":"Das ist schon der letzte Eintrag in dieser Ebene."); return false }
  sib.splice(i,1); sib.splice(j,0,it); var now=Date.now();
  sib.forEach(function(x,k){ if(x.o!==k+1){x.o=k+1;x.m=now} });
  schPut(pr,s); if(sc.edit&&sc.edit.id===id) sc.edit.it.o=it.o; schRender(); return true;
}
$("schBody").addEventListener("pointerdown",function(e){
  var b=e.target.closest(".gb.t,.gb.ms"); if(!b||(e.pointerType==="mouse"&&e.button!==0)) return;
  var id=b.getAttribute("data-id"), rc=b.getBoundingClientRect(), ms=b.classList.contains("ms");
  sc.drag={id:id,x0:e.clientX,mode:(!ms&&rc.width>=22&&e.clientX>rc.right-Math.min(12,rc.width*.35))?"r":"m",el:b,moved:false,dx:0,l0:parseFloat(b.style.left)||0,w0:parseFloat(b.style.width)||0,pid:e.pointerId};
  try{b.setPointerCapture(e.pointerId)}catch(x){}
  e.preventDefault();
});
$("schBody").addEventListener("pointermove",function(e){
  var d=sc.drag; if(!d||e.pointerId!==d.pid) return;
  if(Math.abs(e.clientX-d.x0)>4) d.moved=true; if(!d.moved) return;
  d.dx=Math.round((e.clientX-d.x0)/sc.zoom);
  if(d.mode==="m") d.el.style.left=(d.l0+d.dx*sc.zoom)+"px"; else d.el.style.width=Math.max(sc.zoom,d.w0+d.dx*sc.zoom)+"px";
});
function schDragEnd(e,cancel){
  var d=sc.drag; if(!d||(e&&e.pointerId!==d.pid)) return; sc.drag=null;
  try{d.el.releasePointerCapture(d.pid)}catch(x){}
  var pr=S.project, s=schGet(pr), it=s.items.filter(function(x){return x.id===d.id&&!x.del})[0]; if(!it) return;
  if(!d.moved||cancel){ if(!cancel){ sc.sel=d.id; schOpenEdit(it,false) } else schRender(); return }
  if(!d.dx){ schRender(); return }
  var r=sc.C.res[d.id], wd=schWd(s,it);
  if(d.mode==="m"){ it.s=sdStr(sdNext(r.s+d.dx,wd)); it.md="f"; schMsg("Verschoben auf "+sdLong(sdNext(r.s+d.dx,wd))+(r.auto?". Der Vorgang ist jetzt fest und folgt seinen Vorgängern nicht mehr.":""),"") }
  else { it.d=Math.max(1,sdCount(r.s,r.e+d.dx,wd)); schMsg("Dauer: "+it.d+" Arbeitstage.","") }
  it.m=Date.now(); schPut(pr,s); schRender();
}
$("schBody").addEventListener("pointerup",function(e){schDragEnd(e,false)});
$("schBody").addEventListener("pointercancel",function(e){schDragEnd(e,true)});

/* ---------- Bearbeiten ---------- */
/* Soll-Ist: Abweichung des Endes in Kalendertagen gegen den eingefrorenen Soll-Plan (Ist-Ende, sonst der aktuell geplante Ende-Termin) */
function schDev(x,r,bl){
  var b=bl&&bl.it&&bl.it[x.id], out={d:null,txt:"Noch kein Soll eingefroren (Knopf „Soll einfrieren“ im Terminplan)."};
  if(!b){ if(bl&&bl.m) out.txt="Dieser Eintrag war beim Einfrieren des Soll-Plans noch nicht dabei."; return out }
  var be=sdNum(b.e), bs=sdNum(b.s), e=x.ae?sdNum(x.ae):r.e, d=e-be;
  out.d=d; out.sd=(x.as?sdNum(x.as):r.s)-bs;
  out.txt="Soll: "+sdFmt(bs)+(x.ms?"":" bis "+sdFmt(be))+". "+(x.ae?"Ist-Ende":"Geplantes Ende")+": "+(d===0?"wie im Soll":(d>0?"+"+d+" Tage später":Math.abs(d)+" Tage früher"))+".";
  if(x.hp||x.hi) out.txt+=" Stunden: "+(x.hi||0)+" von "+(x.hp||0)+" geplant.";
  return out;
}
function schFreeze(){
  var pr=S.project; if(!pr) return; var s=schGet(pr), C=schCompute(s,sdToday(),schTaskMap(pr)), it={};
  if(!C.n){toast("Es gibt noch keine Termine zum Einfrieren.");return}
  schLive(s).forEach(function(x){ var r=C.res[x.id]; if(r) it[x.id]={s:sdStr(r.s),e:sdStr(r.e)} });
  s.bl={t:Date.now(),m:Date.now(),it:it}; schPut(pr,s); schRender(); toast("Soll-Plan eingefroren. Der Balkenplan zeigt ihn als graue Linie.");
}
function schNewItem(kind,after){
  var pr=S.project, s=schGet(pr), C=schCompute(s,sdToday(),schTaskMap(pr)), par="";
  var sel=sc.sel&&C.by[sc.sel]; if(sel){ par=sel.ph?sel.id:(sel.p&&C.by[sel.p]?sel.p:"") }
  if(par&&schDepth(C,par)>=2) par=C.by[par].p||"";
  var sib=(C.kids[par]||[]), o=sib.reduce(function(m,x){return Math.max(m,x.o||0)},0)+1;
  var an=after&&C.by[after];
  if(an){ if(an.ph){ par=an.id; var ks=(C.kids[par]||[]); o=ks.length?Math.min.apply(null,ks.map(function(x){return x.o||0}))-0.5:1 } else { par=an.p&&C.by[an.p]&&C.by[an.p].ph?an.p:""; var ss=(C.kids[par]||[]), ix=ss.indexOf(an), nx=ix>=0?ss[ix+1]:null; o=nx?((an.o||0)+(nx.o||0))/2:(an.o||0)+1; if(nx&&o<=(an.o||0)) o=(an.o||0)+1e-6 } }
  var it={id:schNewId(),p:par,n:"",g:"",s:sdStr(sdNext(sdToday(),5)),d:kind==="m"?1:5,md:"a",dp:[],pr:0,tk:[],nt:"",o:o,m:Date.now()};
  if(kind==="p"){ it.ph=true } else if(kind==="m"){ it.ms=true }
  schOpenEdit(it,true);
}
$("schAdd").addEventListener("click",function(){schNewItem("t")});
$("schAddP").addEventListener("click",function(){schNewItem("p")});
$("schAddM").addEventListener("click",function(){schNewItem("m")});
function schEMsg(t){var m=$("schEMsg"); m.textContent=t||""; m.hidden=!t}
function schOpenEdit(it,isNew){
  var pr=S.project, s=schGet(pr), C=schCompute(s,sdToday(),schTaskMap(pr));
  var e=JSON.parse(JSON.stringify(it)); sc.edit={id:e.id,isNew:!!isNew,it:e,delArm:0};
  var hasK=(C.kids[e.id]||[]).length>0, r=C.res[e.id]||null, bad=schDescend(C,e.id);
  $("schEHead").textContent=(isNew?"Neu: ":"")+(e.ph?"Phase":e.ms?"Meilenstein":"Vorgang");
  $("schEName").value=e.n||""; schEMsg("");
  var po='<option value="">– oberste Ebene –</option>';
  schLive(s).filter(function(x){return x.ph&&x.id!==e.id&&!bad[x.id]&&schDepth(C,x.id)<2}).sort(function(a,b){return (a.o||0)-(b.o||0)}).forEach(function(x){ po+='<option value="'+esc(x.id)+'"'+(x.id===e.p?" selected":"")+'>'+"– ".repeat(schDepth(C,x.id))+esc(x.n||"(ohne Namen)")+'</option>' });
  $("schEPar").innerHTML=po;
  $("schEG").value=e.g||""; $("schEWv").value=e.wv||""; $("schEAs").value=e.as||""; $("schEAe").value=e.ae||""; $("schEHp").value=e.hp||""; $("schEHi").value=e.hi||""; pjWhoRefresh(); var trades={}; Object.keys(s.tr).forEach(function(k){trades[k]=1}); schLive(s).forEach(function(x){if(x.g) trades[x.g]=1});
  $("schGList").innerHTML=Object.keys(trades).sort().map(function(k){return '<option value="'+esc(k)+'">'}).join("");
  $("schEWd").value=String(schWd(s,e));
  $("schES").value=r&&!hasK&&!isNew?sdStr(r.s):(e.s||""); $("schED").value=e.ms?1:(e.d||1); $("schEMode").value=e.md==="f"?"f":"a"; $("schEPr").value=e.pr||0; $("schENt").value=e.nt||"";
  /* Vorgänger */
  var pre="", rows=schRowsOfAll(C), succ={}, grow=true;
  while(grow){ grow=false; schLive(s).forEach(function(x){ if(succ[x.id]||x.id===e.id) return; if((x.dp||[]).some(function(d){return d===e.id||succ[d]})){ succ[x.id]=1; grow=true } }) }
  rows.forEach(function(w){
    var x=w.it, q=C.res[x.id]; if(x.id===e.id||x.ph||bad[x.id]||succ[x.id]) return;
    pre+='<label class="chk"><input type="checkbox" value="'+esc(x.id)+'"'+((e.dp||[]).indexOf(x.id)>=0?" checked":"")+'><span>'+"· ".repeat(w.depth)+esc(x.n||"(ohne Namen)")+' <em>(Ende '+sdShort(q.e)+')</em></span></label>';
  });
  $("schEPre").innerHTML=pre||'<div class="help">Noch keine anderen Vorgänge.</div>';
  var tl=tkList(pr).slice().sort(function(a,b){return (a.status==="erledigt")-(b.status==="erledigt")||(a.bis||"9999").localeCompare(b.bis||"9999")}), th="";
  tl.forEach(function(t){ th+='<label class="chk"><input type="checkbox" value="'+esc(t.id)+'"'+((e.tk||[]).indexOf(t.id)>=0?" checked":"")+'><span>'+esc(t.was)+' <em>('+esc(t.wer||"niemand")+', '+esc(t.status)+(t.bis?", bis "+esc(tkDate(t.bis)):"")+')</em></span></label>' });
  $("schETk").innerHTML=th||'<div class="help">Noch keine Aufgaben im Projekt.</div>';
  var plain=!e.ph&&!e.ms, leafPhase=e.ph&&!hasK;
  function show(id,v){$(id).hidden=!v}
  show("schERowPar",true); show("schERowOrd",!isNew); show("schERowG",!e.ph); show("schERowWv",true); show("schERowSI",!e.ph); show("schERowS",!(e.ph&&hasK)); show("schERowM",plain); show("schERowPre",plain); show("schERowPr",!e.ph); show("schERowTk",plain);
  $("schED").parentElement.hidden=!!e.ms; $("schEE").parentElement.hidden=!!e.ms;
  $("schEDl").textContent="Arbeitstage"; $("schEDel").hidden=!!isNew;
  $("schEDel").textContent="Löschen"; $("schEPr").disabled=false; $("schEPrH").textContent="";
  $("schEdit").hidden=false; schPreview(); if(isNew) $("schEName").focus();
}
function schRowsOfAll(C){
  var rows=[]; (function walk(list,depth){ list.forEach(function(x){ rows.push({it:x,depth:depth}); walk(C.kids[x.id]||[],depth+1) }) })(C.kids[""]||[],0); return rows;
}
function schReadForm(){
  var pr=S.project, s=schGet(pr), e=JSON.parse(JSON.stringify(sc.edit.it)), err="";
  e.n=$("schEName").value.trim().slice(0,120); if(!e.n) err="Bitte eine Bezeichnung eintragen.";
  e.p=$("schEPar").value||""; e.nt=$("schENt").value.slice(0,500);
  var wd=sdWdN($("schEWd").value);
  e.wv=$("schEWv").value.trim().slice(0,80);
  var as=sdNum($("schEAs").value), ae=sdNum($("schEAe").value);
  e.as=isNaN(as)?"":sdStr(as); e.ae=isNaN(ae)?"":sdStr(ae); if(e.as&&e.ae&&ae<as) err=err||"Das Ist-Ende liegt vor dem Ist-Start.";
  var hp=parseFloat(String($("schEHp").value).replace(",",".")), hi=parseFloat(String($("schEHi").value).replace(",","."));
  e.hp=isFinite(hp)&&hp>0?Math.min(99999,hp):0; e.hi=isFinite(hi)&&hi>0?Math.min(99999,hi):0;
  if(!e.ph){ e.g=$("schEG").value.trim().slice(0,40) }
  var sn=sdNum($("schES").value); if(isNaN(sn)&&!(e.ph&&$("schERowS").hidden)) err=err||"Bitte ein Startdatum wählen."; else if(!isNaN(sn)) e.s=sdStr(sn);
  if(e.ms){ e.d=1 } else if(!$("schERowS").hidden){ var d=parseInt($("schED").value,10); if(!(d>=1&&d<=3650)) err=err||"Die Dauer muss zwischen 1 und 3650 Arbeitstagen liegen."; else e.d=d }
  if(!e.ph&&!e.ms){
    e.md=$("schEMode").value==="f"?"f":"a";
    e.dp=[].slice.call($("schEPre").querySelectorAll("input:checked")).map(function(c){return c.value});
    e.tk=[].slice.call($("schETk").querySelectorAll("input:checked")).map(function(c){return c.value});
  }
  if(!e.ph){ var p=parseInt($("schEPr").value,10); e.pr=isNaN(p)?0:Math.max(0,Math.min(100,p)) }
  return {it:e,wd:wd,err:err};
}
/* Vorschau: rechnet mit den Eingaben, ohne zu speichern */
function schGChips(){
  var pr=S.project, s=schGet(pr), cur=$("schEG").value.trim(), seen={}, list=[];
  schGwDef().forEach(function(x){ if(!seen[x.n]){seen[x.n]=1;list.push(x.n)} });
  Object.keys(s.tr).concat(schLive(s).map(function(x){return x.g}).filter(Boolean)).sort().forEach(function(g){ if(!seen[g]){seen[g]=1;list.push(g)} });
  var sig=list.map(function(g){return g+"|"+schGColor(s,g)}).join(";"), box=$("schGChips");
  /* nur neu aufbauen, wenn sich die Auswahl ändert: sonst geht ein Fingertipp verloren, wenn das Namensfeld gerade den Fokus abgibt */
  if(box.getAttribute("data-sig")!==sig){
    box.setAttribute("data-sig",sig);
    box.innerHTML=list.map(function(g){return '<button type="button" class="gchip" data-g="'+esc(g)+'"><i style="background:'+esc(schGColor(s,g))+'"></i>'+esc(g)+'</button>'}).join("");
  }
  [].forEach.call(box.querySelectorAll(".gchip"),function(b){ b.classList.toggle("on",b.getAttribute("data-g")===cur) });
}
$("schGChips").addEventListener("click",function(e){
  var b=e.target.closest(".gchip"); if(!b) return; var g=b.getAttribute("data-g"), s=schGet(S.project);
  $("schEG").value=g;
  var wd=Object.prototype.hasOwnProperty.call(s.tr,g)?(sdWdN(s.tr[g])):(schGwDef().filter(function(x){return x.n===g})[0]||{wd:5}).wd;
  $("schEWd").value=String(wd); schGChips(); schPreview();
});
function schPreview(){
  if(!sc.edit||$("schEdit").hidden) return;
  var pr=S.project, f=schReadForm(), s=JSON.parse(JSON.stringify(schGet(pr))), e=f.it;
  var k=-1; s.items.forEach(function(x,i){if(x.id===e.id)k=i}); if(k>=0) s.items[k]=e; else s.items.push(e);
  if(e.g) s.tr[e.g]=f.wd;
  schGChips();
  var C=schCompute(s,sdToday(),schTaskMap(pr)), r=C.res[e.id], info="";
  if(r){
    if(!e.ph&&!e.ms||(e.ph&&!(C.kids[e.id]||[]).length)){
      if(e.ms) info="Meilenstein am "+sdLong(r.s);
      else info="Start "+sdLong(r.s)+", Ende "+sdLong(r.e)+" · "+r.dur+" Arbeitstage"+(f.wd===7?" (7-Tage-Woche)":f.wd===6?" (Mo–Fr, Feiertage arbeiten)":" (Mo–Fr ohne Feiertage)");
      if(r.auto) info+=". Der Start folgt dem spätesten Vorgänger.";
      if(r.conflict) info+=" Achtung: Der Termin beginnt vor dem Ende eines Vorgängers. Mit „Automatisch“ rückt er nach.";
    }
    if(C.cycN) info+=" Achtung: Die Vorgänger bilden einen Kreis.";
    $("schEInfo").textContent=info; $("schEInfo").className="help"+(r.conflict||C.cycN?" warn":"");
    var sd=schDev(e,r,s.bl); $("schESoll").textContent=sd.txt; $("schESoll").className="help"+(sd.d>0?" warn":"");
    if(!sc.edit.syncEnd&&!e.ms&&document.activeElement!==$("schEE")&&r&&!$("schERowS").hidden&&!(e.ph&&(C.kids[e.id]||[]).length)) $("schEE").value=sdStr(r.e);
    if(!e.ph&&!e.ms&&r.auto&&document.activeElement!==$("schES")) $("schES").value=sdStr(r.s);
    var tp=e.tk&&e.tk.length?schTaskProg(e,schTaskMap(pr)):null;
    $("schEPr").disabled=tp!=null; if(tp!=null){ $("schEPr").value=tp; $("schEPrH").textContent="Wird aus den verknüpften Aufgaben berechnet (erledigt = 100 %, in Arbeit = 50 %, offen = 0 %)." } else $("schEPrH").textContent="";
  }
}
["schEName","schEG","schES","schED","schEMode","schEPar","schENt","schEPr","schEWv","schEAs","schEAe","schEHp","schEHi"].forEach(function(id){ $(id).addEventListener("input",schPreview); $(id).addEventListener("change",schPreview) });
$("schEWd").addEventListener("change",schPreview);
$("schEPre").addEventListener("change",schPreview);
$("schETk").addEventListener("change",schPreview);
$("schEG").addEventListener("change",function(){
  var g=$("schEG").value.trim(), s=schGet(S.project); if(g&&Object.prototype.hasOwnProperty.call(s.tr,g)) $("schEWd").value=String(sdWdN(s.tr[g])); schPreview();
});
$("schEE").addEventListener("change",function(){
  var f=schReadForm(), en=sdNum($("schEE").value), sn=sdNum($("schES").value); if(isNaN(en)||isNaN(sn)) return;
  if(en<sn){ schEMsg("Das Ende liegt vor dem Start."); return } schEMsg("");
  $("schED").value=Math.max(1,sdCount(sdNext(sn,f.wd),en,f.wd)); schPreview();
});
function schCloseEdit(){ $("schEdit").hidden=true; sc.edit=null }
$("schECancel").addEventListener("click",schCloseEdit);
$("schEdit").addEventListener("click",function(e){ if(e.target===$("schEdit")) schCloseEdit() });
function schSave(){
  if(!sc.edit) return false; var pr=S.project, f=schReadForm(); if(f.err){schEMsg(f.err);return false}
  var s=schGet(pr), e=f.it, k=-1; s.items.forEach(function(x,i){if(x.id===e.id)k=i});
  if(e.p&&e.p===e.id) e.p="";
  e.m=Date.now(); if(k>=0) s.items[k]=e; else s.items.push(e);
  if(e.g&&s.tr[e.g]!==f.wd){ s.tr[e.g]=f.wd; s.trm=Date.now() }
  var C=schCompute(s,sdToday(),schTaskMap(pr)); if(C.cycN){ schEMsg("Die gewählten Vorgänger bilden einen Kreis (A folgt auf B und B auf A). Bitte einen Vorgänger abwählen."); return false }
  schPut(pr,s); sc.sel=e.id; schCloseEdit(); schRender(); return true;
}
$("schESave").addEventListener("click",schSave);
$("schEUp").addEventListener("click",function(){ if(sc.edit&&!sc.edit.isNew) schMove(sc.edit.id,-1) });
$("schEDn").addEventListener("click",function(){ if(sc.edit&&!sc.edit.isNew) schMove(sc.edit.id,1) });
$("schEInsT").addEventListener("click",function(){ var id=sc.edit&&sc.edit.id; if(id&&schSave()) schNewItem("t",id) });
$("schEInsM").addEventListener("click",function(){ var id=sc.edit&&sc.edit.id; if(id&&schSave()) schNewItem("m",id) });
$("schEDel").addEventListener("click",function(){
  if(!sc.edit||sc.edit.isNew) return;
  if(!sc.edit.delArm){ sc.edit.delArm=1; $("schEDel").textContent="Wirklich löschen?"; var C0=sc.C, n=Object.keys(schDescend(C0,sc.edit.id)).length; if(n) schEMsg("Die Phase und ihre "+n+" Untereinträge werden gelöscht. Nochmal tippen zum Bestätigen."); setTimeout(function(){ if(sc.edit&&sc.edit.delArm){sc.edit.delArm=0;$("schEDel").textContent="Löschen"} },4000); return }
  var pr=S.project, s=schGet(pr), C=schCompute(s,sdToday(),schTaskMap(pr)), ids=schDescend(C,sc.edit.id); ids[sc.edit.id]=1;
  s.items.forEach(function(x){ if(ids[x.id]){x.del=true;x.m=Date.now()} else if(x.dp&&x.dp.some(function(d){return ids[d]})){ x.dp=x.dp.filter(function(d){return !ids[d]}); x.m=Date.now() } });
  schPut(pr,s); sc.sel=null; schCloseEdit(); schRender();
});

/* ---------- Gewerke ---------- */
function schTrRender(){
  var s=schGet(S.project), use={}; schLive(s).forEach(function(x){ if(x.g) use[x.g]=(use[x.g]||0)+1 });
  var names={}; Object.keys(s.tr).forEach(function(k){names[k]=1}); Object.keys(use).forEach(function(k){names[k]=1});
  var keys=Object.keys(names).sort();
  $("schTrList").innerHTML=keys.length?keys.map(function(k){
    var wd=sdWdN(s.tr[k]);
    return '<div class="trow" data-g="'+esc(k)+'"><input type="color" class="gcol" value="'+esc(schGColor(s,k))+'" aria-label="Farbe '+esc(k)+'"><span class="ttxt" style="padding:4px 8px"><b>'+esc(k)+'</b><span>'+(use[k]||0)+((use[k]||0)===1?" Vorgang":" Vorgänge")+'</span></span><select class="tst" aria-label="Arbeitswoche '+esc(k)+'"><option value="5"'+(wd===5?" selected":"")+'>Mo–Fr, ohne Feiertage</option><option value="6"'+(wd===6?" selected":"")+'>Mo–Fr, Feiertage arbeiten</option><option value="7"'+(wd===7?" selected":"")+'>7 Tage (Mo–So)</option></select>'+(use[k]?'':'<button type="button" class="small danger" data-act="del" aria-label="Gewerk entfernen">✕</button>')+'</div>';
  }).join(""):'<div class="empty">Noch keine Gewerke. Unten eins anlegen oder beim Vorgang eintragen.</div>';
}
$("schTr").addEventListener("click",function(){ schTrRender(); $("schTrM").hidden=false });
$("schTrClose").addEventListener("click",function(){ $("schTrM").hidden=true; schRender() });
$("schTrList").addEventListener("change",function(e){
  var colEl=e.target.closest("input.gcol");
  if(colEl){ var g0=colEl.closest(".trow").getAttribute("data-g"), s0=schGet(S.project); if(!s0.tc) s0.tc={}; s0.tc[g0]=colEl.value; s0.trm=Date.now(); schPut(S.project,s0); schTrRender(); return }
  var sel=e.target.closest("select"); if(!sel) return; var g=sel.closest(".trow").getAttribute("data-g"), s=schGet(S.project);
  s.tr[g]=sdWdN(sel.value); s.trm=Date.now(); schPut(S.project,s); schTrRender();
});
$("schTrList").addEventListener("click",function(e){
  var b=e.target.closest("[data-act=del]"); if(!b) return; var g=b.closest(".trow").getAttribute("data-g"), s=schGet(S.project);
  delete s.tr[g]; s.trm=Date.now(); schPut(S.project,s); schTrRender();
});
$("schTrDef").addEventListener("click",function(){
  var s=schGet(S.project), n=0; schGwDef().forEach(function(x){ if(!Object.prototype.hasOwnProperty.call(s.tr,x.n)){ s.tr[x.n]=x.wd; n++ } if(!schHex(s.tc[x.n])) s.tc[x.n]=x.c });
  s.trm=Date.now(); schPut(S.project,s); schTrRender(); toast(n+" Standard-Gewerke übernommen.");
});
$("schTrSave").addEventListener("click",function(){
  var s=schGet(S.project), keys=Object.keys(s.tr).sort(); if(!keys.length){toast("Es gibt noch keine Gewerke im Projekt.");return}
  store.set("bf_gwdef",keys.map(function(k){return {n:k,c:schGColor(s,k),wd:sdWdN(s.tr[k])}})); toast("Gespeichert: Diese Gewerke sind jetzt die Standardliste.");
});
$("schTrAdd").addEventListener("click",function(){
  var g=$("schTrName").value.trim().slice(0,40); if(!g) return; var s=schGet(S.project);
  s.tr[g]=sdWdN($("schTrWd").value); s.trm=Date.now(); schPut(S.project,s); $("schTrName").value=""; schTrRender();
});

/* ---------- Export: CSV und PDF ---------- */
function csvCell(v){v=String(v==null?"":v); if(/^[=+\-@\t\r]/.test(v)&&!/^-?\d+([.,]\d+)?$/.test(v)) v="'"+v; return /[;"\n\r]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v}
function csvBlob(rows){return new Blob(["﻿"+rows.map(function(r){return r.map(csvCell).join(";")}).join("\r\n")+"\r\n"],{type:"text/csv;charset=utf-8"})}
function schCsv(){
  var pr=S.project; if(!pr) return; var s=schGet(pr), C=schCompute(s,sdToday(),schTaskMap(pr)), tm=schTaskMap(pr);
  var rows=[["Ebene","Bezeichnung","Art","Gewerk","Arbeitswoche","Start","Ende","Arbeitstage","Fortschritt %","Termin","Vorgänger","Aufgaben","Notiz","Zuständig","Soll-Start","Soll-Ende","Ist-Start","Ist-Ende","Abweichung Ende (Tage)","Stunden geplant","Stunden Ist"]];
  schRowsOfAll(C).forEach(function(w){
    var x=w.it, r=C.res[x.id], bz0=s.bl&&s.bl.it&&s.bl.it[x.id], dv=schDev(x,r,s.bl);
    rows.push([w.depth+1,x.n,x.ph?"Phase":x.ms?"Meilenstein":"Vorgang",x.g||"",x.ph?"":(r.wd===7?"7 Tage":r.wd===6?"5 Tage (Feiertage arbeiten)":"5 Tage"),sdFmt(r.s),x.ms?"":sdFmt(r.e),x.ms?"":r.dur,r.prog,x.ph||x.ms?"":(x.md==="f"?"fest":"automatisch"),(x.dp||[]).map(function(d){return C.by[d]?C.by[d].n:""}).filter(Boolean).join(", "),(x.tk||[]).map(function(t){return tm[t]?tm[t].was:""}).filter(Boolean).join(", "),x.nt||"",x.wv||"",bz0?sdFmt(sdNum(bz0.s)):"",bz0&&!x.ms?sdFmt(sdNum(bz0.e)):"",x.as?sdFmt(sdNum(x.as)):"",x.ae?sdFmt(sdNum(x.ae)):"",dv.d==null?"":dv.d,x.hp||"",x.hi||""]);
  });
  deliver(csvBlob(rows),safeName("Termine_"+pr)+".csv","text/csv"); schMsg("CSV erstellt. Excel öffnet sie mit Semikolon als Trenner.");
}
function schPages(pw,ph,K){
  var pr=S.project, s=schGet(pr), today=sdToday(), C=schCompute(s,today,schTaskMap(pr)), rows=schRowsOfAll(C).map(function(w){return {it:w.it,depth:w.depth,r:C.res[w.it.id]}});
  var lo=Math.min(C.ps==null?today:C.ps,today)-2, hi=Math.max(C.pe==null?today+28:C.pe,today)+7; lo-=((sdDow(lo)+6)%7); if(hi-lo<41) hi=lo+41;
  var mg=28, head=48, rh=17, hh=26, perPage=Math.max(5,Math.floor((ph-mg-head-mg-hh)/rh)), cols=[196,62,44,44,26,28], tw=cols.reduce(function(a,b){return a+b},0);
  var cx=mg+tw+8, cw=pw-mg-cx, z=cw/(hi-lo+1), pages=[], np=Math.max(1,Math.ceil(rows.length/perPage)), idxAll={}; rows.forEach(function(w,k){idxAll[w.it.id]=k});
  for(var p=0;p<np;p++){
    var cv=document.createElement("canvas"); cv.width=Math.round(pw*K); cv.height=Math.round(ph*K); var g=cv.getContext("2d"); g.scale(K,K);
    g.fillStyle="#fff"; g.fillRect(0,0,pw,ph); g.textBaseline="middle";
    g.fillStyle="#1b2320"; g.font="bold 14px sans-serif"; g.fillText("Terminplan · "+pr,mg,mg+8);
    g.font="9px sans-serif"; g.fillStyle="#5f6b66"; g.fillText("Stand "+sdFmt(today)+" · Seite "+(p+1)+" von "+np+(C.ps!=null?" · "+sdFmt(C.ps)+" bis "+sdFmt(C.pe)+" · "+C.prog+" % fertig":""),mg,mg+24);
    var y0=mg+head, chunk=rows.slice(p*perPage,(p+1)*perPage), n;
    g.fillStyle="#eef0ec"; for(n=lo;n<=hi;n++) if(sdDow(n)%6===0) g.fillRect(cx+(n-lo)*z,y0+hh,z,chunk.length*rh);
    g.strokeStyle="#cfd6d2"; g.lineWidth=.5;
    for(n=lo;n<=hi;n++) if(sdDow(n)===1){ g.beginPath(); g.moveTo(cx+(n-lo)*z,y0+hh*.5); g.lineTo(cx+(n-lo)*z,y0+hh+chunk.length*rh); g.stroke() }
    g.fillStyle="#1b2320"; g.font="bold 8px sans-serif";
    var heads=["Bezeichnung","Gewerk","Start","Ende","Tage","%"], x=mg; heads.forEach(function(h,i){ g.fillText(h,x+2,y0+hh*.62); x+=cols[i] });
    var mo=-1, seg=lo; for(n=lo;n<=hi+1;n++){ var dt=new Date(n*864e5), key=dt.getUTCFullYear()*12+dt.getUTCMonth(); if(mo<0) mo=key; if(key!==mo||n>hi){ var d0=new Date(seg*864e5); g.fillText(SC_MON[d0.getUTCMonth()].slice(0,3)+" "+d0.getUTCFullYear(),cx+(seg-lo)*z+2,y0+hh*.3); seg=n; mo=key } }
    g.font="7px sans-serif"; g.fillStyle="#5f6b66"; for(n=lo;n<=hi;n++) if(sdDow(n)===1) g.fillText("KW"+sdWeek(n),cx+(n-lo)*z+1,y0+hh*.78);
    g.strokeStyle="#1b2320"; g.lineWidth=.8; g.beginPath(); g.moveTo(mg,y0+hh); g.lineTo(pw-mg,y0+hh); g.stroke();
    chunk.forEach(function(w,k){
      var y=y0+hh+k*rh, r=w.r, it=w.it; g.strokeStyle="#e3e7e3"; g.lineWidth=.4; g.beginPath(); g.moveTo(mg,y+rh); g.lineTo(pw-mg,y+rh); g.stroke();
      g.fillStyle="#1b2320"; g.font=(r.parent?"bold ":"")+"8px sans-serif"; var tx=mg+2+w.depth*8, nm=(it.ms?"◆ ":"")+(it.n||"");
      while(nm.length>3&&g.measureText(nm).width>cols[0]-4-w.depth*8) nm=nm.slice(0,-2); g.fillText(nm,tx,y+rh/2);
      g.font="8px sans-serif"; var xx=mg+cols[0], vals=[it.g||"",sdShort(r.s),it.ms?"":sdShort(r.e),it.ms?"":String(r.dur),r.prog+""];
      vals.forEach(function(v,i){ g.fillStyle=(i===2&&r.late)?"#b3261e":"#1b2320"; g.fillText(v,xx+2,y+rh/2); xx+=cols[i+1] });
      var bx=cx+(r.s-lo)*z, bw=(r.e-r.s+1)*z, col=r.prog>=100?"#1d7a3e":r.late?"#b3261e":"#0b6b5c";
      if(it.ms){ g.fillStyle=col; g.beginPath(); g.moveTo(bx+z/2,y+3); g.lineTo(bx+z/2+6,y+rh/2); g.lineTo(bx+z/2,y+rh-3); g.lineTo(bx+z/2-6,y+rh/2); g.closePath(); g.fill() }
      else if(r.parent){ g.fillStyle="#35433d"; g.fillRect(bx,y+5,bw,4); g.fillRect(bx,y+5,2,8); g.fillRect(bx+bw-2,y+5,2,8) }
      else { g.fillStyle=col+"55"; g.fillRect(bx,y+3,bw,rh-6); g.fillStyle=col; g.fillRect(bx,y+3,bw*r.prog/100,rh-6); g.strokeStyle=r.conflict?"#b4600a":col; g.lineWidth=r.conflict?1.2:.6; g.strokeRect(bx,y+3,bw,rh-6) }
    });
    g.strokeStyle="#5f6b66"; g.lineWidth=.7; g.fillStyle="#5f6b66";
    chunk.forEach(function(w,k){
      var r=w.r; if(!r.preds) return;
      r.preds.forEach(function(pid){
        var j=idxAll[pid]-p*perPage; if(j<0||j>=chunk.length) return; var q=C.res[pid];
        var pts=schDepPts(cx+(q.e+1-lo)*z,y0+hh+j*rh+rh/2,cx+(r.s-lo)*z,y0+hh+k*rh+rh/2);
        g.beginPath(); pts.forEach(function(a,i){ if(i)g.lineTo(a[0],a[1]); else g.moveTo(a[0],a[1]) }); g.stroke();
        var e=pts[pts.length-1]; g.beginPath(); g.moveTo(e[0],e[1]); g.lineTo(e[0]-3.5,e[1]-2.2); g.lineTo(e[0]-3.5,e[1]+2.2); g.closePath(); g.fill();
      });
    });
    if(today>=lo&&today<=hi){ g.strokeStyle="#b3261e"; g.lineWidth=.9; var tx2=cx+(today-lo)*z+z/2; g.beginPath(); g.moveTo(tx2,y0+hh); g.lineTo(tx2,y0+hh+chunk.length*rh); g.stroke() }
    pages.push(cv);
  }
  return pages;
}
function schPdfBlob(cvs,pw,ph,cb){
  var jp=[];
  (function next(i){
    if(i>=cvs.length) return build();
    cvs[i].toBlob(function(b){ b.arrayBuffer().then(function(buf){ jp.push({w:cvs[i].width,h:cvs[i].height,d:new Uint8Array(buf)}); next(i+1) }) },"image/jpeg",0.92);
  })(0);
  function build(){
    var objs=[null,null], kids=[];
    function add(by){objs.push(by);return objs.length}
    function stream(d,data){return cat([u8(d.replace("LEN",String(data.length))+"\nstream\n"),data,u8("\nendstream")])}
    jp.forEach(function(q){
      var im=add(stream("<< /Type /XObject /Subtype /Image /Width "+q.w+" /Height "+q.h+" /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length LEN >>",q.d));
      var c=add(stream("<< /Length LEN >>",u8("q "+pw+" 0 0 "+ph+" 0 0 cm /Im1 Do Q")));
      kids.push(add(u8("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 "+pw+" "+ph+"] /Contents "+c+" 0 R /Resources << /XObject << /Im1 "+im+" 0 R >> >> >>")));
    });
    objs[0]=u8("<< /Type /Catalog /Pages 2 0 R >>"); objs[1]=u8("<< /Type /Pages /Kids ["+kids.map(function(k){return k+" 0 R"}).join(" ")+"] /Count "+kids.length+" >>");
    var out=[u8("%PDF-1.4\n")], xr="xref\n0 "+(objs.length+1)+"\n0000000000 65535 f \n", pos=9;
    objs.forEach(function(o,i){ var h=u8((i+1)+" 0 obj\n"), t=u8("\nendobj\n"); xr+=("0000000000"+pos).slice(-10)+" 00000 n \n"; out.push(h,o,t); pos+=h.length+o.length+t.length });
    out.push(u8(xr+"trailer\n<< /Size "+(objs.length+1)+" /Root 1 0 R >>\nstartxref\n"+pos+"\n%%EOF"));
    cb(new Blob([cat(out)],{type:"application/pdf"}),cvs.length);
  }
}
function schPdf(toTeam){
  var pr=S.project; if(!pr) return; var C=schCompute(schGet(pr),sdToday(),schTaskMap(pr)); if(!C.n){schMsg("Es gibt noch keine Termine.");return}
  var pw=1191, ph=842; schMsg("Erstelle PDF …");
  schPdfBlob(schPages(pw,ph,2),pw,ph,function(blob,np){
    var d=new Date(), name="Terminplan_"+safeName(pr)+"_"+d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())+"_"+pad(d.getHours())+pad(d.getMinutes())+".pdf";
    if(!toTeam){ deliver(blob,name,"application/pdf"); schMsg("PDF (A3 quer, "+np+" Seite"+(np>1?"n":"")+") erstellt."); return }
    var cfg=getCfg(); if(!cfg||!cfg.url||!cfg.key){schMsg("Bitte zuerst die Verbindung (Flow) einrichten.","bad");return}
    if(!online()){schMsg("Offline. Bitte später erneut versuchen oder das PDF laden.","bad");return}
    toB64(blob).then(function(b64){return sendFile(cfg,{project:projForFlow(pr),location:"",filename:name,data:b64,area:PLAN_AREA})}).then(function(r){
      if(r==="ok"||r==="dup") schMsg("PDF liegt in „Plaene“ im Team.");
      else if(r==="bad") schMsg("Der Flow lehnt das PDF ab (Flow muss PDF in „Plaene“ erlauben).","bad");
      else if(r==="nofolder") schMsg("Projektordner oder „Plaene“ fehlt im Team.","bad");
      else if(r==="auth") schMsg("Schlüssel abgelehnt (401).","bad");
      else schMsg("Senden nicht möglich (Netz). Bitte später erneut versuchen.","bad");
    });
  });
}
$("schPdf").addEventListener("click",function(){schPdf(false)});
$("schPdfT").addEventListener("click",function(){schPdf(true)});
$("schCsv").addEventListener("click",schCsv);

/* ---------- Statistik je Projekt ---------- */
function stBar(parts,total){
  var t=total||parts.reduce(function(a,p){return a+p[1]},0)||1;
  return '<div class="stbar">'+parts.filter(function(p){return p[1]>0}).map(function(p){return '<i class="seg '+p[0]+'" style="width:'+(p[1]/t*100).toFixed(2)+'%" title="'+esc(p[2])+': '+p[1]+'"></i>'}).join("")+'</div>';
}
function stRender(){
  var pr=S.project; if(!pr) return;
  var list=tkList(pr), today=sdToday(), iso=sdStr(today), n={offen:0,"in Arbeit":0,erledigt:0}, late=0, due7=0, who={};
  list.forEach(function(t){
    n[t.status]=(n[t.status]||0)+1; var open=t.status!=="erledigt", isLate=open&&tkIsoLate(t.bis);
    if(isLate) late++; if(open&&/^\d{4}-\d{2}-\d{2}$/.test(t.bis||"")){ var dn=sdNum(t.bis)-today; if(dn>=0&&dn<=7) due7++ }
    var w=(t.wer||"").trim()||"niemand", o=who[w]||(who[w]={e:0,a:0,o:0,l:0}); if(t.status==="erledigt") o.e++; else { if(t.status==="in Arbeit") o.a++; else o.o++; if(isLate) o.l++ }
  });
  var tot=list.length, pct=tot?Math.round(n.erledigt/tot*100):0, h="";
  $("stTitle").textContent="Statistik · "+pr;
  h+='<h2 style="margin-top:4px">Aufgaben</h2>';
  if(!tot) h+='<div class="empty">Noch keine Aufgaben im Projekt.</div>';
  else {
    h+='<div class="sttiles"><div class="stt"><b>'+tot+'</b><span>gesamt</span></div><div class="stt"><b>'+n.offen+'</b><span>offen</span></div><div class="stt"><b>'+n["in Arbeit"]+'</b><span>in Arbeit</span></div><div class="stt ok"><b>'+n.erledigt+'</b><span>erledigt</span></div><div class="stt'+(late?" bad":"")+'"><b>'+late+'</b><span>überfällig</span></div><div class="stt"><b>'+due7+'</b><span>fällig in 7 Tagen</span></div></div>';
    h+=stBar([["e",n.erledigt,"erledigt"],["a",n["in Arbeit"],"in Arbeit"],["o",n.offen,"offen"],["b",n.blockiert||0,"blockiert"]],tot)+'<div class="stleg"><span><i class="seg e"></i>erledigt '+n.erledigt+'</span><span><i class="seg a"></i>in Arbeit '+n["in Arbeit"]+'</span><span><i class="seg o"></i>offen '+n.offen+'</span><span>'+pct+' % erledigt</span></div>';
    var ks=Object.keys(who).sort(function(a,b){var x=who[a],y=who[b]; return (y.o+y.a)-(x.o+x.a)||(y.e-x.e)||a.localeCompare(b)}), mx=Math.max.apply(null,ks.map(function(k){var x=who[k];return x.e+x.a+x.o}));
    h+='<h2>Aufgaben je Person</h2><div class="stwho">'+ks.slice(0,15).map(function(k){var x=who[k], sum=x.e+x.a+x.o; return '<div class="stw"><span class="stn">'+esc(k)+'</span><div class="stbw" style="width:'+(sum/mx*100).toFixed(1)+'%">'+stBar([["e",x.e,"erledigt"],["a",x.a,"in Arbeit"],["o",x.o,"offen"]],sum)+'</div><span class="stv">'+x.e+' / '+sum+(x.l?' · <b class="bad">'+x.l+' überfällig</b>':'')+'</span></div>'}).join("")+(ks.length>15?'<div class="help">… und '+(ks.length-15)+' weitere Personen.</div>':'')+'</div>';
  }
  if(tot){
    var bySt={}; list.forEach(function(t){ var q=pjStOf(pr,t), o=bySt[q.n]||(bySt[q.n]={c:q.c,n:0}); o.n++ });
    h+='<h3 class="sth">Aufgaben nach Status</h3><div class="stleg">'+Object.keys(bySt).map(function(k){return '<span><i class="stchip" style="background:'+esc(pjColor(bySt[k].c))+'">'+esc(k)+'</i> '+bySt[k].n+'</span>'}).join("")+'</div>';
  }
  var s=schGet(pr), C=schCompute(s,today,schTaskMap(pr));
  h+='<h2>Terminplan</h2>';
  if(!C.n) h+='<div class="empty">Noch kein Terminplan. Unter „Termine“ Phasen und Vorgänge anlegen.</div>';
  else {
    var live=schLive(s), np=live.filter(function(x){return x.ph}).length, nm=live.filter(function(x){return x.ms}).length, nv=live.length-np-nm;
    h+='<div class="sttiles"><div class="stt"><b>'+C.prog+' %</b><span>fertig</span></div><div class="stt"><b>'+np+'</b><span>Phasen</span></div><div class="stt"><b>'+nv+'</b><span>Vorgänge</span></div><div class="stt"><b>'+nm+'</b><span>Meilensteine</span></div><div class="stt'+(C.nLate?" bad":"")+'"><b>'+C.nLate+'</b><span>überfällig</span></div><div class="stt'+(C.nConf?" warn":"")+'"><b>'+C.nConf+'</b><span>Konflikte</span></div></div>';
    h+='<div class="stbar"><i class="seg e" style="width:'+C.prog+'%"></i></div><div class="stleg"><span>Zeitraum '+(C.ps!=null?sdFmt(C.ps)+" bis "+sdFmt(C.pe):"–")+'</span>'+(C.pe!=null?'<span>'+(C.pe>=today?"noch "+(C.pe-today)+" Kalendertage bis zum Ende":"Ende überschritten um "+(today-C.pe)+" Tage")+'</span>':'')+'</div>';
    var lateL=[], soon=[];
    Object.keys(C.res).forEach(function(id){ var r=C.res[id], x=C.by[id]; if(r.parent) return; if(r.late) lateL.push({x:x,r:r}); else if(r.s>=today&&r.s<=today+14&&r.prog<100) soon.push({x:x,r:r}) });
    lateL.sort(function(a,b){return a.r.e-b.r.e}); soon.sort(function(a,b){return a.r.s-b.r.s});
    function li(a){return a.slice(0,8).map(function(q){return '<div class="stli"><b>'+esc(q.x.n)+'</b><span>'+esc(q.x.g||"")+(q.x.g?" · ":"")+sdShort(q.r.s)+(q.x.ms?"":"–"+sdShort(q.r.e))+' · '+q.r.prog+' %</span></div>'}).join("")+(a.length>8?'<div class="help">… und '+(a.length-8)+' weitere.</div>':"")}
    if(lateL.length) h+='<h3 class="sth bad">Überfällig</h3>'+li(lateL);
    if(soon.length) h+='<h3 class="sth">Beginnen in den nächsten 14 Tagen</h3>'+li(soon);
    var byG={}; live.forEach(function(x){ if(x.ph||x.ms) return; var g=x.g||"(ohne Gewerk)", r=C.res[x.id], o=byG[g]||(byG[g]={n:0,p:0,l:0}); o.n++; o.p+=r.prog; if(r.late) o.l++ });
    var gk=Object.keys(byG).sort(); if(gk.length) h+='<h3 class="sth">Fortschritt je Gewerk</h3><div class="stwho">'+gk.map(function(g){var o=byG[g], pc=Math.round(o.p/o.n); return '<div class="stw"><span class="stn">'+esc(g)+(s.tr[g]===7?" · 7 T":"")+'</span><div class="stbw" style="width:100%"><div class="stbar"><i class="seg e" style="width:'+pc+'%"></i></div></div><span class="stv">'+pc+' % · '+o.n+' Vorg.'+(o.l?' · <b class="bad">'+o.l+' überfällig</b>':'')+'</span></div>'}).join("")+'</div>';
  }
  if(C.n){
    h+='<h2>Soll-Ist</h2>';
    var live2=schLive(s).filter(function(x){return !x.ph});
    if(!s.bl||!s.bl.m) h+='<div class="empty">Noch kein Soll-Plan. Im Terminplan mit „Soll einfrieren“ den geplanten Stand festhalten. Danach siehst du hier jede Abweichung.</div>';
    else {
      var dv=[], sumD=0, nD=0, hp=0, hi=0;
      live2.forEach(function(x){ var r=C.res[x.id], q=schDev(x,r,s.bl); if(q.d!=null){ dv.push({x:x,d:q.d}); sumD+=q.d; nD++ } hp+=x.hp||0; hi+=x.hi||0 });
      var worse=dv.filter(function(q){return q.d>0}).sort(function(a,b){return b.d-a.d}), better=dv.filter(function(q){return q.d<0}).length;
      h+='<div class="sttiles"><div class="stt"><b>'+nD+'</b><span>im Soll-Plan</span></div><div class="stt'+(worse.length?" bad":"")+'"><b>'+worse.length+'</b><span>später als Soll</span></div><div class="stt"><b>'+better+'</b><span>früher als Soll</span></div><div class="stt"><b>'+(nD?(sumD/nD>0?"+":"")+(Math.round(sumD/nD*10)/10).toString().replace(".",","):"0")+'</b><span>Ø Tage Abweichung</span></div>'+((hp||hi)?'<div class="stt"><b>'+hi+' / '+hp+'</b><span>Stunden Ist / Soll</span></div>':'')+'</div>';
      h+='<div class="help">Soll eingefroren am '+new Date(s.bl.t||s.bl.m).toLocaleDateString("de-DE")+'. Abweichung = Ist-Ende (sonst geplantes Ende) gegen Soll-Ende, in Kalendertagen.</div>';
      if(worse.length) h+='<h3 class="sth bad">Größte Verspätungen</h3>'+worse.slice(0,8).map(function(q){return '<div class="stli"><b>'+esc(q.x.n)+'</b><span>'+esc(q.x.wv||q.x.g||"")+' · +'+q.d+' Tage</span></div>'}).join("");
    }
  }
  var nPh=S.photos.filter(function(p){return p.project===pr&&!p.deleted}).length, nNo=S.notes.filter(function(x){return x.project===pr&&!x.deleted&&!noteEmpty(x)}).length, nPl=plansOf().length;
  h+='<h2>Inhalte auf diesem Gerät</h2><div class="sttiles"><div class="stt"><b>'+nPh+'</b><span>Fotos</span></div><div class="stt"><b>'+nNo+'</b><span>Notizen</span></div><div class="stt"><b>'+nPl+'</b><span>Pläne</span></div><div class="stt"><b id="stFl">…</b><span>Grundrisse</span></div></div>';
  h+='<p class="hint">Die Zahlen gelten für das gewählte Projekt und den Stand dieses Geräts (nach dem letzten Abgleich mit Teams). Überfällig heißt: Frist oder Ende liegt vor heute ('+sdFmt(today)+') und die Arbeit ist nicht abgeschlossen.</p>';
  $("stBody").innerHTML=h;
  openDB().then(function(){return dbAllS("floors")}).then(function(l){ var e=$("stFl"); if(e) e.textContent=l.filter(function(f){return f.project===pr}).length }).catch(function(){ var e=$("stFl"); if(e) e.textContent="–" });
}
function stOpen(){
  if(!S.project){toast("Bitte zuerst ein Projekt wählen.");return}
  $("stats").hidden=false; stRender(); tkSync(false).then(function(){ if(!$("stats").hidden) stRender() });
}
function stCsvTasks(){
  var pr=S.project; if(!pr) return; var rows=[["Was","Wer","Bis","Status","Überfällig"]];
  tkList(pr).forEach(function(t){ rows.push([t.was,t.wer||"",tkDate(t.bis||""),t.status,t.status!=="erledigt"&&tkIsoLate(t.bis)?"ja":"nein"]) });
  deliver(csvBlob(rows),safeName("Aufgaben_"+pr)+".csv","text/csv");
}
$("statBtn").addEventListener("click",stOpen);
$("stClose").addEventListener("click",function(){$("stats").hidden=true});
$("stCsvT").addEventListener("click",stCsvTasks);
$("stCsvS").addEventListener("click",schCsv);
