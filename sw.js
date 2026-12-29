// Offline cache: the app shell and data are cached on first visit, then served offline.
const C='anatomygraph-v5',F=['./','index.html','parts.json','graph.json','arteries.json','geom.bin','look.bin','neuro.json','neuro.bin','manifest.json','icon-192.png','icon-512.png','icon-180.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
// big optional data (cross-sections) is cached the first time it is used, so Slices also works offline afterwards
const LAZY=/(slices\.json|ct\.bin|lab\.bin|photo_\d+\.webp)$/;
self.addEventListener('fetch',e=>e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request).then(res=>{
  if(res.ok&&LAZY.test(new URL(e.request.url).pathname)){const cp=res.clone();caches.open(C).then(c=>c.put(e.request,cp))}return res}))));
