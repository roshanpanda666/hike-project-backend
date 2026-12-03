'use client'

import { useEffect } from 'react'

// Registers the service worker in production only: in dev it would cache
// Turbopack chunks and serve stale code.
export default function RegisterSW() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return
    // updateViaCache 'none': always fetch a fresh sw.js so updates roll out promptly
    navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).catch(() => {})
  }, [])
  return null
}
