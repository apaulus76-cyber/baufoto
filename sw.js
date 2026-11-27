// Baufoto Service Worker: App-Dateien offline verfügbar machen. Anfragen an andere Server (Flow) werden nie angefasst.
var CACHE = "baufoto-v6";
var FILES = ["./","index.html","style.css","core.js","photos.js","upload.js","dims.js","export.js","notes.js","remote.js","protokoll.js","main.js","manifest.webmanifest","icon-192.png","icon-512.png"];
self.addEventListener("install",function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){return c.addAll(FILES)}).then(function(){return self.skipWaiting()}));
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
    fetch(req).then(function(res){
      var copy=res.clone(); caches.open(CACHE).then(function(c){c.put(req,copy)}); return res;
    }).catch(function(){return caches.match(req).then(function(r){return r||caches.match("index.html")})})
  );
});
