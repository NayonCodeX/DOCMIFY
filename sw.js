/* Docmify service worker: cache-first for the same-origin app shell only.
 * PDF.js and pdf-lib are vendored locally under vendor/ and cached here,
 * so the app works fully offline. Cross-origin requests are never cached. */
var CACHE = 'docmify-v3';
var FILES = ['index.html', 'styles.css', 'app.js', 'manifest.json', 'icon.svg',
  'vendor/pdf.min.js', 'vendor/pdf.worker.min.js', 'vendor/pdf-lib.min.js'];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) { return cache.addAll(FILES); }).catch(function () {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    })
  );
  self.clients.claim();
});

function isNavigationRequest(request) {
  if (request.mode === 'navigate') return true;
  var accept = '';
  if (request.headers && typeof request.headers.get === 'function') {
    accept = request.headers.get('Accept') || '';
  }
  return accept.indexOf('text/html') !== -1;
}

self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET') return;
  var url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return; /* cross-origin requests: network only, never cached */
  event.respondWith(
    caches.match(event.request).then(function (cached) {
      return cached || fetch(event.request).then(function (res) {
        /* Only cache successful responses. */
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (cache) { cache.put(event.request, copy); }).catch(function () {});
        }
        return res;
      }).catch(function () {
        /* Offline fallback: index.html only for navigations, so a failed
         * CSS/JS/vendor request never returns an HTML document. */
        if (isNavigationRequest(event.request)) return caches.match('index.html');
        return Promise.reject(new Error('offline'));
      });
    })
  );
});
