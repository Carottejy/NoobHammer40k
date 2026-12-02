importScripts('./version.js');
const CACHE = 'noobhammer40k-' + APP_VERSION;
const ASSETS = ['./', './index.html', './style.css', './text.js', './engine.js', './effects.js', './data.js', './importer.js', './alnpdf.js', './wahapedia.js', './loadout.js', './kwfilter.js', './pdfexport.js', './data/abilsum.js', './data/armyrules.js', './tts-export.js', './battle-data.js', './data/images.js', './sync-config.js', './rules11.js', './data/wahapedia/index.js', './version.js', './lib/pdf.classic.js', './lib/pdf.worker.classic.js', './app.js', './manifest.webmanifest',
  './icons/accueil.jpg', './icons/codex.png', './icons/bolter.png', './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png'];

self.addEventListener('install', (e) => {
  /* pré-cache avec des fichiers frais (on contourne le cache HTTP) */
  e.waitUntil(caches.open(CACHE).then((c) => Promise.allSettled(ASSETS.map((u) => c.add(new Request(u, { cache: 'reload' }))))));
});
self.addEventListener('message', (e) => { if (e.data === 'SKIP_WAITING') self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
/* Stale-while-revalidate : réponse immédiate depuis le cache, mise à jour en arrière-plan (réseau seul si absent du cache). */
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  if (new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request, { cache: 'no-cache' }).then((res) => {
      if (res && res.ok) cache.put(e.request, res.clone()).catch(() => {});
      return res;
    });
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    try { return await net; } catch (err) { return (await cache.match('./index.html')) || Response.error(); }
  })());
});
