"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog: Grundriss-Editor (Schritt 1): Wände mit freien Winkeln, Maße tippen, Maße sperren, Unterlage mit Maßstab, Kontrolle, Export mit Legende.
   Alle Maße in Millimetern. Gespeichert wird auf dem Gerät (Datenbank "floors"). Export als Planbild geht über die Pläne in den Team-Ordner Plaene. */
var fv={shKind:"free",selS:null,shDraw:null,selPin:null,objCat:"bau",mvWhat:"plan",showAng:false,selO:null,selR:null,drawKind:"wall",objType:"door",hadPinch:false,f:null,mode:"sel",sel:null,selN:null,chain:null,ptr:{},s:0.1,tx:0,ty:0,drag:null,pan:null,pinch:null,undo:[],cal:null,legend:true,snap:true,panel:"",mouse:null,moveEnd:"b",imgUrl:null,img:null,list:[],saveT:null,delArm:0};
var FV_OT={
  door:{n:"Tür",c:"T",wall:true,w:900,h:2100,sill:0},
  window:{n:"Fenster",c:"F",wall:true,w:1200,h:1400,sill:900},
  hole:{n:"Durchbruch",c:"DB",wall:true,w:300,h:300,sill:1000},
  niche:{n:"Wandnische",c:"N",wall:true,w:600,h:1500,sill:800,d:150},
  column:{n:"Stütze",c:"St",w:300,d:300,h:2600},
  roundcol:{n:"Rundstütze",c:"RSt",w:300,d:300,h:2600,round:true},
  shaft:{n:"Schacht",c:"Sch",w:500,d:500,h:2600},
  pier:{n:"Mauervorsprung",c:"MV",w:250,d:1000,h:2600},
  beam:{n:"Unterzug / Deckenträger",c:"UZ",w:300,d:3000,h:400,z:2300,beam:true},
  shutter:{n:"Rollladenkasten",c:"RK",wall:true,w:1500,h:250,sill:2000},
  stairs:{n:"Treppe",c:"Tr",w:1000,d:3000,h:2800,fx:"stairs"},
  lift:{n:"Aufzug",c:"AZ",w:1100,d:1400,h:2200,fx:"lift"},
  podest:{n:"Podest",c:"Pod",w:1500,d:1500,h:150,fx:"podest"},
  step:{n:"Türschwelle / Höhenversprung",c:"HV",w:900,d:150,h:30,fx:"step"},
  duct:{n:"Bodenkanal",c:"BK",w:3000,d:120,h:50,fx:"duct"}
};
var FV_MB={
  base50:{n:"Unterschrank 50",c:"US50",mb:"base",w:500,d:600,h:720},
  base60:{n:"Unterschrank 60",c:"US60",mb:"base",w:600,d:600,h:720},
  base80:{n:"Unterschrank 80",c:"US80",mb:"base",w:800,d:600,h:720},
  wall60:{n:"Oberschrank 60",c:"OS60",mb:"wall",w:600,d:350,h:720,z:1400},
  tall60:{n:"Hochschrank 60",c:"HS60",mb:"tall",w:600,d:600,h:2100},
  top:{n:"Arbeitsplatte (Länge frei)",c:"AP",mb:"top",w:1200,d:600,h:40},
  basin:{n:"Waschbecken",c:"WB",mb:"basin",w:600,d:450,h:200},
  hbasin:{n:"Handwaschbecken",c:"HWB",mb:"basin",w:450,d:350,h:200},
  free:{n:"Schrank frei (eigene Maße)",c:"SF",mb:"base",w:800,d:500,h:800},
  freet:{n:"Hochschrank/Gerät frei",c:"HF",mb:"tall",w:600,d:600,h:1800},
  sink:{n:"Einbauspüle",c:"SP",mb:"sink",w:860,d:500,h:200}
};
Object.keys(FV_MB).forEach(function(k){FV_MB[k].cat="moe"});
/* Geräte-Bibliothek (Röntgen): Mindest-Raumbedarf und empfohlener Wandabstand nach Herstellerangaben, abgelesen aus der Zusammenstellung
   „Positionierung Röntgengeräte“ (Henry Schein / Architekturbüro Rabl, Stand 09/2019). Maße in mm, Breite x Tiefe. Richtwerte: vor Ort mit dem Herstellerblatt prüfen. */
var FV_DEVLIB=[
  {id:"vps",n:"Dürr Vista Pano S (Wandhalterung)",c:"VPS",mf:"Dürr Dental",w:1000,d:1300,rec:1745},
  {id:"vvx",n:"Dürr Vista VoX S 2D/3D",c:"VVX",mf:"Dürr Dental",w:1700,d:1700,rec:0},
  {id:"vvxb",n:"Dürr Vista VoX S 2D/3D barrierefrei",c:"VVXb",mf:"Dürr Dental",w:2020,d:2100,rec:0},
  {id:"kpe",n:"KaVo Pan eXam Plus",c:"KPE",mf:"KaVo",w:1375,d:1630,rec:1610},
  {id:"op3",n:"KaVo OP 3D (senkrecht)",c:"OP3",mf:"KaVo",w:1375,d:1630,rec:1610},
  {id:"op3s",n:"KaVo OP 3D (Schrägmontage)",c:"OP3S",mf:"KaVo",w:1800,d:1630,rec:1800},
  {id:"op3c",n:"KaVo OP 3D mit Ceph",c:"OP3C",mf:"KaVo",w:2100,d:1900,rec:2240},
  {id:"op3p",n:"KaVo OP 3D Pro (senkrecht)",c:"OP3P",mf:"KaVo",w:1375,d:1630,rec:1610},
  {id:"op3ps",n:"KaVo OP 3D Pro (Schrägmontage)",c:"OP3PS",mf:"KaVo",w:1600,d:1630,rec:1610},
  {id:"op3pc",n:"KaVo OP 3D Pro mit Ceph",c:"OP3PC",mf:"KaVo",w:2015,d:1630,rec:2180},
  {id:"opm",n:"KaVo OP 300 Maxio (senkrecht)",c:"OPM",mf:"KaVo",w:1610,d:1650,rec:1610},
  {id:"opmd",n:"KaVo OP 300 Maxio (diagonal)",c:"OPMD",mf:"KaVo",w:1480,d:1600,rec:1280},
  {id:"opmc",n:"KaVo OP 300 Maxio mit Ceph",c:"OPMC",mf:"KaVo",w:2030,d:1650,rec:2230},
  {id:"k3d",n:"KaVo 3D eXam / Gendex CB 500",c:"3DE",mf:"KaVo",w:1500,d:1800,rec:1700},
  {id:"k81",n:"Kodak CS 8100",c:"K81",mf:"Kodak",w:1200,d:1400,rec:1300},
  {id:"k813",n:"Kodak CS 8100 3D",c:"K813",mf:"Kodak",w:1500,d:1800,rec:1500},
  {id:"k813c",n:"Kodak CS 8100 3D mit Ceph",c:"K813C",mf:"Kodak",w:1840,d:1800,rec:2105},
  {id:"k90",n:"Kodak CS 9000 3D",c:"K90",mf:"Kodak",w:1750,d:1900,rec:1750},
  {id:"k93",n:"Kodak CS 9300 3D",c:"K93",mf:"Kodak",w:1750,d:1900,rec:1750},
  {id:"k93s",n:"Kodak CS 9300 3D (Schrägmontage)",c:"K93S",mf:"Kodak",w:1800,d:1750,rec:1800},
  {id:"k93c",n:"Kodak CS 9300 3D mit Ceph",c:"K93C",mf:"Kodak",w:2300,d:1900,rec:2300},
  {id:"k96",n:"Kodak CS 9600",c:"K96",mf:"Kodak",w:1830,d:1950,rec:1830},
  {id:"k8c",n:"Kodak K 8000 C (Ceph)",c:"K8C",mf:"Kodak",w:2350,d:2000,rec:0},
  {id:"pax",n:"Orangedental Pax-i (2D)",c:"PAX",mf:"Orangedental",w:1000,d:1300,rec:1700},
  {id:"paxs",n:"Orangedental Pax-i (Schrägmontage)",c:"PAXS",mf:"Orangedental",w:1300,d:1300,rec:1300},
  {id:"paxc",n:"Orangedental Pax-i (Ceph)",c:"PAXC",mf:"Orangedental",w:1950,d:1300,rec:2210},
  {id:"paxf",n:"Orangedental Pax-i (Standfuß)",c:"PAXF",mf:"Orangedental",w:1000,d:1200,rec:1700},
  {id:"pax3",n:"Orangedental Pax-i 3D (Wandhalterung)",c:"P3",mf:"Orangedental",w:1900,d:1860,rec:1900},
  {id:"pax3s",n:"Orangedental Pax-i 3D (Schrägmontage)",c:"P3S",mf:"Orangedental",w:1900,d:1730,rec:1900},
  {id:"pax3f",n:"Orangedental Pax-i 3D (Standfuß)",c:"P3F",mf:"Orangedental",w:1900,d:2200,rec:1900},
  {id:"pax3fc",n:"Orangedental Pax-i 3D (Standfuß, Ceph)",c:"P3FC",mf:"Orangedental",w:2355,d:2200,rec:2355},
  {id:"pax3g",n:"Orangedental Pax-i 3D green nxt",c:"P3G",mf:"Orangedental",w:1900,d:1650,rec:1900},
  {id:"pax3gc",n:"Orangedental Pax-i 3D green nxt mit Ceph",c:"P3GC",mf:"Orangedental",w:2500,d:1750,rec:2500},
  {id:"pro",n:"Planmeca ProOne",c:"PRO",mf:"Planmeca",w:1300,d:1300,rec:1500},
  {id:"pm",n:"Planmeca ProMax",c:"PM",mf:"Planmeca",w:1500,d:1250,rec:1650},
  {id:"pmc",n:"Planmeca ProMax mit Ceph",c:"PMC",mf:"Planmeca",w:2150,d:1430,rec:2150},
  {id:"pm3",n:"Planmeca ProMax 3D Classic",c:"PM3",mf:"Planmeca",w:1150,d:1430,rec:1650},
  {id:"pm3c",n:"Planmeca ProMax 3D Classic mit Ceph",c:"PM3C",mf:"Planmeca",w:2150,d:1430,rec:2150},
  {id:"pmx",n:"Planmeca ProMax 3D Max",c:"PMX",mf:"Planmeca",w:1150,d:1430,rec:1650},
  {id:"pmxc",n:"Planmeca ProMax 3D Max mit Ceph",c:"PMXC",mf:"Planmeca",w:2270,d:1430,rec:2270},
  {id:"gal",n:"Sirona Galileos (Wandhalterung)",c:"GAL",mf:"Sirona",w:1600,d:1550,rec:1800},
  {id:"galf",n:"Sirona Galileos (Standfuß)",c:"GALF",mf:"Sirona",w:1600,d:1600,rec:1800},
  {id:"oxg3",n:"Sirona Orthophos XG 3",c:"OXG3",mf:"Sirona",w:1280,d:1415,rec:1650},
  {id:"oxg5",n:"Sirona Orthophos XG 5",c:"OXG5",mf:"Sirona",w:1280,d:1415,rec:1650},
  {id:"oxg5c",n:"Sirona Orthophos XG 5 (Ceph)",c:"OXG5C",mf:"Sirona",w:2155,d:1415,rec:2155},
  {id:"xg3d",n:"Sirona Orthophos XG 3D / 3D Ready",c:"XG3D",mf:"Sirona",w:1280,d:1415,rec:1650},
  {id:"xg3dl",n:"Sirona Orthophos XG 3D (Ceph links)",c:"XG3DL",mf:"Sirona",w:2155,d:1415,rec:2155},
  {id:"xg3dr",n:"Sirona Orthophos XG 3D (Ceph rechts)",c:"XG3DR",mf:"Sirona",w:2605,d:1415,rec:2605},
  {id:"sl3",n:"Sirona Orthophos SL 3D",c:"SL3",mf:"Sirona",w:1280,d:1415,rec:1650},
  {id:"sl3l",n:"Sirona Orthophos SL 3D (Ceph links)",c:"SL3L",mf:"Sirona",w:2155,d:1415,rec:2155},
  {id:"sl3r",n:"Sirona Orthophos SL 3D (Ceph rechts)",c:"SL3R",mf:"Sirona",w:2600,d:1415,rec:2600}
];
function fvDevUser(){ var l=store.get("bf_devlib",[]); return Array.isArray(l)?l.filter(function(d){return d&&typeof d.id==="string"&&d.n&&d.w>0&&d.d>0}):[] }
fvDevUser().forEach(function(d){ if(!FV_DEVLIB.some(function(x){return x.id===d.id})) FV_DEVLIB.push({id:d.id,n:d.n,c:d.c||d.n.slice(0,4),mf:d.mf||"eigener Eintrag",w:d.w,d:d.d,rec:d.rec||0,src:"eigener Eintrag",u:true}) });
FV_DEVLIB.forEach(function(d){ FV_OT["dv_"+d.id]={n:d.n,c:d.c,w:d.w,d:d.d,h:2000,fx:"devl",lib:true,rec:d.rec,mf:d.mf,src:"Herstellerangaben, Zusammenstellung Röntgengeräte 09/2019"} });
var FV_MAT={neu15:{n:"Wand neu (dentale Installation, 15 cm)",c:"#e53935",t:150},bestand:{n:"Bestandswand",c:"#7a7a7a",t:240},glas:{n:"Glaswand",c:"#26a69a",t:60},oberlicht:{n:"Wand mit Oberlicht",c:"#80cbc4",t:100},abbruch:{n:"Abbruch",c:"#f3ead0",t:0},ziegel:{n:"Ziegel",c:"#d98c6a",t:240},kalk:{n:"Kalksandstein",c:"#c9d2dc",t:175},beton:{n:"Beton",c:"#8f9aa6",t:200},ytong:{n:"Ytong (Porenbeton)",c:"#e6dfbd",t:175},tb:{n:"Trockenbau",c:"#a9cbe8",t:100},holz:{n:"Holz",c:"#c9a36b",t:120},sonst:{n:"Sonstiges",c:"#cfcfcf",t:0}};
var FV_RUN={abw:{n:"Abwasserleitung",c:"#7b4a12",d:[10,4,2,4]},saug:{n:"Saugleitung",c:"#7a3fb0",d:[12,5]},n230:{n:"Netzleitung 230 V",c:"#d11a2a",d:[]},steu:{n:"Steuerleitung Saugmaschine",c:"#e07b00",d:[6,4]},klin:{n:"Klingelleitung",c:"#d6409f",d:[2,4]},lan:{n:"LAN-Kabel",c:"#1a6fd1",d:[2,3]},leer:{n:"Leerrohr Multimedia",c:"#0a8f8f",d:[14,4]},leer16:{n:"Leerrohr ID 16 mit Zugdraht",c:"#c62828",d:[3,3]},leer26:{n:"Leerrohr ID 26 mit Zugdraht",c:"#c62828",d:[]},leer46:{n:"Leerrohr ID 46 mit Zugdraht",c:"#c62828",d:[2,2,12,2]}};
var FV_CAT={bau:"Bauliches",moe:"Möbel",el:"Elektro",dat:"Daten",lic:"Licht",was:"Wasser",den:"Dental",hz:"Heizung/Klima",lei:"Leitungen"};
var FV_CATC={bau:"#6d4c41",el:"#c62828",dat:"#1565c0",lic:"#8d6e00",was:"#00838f",den:"#2e7d32",hz:"#ef6c00"};
/* Symbole: z = übliche Höhe über Fertigfußboden (OKFF) in mm, frei änderbar. g = Zeichen in der normnahen Darstellung (nicht gegen die Norm geprüft) */
var FV_SYM={
  sd1:{n:"Steckdose 1-fach",c:"SD",cat:"el",z:300,mount:"wall",g:"sock",k:1},
  sd2:{n:"Steckdose 2-fach",c:"SD2",cat:"el",z:300,mount:"wall",g:"sock",k:2},
  sd3:{n:"Steckdose 3-fach",c:"SD3",cat:"el",z:300,mount:"wall",g:"sock",k:3},
  ls:{n:"Lichtschalter",c:"LS",cat:"el",z:1050,mount:"wall",g:"switch"},
  tö:{n:"Türöffner-Taster",c:"TÖ",cat:"el",z:1050,mount:"wall"},
  kl:{n:"Klingeltaster",c:"KL",cat:"el",z:1050,mount:"wall"},
  cee:{n:"CEE-Steckdose 400 V",c:"CEE",cat:"el",z:300,mount:"wall"},
  per:{n:"Perilex-Steckdose 400 V",c:"PER",cat:"el",z:300,mount:"wall"},
  ka:{n:"Kabelauslass",c:"KA",cat:"el",z:2000,mount:"wall",g:"circle"},
  wt:{n:"Wandraumthermostat",c:"WT",cat:"hz",z:1500,mount:"wall"},
  lan1:{n:"LAN-Dose einfach",c:"L1",cat:"dat",z:300,mount:"wall"},
  lan2:{n:"LAN-Dose Duplex",c:"L2",cat:"dat",z:300,mount:"wall"},
  lr:{n:"Leerrohr-Auslass Multimedia",c:"LR",cat:"dat",z:300,mount:"wall",g:"circle"},
  dl:{n:"Deckenleuchte",c:"DL",cat:"lic",z:2600,mount:"free",g:"ceil"},
  wl:{n:"Wandleuchte",c:"WL",cat:"lic",z:1800,mount:"wall",g:"wlamp"},
  wb:{n:"Waschbecken",c:"WB",cat:"was",z:850,mount:"wall",w:500,d:400},
  kw:{n:"Kaltwasser-Anschluss",c:"KW",cat:"was",z:500,mount:"wall"},
  ww:{n:"Warmwasser-Anschluss",c:"WW",cat:"was",z:500,mount:"wall"},
  kwe:{n:"Kaltwassereckventil",c:"KWE",cat:"was",z:300,mount:"wall"},
  bo:{n:"Boiler",c:"BO",cat:"was",z:1500,mount:"wall",w:400,d:400},
  dle:{n:"Durchlauferhitzer",c:"DLE",cat:"was",z:1500,mount:"wall",w:250,d:120},
  aw:{n:"Abwasseranschluss",c:"AW",cat:"was",z:50,mount:"wall"},
  ibe:{n:"Installationspunkt Behandlungseinheit (Boden)",c:"IBE",cat:"den",z:0,mount:"free"},
  dev:{n:"Drucklufteckventil",c:"DEV",cat:"den",z:300,mount:"wall"},
  dk:{n:"Druckluftkupplung",c:"DK",cat:"den",z:1050,mount:"wall"},
  hk:{n:"Heizkörper",c:"HK",cat:"hz",z:300,mount:"wall",w:1000,d:100},
  fbh:{n:"Fußbodenheizung (Verteiler)",c:"FBH",cat:"hz",z:300,mount:"wall",w:400,d:150},
  dh:{n:"Deckenheizung",c:"DH",cat:"hz",z:2600,mount:"free",w:1200,d:600},
  kli:{n:"Klimaanlage (Innengerät)",c:"KLI",cat:"hz",z:2200,mount:"wall",w:900,d:250},
  wv:{n:"Wandverstärkung (Multiplex 22 mm, Möbel/Monitor)",c:"WV",cat:"bau",z:900,mount:"wall",w:600,d:120},
  wv40:{n:"Wandverstärkung Röntgen (40 mm)",c:"WV40",cat:"bau",z:1500,mount:"wall",w:600,d:120},
  s1:{n:"Bleigleichwert / Strahlenschutz (Prüfstelle)",c:"S1",cat:"bau",z:0,mount:"free"},
  /* Symbole aus der Legende des Henry-Schein-Installationsplans (Archicad-Vorabzug); Höhen sind übliche Annahmen und frei änderbar */
  gad:{n:"Geräteanschlussdose",c:"GAD",cat:"el",z:300,mount:"wall"},
  tdi:{n:"Thermodesinfektor-Anschluss (CEE 3/N)",c:"TDI",cat:"el",z:300,mount:"wall"},
  as:{n:"Ausschalter",c:"AS",cat:"el",z:1050,mount:"wall",g:"switch"},
  ba:{n:"Bodenauslass",c:"BA",cat:"el",z:0,mount:"free",g:"circle"},
  wa:{n:"Wandauslass",c:"WA",cat:"el",z:300,mount:"wall",g:"circle"},
  wad:{n:"Wandauslass Drehstrom",c:"WAD",cat:"el",z:300,mount:"wall",g:"circle"},
  erd:{n:"Erdung",c:"ERD",cat:"el",z:300,mount:"wall"},
  na:{n:"nicht abschaltbarer Stromkreis",c:"NA",cat:"el",z:300,mount:"wall"},
  pa:{n:"Potentialausgleich",c:"PA",cat:"el",z:300,mount:"wall"},
  uv:{n:"Unterverteiler",c:"UV",cat:"el",z:1500,mount:"wall",w:400,d:150},
  la:{n:"Leuchtenauslass",c:"LA",cat:"lic",z:2600,mount:"free",g:"ceil"},
  kk:{n:"Kabelkanal 170 mm (Strom, EDV Cat7, Druckluft)",c:"KK",cat:"el",z:300,mount:"wall",w:1000,d:170},
  fo:{n:"Auslöser Röntgengerät O",c:"FO",cat:"den",z:1600,mount:"wall"},
  fr:{n:"Auslöser Röntgengerät R",c:"FR",cat:"den",z:1600,mount:"wall"},
  rpc:{n:"Röntgen-PC (2x RJ45 Cat7, 4x 230 V)",c:"RPC",cat:"dat",z:300,mount:"wall"},
  sv:{n:"Server (Lage vor Ort festlegen)",c:"SV",cat:"dat",z:0,mount:"free",w:600,d:800},
  em:{n:"Empfang (Installationsgruppe)",c:"E",cat:"el",z:300,mount:"wall"},
  o:{n:"Röntgengerät OPG / DVT",c:"O",cat:"den",z:0,mount:"free",w:1200,d:1400},
  r:{n:"Intraorales Kleinröntgengerät",c:"R",cat:"den",z:1600,mount:"wall"},
  d:{n:"OP-Leuchte",c:"D",cat:"lic",z:2600,mount:"free"},
  dr:{n:"OP-Leuchte + Röntgen",c:"DR",cat:"lic",z:2600,mount:"free"},
  m:{n:"Mikroskop",c:"M",cat:"den",z:0,mount:"free"},
  pt:{n:"Powertower (K und SM im Schallschutzschrank)",c:"PT",cat:"den",z:0,mount:"free",w:800,d:800},
  k:{n:"Kompressor / Druckluft",c:"K",cat:"den",z:0,mount:"free",w:600,d:600},
  sm:{n:"Saugmaschine",c:"SM",cat:"den",z:0,mount:"free",w:600,d:600},
  kwa:{n:"Kaltwasser + Abfluss",c:"KWA",cat:"was",z:500,mount:"wall"},
  kww:{n:"Kalt- und Warmwasser mit Abfluss",c:"KWW",cat:"was",z:500,mount:"wall"},
  uah:{n:"Unterputz-Absperrhahn",c:"UAH",cat:"was",z:300,mount:"wall"},
  abv:{n:"Absperrventil",c:"ABV",cat:"was",z:300,mount:"wall"}
};
Object.keys(FV_SYM).forEach(function(k){FV_SYM[k].sym=true});
function fvT(k){return FV_OT[k]||FV_MB[k]||FV_SYM[k]||{n:"Unbekanntes Symbol",c:"?",sym:true,cat:"el",z:0,mount:"free"}}
/* ---------- Symbolbibliothek: eigene Symbole mit Daten (Artikelnummer, Hersteller) ---------- */
function fvLib(){var l=store.get("bf_symlib",[]); return Array.isArray(l)?l.filter(function(x){return x&&typeof x.id==="string"&&x.n}):[]}
function fvRegSym(d){
  if(!d||!d.id) return;
  var cat=FV_CAT[d.cat]&&d.cat!=="bau"&&d.cat!=="moe"&&d.cat!=="lei"?d.cat:"el", w=+d.w||0, dd=+d.d||0;
  var t={n:String(d.n).slice(0,40),c:String(d.c||d.n).slice(0,5),cat:cat,z:+d.z||0,mount:d.mount==="free"?"free":"wall",sym:true,u:true,art:String(d.art||"").slice(0,40),mf:String(d.mf||"").slice(0,40),hid:!!d.hid};
  if(w>0){t.w=w;t.d=dd||w}
  FV_SYM["u_"+d.id]=t;
}
function fvLoadLib(){fvLib().forEach(fvRegSym)}
function fvRegUsym(f){ if(f&&f.usym&&typeof f.usym==="object") Object.keys(f.usym).forEach(function(k){ if(!FV_SYM[k]&&/^u_[a-z0-9]+$/i.test(k)){ var d=f.usym[k]; d.id=k.slice(2); fvRegSym(d) } }) }
function fvUsedUsym(f){ var m={}; (f.objs||[]).forEach(function(o){ var t=FV_SYM[o.type]; if(t&&t.u) m[o.type]={n:t.n,c:t.c,cat:t.cat,z:t.z,mount:t.mount,w:t.w||0,d:t.d||0,art:t.art,mf:t.mf} }); return m }
fvLoadLib();
function fvSymData(){var m=store.get("bf_symdata",{}); return m&&typeof m==="object"?m:{}}
function fvDefData(o){
  var t=FV_SYM[o.type], dd=fvSymData()[o.type]||{}, art=dd.art!=null?dd.art:(t&&t.art)||"", mf=dd.mf!=null?dd.mf:(t&&t.mf)||"";
  if(art) o.art=art; if(mf) o.mf=mf;
}
function fvDataRow(o,dis){
  var d=dis?' disabled':'';
  return '</div><div class="row"><label class="snap">Artikel-Nr. <input type="text" id="fvOart" maxlength="40" value="'+esc(o.art||"")+'" style="width:130px;min-height:38px;font-size:16px"'+d+'></label><label class="snap">Hersteller <input type="text" id="fvOmf" maxlength="40" value="'+esc(o.mf||"")+'" style="width:130px;min-height:38px;font-size:16px"'+d+'></label><label class="snap">Menge <input type="text" id="fvOqty" inputmode="numeric" value="'+esc(o.q||1)+'" style="width:60px;min-height:38px;font-size:16px"'+d+'></label><label class="snap">Bemerkung <input type="text" id="fvObm" maxlength="80" value="'+esc(o.bm||"")+'" style="width:170px;min-height:38px;font-size:16px"'+d+'></label>';
}
var FV_SNAP_PX=16, FV_HIT_PX=12, FV_MIN=10, FV_MAX=200000;

/* ---------- Hilfen ---------- */
function fvFmt(v){return String(Math.round(v))}
function fvNum(v,d){return String(Math.round(v*Math.pow(10,d))/Math.pow(10,d)).replace(".",",")}
function fvN(id){var a=fv.f.nodes;for(var i=0;i<a.length;i++) if(a[i].id===id) return a[i];return null}
function fvW(id){var a=fv.f.walls;for(var i=0;i<a.length;i++) if(a[i].id===id) return a[i];return null}
function fvLen(w){var a=fvN(w.a),b=fvN(w.b);return Math.hypot(b.x-a.x,b.y-a.y)}
function fvAng(w){var a=fvN(w.a),b=fvN(w.b),d=Math.atan2(-(b.y-a.y),b.x-a.x)*180/Math.PI;if(d<0)d+=180;if(d>=180)d-=180;return d}
function fvScr(p){return {x:p.x*fv.s+fv.tx,y:p.y*fv.s+fv.ty}}
function fvWorld(x,y){return {x:(x-fv.tx)/fv.s,y:(y-fv.ty)/fv.s}}
function fvStage(){var s=$("fvStage");return {w:s.clientWidth||1,h:s.clientHeight||1}}
function fvSnapshot(){var f=fv.f;return JSON.stringify({sh:f.sheet||undefined,zx:{t:f.texts||[],g:f.guides||[],m:f.mk||[]},n:f.nodes,w:f.walls,nid:f.nid,wid:f.wid,o:f.objs,oid:f.oid,r:f.rooms,pn:f.pins||[],shp:f.shapes||[],pp:f.pipes||[],pid:f.pipid||1,dm:f.dim||null,hc:f.hcat||null,bgm:f.bg?{ox:f.bg.ox,oy:f.bg.oy,s:f.bg.s,cal:f.bg.cal,lock:f.bg.lock,how:f.bg.how,scaleN:f.bg.scaleN}:null})}
function fvPush(){fv.undo.push(fvSnapshot()); fv.redo=[]; if(fv.undo.length>60) fv.undo.shift()}
function fvTouch(){fvClampObjs(); fv.f.ver=(fv.f.ver||0)+1; fv.f.time=Date.now(); clearTimeout(fv.saveT); fv.saveT=setTimeout(fvSaveNow,250); clearTimeout(fv.syncT); fv.syncT=setTimeout(fvSyncUp,90000)}
function fvSaveNow(){
  clearTimeout(fv.saveT); fv.saveT=null; var f=fv.f; if(!f) return Promise.resolve();
  return dbWriteS("floors",function(st){st.put(f)}).catch(function(){toast("Speichern des Grundrisses auf dem Gerät ist fehlgeschlagen.")});
}
function fvMsg(t,cls){var b=$("fvMsg"); if(b){b.textContent=t||""; b.className="help"+(cls?" "+cls:"")}}

/* ---------- Geometrie: Knoten, Wände, gesperrte Maße ---------- */
function fvAddNode(p){var n={id:fv.f.nid++,x:p.x,y:p.y};fv.f.nodes.push(n);return n}
function fvWallBetween(a,b){return fv.f.walls.filter(function(w){return (w.a===a&&w.b===b)||(w.a===b&&w.b===a)})[0]}
function fvAddWall(a,b){
  if(a===b||fvWallBetween(a,b)) return null;
  var w={id:fv.f.wid++,a:a,b:b,lock:false,len:0};
  if(fv.drawKind==="slope"&&fv.mode==="draw"){w.kind="slope";w.h=2000;w.side=1}
  else if(/^run:/.test(fv.drawKind)&&fv.mode==="draw"){w.kind="run";w.rt=fv.drawKind.slice(4);w.z=0}
  fv.f.walls.push(w); return w;
}
function fvO(id){var a=fv.f.objs;for(var i=0;i<a.length;i++) if(a[i].id===id) return a[i];return null}
function fvIsSlope(w){return w.kind==="slope"}
function fvIsRun(w){return w.kind==="run"}
function fvObjGeo(o){
  var w=o.wall!=null?fvW(o.wall):null; if(!w) return null;
  var a=fvN(w.a),b=fvN(w.b),L=Math.hypot(b.x-a.x,b.y-a.y)||1e-9,ux=(b.x-a.x)/L,uy=(b.y-a.y)/L;
  return {a:a,b:b,L:L,ux:ux,uy:uy,nx:-uy,ny:ux};
}
function fvClampObjs(){
  var f=fv.f; if(!f||!f.objs) return;
  f.objs=f.objs.filter(function(o){return !fvT(o.type).wall||fvW(o.wall)});
  f.objs.forEach(function(o){var g=fvT(o.type).wall&&fvObjGeo(o); if(g&&o.pos+o.w>g.L) o.pos=Math.max(0,g.L-o.w)});
}
/* Knoten verschieben; gesperrte Wände behalten ihre Länge (Näherung durch wiederholtes Zurechtrücken).
   Passt es nicht (Abweichung über 0,5 mm), wird nichts geändert. */
function fvMove(id,x,y,extraFixed){
  var f=fv.f, back=f.nodes.map(function(n){return {id:n.id,x:n.x,y:n.y}});
  var fixed={}; fixed[id]=true; (extraFixed||[]).forEach(function(k){fixed[k]=true});
  var n0=fvN(id); n0.x=x; n0.y=y;
  var locked=f.walls.filter(function(w){return w.lock}),alocked=f.walls.filter(function(w){return w.alock&&w.ang!=null});
  for(var it=0;it<300&&(locked.length||alocked.length);it++){
    var worst=0;
    alocked.forEach(function(w){
      var a=fvN(w.a),b=fvN(w.b),nx=-Math.sin(w.ang),ny=Math.cos(w.ang),e=(b.x-a.x)*nx+(b.y-a.y)*ny;
      if(Math.abs(e)>worst) worst=Math.abs(e); if(Math.abs(e)<1e-4) return;
      if(fixed[w.a]&&fixed[w.b]) return;
      if(fixed[w.a]){b.x-=nx*e;b.y-=ny*e} else if(fixed[w.b]){a.x+=nx*e;a.y+=ny*e} else {a.x+=nx*e/2;a.y+=ny*e/2;b.x-=nx*e/2;b.y-=ny*e/2}
    });
    locked.forEach(function(w){
      var a=fvN(w.a),b=fvN(w.b),dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1e-9,e=d-w.len;
      if(Math.abs(e)>worst) worst=Math.abs(e);
      if(Math.abs(e)<1e-4) return;
      var ux=dx/d,uy=dy/d;
      if(fixed[w.a]&&fixed[w.b]) return;
      if(fixed[w.a]){b.x-=ux*e;b.y-=uy*e}
      else if(fixed[w.b]){a.x+=ux*e;a.y+=uy*e}
      else{a.x+=ux*e/2;a.y+=uy*e/2;b.x-=ux*e/2;b.y-=uy*e/2}
    });
    if(worst<0.01) break;
  }
  var bad=locked.some(function(w){return Math.abs(fvLen(w)-w.len)>0.5})||alocked.some(function(w){var a=fvN(w.a),b=fvN(w.b);return Math.abs((b.x-a.x)*-Math.sin(w.ang)+(b.y-a.y)*Math.cos(w.ang))>0.5});
  if(bad){ back.forEach(function(o){var n=fvN(o.id);n.x=o.x;n.y=o.y}); return false }
  return true;
}
function fvNodeAt(sx,sy,r){
  var best=null,bd=r||FV_SNAP_PX;
  fv.f.nodes.forEach(function(n){var p=fvScr(n),d=Math.hypot(p.x-sx,p.y-sy);if(d<=bd){bd=d;best=n}});
  return best;
}
function fvWallAt(sx,sy,r,skipSlope){
  var best=null,bd=r||FV_HIT_PX;
  fv.f.walls.forEach(function(w){
    if(skipSlope&&w.kind) return;
    var a=fvScr(fvN(w.a)),b=fvScr(fvN(w.b)),dx=b.x-a.x,dy=b.y-a.y,l2=dx*dx+dy*dy||1e-9,t=Math.max(0,Math.min(1,((sx-a.x)*dx+(sy-a.y)*dy)/l2)),px=a.x+t*dx,py=a.y+t*dy,d=Math.hypot(sx-px,sy-py);
    if(w.arc&&window.zxArcDist){ var qa=zxArcDist(w,sx,sy); if(qa){d=qa.d;t=qa.t} }
    if(d<=bd){bd=d;best={w:w,t:t}}
  });
  return best;
}
/* Wand an einer Stelle teilen (T-Anschluss). Gesperrte Wände werden nicht geteilt. */
function fvSplit(w,t){
  if(w.arc){ delete w.arc; fvMsg("Die Bogenwand wurde beim Anschließen gerade gemacht (Teilen geht nur bei geraden Wänden).","bad") }
  var a=fvN(w.a),b=fvN(w.b),n=fvAddNode({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t}), old=w.b, d=Math.hypot(b.x-a.x,b.y-a.y)*t, dk=fv.drawKind;
  fv.drawKind="wall"; w.b=n.id; var nw=fvAddWall(n.id,old); fv.drawKind=dk;
  if(w.kind){nw.kind=w.kind;nw.h=w.h;nw.side=w.side;nw.rt=w.rt;nw.z=w.z}
  ["t","mat","ref"].forEach(function(k){if(w[k]!=null)nw[k]=w[k]}); if(w.alock){nw.alock=true;nw.ang=w.ang}
  if(w.lock){w.len=fvLen(w);nw.lock=true;nw.len=fvLen(nw)}
  fv.f.objs.forEach(function(o){ if(o.wall===w.id&&o.pos+o.w/2>d){o.wall=nw.id;o.pos=Math.max(0,o.pos-d)} });
  return n;
}
/* Winkelhilfe: rastet die Richtung ein, wenn sie höchstens 4° von der Waagerechten, Senkrechten oder der vorigen Wand (und ihrem Rechtwinkel) abweicht */
function fvSnapDir(from,p,prevAng){
  var dx=p.x-from.x,dy=p.y-from.y,L=Math.hypot(dx,dy); if(L<1) return p;
  var ang=Math.atan2(dy,dx)*180/Math.PI, bases=[0]; if(prevAng!=null) bases.push(prevAng);
  var best=null,bd=4;
  bases.forEach(function(b){for(var k=0;k<4;k++){var t=b+90*k,d=((ang-t+540)%360)-180;if(Math.abs(d)<bd){bd=Math.abs(d);best=t}}});
  if(best==null) return p;
  var r=best*Math.PI/180; return {x:from.x+Math.cos(r)*L,y:from.y+Math.sin(r)*L};
}
function fvPrevAng(id){
  var ws=fv.f.walls.filter(function(w){return w.a===id||w.b===id}); if(!ws.length) return null;
  var w=ws[ws.length-1],o=fvN(w.a===id?w.b:w.a),n=fvN(id); return Math.atan2(n.y-o.y,n.x-o.x)*180/Math.PI;
}
function fvObjAt(sx,sy){
  var best=null,bd=1e9;
  (fv.f.objs||[]).forEach(function(o){
    if(!fvObjShown(o)) return; var t=fvT(o.type),d;
    if(t.wall){
      var g=fvObjGeo(o); if(!g) return;
      var A=fvScr({x:g.a.x+g.ux*o.pos,y:g.a.y+g.uy*o.pos}),B=fvScr({x:g.a.x+g.ux*(o.pos+o.w),y:g.a.y+g.uy*(o.pos+o.w)}),dx=B.x-A.x,dy=B.y-A.y,l2=dx*dx+dy*dy||1e-9,u=Math.max(0,Math.min(1,((sx-A.x)*dx+(sy-A.y)*dy)/l2));
      d=Math.hypot(sx-(A.x+u*dx),sy-(A.y+u*dy)); if(d>14) return;
    }else{
      var C=fvScr({x:o.x,y:o.y}),r=-(o.rot||0)*Math.PI/180,lx=(sx-C.x)*Math.cos(r)-(sy-C.y)*Math.sin(r),ly=(sx-C.x)*Math.sin(r)+(sy-C.y)*Math.cos(r),small=t.sym&&!t.w,hw=small?18:o.w*fv.s/2+6,hd=small?18:(o.d||o.w)*fv.s/2+6;
      if(t.sym&&t.mount==="wall") ly-=small?12:(o.d||t.d)*fv.s/2;
      if(Math.abs(lx)>hw||Math.abs(ly)>hd) return; d=Math.hypot(lx,ly)*0.5;
    }
    if(t.mb) d+=20;
    if(d<bd){bd=d;best=o}
  });
  return best;
}
function fvRoomAt(w,rooms){
  var hit=null;
  (rooms||fvRooms()).forEach(function(r){
    var inside=false,n=r.nodes.length;
    for(var i=0,j=n-1;i<n;j=i++){var a=fvN(r.nodes[i]),b=fvN(r.nodes[j]); if(((a.y>w.y)!==(b.y>w.y))&&(w.x<(b.x-a.x)*(w.y-a.y)/(b.y-a.y)+a.x)) inside=!inside}
    if(inside) hit=r;
  });
  return hit;
}
/* Auf welcher Seite der Wand (Normale n = (-uy, ux)) liegt ein geschlossener Raum? +1 oder -1, Standard +1 */
function fvWallInner(w,rooms){
  var a=fvN(w.a),b=fvN(w.b),L=Math.hypot(b.x-a.x,b.y-a.y)||1,nx=-(b.y-a.y)/L,ny=(b.x-a.x)/L,mx=(a.x+b.x)/2,my=(a.y+b.y)/2;
  var r1=fvRoomAt({x:mx+nx*150,y:my+ny*150},rooms),r2=fvRoomAt({x:mx-nx*150,y:my-ny*150},rooms);
  return (r2&&!r1)?-1:1;
}
/* Geschlossene Räume: Gruppen, in denen jeder Punkt genau zwei Wände hat */
function fvRooms(){
  var f=fv.f,deg={},adj={}; f.nodes.forEach(function(n){deg[n.id]=0;adj[n.id]=[]});
  f.walls.forEach(function(w){if(w.kind) return; deg[w.a]++;deg[w.b]++;adj[w.a].push(w.b);adj[w.b].push(w.a)});
  var seen={},rooms=[];
  f.nodes.forEach(function(n){
    if(seen[n.id]) return;
    var comp=[],st=[n.id]; seen[n.id]=true;
    while(st.length){var k=st.pop();comp.push(k);adj[k].forEach(function(m){if(!seen[m]){seen[m]=true;st.push(m)}})}
    if(comp.length<3||comp.some(function(k){return deg[k]!==2})) return;
    var order=[comp[0]],prev=null,cur=comp[0];
    while(order.length<comp.length){var nx=adj[cur].filter(function(m){return m!==prev&&order.indexOf(m)<0})[0]; if(nx==null) break; order.push(nx);prev=cur;cur=nx}
    if(order.length!==comp.length) return;
    var A=0,cx=0,cy=0;
    for(var i=0;i<order.length;i++){var p=fvN(order[i]),q=fvN(order[(i+1)%order.length]);A+=p.x*q.y-q.x*p.y;cx+=p.x;cy+=p.y}
    rooms.push({key:String(Math.min.apply(null,order)),nodes:order,area:(Math.abs(A)/2+(window.zxArcArea?zxArcArea(order):0))/1e6,cx:cx/order.length,cy:cy/order.length});
  });
  return rooms;
}

