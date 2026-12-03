// Trailkin service worker: offline fallback page plus cache-first for immutable assets.
// HTML pages are never stored (they carry the logged-in user's data); only /offline is,
// and it is fetched without cookies so it holds no user data.

const VERSION = 'v1'
const CACHE = `trailkin-${VERSION}`
const OFFLINE_URL = '/offline'
const PRECACHE = [
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/maskable-512.png',
  '/icons/apple-touch-icon.png',
  '/icon.svg',
]

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE)
    await cache.addAll(PRECACHE)
    // credentials 'omit': the nav renders logged out, so no user data lands in the cache
    const res = await fetch(new Request(OFFLINE_URL, { credentials: 'omit', cache: 'reload' }))
    if (!res.ok) throw new Error(`offline page: ${res.status}`)
    const html = await res.clone().text()
    await cache.put(OFFLINE_URL, res)
    // also cache the CSS, JS and fonts the offline page links to, so it renders styled
    const assets = [...new Set(html.match(/\/_next\/static\/[^"'\s)\\]+/g) || [])]
    await Promise.all(assets.map((url) => cache.add(url).catch(() => {})))
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(keys.filter((k) => k.startsWith('trailkin-') && k !== CACHE).map((k) => caches.delete(k)))
    if (self.registration.navigationPreload) await self.registration.navigationPreload.enable()
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  // only GET; POSTs (server actions, forms) go straight to the network
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  // API calls and user uploads: default network behaviour
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/uploads/')) return

  if (request.mode === 'navigate') {
    event.respondWith(networkFirstPage(event))
    return
  }

  // hashed build output and icons never change under the same URL
  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/') || url.pathname === '/icon.svg') {
    event.respondWith(cacheFirst(request))
  }
})

// Network for pages (never cached); the offline page when the network fails.
async function networkFirstPage(event) {
  try {
    const preload = await event.preloadResponse
    if (preload) return preload
    return await fetch(event.request)
  } catch {
    const cached = await caches.match(OFFLINE_URL)
    return cached || new Response('You are offline', { status: 503, headers: { 'Content-Type': 'text/plain' } })
  }
}

async function cacheFirst(request) {
  const cached = await caches.match(request)
  if (cached) return cached
  const res = await fetch(request)
  if (res.ok && res.type === 'basic') {
    const copy = res.clone()
    caches.open(CACHE).then((cache) => cache.put(request, copy))
  }
  return res
}
