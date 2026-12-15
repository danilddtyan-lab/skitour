const key='vysota-atlas-__RELEASE__'
const urls=__PRECACHE__
const allowed=new Set(urls)
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(key)
 await cache.addAll(urls.map(u=>new Request(u,{cache:'reload'})))
 await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 const old=(await caches.keys()).filter(k=>k.startsWith('vysota-atlas-')&&k!==key)
 await Promise.all(old.map(k=>caches.delete(k)))
 await self.clients.claim()
})()))
self.addEventListener('message',event=>{
 if(event.data?.type!=='vysota:claim'||!event.source?.url?.startsWith(self.registration.scope))return
 event.waitUntil(self.clients.claim())
})
self.addEventListener('fetch',event=>{
 const req=event.request,u=new URL(req.url)
 if(req.method!=='GET'||u.origin!==self.location.origin)return
 let p=u.pathname.replace(/\/index\.html$/,'/')
 if(!allowed.has(p)&&allowed.has(p+'/'))p+='/'
 if(!allowed.has(p))return
 event.respondWith((async()=>{
  const cache=await caches.open(key)
  if(req.mode==='navigate'){
   try{const response=await fetch(req);if(response.ok)return response}catch{}
  }
  return await cache.match(p,{ignoreVary:true})||fetch(req)
 })())
})
