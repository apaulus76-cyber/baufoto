/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
// BauLog Service Worker: App-Dateien offline verfügbar machen. Anfragen an andere Server (Flow) werden nie angefasst.
var CACHE="baufoto-v66";
var FILES = ["./","index.html","style.css","themes.css","v06.css","v06.js","kamera.js","itvorschlag.js","tagesblick.js","tagesmail.js","theme.js","core.js","photos.js","upload.js","dims.js","export.js","notes.js","remote.js","plans.js","grund.js","wandkennung.js","blatt.js","zeichnen2.js","tasks.js","schedule.js","projekt.js","raeume.js","search.js","uebersicht.js","hilfe.js","schutz.js","teamsdateien.js","messen.js","zeit.js","logbuch.js","ausschnitt.js","parallel.js","speicher.js","itcheck.js","itform.js","itnet.js","kolsync.js","uebdoc.js","berichte.js","protokoll.js","main.js","manifest.webmanifest","icon-baulog-192.png","icon-baulog-180.png","icon-baulog-512.png","vorlage.js","LICENSE.txt"];
// Optional: PDF-Bibliothek und Schriften. Fehlen sie, funktioniert die App trotzdem (nur der PDF-Import nicht).
var OPT=["pdfjs/pdf.min.js","pdfjs/pdf.worker.min.js"].concat(["FoxitDingbats.pfb","FoxitFixed.pfb","FoxitFixedBold.pfb","FoxitFixedBoldItalic.pfb","FoxitFixedItalic.pfb","FoxitSerif.pfb","FoxitSerifBold.pfb","FoxitSerifBoldItalic.pfb","FoxitSerifItalic.pfb","FoxitSymbol.pfb","LiberationSans-Bold.ttf","LiberationSans-BoldItalic.ttf","LiberationSans-Italic.ttf","LiberationSans-Regular.ttf"].map(function(f){return "pdfjs/standard_fonts/"+f}));
self.addEventListener("install",function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){
    return c.addAll(FILES).then(function(){ return Promise.all(OPT.map(function(u){return c.add(u).catch(function(){})})) });
  }).then(function(){return self.skipWaiting()}));
});
self.addEventListener("activate",function(e){
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.filter(function(k){return k!==CACHE}).map(function(k){return caches.delete(k)}));
  }).then(function(){return self.clients.claim()}));
});
self.addEventListener("fetch",function(e){
  var req=e.request, url=new URL(req.url);
  if(req.method!=="GET"||url.origin!==location.origin) return;
  e.respondWith(
    fetch(new Request(req,{cache:"no-cache"})).then(function(res){
      var copy=res.clone(); caches.open(CACHE).then(function(c){c.put(req,copy)}); return res;
    }).catch(function(){return caches.match(req).then(function(r){return r||caches.match("index.html")})})
  );
});
