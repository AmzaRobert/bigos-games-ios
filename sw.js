// Service worker pentru versiunea web (iPhone / browser): merge și offline,
// iar la fiecare deschidere ia în fundal fișierele noi (update automat).
const CACHE = 'bigos-web-1.9.56';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(['./', './index.html', './styles.css', './menu.js', './version.js', './config.js', './account.js', './vendor/supabase.js', './assets/logo.png']).catch(() => {}))); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;   // Supabase, Google etc. trec direct
  const html = r.mode === 'navigate' || /\.(html|js|css|json|webmanifest)$/.test(u.pathname);
  if (html) {
    // rețea întâi (update imediat), cache dacă nu e internet
    e.respondWith(fetch(r, { cache: 'no-cache' }).then(res => { const c = res.clone(); caches.open(CACHE).then(x => x.put(r, c)); return res; }).catch(() => caches.match(r, { ignoreSearch: true }).then(m => m || caches.match('./index.html'))));
  } else {
    e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => { const c = res.clone(); caches.open(CACHE).then(x => x.put(r, c)); return res; })));
  }
});
