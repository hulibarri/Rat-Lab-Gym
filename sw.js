const cacheName = 'ratlab-gym-v2-4';
const assets = ['./','index.html','app.js','accounts.js','speed.css','speed.js','sync.js','program.js','cycle.js','cycle.css','checks.js','checks.css','gym.css','manifest.webmanifest','fitness.webp','icon-180.png','icon-192.png','icon-512.png','archivo.woff','inter.woff'];
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache = await caches.open(cacheName);
  await cache.addAll(assets.map(path=>new Request(path,{cache:'reload'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const name of await caches.keys())if(name.startsWith('ratlab-gym-') && name!==cacheName)await caches.delete(name);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const r=event.request;
  if(r.method!=='GET'|| !r.url.startsWith(self.registration.scope))return;
  const target=r.mode==='navigate'?new URL('./',self.registration.scope).href:r.url;
  event.respondWith(caches.open(cacheName).then(cache=>cache.match(target)).then(hit=>hit||fetch(r)));
});
