// Indiahikes (https://indiahikes.com)
// robots.txt: "User-agent: *  Allow: /" with "Content-Signal: search=yes, ai-train=no, ai-input=no".
// A listing with links back and short excerpts is the "search" use; nothing here trains or feeds AI.
// Website terms (T&C PDF) prohibit reproducing the design, layout and graphics, so we keep facts only
// and never copy or hotlink images.
// Data comes from the page's own embedded JSON (__NEXT_DATA__) and JSON-LD, not from HTML layout.
// Batch dates are loaded by the browser after the page renders, so they are not in the page and we
// do not collect them.
import { textOf, truncate, altitudeMetres, days, amount, jsonLd, findRegion, isEmail } from './util.mjs'

const SITE = 'https://indiahikes.com'
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const HIMALAYA = ['Uttarakhand', 'Himachal Pradesh', 'Jammu and Kashmir', 'Ladakh', 'Sikkim', 'West Bengal', 'Nepal']

function nextData(html) {
  const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)
  if (!m) return null
  try {
    return JSON.parse(m[1])
  } catch {
    return null
  }
}

// Prismic rich text ([{ text }]) -> plain string
const rich = (value) => (Array.isArray(value) ? value.map((v) => v?.text || '').join(' ').trim() : String(value || '').trim())

// Home page -> every active trek the site lists (its search index ships with the page).
export function parseIndex(html) {
  const list = nextData(html)?.props?.pageProps?.searchData || []
  return list
    .filter((item) => item?.type === 'trek' && item.isActive !== false && typeof item.uid === 'string' && /^[a-z0-9-]+$/.test(item.uid))
    .map((item) => ({ url: `${SITE}/${item.uid}`, name: item.title || '', tags: item.tags || [] }))
}

// Contact page -> the address the site asks people to write to.
export function parseContact(html) {
  const m = textOf(html).match(/write to us at\s+([\w.+-]+@[\w-]+(?:\.[\w-]+)+)/i) || html.match(/write to us at\s+([\w.+-]+@[\w-]+(?:\.[\w-]+)+)/i)
  return m && isEmail(m[1]) ? m[1].toLowerCase() : ''
}

// One trek page -> trek facts, or null when the page is not an active trek.
export function parseTrekPage(html, url) {
  const trek = nextData(html)?.props?.pageProps?.trekData
  const data = trek?.data
  if (!data || trek.type !== 'trek' || data.active === false) return null

  const body = Array.isArray(data.body) ? data.body : []
  const banner = body.find((s) => s.slice_type === 'trek_banner')?.primary || {}
  const fee = body.find((s) => s.slice_type === 'trek_fee_box')?.primary || {}
  const product = jsonLd(html).find((item) => item?.['@type'] === 'Product')

  const name = (banner.trek_caption || rich(data.trek_title)).trim()
  if (!name) return null

  const offerPrice = amount(product?.offers?.price)
  const basecamp = html.match(/basecamp:\s*([A-Z][A-Za-z .'-]{1,40}?)\s*(?:\\?"|\||<|,|\.\s)/)

  return {
    name: name.replace(/\s+/g, ' '),
    url,
    region: findRegion([...(trek.tags || []), data.meta_tags || '', rich(banner.sub_heading)]),
    location: basecamp ? basecamp[1].trim() : '',
    durationDays: days(rich(banner.duration)),
    difficulty: rich(banner.difficulty),
    maxAltitudeM: altitudeMetres(rich(banner.altitude)),
    price: offerPrice ?? amount(rich(fee.trek_fee)),
    currency: offerPrice ? product.offers.priceCurrency || 'INR' : rich(fee.trek_fee) ? 'INR' : '',
    batches: [],
    description: truncate(rich(banner.sub_heading) || rich(data.meta_description), 200),
  }
}

// Treks in season over the next three months first, then Himalayan treks, then the rest.
function seasonScore(tags, now) {
  const soon = [0, 1, 2].map((i) => MONTHS[(now.getUTCMonth() + i) % 12].toLowerCase())
  const lower = tags.map((t) => String(t).toLowerCase())
  const inSeason = soon.filter((m) => lower.includes(m)).length
  const himalaya = HIMALAYA.includes(findRegion(tags)) ? 1 : 0
  return inSeason * 2 + himalaya
}

const source = {
  name: 'indiahikes',
  operator: 'Indiahikes',
  site: SITE,

  // fetchText(url) is polite (robots.txt, 3 s gap, page cap) and returns null when a page is skipped
  async collect({ fetchText, maxPages, log, lastSeen = () => 0, now = new Date() }) {
    const home = await fetchText(`${SITE}/`)
    if (!home) throw new Error('could not read the home page')
    const index = parseIndex(home)
    if (index.length === 0) throw new Error('no treks found in the site index')

    const contact = await fetchText(`${SITE}/contact-us`)
    const contactEmail = contact ? parseContact(contact) : ''

    // two pages used above; the rest of the budget goes to trek pages
    const queue = [...index]
      .sort((a, b) => seasonScore(b.tags, now) - seasonScore(a.tags, now) || lastSeen(a.url) - lastSeen(b.url) || a.url.localeCompare(b.url))
      .slice(0, Math.max(0, maxPages - 2))

    const treks = []
    for (const item of queue) {
      const html = await fetchText(item.url)
      if (!html) continue
      const trek = parseTrekPage(html, item.url)
      if (trek) treks.push({ ...trek, contactEmail })
      else log(`  skipped ${item.url} (not an active trek page)`)
    }
    return { treks, listed: new Set(index.map((i) => i.url)) }
  },
}

export default source
