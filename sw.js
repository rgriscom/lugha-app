// App shell + pack.json are saved on first visit. Media is saved when played/seen, or in bulk from the Offline tab.
const SHELL = 'shell-v1', MEDIA = 'media-swa';
const FILES = ['./', 'style.css', 'app.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'packs/swa/pack.json'];
self.addEventListener('install', e => e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES.map(f => new Request(f, {cache: 'reload'})))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('shell-') && k !== SHELL).map(k => caches.delete(k)))).then(() => self.clients.claim())));

// <audio> asks for byte ranges; caches only hold whole files, so slice them here.
async function ranged(req, res) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') || '');
  if (!m || (!m[1] && !m[2])) return res;
  const b = await res.blob(), size = b.size;
  const start = m[1] ? +m[1] : Math.max(0, size - +m[2]);
  const end = m[1] && m[2] ? Math.min(+m[2], size - 1) : size - 1;
  if (start >= size) return new Response(null, {status: 416, headers: {'Content-Range': `bytes */${size}`}});
  return new Response(b.slice(start, end + 1), {status: 206, headers: {'Content-Type': res.headers.get('Content-Type') || 'audio/mpeg', 'Content-Length': end - start + 1, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Accept-Ranges': 'bytes'}});
}
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    if (/\/packs\/.+\.(mp3|jpg)$/.test(url.pathname)) {
      const c = await caches.open(MEDIA), hit = await c.match(url.pathname);
      if (hit) return ranged(e.request, hit);
      const res = await fetch(url.pathname);            // whole file, not the range
      if (res.status === 200) { try { await c.put(url.pathname, res.clone()); } catch {} } // storage full: still play it
      return ranged(e.request, res);
    }
    const c = await caches.open(SHELL);
    const key = e.request.mode === 'navigate' ? './' : url.pathname;
    const hit = await c.match(key, {ignoreSearch: true});
    if (!hit) return fetch(e.request);
    // Open instantly from the saved copy; fetch any update quietly for next time.
    e.waitUntil(fetch(key, {cache: 'no-cache'}).then(r => r.status === 200 && c.put(key, r)).catch(() => {}));
    return hit;
  })());
});
