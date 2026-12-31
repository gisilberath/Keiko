// Keeps a copy of the app on the phone, so it opens without internet.
// With internet it gets the newest files at every opening. "Update now" does the same while the app is open.
// Keiko records are not kept here: they are sent to and read from the Google Sheet as before.
const VERSION = '14'; // change this to send an urgent fix to every phone at its next opening
const CACHE = 'fudoshin-keiko';
const FILES = ['./', 'index.html', 'style.css', 'config.js', 'app.js', 'store.js', 'core.js', 'demo.js', 'manifest.webmanifest', 'files/preact.js', 'files/logo.png', 'files/osensei.jpg', 'files/logo-small.png', 'files/aikido.svg', 'files/fudoshin.svg', 'files/icon-180.png', 'files/icon-192.png', 'files/zen-latin-400.woff2', 'files/zen-latin-700.woff2', 'files/zen-latin-900.woff2', 'files/zen-latin-ext-400.woff2', 'files/zen-latin-ext-700.woff2', 'files/zen-latin-ext-900.woff2'];
const fixed = (f) => /\.(woff2|png|svg)$/.test(f), full = (f) => new URL(f, self.location).href;
const read = async (c, n) => { const r = await c.match(full('__' + n)); return r ? +(await r.text()) : 0; }, mark = (c, n) => c.put(full('__' + n), new Response(String(Date.now())));
const same = (a, b) => { if (a.byteLength !== b.byteLength) return false; const x = new Uint8Array(a), y = new Uint8Array(b); return x.every((v, i) => v === y[i]); };
let busy;
// fetch every file, and swap them in only when all of them arrived, so an old and a new file never mix
function refresh() {
  return busy || (busy = (async () => {
    const c = await caches.open(CACHE), got = [];
    await Promise.all(FILES.map(async (f) => {
      const old = await c.match(full(f)); if (old && fixed(f)) return;
      const r = await fetch(full(f), { cache: 'no-cache' }); if (!r.ok) throw new Error(f);
      if (!old || !same(await r.clone().arrayBuffer(), await old.arrayBuffer())) got.push([full(f), r]);
    }));
    await Promise.all(got.map(([u, r]) => c.put(u, r)));
    if (got.length) await mark(c, 'changed');
    return got.length > 0;
  })().finally(() => { busy = null; }));
}
self.addEventListener('install', (e) => e.waitUntil((async () => { const c = await caches.open(CACHE); await c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))); await mark(c, 'changed'); await self.skipWaiting(); })()));
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('message', (e) => {
  const q = e.data || {}; if (!q.check) return;
  e.waitUntil((async () => {
    try { const now = await refresh(), c = await caches.open(CACHE); e.ports[0].postMessage({ ok: true, changed: now || (await read(c, 'changed')) > q.born }); } catch (x) { e.ports[0].postMessage({ ok: false }); }
  })());
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const got = (async () => {
    const cache = await caches.open(CACHE), old = await cache.match(e.request, { ignoreSearch: true });
    if (old && fixed(url.pathname)) return { r: old };
    const fresh = fetch(e.request, { cache: 'no-cache' }), saved = fresh.then(async (r) => {
      if (!r.ok) return;
      const at = url.origin + url.pathname, was = await cache.match(at), copy = r.clone(), differs = was && !same(await r.clone().arrayBuffer(), await was.arrayBuffer());
      await cache.put(at, copy); if (differs) await mark(cache, 'changed');
    }).catch(() => {});
    if (!old) return { r: await fresh.catch(async () => (await cache.match('index.html')) || Response.error()), saved };
    // on a slow connection, do not keep the member waiting
    return { r: await Promise.race([fresh.then((r) => (r.ok ? r.clone() : old)), new Promise((ok) => setTimeout(() => ok(old), 2500))]).catch(() => old), saved };
  })();
  e.respondWith(got.then((x) => x.r));
  e.waitUntil(got.then((x) => x.saved));
});
