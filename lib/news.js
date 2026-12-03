import 'server-only'
import { cacheLife } from 'next/cache'
import { GNEWS_URL, buildQuery, buildPlainQuery, placeName, searchParams, normalizeArticles } from './news-core'

// Local news for a trail's area from GNews (free plan: 100 requests a day, 1 per second,
// non-commercial use). Each place is cached for 15 minutes so the quota lasts.

export async function getLocalNews(location) {
  if (!process.env.GNEWS_API_KEY) return { status: 'no-key', articles: [] }
  // Same place written differently ("shimla", "Shimla, HP") shares one cache entry
  const place = placeName(location).toLowerCase()
  if (!place) return { status: 'empty', articles: [] }
  return fetchNews(place)
}

async function fetchNews(place) {
  'use cache'

  let result = await search(buildQuery(place))
  // The focused query can be too narrow for small places: try the name alone
  if (result.status === 'empty') result = await search(buildPlainQuery(place))

  if (result.status === 'error') {
    // Retry soon instead of hiding news for 15 minutes
    cacheLife({ stale: 30, revalidate: 60, expire: 120 })
  } else {
    cacheLife({ stale: 300, revalidate: 900, expire: 3600 })
  }
  return result
}

// GNews allows 1 request per second on the free plan; space requests from this server out.
let nextSlot = 0
async function waitForSlot() {
  const now = Date.now()
  const wait = Math.max(0, nextSlot - now)
  nextSlot = Math.max(now, nextSlot) + 1100
  if (wait) await new Promise((resolve) => setTimeout(resolve, wait))
}

async function search(q) {
  if (!q) return { status: 'empty', articles: [] }
  await waitForSlot()
  try {
    const res = await fetch(`${GNEWS_URL}?${searchParams(q)}`, {
      // Key in a header, never in the URL, so it cannot leak through logs or error messages
      headers: { 'X-Api-Key': process.env.GNEWS_API_KEY },
      signal: AbortSignal.timeout(6000),
    })
    if (!res.ok) {
      // 401 bad key, 403 quota used up, 429 too many per second
      console.warn(`GNews request failed with status ${res.status}`)
      return { status: 'error', articles: [] }
    }
    const articles = normalizeArticles(await res.json())
    return { status: articles.length ? 'ok' : 'empty', articles }
  } catch (err) {
    console.warn(`GNews request failed: ${err?.name || 'error'}`)
    return { status: 'error', articles: [] }
  }
}
