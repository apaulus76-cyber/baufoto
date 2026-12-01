/* BauLog: weitere Bauteile und Varianten: Möbel-Typen mit Standardmaßen, Technik (Verteiler, Kompressor, Absaugung), Heizkörper/Klima/Lüftung, Türvarianten (Glas, Zarge, Schwelle), Boden- und Deckenaufbau je Raum, eigene Möbel als Vorlage. Maße sind übliche Richtwerte (bitte am Bau/Hersteller prüfen). */
(function(){
  "use strict";
  function add(T,list,cat,extra){ list.forEach(function(q){ var o={n:q[1],c:q[2],cat:cat}; for(var i=3;i<q.length;i++){ var kv=q[i]; o[kv[0]]=kv[1] } Object.keys(extra||{}).forEach(function(k){ if(o[k]===undefined) o[k]=extra[k] }); T[q[0]]=o }) }
  /* ---------- Möbel ---------- */
  var B=function(k,n,c,w,d,h){ return [k,n,c,["mb","base"],["w",w],["d",d],["h",h]] };
  var W=function(k,n,c,w,d,h,z){ return [k,n,c,["mb","wall"],["w",w],["d",d],["h",h],["z",z||1400]] };
  var H=function(k,n,c,w,d,h){ return [k,n,c,["mb","tall"],["w",w],["d",d],["h",h]] };
  var P=function(k,n,c,w,d,h,z){ return [k,n,c,["mb","top"],["w",w],["d",d],["h",h]].concat(z!=null?[["z",z]]:[]) };
  add(FV_MB,[
    B("base30","Unterschrank 30","US30",300,600,720),B("base40","Unterschrank 40","US40",400,600,720),B("base45","Unterschrank 45","US45",450,600,720),B("base90","Unterschrank 90","US90",900,600,720),B("base100","Unterschrank 100","US100",1000,600,720),B("base120","Unterschrank 120","US120",1200,600,720),
    B("baseaz","Auszug-Unterschrank 60","USA60",600,600,720),B("corner","Eckunterschrank 90×90","EUS",900,900,720),B("cont","Rollcontainer","RC",400,550,600),
    W("wall30","Oberschrank 30","OS30",300,350,720),W("wall40","Oberschrank 40","OS40",400,350,720),W("wall50","Oberschrank 50","OS50",500,350,720),W("wall80","Oberschrank 80","OS80",800,350,720),W("wall100","Oberschrank 100","OS100",1000,350,720),W("wallkl","Oberschrank mit Klappe 80","OSK80",800,350,360,1700),
    H("tall30","Hochschrank 30","HS30",300,600,2100),H("tall40","Hochschrank 40","HS40",400,600,2100),H("tall50","Hochschrank 50","HS50",500,600,2100),H("tall80","Hochschrank 80","HS80",800,600,2100),H("tall100","Hochschrank 100","HS100",1000,600,2100),H("apo","Apothekerschrank 30","AP30",300,600,2100),
    B("bz","Behandlungszeile (Länge 1800)","BZ",1800,600,900),B("sz","Spülzeile (Länge 2400)","SPZ",2400,600,900),B("stz","Sterilisationszeile (Länge 2400)","STZ",2400,650,900),B("rz","Röntgen-/Geräteschrank 60","RGS",600,600,1800),
    P("desk","Empfangstheke gerade (2000×700)","ET",2000,700,1100,0),P("deskh","Empfangstheke Hochteil (1200×350)","ETH",1200,350,1100,0),P("sched","Schreibtisch 160×80","SCH",1600,800,740,0),P("tab","Tisch 120×80","TI",1200,800,740,0),P("tabr","Besprechungstisch 200×100","BT",2000,1000,740,0),
    P("chair","Stuhl","ST",450,450,450,0),P("chairb","Bürostuhl","BS",600,600,450,0),P("bench","Wartebank 3-Sitzer","WB3",1500,500,450,0),P("sofa","Sofa 2-Sitzer","SO2",1600,850,450,0),P("tabs","Beistelltisch 60×60","BTI",600,600,500,0),
    H("shelf","Regal 80×30","RG",800,300,2000),H("shelf2","Regal 100×40","RG100",1000,400,2000),H("ward","Garderobe 100","GA",1000,350,1800),H("kopier","Kopierer/Drucker-Schrank","KS",700,650,1000),H("pc","Aktenschrank 100","AS100",1000,450,1950)
  ],"moe");
  /* ---------- Technik, Heizung, Klima, Lüftung ---------- */
  FV_CAT.tec="Technik"; (function(){ var l=FV_CAT.lei; delete FV_CAT.lei; FV_CAT.lei=l })();
  var cc=FV_CAT; var order=["bau","moe","el","dat","lic","was","den","hz","tec","lei"],nc={}; order.forEach(function(k){ if(cc[k]) nc[k]=cc[k] }); Object.keys(cc).forEach(function(k){ if(!nc[k]) nc[k]=cc[k]; delete cc[k] }); Object.keys(nc).forEach(function(k){ cc[k]=nc[k] });
  FV_CATC.tec="#6a1b9a";
  var S=function(k,n,c,cat,z,mount,w,d,g){ var r=[k,n,c,["z",z],["mount",mount]]; if(w) r.push(["w",w],["d",d]); if(g) r.push(["g",g]); return r };
  add(FV_SYM,[
    S("hk600","Heizkörper 600×1000","HK1",null,300,"wall",1000,100),S("hk1400","Heizkörper 600×1400","HK14",null,300,"wall",1400,100),S("hk1800","Heizkörper 600×1800","HK18",null,300,"wall",1800,100),S("hkbad","Handtuchheizkörper 500×1200","HKB",null,300,"wall",500,100),S("hkk","Bodenkonvektor 2000","BKV",null,0,"wall",2000,200),
    S("klk","Klima-Kassettengerät 840×840","KLK",null,2600,"free",840,840),S("kls","Klima-Wandgerät 900×300","KLW",null,2200,"wall",900,300),S("klt","Klima-Truhengerät 1000×250","KLT",null,200,"wall",1000,250),S("klau","Klima-Außengerät 900×350","KLA",null,0,"free",900,350),
    S("zu","Zuluftauslass (Decke)","ZU",null,2600,"free",null,null,"circle"),S("ab","Abluftauslass (Decke)","AB",null,2600,"free",null,null,"circle"),S("zuw","Zuluft Wand","ZUW",null,2200,"wall",null,null,"circle"),S("lg","Lüftungsgerät 1000×600","LG",null,2400,"free",1000,600),S("lkn","Lüftungskanal-Durchführung 300×200","LK",null,2400,"wall",300,200)
  ],"hz");
  add(FV_SYM,[
    S("uv","Unterverteilung 600×200","UV",null,1500,"wall",600,200),S("hv","Hauptverteiler 800×250","HV",null,1500,"wall",800,250),S("komp","Kompressor 600×700","KOM",null,0,"free",600,700),S("kompk","Kompressor im Schallschutzgehäuse 700×800","KOS",null,0,"free",700,800),
    S("saug","Saugmaschine / Absauganlage 500×600","SAU",null,0,"free",500,600),S("amal","Amalgamabscheider 300×400","AMA",null,0,"free",300,400),S("wa","Wasseraufbereitung 350×500","WAU",null,0,"free",350,500),S("usv","USV / Notstrom 400×600","USV",null,0,"free",400,600),S("serv","Server-/Datenschrank 600×800","SRV",null,0,"free",600,800),S("kab","Kabelrinne / Schacht-Durchführung 300","KR",null,2400,"wall",300,100)
  ],"tec");
  /* ---------- Möbel-Vorlagen (eigene Möbel) ---------- */
  function ud(){ var l=store.get("bf_mbvorlagen",[]); return Array.isArray(l)?l.filter(function(q){ return q&&q.id&&q.n&&q.w&&q.d }):[] }
  function reg(){ ud().forEach(function(q){ FV_MB["u_"+q.id]={n:"★ "+q.n,c:q.c||"EM",mb:q.mb||"base",w:q.w,d:q.d,h:q.h||800,z:q.z||0,cat:"moe",ut:1} }) }
  reg();
  /* ---------- Panels: Möbel speichern, Tür, Raum ---------- */
  var _ph=window.fvPanelHtml;
  function esc2(t){ return String(t==null?"":t).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]}) }
  function sel(id,opts,cur){ return '<select id="'+id+'">'+opts.map(function(q){ var v=Array.isArray(q)?q[0]:q,l=Array.isArray(q)?q[1]:q; return '<option value="'+esc2(v)+'"'+(String(cur||"")===String(v)?' selected':'')+'>'+esc2(l)+'</option>' }).join("")+'</select>' }
  function doorHtml(o){
    return '<div class="edhelp"><b>Tür-Variante</b> · Ausführung für Planung und Stückliste:</div><div class="row"><label class="snap">Glas '+sel("btGl",[["","Vollblatt"],["lich","Lichtausschnitt"],["voll","Ganzglas"]],o.glas)+'</label><label class="snap">Zarge '+sel("btZa",[["","nicht angegeben"],["stahl","Stahlzarge"],["holz","Holzzarge"],["umf","Umfassungszarge"],["blend","Blockzarge"]],o.zarge)+'</label><label class="snap">Schwelle '+sel("btSw",[["","nicht angegeben"],["ohne","ohne Schwelle"],["abs","Absenkdichtung"],["sw20","Schwelle 20 mm"],["bf","barrierefrei (max. 20 mm)"]],o.schw)+'</label><label class="snap">Brandschutz '+sel("btBs",[["","keiner"],["T30","T30"],["T60","T60"],["T90","T90"],["RS","Rauchschutz"]],o.fire)+'</label></div>';
  }
  function roomHtml(key){
    var d=((fv.f.rooms||{})[key])||{},a=d.ab||{};
    return '<div class="edhelp"><b>Boden- und Deckenaufbau</b> · Höhen für die Kontrolle und die Raumbeschriftung:</div><div class="row"><label class="snap">Estrich '+sel("btEs",[["","nicht angegeben"],["zem","Zementestrich"],["anh","Anhydritestrich"],["tro","Trockenestrich"],["gus","Gussasphalt"]],a.es)+'</label><label class="snap">Aufbauhöhe (mm) <input type="text" id="btEh" inputmode="numeric" value="'+(a.eh||"")+'" style="width:66px;min-height:34px;font-size:16px"></label><label class="snap">Belag '+sel("btBe",[["","nicht angegeben"],["vin","Vinyl/Linoleum"],["fli","Fliesen"],["par","Parkett"],["epo","Epoxid/Beschichtung"],["tep","Teppich"]],a.be)+'</label></div><div class="row"><label class="snap">Decke '+sel("btDe",[["","Rohdecke"],["gkb","abgehängt GKB"],["ras","Rasterdecke 625×625"],["aku","Akustikdecke"],["blech","Kassettendecke"]],a.de)+'</label><label class="snap">UK abgehängt (mm ab OKFF) <input type="text" id="btDh" inputmode="numeric" value="'+(a.dh||"")+'" style="width:66px;min-height:34px;font-size:16px"></label></div>';
  }
  function furnHtml(o){
    var t=fvT(o.type); if(!t||!t.mb||t.mb==="top"&&t.ut) return "";
    return '<div class="row"><label class="snap">Name der Vorlage <input type="text" id="btVn" maxlength="30" value="'+esc2((o.name||"").replace(/^★ /,""))+'" placeholder="z. B. Kühlschrank" style="width:170px;min-height:36px;font-size:16px"></label><button type="button" data-a="btVs">Als Vorlage speichern</button>'+(t.ut?'<button type="button" class="danger" data-a="btVd">Vorlage löschen</button>':'')+'</div>';
  }
  window.fvPanelHtml=function(){
    var h=_ph.apply(this,arguments);
    if(!window.fv||!fv.f||fv.mode!=="sel"||fv.panel) return h;
    var ex="";
    if(fv.selO!=null){ var o=fvO(fv.selO); if(o){ if(o.type==="door") ex=doorHtml(o); else if(fvT(o.type).mb&&!fvT(o.type).wall) ex=furnHtml(o) } }
    else if(fv.selR!=null) ex=roomHtml(fv.selR);
    if(ex) h=h.indexOf('<div class="help" id="fvMsg"')>=0?h.replace('<div class="help" id="fvMsg"',ex+'<div class="help" id="fvMsg"'):h+ex;
    return h;
  };
  document.addEventListener("change",function(e){
    var t=e.target,id=t&&t.id||""; if(!/^bt[A-Z]/.test(id)||!window.fv||!fv.f) return;
    if(/^bt(Gl|Za|Sw|Bs)$/.test(id)){ var o=fvO(fv.selO); if(!o) return; fvPush(); var k={btGl:"glas",btZa:"zarge",btSw:"schw",btBs:"fire"}[id]; if(t.value) o[k]=t.value; else delete o[k]; fvTouch(); fvDraw(); return }
    if(/^bt(Es|Eh|Be|De|Dh)$/.test(id)){ var key=fv.selR; if(key==null) return; fvPush(); fv.f.rooms=fv.f.rooms||{}; var d=fv.f.rooms[key]=fv.f.rooms[key]||{}; d.ab=d.ab||{};
      var m={btEs:"es",btBe:"be",btDe:"de"}[id]; if(m){ if(t.value) d.ab[m]=t.value; else delete d.ab[m] } else { var v=parseFloat(String(t.value).replace(",",".")); var kk=id==="btEh"?"eh":"dh"; if(isFinite(v)&&v>0&&v<10000) d.ab[kk]=Math.round(v); else delete d.ab[kk] }
      fvTouch(); fvDraw() }
  });
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("#fvPanel [data-a=btVs],#fvPanel [data-a=btVd]"); if(!b||!fv.f) return; var o=fvO(fv.selO); if(!o) return; var t=fvT(o.type);
    if(b.getAttribute("data-a")==="btVd"){ var id=String(o.type).replace(/^u_/,""); store.set("bf_mbvorlagen",ud().filter(function(q){ return q.id!==id })); delete FV_MB[o.type]; fvRenderPanel(); fvMsg("Vorlage gelöscht. Bereits gesetzte Möbel bleiben im Plan sichtbar.","ok"); return }
    var nm=((document.getElementById("btVn")||{}).value||"").trim(); if(!nm){ fvMsg("Bitte einen Namen für die Vorlage eingeben.","bad"); return }
    var l=ud().filter(function(q){ return q.n.toLowerCase()!==nm.toLowerCase() }),id2="v"+Date.now().toString(36);
    l.push({id:id2,n:nm,c:nm.slice(0,4).toUpperCase(),mb:t.mb==="top"?"top":(t.mb||"base"),w:Math.round(o.w||t.w),d:Math.round(o.d||t.d),h:Math.round(o.h||t.h||800),z:Math.round(o.z||t.z||0)});
    store.set("bf_mbvorlagen",l); Object.keys(FV_MB).forEach(function(k){ if(FV_MB[k].ut) delete FV_MB[k] }); reg(); fvRenderPanel(); fvMsg("Vorlage „"+nm+"“ gespeichert, sie steht unter Möbel (★).","ok");
  });
  /* Raumbeschriftung: Aufbau als zweite Zeile */
  var ES={zem:"Zementestrich",anh:"Anhydritestrich",tro:"Trockenestrich",gus:"Gussasphalt"},BE={vin:"Vinyl/Linoleum",fli:"Fliesen",par:"Parkett",epo:"Epoxid",tep:"Teppich"},DE={gkb:"Decke GKB",ras:"Rasterdecke",aku:"Akustikdecke",blech:"Kassettendecke"};
  window.btRoomText=function(d){ var a=d&&d.ab; if(!a) return ""; var p=[]; if(a.es||a.eh) p.push((ES[a.es]||"Estrich")+(a.eh?" "+a.eh+" mm":"")); if(a.be) p.push(BE[a.be]); if(a.de||a.dh) p.push((DE[a.de]||"Decke abg.")+(a.dh?" UK "+a.dh:"")); return p.join(" · ") };
  var _pp=window.fvPaintPlan;
  window.fvPaintPlan=function(x,view,W,H,o){
    _pp.apply(this,arguments);
    if(!window.fv||!fv.f||!fv.f.rooms) return; var s=view.s,fs=(o&&o.fs)||13;
    fvRooms().forEach(function(r){ var d=fv.f.rooms[r.key],tx=btRoomText(d); if(!tx) return; var cx=0,cy=0,n=r.nodes.length; r.nodes.forEach(function(k){ var p=fvN(k); cx+=p.x/n; cy+=p.y/n });
      x.save(); x.font="500 "+fs*0.78+"px system-ui,Arial,sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.lineWidth=3; x.strokeStyle="rgba(255,255,255,.92)"; x.fillStyle="#4a5d73"; var px=cx*s+view.tx,py=cy*s+view.ty+fs*2.1; x.strokeText(tx,px,py); x.fillText(tx,px,py); x.restore() });
  };
})();
