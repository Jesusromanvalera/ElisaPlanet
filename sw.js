'use strict';
// ElisaPlanet: funciona sin conexión
const CACHE = 'elisaplanet-c0c3ab3a';
const BASICOS = ['./', 'index.html'];
const EXTRAS = ["manifest.webmanifest", "apple-touch-icon.png", "icon-192.png", "icon-512.png", "maskable-512.png"];
const guardar = async (c, u) => {
  let res = await fetch(new Request(u, { cache: 'reload' }));
  if (!res.ok) throw new Error('No se pudo guardar ' + u);
  // Algunos alojamientos redirigen index.html: se guarda una copia limpia
  if (res.redirected) res = new Response(await res.blob(), { status: 200, headers: res.headers });
  return c.put(u, res);
};
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(async c => {
    await Promise.all(BASICOS.map(u => guardar(c, u)));
    // Si falta un icono, la app sigue funcionando
    await Promise.all(EXTRAS.map(u => guardar(c, u).catch(() => {})));
  }));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(k => Promise.all(k.filter(x => x.startsWith('elisaplanet-') && x !== CACHE).map(x => caches.delete(x))))
    .then(() => self.clients.claim()));
});
self.addEventListener('message', e => { if (e.data === 'saltar') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try { return await fetch(req); }
    catch (err) { if (req.mode === 'navigate') return c.match('index.html'); throw err; }
  }));
});
