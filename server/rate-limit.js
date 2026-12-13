import { HttpError } from './http.js'

// Small in-memory fixed-window rate limiter for login and signup.
// It is per server process: with several instances behind a load balancer, each keeps its own
// counts, so move this to a shared store (Redis, MongoDB) if the app is ever scaled out.
const buckets = (globalThis.__rateLimits ??= new Map())

function bucket(key, windowMs) {
  const now = Date.now()
  let b = buckets.get(key)
  if (!b || b.resetAt <= now) {
    b = { count: 0, resetAt: now + windowMs }
    buckets.set(key, b)
  }
  // drop expired buckets now and then so the map cannot grow without bound
  if (buckets.size > 10_000) for (const [k, v] of buckets) if (v.resetAt <= now) buckets.delete(k)
  return b
}

const tooMany = (b) => {
  const minutes = Math.max(1, Math.ceil((b.resetAt - Date.now()) / 60_000))
  return new HttpError(429, `Too many attempts. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`)
}

// Counts one attempt and throws 429 once `limit` attempts were made in the window.
export function hit(key, limit, windowMs) {
  const b = bucket(key, windowMs)
  if (b.count >= limit) throw tooMany(b)
  b.count++
}

// Throws 429 if `limit` attempts were already counted, without counting this one.
export function check(key, limit, windowMs) {
  const b = bucket(key, windowMs)
  if (b.count >= limit) throw tooMany(b)
}

export function reset(key) {
  buckets.delete(key)
}
