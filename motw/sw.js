/* Offline shell for the public Monster of the Week Keeper hub.
   Scoped ONLY to /campaign-copilot/motw/; never handles the D&D dashboard. */
const VERSION = 'motw-keeper-shell-v6';
const FILES = [
  './', './index.html', './mystery-clock.js?v=3', './live-keeper.js?v=3', './live-keeper.css?v=3',
  './maps/kepler.svg','./maps/sylvain.svg',
  './maps/kepler-region.svg','./maps/kepler-town.svg','./maps/kepler-hunt.svg','./maps/kepler-maps.json',
  './docs/calendar.md', './docs/hunt.md', './docs/kepler.md', './docs/sylvain.md', './docs/live-guide.md','./docs/mystery-guide.md','./docs/session02.md'
];
const HOME = new URL('./',self.registration.scope).href;
const ALLOWED_PREFIX = new URL(self.registration.scope).pathname;
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    await Promise.all(FILES.map(async path => {
      try {
        const url = new URL(path,HOME);
        const response = await fetch(url.href,{cache:'reload'});
        if (response.ok) await cache.put(url.href,response);
      } catch (e) {
        // One missing reference must not block the rest of the offline workspace.
      }
    }));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys=await caches.keys();
    await Promise.all(keys.filter(name => name.startsWith('motw-keeper-shell-') && name!==VERSION).map(name=>caches.delete(name)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request=event.request;
  if (request.method!=='GET') return;
  const url=new URL(request.url);
  if (url.origin!==self.location.origin || !url.pathname.startsWith(ALLOWED_PREFIX)) return;
  event.respondWith((async () => {
    const cache=await caches.open(VERSION);
    if (request.mode==='navigate') {
      try {
        const response=await fetch(request);
        if (response.ok) { await cache.put(HOME,response.clone()); return response; }
      } catch (e) {}
      return await cache.match(HOME) || await cache.match(new URL('./index.html',HOME).href) || Response.error();
    }
    const hit=await cache.match(request,{ignoreSearch:false});
    if (hit) return hit;
    try {
      const response=await fetch(request);
      if (response.ok) await cache.put(request,response.clone());
      return response;
    } catch (e) { return Response.error(); }
  })());
});
