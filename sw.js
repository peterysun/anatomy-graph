// One cache per app scope. Optional binary volumes download on first use.
const prefix='anatomygraph-'+new URL(self.registration.scope).pathname+'-';
const C=prefix+'astra-18';
const shell=['./','index.html','ui.css','mona.woff2','shell.js','daily.js','contrast.js','conditions.js','connect.js','marks.js','bones.json','courses.js','classes.js','parts.json','graph.json','arteries.json','geom.bin','look.bin','neuro.json','deck.js','ai.js','notes.js','photos.js','shape.js','life.js','inside.js','needle.js','injury.js','scan.js','dissect.js','ask.js','review.js','cases2.js','organs.json','relations.json','life.json','shape.json','attach.json','sense.js','move.js','exam.js','practical.js','body_maps.json','vascular.js','tablet.js','slice-tools.js','cases.js','localize.js','evidence.bin','slices.json','manifest.json','icon-192.png','icon-512.png','icon-180.png'];
// Large files that rarely change, by content. An update copies them from the version already on the device. A test keeps this list true.
const same={'geom.bin':'db67ef4b73f9bb16a5303100ae42f3ec76dfd7fe48cafd4cdbe10dc4819f605b',
  'look.bin':'0c81713f4065c2a07e7fddfd17249d6e9a402b748ea530e5117b15a4700bc22c',
  'relations.json':'1ebed87cc97f3448eed75fd79266f8024d62ad8ada79254349e38b7108989532',
  'graph.json':'10ab737133c97b28f28dde6d0ccceaf61dbcd49da35ee6f17b65dc5671e7b6d9',
  'parts.json':'d4b0e74256d083f99aedf04847b190d8cc247063988ac17dbf93cb262e4febf5',
  'evidence.bin':'19f7933304eb23495d9fb1ed489c70d17d70d3f2571f7140d1ef7896ed26c1b4',
  'life.json':'ae431eaa5d07e10bd5e5bc5635c1a9d460693a6ee8a8f757e0a2ce8605caa103',
  'icon-512.png':'ac25b5c86a994b0699e5b7589db2f71110c00f79cadc956fd6527e1a71e1b5e0'};
const hash=async b=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(x=>x.toString(16).padStart(2,'0')).join('');
async function owned(cache,path){
  for(const key of await caches.keys()){
    if(!key.startsWith(prefix)||key===C)continue;
    const r=await (await caches.open(key)).match(new URL(path,self.registration.scope).href);
    if(r?.ok&&await hash(await r.clone().arrayBuffer())===same[path]){await cache.put(path,r);return true}
  }
}
// Each file is kept as soon as it arrives, so an install that the device cuts short carries on from there next time.
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(C),first=!self.registration.active,left=[];
  for(const path of shell)if(!await cache.match(new URL(path,self.registration.scope).href))left.push(path);
  const next=async()=>{for(let path;path=left.shift();){
    if(same[path]&&!first&&await owned(cache,path).catch(()=>false))continue;
    const r=await fetch(new Request(path,{cache:first?'force-cache':'reload'}));if(!r.ok)throw Error(path);await cache.put(path,r)}};
  await Promise.all([next(),next(),next(),next()]);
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
const lazy=/\/(neuro\.bin|skin\.bin|rig\.bin|life\.bin|shape\.bin|attach\.bin|bones\.bin|ct\.bin|lab\.bin|web-llm\.mjs|photo_\d+\.webp|pdf(?:\.worker)?\.min\.mjs)$/;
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
