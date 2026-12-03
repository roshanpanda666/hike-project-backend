// Pure helpers for lib/news.js (GNews search API). No 'server-only' or 'use cache' here,
// so scripts/test-news.mjs can import this file with plain node.

export const GNEWS_URL = 'https://gnews.io/api/v4/search'
export const MAX_QUERY = 200 // GNews limit for q
export const MAX_ARTICLES = 6

// Things a hiker would want to know before going. Ordered by importance:
// terms at the end are dropped first if the query gets too long.
export const HIKER_TERMS = [
  'weather', 'snowfall', 'landslide', 'flood', 'avalanche', 'road closure', 'closed',
  'trek', 'trekking', 'hiking', 'trail', 'permit', 'tourism', 'tourists', 'rain', 'storm',
]

// "Shenandoah National Park, VA" -> "Shenandoah National Park". The part before the first
// comma is the most specific name; requiring the whole string as a phrase finds nothing.
// Keeps only letters, digits, spaces, hyphens and apostrophes so the phrase can be quoted safely.
export function placeName(location) {
  const first = String(location || '').split(/[,;/|(]/)[0]
  return first
    .replace(/[^\p{L}\p{N}\s'-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80)
}

// GNews: OR binds tighter than AND; terms with non-alphanumerics must be quoted.
const term = (t) => (/^[\p{L}\p{N}]+$/u.test(t) ? t : `"${t}"`)

// Focused query: the place AND any hiker term, kept under the 200 character limit.
export function buildQuery(location, terms = HIKER_TERMS) {
  const place = placeName(location)
  if (!place) return null
  const head = `"${place}" AND (`
  const parts = []
  for (const t of terms) {
    const next = [...parts, term(t)]
    if ((head + next.join(' OR ') + ')').length > MAX_QUERY) break
    parts.push(term(t))
  }
  return parts.length ? head + parts.join(' OR ') + ')' : buildPlainQuery(location)
}

// Fallback: just the place name.
export function buildPlainQuery(location) {
  const place = placeName(location)
  return place ? `"${place}"` : null
}

// Search parameters, without the key: it goes in the X-Api-Key header so it never sits in a URL.
export function searchParams(q) {
  return new URLSearchParams({ q, lang: 'en', sortby: 'publishedAt', max: '10', in: 'title,description' })
}

const httpUrl = (value) => {
  try {
    const u = new URL(String(value))
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null
  } catch {
    return null
  }
}

const clean = (value) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '')

// GNews response -> [{ title, url, source, publishedAt, description }], newest first,
// without duplicates (same url, or same title from several outlets), at most `max`.
export function normalizeArticles(body, max = MAX_ARTICLES) {
  const list = Array.isArray(body?.articles) ? body.articles : []
  const seenUrls = new Set()
  const seenTitles = new Set()
  const out = []
  for (const a of list) {
    const title = clean(a?.title)
    const url = httpUrl(a?.url)
    if (!title || !url) continue
    const titleKey = title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
    if (seenUrls.has(url) || seenTitles.has(titleKey)) continue
    seenUrls.add(url)
    seenTitles.add(titleKey)
    const time = Date.parse(a?.publishedAt)
    out.push({
      title,
      url,
      source: clean(a?.source?.name) || hostOf(url),
      publishedAt: Number.isFinite(time) ? new Date(time).toISOString() : null,
      description: clean(a?.description).slice(0, 300),
    })
  }
  // Articles without a date go last
  out.sort((x, y) => (y.publishedAt ? Date.parse(y.publishedAt) : 0) - (x.publishedAt ? Date.parse(x.publishedAt) : 0))
  return out.slice(0, max)
}

function hostOf(url) {
  return new URL(url).hostname.replace(/^www\./, '')
}

// Absolute date for display. Fixed locale and time zone so server output is deterministic.
export function formatPublished(iso) {
  const time = Date.parse(iso)
  if (!Number.isFinite(time)) return null
  return new Date(time).toLocaleString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC',
  }) + ' UTC'
}
