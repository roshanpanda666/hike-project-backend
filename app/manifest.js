import { APP_NAME, TAGLINE } from '@/lib/brand'

// Web app manifest, served by Next at /manifest.webmanifest and linked in <head> automatically.
export default function manifest() {
  return {
    id: '/',
    name: APP_NAME,
    short_name: APP_NAME,
    description: TAGLINE,
    start_url: '/hikes',
    scope: '/',
    display: 'standalone',
    orientation: 'any',
    // splash screen uses the light canvas; title bar uses the brand teal
    background_color: '#f6f6f2',
    theme_color: '#0f766e',
    categories: ['travel', 'sports', 'social'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      // full-bleed teal with the art inside the safe zone, so Android can crop it to any shape
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Hikes', url: '/hikes', icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }] },
      { name: 'People', url: '/people', icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }] },
      { name: 'Profile', url: '/profile', icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }] },
    ],
  }
}
