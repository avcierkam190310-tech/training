// Speichert die komplette App für den Offline-Betrieb.
// Bei jeder Änderung an der App VERSION erhöhen, sonst behält das iPhone den alten Stand.
const VERSION = '1.0.0';
const CACHE = 'training-' + VERSION;
const FILES = ['./', 'index.html', 'app.css', 'anim.css', 'manifest.webmanifest', 'js/app.js', 'js/plan.js', 'js/logic.js', 'js/db.js', 'js/anim/vec.js', 'js/anim/draw.js', 'js/anim/figure.js', 'js/anim/props.js', 'js/anim/exercises.js', 'js/anim/player.js', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/start-1206x2622.png'];

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('training-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('message', e => { if (e.data === 'jetzt') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), page = e.request.mode === 'navigate';
    const hit = await c.match(page && !/\.\w+$/.test(new URL(e.request.url).pathname) ? './' : e.request, { ignoreSearch: true });
    return hit || fetch(e.request);
  })());
});
