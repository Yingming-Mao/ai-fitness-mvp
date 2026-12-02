const PREFIX='fitness-shell:'+self.registration.scope+':';
const CACHE=PREFIX+'__VERSION__';
const ASSETS=/* PRECACHE */ ['./'];
self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS)).then(()=>self.skipWaiting()))});
self.addEventListener('message',event=>{if(event.data?.type==='SKIP_WAITING')self.skipWaiting()});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>{const old=keys.filter(key=>key.startsWith(PREFIX)&&key!==CACHE);return Promise.all(old.slice(0,-1).map(key=>caches.delete(key)))}).then(()=>self.clients.claim()))});
self.addEventListener('fetch',event=>{
 const request=event.request;
 if(request.method!=='GET'||new URL(request.url).origin!==self.location.origin)return;
 // Refresh online navigations; keep the installed shell available offline.
 if(request.mode==='navigate'){
  event.respondWith(fetch(request).then(response=>{if(!response.ok)throw new Error('Navigation failed');return response}).catch(()=>caches.open(CACHE).then(async cache=>(await cache.match(self.registration.scope))||Response.error())));return;
 }
 // Previous hashed assets stay available while an older tab is still open.
 event.respondWith(caches.match(request).then(cached=>cached||fetch(request)));
});
