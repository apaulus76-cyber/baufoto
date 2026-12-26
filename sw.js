/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
// BauLog Service Worker: App-Dateien offline verfügbar machen. Anfragen an andere Server (Flow) werden nie angefasst.
var CACHE="baufoto-v207";
var FILES = ["./","index.html","startheute.js","neuplus.js","ausbau.js","klar.js","eingabe.js","detail.js","ordnung.js","senden.js","schlank.js","maengel.js","fotobuch.js","style.css","themes.css","v06.css","sachlich.css","v06.js","kamera.js","itvorschlag.js","tagesblick.js","tagesmail.js","theme.js","core.js","photos.js","upload.js","dims.js","export.js","notes.js","remote.js","teamfoto.js","teamfremd.js","sync2.js","links.js","kalender.js","planver.js","mappe.js","termine2.js","ncstart.js","plans.js","grund.js","wandkennung.js","blatt.js","zeichnen2.js","din.js","ki.js","dokumente.js","einrichtung.js","editor2.js","fotoabgleich.js","besprechung.js","geraet.js","protreiter.js","sitzung.js","papierkorb.js","farben.js","grundui.js","tag.js","mehrfach.js","speicher2.js","versand.js","protpdf.js","dokstand.js","montagebrief.js","dokretter.js","dokabgleich.js","planretter.js","notizretter.js","dokstart.js","qr.js","schnell.js","behinderung.js","raumqr.js","befehl.js","kontakte.js","kunden.js","kalender2.js","termlink.js","freitext.js","protpersonen.js","cadexport.js","docxvorschau.js","xlsxvorschau.js","dokalle.js","verschieben.js","sprachki.js","heute.js","planwand.js","planbericht.js","plmass.js","taskursprung.js","verlauf.js","fenster.js","dokteams.js","viewzoom.js","notizbuch.js","notizschlank.js","verortung.js","raumfotos.js","wiederholung.js","tagesabschluss.js","verknuepfung.js","projektvorlage.js","selbstpruefung.js","cockpit.js","assistent.js","vorschlag.js","import.js","katalog.js","geraete2d.js","kollision.js","strahlen.js","staenderwand.js","bauteile.js","deckenspiegel.js","rasterelektro.js","kopieren.js","rohre.js","wartend.js","dev2d/d2_axa.js","dev2d/x_vps.js","dev2d/x_vvx.js","dev2d/x_vvxb.js","dev2d/x_op3.js","dev2d/x_op3s.js","dev2d/x_op3c.js","dev2d/x_op3p.js","dev2d/x_op3ps.js","dev2d/x_op3pc.js","dev2d/x_opm.js","dev2d/x_opmd.js","dev2d/x_opmc.js","dev2d/x_k3d.js","dev2d/x_kpe.js","dev2d/x_k8c.js","dev2d/x_k81.js","dev2d/x_k813.js","dev2d/x_k813c.js","dev2d/x_k93.js","dev2d/x_k93s.js","dev2d/x_k93c.js","dev2d/x_paxs.js","dev2d/x_paxc.js","dev2d/x_pax3.js","dev2d/x_pax3s.js","dev2d/x_pax3f.js","dev2d/x_pax3fc.js","dev2d/x_pax3g.js","dev2d/x_pax3gc.js","dev2d/x_pro.js","dev2d/x_pm.js","dev2d/x_pmc.js","dev2d/x_pm3.js","dev2d/x_pm3c.js","dev2d/x_pmx.js","dev2d/x_pmxc.js","dev2d/x_gal.js","dev2d/x_galf.js","dev2d/x_oxg3.js","dev2d/x_oxg5.js","dev2d/x_oxg5c.js","dev2d/x_xg3d.js","dev2d/x_xg3dl.js","dev2d/x_xg3dr.js","dev2d/x_sl3.js","dev2d/x_sl3l.js","dev2d/x_sl3r.js","dev2d/x_k90.js","dev2d/x_k96.js","dev2d/d2_kv80.js","dev2d/d2_kv70.js","dev2d/d2_kvun.js","dev2d/d2_kvam.js","dev2d/d2_axao.js","dev2d/d2_sit.js","dev2d/d2_sic.js","dev2d/d2_int.js","dev2d/d2_inc.js","dev2d/d2_ipt.js","dev2d/d2_iac.js","tasks.js","schedule.js","projekt.js","raeume.js","search.js","uebersicht.js","hilfe.js","schutz.js","teamsdateien.js","offline.js","messen.js","zeit.js","logbuch.js","ausschnitt.js","parallel.js","speicher.js","itcheck.js","itform.js","itnet.js","kolsync.js","uebdoc.js","berichte.js","protokoll.js","protkorrektur.js","main.js","manifest.webmanifest","icon-baulog-192.png","icon-baulog-180.png","icon-baulog-512.png","vorlage.js","LICENSE.txt"];
// Optional: PDF-Bibliothek und Schriften. Fehlen sie, funktioniert die App trotzdem (nur der PDF-Import nicht).
var OPT=["pdfjs/pdf.min.js","pdfjs/pdf.worker.min.js"].concat(["FoxitDingbats.pfb","FoxitFixed.pfb","FoxitFixedBold.pfb","FoxitFixedBoldItalic.pfb","FoxitFixedItalic.pfb","FoxitSerif.pfb","FoxitSerifBold.pfb","FoxitSerifBoldItalic.pfb","FoxitSerifItalic.pfb","FoxitSymbol.pfb","LiberationSans-Bold.ttf","LiberationSans-BoldItalic.ttf","LiberationSans-Italic.ttf","LiberationSans-Regular.ttf"].map(function(f){return "pdfjs/standard_fonts/"+f}));
self.addEventListener("install",function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){
    return c.addAll(FILES.map(function(u){return new Request(u,{cache:"reload"})})).then(function(){ return Promise.all(OPT.map(function(u){return c.add(u).catch(function(){})})) });
  }).then(function(){return self.skipWaiting()}));
});
self.addEventListener("activate",function(e){
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.filter(function(k){return k!==CACHE}).map(function(k){return caches.delete(k)}));
  }).then(function(){return self.clients.claim()}));
});
/* 10.2: Die App startet aus dem gespeicherten Stand dieser Version, ohne auf das Netz zu warten. Eine neue Version erkennt der
   Browser an der geänderten sw.js: Sie lädt alle Dateien frisch und zeigt „Neu laden“. Deshalb bei JEDER Änderung CACHE hochzählen. */
self.addEventListener("fetch",function(e){
  var req=e.request, url=new URL(req.url);
  if(req.method!=="GET"||url.origin!==location.origin) return;
  if(/\/(manifest\.json|sw\.js)$/.test(url.pathname)) return;   /* Prüfdateien immer aus dem Netz */
  e.respondWith(caches.open(CACHE).then(function(c){ return c.match(req).then(function(hit){
    if(hit) return hit;
    return fetch(req).then(function(res){ if(res.ok) c.put(req,res.clone()); return res },function(){ return c.match("index.html") });
  }) }));
});
