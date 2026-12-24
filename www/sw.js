// Generated from scripts/sw.template.js by scripts/assets.js. Run `npm run assets` after changing anything in www.
const CACHE = 'bahi-5730beb1940d';
const FILES = ["./","css/app.css","fonts/anek-devanagari.woff2","fonts/anek-latin-ext.woff2","fonts/anek-latin.woff2","icons/icon-180.png","icons/icon-192.png","icons/icon-512.png","icons/icon.svg","icons/maskable-512.png","index.html","js/app.js","js/charts.js","js/forms.js","js/i18n.js","js/icons.js","js/logic.js","js/parser.js","js/platform.js","js/store.js","js/ui.js","js/views.js","manifest.webmanifest"];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('bahi-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const target = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith(caches.open(CACHE).then((c) => c.match(target, { ignoreSearch: true })).then((r) => r || fetch(e.request)));
});
