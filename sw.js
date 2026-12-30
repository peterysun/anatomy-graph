// One cache per app scope. Optional binary volumes download on first use.
const prefix='anatomygraph-'+new URL(self.registration.scope).pathname+'-';
const C=prefix+'astra-13';
const shell=['./','index.html','ui.css','mona.woff2','shell.js','daily.js','contrast.js','conditions.js','connect.js','parts.json','graph.json','arteries.json','geom.bin','look.bin','neuro.json','deck.js','ai.js','notes.js','photos.js','shape.js','life.js','inside.js','needle.js','injury.js','scan.js','clinic.js','dissect.js','ask.js','review.js','cases2.js','organs.json','relations.json','life.json','shape.json','attach.json','sense.js','move.js','exam.js','practical.js','body_maps.json','vascular.js','tablet.js','slice-tools.js','cases.js','localize.js','evidence.bin','slices.json','manifest.json','icon-192.png','icon-512.png','icon-180.png'];
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(C);
  const first=!self.registration.active;
  await cache.addAll(shell.map(path=>new Request(path,{cache:first?'force-cache':'reload'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  // Geometry and optional v19 study volumes are byte-identical in Astra.
  // Never copy an old shell or a fetch from another scope.
  const fresh=await caches.open(C);
  for(const key of await caches.keys()){
    if(!key.startsWith(prefix)||key===C)continue;
    const previous=await caches.open(key);
    if(key===prefix+'v19'||key.startsWith(prefix+'astra-')){
      try{
        for(const req of await previous.keys()){
          const url=new URL(req.url);
          if(req.url.startsWith(self.registration.scope)&&lazy.test(url.pathname)&&!await fresh.match(req)){
            const response=await previous.match(req);
            if(response?.ok)await fresh.put(req,response)
          }
        }
      }catch{continue} // Keep downloads intact if the device cannot duplicate them.
    }
    await caches.delete(key)
  }
  await self.clients.claim();
})()));
const lazy=/\/(neuro\.bin|skin\.bin|rig\.bin|life\.bin|shape\.bin|attach\.bin|ct\.bin|lab\.bin|web-llm\.mjs|photo_\d+\.webp|pdf(?:\.worker)?\.min\.mjs)$/;
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET'||!event.request.url.startsWith(self.registration.scope))return;
  event.respondWith((async()=>{
    const cache=await caches.open(C),hit=await cache.match(event.request);
    if(hit)return hit;
    const response=await fetch(event.request);
    if(response.ok&&lazy.test(new URL(event.request.url).pathname)){
      try{await cache.put(event.request,response.clone())}catch{/* Quota exhaustion must not interrupt the current study session. */}
    }
    return response;
  })());
});
