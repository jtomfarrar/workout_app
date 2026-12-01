const prefix='home-strength:'+self.registration.scope+':'
const cacheName=prefix+'__VERSION__'
const files="__FILES__"
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(files.map(f=>new Request(new URL(f,self.registration.scope),{cache:'reload'})))))
})
// Default waiting lifecycle protects other tabs with an older workout in progress.
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==cacheName)await caches.delete(key)
    await self.clients.claim()
  })())
})
self.addEventListener('fetch',event=>{
  const req=event.request
  if(req.method!=='GET'||!req.url.startsWith(self.registration.scope))return
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName)
    const key=req.mode==='navigate'?new URL('index.html',self.registration.scope).href:req.url
    return await cache.match(key)||fetch(req)
  })())
})