/* ---------- Zeichnen ---------- */
function fvGridStep(s){var st=[10,50,100,500,1000,5000,10000,50000];for(var i=0;i<st.length;i++) if(st[i]*s>=14) return st[i];return 100000}
function fvBgRect(){var b=fv.f.bg;return b?{x:b.ox,y:b.oy,w:b.w*b.s,h:b.h*b.s}:null}

/* ---------- CAD-Look: Wände mit sauberen Gehrungen, Schraffur und Öffnungen ---------- */
function fvMix(hex,k){ var h=String(hex||"#d4dae3").replace("#",""); if(h.length===3) h=h.replace(/(.)/g,"$1$1"); var r=parseInt(h.substr(0,2),16),g=parseInt(h.substr(2,2),16),b=parseInt(h.substr(4,2),16); return "rgb("+Math.round(r+(255-r)*k)+","+Math.round(g+(255-g)*k)+","+Math.round(b+(255-b)*k)+")" }
var fvHatchPat=null;
function fvHatch(x){
  if(fvHatchPat) return fvHatchPat;
  var c=document.createElement("canvas"); c.width=c.height=7; var g=c.getContext("2d"); g.strokeStyle="rgba(20,32,43,.55)"; g.lineWidth=0.9; g.beginPath(); g.moveTo(-1,8); g.lineTo(8,-1); g.moveTo(-1,1); g.lineTo(1,-1); g.moveTo(6,8); g.lineTo(8,6); g.stroke();
  try{ fvHatchPat=x.createPattern(c,"repeat") }catch(e){ fvHatchPat=null } return fvHatchPat;
}
/* Wandbänder mit Gehrung an den Punkten. Rückgabe: {id:[p1,p2,p3,p4]} in Bildschirmkoordinaten */
function fvWallPolys(f,P,s,rms){
  var W=f.walls.filter(function(w){ return !w.kind&&!w.arc&&w.t&&fvN(w.a)&&fvN(w.b) }), info={}, nodes={}, out={};
  W.forEach(function(w){
    var a=P(fvN(w.a)),c=P(fvN(w.b)),L=Math.hypot(c.x-a.x,c.y-a.y)||1,ux=(c.x-a.x)/L,uy=(c.y-a.y)/L,t=w.t*s,ins=fvWallInner(w,rms)||1,rf=w.ref||"i",off=rf==="i"?-ins*t/2:rf==="o"?ins*t/2:0;
    info[w.id]={w:w,a:a,c:c,u:{x:ux,y:uy},n:{x:-uy,y:ux},lo:off-t/2,hi:off+t/2,t:t,pa:{},pb:{}};
    (nodes[w.a]=nodes[w.a]||[]).push({id:w.id,dir:1}); (nodes[w.b]=nodes[w.b]||[]).push({id:w.id,dir:-1});
  });
  function crossP(p,q){return p.x*q.y-p.y*q.x}
  Object.keys(nodes).forEach(function(nid){
    var list=nodes[nid], N=P(fvN(+nid));
    list.forEach(function(e){ var I=info[e.id]; e.d={x:I.u.x*e.dir,y:I.u.y*e.dir}; e.ln={x:-e.d.y,y:e.d.x}; e.left=e.dir>0?I.hi:-I.lo; e.right=e.dir>0?I.lo:-I.hi; e.ang=Math.atan2(e.d.y,e.d.x); e.maxT=I.t });
    function flat(e,which){ var v=which==="l"?e.left:e.right; return {x:N.x+e.ln.x*v,y:N.y+e.ln.y*v} }
    var res={};
    if(list.length===1){ res[list[0].id]={l:flat(list[0],"l"),r:flat(list[0],"r")} }
    else{
      list.sort(function(p,q){return p.ang-q.ang});
      list.forEach(function(e){ res[e.id]={l:flat(e,"l"),r:flat(e,"r")} });
      for(var i=0;i<list.length;i++){
        var ei=list[i], ej=list[(i+1)%list.length];   // ej liegt im Gegenuhrzeigersinn hinter ei
        /* linke Kante von ei trifft rechte Kante von ej */
        var p1={x:N.x+ei.ln.x*ei.left,y:N.y+ei.ln.y*ei.left}, p2={x:N.x+ej.ln.x*ej.right,y:N.y+ej.ln.y*ej.right};
        var den=crossP(ei.d,ej.d);
        if(Math.abs(den)>0.05){
          var diff={x:p2.x-p1.x,y:p2.y-p1.y}, lam=crossP(diff,ej.d)/den, pt={x:p1.x+ei.d.x*lam,y:p1.y+ei.d.y*lam};
          if(Math.hypot(pt.x-N.x,pt.y-N.y)<=Math.max(ei.maxT,ej.maxT)*4+2){ res[ei.id].l=pt; res[ej.id].r=pt }
        }
      }
    }
    list.forEach(function(e){ var I=info[e.id]; if(e.dir>0){ I.pa.hi=res[e.id].l; I.pa.lo=res[e.id].r } else { I.pb.lo=res[e.id].l; I.pb.hi=res[e.id].r } });
  });
  W.forEach(function(w){ var I=info[w.id]; out[w.id]=[I.pa.lo,I.pb.lo,I.pb.hi,I.pa.hi] });
  return out;
}
function fvPaintWallsCad(x,P,s,o,rms,f){
  var polys=fvWallPolys(f,P,s,rms), lw=Math.max(1.6,(o.lw||3)*0.55), pat=fvHatch(x), ids=Object.keys(polys);
  function path(q){ x.beginPath(); x.moveTo(q[0].x,q[0].y); x.lineTo(q[1].x,q[1].y); x.lineTo(q[2].x,q[2].y); x.lineTo(q[3].x,q[3].y); x.closePath() }
  x.save(); x.lineJoin="miter"; x.miterLimit=3;
  /* 1. Umrisse (doppelt so breit, die innere Hälfte verdeckt der Füllgang) */
  x.strokeStyle="#0d1620"; x.lineWidth=lw*2; ids.forEach(function(id){ path(polys[id]); x.stroke() });
  /* 2. Füllung deckend: innere Stöße verschwinden, Umriss der Wandfläche bleibt */
  ids.forEach(function(id){ var w=fvW(+id), m=FV_MAT[w.mat]; path(polys[id]); x.fillStyle=fvMix(m?m.c:"#c9d0da",m?0.55:0.45); x.fill(); if(pat){ x.fillStyle=pat; x.fill() } });
  /* 3. Auswahl und Beschriftung */
  ids.forEach(function(id){
    var w=fvW(+id), q=polys[id], m=FV_MAT[w.mat];
    if(o.sel===w.id){ path(q); x.strokeStyle="#ffb020"; x.lineWidth=lw*2+3; x.globalAlpha=.9; x.stroke(); x.globalAlpha=1; path(q); x.strokeStyle="#0d1620"; x.lineWidth=lw; x.stroke() }
    var a=q[0],c=q[1],a2=q[3],c2=q[2], L=Math.hypot(c.x-a.x,c.y-a.y)||1, t=Math.hypot(a2.x-a.x,a2.y-a.y);
    if(o.sel===w.id||(o.fs||13)>15||L>(o.fs||13)*9){ var fz=(o.fs||13)*0.8, mx0=(a.x+c.x+a2.x+c2.x)/4,my0=(a.y+c.y+a2.y+c2.y)/4; x.save(); x.translate(mx0,my0); var ang0=Math.atan2(c.y-a.y,c.x-a.x); if(ang0>Math.PI/2||ang0<-Math.PI/2) ang0+=Math.PI; x.rotate(ang0); x.font="600 "+fz+"px system-ui,Arial,sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.lineJoin="round"; x.lineWidth=3; x.strokeStyle="rgba(255,255,255,.92)"; var tx0="d "+fvFmt(w.t)+(m?" "+m.n.split(" ")[0]:""); if(t>=fz*0.9){ x.strokeText(tx0,0,0); x.fillStyle="#14202b"; x.fillText(tx0,0,0) } x.restore() }
    if(w.vs){ var I2={a:P(fvN(w.a)),c:P(fvN(w.b))}, vs=w.vs,wl=fvLen(w),u0=Math.max(0,vs.pos)/wl,u1=Math.min(wl,vs.pos+vs.len)/wl;
      function lerp(p,q,u){return {x:p.x+(q.x-p.x)*u,y:p.y+(q.y-p.y)*u}}
      var e1=lerp(q[0],q[1],u0),e2=lerp(q[0],q[1],u1),e3=lerp(q[3],q[2],u1),e4=lerp(q[3],q[2],u0), gx=(e4.x-e1.x)*0.5,gy=(e4.y-e1.y)*0.5;
      x.beginPath(); x.moveTo(e1.x-gx*0.3,e1.y-gy*0.3); x.lineTo(e2.x-gx*0.3,e2.y-gy*0.3); x.lineTo(e3.x+gx*0.3,e3.y+gy*0.3); x.lineTo(e4.x+gx*0.3,e4.y+gy*0.3); x.closePath();
      x.fillStyle="rgba(255,152,0,.35)"; x.fill(); x.strokeStyle="#e65100"; x.lineWidth=1.2; x.setLineDash([4,3]); x.stroke(); x.setLineDash([]) }
  });
  x.restore();
}
function fvPaintPlan(x,view,W,H,o){
  fvVP={w:W,h:H};
  var f=fv.f,s=view.s,tx=view.tx,ty=view.ty,fs=o.fs||13; o.lbl=[]; o.lbA=[];
  function P(n){return {x:n.x*s+tx,y:n.y*s+ty}}
  x.fillStyle="#fff"; x.fillRect(0,0,W,H);
  var b=f.bg;
  if(b&&fv.img){ x.save(); x.globalAlpha=o.bgAlpha==null?0.75:o.bgAlpha; x.drawImage(fv.img,b.ox*s+tx,b.oy*s+ty,b.w*b.s*s,b.h*b.s*s); x.restore() }
  if(o.grid){
    var g=fvGridStep(s),x0=Math.floor((-tx/s)/g)*g,y0=Math.floor((-ty/s)/g)*g;
    x.lineWidth=1;
    for(var gx=x0;gx*s+tx<W;gx+=g){var X=Math.round(gx*s+tx)+0.5;x.strokeStyle=(Math.round(gx/g)%5===0)?"#d3deec":"#e8eff7";x.beginPath();x.moveTo(X,0);x.lineTo(X,H);x.stroke()}
    for(var gy=y0;gy*s+ty<H;gy+=g){var Y=Math.round(gy*s+ty)+0.5;x.strokeStyle=(Math.round(gy/g)%5===0)?"#d3deec":"#e8eff7";x.beginPath();x.moveTo(0,Y);x.lineTo(W,Y);x.stroke()}
  }
  // Flächen
  fvRooms().forEach(function(r){
    x.beginPath(); r.nodes.forEach(function(k,i){var p=P(fvN(k)); if(i) x.lineTo(p.x,p.y); else x.moveTo(p.x,p.y)}); x.closePath();
    x.fillStyle="rgba(43,123,240,.07)"; x.fill(); if(window.zxRoomFill) zxRoomFill(x,r,P);
  });
  // Wanddicke und Material (maßstäbliches Band)
  var rms=fvRooms(), cad=f.cad!==false; o.cad=cad;
  if(cad){ fvPaintWallsCad(x,P,s,o,rms,f); if(window.swPaint) swPaint(x,P,s,o,rms,f) } else {
  f.walls.forEach(function(w){
    if(w.kind||!w.t||w.arc) return;
    var a=P(fvN(w.a)),c=P(fvN(w.b)),L=Math.hypot(c.x-a.x,c.y-a.y)||1,nx=-(c.y-a.y)/L,ny=(c.x-a.x)/L,t=w.t*s,ins=fvWallInner(w,rms),rf=w.ref||"i",off=rf==="i"?-ins*t/2:rf==="o"?ins*t/2:0;
    var m=FV_MAT[w.mat]; x.beginPath(); x.moveTo(a.x+nx*(off-t/2),a.y+ny*(off-t/2)); x.lineTo(c.x+nx*(off-t/2),c.y+ny*(off-t/2)); x.lineTo(c.x+nx*(off+t/2),c.y+ny*(off+t/2)); x.lineTo(a.x+nx*(off+t/2),a.y+ny*(off+t/2)); x.closePath();
    x.fillStyle=m?m.c:"#d4dae3"; x.globalAlpha=0.8; x.fill(); x.globalAlpha=1; x.strokeStyle="#44546a"; x.lineWidth=1; x.stroke();
    if(w.t&&(o.sel===w.id||(o.fs||13)>15||L>(o.fs||13)*9)){ var mx0=(a.x+c.x)/2+nx*off,my0=(a.y+c.y)/2+ny*off,fz=(o.fs||13)*0.8; x.save(); x.translate(mx0,my0); var ang0=Math.atan2(c.y-a.y,c.x-a.x); if(ang0>Math.PI/2||ang0<-Math.PI/2) ang0+=Math.PI; x.rotate(ang0); x.font="600 "+fz+"px system-ui,Arial,sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.lineJoin="round"; x.lineWidth=3; x.strokeStyle="rgba(255,255,255,.9)"; var tx0="d "+fvFmt(w.t)+(m?" "+m.n.split(" ")[0]:""); if(t>=fz*0.9){ x.strokeText(tx0,0,0); x.fillStyle="#14202b"; x.fillText(tx0,0,0) } x.restore() }
    if(w.vs){ var vs=w.vs,wl=fvLen(w),u0=Math.max(0,vs.pos)/wl,u1=Math.min(wl,vs.pos+vs.len)/wl,ex=(c.x-a.x),ey=(c.y-a.y),tt=Math.max(t,(o.lw||3)*1.2)+(o.lw||3)*2.2;
      x.beginPath(); x.moveTo(a.x+ex*u0+nx*(off-tt/2),a.y+ey*u0+ny*(off-tt/2)); x.lineTo(a.x+ex*u1+nx*(off-tt/2),a.y+ey*u1+ny*(off-tt/2)); x.lineTo(a.x+ex*u1+nx*(off+tt/2),a.y+ey*u1+ny*(off+tt/2)); x.lineTo(a.x+ex*u0+nx*(off+tt/2),a.y+ey*u0+ny*(off+tt/2)); x.closePath();
      x.fillStyle="rgba(255,152,0,.35)"; x.fill(); x.strokeStyle="#e65100"; x.lineWidth=1.2; x.setLineDash([4,3]); x.stroke(); x.setLineDash([]) }
  });
  }
  // Wände
  f.walls.forEach(function(w){
    if(w.arc&&!w.kind){ if(window.zxArc) zxArc(x,w,P,s,o,rms,cad); return }
    var a=P(fvN(w.a)),c=P(fvN(w.b)); x.lineCap="round";
    if(fvIsRun(w)){
      var rn=FV_RUN[w.rt]||{c:"#444",d:[]},lw2=(o.lw||3)*0.8;
      if(o.sel===w.id){ x.strokeStyle="#ffb020"; x.lineWidth=lw2+6; x.beginPath(); x.moveTo(a.x,a.y); x.lineTo(c.x,c.y); x.stroke() }
      x.strokeStyle=w.lock?"#0b7a43":rn.c; x.lineWidth=lw2; x.setLineDash(rn.d.map(function(v){return v*lw2/2.4})); x.lineCap="butt"; x.beginPath(); x.moveTo(a.x,a.y); x.lineTo(c.x,c.y); x.stroke(); x.setLineDash([]); x.lineCap="round";
      return;
    }
    if(o.sel===w.id&&!(cad&&w.t&&!w.kind)){ x.strokeStyle="#ffb020"; x.lineWidth=(o.lw||3)+6; x.beginPath(); x.moveTo(a.x,a.y); x.lineTo(c.x,c.y); x.stroke() }
    if(fvIsSlope(w)){
      x.strokeStyle=w.lock?"#0b7a43":"#d9480f"; x.lineWidth=(o.lw||3); x.setLineDash([(o.lw||3)*3,(o.lw||3)*2]); x.lineCap="butt";
      x.beginPath(); x.moveTo(a.x,a.y); x.lineTo(c.x,c.y); x.stroke(); x.setLineDash([]); x.lineCap="round";
      var L2=Math.hypot(c.x-a.x,c.y-a.y)||1,nx2=-(c.y-a.y)/L2*(w.side||1),ny2=(c.x-a.x)/L2*(w.side||1),step=Math.max(12*(o.lw||3)/3,s*250),tl=(o.lw||3)*3.2;
      x.lineWidth=Math.max(1,(o.lw||3)/2.5);
      for(var d2=step/2;d2<L2;d2+=step){var px2=a.x+(c.x-a.x)*d2/L2,py2=a.y+(c.y-a.y)*d2/L2; x.beginPath(); x.moveTo(px2,py2); x.lineTo(px2+nx2*tl,py2+ny2*tl); x.stroke()}
      return;
    }
    if(cad&&w.t){ if(w.lock){ x.strokeStyle="#0b7a43"; x.lineWidth=1.4; x.setLineDash([6,4]); x.beginPath(); x.moveTo(a.x,a.y); x.lineTo(c.x,c.y); x.stroke(); x.setLineDash([]) } return }
    x.strokeStyle=w.lock?"#0b7a43":(cad?"#0d1620":"#1a4f9e"); x.lineWidth=cad?Math.max(1.6,(o.lw||3)*0.7)+(w.lock?1:0):(o.lw||3)+(w.lock?1:0);
    x.beginPath(); x.moveTo(a.x,a.y); x.lineTo(c.x,c.y); x.stroke();
  });
  // Bauliche Objekte
  (f.objs||[]).forEach(function(ob){ var tt=fvT(ob.type)||{}; if(!tt.sym||!fvObjShown(ob,f)||ob.hd) return; var Cc=P({x:ob.x,y:ob.y}), uu=fs*0.9*1.35; o.lbl.push({x0:Cc.x-uu,x1:Cc.x+uu,y0:Cc.y-uu,y1:Cc.y+uu}) });
  o.rooms=rms; [1,0].forEach(function(pass){ (f.objs||[]).forEach(function(ob){ if(!fvObjShown(ob,f)) return; var tt=fvT(ob.type)||{}; if(!!tt.mb===!!pass) fvPaintObj(x,ob,P,s,o)}) }); fvPaintDims(x,P,s,o);
  (f.pins||[]).forEach(function(pn,i){fvPaintPin(x,pn,i,P,o)});
  (f.shapes||[]).forEach(function(sh){fvPaintShape(x,sh,P,o)});
  if(fv.topA&&o.grid){ var tp=P(fv.topA); x.save(); x.fillStyle="#b08a3c"; x.beginPath(); x.arc(tp.x,tp.y,6,0,7); x.fill(); x.restore() }
  if(fv.shDraw&&o.grid){ var dp=fv.shDraw.pts; x.save(); x.strokeStyle="#7a3fb0"; x.lineWidth=3; x.lineJoin="round"; x.beginPath(); dp.forEach(function(q,i){var pq=P(q); if(i) x.lineTo(pq.x,pq.y); else x.moveTo(pq.x,pq.y)}); x.stroke(); x.restore() }
  // Maße
  x.font="600 "+fs+"px system-ui,Arial,sans-serif"; x.textAlign="center"; x.textBaseline="middle";
  f.walls.forEach(function(w){
    if(w.arc&&!w.kind) return;
    var a=P(fvN(w.a)),c=P(fvN(w.b)),L=Math.hypot(c.x-a.x,c.y-a.y),ex0=(fvIsSlope(w)?"H "+fvNum((w.h||2000)/1000,2)+" m":"")+(w.vs?(fvIsSlope(w)?" · ":"")+"WV":"")+(w.alock&&o.angles?" ∠":""),t=(fvIsRun(w)||o.sel===w.id)?(fvFmt(fvLen(w))+(ex0?" · "+ex0:"")):ex0,tw=(t?x.measureText(t).width:0)+(w.lock?fs*1.1:0)+fs*0.9;
    if(!t&&!w.lock) return;   /* Pille: nur Sperr-Anzeige/Hinweise; die Wandlänge steht als Maß außen */
    if(o.hideLock) return;    /* im Druck/Export nie */
    if(L<tw+6) return;
    if(o.hideWl&&fvDC(f).wl&&!fvIsRun(w)) return; /* Export: Wandlängen weglassen (Raummaß steht schon im Raum) */
    if(o.hideLock&&w.lock) return; /* Export: grünes Schloss-Maß weglassen, es überdeckt Wandtext und Symbole */
    if(fvIsRun(w)&&o.sel!==w.id) return;
    if((w.hd||!fvDC(f).wl)&&o.sel!==w.id) return;
    var ang=Math.atan2(c.y-a.y,c.x-a.x); if(ang>Math.PI/2||ang<-Math.PI/2) ang+=Math.PI;
    var fr=fvIsSlope(w)?Math.max(0.18,Math.min(0.5,(tw/2+6)/L)):0.5; x.save(); x.translate(a.x+(c.x-a.x)*fr,a.y+(c.y-a.y)*fr); x.rotate(ang);
    x.fillStyle="rgba(255,255,255,.94)"; x.strokeStyle=w.lock?"#0b7a43":"#9db4d6"; x.lineWidth=1;
    var bw=tw,bh=fs*1.5; x.beginPath(); if(x.roundRect) x.roundRect(-bw/2,-bh/2,bw,bh,bh/3); else x.rect(-bw/2,-bh/2,bw,bh); x.fill(); x.stroke();
    x.fillStyle=w.lock?"#0b7a43":"#14202b";
    if(w.lock){ if(t) x.fillText(t,fs*0.55,0); fvLockGlyph(x,t?(-bw/2+fs*0.95):0,0,fs*0.42,"#0b7a43") } else x.fillText(t,0,0);
    x.restore();
  });
  // Flächenbeschriftung
  x.fillStyle="#4a5f7a";
  fvRooms().forEach(function(r){
    var rd=(f.rooms||{})[r.key]||{},p=P({x:r.cx+(rd.dx||0),y:r.cy+(rd.dy||0)}),ln=[];
    if(rd.name) ln.push({t:rd.name,b:1});
    ln.push({t:fvNum(r.area,2)+" m²",b:1});
    if(rd.h1) ln.push({t:"OKFF–UK "+fvFmt(rd.h1)+(rd.h2?"  ·  UK–Rohdecke "+fvFmt(rd.h2):"")});
    if(rd.h1) ln.push({t:"Raumhöhe gesamt "+fvFmt((rd.h1||0)+(rd.h2||0))+" mm",b:1});
    ln.forEach(function(l,i){ x.font=(l.b?"600 ":"500 ")+(fs*(l.b?1.05:0.9))+"px system-ui,Arial,sans-serif"; var yy=p.y+(i-(ln.length-1)/2)*fs*1.3; x.save(); x.lineJoin="round"; x.lineWidth=4; x.strokeStyle="rgba(255,255,255,.9)"; x.strokeText(l.t,p.x,yy); x.restore(); x.fillStyle="#4a5f7a"; x.fillText(l.t,p.x,yy) });
  });
  // Winkel an Ecken
  if(o.angles){
    x.font="600 "+(fs*0.88)+"px system-ui,Arial,sans-serif"; x.textAlign="center"; x.textBaseline="middle";
    f.nodes.forEach(function(n){
      var ws=f.walls.filter(function(w){return !w.kind&&(w.a===n.id||w.b===n.id)}); if(ws.length!==2) return;
      var p=P(n),vs=ws.map(function(w){var q=P(fvN(w.a===n.id?w.b:w.a));return Math.atan2(q.y-p.y,q.x-p.x)}),d=vs[1]-vs[0]; d=((d+3*Math.PI)%(2*Math.PI))-Math.PI;
      var deg=Math.abs(d)*180/Math.PI,r=fs*1.5; x.strokeStyle="#6a1b9a"; x.lineWidth=1.3; x.beginPath(); x.arc(p.x,p.y,r*0.6,vs[0],vs[0]+d,d<0); x.stroke();
      var mid=vs[0]+d/2,tx=p.x+Math.cos(mid)*r*1.55,ty=p.y+Math.sin(mid)*r*1.55,lk=ws[0].alock&&ws[1].alock;
      x.lineJoin="round"; x.lineWidth=4; x.strokeStyle="rgba(255,255,255,.95)"; var tt=fvNum(deg,1)+"°"; x.strokeText(tt,tx,ty); x.fillStyle=lk?"#0b7a43":"#6a1b9a"; x.fillText(tt,tx,ty);
      if(lk) fvLockGlyph(x,tx+x.measureText(tt).width/2+fs*0.5,ty,fs*0.36,"#0b7a43");
    });
  }
  // Punkte
  if(o.nodes){
    f.nodes.forEach(function(n){
      var p=P(n),sel=o.selN===n.id; x.beginPath(); x.arc(p.x,p.y,sel?8:5.5,0,7); x.fillStyle=sel?"#ffb020":"#fff"; x.fill(); x.lineWidth=2; x.strokeStyle="#1a4f9e"; x.stroke();
    });
  }
}
function fvArc(x,c,r,a1,a2){var d=a2-a1; d=((d+3*Math.PI)%(2*Math.PI))-Math.PI; x.beginPath(); x.arc(c.x,c.y,r,a1,a1+d,d<0); x.stroke()}
function fvDoorMeta(o){return {mode:o.dmode||"swing",open:o.open||"in",hinge:o.hinge||"l"}}
function fvPaintDoor(x,o,A,B,wp,ux,uy,nx,ny,thin,e,rooms,ck){
  ck=ck||{};
  var dm=fvDoorMeta(o),isg=fvWallInner(fvW(o.wall),rooms),sg=dm.open==="out"?-isg:isg,m={x:nx*sg,y:ny*sg},left={x:-m.y,y:m.x},atA=(dm.hinge==="l")===((left.x*ux+left.y*uy)<0);
  var pv=atA?A:B,fr=atA?B:A;
  function ln(p,q){x.beginPath();x.moveTo(p.x,p.y);x.lineTo(q.x,q.y);x.stroke()}
  /* CAD: Türblatt als schmales Rechteck (ca. 40 mm), Schwenkbogen dünn und durchgezogen */
  function leaf(p,dirx,diry,len){
    if(!ck.cad||ck.thin||ck.dash){ ln(p,{x:p.x+dirx*len,y:p.y+diry*len}); return }
    var th=Math.max(2.2,40*(ck.s||0.1)), q={x:p.x+dirx*len,y:p.y+diry*len}, wx=-diry*th/2*(-1), wy=dirx*th/2*(-1);
    x.save(); x.fillStyle=(o&&o.glas)?"#cfe9f5":"#fff"; x.beginPath(); x.moveTo(p.x+wx,p.y+wy); x.lineTo(q.x+wx,q.y+wy); x.lineTo(q.x-wx,q.y-wy); x.lineTo(p.x-wx,p.y-wy); x.closePath(); x.fill(); x.stroke(); x.restore();
  }
  function arcStyle(){ if(ck.cad&&!ck.dash){ x.save(); x.strokeStyle="#4a5d73"; x.lineWidth=Math.max(1,thin*0.7); x.setLineDash([]) } else { x.save(); x.setLineDash([thin*3,thin*2]) } }
  if(dm.mode==="swing"||dm.mode==="pendel"){
    leaf(pv,m.x,m.y,wp); arcStyle(); fvArc(x,pv,wp,Math.atan2(m.y,m.x),Math.atan2(fr.y-pv.y,fr.x-pv.x)); x.restore();
    if(dm.mode==="pendel"){ leaf(pv,-m.x,-m.y,wp); arcStyle(); fvArc(x,pv,wp,Math.atan2(-m.y,-m.x),Math.atan2(fr.y-pv.y,fr.x-pv.x)); x.restore() }
  }else if(dm.mode==="double"){
    var h=wp/2,mid={x:(A.x+B.x)/2,y:(A.y+B.y)/2};
    leaf(A,m.x,m.y,h); leaf(B,m.x,m.y,h); arcStyle();
    fvArc(x,A,h,Math.atan2(m.y,m.x),Math.atan2(mid.y-A.y,mid.x-A.x)); fvArc(x,B,h,Math.atan2(m.y,m.x),Math.atan2(mid.y-B.y,mid.x-B.x)); x.restore();
  }else{
    var k=(fr.x-pv.x)/wp*0+0, dx=(fr.x-pv.x)/wp, dy=(fr.y-pv.y)/wp, off=e*1.1, pw=wp*0.55, th=Math.max(2.5,e*0.7);
    var p0={x:pv.x+m.x*off,y:pv.y+m.y*off},p1={x:p0.x+dx*pw,y:p0.y+dy*pw},tx=-m.x*th,ty=-m.y*th;
    x.fillStyle="#eef2f7"; x.beginPath(); x.moveTo(p0.x,p0.y); x.lineTo(p1.x,p1.y); x.lineTo(p1.x+m.x*th,p1.y+m.y*th); x.lineTo(p0.x+m.x*th,p0.y+m.y*th); x.closePath(); x.fill(); x.stroke();
    x.setLineDash([thin*3,thin*2]); var a0={x:p1.x+m.x*th/2,y:p1.y+m.y*th/2},a1={x:p0.x+dx*wp*0.98+m.x*th/2,y:p0.y+dy*wp*0.98+m.y*th/2}; ln(a0,a1); x.setLineDash([]);
    ln(a1,{x:a1.x-dx*e*1.2+m.x*e*0.7,y:a1.y-dy*e*1.2+m.y*e*0.7}); ln(a1,{x:a1.x-dx*e*1.2-m.x*e*0.7,y:a1.y-dy*e*1.2-m.y*e*0.7});
  }
}
function fvObjLabel(o){
  var t=fvT(o.type); if(t.sym) return t.c+" +"+fvFmt(o.z||0);
  if(o.type==="door"&&(o.dmode==="slide"||o.dmode==="pocket")) return (o.fire?o.fire+" ":"")+(o.dmode==="pocket"?"TaschT ":"SchT ")+fvFmt(o.w)+"×"+fvFmt(o.h);
  if(o.type==="door"&&o.fire) return o.fire+" "+t.c+" "+fvFmt(o.w)+"×"+fvFmt(o.h);
  var tx=t.c+" "+fvFmt(o.w)+"×"+fvFmt(t.wall?o.h:o.d);
  if(t.wall&&(o.type==="window")) tx+=" · BRH "+fvFmt(o.sill||0);
  if(o.type==="hole"||o.type==="niche") tx+=" · UK "+fvFmt(o.sill||0);
  if(t.beam) return "UZ B"+fvFmt(o.w)+" H"+fvFmt(o.h)+" T"+fvFmt(o.d||0)+" · UK "+fvFmt(o.z||0)+" ab OKFFB";
  if(!t.wall) tx+=" · H "+fvFmt(o.h);
  return tx;
}
var FV_SYM_MM=110;   /* Symbolgröße im Plan in mm: wächst und schrumpft mit dem Grundriss */
function fvSymPx(s,op){ return Math.max(2,((op&&op.symMm)||(fv.f&&fv.f.symMm)||FV_SYM_MM)*s) }   /* gemeinsame Größe für Symbole, Fotopunkte, Referenzpunkte */
function fvPaintSym(x,o,P,s,op){
  var u=fvSymPx(s,op), fs=u/0.9;
  var t=fvT(o.type),sel=op.selO===o.id,C=P({x:o.x,y:o.y}),col=FV_CATC[t.cat]||"#444",norm=op.symStyle!=="simple";   /* DIN-nahe Darstellung ist Standard */
  x.save(); x.translate(C.x,C.y); x.rotate((o.rot||0)*Math.PI/180); x.lineCap="round"; x.lineJoin="round";
  if(t.w){
    var wp=(o.w||t.w)*s,dp=(o.d||t.d)*s,y0=t.mount==="wall"?0:-dp/2;
    x.fillStyle=col; x.globalAlpha=0.22; x.fillRect(-wp/2,y0,wp,dp); x.globalAlpha=1; x.strokeStyle=col; x.lineWidth=1.6; x.strokeRect(-wp/2,y0,wp,dp);
    if(o.type==="hk"){ x.lineWidth=1; for(var q=-wp/2+wp/8;q<wp/2;q+=wp/8){x.beginPath();x.moveTo(q,y0);x.lineTo(q,y0+dp);x.stroke()} }
    if(t.rg==="lamp"){ x.lineWidth=1; var ii=Math.min(wp,dp)*0.08; x.strokeRect(-wp/2+ii,y0+ii,wp-2*ii,dp-2*ii); x.beginPath(); x.moveTo(-wp/2,y0); x.lineTo(wp/2,y0+dp); x.moveTo(wp/2,y0); x.lineTo(-wp/2,y0+dp); x.stroke() }
    if(t.rg==="kas"){ x.lineWidth=1; var m1=Math.min(wp,dp)*0.18; x.strokeRect(-wp/2+m1,y0+m1,wp-2*m1,dp-2*m1);
      var lw2=Math.min(wp,dp)*0.07; [[0,-1],[0,1],[-1,0],[1,0]].forEach(function(v){ var cx3=v[0]*(Math.min(wp,dp)/2-m1*0.5)*(v[0]?1:0)+(v[0]?0:0), px,py,qw,qh; if(v[0]===0){ qw=(wp-2*m1)*0.6; qh=lw2; px=-qw/2; py=y0+dp/2+v[1]*(dp/2-m1-lw2*1.5)-qh/2 } else { qw=lw2; qh=(dp-2*m1)*0.6; px=v[0]*(wp/2-m1-lw2*1.5)-qw/2; py=y0+dp/2-qh/2 } x.fillRect(px,py,qw,qh) }) }
    if(o.type==="dh"||o.type==="kli"){ x.lineWidth=1; x.beginPath(); x.moveTo(-wp/2,y0); x.lineTo(wp/2,y0+dp); x.moveTo(wp/2,y0); x.lineTo(-wp/2,y0+dp); x.stroke() }
    x.rotate(-(o.rot||0)*Math.PI/180); var cy2=t.mount==="wall"?dp/2:0; x.fillStyle=col; x.font="700 "+(fs*0.8)+"px system-ui,Arial,sans-serif"; x.textAlign="center"; x.textBaseline="middle";
    var mw=Math.max(wp,dp); if(mw>u*2.2){ var rr=(o.rot||0)*Math.PI/180; x.fillText(t.c,-Math.sin(rr)*cy2,Math.cos(rr)*cy2) }
  }else if(norm&&t.g){
    x.strokeStyle=col; x.fillStyle=col; x.lineWidth=1.8;
    function ln(a,b,c2,d){x.beginPath();x.moveTo(a,b);x.lineTo(c2,d);x.stroke()}
    if(t.g==="sock"){ x.beginPath(); x.arc(0,0,u*0.75,0,Math.PI,false); x.closePath(); x.fill(); ln(-u*0.95,0,u*0.95,0); ln(0,0,0,-u*0.55); for(var i=1;i<t.k;i++) ln(-u*0.3,-u*0.18*i-u*0.05,u*0.3,-u*0.18*i-u*0.05) }
    else if(t.g==="switch"){ ln(0,0,0,u*0.7); x.fillStyle="#fff"; x.beginPath(); x.arc(0,u*1.0,u*0.3,0,7); x.fill(); x.stroke(); var sk=t.sk||"";
      if(sk!=="wech"&&sk!=="kr") ln(u*0.2,u*1.2,u*0.9,u*1.8);
      if(sk==="ser") ln(u*0.35,u*1.05,u*1.05,u*1.65);
      if(sk==="wech"||sk==="kr"){ ln(u*0.2,u*1.2,u*0.9,u*1.8); ln(-u*0.2,u*1.2,-u*0.9,u*1.8) }
      if(sk==="kr"){ ln(u*0.35,u*1.05,u*1.05,u*1.65); ln(-u*0.35,u*1.05,-u*1.05,u*1.65) }
      if(sk==="tast"){ x.fillStyle=col; x.beginPath(); x.arc(0,u*1.0,u*0.17,0,7); x.fill(); ln(u*0.3,u*1.0,u*1.0,u*1.0) }
      if(sk==="dim"){ x.fillStyle=col; x.beginPath(); x.moveTo(u*0.5,u*1.9); x.lineTo(u*1.2,u*1.9); x.lineTo(u*1.2,u*1.2); x.closePath(); x.fill() } }
    else if(t.g==="ceil"){ x.fillStyle="#fff"; x.beginPath(); x.arc(0,0,u*0.8,0,7); x.fill(); x.stroke(); ln(-u*0.57,-u*0.57,u*0.57,u*0.57); ln(u*0.57,-u*0.57,-u*0.57,u*0.57) }
    else if(t.g==="wlamp"){ ln(0,0,0,u*0.7); ln(-u*0.5,u*0.7,u*0.5,u*1.7); ln(u*0.5,u*0.7,-u*0.5,u*1.7) }
    else if(t.g==="circle"){ x.fillStyle="#fff"; x.beginPath(); x.arc(0,u*0.6,u*0.55,0,7); x.fill(); x.stroke() }
    else if(typeof dinGlyph==="function"&&dinGlyph(x,t,u,col,ln,o)){ /* weitere Zeichen nach DIN (din.js) */ }
  }else if(norm){
    /* ohne eigenes Normzeichen: sachlicher Rahmen mit Kurzzeichen, kein Farbblock */
    var cyn=t.mount==="wall"?u:0; x.fillStyle="#fff"; x.strokeStyle=col; x.lineWidth=1.6; x.beginPath(); x.rect(-u,cyn-u*0.8,2*u,1.6*u); x.fill(); x.stroke();
    x.rotate(-(o.rot||0)*Math.PI/180); var rrn=(o.rot||0)*Math.PI/180; x.fillStyle=col; x.font="700 "+(u*(t.c.length>3?0.5:t.c.length>2?0.6:0.75))+"px system-ui,Arial,sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.fillText(t.c,-Math.sin(rrn)*cyn,Math.cos(rrn)*cyn);
  }else{
    var cy=t.mount==="wall"?u:0; x.fillStyle=col; x.beginPath(); if(x.roundRect) x.roundRect(-u,cy-u,2*u,2*u,u*0.35); else x.rect(-u,cy-u,2*u,2*u); x.fill();
    x.rotate(-(o.rot||0)*Math.PI/180); var rr2=(o.rot||0)*Math.PI/180; x.fillStyle="#fff"; x.font="700 "+(u*(t.c.length>2?0.62:0.78))+"px system-ui,Arial,sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.fillText(t.c,-Math.sin(rr2)*cy,Math.cos(rr2)*cy);
  }
  x.restore();
  if(sel){ x.save(); x.strokeStyle="#ffb020"; x.lineWidth=3; x.beginPath(); x.arc(C.x,C.y,u*2.1,0,7); x.stroke(); x.restore() }
  x.save(); x.font="600 "+(fs*0.82)+"px system-ui,Arial,sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.lineJoin="round"; x.lineWidth=3.5; x.strokeStyle="rgba(255,255,255,.95)";
  var lt=(typeof dinHeightLabel==="function"?dinHeightLabel(o,t):"+"+fvFmt(o.z||0)), lw=x.measureText(lt).width+6, lh=fs*0.95, reg=op.lbl||(op.lbl=[]);
  function hit(cx,cy){ var b0=cx-lw/2,b1=cx+lw/2,c0=cy-lh/2,c1=cy+lh/2; return reg.some(function(r){return b0<r.x1&&b1>r.x0&&c0<r.y1&&c1>r.y0}) }
  /* Höhenangabe an die erste freie Stelle setzen (unten, oben, seitlich, weiter weg), damit sie bei eng liegenden Symbolen nichts überdeckt */
  var cand=[[C.x,C.y+u*2.5],[C.x+u*1.5+lw/2,C.y+u*0.2],[C.x-u*1.5-lw/2,C.y+u*0.2],[C.x,C.y-u*2.5],[C.x+u*1.4+lw/2,C.y+u*2.5],[C.x-u*1.4-lw/2,C.y+u*2.5],[C.x,C.y+u*3.9],[C.x,C.y-u*3.9]], pick=cand[0];
  /* weitere Ringe um das Symbol (jeweils 8 Richtungen), falls alles in der Nähe belegt ist */
  [3.2,4.6,6.2,8].forEach(function(R){ [90,270,0,180,45,135,225,315].forEach(function(a){ var r=a*Math.PI/180; cand.push([C.x+Math.cos(r)*(R*u+Math.abs(Math.cos(r))*lw/2),C.y+Math.sin(r)*R*u]) }) });
  function ovl(cx,cy){ var b0=cx-lw/2,b1=cx+lw/2,c0=cy-lh/2,c1=cy+lh/2,sum=0; reg.forEach(function(r){ var w=Math.min(b1,r.x1)-Math.max(b0,r.x0),h=Math.min(c1,r.y1)-Math.max(c0,r.y0); if(w>0&&h>0) sum+=w*h }); return sum }
  var ci=0, found=false;
  for(ci=0;ci<cand.length;ci++){ if(!hit(cand[ci][0],cand[ci][1])){ pick=cand[ci]; found=true; break } }
  if(!found){ var bo=1e18; cand.forEach(function(c,i){ var v=ovl(c[0],c[1])+i*0.01; if(v<bo){ bo=v; pick=c; ci=i } }) }
  var lx=pick[0], ly=pick[1];
  reg.push({x0:lx-lw/2,x1:lx+lw/2,y0:ly-lh/2,y1:ly+lh/2}); reg.push({x0:C.x-u,x1:C.x+u,y0:C.y-u,y1:C.y+u}); (op.lbA=op.lbA||[]).push({x0:lx-lw/2,x1:lx+lw/2,y0:ly-lh/2,y1:ly+lh/2,cx:C.x,cy:C.y,u:u});
  if(ci>0&&ci<cand.length&&Math.hypot(lx-C.x,ly-C.y)>u*3.2){ x.strokeStyle=col; x.lineWidth=1; x.beginPath(); x.moveTo(C.x,C.y+(ly>C.y?u:-u)*(Math.abs(ly-C.y)>u?1:0)); x.lineTo(lx,ly+(ly>C.y?-lh/2:lh/2)*(Math.abs(ly-C.y)>u?1:0)); x.stroke() }
  x.strokeText(lt,lx,ly); x.fillStyle=col; x.fillText(lt,lx,ly); x.restore();
}
function fvDC(f){var d=(f||fv.f).dim||{}; return {mode:d.mode||"chain",ow:d.ow!==false,sy:d.sy!==false,fr:d.fr!==false,wl:d.wl!==false,wt:d.wt!==false,mo:d.mo!==false}}
function fvCatOf(o){var t=fvT(o.type)||{}; return t.sym?t.cat:(t.mb?"moe":(t.lib?"den":"bau"))}
function fvObjShown(o,f){ f=f||fv.f; return !o.ho&&!(f.hcat&&f.hcat[fvCatOf(o)]) }
function fvSymWall(o){
  var t=fvT(o.type); if(!t||!t.sym||t.mount!=="wall") return null; var f=fv.f,best=null,bd=1e9;
  f.walls.forEach(function(w){ if(w.kind) return; var a=fvN(w.a),b=fvN(w.b); if(!a||!b) return; var L=Math.hypot(b.x-a.x,b.y-a.y)||1,ux=(b.x-a.x)/L,uy=(b.y-a.y)/L,px=o.x-a.x,py=o.y-a.y,al=px*ux+py*uy,pd=Math.abs(-px*uy+py*ux);
    if(al<-80||al>L+80) return; if(pd<bd&&pd<=(w.t||0)+260){bd=pd;best={w:w,pos:Math.max(0,Math.min(L,al)),L:L}} });
  return best;
}
var fvDK=1,fvVP=null;
function fvClipT(A,B,W,H,m){ /* sichtbarer Anteil [t0,t1] der Strecke A-B im Fenster (Liang-Barsky) */
  var dx=B.x-A.x,dy=B.y-A.y,t0=0,t1=1,p=[-dx,dx,-dy,dy],q=[A.x-m,W-m-A.x,A.y-m,H-m-A.y];
  for(var i=0;i<4;i++){ if(p[i]===0){ if(q[i]<0) return null } else { var r=q[i]/p[i]; if(p[i]<0){ if(r>t1) return null; if(r>t0) t0=r } else { if(r<t0) return null; if(r<t1) t1=r } } }
  return t1>=t0?[t0,t1]:null;
}
function fvDimSeg(x,A,B,n,b0,off,txt,fs,row){
  var k=fvDK,p1={x:A.x+n.x*off,y:A.y+n.y*off},p2={x:B.x+n.x*off,y:B.y+n.y*off},ang=Math.atan2(B.y-A.y,B.x-A.x);
  x.save(); x.strokeStyle="#6a7d95"; x.lineWidth=Math.max(0.7,Math.min(2,k)); x.beginPath();
  x.moveTo(A.x+n.x*b0,A.y+n.y*b0); x.lineTo(p1.x+n.x*4*k,p1.y+n.y*4*k); x.moveTo(B.x+n.x*b0,B.y+n.y*b0); x.lineTo(p2.x+n.x*4*k,p2.y+n.y*4*k);
  x.moveTo(p1.x,p1.y); x.lineTo(p2.x,p2.y); var ux=Math.cos(ang),uy=Math.sin(ang);
  [p1,p2].forEach(function(p){x.moveTo(p.x-(ux-n.x)*3.5*k,p.y-(uy-n.y)*3.5*k); x.lineTo(p.x+(ux-n.x)*3.5*k,p.y+(uy-n.y)*3.5*k)});
  x.stroke();
  var a2=ang; if(a2>Math.PI/2||a2<-Math.PI/2) a2+=Math.PI; var d=off+fs*(0.62+row*1.05)+2*k;
  var tm=0.5; if(fvVP&&k!==1){ var ct=fvClipT(p1,p2,fvVP.w,fvVP.h,fs*1.5); if(!ct){ x.restore(); return } tm=(ct[0]+ct[1])/2 }   /* Beschriftung bleibt im sichtbaren Teil der Maßlinie */
  x.translate(A.x+(B.x-A.x)*tm+n.x*d,A.y+(B.y-A.y)*tm+n.y*d); x.rotate(a2); x.font="500 "+(fs*0.8)+"px system-ui,Arial,sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.lineJoin="round"; x.lineWidth=3*k; x.strokeStyle="rgba(255,255,255,.95)"; x.strokeText(txt,0,0); x.fillStyle="#2f4258"; x.fillText(txt,0,0);
  x.restore();
}
function fvPaintDims(x,P,s,o){
  var f=fv.f,dc=fvDC(f),fs=o.dfs||o.fs||13; if(!f.walls.length) return; if(o.dfs&&fs<5) return; fvDK=o.dfs?fs/13:1;
  var objs=(f.objs||[]).filter(function(q){return fvObjShown(q,f)&&!q.hd});
  f.walls.forEach(function(w){
    if(w.kind||w.hd) return; var a=fvN(w.a),b=fvN(w.b); if(!a||!b) return;
    var L=Math.hypot(b.x-a.x,b.y-a.y); if(L<1) return; var ux=(b.x-a.x)/L,uy=(b.y-a.y)/L,wsg=fvWallInner(w,o.rooms)||1;
    var t=w.t||0,rf=w.ref||"i",outMm=t?(rf==="i"?t:rf==="c"?t/2:0):0;
    var n={x:-(-uy)*wsg*0,y:0}; var sA=P(a),sB=P(b),sl=Math.hypot(sB.x-sA.x,sB.y-sA.y)||1,sux=(sB.x-sA.x)/sl,suy=(sB.y-sA.y)/sl; n={x:suy*wsg,y:-sux*wsg}; // nach außen (weg vom Raum)
    var lanes=[];
    if(dc.ow){ var op=[]; objs.forEach(function(q){ var tp=fvT(q.type); if(tp.wall&&q.wall===w.id) op.push(q) }); if(op.length) lanes.push({k:"ow",items:op.map(function(q){return {a:q.pos,b:q.pos+q.w}})}) }
    if(dc.sy){ var sp=[]; objs.forEach(function(q){ var tp=fvT(q.type); if(tp.sym&&tp.mount==="wall"){ var m=fvSymWall(q); if(m&&m.w.id===w.id) sp.push({a:m.pos,b:m.pos}) } }); if(sp.length) lanes.push({k:"sy",items:sp}) }
    var e0=t?(t-outMm):0; if(L-2*e0<50) e0=0;   /* Innenmaß: Kettenmaße zwischen den Innenflächen */
    var b0=outMm*s+3*fvDK,off=b0+10*fvDK;
    lanes.forEach(function(ln){
      var bp=[e0],i; ln.items.forEach(function(q){ if(q.a<e0||q.b>L-e0) return; bp.push(q.a); if(q.b>q.a) bp.push(q.b)}); bp.push(L-e0); bp.sort(function(p,q){return p-q});
      var segs=[]; if(dc.mode==="chain"){ for(i=1;i<bp.length;i++) if(bp[i]-bp[i-1]>=1) segs.push([bp[i-1],bp[i]]) }
      else { ln.items.forEach(function(q){ if(q.a-e0>=1) segs.push([e0,q.a]); if(q.b<=L-e0-1) segs.push([q.b,L-e0]) }) }
      var narrow=0; x.font="500 "+(fs*0.8)+"px system-ui,Arial,sans-serif";
      var info=segs.map(function(sg,j){ var txt=fvFmt(sg[1]-sg[0]),px=(sg[1]-sg[0])*s,tw=x.measureText(txt).width+6,row=0; if(px<tw){ row=1+(narrow++%2) } return {sg:sg,txt:txt,row:row} });
      // schmale Maße versetzen sich in Zeilen; zusammen ergibt das den Platzbedarf der Spur
      var rows=info.reduce(function(m,q){return Math.max(m,q.row)},0);
      info.forEach(function(q){ var A=P({x:a.x+ux*q.sg[0],y:a.y+uy*q.sg[0]}),B=P({x:a.x+ux*q.sg[1],y:a.y+uy*q.sg[1]}); fvDimSeg(x,A,B,n,b0,off,q.txt,fs,q.row) });
      off+=fs*(1.45+rows*1.05)+6*fvDK; if(dc.mode==="chain") b0=Math.max(b0,off-fs*0.5);
    });
    if(dc.wt&&!o.hideWl){ var tA=P({x:a.x+ux*e0,y:a.y+uy*e0}),tB=P({x:b.x-ux*e0,y:b.y-uy*e0}); fvDimSeg(x,tA,tB,n,Math.max(b0,off-fs*0.5),off,fvFmt(L-2*e0),fs,0); off+=fs*1.45+6*fvDK; }
    if(w.dmo&&t){ var ex=t-e0,oA=P({x:a.x-ux*ex,y:a.y-uy*ex}),oB=P({x:b.x+ux*ex,y:b.y+uy*ex}); fvDimSeg(x,oA,oB,n,Math.max(b0,off-fs*0.5),off,fvFmt(L+2*ex)+" a",fs,0) }   /* Außenmaß, je Wand aktivierbar */
  });
}
function fvShapePts(kind,a,b){
  var dx=b.x-a.x,dy=b.y-a.y;
  if(kind==="rect") return [{x:a.x,y:a.y},{x:b.x,y:a.y},{x:b.x,y:b.y},{x:a.x,y:b.y}];
  if(kind==="square"){ var sd=Math.max(Math.abs(dx),Math.abs(dy)),sx=dx<0?-1:1,sy=dy<0?-1:1,c={x:a.x+sx*sd,y:a.y+sy*sd}; return [{x:a.x,y:a.y},{x:c.x,y:a.y},{x:c.x,y:c.y},{x:a.x,y:c.y}] }
  if(kind==="circle"){ var r=Math.hypot(dx,dy),o=[]; for(var i=0;i<48;i++){var an=i*Math.PI/24; o.push({x:a.x+r*Math.cos(an),y:a.y+r*Math.sin(an)})} return o }
  if(kind==="line") return [{x:a.x,y:a.y},{x:b.x,y:b.y}];
  return null;
}
function fvShapeSize(sh){var b=fvShapeBox(sh); if(sh.kind==="line") return {w:Math.hypot(sh.pts[1].x-sh.pts[0].x,sh.pts[1].y-sh.pts[0].y)}; if(sh.kind==="circle") return {w:b.x1-b.x0}; return {w:b.x1-b.x0,h:b.y1-b.y0}}
function fvShapeSetSize(sh,w,h){
  var b=fvShapeBox(sh);
  if(sh.kind==="rect"||sh.kind==="square"){ h=sh.kind==="square"?w:h; sh.pts=[{x:b.cx-w/2,y:b.cy-h/2},{x:b.cx+w/2,y:b.cy-h/2},{x:b.cx+w/2,y:b.cy+h/2},{x:b.cx-w/2,y:b.cy+h/2}] }
  else if(sh.kind==="circle"){ sh.pts=fvShapePts("circle",{x:b.cx,y:b.cy},{x:b.cx+w/2,y:b.cy}) }
  else if(sh.kind==="line"){ var a=sh.pts[0],c=sh.pts[1],L=Math.hypot(c.x-a.x,c.y-a.y)||1; sh.pts[1]={x:a.x+(c.x-a.x)/L*w,y:a.y+(c.y-a.y)/L*w} }
}
function fvShapeBox(sh){var a=1e12,b=1e12,c=-1e12,d=-1e12; sh.pts.forEach(function(p){a=Math.min(a,p.x);b=Math.min(b,p.y);c=Math.max(c,p.x);d=Math.max(d,p.y)}); return {x0:a,y0:b,x1:c,y1:d,cx:(a+c)/2,cy:(b+d)/2}}
function fvHexA(h,a){ var m=/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(h||""); return m?"rgba("+parseInt(m[1],16)+","+parseInt(m[2],16)+","+parseInt(m[3],16)+","+a+")":"rgba(122,63,176,"+a+")" }
function fvPaintShape(x,sh,P,op){
  if(!sh.pts||sh.pts.length<2) return; var fs=op.fs||13,sel=op.selS===sh.id,cl=sh.pts.length>2&&sh.kind!=="line"; x.save(); x.lineJoin="round"; x.lineCap="round";
  x.beginPath(); sh.pts.forEach(function(q,i){var p=P(q); if(i) x.lineTo(p.x,p.y); else x.moveTo(p.x,p.y)}); if(cl) x.closePath();
  if(cl&&sh.fbh){ x.fillStyle="rgba(230,110,40,.17)"; x.fill(); x.save(); x.clip(); x.strokeStyle="rgba(217,98,43,.35)"; x.lineWidth=1.2; x.setLineDash([]); var hb=fvShapeBox(sh),h0=P({x:hb.x0,y:hb.y0}),h1=P({x:hb.x1,y:hb.y1}),hg=Math.max(8,(op.fs||13)*0.8); for(var hx=h0.x-(h1.y-h0.y);hx<h1.x;hx+=hg){ x.beginPath(); x.moveTo(hx,h1.y); x.lineTo(hx+(h1.y-h0.y),h0.y); x.stroke() } x.restore() }
  else if(cl){x.fillStyle=sh.col?fvHexA(sh.col,.16):"rgba(122,63,176,.13)"; x.fill()}
  if(sel){x.strokeStyle="#ffb020"; x.lineWidth=(op.lw||3)+6; x.stroke()}
  x.strokeStyle=sh.col||(sh.fbh?"#d9622b":"#7a3fb0"); x.lineWidth=Math.max(2,(op.lw||3)*0.7); x.setLineDash([(op.lw||3)*3,(op.lw||3)*1.6]); x.stroke(); x.setLineDash([]);
  if(sh.kind&&sh.kind!=="free"&&!sh.hd){ var sz=fvShapeSize(sh),bb=fvShapeBox(sh); x.font="500 "+(fs*0.78)+"px system-ui,Arial,sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.lineWidth=3; x.strokeStyle="rgba(255,255,255,.95)"; x.fillStyle="#5b2d86";
    function tl2(tt,px,py,rot){x.save();x.translate(px,py);x.rotate(rot||0);x.strokeText(tt,0,0);x.fillText(tt,0,0);x.restore()}
    if(sh.kind==="line"){ var pa=P(sh.pts[0]),pb=P(sh.pts[1]),an=Math.atan2(pb.y-pa.y,pb.x-pa.x); if(an>Math.PI/2||an<-Math.PI/2) an+=Math.PI; tl2(fvFmt(sz.w),(pa.x+pb.x)/2-Math.sin(an)*fs*0.9,(pa.y+pb.y)/2+Math.cos(an)*fs*0.9,an) }
    else if(sh.kind==="circle"){ var cc=P({x:bb.cx,y:bb.cy}); tl2("Ø "+fvFmt(sz.w),cc.x,cc.y+(sh.label?fs*1.3:0)) }
    else { var tp=P({x:bb.cx,y:bb.y0}),rp=P({x:bb.x1,y:bb.cy}); tl2(fvFmt(sz.w),tp.x,tp.y-fs*0.8); tl2(fvFmt(sz.h),rp.x+fs*0.9,rp.y,Math.PI/2) } }
  if((!sh.kind||sh.kind==="free")&&!sh.hd&&!sh.nd){ x.font="500 "+(fs*0.78)+"px system-ui,Arial,sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.lineWidth=3; x.strokeStyle="rgba(255,255,255,.95)"; x.fillStyle="#5b2d86";
    var np=sh.pts.length,segN=cl?np:np-1,cxm=0,cym=0; sh.pts.forEach(function(q){cxm+=q.x/np;cym+=q.y/np}); var cm=P({x:cxm,y:cym});
    for(var si=0;si<segN;si++){ var qa=sh.pts[si],qb=sh.pts[(si+1)%np],pa2=P(qa),pb2=P(qb),sl=Math.hypot(pb2.x-pa2.x,pb2.y-pa2.y),ln2=Math.hypot(qb.x-qa.x,qb.y-qa.y),tt2=fvFmt(ln2); if(sl<x.measureText(tt2).width+8) continue;
      var an2=Math.atan2(pb2.y-pa2.y,pb2.x-pa2.x),mx2=(pa2.x+pb2.x)/2,my2=(pa2.y+pb2.y)/2,nx2=-Math.sin(an2),ny2=Math.cos(an2); if((cm.x-mx2)*nx2+(cm.y-my2)*ny2>0){nx2=-nx2;ny2=-ny2}
      if(an2>Math.PI/2||an2<-Math.PI/2) an2+=Math.PI; x.save(); x.translate(mx2+nx2*fs*0.9,my2+ny2*fs*0.9); x.rotate(an2); x.strokeText(tt2,0,0); x.fillText(tt2,0,0); x.restore() }
    if(cl&&np>2){ var ar=0; for(var ai=0;ai<np;ai++){ var pp=sh.pts[ai],pn=sh.pts[(ai+1)%np]; ar+=pp.x*pn.y-pn.x*pp.y } ar=Math.abs(ar)/2/1e6; var at=fvNum(ar,2)+" m²",ay=cm.y+(sh.label?fs*1.4:0); x.font="600 "+(fs*0.85)+"px system-ui,Arial,sans-serif"; x.strokeText(at,cm.x,ay); x.fillText(at,cm.x,ay) } }
  if(sh.label){ var b=fvShapeBox(sh),c=P({x:b.cx,y:b.cy}); x.font="700 "+(fs*0.95)+"px system-ui,Arial,sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.lineWidth=4; x.strokeStyle="rgba(255,255,255,.95)"; x.strokeText(sh.label,c.x,c.y); x.fillStyle="#5b2d86"; x.fillText(sh.label,c.x,c.y) }
  x.restore();
}
function fvShapeAt(px,py){
  var best=null,bd=1e9; (fv.f.shapes||[]).forEach(function(sh){
    var d=1e9; for(var i=0;i<sh.pts.length;i++){ var a=fvScr(sh.pts[i]),b=fvScr(sh.pts[(i+1)%sh.pts.length]); if(sh.pts.length<3&&i===sh.pts.length-1) break; var vx=b.x-a.x,vy=b.y-a.y,L2=vx*vx+vy*vy||1,t=Math.max(0,Math.min(1,((px-a.x)*vx+(py-a.y)*vy)/L2)); d=Math.min(d,Math.hypot(px-(a.x+vx*t),py-(a.y+vy*t))) }
    if(sh.label){ var bx=fvShapeBox(sh),c=fvScr({x:bx.cx,y:bx.cy}); d=Math.min(d,Math.max(0,Math.hypot(px-c.x,py-c.y)-14)) }
    if(d<14&&d<bd){bd=d;best=sh} }); return best;
}
function fvStampAt(px,py){
  var best=null,bd=1e9; fvRooms().forEach(function(r){ var rd=(fv.f.rooms||{})[r.key]||{},p=fvScr({x:r.cx+(rd.dx||0),y:r.cy+(rd.dy||0)}),d=Math.hypot(px-p.x,py-p.y); if(d<34&&d<bd){bd=d;best=r} }); return best;
}
function fvDimOn(o,def){ return o.dv===1||(o.dv!==0&&def) }
var FV_WD=[["R","rechts",1,0],["L","links",-1,0],["U","oben",0,-1],["D","unten",0,1]];
function fvWallDist(o,dx,dy){ var t=fvRay(o.x,o.y,dx,dy); return t===null?null:t }
function fvDimsCenter(x,o,P,op){
  var fs=op.dfs||op.fs||13; if(op.dfs&&fs<5) return; var C=P({x:o.x,y:o.y}); x.save(); if(op.selO===o.id){x.shadowColor="#f59e0b";x.shadowBlur=10} x.font="500 "+(fs*0.8)+"px system-ui,Arial,sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.lineJoin="round";
  x.strokeStyle="#c2410c"; x.lineWidth=1.5; x.beginPath(); x.moveTo(C.x-6,C.y); x.lineTo(C.x+6,C.y); x.moveTo(C.x,C.y-6); x.lineTo(C.x,C.y+6); x.stroke();
  FV_WD.forEach(function(d){ var t=fvWallDist(o,d[2],d[3]); if(t===null||t<1) return; var p2=P({x:o.x+d[2]*t,y:o.y+d[3]*t});
    x.strokeStyle="#c2410c"; x.lineWidth=1; x.setLineDash([5,3]); x.beginPath(); x.moveTo(C.x,C.y); x.lineTo(p2.x,p2.y); x.stroke(); x.setLineDash([]);
    var cx=(C.x+p2.x)/2,cy=(C.y+p2.y)/2,tt=fvFmt(t); x.lineWidth=3; x.strokeStyle="rgba(255,255,255,.95)"; x.strokeText(tt,cx,cy); x.fillStyle="#9a3412"; x.fillText(tt,cx,cy) });
  x.restore();
}
function fvObjWallRows(o,dis){
  var t=fvT(o.type); if(t.wall||(t.sym&&t.mount==="wall")) return "";
  var h='<div class="row"><b style="min-width:100%">Abstand Mittelpunkt zur Wand (mm)</b>';
  FV_WD.forEach(function(d){ var v=fvWallDist(o,d[2],d[3]); h+=fvInp("fvW"+d[0],d[1],v===null?"":fvFmt(v),dis||v===null,70) });
  var on=fvDimOn(o,!t.sym);
  h+='</div><div class="row"><label class="snap"><input type="checkbox" id="fvOdv"'+(on?' checked':'')+'> Maße zu den Wänden anzeigen</label><label class="snap"><input type="checkbox" id="fvOdc"'+(o.dc?' checked':'')+'> vom Mittelpunkt statt von der Kante</label></div>';
  return h;
}
function fvDimsFree(x,o,P,op,hw,hd){
  var fs=op.dfs||op.fs||13; if(op.dfs&&fs<5) return; var rr=(o.rot||0)*Math.PI/180,cr=Math.cos(rr),sr=Math.sin(rr);
  x.save(); if(op.selO===o.id){x.shadowColor="#f59e0b";x.shadowBlur=10} x.font="500 "+(fs*0.8)+"px system-ui,Arial,sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.lineJoin="round";
  [[1,0,hw],[-1,0,hw],[0,1,hd],[0,-1,hd]].forEach(function(d){
    var dx=d[0]*cr-d[1]*sr,dy=d[0]*sr+d[1]*cr,t=fvRay(o.x,o.y,dx,dy); if(t===null) return; var dist=t-d[2]; if(dist<1) return;
    var p1=P({x:o.x+dx*d[2],y:o.y+dy*d[2]}),p2=P({x:o.x+dx*t,y:o.y+dy*t});
    x.strokeStyle="#6a7d95"; x.lineWidth=1; x.beginPath(); x.moveTo(p1.x,p1.y); x.lineTo(p2.x,p2.y); x.stroke();
    var cx=(p1.x+p2.x)/2,cy=(p1.y+p2.y)/2,tt=fvFmt(dist); x.lineWidth=3; x.strokeStyle="rgba(255,255,255,.95)"; x.strokeText(tt,cx,cy); x.fillStyle="#3a4d66"; x.fillText(tt,cx,cy) });
  x.restore();
}
function fvPaintPin(x,pn,i,P,op){
  var c=P(pn),s1=Math.hypot(P({x:1000,y:0}).x-P({x:0,y:0}).x,P({x:1000,y:0}).y-P({x:0,y:0}).y)/1000,u=fvSymPx(s1,op),fs=u/0.9,r=fs*0.95,sel=op.selPin===pn.id; x.save();
  x.fillStyle=sel?"#ffb020":"#fff"; x.strokeStyle="#7a3fb0"; x.lineWidth=2.2; x.beginPath(); x.arc(c.x,c.y,r,0,7); x.fill(); x.stroke();
  x.fillStyle="#7a3fb0"; x.fillRect(c.x-r*0.5,c.y-r*0.3,r,r*0.7); x.beginPath(); x.arc(c.x,c.y+r*0.05,r*0.22,0,7); x.fillStyle="#fff"; x.fill();
  x.font="700 "+(fs*0.95)+"px system-ui,Arial,sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.lineWidth=4; x.strokeStyle="rgba(255,255,255,.95)"; x.strokeText("F"+(i+1),c.x,c.y-r-fs*0.7); x.fillStyle="#5b2d86"; x.fillText("F"+(i+1),c.x,c.y-r-fs*0.7);
  x.restore();
}
function fvPinAt(px,py){ var best=null,bd=1e9; (fv.f.pins||[]).forEach(function(pn){ var p=fvScr(pn),d=Math.hypot(p.x-px,p.y-py); if(d<22&&d<bd){bd=d;best=pn} }); return best }
function fvPhotoOf(pn){ return (S.photos||[]).filter(function(p){return p.id===pn.pid})[0] }
function fvRay(px,py,dx,dy){
  var best=null; fv.f.walls.forEach(function(w){ if(w.kind) return; var a=fvN(w.a),b=fvN(w.b),ex=b.x-a.x,ey=b.y-a.y,den=dx*ey-dy*ex; if(Math.abs(den)<1e-9) return;
    var t=((a.x-px)*ey-(a.y-py)*ex)/den,u=((a.x-px)*dy-(a.y-py)*dx)/den; if(t>1&&u>=0&&u<=1&&(best===null||t<best)) best=t });
  return best;
}
function fvFurn(x,o,t,w,d,thin,sel,lw){
  var k=t.mb,ec=sel?"#ffb020":"#14202b";
  x.lineWidth=sel?lw+2:thin+0.4; x.strokeStyle=ec;
  if(k==="wall"){ x.fillStyle="rgba(255,255,255,.35)"; x.fillRect(-w/2,-d/2,w,d); x.setLineDash([thin*3,thin*2]); x.strokeRect(-w/2,-d/2,w,d); x.setLineDash([]); x.lineWidth=thin; x.beginPath(); x.moveTo(-w/2,d/2);x.lineTo(0,-d/2);x.lineTo(w/2,d/2); x.stroke(); return }
  if(k==="top"){ x.fillStyle="#efe6d2"; x.fillRect(-w/2,-d/2,w,d); x.strokeRect(-w/2,-d/2,w,d); return }
  x.fillStyle=k==="tall"?"#e3e7ee":"#f4efe4"; x.fillRect(-w/2,-d/2,w,d); x.strokeRect(-w/2,-d/2,w,d); x.lineWidth=thin;
  if(k==="base"||k==="tall"){ x.beginPath(); x.moveTo(-w/2+w*0.06,d/2-d*0.08); x.lineTo(w/2-w*0.06,d/2-d*0.08); x.stroke(); if(k==="tall"){x.beginPath();x.moveTo(-w/2,-d/2);x.lineTo(w/2,d/2);x.moveTo(-w/2,d/2);x.lineTo(w/2,-d/2);x.stroke()} }
  if(k==="basin"||k==="sink"){ x.fillStyle="#fff"; var bw=w*(k==="sink"?0.42:0.78),bh=d*0.62; function bas(cx){ x.beginPath(); if(x.ellipse) x.ellipse(cx,0,bw/2,bh/2,0,0,7); else x.arc(cx,0,bh/2,0,7); x.fill(); x.stroke() }
    if(k==="sink"){ bas(-w*0.24); bas(w*0.24) } else bas(0);
    x.fillStyle=ec; x.beginPath(); x.arc(0,-d/2+d*0.1,Math.max(1.5,thin*1.3),0,7); x.fill() }
}

/* Tür, Fenster, Durchbruch im CAD-Look: Wand wird über die volle Dicke aufgeschnitten */
function fvPaintOpeningCad(x,o,w0,A,B,wp,ux,uy,nx,ny,thin,lw,s,op){
  var tpx=w0.t*s, ins=fvWallInner(w0,op.rooms)||1, rf=w0.ref||"i", off=rf==="i"?-ins*tpx/2:rf==="o"?ins*tpx/2:0, lo=off-tpx/2, hi=off+tpx/2;
  function Q(p,k){ return {x:p.x+nx*k,y:p.y+ny*k} }
  function ln(p,q){ x.beginPath(); x.moveTo(p.x,p.y); x.lineTo(q.x,q.y); x.stroke() }
  var lw1=Math.max(1.5,lw*0.55);
  /* Ausschnitt in der Wand (etwas breiter als die Wand, damit der Umriss sicher verschwindet) */
  var g=lw1*1.2, c1=Q(A,lo-g), c2=Q(B,lo-g), c3=Q(B,hi+g), c4=Q(A,hi+g);
  x.fillStyle="#fff"; x.beginPath(); x.moveTo(c1.x,c1.y); x.lineTo(c2.x,c2.y); x.lineTo(c3.x,c3.y); x.lineTo(c4.x,c4.y); x.closePath(); x.fill();
  x.strokeStyle="#0d1620"; x.fillStyle="#0d1620"; x.lineWidth=lw1; x.lineCap="butt";
  /* Laibungen quer durch die Wand */
  ln(Q(A,lo),Q(A,hi)); ln(Q(B,lo),Q(B,hi));
  x.lineWidth=Math.max(1,thin*0.8);
  if(o.type==="window"){
    var k=tpx>5?[lo,lo+tpx/3,hi-tpx/3,hi]:[lo,off,hi];
    k.forEach(function(v){ ln(Q(A,v),Q(B,v)) });
    var segs=window.fnSegs?fnSegs(o):[{w:o.w,k:o.wmode||"fix",h:o.hinge}],cum=0;
    segs.forEach(function(sg,si){
      var f0=cum/o.w,f1=(cum+sg.w)/o.w; cum+=sg.w;
      var A2={x:A.x+(B.x-A.x)*f0,y:A.y+(B.y-A.y)*f0},B2={x:A.x+(B.x-A.x)*f1,y:A.y+(B.y-A.y)*f1},wp2=wp*(f1-f0);
      if(si>0){ x.save(); x.lineWidth=Math.max(1.4,thin*1.3); ln(Q(A2,lo),Q(A2,hi)); x.restore() }
      var wm=sg.k||"fix";
      if(wm!=="fix"){
        var po={wall:o.wall,dmode:wm==="doppel"?"double":"swing",open:"in",hinge:sg.h||o.hinge||"l"}, face=off+ins*tpx/2;
        x.save(); x.strokeStyle="#4a5d73"; x.lineWidth=Math.max(1,thin*0.7);
        if(wm==="dreh"||wm==="dk"||wm==="doppel") fvPaintDoor(x,po,Q(A2,face),Q(B2,face),wp2,ux,uy,nx,ny,thin,lw*1.3,op.rooms,{cad:true,dash:true,thin:true});
        if(wm==="kipp"||wm==="dk"){ var M={x:(A2.x+B2.x)/2+nx*(off+ins*tpx/2)+nx*ins*wp2*0.2,y:(A2.y+B2.y)/2+ny*(off+ins*tpx/2)+ny*ins*wp2*0.2}; x.setLineDash([thin*3,thin*2]); ln(Q(A2,face),M); ln(Q(B2,face),M); x.setLineDash([]) }
        x.restore();
      }
      if(sg.n&&wp2>14){ x.save(); x.fillStyle="#2f3f5c"; x.font="700 "+Math.max(9,Math.min(14,wp2*0.28))+"px system-ui,Arial,sans-serif"; x.textAlign="center"; x.textBaseline="middle"; var cm={x:(A2.x+B2.x)/2+nx*(off+ins*tpx*0.9+ins*Math.max(9,Math.min(14,wp2*0.28))*0.9),y:(A2.y+B2.y)/2+ny*(off+ins*tpx*0.9+ins*Math.max(9,Math.min(14,wp2*0.28))*0.9)}; x.fillText(sg.n,cm.x,cm.y); x.restore() }
    });
  }else if(o.type==="hole"){
    x.setLineDash([thin*3,thin*2]); ln(Q(A,lo),Q(B,lo)); ln(Q(A,hi),Q(B,hi)); x.setLineDash([]);
  }else if(o.type==="door"){
    var dm=fvDoorMeta(o), sg=(dm.open==="out"?-ins:ins), face=off+sg*tpx/2;
    x.lineWidth=Math.max(1,thin*0.8);
    fvPaintDoor(x,o,Q(A,face),Q(B,face),wp,ux,uy,nx,ny,thin,lw*1.3,op.rooms,{cad:true,tpx:tpx,s:s,off:off,sg:sg});
  }
}
function fvPaintObj(x,o,P,s,op){
  var t=fvT(o.type); if(!t) return; if(t.sym){fvPaintSym(x,o,P,s,op); if(!o.hd&&t.mount!=="wall"&&fvDimOn(o,fvDC().fr&&(op.selO===o.id||op.fs>15))){ if(o.dc) fvDimsCenter(x,o,P,op); else fvDimsFree(x,o,P,op,(t.w||o.w||120)/2,(t.d||o.d||120)/2) } return} var lw=op.lw||3,fs=op.fs||13,sel=op.selO===o.id,thin=Math.max(1.3,lw*0.45);
  x.save(); x.lineCap="butt";
  if(t.wall){
    var g=fvObjGeo(o); if(!g){x.restore();return}
    var A=P({x:g.a.x+g.ux*o.pos,y:g.a.y+g.uy*o.pos}),B=P({x:g.a.x+g.ux*(o.pos+o.w),y:g.a.y+g.uy*(o.pos+o.w)}),wp=Math.hypot(B.x-A.x,B.y-A.y),ux=(B.x-A.x)/(wp||1),uy=(B.y-A.y)/(wp||1),nx=-uy,ny=ux;
    if(sel){x.strokeStyle="#ffb020";x.lineWidth=lw+9;x.beginPath();x.moveTo(A.x,A.y);x.lineTo(B.x,B.y);x.stroke()}
    var w0=fvW(o.wall), cadOk=!!(op.cad&&w0&&w0.t&&o.type!=="niche");
    if(cadOk){ fvPaintOpeningCad(x,o,w0,A,B,wp,ux,uy,nx,ny,thin,lw,s,op) } else {
    x.strokeStyle="#fff"; x.lineWidth=lw+3; x.beginPath(); x.moveTo(A.x,A.y); x.lineTo(B.x,B.y); x.stroke();
    x.strokeStyle="#14202b"; x.fillStyle="#14202b"; x.lineWidth=thin;
    function ln(x1,y1,x2,y2){x.beginPath();x.moveTo(x1,y1);x.lineTo(x2,y2);x.stroke()}
    var e=lw*1.3;
    ln(A.x-nx*e,A.y-ny*e,A.x+nx*e,A.y+ny*e); ln(B.x-nx*e,B.y-ny*e,B.x+nx*e,B.y+ny*e);
    if(o.type==="door") fvPaintDoor(x,o,A,B,wp,ux,uy,nx,ny,thin,e,op.rooms);
    else if(o.type==="window"){ [-1,0,1].forEach(function(k){ln(A.x+nx*e*0.6*k,A.y+ny*e*0.6*k,B.x+nx*e*0.6*k,B.y+ny*e*0.6*k)}); if(window.fnSegs){ var cm2=0,sg2=fnSegs(o); sg2.forEach(function(sg,si){ if(si>0){ var fq=cm2/o.w,Pq={x:A.x+(B.x-A.x)*fq,y:A.y+(B.y-A.y)*fq}; ln(Pq.x-nx*e*0.6,Pq.y-ny*e*0.6,Pq.x+nx*e*0.6,Pq.y+ny*e*0.6) } cm2+=sg.w }) } }
    else if(o.type==="hole"){ x.setLineDash([thin*3,thin*2]); ln(A.x+nx*e,A.y+ny*e,B.x+nx*e,B.y+ny*e); ln(A.x-nx*e,A.y-ny*e,B.x-nx*e,B.y-ny*e); x.setLineDash([]) }
    else if(o.type==="shutter"){ x.setLineDash([thin*3,thin*2]); ln(A.x+nx*e,A.y+ny*e,B.x+nx*e,B.y+ny*e); ln(A.x-nx*e,A.y-ny*e,B.x-nx*e,B.y-ny*e); x.setLineDash([]); x.fillStyle="rgba(120,140,170,.22)"; x.beginPath(); x.moveTo(A.x+nx*e,A.y+ny*e); x.lineTo(B.x+nx*e,B.y+ny*e); x.lineTo(B.x-nx*e,B.y-ny*e); x.lineTo(A.x-nx*e,A.y-ny*e); x.closePath(); x.fill() }
    else if(o.type==="niche"){ var dp=(o.d||150)*s; x.fillStyle="rgba(120,140,170,.18)"; x.beginPath(); x.moveTo(A.x,A.y); x.lineTo(B.x,B.y); x.lineTo(B.x+nx*dp,B.y+ny*dp); x.lineTo(A.x+nx*dp,A.y+ny*dp); x.closePath(); x.fill(); x.stroke() }
    }
    var wsgL=fvWallInner(fvW(o.wall)||{a:0,b:0},op.rooms)||1; nx*=wsgL; ny*=wsgL;
    var show=(sel||wp>fs*2.2||op.fs>15)&&!o.hd;
    if(show){ var mx=(A.x+B.x)/2+nx*(lw*2+fs*(o.type==="niche"?(o.d||150)*s/fs+0.9:1.0)),my=(A.y+B.y)/2+ny*(lw*2+fs*(o.type==="niche"?(o.d||150)*s/fs+0.9:1.0));
      x.font="600 "+(fs*0.92)+"px system-ui,Arial,sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.lineJoin="round"; x.lineWidth=4; x.strokeStyle="rgba(255,255,255,.95)"; var tx=fvObjLabel(o); var an=Math.atan2(B.y-A.y,B.x-A.x); if(an>Math.PI/2||an<-Math.PI/2) an+=Math.PI; x.save(); x.translate(mx,my); x.rotate(an); x.strokeText(tx,0,0); x.fillStyle="#14202b"; x.fillText(tx,0,0); x.restore() }
  } else {
    var C=P({x:o.x,y:o.y}),wp2=o.w*s,dp2=(o.d||o.w)*s;
    x.translate(C.x,C.y); x.rotate((o.rot||0)*Math.PI/180);
    x.fillStyle="#d9dee6"; x.strokeStyle=sel?"#ffb020":"#14202b"; x.lineWidth=sel?lw+2:thin+0.6;
    if(t.mb){ var fa=fvDC().mo&&!sel; if(fa) x.globalAlpha=0.5; fvFurn(x,o,t,wp2,dp2,thin,sel,lw); x.globalAlpha=1 }
    else if(t.fx){ var wv=wp2/2,dv=dp2/2; x.save(); x.lineWidth=thin;
      if(t.fx==="devl"){ if(!o.nogr){ x.fillStyle="rgba(46,139,87,.12)"; x.fillRect(-wv,-dv,wp2,dv*2); x.setLineDash([thin*4,thin*2.5]); x.strokeStyle="#2e8b57"; x.lineWidth=thin+0.4; x.strokeRect(-wv,-dv,wp2,dv*2); x.setLineDash([]); }
        if(t.rec&&t.rec>(o.w||t.w)){ var rv=t.rec*s/2; x.setLineDash([thin*2,thin*2]); x.strokeStyle="#d9622b"; x.lineWidth=thin; x.strokeRect(-rv,-dv,rv*2,dv*2); x.setLineDash([]) }
        if(t.d2&&window.dvDraw2d&&!o.nod2){ dvDraw2d(x,o,t,s,thin,sel) } else { x.strokeStyle="#14202b"; x.lineWidth=thin; x.beginPath(); x.moveTo(-wv,-dv); x.lineTo(wv,-dv); x.stroke(); }
        var ly0=(t.d2&&!o.nod2)?Math.hypot(wv,dv)+fs*1.1:0; x.rotate(-(o.rot||0)*Math.PI/180); x.font="700 "+(fs*0.85)+"px system-ui,Arial,sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.lineWidth=3.5; x.strokeStyle="rgba(255,255,255,.95)"; x.fillStyle="#1d5c3b"; x.strokeText(t.c,0,ly0); x.fillText(t.c,0,ly0); x.font="500 "+(fs*0.7)+"px system-ui,Arial,sans-serif"; var tl3="Raumbedarf "+fvFmt(o.w||t.w)+" × "+fvFmt(o.d||t.d); x.strokeText(tl3,0,ly0+fs*1.1); x.fillText(tl3,0,ly0+fs*1.1) }
      else if(t.fx==="stairs"){ x.fillStyle="rgba(120,130,150,.12)"; x.fillRect(-wv,-dv,wp2,dv*2); x.strokeRect(-wv,-dv,wp2,dv*2); var ns=Math.max(3,Math.round((o.d||3000)/280)); for(var si2=1;si2<ns;si2++){ var yy=-dv+si2*dv*2/ns; x.beginPath(); x.moveTo(-wv,yy); x.lineTo(wv,yy); x.stroke() } x.beginPath(); x.moveTo(0,dv*0.85); x.lineTo(0,-dv*0.85); x.moveTo(-wv*0.3,-dv*0.85+wv*0.3); x.lineTo(0,-dv*0.85); x.lineTo(wv*0.3,-dv*0.85+wv*0.3); x.stroke() }
      else if(t.fx==="lift"){ x.fillStyle="rgba(120,130,150,.12)"; x.fillRect(-wv,-dv,wp2,dv*2); x.lineWidth=thin+1; x.strokeRect(-wv,-dv,wp2,dv*2); x.lineWidth=thin; x.strokeRect(-wv*0.8,-dv*0.8,wp2*0.8,dv*1.6); x.beginPath(); x.moveTo(-wv*0.8,-dv*0.8); x.lineTo(wv*0.8,dv*0.8); x.moveTo(-wv*0.8,dv*0.8); x.lineTo(wv*0.8,-dv*0.8); x.stroke() }
      else if(t.fx==="podest"){ x.fillStyle="rgba(150,150,150,.14)"; x.fillRect(-wv,-dv,wp2,dv*2); x.strokeRect(-wv,-dv,wp2,dv*2); x.beginPath(); for(var pi2=-wv-dv*2;pi2<wv;pi2+=Math.max(8,fs*0.7)){ x.moveTo(Math.max(-wv,pi2),Math.max(-dv,-dv+(Math.max(-wv,pi2)-pi2))); x.lineTo(Math.min(wv,pi2+dv*2),Math.min(dv,-dv+(Math.min(wv,pi2+dv*2)-pi2))) } x.save(); x.beginPath(); x.rect(-wv,-dv,wp2,dv*2); x.clip(); x.stroke(); x.restore() }
      else if(t.fx==="step"){ x.fillStyle="#14202b"; x.fillRect(-wv,-Math.max(dv,1.5),wp2,Math.max(dv*2,3)); x.setLineDash([thin*2,thin*2]); x.beginPath(); x.moveTo(-wv,-dv-thin*2); x.lineTo(wv,-dv-thin*2); x.stroke(); x.setLineDash([]) }
      else if(t.fx==="duct"){ x.fillStyle="rgba(60,90,140,.18)"; x.fillRect(-wv,-Math.max(dv,2),wp2,Math.max(dv*2,4)); x.setLineDash([thin*3,thin*2]); x.strokeRect(-wv,-Math.max(dv,2),wp2,Math.max(dv*2,4)); x.setLineDash([]) }
      x.restore() }
    else if(t.beam){ x.fillStyle="rgba(150,110,60,.16)"; x.fillRect(-wp2/2,-dp2/2,wp2,dp2); x.setLineDash([thin*4,thin*2.5]); x.strokeRect(-wp2/2,-dp2/2,wp2,dp2); x.setLineDash([]); x.lineWidth=thin; x.beginPath(); x.moveTo(-wp2/2,-dp2/2); x.lineTo(wp2/2,dp2/2); x.stroke(); }
    else if(t.round){ x.beginPath(); x.arc(0,0,wp2/2,0,7); x.fill(); x.stroke(); x.lineWidth=thin; x.beginPath(); x.moveTo(-wp2/2*.7,-wp2/2*.7); x.lineTo(wp2/2*.7,wp2/2*.7); x.moveTo(-wp2/2*.7,wp2/2*.7); x.lineTo(wp2/2*.7,-wp2/2*.7); x.stroke() }
    else { x.fillRect(-wp2/2,-dp2/2,wp2,dp2); x.strokeRect(-wp2/2,-dp2/2,wp2,dp2); x.strokeStyle="#14202b"; x.lineWidth=thin; x.beginPath(); if(o.type!=="pier"){x.moveTo(-wp2/2,-dp2/2);x.lineTo(wp2/2,dp2/2);x.moveTo(-wp2/2,dp2/2);x.lineTo(wp2/2,-dp2/2)} x.stroke() }
    x.rotate(-(o.rot||0)*Math.PI/180);
    if(t.beam&&!o.hd){ x.font="600 "+(fs*0.8)+"px system-ui,Arial,sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.lineWidth=3; x.strokeStyle="rgba(255,255,255,.95)"; var bt0="UZ UK +"+fvFmt(o.z||0); x.strokeText(bt0,0,0); x.fillStyle="#6b4a1e"; x.fillText(bt0,0,0) }
    if(t.mb&&o.name){ x.font="600 "+(fs*0.8)+"px system-ui,Arial,sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.lineWidth=3; x.strokeStyle="rgba(255,255,255,.95)"; x.strokeText(o.name,0,0); x.fillStyle="#14202b"; x.fillText(o.name,0,0) }
    if(fvDimOn(o,fvDC().fr)&&!o.hd&&!o.dc){
      var rr=(o.rot||0)*Math.PI/180,cr=Math.cos(rr),sr=Math.sin(rr),hw=o.w/2,hd=(o.d||o.w)/2;
      x.font="500 "+(fs*0.8)+"px system-ui,Arial,sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.lineJoin="round";
      var cand=[[1,0,hw],[-1,0,hw],[0,1,hd],[0,-1,hd]].map(function(d){ var dx=d[0]*cr-d[1]*sr,dy=d[0]*sr+d[1]*cr,t=fvRay(o.x,o.y,dx,dy); return {d:d,dx:dx,dy:dy,t:t,dist:t===null?1e12:t-d[2]} });
      if(op.selO!==o.id){ [[0,1],[2,3]].forEach(function(pr){ var a1=cand[pr[0]],a2=cand[pr[1]]; if(a1.dist<=a2.dist) a2.t=null; else a1.t=null }) }
      cand.forEach(function(cd){
        var d=cd.d,dx=cd.dx,dy=cd.dy,t=cd.t; if(t===null) return; var dist=t-d[2]; if(dist<1) return;
        var s1={x:o.x+dx*d[2],y:o.y+dy*d[2]},s2={x:o.x+dx*t,y:o.y+dy*t},p1=P(s1),p2=P(s2);
        x.strokeStyle="#6a7d95"; x.lineWidth=1; x.beginPath(); x.moveTo(p1.x-C.x,p1.y-C.y); x.lineTo(p2.x-C.x,p2.y-C.y); x.stroke();
        var cx=(p1.x+p2.x)/2-C.x,cy=(p1.y+p2.y)/2-C.y,tt=fvFmt(dist); x.lineWidth=3; x.strokeStyle="rgba(255,255,255,.95)"; x.strokeText(tt,cx,cy); x.fillStyle="#3a4d66"; x.fillText(tt,cx,cy) });
    }
    x.font="600 "+(fs*0.92)+"px system-ui,Arial,sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.lineJoin="round"; x.lineWidth=4; x.strokeStyle="rgba(255,255,255,.95)";
    var ty=Math.max(wp2,dp2)/2+fs*0.9; x.strokeText(fvObjLabel(o),0,ty); x.fillStyle="#14202b"; x.fillText(fvObjLabel(o),0,ty);
  }
  if(o.lock){ var q=t.wall?{x:0,y:0}:null; }
  x.restore();
  if(!t.wall&&!o.hd&&o.dc&&fvDimOn(o,fvDC().fr)) fvDimsCenter(x,o,P,op);
}
function fvLockGlyph(x,cx,cy,r,col){
  x.save(); x.strokeStyle=col; x.fillStyle=col; x.lineWidth=Math.max(1.2,r*0.35);
  x.beginPath(); x.arc(cx,cy-r*0.55,r*0.62,Math.PI,0); x.stroke();
  x.fillRect(cx-r*0.95,cy-r*0.2,r*1.9,r*1.35); x.restore();
}
function fvDraw(){
  var c=$("fvCan"); if(!c||!fv.f||$("floorView").hidden) return;
  var z=fvStage(),dpr=window.devicePixelRatio||1;
  if(c.width!==Math.round(z.w*dpr)||c.height!==Math.round(z.h*dpr)){c.width=Math.round(z.w*dpr);c.height=Math.round(z.h*dpr);c.style.width=z.w+"px";c.style.height=z.h+"px"}
  var x=c.getContext("2d"); x.setTransform(dpr,0,0,dpr,0,0);
  fvPaintPlan(x,{s:fv.s,tx:fv.tx,ty:fv.ty},z.w,z.h,{grid:true,nodes:true,sel:fv.sel,selN:fv.selN,selO:fv.selO,selPin:fv.selPin,selS:fv.selS,fs:13,dfs:Math.min(60,110*fv.s),lw:3,angles:fv.showAng,symStyle:fv.f.symStyle});
  if(window.wkPaint) wkPaint(x);
  if(window.blPaint) blPaint(x);
  // Vorschau beim Zeichnen
  if(fv.mode==="draw"&&fv.chain&&fv.mouse){
    var a=fvN(fv.chain.last),pa=fvScr(a),pb=fvScr(fv.mouse); x.setLineDash([6,5]); x.strokeStyle="#e07b00"; x.lineWidth=2.5; x.beginPath(); x.moveTo(pa.x,pa.y); x.lineTo(pb.x,pb.y); x.stroke(); x.setLineDash([]);
    var L=Math.hypot(fv.mouse.x-a.x,fv.mouse.y-a.y),ang=Math.atan2(-(fv.mouse.y-a.y),fv.mouse.x-a.x)*180/Math.PI; if(ang<0)ang+=360;
    x.font="700 13px system-ui,Arial"; x.textAlign="left"; x.textBaseline="middle"; var t=fvFmt(L)+" mm · "+fvNum(ang,1)+"°",tw=x.measureText(t).width;
    x.fillStyle="rgba(255,255,255,.95)"; x.fillRect(pb.x+12,pb.y-30,tw+12,22); x.fillStyle="#b35c00"; x.fillText(t,pb.x+18,pb.y-19);
  }
  if(fv.mode==="draw"&&fv.mouse){var pm=fvScr(fv.mouse); x.strokeStyle="#e07b00"; x.lineWidth=1.5; x.beginPath(); x.arc(pm.x,pm.y,7,0,7); x.stroke()}
  // Messpunkte
  if(fv.cal){ [fv.cal.p1,fv.cal.p2].forEach(function(p){ if(!p) return; var q=fvScr(p); x.strokeStyle="#c0188a"; x.lineWidth=2; x.beginPath(); x.arc(q.x,q.y,9,0,7); x.moveTo(q.x-13,q.y); x.lineTo(q.x+13,q.y); x.moveTo(q.x,q.y-13); x.lineTo(q.x,q.y+13); x.stroke() });
    if(fv.cal.p1&&fv.cal.p2){var q1=fvScr(fv.cal.p1),q2=fvScr(fv.cal.p2); x.strokeStyle="#c0188a"; x.lineWidth=2; x.setLineDash([4,4]); x.beginPath(); x.moveTo(q1.x,q1.y); x.lineTo(q2.x,q2.y); x.stroke(); x.setLineDash([])} }
  if(fv.legend&&!(window.blOn&&blOn())){ var items=fvLegendItems(), h=fvLegendBox(x,10,z.h-10,items,12,true); }
  $("fvZoom").textContent=fvZoomText();
}
function fvZoomText(){var g=fvGridStep(fv.s);return "Raster "+(g>=1000?(g/1000)+" m":g+" mm")}

/* ---------- Legende (auf dem Bildschirm und in jedem Export) ---------- */
function fvLegendItems(){
  var f=fv.f,it=[];
  if(f.cad!==false&&f.walls.some(function(w){return w.t&&!w.kind})) it.push({k:"wallcad",t:"Wand schraffiert (Dicke maßstäblich, Maß in mm = Länge der Wandachse)"});
  else it.push({k:"wall",t:"Wand (Maß in mm = Länge der gezeichneten Linie)"});
  if(f.walls.some(function(w){return w.lock})) it.push({k:"lock",t:"Gesperrtes Maß (geprüft, wird nicht verändert)"});
  if(fvRooms().length) it.push({k:"room",t:"Geschlossener Raum mit Fläche in m²"});
  if(f.walls.some(fvIsSlope)) it.push({k:"slope",t:"Höhenlinie Dachschräge (Beschriftung: lichte Höhe, Schraffur zur niedrigen Seite)"});
  var seen={}; (f.objs||[]).forEach(function(o){ if(fvObjShown(o,f)) seen[o.type]=true});
  if((f.objs||[]).some(function(o){return !fvT(o.type).sym})) it.push({k:"note",t:"Graue Maße: Abstand zu den Wandenden (Türen/Fenster) bzw. zu den Wänden (Stützen, Schächte) in mm"});
  if(seen.door) it.push({k:"door",t:"T Tür (Breite × Höhe)"});
  if(seen.window) it.push({k:"window",t:"F Fenster (Breite × Höhe, BRH = Brüstungshöhe ab OKFF)"});
  if(seen.hole) it.push({k:"hole",t:"DB Durchbruch (Breite × Höhe, UK = Unterkante ab OKFF)"});
  if(seen.niche) it.push({k:"niche",t:"N Wandnische (Breite × Tiefe, UK ab OKFF)"});
  if(seen.column||seen.roundcol||seen.shaft||seen.pier) it.push({k:"column",t:"St Stütze, RSt Rundstütze, Sch Schacht, MV Mauervorsprung (B × T, H = Höhe)"});
  var hr=fvRooms().some(function(r){var d=(f.rooms||{})[r.key];return d&&d.h1}); if(hr) it.push({k:"note",t:"Raumhöhen in mm ab OKFF (Oberkante Fertigfußboden): bis UK abgehängte Decke, bis Rohdecke, gesamt"});
  var mats={},hasWV=false,hasAng=false; f.walls.forEach(function(w){ if(w.kind) return; if(w.mat) mats[w.mat]=true; if(w.vs) hasWV=true; if(w.alock) hasAng=true });
  Object.keys(mats).forEach(function(k){ it.push({k:"mat",c:FV_MAT[k].c,t:"Wandmaterial: "+FV_MAT[k].n+" (Band außen = Wanddicke, „d 240“ = Dicke in mm)"}) });
  if(hasWV) it.push({k:"wv",t:"WV Wandverstärkung (orange schraffiert, Lage ab Punkt A)"});
  if(hasAng||fv.showAng) it.push({k:"note",t:"Winkel in Grad (∠ = Winkel gesperrt)"});
  var runs={}; f.walls.forEach(function(w){ if(fvIsRun(w)) runs[w.rt]=true });
  Object.keys(runs).forEach(function(k){ it.push({k:"run",c:FV_RUN[k].c,d:FV_RUN[k].d,t:FV_RUN[k].n+" (Zahl = Verlegehöhe über OKFF in mm)"}) });
  if(window.pipeLegend) pipeLegend(f).forEach(function(q){ it.push(q) });
  var mbs={}; (f.objs||[]).filter(function(o){return fvObjShown(o,f)}).forEach(function(o){var t=fvT(o.type); if(t.mb) mbs[o.type]=t}); if(Object.keys(mbs).length) it.push({k:"furn",t:"Möbel: "+Object.keys(mbs).map(function(k){return mbs[k].c+" "+mbs[k].n}).join(", ")+" (Maße = Abstand zu Wänden; Oberschränke gestrichelt)"});
  var sy={},sc={}; (f.objs||[]).filter(function(o){return fvObjShown(o,f)}).forEach(function(o){ var t=fvT(o.type); if(t.sym&&!sy[o.type]){sy[o.type]=true; sc[t.cat]=sc[t.cat]||[]; sc[t.cat].push(t)} });
  Object.keys(sc).forEach(function(c){ it.push({k:"sym",c:FV_CATC[c]||"#444",g:sc[c][0].k,t:FV_CAT[c]+": "+sc[c].map(function(t){return (t.c||"")+" "+t.n}).join(", ")}) });
  if(Object.keys(sy).length) it.push({k:"note",t:"OK +30 = Achs-/Oberkantenhöhe in cm über OKFF, UK +15 = Unterkante (OKFF = Oberkante Fertigfußboden)"});
  if((f.shapes||[]).length) it.push({k:"shape",t:"Freie Darstellung (gestrichelt violett, Beschriftung = Bedeutung, z. B. Klimaanlage)"});
  if((f.pins||[]).length) it.push({k:"pin",t:"F1, F2 … Aufnahmestandort eines Fotos (Foto im Projekt, dort mit Maßlinien)"});
  if(f.bg) it.push({k:"bg",t:f.bg.cal?"Unterlage (Maßstab gesetzt"+(f.bg.lock?", gesperrt":"")+")":"Unterlage (Maßstab NICHT gesetzt, Maße ungültig)"});
  return it;
}
function fvLegendBox(x,px,py,items,fs,bottomAnchor,minW){
  var pad=fs*0.7,lh=fs*1.7,sw=fs*2.6;
  x.save(); x.font="500 "+fs+"px system-ui,Arial,sans-serif"; x.textAlign="left"; x.textBaseline="middle";
  var tw=0; items.forEach(function(i){tw=Math.max(tw,x.measureText(i.t).width)});
  var w=Math.max(minW||0,pad*3+sw+tw),h=pad*2+lh*(items.length+1);
  var y0=bottomAnchor?py-h:py;
  x.fillStyle="rgba(255,255,255,.96)"; x.strokeStyle="#9db4d6"; x.lineWidth=1; x.fillRect(px,y0,w,h); x.strokeRect(px+0.5,y0+0.5,w-1,h-1);
  x.fillStyle="#14202b"; x.font="700 "+fs+"px system-ui,Arial,sans-serif"; x.fillText("Legende",px+pad,y0+pad+lh*0.5);
  x.font="500 "+fs+"px system-ui,Arial,sans-serif";
  items.forEach(function(i,n){
    var cy=y0+pad+lh*(n+1.5),sx=px+pad,ex=sx+sw;
    if(i.k==="wall"||i.k==="free"){x.strokeStyle="#1a4f9e";x.lineWidth=3;x.lineCap="round";x.beginPath();x.moveTo(sx,cy);x.lineTo(ex,cy);x.stroke()}
    else if(i.k==="wallcad"){ var hp=fvHatch(x); x.fillStyle="#e9edf2"; x.fillRect(sx,cy-5,ex-sx,10); if(hp){ x.fillStyle=hp; x.fillRect(sx,cy-5,ex-sx,10) } x.strokeStyle="#0d1620"; x.lineWidth=1.6; x.strokeRect(sx,cy-5,ex-sx,10) }
    else if(i.k==="lock"){x.strokeStyle="#0b7a43";x.lineWidth=4;x.lineCap="round";x.beginPath();x.moveTo(sx,cy);x.lineTo(ex,cy);x.stroke();x.fillStyle="#fff";x.fillRect(sx+sw*0.3,cy-fs*0.6,sw*0.4,fs*1.2);fvLockGlyph(x,sx+sw/2,cy,fs*0.42,"#0b7a43")}
    else if(i.k==="room"){x.fillStyle="rgba(43,123,240,.18)";x.fillRect(sx,cy-fs*0.5,sw,fs);x.strokeStyle="#1a4f9e";x.lineWidth=1;x.strokeRect(sx+0.5,cy-fs*0.5,sw-1,fs)}
    else if(i.k==="slope"){x.strokeStyle="#d9480f";x.lineWidth=3;x.setLineDash([6,4]);x.beginPath();x.moveTo(sx,cy);x.lineTo(ex,cy);x.stroke();x.setLineDash([]);x.lineWidth=1.2;for(var q=sx+4;q<ex;q+=8){x.beginPath();x.moveTo(q,cy);x.lineTo(q,cy+fs*0.6);x.stroke()}}
    else if(i.k==="door"){x.strokeStyle="#14202b";x.lineWidth=1.4;x.beginPath();x.moveTo(sx,cy+fs*0.4);x.lineTo(sx,cy-fs*0.4);x.stroke();x.setLineDash([3,2]);x.beginPath();x.arc(sx,cy+fs*0.4,fs*0.8,-Math.PI/2,0,false);x.stroke();x.setLineDash([]);x.beginPath();x.moveTo(sx,cy+fs*0.4);x.lineTo(ex,cy+fs*0.4);x.stroke()}
    else if(i.k==="window"){x.strokeStyle="#14202b";x.lineWidth=1.4;[-3,0,3].forEach(function(k){x.beginPath();x.moveTo(sx,cy+k);x.lineTo(ex,cy+k);x.stroke()})}
    else if(i.k==="hole"){x.strokeStyle="#14202b";x.lineWidth=1.4;x.setLineDash([3,2]);[-4,4].forEach(function(k){x.beginPath();x.moveTo(sx,cy+k);x.lineTo(ex,cy+k);x.stroke()});x.setLineDash([])}
    else if(i.k==="niche"){x.fillStyle="rgba(120,140,170,.25)";x.fillRect(sx,cy-fs*0.4,sw,fs*0.8);x.strokeStyle="#14202b";x.lineWidth=1.2;x.strokeRect(sx+0.5,cy-fs*0.4,sw-1,fs*0.8)}
    else if(i.k==="column"){x.fillStyle="#d9dee6";x.fillRect(sx+sw*0.25,cy-fs*0.55,sw*0.5,fs*1.1);x.strokeStyle="#14202b";x.lineWidth=1.2;x.strokeRect(sx+sw*0.25,cy-fs*0.55,sw*0.5,fs*1.1);x.beginPath();x.moveTo(sx+sw*0.25,cy-fs*0.55);x.lineTo(sx+sw*0.75,cy+fs*0.55);x.moveTo(sx+sw*0.25,cy+fs*0.55);x.lineTo(sx+sw*0.75,cy-fs*0.55);x.stroke()}
    else if(i.k==="furn"){x.fillStyle="#f4efe4";x.fillRect(sx,cy-fs*0.45,sw,fs*0.9);x.strokeStyle="#14202b";x.lineWidth=1.5;x.strokeRect(sx+0.5,cy-fs*0.45,sw-1,fs*0.9)}
    else if(i.k==="shape"){x.fillStyle="rgba(122,63,176,.13)";x.fillRect(sx,cy-fs*0.45,sw,fs*0.9);x.strokeStyle="#7a3fb0";x.lineWidth=2;x.setLineDash([5,3]);x.strokeRect(sx+0.5,cy-fs*0.45,sw-1,fs*0.9);x.setLineDash([])}
    else if(i.k==="pin"){x.fillStyle="#fff";x.strokeStyle="#7a3fb0";x.lineWidth=2;x.beginPath();x.arc(sx+sw/2,cy,fs*0.55,0,7);x.fill();x.stroke();x.fillStyle="#7a3fb0";x.fillRect(sx+sw/2-fs*0.28,cy-fs*0.17,fs*0.56,fs*0.4)}
    else if(i.k==="mat"){x.fillStyle=i.c;x.fillRect(sx,cy-fs*0.4,sw,fs*0.8);x.strokeStyle="#14202b";x.lineWidth=1;x.strokeRect(sx+0.5,cy-fs*0.4,sw-1,fs*0.8)}
    else if(i.k==="wv"){x.fillStyle="rgba(230,120,0,.25)";x.fillRect(sx,cy-fs*0.45,sw,fs*0.9);x.strokeStyle="#e67800";x.lineWidth=1.2;for(var q2=sx;q2<ex;q2+=5){x.beginPath();x.moveTo(q2,cy+fs*0.45);x.lineTo(q2+fs*0.5,cy-fs*0.45);x.stroke()}}
    else if(i.k==="run"){x.strokeStyle=i.c;x.lineWidth=3;x.setLineDash(i.d||[]);x.beginPath();x.moveTo(sx,cy);x.lineTo(ex,cy);x.stroke();x.setLineDash([])}
    else if(i.k==="sym"){x.fillStyle="#fff";x.fillRect(sx+sw*0.3,cy-fs*0.5,sw*0.4,fs);x.strokeStyle=i.c;x.lineWidth=1.6;x.strokeRect(sx+sw*0.3,cy-fs*0.5,sw*0.4,fs);x.fillStyle=i.c;x.beginPath();x.arc(sx+sw/2,cy,fs*0.2,0,7);x.fill()}
    else if(i.k==="bg"){x.fillStyle="#cfd8e3";x.fillRect(sx,cy-fs*0.5,sw,fs);x.strokeStyle="#7b8ea6";x.lineWidth=1;x.strokeRect(sx+0.5,cy-fs*0.5,sw-1,fs)}
    x.fillStyle="#14202b"; x.fillText(i.t,ex+pad,cy);
  });
  x.restore(); return {w:w,h:h};
}

/* ---------- Ansicht ---------- */
function fvFit(){
  var f=fv.f,z=fvStage(),minx=1e9,miny=1e9,maxx=-1e9,maxy=-1e9;
  f.nodes.forEach(function(n){minx=Math.min(minx,n.x);maxx=Math.max(maxx,n.x);miny=Math.min(miny,n.y);maxy=Math.max(maxy,n.y)});
  var r=fvBgRect(); if(r){minx=Math.min(minx,r.x);maxx=Math.max(maxx,r.x+r.w);miny=Math.min(miny,r.y);maxy=Math.max(maxy,r.y+r.h)}
  if(minx>maxx){minx=0;maxx=8000;miny=0;maxy=6000}
  var w=Math.max(maxx-minx,500),h=Math.max(maxy-miny,500),m=f.walls.length?118:48;
  fv.s=Math.max(0.005,Math.min((z.w-2*m)/w,(z.h-2*m)/h)); fv.tx=(z.w-w*fv.s)/2-minx*fv.s; fv.ty=(z.h-h*fv.s)/2-miny*fv.s; fvDraw();
}
function fvZoomAt(k,cx,cy){
  var ns=Math.max(0.004,Math.min(6,fv.s*k)); if(ns===fv.s) return;
  var wx=(cx-fv.tx)/fv.s,wy=(cy-fv.ty)/fv.s; fv.s=ns; fv.tx=cx-wx*ns; fv.ty=cy-wy*ns; fvDraw();
}

/* ---------- Seitenleiste unten (Hilfe, Eingaben) ---------- */
function fvInp(id,lab,val,dis,w){return '<label class="snap">'+lab+' <input type="text" id="'+id+'" inputmode="decimal" value="'+esc(val)+'"'+(dis?' disabled':'')+' style="width:'+(w||82)+'px;min-height:36px;font-size:16px"></label>'}
function fvRoomPanel(r){
  var f=fv.f,d=(f.rooms||{})[r.key]||{},tot=(d.h1||0)+(d.h2||0);
  return '<div class="edhelp"><b>Raum</b> · '+fvNum(r.area,2)+' m² · Höhen in mm ab Oberkante Fertigfußboden (OKFF)</div><div class="row"><label class="snap">Name <input type="text" id="fvRn" maxlength="40" value="'+esc(d.name||"")+'" style="width:150px;min-height:36px;font-size:16px"></label>'+fvInp("fvRh1","OKFF bis UK abgehängte Decke",d.h1||"",false,76)+fvInp("fvRh2","UK abgehängte Decke bis Rohdecke",d.h2||"",false,76)+'</div><div class="row"><b id="fvRtot">Raumhöhe gesamt (OKFF bis Rohdecke): '+(tot?fvFmt(tot)+' mm':'–')+'</b><button type="button" class="primary" data-a="roomOk">Übernehmen</button></div><div class="help" id="fvMsg">Ohne abgehängte Decke nur das erste Feld ausfüllen (Höhe bis zur Decke).</div>';
}
function fvBeamInfo(o){ var z=+o.z||0,hh=+o.h||0; return "Unterkante Unterzug: "+fvFmt(z)+" mm ab OKFFB (lichte Höhe darunter). Oberkante Unterzug: "+fvFmt(z+hh)+" mm ab OKFFB. Maße: Breite "+fvFmt(o.w||0)+" × Tiefe "+fvFmt(o.d||0)+" × Höhe "+fvFmt(hh)+" mm." }
function fvObjPanel(o){
  var t=fvT(o.type),L=0,h='<div class="edhelp"><b>Eigenschaften</b> · Typ: <select id="fvOtype" disabled style="min-height:34px"><option>'+esc(t.n)+'</option></select> · <label class="snap"><input type="checkbox" id="fvOdimSw"'+(fvDimOn(o,fvDC().fr)&&!o.hd?' checked':'')+'> Maß anzeigen</label>'+(o.lock?' · Maße gesperrt':'')+'</div><div class="row">',dis=!!o.lock;
  if(t.sym){
    h+=fvInp("fvOz","Höhe über OKFF (mm)",fvFmt(o.z||0),dis,76);
    if(t.w) h+=fvInp("fvOw","Breite",fvFmt(o.w||t.w),dis,70)+fvInp("fvOd","Tiefe",fvFmt(o.d||t.d),dis,70);
    h+=fvInp("fvOr","Drehung °",fvNum(o.rot||0,1),dis,64)+''+fvDataRow(o,dis)+'</div>'+fvObjWallRows(o,dis)+'<div class="row"><button type="button" class="primary" data-a="oApply"'+(dis?' disabled':'')+'>Übernehmen</button><button type="button" data-a="oLock">'+(dis?'Entsperren':'Sperren')+'</button><button type="button" data-a="oDup">Kopieren</button><button type="button" data-a="oDefData">Daten als Standard</button><button type="button" class="danger" data-a="oDel"'+(dis?' disabled':'')+'>Löschen</button></div><div class="help" id="fvMsg">'+(dis?'Gesperrt: Höhe und Lage ändern sich nicht.':'Ziehen verschiebt das Symbol. Die Höhe steht als „+Zahl“ (mm über Fertigfußboden) am Symbol.')+'</div>';
    return h;
  }
  h+=fvInp("fvOw","Breite",fvFmt(o.w),dis);
  if(t.wall){
    var g=fvObjGeo(o); L=g?g.L:0;
    h+=fvInp("fvOh","Höhe",fvFmt(o.h),dis);
    if(o.type==="window") h+=fvInp("fvOs","Brüstungshöhe",fvFmt(o.sill||0),dis);
    if(o.type==="hole"||o.type==="niche") h+=fvInp("fvOs","UK ab OKFF",fvFmt(o.sill||0),dis);
    if(o.type==="niche") h+=fvInp("fvOd","Tiefe",fvFmt(o.d||150),dis);
    h+=fvInp("fvOp","Abstand zu Wandende A",fvFmt(o.pos),dis,76)+fvInp("fvOq","Abstand zu Wandende B",fvFmt(Math.max(0,L-o.pos-o.w)),dis,76);
    if(o.type==="door"){ var dm=fvDoorMeta(o);
      h+='</div><div class="row"><label class="snap">Art <select id="fvOdm"'+(dis?' disabled':'')+'><option value="swing"'+(dm.mode==="swing"?' selected':'')+'>Drehtür</option><option value="double"'+(dm.mode==="double"?' selected':'')+'>Doppeltür</option><option value="pendel"'+(dm.mode==="pendel"?' selected':'')+'>Pendeltür</option><option value="slide"'+(dm.mode==="slide"?' selected':'')+'>Schiebetür</option><option value="pocket"'+(dm.mode==="pocket"?' selected':'')+'>Taschentür (in der Wand)</option></select></label><label class="snap">'+((dm.mode==="slide"||dm.mode==="pocket")?'läuft':'Öffnung')+' <select id="fvOo"'+(dis?' disabled':'')+'><option value="in"'+(dm.open==="in"?' selected':'')+'>nach innen</option><option value="out"'+(dm.open==="out"?' selected':'')+'>nach außen</option></select></label>'+(dm.mode==="double"?'':'<label class="snap">'+((dm.mode==="slide"||dm.mode==="pocket")?'Flügel parkt':'Band')+' <select id="fvOhg"'+(dis?' disabled':'')+'><option value="l"'+(dm.hinge==="l"?' selected':'')+'>links</option><option value="r"'+(dm.hinge==="r"?' selected':'')+'>rechts</option></select></label>')+'<label class="snap">Brandschutz <select id="fvOfire"'+(dis?' disabled':'')+'><option value="">keiner</option><option value="T30"'+(o.fire==="T30"?' selected':'')+'>T30 (30 Min.)</option><option value="T90"'+(o.fire==="T90"?' selected':'')+'>T90 (90 Min.)</option><option value="RS"'+(o.fire==="RS"?' selected':'')+'>Rauchschutz RS</option></select></label><span class="help" style="margin:0">links/rechts: von der Seite aus gesehen, zu der die Tür aufgeht</span>';
    } else if(o.type==="window"){ var wm=o.wmode||"fix";
      h+='</div><div class="row"><label class="snap">Art <select id="fvOwm"'+(dis?' disabled':'')+'>'+[["fix","Festverglasung"],["dreh","Dreh"],["kipp","Kipp"],["dk","Dreh-Kipp"],["doppel","Doppelflügel"]].map(function(q){return '<option value="'+q[0]+'"'+(wm===q[0]?' selected':'')+'>'+q[1]+'</option>'}).join("")+'</select></label>'+((wm==="dreh"||wm==="dk")?'<label class="snap">Band <select id="fvOhg"'+(dis?' disabled':'')+'><option value="l"'+((o.hinge||"l")==="l"?' selected':'')+'>links</option><option value="r"'+(o.hinge==="r"?' selected':'')+'>rechts</option></select></label>':'')+'<span class="help" style="margin:0">Flügel öffnen nach innen (gestrichelt)</span>';
    }
  }else{
    if(!t.round) h+=fvInp("fvOd","Tiefe",fvFmt(o.d||o.w),dis);
    if(t.beam){ h+=fvInp("fvOz","UK ab OKFFB (mm)",fvFmt(o.z||0),dis,76) }
    if(t.mb){ h+=fvInp("fvOz","Höhe über OKFF (UK)",fvFmt(o.z||0),dis,76)+'<label class="snap">Bezeichnung <input type="text" id="fvOn" maxlength="30" value="'+esc(o.name||"")+'" placeholder="optional" style="width:150px;min-height:38px;font-size:16px"'+(dis?' disabled':'')+'></label>' }
    h+=fvInp("fvOh","Höhe",fvFmt(o.h),dis)+fvInp("fvOr","Drehung °",fvNum(o.rot||0,1),dis,64);
    if(t.fx==="devl") h+='</div><div class="help">'+esc(t.mf)+': Mindest-Raumbedarf '+fvFmt(o.w)+' × '+fvFmt(o.d)+' mm (grün gestrichelt, Oberkante = Gerät an der Wand)'+(t.rec?', empfohlener Wandabstand '+fvFmt(t.rec)+' mm Breite (orange gestrichelt)':'')+'. Quelle: '+esc(t.src)+'. Richtwerte (Mindest-Raumbedarf), bitte mit dem Herstellerblatt prüfen.</div><div class="row">';
    if(t.beam) h+='</div><div class="help" id="fvBeamInfo">'+fvBeamInfo(o)+'</div><div class="row">';
  }
  h+=''+fvDataRow(o,dis)+'</div>'+fvObjWallRows(o,dis)+'<div class="row"><button type="button" class="primary" data-a="oApply"'+(dis?' disabled':'')+'>Übernehmen</button><button type="button" data-a="oLock">'+(dis?'Entsperren':'Maße sperren')+'</button><button type="button" data-a="oDup">Kopieren</button><button type="button" data-a="oDefData">Daten als Standard</button><button type="button" class="danger" data-a="oDel"'+(dis?' disabled':'')+'>Löschen</button></div><div class="help" id="fvMsg">'+(dis?'Gesperrt: Maße und Lage ändern sich nicht. Zum Ändern erst entsperren.':(t.wall?'Ziehen verschiebt das Objekt entlang der Wand.':'Ziehen verschiebt das Objekt.'))+'</div>';
  return h;
}
function fvPanelHtml(){
  var f=fv.f,h="";
  if(fv.panel==="wk"&&window.wkPanel) return wkPanel();
  if(fv.panel==="sheet"&&window.blPanel) return blPanel();
  if(fv.mode==="obj"){
    var cat=fv.objCat||"bau",cats=Object.keys(FV_CAT).map(function(k){return '<button type="button" class="tool small" data-a="ocat" data-c="'+k+'" aria-pressed="'+(cat===k?"true":"false")+'">'+FV_CAT[k]+'</button>'}).join(""),bt;
    if(cat==="bau") bt=Object.keys(FV_OT).filter(function(k){return !FV_OT[k].lib}).map(function(k){return '<button type="button" class="tool" data-a="otype" data-t="'+k+'" aria-pressed="'+(fv.objType===k?"true":"false")+'">'+fvT(k).n+'</button>'}).join("");
    else if(cat==="lei") bt=Object.keys(FV_RUN).map(function(k){return '<button type="button" class="tool" data-a="orun" data-t="'+k+'" aria-pressed="false" style="border-left:5px solid '+FV_RUN[k].c+'">'+FV_RUN[k].n+'</button>'}).join("");
    else if(cat==="moe") bt='<button type="button" class="tool" data-a="topDraw" aria-pressed="'+(fv.mode==="top"?"true":"false")+'" style="border-left:5px solid #b08a3c">Arbeitsplatte zeichnen</button>'+Object.keys(FV_MB).filter(function(k){return k!=="top"}).map(function(k){return '<button type="button" class="tool" data-a="otype" data-t="'+k+'" aria-pressed="'+(fv.objType===k?"true":"false")+'">'+FV_MB[k].n+'</button>'}).join("");
    else bt=(cat==="den"?'<div class="help" style="width:100%;margin:2px 0">Geräte mit Raumbedarf (Hersteller), Liste scrollen:</div><div style="width:100%;max-height:24vh;overflow-y:auto;display:flex;flex-wrap:wrap;gap:6px;-webkit-overflow-scrolling:touch;overscroll-behavior:contain">'+(window.dvList?dvList():FV_DEVLIB).map(function(d,ix,DLs){var k="dv_"+d.id,hd=(ix===0||DLs[ix-1].mf!==d.mf)?'<div class="help" style="width:100%;margin:6px 0 0;font-weight:600">'+esc(d.mf)+'</div>':''; return hd+'<button type="button" class="tool" data-a="otype" data-t="'+k+'" aria-pressed="'+(fv.objType===k?"true":"false")+'" style="border-left:5px solid #2e8b57">'+(d.u?"★ ":"")+esc(d.n)+'</button>'+(fv.devMng?'<button type="button" class="small danger" data-a="devDel" data-d="'+d.id+'">'+(fv.devDelArm===d.id?'Wirklich entfernen?':'✕')+'</button>':'')}).join("")+'</div><button type="button" class="tool" data-a="devNew" style="border-style:dashed">+ Eigenes Gerät eintragen</button><button type="button" class="tool" data-a="devMng" aria-pressed="'+(fv.devMng?"true":"false")+'">Modelle verwalten</button>'+(fv.devMng&&window.dvHiddenCount&&dvHiddenCount()?'<button type="button" class="small" data-a="devRestore">Ausgeblendete wieder einblenden ('+dvHiddenCount()+')</button>':'')+'<div class="help" style="width:100%;margin:2px 0">Symbole:</div>':"")+Object.keys(FV_SYM).filter(function(k){return FV_SYM[k].cat===cat&&!FV_SYM[k].hid}).map(function(k){return '<button type="button" class="tool" data-a="otype" data-t="'+k+'" aria-pressed="'+(fv.objType===k?"true":"false")+'">'+(FV_SYM[k].u?"★ ":"")+esc(FV_SYM[k].n)+' (+'+FV_SYM[k].z+')</button>'}).join("")+'<button type="button" class="tool" data-a="symNew" style="border-style:dashed">+ Eigenes Symbol</button>';
    if(fv.devForm&&cat==="den") return '<div class="edhelp"><b>Eigenes Gerät eintragen:</b> Maße aus dem Herstellerblatt (Mindest-Raumbedarf in mm). Der empfohlene Wandabstand ist optional (Gesamtbreite).</div><div class="row"><label class="snap">Name <input type="text" id="fvDn" maxlength="40" placeholder="z. B. Planmeca ProMax" style="width:200px;min-height:38px;font-size:16px"></label><label class="snap">Kürzel <input type="text" id="fvDk" maxlength="5" placeholder="PM" style="width:70px;min-height:38px;font-size:16px"></label><label class="snap">Hersteller <input type="text" id="fvDm" maxlength="30" style="width:140px;min-height:38px;font-size:16px"></label></div><div class="row">'+fvInp("fvDw","Raumbedarf Breite",'',false,80)+fvInp("fvDd","Raumbedarf Tiefe",'',false,80)+fvInp("fvDr","empf. Wandabstand Breite",'',false,90)+'<button type="button" class="primary" data-a="devOk">Speichern</button><button type="button" data-a="devNo">Abbrechen</button></div><div class="help" id="fvMsg"></div>';
    var tt=fvT(fv.objType),hint=cat==="lei"?'Leitung wählen, dann Punkte in den Plan tippen (wie Wände zeichnen).':tt.sym?(tt.mount==="wall"?'nahe an eine Wand tippen (rastet ein und dreht sich zum Raum), sonst an die Stelle im Raum':'an die Stelle im Raum tippen')+'. Die Höhe über OKFF ist vorbelegt (in Klammern, mm) und änderbar.':tt.mb?'an die Stelle im Raum tippen; nahe an einer Wand rastet es dort ein und dreht sich zum Raum. Maße (B × T) sind änderbar.':tt.wall?'auf die Wand tippen, an der es sitzt. Maße trägst du danach ein.':'an die Stelle im Raum tippen. Maße trägst du danach ein.';
    return '<div class="edhelp"><b>Katalog:</b> Gruppe und Art wählen, dann '+hint+'</div><div class="row">'+cats+'</div><div class="row">'+bt+'<button type="button" data-a="calOff">Abbrechen</button></div><div class="help" id="fvMsg"></div>';
  }
  if(fv.mode==="top"){
    return '<div class="edhelp"><b>Arbeitsplatte zeichnen:</b> '+(fv.topA?'Jetzt die gegenüberliegende Ecke antippen.':'Erste Ecke antippen (rastet an Wandpunkten ein), dann die gegenüberliegende Ecke. Für L-Formen zwei Platten zeichnen.')+' Danach sind Maße, Tiefe und Höhe änderbar.</div><div class="row"><button type="button" class="primary" data-a="calOff">Fertig</button></div><div class="help" id="fvMsg"></div>';
  }
  if(fv.mode==="shape"){
    var kb=[["rect","Rechteck"],["square","Quadrat"],["circle","Kreis"],["line","Linie"],["free","Freihand"]].map(function(k){return '<button type="button" class="tool" data-a="shKind" data-k="'+k[0]+'" aria-pressed="'+(fv.shKind===k[0]?"true":"false")+'">'+k[1]+'</button>'}).join("");
    var hp={rect:"Von einer Ecke zur gegenüberliegenden ziehen.",square:"Von einer Ecke aus ziehen, die Seiten sind gleich lang.",circle:"Vom Mittelpunkt nach außen ziehen (Radius).",line:"Vom Anfang zum Ende ziehen.",free:"Mit dem Finger oder Stift die Form frei zeichnen."}[fv.shKind||"free"];
    return '<div class="edhelp"><b>Freie Darstellung:</b> Form wählen, im Plan ziehen. '+hp+' Danach Beschriftung (z. B. Klimaanlage) und genaue Maße eintragen.</div><div class="row">'+kb+'<button type="button" class="tool" data-a="shFbh" aria-pressed="'+(fv.shFbh?"true":"false")+'" style="border-left:5px solid #d9622b">Fußbodenheizung-Fläche (transparent)</button><button type="button" class="primary" data-a="calOff">Fertig</button></div><div class="help" id="fvMsg"></div>';
  }
  if(fv.selS!=null){
    var sh=(f.shapes||[]).filter(function(q){return q.id===fv.selS})[0];
    if(sh) return '<div class="edhelp"><b>Freie Form</b> · Ziehen am Rand oder an der Beschriftung verschiebt sie.</div><div class="row"><label class="snap">Beschriftung <input type="text" id="fvShL" maxlength="60" value="'+esc(sh.label||"")+'" placeholder="z. B. Klimaanlage" style="width:210px;min-height:38px;font-size:16px"></label>'+((sh.kind&&sh.kind!=="free")?(function(){var z=fvShapeSize(sh); return fvInp("fvShW",sh.kind==="circle"?"Durchmesser":sh.kind==="line"?"Länge":"Breite",fvFmt(z.w),false,76)+((sh.kind==="rect")?fvInp("fvShH","Höhe",fvFmt(z.h),false,76):"")})():"")+'<label class="snap"><input type="checkbox" id="fvShM"'+(sh.nd?'':' checked')+'> Maße anzeigen</label><label class="snap">Farbe <input type="color" id="fvShC" value="'+(sh.col||(sh.fbh?"#d9622b":"#7a3fb0"))+'" style="width:48px;height:38px;padding:2px"></label><label class="snap"><input type="checkbox" id="fvShF"'+(sh.fbh?' checked':'')+'> Fußbodenheizung (transparent)</label><button type="button" class="primary" data-a="shOk">Übernehmen</button><button type="button" class="danger" data-a="shDel">Löschen</button></div><div class="help" id="fvMsg"></div>';
  }
  if(fv.panel==="dims"){
    var dc=fvDC(f),hc=f.hcat||{};
    function dk(k,lab){return '<label class="snap"><input type="checkbox" data-dim="'+k+'"'+(dc[k]?' checked':'')+'> '+lab+'</label>'}
    var cats=[["bau","Bauliches (Stützen, Schächte …)"],["moe","Möbel"],["el","Elektro"],["dat","Daten"],["lic","Licht"],["was","Wasser/Abwasser"],["den","Dental"],["hz","Heizung/Klima"]].map(function(c){return '<label class="snap"><input type="checkbox" data-cat="'+c[0]+'"'+(hc[c[0]]?'':' checked')+'> '+c[1]+'</label>'}).join("");
    return '<div class="edhelp"><b>Bemaßung:</b> Maße liegen außen an der Wand, je Art eine eigene Spur, damit nichts übereinander liegt.</div><div class="row"><button type="button" class="tool" data-a="dmMode" data-m="chain" aria-pressed="'+(dc.mode==="chain"?"true":"false")+'">Kettenmaß</button><button type="button" class="tool" data-a="dmMode" data-m="ref" aria-pressed="'+(dc.mode==="ref"?"true":"false")+'">Abstände zu den Wandenden</button></div><div class="row">'+dk("ow","Türen, Fenster, Durchbrüche, Nischen")+dk("sy","Wandelemente (Steckdosen, Schalter, Abfluss, Leuchten …)")+dk("fr","Freie Objekte (Abstand zu Wänden)")+dk("wl","Wandlängen")+dk("wt","Wandmaß gesamt (je Wand, ohne Objektmaße)")+dk("mo","Möbel durchscheinend im Hintergrund")+'</div><div class="edhelp"><b>Objekte anzeigen:</b></div><div class="row">'+cats+'</div><div class="row"><button type="button" data-a="dmList">Einzelne Bauteile …</button><button type="button" class="primary" data-a="panelOff">Schließen</button></div>';
  }
  if(fv.panel==="list"){
    var rows=[],ws=f.walls.filter(function(w){return !w.kind});
    function ck(key,hd,lab,ho){return '<div class="snap" style="min-width:270px;display:flex;gap:6px;align-items:center"><label title="Maß anzeigen"><input type="checkbox" data-hd="'+key+'"'+(hd?'':' checked')+'> Maß</label>'+(ho!==undefined?'<label title="Objekt anzeigen"><input type="checkbox" data-ho="'+key+'"'+(ho?'':' checked')+'> Obj.</label>':'')+'<span data-a="lsel" data-k="'+key+'" style="text-decoration:underline">'+lab+'</span></div>'}
    ws.forEach(function(w,i){rows.push(ck("w:"+w.id,w.hd,"Wand "+(i+1)+" · "+fvFmt(fvLen(w))+" mm"+(w.t?" · d "+fvFmt(w.t):"")))});
    (f.objs||[]).forEach(function(ob){var t=fvT(ob.type); rows.push(ck("o:"+ob.id,ob.hd,esc(t.n)+" · "+esc(fvObjLabel(ob)),!!ob.ho))});
    (f.shapes||[]).forEach(function(sh){rows.push(ck("s:"+sh.id,sh.hd,"Form · "+esc(sh.label||"ohne Beschriftung")))});
    return '<div class="edhelp"><b>Bauteile und Maße:</b> „Maß“ = Bemaßung anzeigen, „Obj.“ = Objekt selbst anzeigen. Namen antippen wählt das Bauteil. Gruppen ein-/ausblenden unter „Maße“.</div><div class="row"><button type="button" data-a="lAll1">Alle einblenden</button><button type="button" data-a="lAll0">Alle ausblenden</button><button type="button" class="primary" data-a="panelOff">Schließen</button></div><div class="row" style="max-height:28vh;overflow:auto">'+(rows.join("")||'<span class="help">Noch keine Bauteile.</span>')+'</div>';
  }
  if(fv.panel==="export"){
    var phl=fvPdfPhotoList(),phh=phl.length?'<div class="edhelp"><b>Fotos im PDF mitdrucken</b> (je Foto eine Folgeseite, mit Maßlinien falls eingetragen):</div><div class="row" style="max-height:24vh;overflow:auto">'+phl.map(function(x){ return '<label class="snap" style="min-width:230px"><input type="checkbox" data-pdfph="'+x.pn.id+'"'+((fv.pdfOff||[]).indexOf(x.pn.id)<0?' checked':'')+'> F'+x.n+' · '+esc(x.ph.base||"Foto")+'</label>' }).join("")+'</div>':'';
    return '<div class="edhelp">Jedes Bild enthält Titel, Datum, Legende und einen Maßstabsbalken (1 m).</div>'+phh+'<div class="row"><label class="snap"><input type="checkbox" id="fvExWl"'+(fv.f.exWl?' checked':'')+'> Wandlängen (Maße an den Wänden) mitdrucken</label><span class="help" style="margin:0">Aus: nur Raummaß, Maßketten und Abstände bleiben.</span></div><div class="row"><label class="snap">Maßstab für das PDF <select id="fvPdfN"><option value="0">automatisch (größtmöglich)</option>'+[10,20,25,50,75,100,125,150,200].map(function(n){return '<option value="'+n+'">1:'+n+'</option>'}).join("")+'</select></label><span class="help" style="margin:0">Bei Druck mit 100 % (nicht „an Seite anpassen“) stimmt der Maßstab genau.</span></div><div class="row"><button type="button" class="primary" data-a="expTeam">Als Plan ins Projekt speichern</button><button type="button" data-a="expPng">Bild laden (PNG)</button><button type="button" data-a="expPdf4">PDF A4 (mit Maßstab)</button><button type="button" data-a="expPdf3">PDF A3 (mit Maßstab)</button><button type="button" data-a="expDxf">DXF laden (CAD)</button><button type="button" data-a="expTeamF">PDF + DXF ins Team</button><button type="button" data-a="panelOff">Schließen</button></div><div class="help" id="fvMsg"></div>';
  }
  if(fv.panel==="check"){
    var rows=f.walls.map(function(w,i){return '<tr><td>'+(i+1)+'</td><td style="text-align:right">'+fvFmt(fvLen(w))+' mm</td><td>'+fvNum(fvAng(w),1)+'°</td><td>'+(w.lock?'gesperrt':'offen')+(fvIsSlope(w)?' · 2-m-Linie':'')+'</td></tr>'}).join("");
    var rooms=fvRooms().map(function(r,i){return "Raum "+(i+1)+": "+fvNum(r.area,2)+" m²"}).join(" · ");
    var open=f.walls.filter(function(w){return !w.lock}).length;
    var rh=fvRooms().map(function(r){var d=(f.rooms||{})[r.key]||{};return '<tr><td colspan="4">'+esc(d.name||"Raum")+' · '+fvNum(r.area,2)+' m²'+(d.h1?' · OKFF–UK '+fvFmt(d.h1)+(d.h2?' + UK–Rohdecke '+fvFmt(d.h2):'')+' = gesamt '+fvFmt((d.h1||0)+(d.h2||0))+' mm':' · Höhe fehlt')+'</td></tr>'}).join("");
    var oh=(f.objs||[]).map(function(o){return '<tr><td colspan="4">'+esc(fvT(o.type).n)+': '+esc(fvObjLabel(o))+(o.lock?' · gesperrt':'')+'</td></tr>'}).join("");
    return '<div class="edhelp"><b>Kontrolle:</b> '+f.walls.length+' Linien, '+(f.walls.length-open)+' gesperrt, '+open+' offen. '+(rooms?esc(rooms):"Noch kein geschlossener Raum.")+'</div><div style="max-height:26vh;overflow:auto"><table class="fvtab"><tr><th>Nr.</th><th>Länge</th><th>Winkel</th><th>Status</th></tr>'+rows+rh+oh+'</table></div><div class="row"><button type="button" data-a="panelOff">Schließen</button></div>';
  }
  if(fv.panel==="bg"){
    var b=f.bg;
    h='<div class="edhelp"><b>Unterlage:</b> ein Bild oder PDF (Aufmaß, Foto, alter Plan), über das du die Wände zeichnest. Das Maß kommt aus einer bekannten Strecke oder dem Planmaßstab.</div>';
    h+='<div class="row"><label class="btnlbl'+(b&&b.lock?' dis':'')+'" for="fvBgFile">'+(b?'Andere Unterlage wählen':'Bild oder PDF wählen')+'</label>';
    if(b){
      h+='<button type="button" data-a="bgMove">Unterlage verschieben</button><button type="button" data-a="bgLock">'+(b.lock?'Entsperren':'Unterlage sperren')+'</button><button type="button" data-a="bgDel"'+(b.lock?' disabled':'')+' class="danger">Unterlage entfernen</button><button type="button" data-a="wkOpen"'+(b.cal?'':' disabled')+' style="border-left:5px solid #c2185b">Wände und Türen erkennen</button>';
    }
    h+='<button type="button" data-a="panelOff">Schließen</button></div>';
    if(b){
      h+='<div class="help">'+(b.cal?'Maßstab gesetzt ('+fvNum(b.s,3)+' mm je Bildpunkt'+(b.how?', '+esc(b.how):'')+').':'<b>Maßstab fehlt.</b> Nutze „Maßstab setzen“ (Strecke antippen, echte Länge eintippen)'+(b.paper?' oder gib unten den Planmaßstab ein':'')+'.')+'</div>';
      if(!b.lock){
        h+='<div class="row"><label class="snap">Maßstab 1:<input type="text" id="fvPaperScale" inputmode="decimal" value="'+(b.scaleN||50)+'" style="width:84px;min-height:38px;font-size:16px"></label>'+[1,5,10,20,25,50,100,200].map(function(n){return '<button type="button" class="small" data-a="scN" data-n="'+n+'">1:'+n+'</button>'}).join("")+'</div>';
        if(!b.paper) h+='<div class="row"><label class="snap">Das Bild hat <select id="fvBgUnit"><option value="dpi"'+(b.unitMode!=="mm"?' selected':'')+'>Auflösung (dpi)</option><option value="mm"'+(b.unitMode==="mm"?' selected':'')+'>Breite auf Papier (mm)</option></select> <input type="text" id="fvBgVal" inputmode="decimal" value="'+esc(String(b.unitVal||(b.unitMode==="mm"?297:300)))+'" style="width:84px;min-height:38px;font-size:16px"></label></div>';
        h+='<div class="row"><button type="button" class="primary" data-a="bgPaper">Maßstab übernehmen</button></div><div class="help">'+(b.paper?'Die Papiergröße kommt aus dem PDF.':'Ein Bild kennt seine Papiergröße nicht: gib die Auflösung (z. B. 300 dpi eines Scans) oder die Breite des Blattes in mm (A4 quer = 297, A3 quer = 420) an.')+' Gilt nur, wenn das Blatt in Originalgröße (nicht „an Seite anpassen“) erzeugt wurde. Prüfe danach mit „Messen“ eine bekannte Strecke. Maßstab 1:1 = Originalgröße, frei wählbar (z. B. 12,5).</div>';
      }
    }
    return h+'<div class="help" id="fvMsg"></div>';
  }
  if(fv.mode==="cal"){
    var c=fv.cal||{};
    if(!c.p1) return '<div class="edhelp"><b>'+(c.kind==="meas"?'Messen':'Maßstab setzen')+':</b> tippe auf den ersten Punkt einer Strecke in der Unterlage.</div><div class="row"><button type="button" data-a="calOff">Abbrechen</button></div>';
    if(!c.p2) return '<div class="edhelp"><b>'+(c.kind==="meas"?'Messen':'Maßstab setzen')+':</b> tippe auf den zweiten Punkt.</div><div class="row"><button type="button" data-a="calOff">Abbrechen</button></div>';
    var d=Math.hypot(c.p2.x-c.p1.x,c.p2.y-c.p1.y);
    if(c.kind==="meas"&&!c.setNow) return '<div class="edhelp"><b>Gemessene Strecke: '+fvFmt(d)+' mm.</b> Steht im Plan ein anderer Wert (z. B. aus der Bemaßung des Papierplans), trage ihn hier ein: der Plan wird darauf skaliert.</div><div class="row"><input type="text" id="fvCalVal" inputmode="decimal" placeholder="Planwert, z. B. 3250" style="flex:1;font-size:20px"><select id="fvCalU" style="min-height:44px;font-size:16px"><option value="1">mm</option><option value="10">cm</option><option value="1000">m</option></select><button type="button" class="primary" data-a="calOk">Plan skalieren</button></div><div class="row"><button type="button" data-a="calAgain">Neu messen</button><button type="button" data-a="calOff">Fertig</button></div><div class="help" id="fvMsg"></div>';
    return '<div class="edhelp"><b>Echte Länge der Strecke in mm</b> (jetzt gemessen: '+fvFmt(d)+' mm):</div><div class="row"><input type="text" id="fvCalVal" inputmode="decimal" placeholder="z. B. 3250" style="flex:1;font-size:20px"><select id="fvCalU" style="min-height:44px;font-size:16px"><option value="1">mm</option><option value="10">cm</option><option value="1000">m</option></select><button type="button" class="primary" data-a="calOk">Übernehmen</button><button type="button" data-a="calOff">Abbrechen</button></div><div class="help" id="fvMsg"></div>';
  }
  if(fv.panel==="rect"){
    var rq=fv.rq||{w:4000,d:3000,t:240,m:"ziegel"};
    return '<div class="edhelp"><b>Raum aus Maßen:</b> Breite und Tiefe (Innen-Raumlinie) eintragen, der Raum wird mit gesperrten Wandlängen angelegt.</div><div class="row">'+fvInp("fvRqW","Breite (mm)",rq.w,false,80)+fvInp("fvRqD","Tiefe (mm)",rq.d,false,80)+fvInp("fvRqT","Wanddicke (mm)",rq.t,false,70)+'<label class="snap">Material <select id="fvRqM">'+Object.keys(FV_MAT).map(function(k){return '<option value="'+k+'"'+(rq.m===k?' selected':'')+'>'+FV_MAT[k].n+'</option>'}).join("")+'</select></label><button type="button" class="primary" data-a="rqOk">Raum anlegen</button><button type="button" data-a="panelOff">Schließen</button></div><div class="help" id="fvMsg"></div>';
  }
  if(fv.mode==="draw"){
    h='<div class="edhelp">'+(fv.chain?'Tippe den nächsten Punkt (oder lass los, wo die Wand enden soll). Auf einen vorhandenen Punkt tippen schließt den Raum. Länge eintippen setzt den Punkt in der gezeigten Richtung.':'Tippe, wo die erste Wand beginnt. Ein vorhandener Punkt oder eine Wand ist als Start möglich.')+'</div>';
    h+='<div class="row">'+(fv.chain?'<input type="text" id="fvLenIn" inputmode="decimal" placeholder="Länge in mm" style="width:130px;font-size:20px"><button type="button" data-a="lenPlace">Setzen</button><button type="button" class="primary" data-a="endChain">Fertig</button>':'')+'<label class="snap">Linie <select id="fvKind"><option value="wall"'+(fv.drawKind==="wall"?' selected':'')+'>Wand</option><option value="slope"'+(fv.drawKind==="slope"?' selected':'')+'>2-m-Linie (Dachschräge)</option><optgroup label="Leitungen">'+Object.keys(FV_RUN).map(function(k){return '<option value="run:'+k+'"'+(fv.drawKind==="run:"+k?' selected':'')+'>'+FV_RUN[k].n+'</option>'}).join("")+'</optgroup></select></label><button type="button" data-a="undo">Zurück</button><label class="snap"><input type="checkbox" id="fvSnap"'+(fv.snap?' checked':'')+'> Winkel einrasten (0°, 90°)</label></div><div class="help" id="fvMsg"></div>';
    return h;
  }
  if(fv.mode==="pin"){
    var ph=(S.photos||[]).filter(function(p){return p.project===S.project}).sort(function(a,b){return b.time-a.time}).slice(0,60);
    var camRow='<div class="row"><label class="btnlbl primary" for="fvCam" style="flex:1">Foto aufnehmen</label><label class="btnlbl" for="fvLib" style="flex:1">Foto aus Mediathek</label></div>';
    if(!ph.length) return '<div class="edhelp"><b>Foto im Grundriss:</b> Noch keine Fotos im Projekt. Jetzt ein Foto aufnehmen, danach in den Plan tippen, von wo aus es entstanden ist.</div>'+camRow+'<div class="row"><button type="button" data-a="calOff">Abbrechen</button></div><div class="help" id="fvMsg"></div>';
    return '<div class="edhelp"><b>Foto im Grundriss:</b> '+(fv.pinPh?'Jetzt an die Stelle im Plan tippen, von der aus das Foto aufgenommen wurde.':'Neues Foto aufnehmen oder ein vorhandenes antippen, dann in den Plan tippen.')+'</div>'+camRow+'<div class="row" style="flex-wrap:nowrap;overflow-x:auto">'+ph.map(function(p){return '<button type="button" class="ph" data-a="pinPh" data-id="'+p.id+'" style="flex:0 0 auto;width:74px;height:74px;padding:0;'+(fv.pinPh===p.id?'outline:3px solid #7a3fb0':'')+'" title="'+esc(p.note||p.base)+'"><img alt="'+esc(p.base)+'" src="'+(p.thumbAnn||p.thumb)+'" style="width:100%;height:100%;object-fit:cover"></button>'}).join("")+'</div><div class="row"><button type="button" data-a="calOff">Fertig</button></div><div class="help" id="fvMsg"></div>';
  }
  if(fv.selPin!=null){
    var pn=(f.pins||[]).filter(function(q){return q.id===fv.selPin})[0];
    if(pn){ var pp=fvPhotoOf(pn); return '<div class="edhelp"><b>Foto F'+((f.pins||[]).indexOf(pn)+1)+'</b>'+(pp?' · '+esc(pp.base):' · Foto nicht mehr vorhanden')+'. Ziehen verschiebt den Standort.</div><div class="row"><button type="button" class="primary" data-a="pinOpen"'+(pp?'':' disabled')+'>Foto öffnen (Maßlinien eintragen)</button><button type="button" class="danger" data-a="pinDel">Standort entfernen</button></div><div class="help" id="fvMsg">Im geöffneten Foto kannst du wie gewohnt „Maße“ einzeichnen.</div>' }
  }
  if(fv.mode==="mv"){
    return '<div class="edhelp"><b>Verschieben:</b> Mit dem Finger auf der Fläche ziehen. Der Maßstab bleibt unverändert.</div><div class="row"><label class="snap">Was verschieben <select id="fvMvWhat"><option value="plan"'+(fv.mvWhat==="plan"?' selected':'')+'>Grundriss (Wände, Objekte)</option><option value="bg"'+(fv.mvWhat==="bg"?' selected':'')+'>nur die Unterlage</option><option value="all"'+(fv.mvWhat==="all"?' selected':'')+'>beides zusammen</option></select></label>'+fvInp("fvRot","Grundriss drehen um (°)",'0',false,64)+'<button type="button" data-a="rotOk">Drehen</button><button type="button" class="primary" data-a="calOff">Fertig</button></div><div class="help" id="fvMsg">'+(fv.f.bg&&fv.f.bg.lock&&fv.mvWhat!=="plan"?'Die Unterlage ist gesperrt (unter „Unterlage“ entsperren).':'Tipp: Ist die Unterlage gesperrt, bleibt sie beim Verschieben des Grundrisses stehen.')+'</div>';
  }
  // Bearbeiten
  if(fv.selO!=null&&fvO(fv.selO)) return fvObjPanel(fvO(fv.selO));
  if(fv.selR!=null){var rr=fvRooms().filter(function(r){return r.key===fv.selR})[0]; if(rr) return fvRoomPanel(rr)}
  if(fv.sel!=null&&fvW(fv.sel)){
    var w=fvW(fv.sel);
    h='<div class="edhelp"><b>'+(fvIsSlope(w)?'2-m-Linie (Dachschräge)':fvIsRun(w)?esc((FV_RUN[w.rt]||{n:"Leitung"}).n):'Wand')+'</b>'+(w.kind?' · Winkel zur Waagerechten: '+fvNum(fvAng(w),1)+'°':'')+'</div><div class="row"><input type="text" id="fvWLen" inputmode="decimal" value="'+fvFmt(fvLen(w))+'"'+(w.lock?' disabled':'')+' style="width:130px;font-size:20px" aria-label="Länge in mm"><span class="help" style="margin:0">mm</span>';
    h+='<button type="button" data-a="wLen"'+(w.lock?' disabled':'')+'>Länge übernehmen</button>';
    h+='<button type="button" data-a="wLock">'+(w.lock?'Entsperren':'Maß sperren')+'</button>'+(!w.kind&&w.t?'<button type="button" class="tool small" data-a="wDmo" aria-pressed="'+(w.dmo?'true':'false')+'">Außenmaß zusätzlich</button>':'')+'<button type="button" class="danger" data-a="wDel"'+(w.lock?' disabled':'')+'>Wand löschen</button></div>';
    if(fvIsSlope(w)) h+='<div class="row">'+fvInp("fvSlH","Lichte Höhe an der Linie",fvFmt(w.h||2000),false,76)+'<span class="help" style="margin:0">mm</span><button type="button" data-a="slH">Höhe übernehmen</button><button type="button" data-a="slSide">Schraffur-Seite wechseln</button></div>';
    if(fvIsRun(w)) h+='<div class="row">'+fvInp("fvRz","Verlegehöhe über OKFF",fvFmt(w.z||0),false,76)+'<span class="help" style="margin:0">mm (0 = auf dem Boden / im Boden)</span><button type="button" data-a="rzOk">Übernehmen</button></div>';
    if(!w.kind||fvIsSlope(w)){
      h+='<div class="row">'+fvInp("fvWa","Winkel zur Waagerechten (°)",fvNum(fvAng(w),1),!!w.alock,70)+'<button type="button" data-a="wAng"'+(w.alock?' disabled':'')+'>Winkel übernehmen</button><button type="button" data-a="wAngLock">'+(w.alock?'Winkel entsperren':'Winkel sperren')+'</button></div>';
    }
    if(!w.kind){
      h+='<div class="row">'+fvInp("fvWt","Wanddicke (mm)",w.t||"",false,70)+'<label class="snap">Material <select id="fvWm"><option value="">nicht angegeben</option>'+Object.keys(FV_MAT).map(function(k){return '<option value="'+k+'"'+(w.mat===k?' selected':'')+'>'+FV_MAT[k].n+'</option>'}).join("")+'</select></label><label class="snap">Gemessene Linie liegt <select id="fvWr"><option value="i"'+((w.ref||"i")==="i"?' selected':'')+'>an der Rauminnenseite (Dicke außen)</option><option value="c"'+(w.ref==="c"?' selected':'')+'>in der Wandmitte</option><option value="o"'+(w.ref==="o"?' selected':'')+'>an der Außenseite</option></select></label></div>';
      h+='<div class="row"><label class="snap"><input type="checkbox" id="fvWv"'+(w.vs?' checked':'')+'> Wandverstärkung vorhanden</label>'+(w.vs?fvInp("fvVp","ab Punkt A (mm)",fvFmt(w.vs.pos),false,70)+fvInp("fvVl","Länge (mm)",fvFmt(w.vs.len),false,70)+'<label class="snap">Hinweis <input type="text" id="fvVt" maxlength="60" value="'+esc(w.vs.txt||"")+'" placeholder="z. B. für Monitorarm" style="width:170px;min-height:36px;font-size:16px"></label>':'')+'<button type="button" data-a="wDet">Wanddaten übernehmen</button></div>';
    }
    h+='<div class="row"><label class="snap">Beim Ändern bewegt sich Punkt <select id="fvEnd"><option value="b"'+(fv.moveEnd==="b"?' selected':'')+'>B (Ende)</option><option value="a"'+(fv.moveEnd==="a"?' selected':'')+'>A (Anfang)</option></select></label></div><div class="help" id="fvMsg">'+(w.lock?'Dieses Maß ist gesperrt. Zum Ändern erst entsperren.':'')+'</div>';
    return h;
  }
  if(fv.selN!=null&&fvN(fv.selN)){
    var n=fvN(fv.selN),ws=f.walls.filter(function(w){return w.a===n.id||w.b===n.id});
    var nw=ws.filter(function(w){return !w.kind}),hh='<div class="edhelp"><b>Punkt</b> · '+ws.length+' Linie'+(ws.length===1?'':'n')+' · Ziehen verschiebt ihn; gesperrte Wände behalten ihr Maß.</div>';
    if(nw.length===2){
      var ca=fvCornerAngle(n,nw[0],nw[1]),lk=nw[0].alock&&nw[1].alock;
      hh+='<div class="row">'+fvInp("fvNa","Winkel zwischen den Wänden (°)",fvNum(ca,1),!!lk,70)+'<button type="button" data-a="nAng"'+(lk?' disabled':'')+'>Winkel übernehmen</button><button type="button" data-a="nAngLock">'+(lk?'Winkel entsperren':'Winkel sperren')+'</button></div>';
    }
    return hh+'<div class="row"><button type="button" class="danger" data-a="nDel">Punkt löschen</button></div><div class="help" id="fvMsg"></div>';
  }
  return '<div class="edhelp">'+(f.walls.length?'Wand, Objekt oder Raumfläche antippen: Maße, Höhen und Sperren. Raum antippen = Raumhöhen eintragen. Punkt ziehen: verschieben. Leere Fläche ziehen oder zwei Finger: Ansicht bewegen.':'Tippe auf „Wand zeichnen“ und setze die Eckpunkte des Raums. Beliebige Winkel sind möglich.')+'</div><div class="help" id="fvMsg"></div>';
}
function fvCmdLine(){
  var b=$("fvCmd"); if(!b) return; var o=fv.selO!=null?fvO(fv.selO):null, w=fv.sel!=null?fvW(fv.sel):null, t;
  if(o){ var tt=fvT(o.type); t="Befehl: "+tt.n+" gewählt · Ziehen verschiebt · „Maß anzeigen“ schaltet die Maße dieses Objekts an/aus (orange hervorgehoben)" }
  else if(w) t="Befehl: Wand gewählt · Länge tippen oder am Endpunkt ziehen";
  else t="Befehl: Modus „"+(fv.mode||"sel")+"“ · Objekt antippen, um Eigenschaften und Maß zu sehen";
  b.textContent=t;
}
/* M4 (F1): Beim Ersetzen von #fvPanel.innerHTML verliert das fokussierte Feld den Fokus; der Browser löst dabei noch ein ausstehendes
   "change" aus, dessen Handler fvRenderPanel erneut aufruft (verschachtelt: "node … is no longer a child"). Verschachtelte Aufrufe
   werden gemerkt und einmal nach dem laufenden Aufbau nachgeholt. Abschalten: localStorage bf_panelguardoff=true. */
var fvRPbusy=false, fvRPagain=false;
function fvRenderPanel(keepFocus){
  var guardOff=false; try{ guardOff=store.get("bf_panelguardoff",false)===true }catch(e){}
  if(!guardOff){
    if(fvRPbusy){ fvRPagain=true; return }
    fvRPbusy=true; var again=false;
    try{ fvRenderPanel0(keepFocus) } finally{ fvRPbusy=false; again=fvRPagain; fvRPagain=false }
    if(again) fvRenderPanel(keepFocus);
    return;
  }
  fvRenderPanel0(keepFocus);
}
function fvRenderPanel0(keepFocus){
  try{ fvCmdLine() }catch(e){}
  var p=$("fvPanel"),ae=document.activeElement,id=ae&&ae.id,val=ae&&ae.value;
  p.innerHTML=fvPanelHtml();
  $("fvSel").setAttribute("aria-pressed",fv.mode==="sel"?"true":"false"); $("fvDrawB").setAttribute("aria-pressed",fv.mode==="draw"?"true":"false");
  $("fvCalB").setAttribute("aria-pressed",fv.mode==="cal"&&fv.cal&&fv.cal.kind==="set"?"true":"false"); $("fvMeasB").setAttribute("aria-pressed",fv.mode==="cal"&&fv.cal&&fv.cal.kind==="meas"?"true":"false");
  $("fvLeg").setAttribute("aria-pressed",fv.legend?"true":"false"); $("fvObjB").setAttribute("aria-pressed",fv.mode==="obj"?"true":"false"); $("fvMvB").setAttribute("aria-pressed",fv.mode==="mv"?"true":"false"); $("fvShB").setAttribute("aria-pressed",fv.mode==="shape"?"true":"false"); $("fvListB").setAttribute("aria-pressed",fv.panel==="list"?"true":"false"); $("fvDimB").setAttribute("aria-pressed",fv.panel==="dims"?"true":"false"); $("fvPinB").setAttribute("aria-pressed",fv.mode==="pin"?"true":"false"); $("fvAngB").setAttribute("aria-pressed",fv.showAng?"true":"false"); if(fv.f){ $("fvCadB").textContent=fv.f.cad===false?"CAD-Look: aus":"CAD-Look: an"; $("fvCadB").setAttribute("aria-pressed",fv.f.cad===false?"false":"true"); $("fvStyB").textContent=fv.f.symStyle!=="simple"?"Symbole: DIN":"Symbole: einfach"; $("fvStyB").setAttribute("aria-pressed",fv.f.symStyle!=="simple"?"true":"false") } $("fvUndoB").disabled=!fv.undo.length; $("fvRedoB").disabled=!(fv.redo&&fv.redo.length);
  if(keepFocus&&id&&$(id)){ $(id).value=val; $(id).focus() }
}
function fvSelect(wid,nid,oid,rk){fv.selPin=null;fv.selS=null;fv.sel=wid;fv.selN=nid;fv.selO=oid==null?null:oid;fv.selR=rk==null?null:rk;fvRenderPanel();fvDraw()}
function fvMode(m){
  fv.mode=m; if(m!=="top") fv.topA=null; fv.chain=null; fv.cal=null; fv.panel=""; fv.mouse=null; if(fv.f){fv.selN=null;fvCleanNodes()}
  if(m==="cal") fv.cal={kind:"set"};
  fv.selPin=null; fv.selS=null; fv.shDraw=null; if(m!=="sel"){fv.sel=null;fv.selN=null;fv.selO=null;fv.selR=null}
  fvRenderPanel(); fvDraw();
}

/* ---------- Aktionen ---------- */
function fvPlacePoint(p,sx,sy){
  var f=fv.f,n=fvNodeAt(sx,sy),wa=null;
  if(!n){ wa=fvWallAt(sx,sy); }
  if(!fv.chain){
    fvPush();
    if(!n&&wa&&wa.t>0.02&&wa.t<0.98) n=fvSplit(wa.w,wa.t); else if(!n) n=fvAddNode(p);
    fv.chain={last:n.id}; fv.selN=n.id; fvTouch(); fvRenderPanel(); fvDraw(); return;
  }
  var last=fvN(fv.chain.last);
  if(!n){
    var q=p; if(fv.snap) q=fvSnapDir(last,p,fvPrevAng(last.id));
    fvPush();
    if(wa&&wa.t>0.02&&wa.t<0.98){ n=fvSplit(wa.w,wa.t); fvAddWall(last.id,n.id); fv.chain=null }
    else{ n=fvAddNode(q); fvAddWall(last.id,n.id); fv.chain.last=n.id }
    fv.selN=n.id; fvTouch(); fvRenderPanel(); fvDraw(); return;
  }
  if(n.id===last.id) return;
  fvPush(); fvAddWall(last.id,n.id); fv.chain=null; fv.selN=n.id; fvTouch(); fvRenderPanel(); fvDraw();
}
function fvPlaceLen(){
  var inp=$("fvLenIn"); if(!inp||!fv.chain) return;
  var L=num(inp.value); if(L===null||L<FV_MIN||L>FV_MAX){fvMsg("Bitte eine Länge von "+FV_MIN+" bis "+FV_MAX+" mm eingeben.","bad");return}
  var last=fvN(fv.chain.last),m=fv.mouse||{x:last.x+1,y:last.y},dx=m.x-last.x,dy=m.y-last.y,d=Math.hypot(dx,dy);
  if(d<1){dx=1;dy=0;d=1}
  var q={x:last.x+dx/d*L,y:last.y+dy/d*L}; if(fv.snap) q=fvSnapDir(last,q,fvPrevAng(last.id));
  var q2={x:last.x+(q.x-last.x)/Math.hypot(q.x-last.x,q.y-last.y)*L,y:last.y+(q.y-last.y)/Math.hypot(q.x-last.x,q.y-last.y)*L};
  fvPush(); var n=fvAddNode(q2); fvAddWall(last.id,n.id); fv.chain.last=n.id; fv.selN=n.id; fvTouch(); fvRenderPanel(); fvDraw();
  if($("fvLenIn")) $("fvLenIn").focus();
}
function fvSetLen(){
  var w=fvW(fv.sel); if(!w) return;
  if(w.lock){fvMsg("Das Maß ist gesperrt. Zum Ändern erst entsperren.","bad");return}
  var L=num($("fvWLen").value); if(L===null||L<FV_MIN||L>FV_MAX){fvMsg("Bitte eine Länge von "+FV_MIN+" bis "+FV_MAX+" mm eingeben.","bad");return}
  var mv=fv.moveEnd==="a"?w.a:w.b, fx=fv.moveEnd==="a"?w.b:w.a, o=fvN(fx),m=fvN(mv),dx=m.x-o.x,dy=m.y-o.y,d=Math.hypot(dx,dy)||1;
  fvPush();
  if(!fvMove(mv,o.x+dx/d*L,o.y+dy/d*L,[fx])){fv.undo.pop();fvRenderPanel();fvMsg("Das geht nicht: gesperrte Maße an diesem Punkt lassen die Änderung nicht zu. Entsperre zuerst eine Nachbarwand.","bad");return}
  fvTouch(); fvRenderPanel(); fvDraw(); fvMsg("Länge geändert auf "+fvFmt(fvLen(w))+" mm.","ok");
}
function fvToggleLock(){
  var w=fvW(fv.sel); if(!w) return; fvPush();
  w.lock=!w.lock; if(w.lock) w.len=fvLen(w); fvTouch(); fvRenderPanel(); fvDraw();
}
function fvDelWall(){
  var w=fvW(fv.sel); if(!w||w.lock) return; fvPush();
  var f=fv.f; f.walls=f.walls.filter(function(x){return x.id!==w.id}); fv.sel=null; fv.selN=null; fvCleanNodes(); fvTouch(); fvRenderPanel(); fvDraw();
}
function fvCleanNodes(){var f=fv.f,used={};f.walls.forEach(function(w){used[w.a]=used[w.b]=true});f.nodes=f.nodes.filter(function(n){return used[n.id]||(fv.chain&&fv.chain.last===n.id)||fv.selN===n.id})}
function fvDelNode(){
  var n=fvN(fv.selN); if(!n) return; var f=fv.f,ws=f.walls.filter(function(w){return w.a===n.id||w.b===n.id});
  if(ws.some(function(w){return w.lock})){fvMsg("Am Punkt hängt eine gesperrte Wand. Erst entsperren.","bad");return}
  fvPush(); f.walls=f.walls.filter(function(w){return w.a!==n.id&&w.b!==n.id}); f.nodes=f.nodes.filter(function(k){return k.id!==n.id}); fv.selN=null; fvCleanNodes(); fvTouch(); fvRenderPanel(); fvDraw();
}
function fvUndo(isRedo){
  var from=isRedo===true?(fv.redo||[]):fv.undo,to=isRedo===true?fv.undo:(fv.redo=fv.redo||[]); if(!from.length) return; to.push(fvSnapshot()); var s=JSON.parse(from.pop()),f=fv.f; f.nodes=s.n;f.walls=s.w;f.nid=s.nid;f.wid=s.wid;f.objs=s.o||[];f.oid=s.oid||1;f.rooms=s.r||{}; f.pins=s.pn||[]; f.shapes=s.shp||[]; f.pipes=s.pp||[]; f.pipid=s.pid||1; f.dim=s.dm||undefined; f.hcat=s.hc||undefined; if("sh" in s) f.sheet=s.sh; if(s.zx){ f.texts=s.zx.t; f.guides=s.zx.g; f.mk=s.zx.m } if(f.bg&&s.bgm) Object.assign(f.bg,s.bgm);
  if(fv.sel!=null&&!fvW(fv.sel)) fv.sel=null; if(fv.selO!=null&&!fvO(fv.selO)) fv.selO=null; if(fv.selN!=null&&!fvN(fv.selN)) fv.selN=null; if(fv.chain&&!fvN(fv.chain.last)) fv.chain=null;
  fvTouch(); fvRenderPanel(); fvDraw();
}
function fvEndChain(){fv.chain=null;fv.mouse=null;fv.selN=null;fvCleanNodes();fvTouch();fvRenderPanel();fvDraw()}

/* ---------- Unterlage und Maßstab ---------- */
function fvLoadBgImage(){
  fv.img=null; var b=fv.f&&fv.f.bg; if(fv.imgUrl){URL.revokeObjectURL(fv.imgUrl);fv.imgUrl=null}
  if(!b) return Promise.resolve();
  fv.imgUrl=URL.createObjectURL(b.blob);
  return new Promise(function(res){var im=new Image(); im.onload=function(){fv.img=im;res()}; im.onerror=function(){res()}; im.src=fv.imgUrl});
}
function fvSetBg(canvas,paperMmPerPx,name){
  return canvasBlob(canvas,0.85).then(function(blob){
    var f=fv.f; fvPush();
    // vorläufig: Bild 10 m breit anzeigen, Maßstab ist damit noch NICHT gesetzt
    f.bgv=(f.bgv||0)+1;
    f.bg={blob:blob,w:canvas.width,h:canvas.height,s:10000/canvas.width,ox:0,oy:0,cal:false,lock:false,paper:paperMmPerPx||null,scaleN:50,name:name||""};
    return fvLoadBgImage().then(function(){fvTouch();fv.panel="bg";fvRenderPanel();fvFit();fvMsg("Unterlage geladen. Mit „Unterlage verschieben“ positionieren, dann den Maßstab setzen.","ok")});
  });
}
function fvImportBg(file){
  if(!file) return Promise.resolve();
  if(fv.f.bg&&fv.f.bg.lock){fvMsg("Die Unterlage ist gesperrt. Erst entsperren.","bad");return Promise.resolve()}
  var isPdf=/pdf/i.test(file.type||"")||/\.pdf$/i.test(file.name||"");
  fvMsg("Lese „"+file.name+"“ …");
  if(!isPdf) return blobToImage(file).then(function(img){return fvSetBg(scaledCanvas(img,PLAN_MAX),null,file.name)}).catch(function(e){fvMsg("Die Unterlage konnte nicht gelesen werden: "+(e&&e.message||e),"bad")});
  return plPdfLoad().then(function(L){return file.arrayBuffer().then(function(ab){return L.getDocument({data:ab,isEvalSupported:false,standardFontDataUrl:"pdfjs/standard_fonts/",useSystemFonts:false}).promise})}).then(function(doc){
    var pn=1;
    if(doc.numPages>1){ var ans=parseInt(window.prompt("Das PDF hat "+doc.numPages+" Seiten. Welche Seite soll als Unterlage dienen?","1"),10); if(ans>=1&&ans<=doc.numPages) pn=ans }
    return doc.getPage(pn).then(function(pg){
      var v1=pg.getViewport({scale:1});
      return plRenderPage(doc,pn).then(function(c){ var ptPerPx=v1.width/c.width; return fvSetBg(c,ptPerPx*25.4/72,file.name) });
    });
  }).catch(function(e){fvMsg("Das PDF konnte nicht gelesen werden: "+(e&&e.message||e),"bad")});
}
function fvApplyScaleAbout(p1,factor,how){
  var b=fv.f.bg; fvPush();
  b.ox=p1.x+(b.ox-p1.x)*factor; b.oy=p1.y+(b.oy-p1.y)*factor; b.s*=factor; b.cal=true; b.how=how||""; fvTouch();
}
function fvCalPoint(p,sx,sy){
  var c=fv.cal; if(!c) return; var n=fvNodeAt(sx,sy); if(n) p={x:n.x,y:n.y};
  if(!c.p1) c.p1=p; else if(!c.p2) c.p2=p; else {c.p1=p;c.p2=null;c.setNow=false}
  fvRenderPanel(); fvDraw();
  if($("fvCalVal")) $("fvCalVal").focus();
}
function fvCalOk(){
  var c=fv.cal,b=fv.f.bg; if(!c||!c.p1||!c.p2||!b) return;
  if(b.lock){fvMsg("Die Unterlage ist gesperrt. Erst entsperren.","bad");return}
  var L=num($("fvCalVal").value),d=Math.hypot(c.p2.x-c.p1.x,c.p2.y-c.p1.y); if(L!==null&&$("fvCalU")) L=L*(+$("fvCalU").value||1);
  if(L===null||L<FV_MIN||L>FV_MAX||d<1){fvMsg("Bitte die echte Länge der Strecke in mm eingeben.","bad");return}
  fvApplyScaleAbout(c.p1,L/d,"aus Planwert "+fvFmt(L)+" mm");
  var p1=c.p1,p2=c.p2; fv.cal={kind:"meas",p1:null,p2:null}; fv.mode="cal"; fvRenderPanel(); fvDraw();
  fvMsg("Plan skaliert: die Strecke ist jetzt "+fvFmt(L)+" mm. Prüfe mit „Messen“ eine zweite bekannte Strecke.","ok");
}

/* ---------- Eingabe: Zeigen, Ziehen, Zoomen ---------- */
function fvPos(e){var r=$("fvCan").getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}}
function fvDown(e){
  if(!fv.f) return; var c=$("fvCan"); try{c.setPointerCapture(e.pointerId)}catch(x){}
  var p=fvPos(e); fv.ptr[e.pointerId]={x:p.x,y:p.y,t:Date.now(),mx:0};
  var ids=Object.keys(fv.ptr);
  if(ids.length>=2){ fv.drag=null; fv.pan=null; fv.mvDrag=null; fv.shDraw=null; fv.hadPinch=true; var a=fv.ptr[ids[0]],b=fv.ptr[ids[1]]; fv.pinch={d:Math.hypot(a.x-b.x,a.y-b.y)||1,cx:(a.x+b.x)/2,cy:(a.y+b.y)/2}; return }
  var w=fvWorld(p.x,p.y);
  if(e.button===1||e.button===2){ fv.pan={x:p.x,y:p.y,tx:fv.tx,ty:fv.ty}; return }
  if(fv.mode==="zx"){ fv.pan={x:p.x,y:p.y,tx:fv.tx,ty:fv.ty}; return }
  if(fv.mode==="pin"){ return }
  if(fv.mode==="shape"){ var k0=fv.shKind||"free",a0=k0==="free"?w:{x:Math.round(w.x/10)*10,y:Math.round(w.y/10)*10}; fv.shDraw={kind:k0,a:a0,pts:[a0],last:{x:p.x,y:p.y}}; return }
  if(fv.mode==="sel"&&window.blHit){ var bx=blHit(p.x,p.y,"box"); if(bx){ fvSelect(null,null,null,null); fv.drag={sheet:bx,moved:false,x:p.x,y:p.y,wx:w.x,wy:w.y}; if(fv.panel!=="sheet"){fv.panel="sheet";fvRenderPanel()} fvDraw(); return } }
  if(fv.mode==="sel"&&window.zxHit){ var zh=zxHit(p.x,p.y,"top"); if(zh){ fvSelect(null,null,null,null); fv.drag={zx:zh,moved:false,x:p.x,y:p.y,wx:w.x,wy:w.y}; zxSelect(zh); return } }
  if(fv.mode==="sel"){ var hs2=fvStampAt(p.x,p.y); if(hs2&&!fvNodeAt(p.x,p.y)&&!fvObjAt(p.x,p.y)&&!fvWallAt(p.x,p.y,12)){ fvSelect(null,null,null,hs2.key); fv.drag={stamp:hs2.key,moved:false,x:p.x,y:p.y,wx:w.x,wy:w.y}; return } var hsh=fvShapeAt(p.x,p.y); if(hsh&&!fvNodeAt(p.x,p.y)&&!fvObjAt(p.x,p.y)&&!fvWallAt(p.x,p.y,12)){ fvSelect(null,null,null,null); fv.selS=hsh.id; fv.drag={shape:hsh.id,moved:false,x:p.x,y:p.y,wx:w.x,wy:w.y}; fvRenderPanel(); fvDraw(); return } }
  if(fv.mode==="sel"){ var hp=fvPinAt(p.x,p.y); if(hp){ fvSelect(null,null,null,null); fv.selPin=hp.id; fv.drag={pin:hp.id,moved:false,x:p.x,y:p.y}; fvRenderPanel(); fvDraw(); return } }
  if(fv.mode==="mv"){ fv.mvDrag={x:p.x,y:p.y,wx:w.x,wy:w.y,snap:null}; return }
  if(fv.mode==="sel"){
    var n=fvNodeAt(p.x,p.y);
    if(n){ fv.drag={id:n.id,moved:false,x:p.x,y:p.y}; fvSelect(null,n.id); return }
    var ho=fvObjAt(p.x,p.y);
    if(ho){
      fvSelect(null,null,ho.id);
      if(ho.lock){ fvMsg("Dieses Objekt ist gesperrt und lässt sich nicht verschieben."); return }
      var gg=fvT(ho.type).wall?fvObjGeo(ho):null;
      fv.drag={obj:ho.id,moved:false,x:p.x,y:p.y,grab:gg?((w.x-gg.a.x)*gg.ux+(w.y-gg.a.y)*gg.uy)-ho.pos:{dx:w.x-ho.x,dy:w.y-ho.y}}; return;
    }
    if(window.rohrPick){ var rpk=rohrPick(w); if(rpk){ rohrEdit(rpk); return } }
    var hw=fvWallAt(p.x,p.y); if(hw){ fvSelect(hw.w.id,null); return }
    if(window.blHit){ var bf=blHit(p.x,p.y,"frame"); if(bf){ fv.drag={sheet:bf,moved:false,x:p.x,y:p.y,wx:w.x,wy:w.y}; return } }
    if(window.zxHit){ var zl=zxHit(p.x,p.y,"low"); if(zl){ fv.drag={zx:zl,moved:false,x:p.x,y:p.y,wx:w.x,wy:w.y}; zxSelect(zl); return } }
    fv.pan={x:p.x,y:p.y,tx:fv.tx,ty:fv.ty,empty:true};
  }else if(fv.mode==="draw"||fv.mode==="cal"){
    fv.mouse=w; fvDraw();
  }
}
function fvMovePlan(dx,dy,what){
  var f=fv.f;
  if(what!=="bg"){ f.nodes.forEach(function(n){n.x+=dx;n.y+=dy}); f.objs.forEach(function(o){ if(o.x!=null){o.x+=dx;o.y+=dy} }); }
  if(what!=="bg"&&window.zxMove) zxMove(dx,dy,what);
  if(what!=="plan"&&f.bg&&!f.bg.lock){ f.bg.ox+=dx; f.bg.oy+=dy }
}
function fvRotatePlan(){
  var f=fv.f,d=num($("fvRot").value); if(d===null||d===0||Math.abs(d)>360){fvMsg("Bitte einen Drehwinkel in Grad eingeben (z. B. 90 oder -15).","bad");return}
  if(!f.nodes.length){return}
  var cx=0,cy=0; f.nodes.forEach(function(n){cx+=n.x;cy+=n.y}); cx/=f.nodes.length; cy/=f.nodes.length;
  var r=d*Math.PI/180,c=Math.cos(r),s=Math.sin(r);
  function rot(p){var x=p.x-cx,y=p.y-cy;p.x=cx+x*c-y*s;p.y=cy+x*s+y*c}
  fvPush(); f.nodes.forEach(rot); if(window.zxRot) zxRot(rot,d); f.objs.forEach(function(o){ if(o.x!=null){rot(o); o.rot=(((o.rot||0)+d)%360+360)%360; if(o.rot>180) o.rot-=360} });
  f.walls.forEach(function(w){ if(w.alock){var a=fvN(w.a),b=fvN(w.b);w.ang=Math.atan2(b.y-a.y,b.x-a.x)} });
  fvTouch(); fvRenderPanel(); fvDraw(); fvMsg("Grundriss um "+d+"° gedreht. Winkelsperren bleiben erhalten.","ok");
}
function fvCornerAngle(n,w1,w2){
  var o1=fvN(w1.a===n.id?w1.b:w1.a),o2=fvN(w2.a===n.id?w2.b:w2.a),a1=Math.atan2(o1.y-n.y,o1.x-n.x),a2=Math.atan2(o2.y-n.y,o2.x-n.x),d=((a2-a1+3*Math.PI)%(2*Math.PI))-Math.PI;
  return Math.abs(d)*180/Math.PI;
}
function fvSetWallAngle(){
  var w=fvW(fv.sel); if(!w) return; if(w.alock){fvMsg("Der Winkel ist gesperrt. Erst entsperren.","bad");return}
  if(w.lock&&false) return;
  var th=num($("fvWa").value); if(th===null||th<-360||th>360){fvMsg("Bitte einen Winkel in Grad eingeben (0 = waagerecht).","bad");return}
  var mv=fv.moveEnd==="a"?w.a:w.b,fx=fv.moveEnd==="a"?w.b:w.a,o=fvN(fx),m=fvN(mv),L=fvLen(w),r=th*Math.PI/180,dx=Math.cos(r),dy=-Math.sin(r),cx=fv.moveEnd==="a"?(o.x-m.x):(m.x-o.x),cy=fv.moveEnd==="a"?(o.y-m.y):(m.y-o.y);
  // Richtung a->b: gleiche Orientierung wie bisher
  var ax=fvN(w.b).x-fvN(w.a).x,ay=fvN(w.b).y-fvN(w.a).y; if(dx*ax+dy*ay<0){dx=-dx;dy=-dy}
  var px=fv.moveEnd==="a"?o.x-dx*L:o.x+dx*L,py=fv.moveEnd==="a"?o.y-dy*L:o.y+dy*L;
  fvPush(); if(!fvMove(mv,px,py,[fx])){fv.undo.pop();fvRenderPanel();fvMsg("Das geht nicht: gesperrte Maße oder Winkel lassen die Änderung nicht zu.","bad");return}
  fvTouch(); fvRenderPanel(); fvDraw(); fvMsg("Winkel gesetzt: "+fvNum(fvAng(w),1)+"°.","ok");
}
function fvToggleAngLock(w){ if(w.alock){w.alock=false}else{var a=fvN(w.a),b=fvN(w.b);w.alock=true;w.ang=Math.atan2(b.y-a.y,b.x-a.x)} }
function fvSetCorner(){
  var n=fvN(fv.selN); if(!n) return; var ws=fv.f.walls.filter(function(w){return !w.kind&&(w.a===n.id||w.b===n.id)}); if(ws.length!==2) return;
  var tau=num($("fvNa").value); if(tau===null||tau<=0||tau>=180){fvMsg("Bitte einen Winkel zwischen 0 und 180 Grad eingeben.","bad");return}
  if(ws[1].alock){fvMsg("Die zweite Wand hat einen gesperrten Winkel. Erst entsperren.","bad");return}
  var f1=fvN(ws[0].a===n.id?ws[0].b:ws[0].a),f2=fvN(ws[1].a===n.id?ws[1].b:ws[1].a),a1=Math.atan2(f1.y-n.y,f1.x-n.x),a2=Math.atan2(f2.y-n.y,f2.x-n.x),d=((a2-a1+3*Math.PI)%(2*Math.PI))-Math.PI,sg=d<0?-1:1,L2=Math.hypot(f2.x-n.x,f2.y-n.y),na=a1+sg*tau*Math.PI/180;
  fvPush(); if(!fvMove(f2.id,n.x+Math.cos(na)*L2,n.y+Math.sin(na)*L2,[n.id,f1.id])){fv.undo.pop();fvRenderPanel();fvMsg("Das geht nicht: gesperrte Maße oder Winkel lassen die Änderung nicht zu.","bad");return}
  fvTouch(); fvRenderPanel(); fvDraw(); fvMsg("Winkel gesetzt: "+fvNum(fvCornerAngle(n,ws[0],ws[1]),1)+"°.","ok");
}
function fvWallDetails(){
  var w=fvW(fv.sel); if(!w||w.kind) return;
  var tv=$("fvWt").value.trim(),t=tv?num(tv):null,mat=$("fvWm").value,ref=$("fvWr").value,vsOn=$("fvWv").checked;
  if(tv&&(t===null||t<20||t>2000)){fvMsg("Wanddicke: bitte 20 bis 2000 mm eingeben.","bad");return}
  if(mat&&!t&&FV_MAT[mat].t) t=FV_MAT[mat].t;
  var vs=null; if(vsOn){
    var L=fvLen(w),pos=$("fvVp")?num($("fvVp").value):0,len=$("fvVl")?num($("fvVl").value):Math.min(1000,L);
    if(pos===null||len===null||pos<0||len<10||pos+len>L+0.5){fvMsg("Verstärkung: Abstand und Länge müssen auf die Wand passen (Wandlänge "+fvFmt(L)+" mm).","bad");return}
    vs={pos:pos,len:len,txt:$("fvVt")?$("fvVt").value.trim().slice(0,60):""};
  }
  fvPush(); if(t) w.t=t; else delete w.t; if(mat) w.mat=mat; else delete w.mat; w.ref=ref; if(vs) w.vs=vs; else delete w.vs; fvTouch(); fvRenderPanel(); fvDraw(); fvMsg("Wanddaten übernommen.","ok");
}
function fvTopPoint(w,sx,sy){
  var f=fv.f,nd=fvNodeAt(sx,sy),q=nd?{x:nd.x,y:nd.y}:{x:Math.round(w.x/10)*10,y:Math.round(w.y/10)*10};
  if(!fv.topA){ fv.topA=q; fvRenderPanel(); fvDraw(); return }
  var a=fv.topA,W=Math.abs(q.x-a.x),D=Math.abs(q.y-a.y); if(W<50||D<50){fvMsg("Die Platte ist zu klein. Bitte die gegenüberliegende Ecke weiter weg antippen.","bad");return}
  fvPush(); var o={id:f.oid++,type:"top",x:(a.x+q.x)/2,y:(a.y+q.y)/2,w:W,d:D,h:40,z:900,rot:0,lock:false}; f.objs.push(o); fv.topA=null; fvTouch(); fvMode("sel"); fvSelect(null,null,o.id);
}
function fvPlaceObj(p,sx,sy){
  var t=fvT(fv.objType),f=fv.f,o;
  if(t.sym){
    o={id:f.oid++,type:fv.objType,x:p.x,y:p.y,rot:0,z:t.z,w:t.w||0,d:t.d||0,h:0,lock:false};
    if(t.mount==="wall"){
      var hw=fvWallAt(sx,sy,34,true);
      if(hw){ var a=fvN(hw.w.a),b=fvN(hw.w.b),L=fvLen(hw.w),ux=(b.x-a.x)/L,uy=(b.y-a.y)/L,nx=-uy,ny=ux,isg=fvWallInner(hw.w),mx=nx*isg,my=ny*isg,q={x:a.x+ux*hw.t*L,y:a.y+uy*hw.t*L},tt=hw.w.t||0,fo=tt?(((hw.w.ref||"i")==="i"?0:hw.w.ref==="o"?isg*tt:isg*tt/2)):0;
        o.x=q.x+nx*fo; o.y=q.y+ny*fo; o.rot=Math.atan2(-mx,my)*180/Math.PI; if(t.w&&o.rot!=null) o.rot=Math.round(o.rot*10)/10 }
    }
    fvDefData(o); fvPush(); f.objs.push(o); fvTouch(); fvMode("sel"); fvSelect(null,null,o.id); return;
  }
  if(t.wall){
    var hit=fvWallAt(sx,sy,26,true); if(!hit){fvMsg("Tippe auf eine Wand, an der das Objekt sitzen soll.","bad");return}
    if(hit.w.arc){ if(window.zxArcBlock) zxArcBlock(); return }
    var L=fvLen(hit.w),bw=Math.min(t.w,L),pos=Math.max(0,Math.min(L-bw,hit.t*L-bw/2));
    fvPush(); o={id:f.oid++,type:fv.objType,wall:hit.w.id,pos:pos,w:bw,h:t.h,sill:t.sill||0,d:t.d||0,lock:false};
  }else{
    fvPush(); o={id:f.oid++,type:fv.objType,x:p.x,y:p.y,w:t.w,d:t.d,h:t.h,rot:0,lock:false};
    if(t.lib) o.dev={n:t.n,c:t.c,rec:t.rec||0,mf:t.mf,src:t.src};
    if(t.z!=null) o.z=t.z;
    if(t.mb){ var hw2=fvWallAt(sx,sy,44,true); if(hw2){ var a2=fvN(hw2.w.a),b2=fvN(hw2.w.b),L3=fvLen(hw2.w),ux=(b2.x-a2.x)/L3,uy=(b2.y-a2.y)/L3,sg=fvWallInner(hw2.w)||1,nx=-uy*sg,ny=ux*sg,tw=hw2.w.t||0,rf=hw2.w.ref||"i",off=tw?(rf==="i"?0:rf==="o"?tw:tw/2):0,dd=(t.d||0)/2,qx=a2.x+ux*hw2.t*L3,qy=a2.y+uy*hw2.t*L3;
      o.x=qx+nx*(off+dd); o.y=qy+ny*(off+dd); o.rot=Math.round(Math.atan2(-nx,ny)*1800/Math.PI)/10 } }
  }
  fvDefData(o); f.objs.push(o); fvTouch(); fvMode("sel"); fvSelect(null,null,o.id);
}
function fvObjApply(){
  var o=fvO(fv.selO); if(!o) return; try{ fvObjApply2(o) }catch(er){ fvMsg("Bitte gültige Abstände eingeben.","bad") }
}
function fvObjApply2(o){ if(o.lock){fvMsg("Gesperrt. Zum Ändern erst entsperren.","bad");return}
  var t=fvT(o.type),v={};
  function get(id,lo,hi,key){var e=$(id); if(!e) return; var n=num(e.value); if(n===null||n<lo||n>hi) throw id; v[key]=n}
  try{ get("fvOz",0,20000,"z"); get("fvOw",10,20000,"w"); get("fvOh",10,20000,"h"); get("fvOs",0,20000,"sill"); get("fvOd",10,20000,"d"); get("fvOp",0,1000000,"pos"); get("fvOq",0,1000000,"q"); get("fvOr",-360,360,"rot") }
  catch(e){fvMsg("Bitte gültige Werte eingeben (Maße 10 bis 20000 mm).","bad");return}
  if(t.wall&&v.q!=null){ var g0=fvObjGeo(o),w0=v.w!=null?v.w:o.w,q0=Math.max(0,g0.L-o.pos-o.w); if(Math.abs(v.q-q0)>0.5&&!(v.pos!=null&&Math.abs(v.pos-o.pos)>0.5)) v.pos=g0.L-w0-v.q; delete v.q }
  if(t.wall){ var g=fvObjGeo(o),pos=v.pos!=null?v.pos:o.pos,w=v.w!=null?v.w:o.w; if(pos+w>g.L+0.5){fvMsg("Das passt nicht auf die Wand (Wandlänge "+fvFmt(g.L)+" mm, Abstand + Breite = "+fvFmt(pos+w)+" mm).","bad");return} }
  var mvx=null,mvy=null;
  if(!t.wall&&!(t.sym&&t.mount==="wall")){ FV_WD.forEach(function(d){ var e=$("fvW"+d[0]); if(!e||e.disabled||e.value.trim()==="") return; var nv=num(e.value); if(nv===null||nv<0||nv>200000){ throw 0 } var cur=fvWallDist(o,d[2],d[3]); if(cur===null||Math.abs(cur-nv)<0.5) return;
      if(d[2]!==0&&mvx===null) mvx=o.x+d[2]*(cur-nv); if(d[3]!==0&&mvy===null) mvy=o.y+d[3]*(cur-nv) }) }
  fvPush(); if(mvx!==null) o.x=mvx; if(mvy!==null) o.y=mvy; Object.keys(v).forEach(function(k){o[k]=v[k]}); if($("fvOn")) o.name=$("fvOn").value.trim().slice(0,30);
  if($("fvOart")){ o.art=$("fvOart").value.trim().slice(0,40); o.mf=$("fvOmf").value.trim().slice(0,40); var qn=parseInt($("fvOqty").value,10); o.q=qn>=1&&qn<=9999?qn:1; o.bm=$("fvObm").value.trim().slice(0,80) } if(t.round) o.d=o.w; fvTouch(); fvRenderPanel(); fvDraw(); fvMsg("Übernommen.","ok");
}
function fvRoomOk(){
  var r=fvRooms().filter(function(x){return x.key===fv.selR})[0]; if(!r) return;
  var a=$("fvRh1").value.trim(),b=$("fvRh2").value.trim(),h1=a?num(a):0,h2=b?num(b):0;
  if(h1===null||h2===null||h1<0||h2<0||h1>20000||h2>20000){fvMsg("Bitte Höhen von 0 bis 20000 mm eingeben.","bad");return}
  if(h2&&!h1){fvMsg("Bitte zuerst die Höhe OKFF bis UK abgehängte Decke eintragen.","bad");return}
  fvPush(); var old0=fv.f.rooms[r.key]||{}; fv.f.rooms[r.key]={name:$("fvRn").value.trim().slice(0,40),h1:h1,h2:h2,dx:old0.dx,dy:old0.dy,ab:old0.ab,ds:old0.ds}; fvTouch(); fvRenderPanel(); fvDraw(); fvMsg("Übernommen.","ok");
}
function fvMoveEv(e){
  var c=fv.ptr[e.pointerId], p=fvPos(e);
  if(!c){ if(fv.mode==="draw"){ fv.mouse=fvWorld(p.x,p.y); fvDraw() } return }
  c.mx=Math.max(c.mx,Math.hypot(p.x-c.x,p.y-c.y)); var ids=Object.keys(fv.ptr);
  if(ids.length>=2&&fv.pinch){
    fv.ptr[e.pointerId].x=p.x; fv.ptr[e.pointerId].y=p.y;
    var a=fv.ptr[ids[0]],b=fv.ptr[ids[1]],d=Math.hypot(a.x-b.x,a.y-b.y)||1,cx=(a.x+b.x)/2,cy=(a.y+b.y)/2;
    fv.tx+=cx-fv.pinch.cx; fv.ty+=cy-fv.pinch.cy; fvZoomAt(d/fv.pinch.d,cx,cy); fv.pinch={d:d,cx:cx,cy:cy}; return;
  }
  c.x0=c.x0==null?c.x:c.x0;
  if(fv.shDraw){ var sd=fv.shDraw; if(sd.kind&&sd.kind!=="free"){ var cw=fvWorld(p.x,p.y); sd.pts=fvShapePts(sd.kind,sd.a,{x:Math.round(cw.x/10)*10,y:Math.round(cw.y/10)*10}); fvDraw() } else if(Math.hypot(p.x-sd.last.x,p.y-sd.last.y)>=7){ sd.pts.push(fvWorld(p.x,p.y)); sd.last={x:p.x,y:p.y}; fvDraw() } return }
  if(fv.mvDrag){
    var wq=fvWorld(p.x,p.y); if(!fv.mvDrag.snap){ if(Math.hypot(p.x-fv.mvDrag.x,p.y-fv.mvDrag.y)<4) return; fv.mvDrag.snap=true; fvPush() }
    fvMovePlan(wq.x-fv.mvDrag.wx,wq.y-fv.mvDrag.wy,fv.mvWhat); fv.mvDrag.wx=wq.x; fv.mvDrag.wy=wq.y; fvDraw(); return;
  }
  if(fv.drag){
    var wp=fvWorld(p.x,p.y); if(!fv.drag.moved){ if(Math.hypot(p.x-fv.drag.x,p.y-fv.drag.y)<5) return; fv.drag.moved=true; fv.drag.snap=fvSnapshot() }
    if(fv.drag.zx){ zxDrag(fv.drag.zx,wp.x-fv.drag.wx,wp.y-fv.drag.wy); fv.drag.wx=wp.x; fv.drag.wy=wp.y; fvDraw(); return }
    if(fv.drag.sheet){ blDrag(fv.drag.sheet,wp.x-fv.drag.wx,wp.y-fv.drag.wy); fv.drag.wx=wp.x; fv.drag.wy=wp.y; fvDraw(); return }
    if(fv.drag.stamp!=null){ var rk=fv.f.rooms[fv.drag.stamp]||(fv.f.rooms[fv.drag.stamp]={name:"",h1:0,h2:0}); rk.dx=(rk.dx||0)+(wp.x-fv.drag.wx); rk.dy=(rk.dy||0)+(wp.y-fv.drag.wy); fv.drag.wx=wp.x; fv.drag.wy=wp.y; fvDraw(); return }
    if(fv.drag.shape!=null){ var sq2=(fv.f.shapes||[]).filter(function(q){return q.id===fv.drag.shape})[0]; if(sq2){ var ddx=wp.x-fv.drag.wx,ddy=wp.y-fv.drag.wy; sq2.pts.forEach(function(q){q.x+=ddx;q.y+=ddy}) } fv.drag.wx=wp.x; fv.drag.wy=wp.y; fvDraw(); return }
    if(fv.drag.pin!=null){ var pq=fv.f.pins.filter(function(q){return q.id===fv.drag.pin})[0]; if(pq){pq.x=wp.x;pq.y=wp.y} fvDraw(); return }
    if(fv.drag.obj!=null){
      var ob=fvO(fv.drag.obj),gk=fvT(ob.type).wall?fvObjGeo(ob):null;
      if(gk){ ob.pos=Math.max(0,Math.min(gk.L-ob.w,((wp.x-gk.a.x)*gk.ux+(wp.y-gk.a.y)*gk.uy)-fv.drag.grab)) } else { ob.x=wp.x-fv.drag.grab.dx; ob.y=wp.y-fv.drag.grab.dy }
      fvDraw(); return;
    }
    var n=fvN(fv.drag.id),ox=n.x,oy=n.y;
    if(!fvMove(n.id,wp.x,wp.y)){ fv.drag.blocked=true; fvMsg("Gesperrtes Maß: der Punkt lässt sich so nicht verschieben.","bad") } else { fv.drag.blocked=false; fvMsg("") }
    fvDraw(); return;
  }
  if(fv.pan){ fv.tx=fv.pan.tx+p.x-fv.pan.x; fv.ty=fv.pan.ty+p.y-fv.pan.y; fvDraw(); return }
  if(fv.mode==="draw"||fv.mode==="cal"){ fv.mouse=fvWorld(p.x,p.y); fvDraw() }
}
function fvUp(e){
  var c=fv.ptr[e.pointerId]; if(!c) return; var p=fvPos(e); delete fv.ptr[e.pointerId];
  var left=Object.keys(fv.ptr).length; if(left<2) fv.pinch=null;
  if(fv.hadPinch){ if(!left) fv.hadPinch=false; return }
  if(fv.shDraw){ var sd2=fv.shDraw; fv.shDraw=null; var pts=sd2.pts,kd=sd2.kind||"free",tl=0,ii; for(ii=1;ii<pts.length;ii++) tl+=Math.hypot(pts[ii].x-pts[ii-1].x,pts[ii].y-pts[ii-1].y); var okk=kd==="free"?(pts.length>=2&&tl*fv.s>=24):(pts.length>=2&&(kd==="line"?tl:fvShapeSize({kind:kd,pts:pts,id:0}).w)*fv.s>=14);
    if(okk){ fvPush(); fv.f.shapes=fv.f.shapes||[]; fv.f.shid=fv.f.shid||1; var nsh={id:fv.f.shid++,pts:pts,label:fv.shFbh?"Fußbodenheizung":"",kind:kd}; if(fv.shFbh) nsh.fbh=1; fv.f.shapes.push(nsh); fvTouch(); fvMode("sel"); fvSelect(null,null,null,null); fv.selS=nsh.id; fvRenderPanel(); fvDraw(); setTimeout(function(){var el=$("fvShL"); if(el) el.focus()},50) } else fvDraw(); return }
  if(fv.mvDrag){ var md=fv.mvDrag; fv.mvDrag=null; if(md.snap){ fvTouch(); fvRenderPanel() } return }
  if(fv.drag){
    var d=fv.drag; fv.drag=null;
    if(d.moved){ fv.undo.push(d.snap); fv.redo=[]; if(fv.undo.length>60) fv.undo.shift(); fvTouch(); fvRenderPanel() }
    fvDraw(); return;
  }
  if(fv.pan){ var empty=fv.pan.empty; fv.pan=null; if(empty&&c.mx<5&&fv.mode==="sel"){ var rm=fvRoomAt(fvWorld(p.x,p.y)); fvSelect(null,null,null,rm?rm.key:null) } return }
  if(c.mx>=0&&Object.keys(fv.ptr).length===0&&!fv.pinch){
    var w=fvWorld(p.x,p.y);
    if(fv.mode==="draw") fvPlacePoint(w,p.x,p.y);
    else if(fv.mode==="cal") fvCalPoint(w,p.x,p.y);
    else if(fv.mode==="obj") fvPlaceObj(w,p.x,p.y);
    else if(fv.mode==="top") fvTopPoint(w,p.x,p.y);
    else if(fv.mode==="pin"){ if(!fv.pinPh){fvMsg("Bitte zuerst ein Foto antippen.","bad")} else { fvPush(); fv.f.pins=fv.f.pins||[]; fv.f.pinid=(fv.f.pinid||1); fv.f.pins.push({id:fv.f.pinid++,pid:fv.pinPh,x:w.x,y:w.y}); fv.pinPh=null; fvTouch(); fvRenderPanel(); fvDraw(); fvMsg("Foto-Standort gesetzt.","ok") } }
  }
}

/* ---------- Export mit Legende ---------- */
function fvRenderExport(){
  if(window.blOn&&blOn()) return blRender();
  var f=fv.f,minx=1e9,miny=1e9,maxx=-1e9,maxy=-1e9;
  f.nodes.forEach(function(n){minx=Math.min(minx,n.x);maxx=Math.max(maxx,n.x);miny=Math.min(miny,n.y);maxy=Math.max(maxy,n.y)});
  (f.shapes||[]).forEach(function(sh){sh.pts.forEach(function(p){minx=Math.min(minx,p.x);maxx=Math.max(maxx,p.x);miny=Math.min(miny,p.y);maxy=Math.max(maxy,p.y)})});
  var r=fvBgRect(); if(r&&f.bg.cal){minx=Math.min(minx,r.x);maxx=Math.max(maxx,r.x+r.w);miny=Math.min(miny,r.y);maxy=Math.max(maxy,r.y+r.h)}
  if(minx>maxx) return null;
  var bw=Math.max(maxx-minx,500),bh=Math.max(maxy-miny,500),pw=1800,s=pw/bw; if(bh*s>1800) s=1800/bh;
  var tmax=0; f.walls.forEach(function(w){ if(!w.kind&&w.t) tmax=Math.max(tmax,w.t) });
  var m=70+Math.max(14,Math.round((bw*s+140)/70))*3+Math.round(tmax*s)+Math.round((bw*s+140)/70*7),W=Math.round(bw*s+2*m),H0=Math.round(bh*s+2*m),fs=Math.max(14,Math.round(W/70));
  var items=fvLegendItems(),tmp=document.createElement("canvas").getContext("2d"),legH=fs*1.7*(items.length+1)+fs*1.4+fs*3.6;
  var cv=document.createElement("canvas"); cv.width=W; cv.height=Math.round(H0+legH+fs*8); var x=cv.getContext("2d");
  x.fillStyle="#fff"; x.fillRect(0,0,cv.width,cv.height);
  x.save(); x.beginPath(); x.rect(0,0,W,H0); x.clip();
  var saved=fv.f.bg&&!fv.f.bg.cal; // nicht gesetzter Maßstab: Unterlage nicht in den Plan nehmen
  fvPaintPlan(x,{s:s,tx:m-minx*s,ty:m-miny*s},W,H0,{grid:false,nodes:true,fs:fs,lw:Math.max(3,Math.round(fs/4)),bgAlpha:saved?0:0.55,angles:fv.showAng,symStyle:fv.f.symStyle,hideLock:true,hideWl:!fv.f.exWl});
  x.restore();
  x.strokeStyle="#9db4d6"; x.lineWidth=2; x.strokeRect(1,1,W-2,H0-2);
  // Titelzeile
  var d=new Date(),ds=pad(d.getDate())+"."+pad(d.getMonth()+1)+"."+d.getFullYear();
  x.fillStyle="#14202b"; x.textAlign="left"; x.textBaseline="middle"; x.font="700 "+(fs*1.3)+"px system-ui,Arial,sans-serif";
  x.fillText("Grundriss: "+f.name,m*0.4,H0+fs*1.6);
  x.font="500 "+fs+"px system-ui,Arial,sans-serif"; x.fillText("Projekt: "+(S.project||"")+"  ·  Stand: "+ds+"  ·  Maße in mm  ·  BauLog "+VERSION,m*0.4,H0+fs*3.2);
  // Legende und Maßstabsbalken
  var ly=H0+fs*4.6,box=fvLegendBox(x,m*0.4,ly,items,fs,false,0);
  var bx=m*0.4+fs,by=ly+box.h+fs*2.4;
  x.strokeStyle="#14202b"; x.lineWidth=3; x.beginPath(); x.moveTo(bx,by); x.lineTo(bx+1000*s,by); x.moveTo(bx,by-fs*0.5); x.lineTo(bx,by+fs*0.5); x.moveTo(bx+1000*s,by-fs*0.5); x.lineTo(bx+1000*s,by+fs*0.5); x.stroke();
  x.fillStyle="#14202b"; x.font="600 "+fs+"px system-ui,Arial,sans-serif"; x.textAlign="left"; x.fillText("1 m",bx,by+fs*1.3);
  if(f.bg&&!f.bg.cal){x.fillStyle="#b00020"; x.fillText("Achtung: Maßstab der Unterlage nicht gesetzt, Unterlage nicht abgebildet.",bx,by+fs*2.8)}
  cv.sExp=s; return cv;
}
/* Grundriss ohne Unterlage als Bild (z. B. fürs Protokoll); verändert den geöffneten Editor nicht */
function fvRenderFloor(f){
  var keep=fv.f,keepImg=fv.img; fv.f=Object.assign({},f,{bg:null,sheet:null}); fv.img=null;
  try{ return fvRenderExport() }finally{ fv.f=keep; fv.img=keepImg }
}
function fvExportTeam(){
  var cv=fvRenderExport(); if(!cv){fvMsg("Es ist noch nichts gezeichnet.","bad");return}
  fvMsg("Speichere …");
  plAdd(fv.f.name+" (Grundriss)",cv).then(function(){fvMsg("Als Plan im Projekt gespeichert und wird in den Team-Ordner „Plaene“ hochgeladen. Pins und Fotos setzt du dort in „Pläne“.","ok")},function(e){fvMsg("Speichern fehlgeschlagen: "+(e&&e.message||e),"bad")});
}
/* Fotos zum Grundriss (Aufnahmestandorte F1, F2 …), die im PDF als Folgeseiten mitgedruckt werden können; Auswahl im Export-Fenster */
function fvPdfPhotoList(){ var f=fv.f; return (f&&f.pins||[]).map(function(pn,i){ return {pn:pn,n:i+1,ph:fvPhotoOf(pn)} }).filter(function(x){return x.ph}) }
function fvPdfPhotos(){
  var off=fv.pdfOff||[], sel=fvPdfPhotoList().filter(function(x){return off.indexOf(x.pn.id)<0});
  return Promise.all(sel.map(function(x){
    var bl=x.ph.annBlob||x.ph.blob; if(!bl) return null;
    return createImageBitmap(bl).then(function(bm){
      var k=Math.min(1,1800/Math.max(bm.width,bm.height)),c=document.createElement("canvas"); c.width=Math.max(1,Math.round(bm.width*k)); c.height=Math.max(1,Math.round(bm.height*k));
      var g=c.getContext("2d"); g.fillStyle="#fff"; g.fillRect(0,0,c.width,c.height); g.drawImage(bm,0,0,c.width,c.height); if(bm.close) bm.close();
      return new Promise(function(res){ c.toBlob(function(jb){ jb.arrayBuffer().then(function(buf){ res({w:c.width,h:c.height,jp:new Uint8Array(buf),cap:"Foto F"+x.n+" · "+(x.ph.base||"")}) }) },"image/jpeg",0.85) });
    }).catch(function(){return null});
  })).then(function(a){return a.filter(Boolean)});
}
function fvExportPdf(paper,cb){
  var cv=fvRenderExport(); if(!cv){fvMsg("Es ist noch nichts gezeichnet.","bad");return}
  var A=paper==="A3"?[842,1191]:[595,842],land=cv.width>cv.height,pw=land?A[1]:A[0],ph=land?A[0]:A[1],mg=28,head=44,aw=pw-2*mg,ah=ph-mg-head-mg;
  // Maßstab: kleinster Normmaßstab, bei dem das Bild auf die Seite passt (1 mm Plan = 1/N mm Papier)
  var ptPerMm=72/25.4,need=Math.max(cv.width/cv.sExp/(aw/ptPerMm),cv.height/cv.sExp/(ah/ptPerMm)),std=[10,20,25,30,40,50,75,100,125,150,200,250,300,400,500,750,1000,1500,2000],N=std.filter(function(n){return n>=need})[0]||Math.ceil(need/100)*100,want=$("fvPdfN")?+$("fvPdfN").value:0; if(want&&want>=need){ N=want } else if(want&&want<need){ fv.pdfNote="Maßstab 1:"+want+" passt nicht auf "+(paper==="A3"?"A3":"A4")+", es wurde 1:"+N+" genommen." } else fv.pdfNote="";
  var SHT=cv.sheet; if(SHT){ N=SHT.N; pw=SHT.wmm*ptPerMm; ph=SHT.hmm*ptPerMm; fv.pdfNote="" }
  var iw=SHT?pw:cv.width/cv.sExp/N*ptPerMm,ih=SHT?ph:cv.height/cv.sExp/N*ptPerMm;
  fvPdfPhotos().then(function(PP){ cv.toBlob(function(b){ b.arrayBuffer().then(function(buf){
    var jp=new Uint8Array(buf),objs=[],pos;
    function add(by){objs.push(by);return objs.length}
    function stream(d,data){return cat([u8(d.replace("LEN",String(data.length))+"\nstream\n"),data,u8("\nendstream")])}
    var title=(fv.f.name||"Grundriss")+" · "+(S.project||""),sub="Maßstab 1:"+N+" (bei Druck mit 100 % auf "+(paper==="A3"?"A3":"A4")+") · Maße in mm · "+new Date().toLocaleDateString("de-DE");
    var x0=SHT?0:(pw-iw)/2,y0=mg+(ah-ih)/2+0;
    var cs=(SHT?"":"BT /F2 13 Tf "+mg+" "+(ph-mg-12)+" Td ("+pdfText(title)+") Tj ET\nBT /F1 9 Tf "+mg+" "+(ph-mg-28)+" Td ("+pdfText(sub)+") Tj ET\n")+"q "+iw.toFixed(1)+" 0 0 "+ih.toFixed(1)+" "+x0.toFixed(1)+" "+(SHT?0:(ph-mg-head-ih)).toFixed(1)+" cm /Im1 Do Q\n";
    objs.push(null,null,null,null);
    var im=add(stream("<< /Type /XObject /Subtype /Image /Width "+cv.width+" /Height "+cv.height+" /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length LEN >>",jp));
    var c=add(stream("<< /Length LEN >>",u8(cs)));
    var p=add(u8("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 "+pw+" "+ph+"] /Contents "+c+" 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >> /XObject << /Im1 "+im+" 0 R >> >> >>"));
    var kids=[p];
    PP.forEach(function(q){
      var l2=q.w>q.h,pw2=l2?A[1]:A[0],ph2=l2?A[0]:A[1],bw=pw2-2*mg,bh=ph2-mg-head-mg,k=Math.min(bw/q.w,bh/q.h),w2=q.w*k,h2=q.h*k;
      var i2=add(stream("<< /Type /XObject /Subtype /Image /Width "+q.w+" /Height "+q.h+" /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length LEN >>",q.jp));
      var cs2="BT /F2 13 Tf "+mg+" "+(ph2-mg-12)+" Td ("+pdfText(q.cap)+") Tj ET\nBT /F1 9 Tf "+mg+" "+(ph2-mg-28)+" Td ("+pdfText((fv.f.name||"Grundriss")+" · "+(S.project||""))+") Tj ET\nq "+w2.toFixed(1)+" 0 0 "+h2.toFixed(1)+" "+((pw2-w2)/2).toFixed(1)+" "+(ph2-mg-head-h2).toFixed(1)+" cm /Im1 Do Q\n";
      var c2=add(stream("<< /Length LEN >>",u8(cs2)));
      kids.push(add(u8("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 "+pw2+" "+ph2+"] /Contents "+c2+" 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >> /XObject << /Im1 "+i2+" 0 R >> >> >>")));
    });
    objs[0]=u8("<< /Type /Catalog /Pages 2 0 R >>"); objs[1]=u8("<< /Type /Pages /Kids ["+kids.map(function(k){return k+" 0 R"}).join(" ")+"] /Count "+kids.length+" >>");
    objs[2]=u8("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"); objs[3]=u8("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
    var out=[u8("%PDF-1.4\n")],xr="xref\n0 "+(objs.length+1)+"\n0000000000 65535 f \n"; pos=9;
    objs.forEach(function(o,i){ var h=u8((i+1)+" 0 obj\n"),t=u8("\nendobj\n"); xr+=("0000000000"+pos).slice(-10)+" 00000 n \n"; out.push(h,o,t); pos+=h.length+o.length+t.length });
    out.push(u8(xr+"trailer\n<< /Size "+(objs.length+1)+" /Root 1 0 R >>\nstartxref\n"+pos+"\n%%EOF"));
    var blob=new Blob([cat(out)],{type:"application/pdf"}); fv.lastPdf=blob;
    if(cb){cb(blob,N);return}
    deliver(blob,safeName("Grundriss_"+fv.f.name)+".pdf","application/pdf"); fvMsg((fv.pdfNote?fv.pdfNote+" ":"")+"PDF "+(paper==="A3"?"A3":"A4")+" erstellt, Maßstab 1:"+N+(PP.length?" mit "+PP.length+" Foto"+(PP.length>1?"s":""):"")+".","ok");
  }) },"image/jpeg",0.92); });
}
function fvExportTeamFiles(){
  var f=fv.f,cfg=getCfg(); if(!f||!f.walls.length){fvMsg("Es ist noch nichts gezeichnet.","bad");return}
  if(!cfg||!cfg.url||!cfg.key){fvMsg("Bitte zuerst die Verbindung (Flow) einrichten.","bad");return}
  if(!online()){fvMsg("Offline. Bitte später erneut versuchen oder die Dateien laden.","bad");return}
  var d=new Date(),st=d.getFullYear()+"-"+pad(d.getMonth()+1,2)+"-"+pad(d.getDate(),2)+"_"+pad(d.getHours(),2)+pad(d.getMinutes(),2),base="Grundriss_"+safeName(f.name||"Grundriss")+"_"+st;
  fvMsg("Sende PDF und DXF ins Team …");
  fvExportPdf("A4",function(pdf,N){
    var dxf=new Blob([fvDxf()],{type:"application/dxf"});
    function send(blob,name){ return toB64(blob).then(function(b64){return sendFile(cfg,{project:projForFlow(f.project),location:"",filename:name,data:b64,area:PLAN_AREA})}) }
    send(pdf,base+".pdf").then(function(r1){ return send(dxf,base+".dxf").then(function(r2){return [r1,r2]}) }).then(function(r){
      var okc=r.filter(function(x){return x==="ok"||x==="dup"}).length;
      if(okc===2) fvMsg("PDF (A4, 1:"+N+") und DXF liegen in „Plaene“ im Team.","ok");
      else if(r.indexOf("bad")>=0) fvMsg("Der Flow lehnt PDF/DXF ab. Der Flow muss dafür erweitert werden (Anleitung: Abschnitt PDF/DXF). Bitte die Dateien stattdessen laden.","bad");
      else if(r.indexOf("nofolder")>=0) fvMsg("Projektordner oder „Plaene“ fehlt im Team.","bad");
      else if(r.indexOf("auth")>=0) fvMsg("Schlüssel abgelehnt (401).","bad");
      else fvMsg("Senden nicht möglich (Netz). Bitte später erneut versuchen.","bad");
    });
  });
}
function fvExportPng(){
  var cv=fvRenderExport(); if(!cv){fvMsg("Es ist noch nichts gezeichnet.","bad");return}
  cv.toBlob(function(b){var u=URL.createObjectURL(b),a=document.createElement("a");a.href=u;a.download=safeName("Grundriss_"+fv.f.name)+".png";document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(u)},4000);fvMsg("Bild geladen.","ok")},"image/png");
}

/* ---------- Sicherung der Grundrisse im Team (Ordner <Projekt>/Plaene) ---------- */
function fvDoc(f,rev){
  var c=JSON.parse(JSON.stringify(Object.assign({},f,{bg:f.bg?Object.assign({},f.bg,{blob:null}):null})));
  delete c.upVer; delete c.rev; delete c.upHash; delete c.baseS; var us=fvUsedUsym(f); if(Object.keys(us).length) c.usym=us; else delete c.usym;
  return {app:"BauLog "+VERSION,kind:"floor",rev:rev,saved:new Date().toISOString(),bgFile:f.bg?fvBgName(f):null,floor:c};
}
function fvBgName(f){return "Grundriss_"+f.id+"_bg"+(f.bgv||1)+".jpg"}
function fvContentHash(f){ var c=pmCore(f); PM_COLL.forEach(function(p){ delete c[p[1]] }); return shHash(JSON.stringify(c)) }
function fvSendJson(cfg,f,rev){
  var name="Grundriss_"+safeName(f.name||"Grundriss")+"_"+f.id+"_r"+rev+".json";
  return toB64(new Blob([JSON.stringify(fvDoc(f,rev))],{type:"application/json"})).then(function(d){return sendFile(cfg,{project:projForFlow(f.project),location:"",filename:name,data:d,area:PLAN_AREA})});
}
function fvUpOne(cfg,f){
  var v=f.ver||0, step=Promise.resolve("ok");
  if(f.bg&&f.bg.blob&&(f.bgUp||0)!==(f.bgv||1)){
    step=toB64(f.bg.blob).then(function(d){return sendFile(cfg,{project:projForFlow(f.project),location:"",filename:fvBgName(f),data:d,area:PLAN_AREA})}).then(function(r){ if(r==="ok"||r==="dup"){f.bgUp=f.bgv||1; return "ok"} return r });
  }
  return step.then(function(r){
    if(r!=="ok") return r;
    var tries=0, ch=fvContentHash(f), coreStr=JSON.stringify(pmCore(f));
    if(f.upHash===ch&&(f.rev||0)>0){ if((f.ver||0)===v) f.upVer=v; return "ok" }
    function go(){ var rev=(f.rev||0)+1; return fvSendJson(cfg,f,rev).then(function(x){
      if(x==="dup"&&tries++<20){ var r0=f.rev||0; return fvSyncDown(false).then(function(){ if((f.rev||0)===r0) f.rev=rev; if(fvContentHash(f)!==ch){ ch=fvContentHash(f); coreStr=JSON.stringify(pmCore(f)); v=f.ver||0 } return go() }) }
      if(x==="ok"||x==="dup"){ f.rev=rev; f.upHash=ch; f.baseS=coreStr; if((f.ver||0)===v) f.upVer=v; return "ok" }
      return x }) }
    return go();
  }).then(function(r){ return dbWriteS("floors",function(st){st.put(f)}).then(function(){return r},function(){return r}) });
}
function fvSyncUp(manual){
  var cfg0=getCfg(); if(!cfg0||!cfg0.url||!cfg0.key||!online()||fv.syncing) return fvSyncUp2(manual);
  return fvSyncDown(false).then(function(){ return fvSyncUp2(manual) });
}
function fvSyncUp2(manual){
  var cfg=getCfg(); if(!cfg||!cfg.url||!cfg.key){ if(manual) toast("Bitte zuerst die Verbindung (Flow) einrichten."); return Promise.resolve() }
  if(!online()){ if(manual) toast("Offline. Die Sicherung läuft, sobald du online bist."); return Promise.resolve() }
  if(fv.syncing) return Promise.resolve();
  var todo=(fv.list||[]).filter(function(f){return f.project===S.project&&(f.ver||0)>(f.upVer||0)});
  if(fv.f&&fv.f.project===S.project&&(fv.f.ver||0)>(fv.f.upVer||0)&&todo.indexOf(fv.f)<0) todo.push(fv.f);
  if(!todo.length){ if(manual) toast("Alle Grundrisse sind im Team gesichert."); return Promise.resolve() }
  fv.syncing=true; var ok=0,bad="";
  return todo.reduce(function(ch,f){ return ch.then(function(){ if(bad) return; return fvUpOne(cfg,f).then(function(r){ if(r==="ok") ok++; else bad=r }) }) },Promise.resolve()).then(function(){
    fv.syncing=false; fvList();
    if(bad==="nofolder") toast("Projektordner oder „Plaene“ fehlt im Team. Grundrisse nicht gesichert.");
    else if(bad==="auth") toast("Schlüssel abgelehnt. Grundrisse nicht gesichert.");
    else if(bad==="bad") toast("Der Flow hat die Grundriss-Datei abgelehnt (zu groß oder Flow nicht erweitert).");
    else if(manual) toast(ok+" Grundriss(e) im Team gesichert.");
  },function(){fv.syncing=false});
}
/* Auf diesem Gerät gelöschte Grundrisse (Kennung -> Projekt): der Abgleich lädt sie nicht wieder herunter. Im Team bleiben die Dateien liegen. */
function fvGone(){var m=store.get("bf_fldel",{}); return m&&typeof m==="object"?m:{}}
function fvGoneCount(){var m=fvGone(); return Object.keys(m).filter(function(k){return m[k]===S.project}).length}
function fvSyncDown(manual){
  if(!S.project) return Promise.resolve();
  if(!online()){ if(manual) toast("Offline."); return Promise.resolve() }
  if(manual) toast("Gleiche Grundrisse mit Teams ab …");
  var proj=S.project;
  return remCall({action:"files",project:projForFlow(proj),location:"",area:PLAN_AREA}).then(function(j){return (j&&j.files)||[]},function(e){ if(e.code===404) return []; throw e }).then(function(files){
    var docs={},bgs={};
    files.forEach(function(x){ var n=x.name||"",m=/^Grundriss_.*_([a-z0-9]{6})_r(\d+)\.json$/.exec(n);
      if(m){ var r=+m[2]; if(!docs[m[1]]||r>docs[m[1]].rev) docs[m[1]]={rev:r,name:n}; return }
      m=/^Grundriss_([a-z0-9]{6})_bg(\d+)\.(jpg|png)$/.exec(n); if(m) bgs[m[1]+"_"+m[2]]=n });
    var nNew=0,nUpd=0,nKon=0,nGone=0,gone=fvGone();
    return Object.keys(docs).reduce(function(ch,id){ return ch.then(function(){
      if(gone[id]){ nGone++; return }
      var loc=(fv.list||[]).filter(function(f){return f.id===id})[0], d=docs[id];
      if(loc&&d.rev<=(loc.rev||0)) return;
      var open=!!(fv.f&&fv.f.id===id);
      if(open&&(fv.drag||fv.pinch||fv.pan||fv.chain||pmEditing())) return;
      return plGetJson(proj,d.name).then(function(doc){
        var f=doc&&doc.floor; if(!f||!f.id||!Array.isArray(f.nodes)) return;
        fvRegUsym(f);
        function loadBg(t){ if(f.bg&&doc.bgFile){ return plGet(proj,doc.bgFile).then(function(b64){ var bin=atob(b64),a=new Uint8Array(bin.length); for(var i=0;i<bin.length;i++) a[i]=bin.charCodeAt(i); t.bg.blob=new Blob([a],{type:"image/jpeg"}); t.bgUp=t.bgv||1 },function(){ if(t.bg&&!t.bg.blob) t.bg=null }) } return Promise.resolve() }
        if(!loc){
          f.project=proj; f.rev=d.rev; f.upVer=f.ver||0; f.time=Date.now(); f.bgUp=f.bgv||1; f.baseS=JSON.stringify(pmCore(f)); f.upHash=fvContentHash(f);
          return loadBg(f).then(function(){ return dbWriteS("floors",function(st){st.put(f)}) }).then(function(){ fv.list=(fv.list||[]).filter(function(x){return x.id!==f.id}); fv.list.push(f); nNew++ });
        }
        /* vorhanden: Dreiwege-Abgleich (eigene Änderungen bleiben, fremde kommen dazu) */
        var t=open?fv.f:loc, unsynced=(t.ver||0)>(t.upVer||0), R=pmCore(f), Lc=pmCore(t), B=t.baseS?JSON.parse(t.baseS):(unsynced?R:Lc);
        var rh=fvContentHash(f), m=pmMerge3(B,Lc,R), oldBgv=t.bgv;
        pmApply(t,m.core); t.rev=d.rev; t.baseS=JSON.stringify(R); t.time=Date.now();
        var after=m.stat.bgFromR&&f.bg?loadBg(t):Promise.resolve();
        return after.then(function(){
          if(fvContentHash(t)===rh){ t.upVer=t.ver||0; t.upHash=rh } else { t.ver=(t.ver||0)+1 }
          if(unsynced&&(m.stat.fromR||m.stat.coll)) nKon++;
          return dbWriteS("floors",function(st){st.put(t)});
        }).then(function(){
          if(fv.list.indexOf(t)<0){ fv.list=fv.list.filter(function(x){return x.id!==t.id}); fv.list.push(t) }
          nUpd++;
          if(open&&fv.f===t){ fv.undo=[]; fv.redo=[]; if(fv.sel&&!fvW(fv.sel)) fv.sel=null; if(fv.selN&&!fvN(fv.selN)) fv.selN=null; if(fv.selO&&!fvO(fv.selO)) fv.selO=null; $("fvName").value=t.name;
            var p2=(m.stat.bgFromR||t.bgv!==oldBgv)?fvLoadBgImage():Promise.resolve(); p2.then(function(){ fvRenderPanel(); fvDraw() });
            if(m.stat.fromR||m.stat.coll||m.stat.del) toast("Änderungen vom anderen Gerät übernommen"+(m.stat.conf?" ("+m.stat.conf+" Widerspruch: deine Fassung bleibt)":"")+".") }
        });
      }) }) },Promise.resolve()).then(function(){ fvList(); if(manual) toast(nNew+" neu, "+nUpd+" aktualisiert"+(nKon?", "+nKon+" mit lokalen Änderungen zusammengeführt":"")+(nGone?", "+nGone+" hier gelöschte nicht wieder geladen":"")+".") });
  }).catch(function(e){ if(manual) toast("Abgleich fehlgeschlagen: "+(e&&e.message||e)) });
}

/* ---------- DXF-Export (AutoCAD R12, Millimeter, Y nach oben) ---------- */
/* Umlaute bleiben: CAD-Programme (AutoCAD, BricsCAD, DWG TrueView, LibreCAD) zeigen \U+00E4 als „ä“ an */
function fvDxfText(t){return String(t||"").replace(/[\r\n\t]+/g," ").replace(/[^\x20-\x7e]/g,function(c){ var h=c.charCodeAt(0).toString(16).toUpperCase(); while(h.length<4) h="0"+h; return "\\U+"+h })}
function fvDxf(){
  var f=fv.f,E=[],bb={x0:1e18,y0:1e18,x1:-1e18,y1:-1e18},L={WAND:7,RAUMLINIE:8,TUER:3,FENSTER:5,OBJEKT:2,MOEBEL:30,SYMBOL:1,LEITUNG:6,TEXT:7,MASS:8,FORM:6},used={};
  function n(v){return (Math.round(v*100)/100).toString()}
  function ext(x,y){ y=-y; if(x<bb.x0)bb.x0=x; if(x>bb.x1)bb.x1=x; if(y<bb.y0)bb.y0=y; if(y>bb.y1)bb.y1=y }
  function ln(l,x1,y1,x2,y2){used[l]=1; ext(x1,y1); ext(x2,y2); E.push("0\nLINE\n8\n"+l+"\n10\n"+n(x1)+"\n20\n"+n(-y1)+"\n30\n0\n11\n"+n(x2)+"\n21\n"+n(-y2)+"\n31\n0")}
  function ci(l,x,y,r){used[l]=1; ext(x-r,y-r); ext(x+r,y+r); E.push("0\nCIRCLE\n8\n"+l+"\n10\n"+n(x)+"\n20\n"+n(-y)+"\n30\n0\n40\n"+n(r))}
  function tx(l,x,y,h,t){ if(!t) return; used[l]=1; ext(x,y); ext(x+h*String(t).length*0.6,y+h); E.push("0\nTEXT\n8\n"+l+"\n10\n"+n(x)+"\n20\n"+n(-y)+"\n30\n0\n40\n"+n(h)+"\n1\n"+fvDxfText(t)+"\n72\n1\n11\n"+n(x)+"\n21\n"+n(-y)+"\n31\n0") }
  function poly(l,pts,close){ for(var i=0;i<pts.length-(close?0:1);i++){var a=pts[i],b=pts[(i+1)%pts.length]; ln(l,a.x,a.y,b.x,b.y)} }
  function rect(l,cx,cy,w,d,rot){ var r=(rot||0)*Math.PI/180,c=Math.cos(r),s=Math.sin(r); poly(l,[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]].map(function(q){return {x:cx+q[0]*c-q[1]*s,y:cy+q[0]*s+q[1]*c}}),true) }
  var rooms=null; try{rooms=fvRooms()}catch(e){}
  f.walls.forEach(function(w){
    var a=fvN(w.a),b=fvN(w.b); if(!a||!b) return;
    if(w.kind){ ln("LEITUNG",a.x,a.y,b.x,b.y); return }
    if(w.arc&&window.zxArcPts){ var ap=zxArcPts(w,24); for(var ai=0;ai<ap.length-1;ai++) ln("WAND",ap[ai].x,ap[ai].y,ap[ai+1].x,ap[ai+1].y); return }
    var Ln=Math.hypot(b.x-a.x,b.y-a.y)||1,ux=(b.x-a.x)/Ln,uy=(b.y-a.y)/Ln,sg=fvWallInner(w,rooms)||1,ix=-uy*sg,iy=ux*sg,t=w.t||0,rf=w.ref||"i";
    ln("RAUMLINIE",a.x,a.y,b.x,b.y);
    if(t){ var lo=rf==="i"?-t:rf==="o"?0:-t/2,hi=rf==="i"?0:rf==="o"?t:t/2;
      var P1={x:a.x+ix*lo,y:a.y+iy*lo},P2={x:b.x+ix*lo,y:b.y+iy*lo},P3={x:b.x+ix*hi,y:b.y+iy*hi},P4={x:a.x+ix*hi,y:a.y+iy*hi}; poly("WAND",[P1,P2,P3,P4],true);
      w._dx={lo:lo,hi:hi,ix:ix,iy:iy,ux:ux,uy:uy} } else w._dx={lo:0,hi:0,ix:ix,iy:iy,ux:ux,uy:uy};
    if(!w.hd) tx("MASS",(a.x+b.x)/2-ix*(Math.abs(w._dx.lo)+120),(a.y+b.y)/2-iy*(Math.abs(w._dx.lo)+120),90,fvFmt(Ln)+(t?"  d "+fvFmt(t):""));
  });
  (f.objs||[]).forEach(function(o){
    var tp=fvT(o.type); if(!tp||!fvObjShown(o,f)) return;
    if(tp.wall){ var w=fvW(o.wall),g=fvObjGeo(o); if(!w||!g||!w._dx) return; var d=w._dx,p0=o.pos,p1=o.pos+o.w,lay=o.type==="window"?"FENSTER":o.type==="door"?"TUER":"OBJEKT";
      var q=function(u,v){return {x:g.a.x+d.ux*u+d.ix*v,y:g.a.y+d.uy*u+d.iy*v}};
      poly(lay,[q(p0,d.lo),q(p1,d.lo),q(p1,d.hi),q(p0,d.hi)],true); if(o.type==="window") ln(lay,q(p0,(d.lo+d.hi)/2).x,q(p0,(d.lo+d.hi)/2).y,q(p1,(d.lo+d.hi)/2).x,q(p1,(d.lo+d.hi)/2).y);
      var c=q((p0+p1)/2,d.hi+110); tx("TEXT",c.x,c.y,80,fvObjLabel(o)); return }
    if(tp.sym){ ci("SYMBOL",o.x,o.y,90); tx("TEXT",o.x,o.y+150,70,fvObjLabel(o)); return }
    var lay=tp.mb?"MOEBEL":"OBJEKT";
    if(tp.round) ci(lay,o.x,o.y,o.w/2); else rect(lay,o.x,o.y,o.w,o.d||o.w,o.rot);
    tx("TEXT",o.x,o.y,Math.max(50,Math.min(90,o.w/6)),(o.name?o.name+" ":"")+(tp.c||"")+" "+fvFmt(o.w)+"x"+fvFmt(o.d||o.w));
  });
  (f.texts||[]).forEach(function(q){ String(q.t||"").split("\n").forEach(function(l,i){ tx("TEXT",q.x,q.y+q.sz*1.25*i,q.sz,l) }) });
  (f.shapes||[]).forEach(function(sh){ poly("FORM",sh.pts,sh.pts.length>2); var b=fvShapeBox(sh); tx("TEXT",b.cx,b.cy,90,sh.label) });
  (rooms||[]).forEach(function(r){ var rd=(f.rooms||{})[r.key]||{}; tx("TEXT",r.cx+(rd.dx||0),r.cy+(rd.dy||0),120,(rd.name||"Raum")+"  "+fvNum(r.area,1)+" m2") });
  f.walls.forEach(function(w){delete w._dx});
  if(bb.x0>bb.x1){ bb.x0=0; bb.y0=0; bb.x1=1000; bb.y1=1000 }
  var cx=(bb.x0+bb.x1)/2,cy=(bb.y0+bb.y1)/2,hh=Math.max(bb.y1-bb.y0,(bb.x1-bb.x0)/1.5,100)*1.15,ky=Object.keys(used);
  /* Vollständiges R12-DXF: Ausdehnung, Ansicht, Textstil, Ebenen, leerer Blockbereich (damit auch strenge CAD-Programme die Zeichnung sofort zeigen) */
  var hd="0\nSECTION\n2\nHEADER\n9\n$ACADVER\n1\nAC1009\n9\n$INSBASE\n10\n0.0\n20\n0.0\n30\n0.0\n9\n$EXTMIN\n10\n"+n(bb.x0)+"\n20\n"+n(bb.y0)+"\n30\n0.0\n9\n$EXTMAX\n10\n"+n(bb.x1)+"\n20\n"+n(bb.y1)+"\n30\n0.0\n9\n$LIMMIN\n10\n"+n(bb.x0)+"\n20\n"+n(bb.y0)+"\n9\n$LIMMAX\n10\n"+n(bb.x1)+"\n20\n"+n(bb.y1)+"\n9\n$LTSCALE\n40\n1.0\n9\n$INSUNITS\n70\n4\n9\n$MEASUREMENT\n70\n1\n0\nENDSEC\n";
  var tb="0\nSECTION\n2\nTABLES\n"+
   "0\nTABLE\n2\nVPORT\n70\n1\n0\nVPORT\n2\n*ACTIVE\n70\n0\n10\n0.0\n20\n0.0\n11\n1.0\n21\n1.0\n12\n"+n(cx)+"\n22\n"+n(cy)+"\n13\n0.0\n23\n0.0\n14\n10.0\n24\n10.0\n15\n0.0\n25\n0.0\n16\n0.0\n26\n0.0\n36\n1.0\n17\n0.0\n27\n0.0\n37\n0.0\n40\n"+n(hh)+"\n41\n1.5\n42\n50.0\n43\n0.0\n44\n0.0\n50\n0.0\n51\n0.0\n71\n0\n72\n100\n73\n1\n74\n3\n75\n0\n76\n0\n77\n0\n78\n0\n0\nENDTAB\n"+
   "0\nTABLE\n2\nLTYPE\n70\n1\n0\nLTYPE\n2\nCONTINUOUS\n70\n0\n3\nSolid line\n72\n65\n73\n0\n40\n0.0\n0\nENDTAB\n"+
   "0\nTABLE\n2\nLAYER\n70\n"+(ky.length+1)+"\n0\nLAYER\n2\n0\n70\n0\n62\n7\n6\nCONTINUOUS";
  ky.forEach(function(k){ tb+="\n0\nLAYER\n2\n"+k+"\n70\n0\n62\n"+L[k]+"\n6\nCONTINUOUS" });
  tb+="\n0\nENDTAB\n0\nTABLE\n2\nSTYLE\n70\n1\n0\nSTYLE\n2\nSTANDARD\n70\n0\n40\n0.0\n41\n1.0\n50\n0.0\n71\n0\n42\n2.5\n3\ntxt\n4\n\n0\nENDTAB\n0\nENDSEC\n";
  var out=hd+tb+"0\nSECTION\n2\nBLOCKS\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n"+E.join("\n")+"\n0\nENDSEC\n0\nEOF\n";
  return out.replace(/\n/g,"\r\n");
}
function fvExportDxf(){
  var f=fv.f; if(!f||!f.walls.length){fvMsg("Es ist noch nichts gezeichnet.","bad");return}
  var b=new Blob([fvDxf()],{type:"application/dxf"}),u=URL.createObjectURL(b),a=document.createElement("a"); a.href=u; a.download=safeName("Grundriss_"+f.name)+".dxf"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function(){URL.revokeObjectURL(u)},4000);
  fvMsg("DXF geladen (Millimeter, Ebenen: Wand, Raumlinie, Tür, Fenster, Möbel, Symbole, Maße, Text). Die Unterlage ist nicht enthalten.","ok");
}

/* ---------- Liste und Öffnen ---------- */
function fvList(){
  if($("floors").hidden) return;
  $("flTitle").textContent="Grundrisse · "+S.project;
  var l=fv.list.filter(function(f){return f.project===S.project}).sort(function(a,b){return b.time-a.time});
  $("flList").innerHTML=l.length?l.map(function(f){
    var ar=0; var keep=fv.f; fv.f=f; try{fvRooms().forEach(function(r){ar+=r.area})}catch(e){} fv.f=keep;
    return '<button type="button" class="nitem" data-id="'+f.id+'"><span style="flex:1;min-width:0"><div class="t">'+esc(f.name)+'</div><div class="s">'+f.walls.length+' Wände · '+f.walls.filter(function(w){return w.lock}).length+' gesperrt'+(ar?' · '+fvNum(ar,1)+' m²':'')+' · '+new Date(f.time).toLocaleDateString("de-DE")+(f.ver>(f.upVer||0)?' · nicht im Team gesichert':' · im Team gesichert')+'</div></span></button>';
  }).join(""):'<div class="empty">Noch kein Grundriss in diesem Projekt. Tippe auf „+ Grundriss“.</div>';
  var ng=fvGoneCount(); $("flGone").hidden=!ng;
  if(ng) $("flGone").innerHTML='<span>'+ng+' hier gelöschte'+(ng===1?'r Grundriss wird':' Grundrisse werden')+' beim Abgleich nicht wieder geladen (im Team bleiben die Dateien).</span> <button type="button" class="small" id="flRestore">Wieder zulassen</button>';
}
function fvOpenList(){
  if(!S.project){toast("Bitte zuerst ein Projekt wählen.");return}
  $("floors").hidden=false;
  openDB().then(function(){return dbAllS("floors")}).then(function(l){fv.list=l;fvList(); fvSyncDown(false).then(function(){fvSyncUp()})}).catch(function(){fv.list=[];fvList();toast("Grundrisse konnten nicht gelesen werden.")});
}
function fvNewFloor(){
  var n=fv.list.filter(function(f){return f.project===S.project}).length+1;
  var f={id:plNewId(),project:S.project,name:"Grundriss "+n,time:Date.now(),ver:1,nodes:[],walls:[],nid:1,wid:1,bg:null,objs:[],oid:1,rooms:{}};
  fv.list.push(f); return dbWriteS("floors",function(st){st.put(f)}).then(function(){fvView(f)});
}
function fvView(f){
  fvRegUsym(f); (f.objs||[]).forEach(function(o){ if(o.dev&&!FV_OT[o.type]) FV_OT[o.type]={n:o.dev.n,c:o.dev.c,w:o.w,d:o.d,h:o.h||2000,fx:"devl",lib:true,rec:o.dev.rec,mf:o.dev.mf,src:o.dev.src} });
  f.objs=f.objs||[]; f.oid=f.oid||1; f.rooms=f.rooms||{}; fv.f=f; fv.mode="sel"; fv.sel=null; fv.selN=null; fv.selO=null; fv.selR=null; fv.chain=null; fv.cal=null; fv.panel=""; fv.undo=[]; fv.redo=[]; fv.ptr={}; fv.drag=null; fv.pan=null; fv.pinch=null; fv.mouse=null;
  $("fvName").value=f.name; $("floors").hidden=true; $("floorView").hidden=false;
  fvLoadBgImage().then(function(){ fvRenderPanel(); fvFit() });
}
function fvBack(){
  return fvSaveNow().then(function(){ setTimeout(fvSyncUp,300); $("floorView").hidden=true; if(fv.imgUrl){URL.revokeObjectURL(fv.imgUrl);fv.imgUrl=null} fv.img=null; fv.f=null; $("floors").hidden=false; return dbAllS("floors") }).then(function(l){fv.list=l;fvList()}).catch(function(){});
}
function fvDupFloor(){
  var f=fv.f; if(!f) return;
  fvSaveNow().then(function(){
    var cp=Object.assign({},f); ["nodes","walls","objs","rooms","pins","shapes","stamps","hcat","dc","sheet","texts","guides","mk"].forEach(function(k){ if(f[k]!==undefined) cp[k]=JSON.parse(JSON.stringify(f[k])) });
    if(f.bg) cp.bg=Object.assign({},f.bg); if(f.legend!==undefined) cp.legend=f.legend;
    var base=f.name.replace(/ \(Variante \d+\)$/,""),n=2,names=fv.list.filter(function(q){return q.project===f.project}).map(function(q){return q.name});
    while(names.indexOf(base+" (Variante "+n+")")>=0) n++;
    cp.id=plNewId(); cp.name=base+" (Variante "+n+")"; cp.time=Date.now(); cp.ver=1; ["rev","synced","upVer","upHash","baseS","bgUp"].forEach(function(k){delete cp[k]});
    fv.list.push(cp); return dbWriteS("floors",function(st){st.put(cp)}).then(function(){ fvView(cp); toast("Kopie angelegt: "+cp.name+". Das Original bleibt unverändert.") });
  });
}
function fvDeleteFloor(){
  var f=fv.f; if(!f) return;
  if(Date.now()-fv.delArm>4000){ fv.delArm=Date.now(); $("fvDelB").textContent="Wirklich löschen?"; setTimeout(function(){$("fvDelB").textContent="Löschen"},4200); return }
  fv.delArm=0; $("fvDelB").textContent="Löschen"; clearTimeout(fv.saveT);
  var gm=fvGone(); gm[f.id]=f.project; store.set("bf_fldel",gm);
  dbWriteS("floors",function(st){st.delete(f.id)}).then(function(){fv.list=fv.list.filter(function(x){return x.id!==f.id}); fv.f=null; $("floorView").hidden=true; $("floors").hidden=false; fvList()});
}

/* ---------- Ereignisse ---------- */
$("floorBtn").addEventListener("click",fvOpenList);
$("flClose").addEventListener("click",function(){$("floors").hidden=true});
$("flNew").addEventListener("click",fvNewFloor);
$("fvDupB").addEventListener("click",fvDupFloor);
$("flGone").addEventListener("click",function(e){
  if(!e.target.closest("#flRestore")) return;
  var m=fvGone(); Object.keys(m).forEach(function(k){ if(m[k]===S.project) delete m[k] }); store.set("bf_fldel",m); fvList();
  fvSyncDown(true).then(function(){return fvSyncUp(false)});
});
$("flSync").addEventListener("click",function(){fvSyncDown(true).then(function(){return fvSyncUp(true)})});
window.addEventListener("online",function(){setTimeout(fvSyncUp,1500)});
document.addEventListener("visibilitychange",function(){ if(document.hidden&&fv.f){ fvSaveNow().then(function(){fvSyncUp()}) } });
$("flList").addEventListener("click",function(e){var b=e.target.closest(".nitem"); if(!b) return; var f=fv.list.filter(function(x){return x.id===b.getAttribute("data-id")})[0]; if(f) fvView(f)});
$("fvBack").addEventListener("click",fvBack);
$("fvName").addEventListener("input",function(){ if(!fv.f) return; fv.f.name=$("fvName").value.slice(0,60)||"Grundriss"; fvTouch() });
$("fvSel").addEventListener("click",function(){fvMode("sel")});
$("fvDrawB").addEventListener("click",function(){fvMode("draw")});
$("fvCalB").addEventListener("click",function(){ if(!fv.f.bg){toast("Zuerst eine Unterlage (Bild oder PDF) laden.");fv.panel="bg";fvRenderPanel();return} fvMode("cal") });
$("fvMeasB").addEventListener("click",function(){ if(!fv.f.bg){toast("Zuerst eine Unterlage (Bild oder PDF) laden.");fv.panel="bg";fvRenderPanel();return} fvMode("cal"); fv.cal={kind:"meas"}; fvRenderPanel() });
$("fvObjB").addEventListener("click",function(){fvMode("obj")});
$("fvMvB").addEventListener("click",function(){fvMode("mv")});
$("fvShB").addEventListener("click",function(){fvMode("shape")});
$("fvListB").addEventListener("click",function(){fvMode("sel"); fv.panel="list"; fvRenderPanel()});
$("fvRoomB").addEventListener("click",function(){fvMode("sel"); fv.panel="rect"; fvRenderPanel()});
$("fvDimB").addEventListener("click",function(){fvMode("sel"); fv.panel="dims"; fvRenderPanel()});
$("fvPinB").addEventListener("click",function(){fv.pinPh=null;fvMode("pin")});
function fvPinTake(files){
  if(!files||!files.length) return; var before={}; (S.photos||[]).forEach(function(p){before[p.id]=1});
  fvMsg("Foto wird gespeichert …");
  var r=addFiles(files,"",{loc:S.loc});
  Promise.resolve(r).then(function(){
    var nw=(S.photos||[]).filter(function(p){return !before[p.id]&&p.project===S.project}).sort(function(a,b){return b.time-a.time})[0];
    if(nw){ fv.pinPh=nw.id; fv.mode="pin"; fvRenderPanel(); fvDraw(); fvMsg("Foto gespeichert. Jetzt in den Plan tippen, von wo aus es aufgenommen wurde.","ok") }
    else fvMsg("Das Foto konnte nicht gelesen werden.","bad");
  });
}
$("fvCam").addEventListener("change",function(e){var f=e.target.files; fvPinTake(f); e.target.value=""});
$("fvLib").addEventListener("change",function(e){var f=e.target.files; fvPinTake(f); e.target.value=""});
$("fvAngB").addEventListener("click",function(){fv.showAng=!fv.showAng;fvRenderPanel();fvDraw()});
$("fvCadB").addEventListener("click",function(){ if(!fv.f) return; fv.f.cad=fv.f.cad===false; fvTouch(); fvRenderPanel(); fvDraw() });
$("fvStyB").addEventListener("click",function(){ if(!fv.f) return; fv.f.symStyle=fv.f.symStyle!=="simple"?"simple":"norm"; fvTouch(); fvRenderPanel(); fvDraw() });
$("fvBgB").addEventListener("click",function(){fv.panel="bg";fvRenderPanel()});
$("fvBgFile").addEventListener("change",function(e){var f=e.target.files&&e.target.files[0]; e.target.value=""; fvImportBg(f)});
$("fvCheckB").addEventListener("click",function(){fv.panel="check";fvRenderPanel()});
$("fvExp").addEventListener("click",function(){fv.panel="export";fvRenderPanel()});
document.addEventListener("change",function(e){ if(e.target&&e.target.id==="fvShC"&&fv.f){ var q=(fv.f.shapes||[]).filter(function(z){return z.id===fv.selS})[0]; if(q){ fvPush(); q.col=e.target.value; fvTouch(); fvDraw() } } });
document.addEventListener("change",function(e){ if(e.target&&e.target.id==="fvExWl"&&fv.f){ fv.f.exWl=e.target.checked?1:0; fvTouch() } });
$("fvLeg").addEventListener("click",function(){fv.legend=!fv.legend;fvRenderPanel();fvDraw()});
$("fvUndoB").addEventListener("click",function(){fvUndo()});
$("fvRedoB").addEventListener("click",function(){fvUndo(true)});
$("fvDelB").addEventListener("click",fvDeleteFloor);
$("fvPlus").addEventListener("click",function(){var z=fvStage();fvZoomAt(1.4,z.w/2,z.h/2)});
$("fvMinus").addEventListener("click",function(){var z=fvStage();fvZoomAt(1/1.4,z.w/2,z.h/2)});
$("fvFitB").addEventListener("click",fvFit);
var fvc=$("fvCan");
fvc.addEventListener("pointerdown",fvDown); fvc.addEventListener("pointermove",fvMoveEv); fvc.addEventListener("pointerup",fvUp); fvc.addEventListener("pointercancel",fvUp);
fvc.addEventListener("contextmenu",function(e){e.preventDefault()});
fvc.addEventListener("wheel",function(e){e.preventDefault();var p=fvPos(e);fvZoomAt(e.deltaY<0?1.15:1/1.15,p.x,p.y)},{passive:false});
window.addEventListener("resize",function(){if(!$("floorView").hidden)fvDraw()});
$("fvPanel").addEventListener("click",function(e){
  var b=e.target.closest("button[data-a]"); if(!b||b.disabled) return; var a=b.getAttribute("data-a");
  if(a==="wDmo"){ var wd=fvW(fv.sel); if(wd){ fvPush(); wd.dmo=!wd.dmo; fvTouch(); fvRenderPanel(); fvDraw() } } else if(a==="wLen") fvSetLen(); else if(a==="wLock") fvToggleLock(); else if(a==="wDel") fvDelWall(); else if(a==="nDel") fvDelNode();
  else if(a==="endChain") fvEndChain(); else if(a==="lenPlace") fvPlaceLen();
  else if(a==="panelOff"){fv.panel="";fvRenderPanel()}
  else if(a==="bgMove"){fv.mvWhat="bg"; fv.panel=""; fvMode("mv"); fvMsg("Unterlage mit dem Finger verschieben.","ok")}
  else if(a==="bgLock"){fvPush();fv.f.bg.lock=!fv.f.bg.lock;fvTouch();fvRenderPanel();fvDraw()}
  else if(a==="bgDel"){fvPush();fv.f.bg=null;fv.img=null;fvTouch();fv.panel="";fvRenderPanel();fvDraw()}
  else if(a==="bgPaper"){
    var n=num($("fvPaperScale").value),bg=fv.f.bg; if(n===null||n<0.1||n>100000){fvMsg("Bitte einen Maßstab wie 50 für 1:50 eingeben.","bad");return}
    var pp=bg.paper,um=null,uv=null;
    if(!pp){ um=$("fvBgUnit").value; uv=num($("fvBgVal").value); if(uv===null||uv<=0||(um==="dpi"&&(uv<20||uv>4000))||(um==="mm"&&(uv<20||uv>5000))){fvMsg("Bitte Auflösung (20 bis 4000 dpi) oder Papierbreite (mm) eingeben.","bad");return} pp=um==="dpi"?25.4/uv:uv/bg.w }
    fvPush(); bg.s=pp*n; bg.scaleN=n; bg.unitMode=um; bg.unitVal=uv; bg.cal=true; bg.how="Maßstab 1:"+String(n).replace(".",",")+(um?(um==="dpi"?" bei "+uv+" dpi":" bei "+uv+" mm Blattbreite"):""); fvTouch(); fvRenderPanel(); fvFit(); fvMsg("Maßstab 1:"+String(n).replace(".",",")+" gesetzt. Prüfe mit „Messen“.","ok");
  }
  else if(a==="pinPh"){fv.pinPh=b.getAttribute("data-id");fvRenderPanel()}
  else if(a==="pinOpen"){var pq=(fv.f.pins||[]).filter(function(q){return q.id===fv.selPin})[0],pf=pq&&fvPhotoOf(pq); if(pf) openModal(pf)}
  else if(a==="pinDel"){fvPush();fv.f.pins=(fv.f.pins||[]).filter(function(q){return q.id!==fv.selPin});fv.selPin=null;fvTouch();fvRenderPanel();fvDraw()}
  else if(a==="undo") fvUndo();
  else if(a==="dmMode"){fvPush(); fv.f.dim=fv.f.dim||{}; fv.f.dim.mode=b.getAttribute("data-m"); fvTouch(); fvRenderPanel(); fvDraw()}
  else if(a==="dmList"){fv.panel="list"; fvRenderPanel()}
  else if(a==="topDraw"){fv.topA=null; fvMode("top")}
  else if(a==="shFbh"){fv.shFbh=!fv.shFbh; fvRenderPanel()}
  else if(a==="shKind"){fv.shKind=b.getAttribute("data-k"); fvRenderPanel()}
  else if(a==="shOk"){var sq=(fv.f.shapes||[]).filter(function(q){return q.id===fv.selS})[0]; if(sq){fvPush(); sq.label=$("fvShL").value.trim().slice(0,60); sq.nd=!($("fvShM")&&$("fvShM").checked); sq.fbh=$("fvShF")&&$("fvShF").checked?1:0; if(sq.fbh&&!sq.label) sq.label="Fußbodenheizung"; if($("fvShW")){ var sw2=num($("fvShW").value),shh=$("fvShH")?num($("fvShH").value):null; if(sw2!==null&&sw2>=10&&sw2<=100000&&(!$("fvShH")||(shh!==null&&shh>=10&&shh<=100000))) fvShapeSetSize(sq,sw2,shh||sw2); else fvMsg("Bitte gültige Maße eintragen.","bad") } fvTouch(); fvRenderPanel(); fvDraw(); fvMsg("Übernommen.","ok")}}
  else if(a==="shDel"){fvPush(); fv.f.shapes=(fv.f.shapes||[]).filter(function(q){return q.id!==fv.selS}); fv.selS=null; fvTouch(); fvRenderPanel(); fvDraw()}
  else if(a==="lAll1"||a==="lAll0"){fvPush(); var hv=a==="lAll0"; fv.f.walls.forEach(function(w){if(!w.kind) w.hd=hv}); (fv.f.objs||[]).forEach(function(o2){o2.hd=hv}); (fv.f.shapes||[]).forEach(function(q){q.hd=hv}); fvTouch(); fvRenderPanel(); fvDraw()}
  else if(a==="lsel"){var kk=b.getAttribute("data-k").split(":"),id2=+kk[1]; fv.panel=""; if(kk[0]==="w") fvSelect(id2,null); else if(kk[0]==="o") fvSelect(null,null,id2); else {fvSelect(null,null,null,null); fv.selS=id2; fvRenderPanel(); fvDraw()}}
  else if(a==="otype"){fv.objType=b.getAttribute("data-t");fvRenderPanel()}
  else if(a==="ocat"){fv.objCat=b.getAttribute("data-c");var fk=fv.objCat==="bau"?"door":Object.keys(FV_SYM).filter(function(k){return FV_SYM[k].cat===fv.objCat})[0]; if(fk) fv.objType=fk; fvRenderPanel()}
  else if(a==="orun"){fvMode("draw");fv.drawKind="run:"+b.getAttribute("data-t");fvRenderPanel()}
  else if(a==="wAng") fvSetWallAngle(); else if(a==="nAng") fvSetCorner(); else if(a==="wDet") fvWallDetails();
  else if(a==="wAngLock"){var wl=fvW(fv.sel); if(wl){fvPush();fvToggleAngLock(wl);fvTouch();fvRenderPanel();fvDraw()}}
  else if(a==="nAngLock"){var nn=fvN(fv.selN),wsn=fv.f.walls.filter(function(w){return !w.kind&&(w.a===nn.id||w.b===nn.id)}); if(wsn.length===2){fvPush();var on=!(wsn[0].alock&&wsn[1].alock); wsn.forEach(function(w){ if(on!==!!w.alock) fvToggleAngLock(w) }); fvTouch();fvRenderPanel();fvDraw()}}
  else if(a==="rzOk"){var wz=fvW(fv.sel),zv=num($("fvRz").value); if(wz&&zv!==null&&zv>=0&&zv<=20000){fvPush();wz.z=zv;fvTouch();fvMsg("Verlegehöhe übernommen.","ok")}else fvMsg("Bitte 0 bis 20000 mm eingeben.","bad")}
  else if(a==="rotOk") fvRotatePlan();
  else if(a==="oDefData"){var od=fvO(fv.selO); if(od){ var m=fvSymData(); m[od.type]={art:$("fvOart")?$("fvOart").value.trim().slice(0,40):"",mf:$("fvOmf")?$("fvOmf").value.trim().slice(0,40):""}; store.set("bf_symdata",m); fvMsg("Gemerkt: Neue Symbole dieser Art bekommen Artikel-Nr. und Hersteller automatisch.","ok")}}
  else if(a==="symNew") symOpen();
  else if(a==="devNew"){ fv.devForm=true; fvRenderPanel() }
  else if(a==="devNo"){ fv.devForm=false; fvRenderPanel() }
  else if(a==="devOk"){ var dn=$("fvDn").value.trim().slice(0,40),dw=num($("fvDw").value),dd=num($("fvDd").value),dr=$("fvDr").value.trim()?num($("fvDr").value):0;
    if(!dn||dw===null||dd===null||dw<100||dw>20000||dd<100||dd>20000||dr===null||dr<0||dr>30000){ fvMsg("Bitte Name sowie Breite und Tiefe (100 bis 20000 mm) eintragen.","bad") }
    else { var nd={id:"u"+Date.now().toString(36),n:dn,c:($("fvDk").value.trim()||dn).slice(0,5),mf:$("fvDm").value.trim().slice(0,30)||"eigener Eintrag",w:dw,d:dd,rec:dr}, ul=fvDevUser(); if(window.dvReplace) ul=dvReplace(dn,ul); ul.push(nd); store.set("bf_devlib",ul);
      FV_DEVLIB.push({id:nd.id,n:nd.n,c:nd.c,mf:nd.mf,w:nd.w,d:nd.d,rec:nd.rec,src:"eigener Eintrag",u:true}); FV_OT["dv_"+nd.id]={n:nd.n,c:nd.c,w:nd.w,d:nd.d,h:2000,fx:"devl",lib:true,rec:nd.rec,mf:nd.mf,src:"eigener Eintrag"}; fv.devForm=false; fv.objType="dv_"+nd.id; fvRenderPanel(); fvMsg("Gespeichert. Jetzt in den Plan tippen, um das Gerät zu setzen.","ok") } }
  else if(a==="oApply") fvObjApply(); else if(a==="roomOk") fvRoomOk();
  else if(a==="oLock"){var ob=fvO(fv.selO); if(ob){fvPush();ob.lock=!ob.lock;fvTouch();fvRenderPanel();fvDraw()}}
  else if(a==="rqOk"){ var rw=num($("fvRqW").value),rd=num($("fvRqD").value),rt=$("fvRqT").value.trim()?num($("fvRqT").value):0,rm=$("fvRqM").value; if(rw===null||rd===null||rt===null||rw<500||rd<500||rw>100000||rd>100000||rt<0||rt>2000){fvMsg("Bitte Breite/Tiefe (500 bis 100000 mm) und Wanddicke (0 bis 2000 mm) eintragen.","bad");return}
      fv.rq={w:rw,d:rd,t:rt,m:rm}; fvPush(); var f2=fv.f,ox=0,oy=0; if(f2.nodes.length){ var mx=-1e12,mi=1e12; f2.nodes.forEach(function(n){mx=Math.max(mx,n.x);mi=Math.min(mi,n.y)}); ox=mx+1500+rt; oy=mi }
      var ns=[[0,0],[rw,0],[rw,rd],[0,rd]].map(function(p){return fvAddNode({x:ox+p[0],y:oy+p[1]})}); for(var qi=0;qi<4;qi++){ var wl=fvAddWall(ns[qi].id,ns[(qi+1)%4].id); if(wl){ wl.lock=true; wl.len=qi%2?rd:rw; if(rt){wl.t=rt;wl.mat=rm;wl.ref="i"} } }
      fv.panel=""; fvTouch(); fvFit(); fvRenderPanel(); fvDraw(); fvMsg("Raum angelegt.","ok") }
  else if(a==="oDup"){var os=fvO(fv.selO); if(os){ fvPush(); var cp=JSON.parse(JSON.stringify(os)); cp.id=fv.f.oid++; cp.lock=false; var tpd=fvT(cp.type);
      if(tpd.wall){ var gg=fvObjGeo(cp),np=cp.pos+cp.w+100; cp.pos=(gg&&np+cp.w<=gg.L)?np:Math.max(0,cp.pos-cp.w-100) } else { cp.x+=Math.max(300,(cp.w||0)+100); if(tpd.sym&&tpd.mount==="wall"){ var mm=fvSymWall(cp); if(mm){ var ww=mm.w,aa=fvN(ww.a),bb=fvN(ww.b),LL=mm.L,ux=(bb.x-aa.x)/LL,uy=(bb.y-aa.y)/LL; cp.x=os.x+ux*300; cp.y=os.y+uy*300 } else cp.y=os.y } }
      fv.f.objs.push(cp); fvTouch(); fvSelect(null,null,cp.id); fvMsg("Kopie angelegt (verschiebbar, Maße änderbar).","ok") } }
  else if(a==="oDel"){var ob2=fvO(fv.selO); if(ob2&&!ob2.lock){fvPush();fv.f.objs=fv.f.objs.filter(function(q){return q.id!==ob2.id});fv.selO=null;fvTouch();fvRenderPanel();fvDraw()}}
  else if(a==="slH"){var sw=fvW(fv.sel),hv=num($("fvSlH").value); if(sw&&hv!==null&&hv>=100&&hv<=20000){fvPush();sw.h=hv;fvTouch();fvRenderPanel();fvDraw();fvMsg("Höhe übernommen.","ok")}else fvMsg("Bitte eine Höhe von 100 bis 20000 mm eingeben.","bad")}
  else if(a==="slSide"){var sw2=fvW(fv.sel); if(sw2){fvPush();sw2.side=-(sw2.side||1);fvTouch();fvDraw()}}
  else if(a==="scN"){ $("fvPaperScale").value=b.getAttribute("data-n") }
  else if(a==="calOk") fvCalOk();
  else if(a==="calOff") fvMode("sel");
  else if(a==="calAgain"){fv.cal={kind:"meas"};fvRenderPanel();fvDraw()}
  else if(a==="calFix"){fv.cal.setNow=true;fv.cal.kind="set";fvRenderPanel()}
  else if(a==="expDxf") fvExportDxf(); else if(a==="expTeamF") fvExportTeamFiles(); else if(a==="expPdf4") fvExportPdf("A4"); else if(a==="expPdf3") fvExportPdf("A3"); else if(a==="expTeam") fvExportTeam(); else if(a==="expPng") fvExportPng();
});
$("fvPanel").addEventListener("change",function(e){
  var pq=e.target&&e.target.getAttribute&&e.target.getAttribute("data-pdfph"); if(pq!==null&&pq!==undefined){ fv.pdfOff=fv.pdfOff||[]; var id=+pq,ix=fv.pdfOff.indexOf(id); if(e.target.checked){ if(ix>=0) fv.pdfOff.splice(ix,1) } else if(ix<0) fv.pdfOff.push(id); return }
  if(e.target.id==="fvSnap") fv.snap=e.target.checked;
  if(e.target.id==="fvKind"){fv.drawKind=e.target.value;fvRenderPanel()}
  if(e.target.id==="fvEnd") fv.moveEnd=e.target.value;
  if(e.target.id==="fvOdv"||e.target.id==="fvOdc"){ var oq=fvO(fv.selO); if(oq){ fvPush(); if(e.target.id==="fvOdv") oq.dv=e.target.checked?1:0; else oq.dc=e.target.checked?1:0; fvTouch(); fvDraw() } return }
  if(e.target.getAttribute&&e.target.getAttribute("data-ho")){ var hk2=e.target.getAttribute("data-ho").split(":"),ob2=fvO(+hk2[1]); if(ob2){ fvPush(); ob2.ho=!e.target.checked; if(ob2.ho&&fv.selO===ob2.id) fv.selO=null; fvTouch(); fvDraw() } return }
  if(e.target.getAttribute&&e.target.getAttribute("data-dim")){ var dk=e.target.getAttribute("data-dim"); fvPush(); fv.f.dim=fv.f.dim||{}; fv.f.dim[dk]=e.target.checked; fvTouch(); fvDraw(); return }
  if(e.target.getAttribute&&e.target.getAttribute("data-cat")){ var ck2=e.target.getAttribute("data-cat"); fvPush(); fv.f.hcat=fv.f.hcat||{}; fv.f.hcat[ck2]=!e.target.checked; fvTouch(); fvDraw(); return }
  if(e.target.getAttribute&&e.target.getAttribute("data-hd")){ var hk=e.target.getAttribute("data-hd").split(":"),hid=+hk[1],tgt=hk[0]==="w"?fvW(hid):hk[0]==="o"?fvO(hid):(fv.f.shapes||[]).filter(function(q){return q.id===hid})[0]; if(tgt){ fvPush(); tgt.hd=!e.target.checked; fvTouch(); fvDraw() } return }
  if(e.target.id==="fvOdimSw"){ var oo=fvO(fv.selO); if(oo){ fvPush(); oo.dv=e.target.checked?1:0; if(e.target.checked) oo.hd=false; fvTouch(); fvDraw() } return }
  if(e.target.id==="fvMvWhat"){fv.mvWhat=e.target.value;fvRenderPanel()}
  if(/^fvO(dm|o|hg|wm|fire)$/.test(e.target.id)){ var od=fvO(fv.selO); if(od&&!od.lock){ fvPush(); if($("fvOwm")) od.wmode=$("fvOwm").value; if($("fvOdm")) od.dmode=$("fvOdm").value; if($("fvOo")) od.open=$("fvOo").value; if($("fvOhg")) od.hinge=$("fvOhg").value; if($("fvOfire")) od.fire=$("fvOfire").value; fvTouch(); fvRenderPanel(); fvDraw() } }
  if(e.target.id==="fvWv"){ var wv=fvW(fv.sel); if(wv){ fvPush(); var tv0=$("fvWt").value.trim(),t0=tv0?num(tv0):null; if(t0&&t0>=20&&t0<=2000) wv.t=t0; if($("fvWm").value) wv.mat=$("fvWm").value; else delete wv.mat; wv.ref=$("fvWr").value; if(e.target.checked&&!wv.vs) wv.vs={pos:0,len:Math.min(1000,fvLen(wv)),txt:""}; else if(!e.target.checked) delete wv.vs; fvTouch(); fvRenderPanel(); fvDraw() } }
});
$("fvPanel").addEventListener("input",function(e){
  if(e.target.id==="fvRh1"||e.target.id==="fvRh2"){var a=num($("fvRh1").value)||0,b=num($("fvRh2").value)||0,t=$("fvRtot"); if(t) t.textContent="Raumhöhe gesamt (OKFF bis Rohdecke): "+(a+b?fvFmt(a+b)+" mm":"–")}
});
$("fvPanel").addEventListener("keydown",function(e){
  if(e.key!=="Enter") return; var id=e.target.id;
  if(/^fvO[wdhsprz]$/.test(id)){fvObjApply();return}
  if(id==="fvShL"||id==="fvShW"||id==="fvShH"){var sb=$("fvPanel").querySelector('[data-a="shOk"]'); if(sb) sb.click(); return}
  if(id==="fvWa"){fvSetWallAngle();return} if(id==="fvNa"){fvSetCorner();return} if(id==="fvRot"){fvRotatePlan();return}
  if(/^fvR(h1|h2|n)$/.test(id)){fvRoomOk();return}
  if(id==="fvSlH"){var bb=$("fvPanel").querySelector('[data-a="slH"]'); if(bb) bb.click(); return}
  if(id==="fvWLen") fvSetLen(); else if(id==="fvLenIn") fvPlaceLen(); else if(id==="fvCalVal") fvCalOk(); else if(id==="fvPaperScale") {var b=$("fvPanel").querySelector('[data-a="bgPaper"]'); if(b) b.click()}
});


/* ---------- Eigene Symbole (Bibliothek) ---------- */
function symOpen(){
  var cats=Object.keys(FV_CAT).filter(function(k){return k!=="bau"&&k!=="moe"&&k!=="lei"});
  $("symCat").innerHTML=cats.map(function(k){return '<option value="'+k+'"'+(k===fv.objCat?" selected":"")+'>'+FV_CAT[k]+'</option>'}).join("");
  ["symN","symC","symArt","symMf"].forEach(function(id){$(id).value=""}); $("symZ").value="300"; $("symW").value=""; $("symD").value=""; $("symMount").value="wall"; $("symMsg").textContent="";
  symList(); $("symM").hidden=false; $("symN").focus();
}
function symList(){
  var l=fvLib().filter(function(x){return !x.hid});
  $("symList").innerHTML=l.length?l.map(function(x){return '<div class="stli"><b>'+esc(x.n)+'</b><span>'+esc(FV_CAT[x.cat]||"")+(x.art?" · "+esc(x.art):"")+'</span><button type="button" class="small danger" data-id="'+esc(x.id)+'">Ausblenden</button></div>'}).join(""):'<div class="help">Noch keine eigenen Symbole.</div>';
}
$("symSave").addEventListener("click",function(){
  var n=$("symN").value.trim(); if(!n){$("symMsg").textContent="Bitte einen Namen eintragen.";return}
  var z=num($("symZ").value), w=num($("symW").value), d=num($("symD").value);
  if(z===null||z<0||z>20000){$("symMsg").textContent="Die Höhe über OKFF muss zwischen 0 und 20000 mm liegen.";return}
  if(w!==null&&(w<10||w>5000)||d!==null&&(d<10||d>5000)){$("symMsg").textContent="Breite und Tiefe: 10 bis 5000 mm oder leer lassen.";return}
  var id=Date.now().toString(36)+Math.random().toString(36).slice(2,5);
  var def={id:id,n:n.slice(0,40),c:($("symC").value.trim()||n).slice(0,5),cat:$("symCat").value,z:z,w:w||0,d:d||0,mount:$("symMount").value,art:$("symArt").value.trim().slice(0,40),mf:$("symMf").value.trim().slice(0,40)};
  var l=fvLib(); l.push(def); store.set("bf_symlib",l); fvRegSym(def);
  fv.objCat=FV_SYM["u_"+id].cat; fv.objType="u_"+id; $("symM").hidden=true; if(fv.f) fvRenderPanel(); toast("Symbol „"+def.n+"“ gespeichert.");
});
$("symClose").addEventListener("click",function(){$("symM").hidden=true});
$("symList").addEventListener("click",function(e){
  var b=e.target.closest("button"); if(!b) return; var id=b.getAttribute("data-id"), l=fvLib();
  l.forEach(function(x){ if(x.id===id){x.hid=true} }); store.set("bf_symlib",l); if(FV_SYM["u_"+id]) FV_SYM["u_"+id].hid=true; symList(); if(fv.f) fvRenderPanel();
});

/* ---------- Stückliste und Objektliste ---------- */
function fvFloorsOfProject(){return (fv.list||[]).filter(function(f){return f.project===S.project}).sort(function(a,b){return a.name.localeCompare(b.name,"de")})}
function fvObjRows(){
  var out=[], keep=fv.f;
  fvFloorsOfProject().forEach(function(f){
    fv.f=f; var rooms=[]; try{rooms=fvRooms()}catch(e){}
    (f.objs||[]).forEach(function(o){
      var t=fvT(o.type), px=o.x, py=o.y;
      if(px==null&&o.wall!=null){ var g=fvObjGeo(o); if(g){ px=g.a.x+g.ux*(o.pos+o.w/2); py=g.a.y+g.uy*(o.pos+o.w/2) } }
      var rn=""; if(px!=null){ var hit=null; rooms.forEach(function(r){ var inside=false,n=r.nodes.length; for(var i=0,j=n-1;i<n;j=i++){var a=fvN(r.nodes[i]),b=fvN(r.nodes[j]); if(((a.y>py)!==(b.y>py))&&(px<(b.x-a.x)*(py-a.y)/(b.y-a.y)+a.x)) inside=!inside} if(inside) hit=r }); if(hit) rn=((f.rooms||{})[hit.key]||{}).name||"" }
      var dims=t.sym?(t.w?fvFmt(o.w||t.w)+" x "+fvFmt(o.d||t.d||0):""):(o.w?fvFmt(o.w)+" x "+(o.d?fvFmt(o.d)+" x ":"")+fvFmt(o.h||0):"");
      out.push({fl:f.name,room:rn,type:o.type,name:(o.name?o.name+" ("+t.n+")":t.n),cat:FV_CAT[fvCatOf(o)]||"",art:o.art||"",mf:o.mf||"",q:o.q>=1?o.q:1,z:t.sym||t.mb||t.beam?fvFmt(o.z||0):"",dims:dims,bm:o.bm||""});
    });
  });
  fv.f=keep; return out;
}
function fvBomCsv(detail){
  if(!S.project) return; var rows=fvObjRows(), csv;
  if(!rows.length){toast("In diesem Projekt sind noch keine Objekte gezeichnet.");return}
  if(detail){
    csv=[["Grundriss","Raum","Kategorie","Bezeichnung","Artikel-Nr.","Hersteller","Menge","Höhe OKFF (mm)","Maße (mm)","Bemerkung"]].concat(rows.map(function(r){return [r.fl,r.room,r.cat,r.name,r.art,r.mf,r.q,r.z,r.dims,r.bm]}));
  } else {
    var g={}, order=[]; rows.forEach(function(r){ var k=[r.cat,r.name,r.art,r.mf,r.dims].join("|"); if(!g[k]){g[k]={r:r,q:0,rooms:{}};order.push(k)} g[k].q+=r.q; if(r.room) g[k].rooms[r.room]=1 });
    order.sort(function(a,b){return g[a].r.cat.localeCompare(g[b].r.cat,"de")||g[a].r.name.localeCompare(g[b].r.name,"de")});
    csv=[["Pos.","Kategorie","Bezeichnung","Artikel-Nr.","Hersteller","Maße (mm)","Menge","Räume"]].concat(order.map(function(k,i){var x=g[k]; return [i+1,x.r.cat,x.r.name,x.r.art,x.r.mf,x.r.dims,x.q,Object.keys(x.rooms).join(", ")]}));
  }
  deliver(csvBlob(csv),safeName((detail?"Objektliste_":"Stueckliste_")+S.project)+".csv","text/csv"); toast((detail?"Objektliste":"Stückliste")+" erstellt.");
}
$("flBom").addEventListener("click",function(){fvBomCsv(false)});
$("flObj").addEventListener("click",function(){fvBomCsv(true)});

/* ---------- Grundriss-Vorlagen (Räume mit Standardgeräten) ---------- */
/* Seiten: t oben, r rechts, b unten, l links; p = Abstand vom Wandanfang in mm */
var FV_TPL={
  beh:{n:"Behandlungsraum",w:4000,d:4500,items:[["ibe","c",2000,2250],["sd2","t",1000],["sd2","t",3000],["lan2","t",2000],["wb","r",1500],["dk","r",3000],["dev","r",3600],["ls","l",600]],door:["b",400]},
  ron:{n:"Röntgenraum",w:3000,d:3500,items:[["cee","t",1500],["sd2","t",500],["lan1","l",1500],["ka","c",1500,1750],["ls","l",400]],door:["b",300]},
  hyg:{n:"Hygiene / Sterilisation",w:3500,d:3000,items:[["wb","t",1000],["kw","t",1800],["ww","t",2100],["aw","t",2400],["sd3","r",1000],["sd3","r",2000],["ls","l",400]],door:["b",300]},
  lab:{n:"Labor",w:4000,d:3500,items:[["sd3","t",800],["sd3","t",2000],["sd3","t",3200],["lan2","t",1400],["dk","r",1200],["wb","r",2400],["ls","l",400]],door:["b",400]},
  pra:{n:"Praxisversorgung / Technik",w:3000,d:3000,items:[["bo","t",800],["fbh","t",2000],["sd2","r",1000],["lan2","r",2000],["ls","l",400]],door:["b",300]}
};
function fvTplOpen(){
  $("flTplList").innerHTML=Object.keys(FV_TPL).map(function(k){var t=FV_TPL[k]; return '<label class="chk"><input type="checkbox" value="'+k+'"'+(k==="beh"?" checked":"")+'><span>'+esc(t.n)+' <em>('+fvNum(t.w/1000,1)+' x '+fvNum(t.d/1000,1)+' m)</em></span></label>'}).join("");
  $("flTplM").hidden=false;
}
function fvTplBuild(keys){
  var n=fv.list.filter(function(f){return f.project===S.project}).length+1;
  var f={id:plNewId(),project:S.project,name:"Grundriss "+n+" (Vorlage)",time:Date.now(),ver:1,nodes:[],walls:[],nid:1,wid:1,bg:null,objs:[],oid:1,rooms:{}};
  var ox=0, oy=0, rowH=0, maxW=14000;
  keys.forEach(function(k){
    var t=FV_TPL[k]; if(ox+t.w>maxW&&ox>0){ ox=0; oy+=rowH+1500; rowH=0 }
    var n0=f.nid, pts=[[ox,oy],[ox+t.w,oy],[ox+t.w,oy+t.d],[ox,oy+t.d]], ids=pts.map(function(p){ var id=f.nid++; f.nodes.push({id:id,x:p[0],y:p[1]}); return id }), wl=[];
    for(var i=0;i<4;i++){ var w={id:f.wid++,a:ids[i],b:ids[(i+1)%4],lock:false,len:0}; f.walls.push(w); wl.push(w) }
    f.rooms[String(n0)]={name:t.n};
    var cx=ox+t.w/2, cy=oy+t.d/2;
    t.items.forEach(function(it){
      var def=FV_SYM[it[0]]; if(!def) return; var x,y,rot=0;
      if(it[1]==="c"){ x=ox+it[2]; y=oy+it[3] }
      else if(it[1]==="t"){ x=ox+it[2]; y=oy; rot=0 }
      else if(it[1]==="b"){ x=ox+it[2]; y=oy+t.d; rot=180 }
      else if(it[1]==="l"){ x=ox; y=oy+it[2]; rot=-90 }
      else { x=ox+t.w; y=oy+it[2]; rot=90 }
      var o={id:f.oid++,type:it[0],x:x,y:y,rot:rot,z:def.z,w:def.w||0,d:def.d||0,h:0,lock:false}; fvDefData(o); f.objs.push(o);
    });
    if(t.door){ var wi=t.door[0]==="b"?2:0, dw=wl[wi]; f.objs.push({id:f.oid++,type:"door",wall:dw.id,pos:t.door[1],w:900,h:2100,sill:0,d:0,lock:false}) }
    ox+=t.w+1500; rowH=Math.max(rowH,t.d);
  });
  return f;
}
$("flTpl").addEventListener("click",fvTplOpen);
$("flTplClose").addEventListener("click",function(){$("flTplM").hidden=true});
$("flTplOk").addEventListener("click",function(){
  var keys=[].slice.call($("flTplList").querySelectorAll("input:checked")).map(function(i){return i.value});
  if(!keys.length){toast("Bitte mindestens einen Raum wählen.");return}
  var f=fvTplBuild(keys); fv.list.push(f); $("flTplM").hidden=true;
  dbWriteS("floors",function(st){st.put(f)}).then(function(){fvView(f); fvTouch()});
});
