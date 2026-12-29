// Service worker pentru versiunea web (iPhone / browser): merge și offline,
// iar la fiecare deschidere ia în fundal fișierele noi (update automat).
const CACHE = 'bigos-web-1.9.70';
const CORE = ['./', './index.html', './styles.css', './dark.css', './theme.js', './version.js', './menu.js', './config.js', './content.js', './account.js', './timer.js', './rewards.js', './motion.js', './plus.js', './sfx.js', './vendor/supabase.js', './vendor/qr.js', './assets/logo.png', './assets/burger.webp', './assets/mozza.webp', './assets/flappy.webp', './assets/slot.webp', './assets/tycoon.webp', './fonts/oswald-latin-700-normal.woff2', './fonts/oswald-latin-ext-700-normal.woff2', './fonts/nunito-latin-600-normal.woff2', './fonts/nunito-latin-800-normal.woff2', './fonts/nunito-latin-ext-800-normal.woff2', './fonts/nunito-latin-ext-600-normal.woff2'];
const keep = (r, res) => { if (res.ok && res.status === 200) { const c = res.clone(); caches.open(CACHE).then(x => x.put(r, c)).catch(() => {}); } return res; }; // salvăm doar răspunsuri bune
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => Promise.all(CORE.map(u => fetch(u, { cache: 'no-cache' }).then(r => r.ok && c.put(u, r)).catch(() => {}))))); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || /\/descarca\//.test(u.pathname) || r.headers.has('range')) return;   // Supabase, Google etc. trec direct
  const html = r.mode === 'navigate' || /\.(html|js|css|json|webmanifest)$/.test(u.pathname);
  if (html) {
    // rețea întâi (update imediat), cache dacă nu e internet
    e.respondWith(fetch(r, { cache: 'no-cache' }).then(res => res.ok ? keep(r, res) : caches.match(r, { ignoreSearch: true }).then(m => m || res)).catch(() => caches.match(r, { ignoreSearch: true }).then(m => m || (r.mode === 'navigate' ? caches.match('./index.html') : Response.error()))));
  } else {
    e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => keep(r, res))));
  }
});
