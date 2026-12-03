// TRACE offline support: every file the app loads is kept, so it keeps working
// without internet after the first use. Pages are fetched network-first for updates;
// content-hashed assets come from the cache.
// Bump when a file in public/ changes under the same name (icons, fonts, the model), so devices fetch it again.
const CACHE = 'trace-v2'
const CORE = [
  '/app/', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/apple-touch-icon.png',
  '/brand/trace-wordmark.png', '/brand/trace-mark.png',
  '/fonts/BebasNeue-Regular.woff2', '/fonts/Roboto-Regular.ttf', '/fonts/Roboto-Medium.ttf', '/fonts/Roboto-Bold.ttf',
  // The first-start slides.
  '/site/photo.webp', '/site/primary.webp', '/site/inner.webp', '/site/fills.webp', '/site/tones.webp', '/site/stencil.webp',
]

self.addEventListener('install', (event) => {
  self.skipWaiting()
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).catch(() => undefined))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return
  if (req.mode === 'navigate') {
    const cached = () => caches.match(req).then((hit) => hit || caches.match('/app/'))
    event.respondWith(
      fetch(req)
        .then((res) => {
          // A server error (during a deploy or an outage) must not replace the working app.
          if (res.status >= 500) return cached().then((hit) => hit || res)
          if (res.ok) {
            const copy = res.clone()
            caches.open(CACHE).then((c) => c.put(req, copy))
          }
          return res
        })
        .catch(cached),
    )
    return
  }
  event.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) {
        const copy = res.clone()
        caches.open(CACHE).then((c) => c.put(req, copy))
      }
      return res
    })),
  )
})
