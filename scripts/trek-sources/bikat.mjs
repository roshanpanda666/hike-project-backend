// Bikat Adventures (https://www.bikatadventures.com)
// robots.txt: "User-agent: *  Allow: /" and disallows account, booking and admin paths
// (/BookNow/, /Account/Login, /Itineraries, /Dates, ...). Trek pages live at /Home/Itinerary/<slug>,
// which is allowed. The website terms and conditions cover bookings and cancellations and say
// nothing about automated access. Trek pages come from the official sitemap.
// The site's contact email is hidden behind Cloudflare email protection (an anti-harvesting
// measure), so we do not decode it and store no email for this operator.
import { decodeEntities, textOf, truncate, altitudeMetres, days, amount } from './util.mjs'

const SITE = 'https://www.bikatadventures.com'
const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 }

// sitemap.xml -> trek itinerary pages (courses, cycling and camps are left out)
export function parseSitemap(xml) {
  const urls = [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => decodeEntities(m[1]))
  return [...new Set(urls.filter((u) => /^https:\/\/www\.bikatadventures\.com\/Home\/Itinerary\/[a-z0-9-]*trek[a-z0-9-]*$/i.test(u)))]
}

function hash(text) {
  let h = 0
  for (const c of text) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return h
}

const first = (html, re) => {
  const m = html.match(re)
  return m ? textOf(m[1]) : ''
}

// "December 2026" + "24 Dec - 29 Dec ( OPEN )" -> { start, end, status } in UTC
function toBatch(monthLabel, range) {
  const head = monthLabel.match(/([a-z]+)\s+(\d{4})/i)
  const m = range.match(/(\d{1,2})\s*([a-z]{3})[a-z]*\s*-\s*(\d{1,2})\s*([a-z]{3})[a-z]*(?:\s*\(\s*([a-z ]+?)\s*\))?/i)
  if (!head || !m) return null
  const year = Number(head[2])
  const startMonth = MONTHS[m[2].toLowerCase()]
  const endMonth = MONTHS[m[4].toLowerCase()]
  if (startMonth === undefined || endMonth === undefined) return null
  const start = new Date(Date.UTC(year, startMonth, Number(m[1])))
  // a batch that starts in December and ends in January ends the next year
  const end = new Date(Date.UTC(endMonth < startMonth ? year + 1 : year, endMonth, Number(m[3])))
  return { start, end, status: (m[5] || '').toLowerCase() }
}

// Batches listed under "Available Batches": month headings followed by date ranges.
export function parseBatches(html) {
  const from = html.indexOf('available-batch-collapse')
  if (from < 0) return []
  const to = html.indexOf('Available batch container End', from)
  const block = html.slice(from, to > from ? to : undefined)
  const batches = []
  let month = ''
  const re = /heading-available-buttton-mobile"[^>]*>([\s\S]*?)<\/h3>|date-book-click"[^>]*>([\s\S]*?)<span/g
  for (const m of block.matchAll(re)) {
    if (m[1] !== undefined) month = textOf(m[1])
    else {
      const batch = toBatch(month, textOf(m[2]))
      if (batch) batches.push(batch)
    }
  }
  const seen = new Set()
  return batches
    .filter((b) => !seen.has(+b.start) && seen.add(+b.start))
    .sort((a, b) => a.start - b.start)
}

// One itinerary page -> trek facts, or null when it is not a trek page.
export function parseTrekPage(html, url) {
  const name = first(html, /<h1[^>]*class="caption-heading"[^>]*>([\s\S]*?)<\/h1>/)
  if (!name) return null

  const fee = html.match(/data-trek-fee="([\d.]+)"/)
  const route = first(html, /class="place-to-from"[^>]*>([\s\S]*?)<\/span>/)
  const [from, to] = route.split(/\s+to\s+/i).map((s) => s.trim())
  const description = html.match(/<meta name="description" content="([^"]*)"/)

  return {
    name,
    url,
    region: first(html, /itemprop="address"[^>]*>\s*<span>([^<]+)<\/span>/),
    location: from && to && from.toLowerCase() !== to.toLowerCase() ? `${from} to ${to}` : from || '',
    durationDays: days(first(html, /itemprop="dateCreated"[^>]*>([\s\S]*?)<\/span>/)),
    difficulty: first(html, /Grade:\s*<span[^>]*>([\s\S]*?)<\/span>/),
    maxAltitudeM: altitudeMetres(first(html, /class="max-alt-text"[^>]*>([\s\S]*?)<\/span>/)),
    price: fee ? amount(fee[1]) : undefined,
    currency: fee ? 'INR' : '',
    batches: parseBatches(html),
    description: description ? truncate(decodeEntities(description[1]), 200) : '',
  }
}

const source = {
  name: 'bikat',
  operator: 'Bikat Adventures',
  site: SITE,

  async collect({ fetchText, maxPages, log, lastSeen = () => 0, now = new Date() }) {
    const xml = await fetchText(`${SITE}/sitemap.xml`)
    if (!xml) throw new Error('could not read the sitemap')
    const index = parseSitemap(xml)
    if (index.length === 0) throw new Error('no trek pages in the sitemap')

    // Oldest-scraped first, so repeated runs cover every trek. Pages we have never stored (new treks,
    // or DIY guides we skip) get a date in the past 30 days that changes daily, so skipped guides
    // cannot take the whole page budget on every run.
    const order = (url) => lastSeen(url) || now - (hash(url + now.toISOString().slice(0, 10)) % 30) * 86400000
    const queue = [...index].sort((a, b) => order(a) - order(b) || a.localeCompare(b)).slice(0, Math.max(0, maxPages - 1))

    const treks = []
    for (const url of queue) {
      const html = await fetchText(url)
      if (!html) continue
      const trek = parseTrekPage(html, url)
      if (trek) treks.push({ ...trek, contactEmail: '' })
      else log(`  skipped ${url} (not a guided trek, e.g. a DIY guide)`)
    }
    return { treks, listed: new Set(index) }
  },
}

export default source
