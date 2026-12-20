// Vialo service worker: pages network-first (updates arrive right away), assets stale-while-revalidate.
const V = 'vialo2-35';
const ASR = 'vialo-asr-1';
const AUDIO = 'vialo-audio-5';   // recorded voice clips: cache-first, kept across app updates   // big speech-recognition runtime: cache-first, kept across app updates
const SHELL = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/util.js', 'js/icons.js', 'js/tiles.js', 'js/store.js', 'js/srs.js', 'js/content.js', 'js/audio.js',
  'js/session.js', 'js/ex.js', 'js/asr.js', 'js/akey.js', 'js/fx.js', 'js/gate.js', 'js/vocab.js', 'js/coach.js', 'js/pics.js', 'js/spain.js', 'js/world.js', 'js/ambient.js', 'data/trips.json', 'data/life.json', 'data/barrio.json', 'data/casa.json', 'js/vendor/fsrs.mjs',
  'js/screens/home.js', 'js/screens/run.js', 'js/screens/games.js', 'js/screens/review.js', 'js/screens/me.js', 'js/screens/onboarding.js', 'js/screens/coach.js', 'js/screens/pron.js', 'js/screens/talk.js', 'js/screens/life.js', 'js/screens/barrio.js', 'js/screens/casa.js', 'js/screens/paseo.js',
  'data/core.json', 'data/a1.json', 'data/x-a1.json', 'data/lex.json', 'data/talk.json', 'data/wicons.json',
  'fonts/fraunces-latin-full-normal.woff2', 'fonts/bricolage-grotesque-latin-wght-normal.woff2',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  // cache: 'reload' skips the browser's HTTP cache, so an update never mixes old and new files
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => (k !== V && (k.startsWith('vialo2-') || /^vialo-v\d/.test(k))) || (k.startsWith('vialo-audio-') && k !== AUDIO)).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.href.startsWith('https://cdn.jsdelivr.net/npm/@huggingface/transformers@')) {
    e.respondWith(caches.open(ASR).then(async c => (await c.match(req)) || fetch(req).then(res => { if (res.ok) c.put(req, res.clone()); return res; })));
    return;
  }
  if (url.origin !== location.origin) return;
  if (!url.pathname.startsWith(new URL(self.registration.scope).pathname) || url.pathname.includes('/klassiek/')) return;

  if (url.pathname.includes('/vendor/asr/')) {
    if (url.pathname.includes('/models/')) return;   // transformers.js keeps its own model cache
    e.respondWith(caches.open(ASR).then(async c => (await c.match(req)) || fetch(req).then(res => { if (res.ok) c.put(req, res.clone()); return res; })));
    return;
  }
  if (url.pathname.includes('/audio/')) {
    e.respondWith(caches.open(AUDIO).then(async c => (await c.match(req)) || fetch(req).then(res => { if (res.ok) c.put(req, res.clone()); return res; })));
    return;
  }
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(res => { const copy = res.clone(); caches.open(V).then(c => c.put(req, copy)); return res; })
      .catch(() => caches.match(req).then(r => r || caches.match('index.html'))));
    return;
  }
  e.respondWith(caches.open(V).then(async c => {
    const hit = await c.match(req);
    const net = fetch(req).then(res => { if (res.ok) c.put(req, res.clone()); return res; }).catch(() => hit);
    return hit || net;
  }));
});
