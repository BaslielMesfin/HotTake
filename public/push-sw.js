self.addEventListener('push',event=>{
 event.waitUntil(self.registration.showNotification('HotTakes',{
  body:'You have new activity.',tag:'hottakes-activity'
 }));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 event.waitUntil(self.clients.openWindow('/#activity'));
});

// Never store account pages, API responses, messages, or uploaded media.
const shell='hottakes-shell-v8';
const assets=['/offline.html','/hot-192.png','/hot-512.png','/fonts/IBMPlexSans-Variable.woff2'];
self.addEventListener('install',event=>{
 event.waitUntil(caches.open(shell).then(cache=>cache.addAll(assets)));
});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith('hottakes-shell-')&&key!==shell)await caches.delete(key);
  await self.clients.claim();
 })());
});
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=='GET'||url.origin!==self.location.origin)return;
 if(req.mode==='navigate'&&(url.pathname==='/'||url.pathname.startsWith('/take/'))){
  event.respondWith(fetch(req).catch(async()=>await (await caches.open(shell)).match('/offline.html')||Response.error()));
 }else if(assets.includes(url.pathname)&&!url.search){
  event.respondWith(caches.open(shell).then(async cache=>(await cache.match(req))||fetch(req)));
 }
});
