/* Работа приложения «Древо мыслей» без интернета.
   Страница: сначала из сети, без сети — сохранённая копия.
   Цитаты из Google-таблицы: последний полученный список хранится в телефоне. */
var V = 'v1';
var CORE = 'drevo-core-' + V, DATA = 'drevo-data-' + V, OTHER = 'drevo-other-' + V;
var KEEP = [CORE, DATA, OTHER];
var PRECACHE = ['/', '/tsitaty.txt', '/manifest.webmanifest', '/app/icon-192.png', '/app/apple-touch-icon.png', '/app/install.js'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CORE).then(function (c) { return c.addAll(PRECACHE); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (names) {
    return Promise.all(names.filter(function (n) { return KEEP.indexOf(n) < 0; }).map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});

function networkFirst(req, cacheName, key) {
  return fetch(req).then(function (res) {
    if (res && res.ok) { var copy = res.clone(); caches.open(cacheName).then(function (c) { c.put(key, copy); }); }
    return res;
  }).catch(function () {
    return caches.match(key).then(function (hit) { return hit || Response.error(); });
  });
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  var same = url.origin === self.location.origin;

  // страница
  if (req.mode === 'navigate' || (same && (url.pathname === '/' || url.pathname === '/index.html'))) {
    e.respondWith(networkFirst(req, CORE, '/'));
    return;
  }
  // цитаты и отзывы из Google-таблицы (только чтение)
  if (url.host === 'script.google.com' && url.searchParams.get('action') === 'data') {
    e.respondWith(networkFirst(req, DATA, 'drevo-data'));
    return;
  }
  // всё остальное своё и шрифты: из памяти, в фоне обновляем
  if (same || url.host === 'fonts.googleapis.com' || url.host === 'fonts.gstatic.com') {
    e.respondWith(caches.open(OTHER).then(function (c) {
      return c.match(req).then(function (hit) {
        var net = fetch(req).then(function (res) {
          if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone());
          return res;
        }).catch(function () { return hit; });
        return hit || net;
      });
    }));
  }
});
