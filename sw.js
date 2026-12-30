// Keeps a copy of the app on the phone, so it opens without internet.
// With internet it always fetches the newest files first, so updates arrive by themselves.
const CACHE = 'fudoshin-keiko';
const FILES = ['./', 'index.html', 'style.css', 'config.js', 'app.js', 'store.js', 'core.js', 'demo.js', 'manifest.webmanifest', 'files/preact.js', 'files/logo.png', 'files/osensei.jpg', 'files/logo-small.png', 'files/aikido.svg', 'files/fudoshin.svg', 'files/icon-180.png', 'files/icon-192.png', 'files/zen-latin-400.woff2', 'files/zen-latin-700.woff2', 'files/zen-latin-900.woff2', 'files/zen-latin-ext-400.woff2', 'files/zen-latin-ext-700.woff2', 'files/zen-latin-ext-900.woff2'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const fixed = /\.(woff2|png|svg)$/.test(url.pathname);
  e.respondWith((async () => {
    const cache = await caches.open(CACHE), old = await cache.match(e.request, { ignoreSearch: true });
    if (fixed && old) return old;
    const fresh = fetch(e.request, { cache: 'no-cache' }).then((r) => { if (r.ok) cache.put(url.origin + url.pathname, r.clone()); return r; });
    if (!old) return fresh.catch(async () => (await cache.match('index.html')) || Response.error());
    fresh.catch(() => {});
    // on a slow connection, do not keep the member waiting
    return Promise.race([fresh.then((r) => (r.ok ? r : old)), new Promise((ok) => setTimeout(() => ok(old), 2500))]).catch(() => old);
  })());
});
