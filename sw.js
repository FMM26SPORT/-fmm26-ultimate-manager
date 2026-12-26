const CACHE = 'fmm26-shell-v10';
const IMGC = 'fmm26-img-v1';
const IMG_MAX = 150;

self.addEventListener('install', event => {
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(key => key !== CACHE && key !== IMGC).map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);

  // Escudos e fotos de outros sites: guarda uma cópia para aparecer sem internet.
  if (url.origin !== self.location.origin) {
    if (event.request.destination === 'image' && (url.protocol === 'https:' || url.protocol === 'http:')) {
      event.respondWith(
        caches.open(IMGC).then(async cache => {
          const hit = await cache.match(event.request);
          if (hit) return hit;
          try {
            const res = await fetch(event.request);
            if (res && (res.ok || res.type === 'opaque')) {
              cache.put(event.request, res.clone());
              cache.keys().then(ks => {
                if (ks.length > IMG_MAX) ks.slice(0, ks.length - IMG_MAX).forEach(k => cache.delete(k));
              });
            }
            return res;
          } catch (e) {
            return Response.error();
          }
        })
      );
    }
    return;
  }

  if (event.request.mode === 'navigate' || url.pathname.endsWith('/index.html')) {
    event.respondWith(
      fetch(event.request).then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then(cache => cache.put('./index.html', copy));
        }
        return response;
      }).catch(() =>
        caches.match('./index.html').then(cached => cached || Response.error())
      )
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then(cached =>
      cached || fetch(event.request).then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then(cache => cache.put(event.request, copy));
        }
        return response;
      })
    )
  );
});
