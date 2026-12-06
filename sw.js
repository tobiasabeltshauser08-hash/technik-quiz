// Service Worker: speichert die App, damit sie auch offline läuft.
// Nach Änderungen an den Dateien die Versionsnummer erhöhen.
const CACHE = 'technik-quiz-v2';
const FILES = [
  './', 'index.html', 'style.css', 'manifest.webmanifest',
  'js/app.js', 'js/questions.js', 'js/generators.js',
  'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png',
];
const EXTERN = 'technik-quiz-extern';
const EXTERN_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      // Nur eigene alte Caches löschen: andere Apps liegen auf derselben github.io-Adresse
      .then(keys => Promise.all(keys.filter(k => k.startsWith('technik-quiz-') && k !== CACHE && k !== EXTERN).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (EXTERN_HOSTS.includes(url.hostname)) {
    e.respondWith(caches.open(EXTERN).then(async cache => {
      const hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok || res.type === 'opaque') cache.put(req, res.clone());
      return res;
    }));
    return;
  }
  if (url.origin !== location.origin) return;
  // Erst aus dem Speicher antworten, im Hintergrund aktualisieren.
  e.respondWith(caches.open(CACHE).then(async cache => {
    const cached = await cache.match(req, { ignoreSearch: true });
    const network = fetch(req)
      .then(res => {
        if (res.ok) cache.put(req, res.clone());
        return res;
      })
      .catch(() => cached ?? new Response('', { status: 404 }));
    return cached ?? network;
  }));
});
