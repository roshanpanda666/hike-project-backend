// Small helpers shared by the trek source parsers. No dependencies: regex and JSON only.

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', ndash: '–', mdash: '—', rdquo: '”', ldquo: '“' }

export function decodeEntities(text = '') {
  return String(text)
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&([a-z]+);/gi, (all, name) => ENTITIES[name.toLowerCase()] ?? all)
}

// HTML fragment -> one line of plain text
export function textOf(html = '') {
  return decodeEntities(String(html).replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim()
}

// Our own short summary: at most `max` characters, cut on a word boundary.
export function truncate(text = '', max = 200) {
  const clean = String(text).replace(/\s+/g, ' ').trim()
  if (clean.length <= max) return clean
  const cut = clean.slice(0, max - 1)
  const space = cut.lastIndexOf(' ')
  const base = space > max * 0.6 ? cut.slice(0, space) : cut
  return `${base.replace(/[\s,.;:-]+$/, '')}…`
}

// '12,516 ft' -> 3815, '3535 mts' -> 3535, '4,200 m' -> 4200
export function altitudeMetres(text = '') {
  const m = String(text).match(/([\d,.]+)\s*(ft|feet|foot|m|mts?|metres?|meters?)\b/i)
  if (!m) return undefined
  const value = Number(m[1].replace(/,/g, ''))
  if (!Number.isFinite(value) || value <= 0) return undefined
  return Math.round(/^f/i.test(m[2]) ? value * 0.3048 : value)
}

// '6 Days', '6 days / 22 km' -> 6
export function days(text = '') {
  const m = String(text).match(/(\d+)\s*days?/i)
  return m ? Number(m[1]) : undefined
}

// '11,950' or ' 11250' -> 11950
export function amount(text = '') {
  const value = Number(String(text).replace(/[^\d.]/g, ''))
  return Number.isFinite(value) && value > 0 ? value : undefined
}

// Every JSON-LD block on the page, flattened (@graph expanded). Bad blocks are skipped.
export function jsonLd(html = '') {
  const out = []
  for (const m of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const data = JSON.parse(m[1])
      for (const item of [data].flat()) out.push(...(item?.['@graph'] || [item]))
    } catch { /* operators sometimes ship invalid JSON-LD; ignore it */ }
  }
  return out
}

// Names we recognise as a region (Indian states and common trekking regions).
export const REGIONS = [
  'Uttarakhand', 'Himachal Pradesh', 'Jammu and Kashmir', 'Kashmir', 'Ladakh', 'Sikkim', 'West Bengal',
  'Arunachal Pradesh', 'Meghalaya', 'Nagaland', 'Maharashtra', 'Karnataka', 'Kerala', 'Tamil Nadu',
  'Goa', 'Madhya Pradesh', 'Rajasthan', 'Andaman', 'Nepal', 'Bhutan',
]

// first known region named in any of the given strings, e.g. tags ['Winter', 'uttarakhand'] -> 'Uttarakhand'
export function findRegion(values = []) {
  for (const region of REGIONS) {
    const re = new RegExp(`\\b${region}\\b`, 'i')
    if (values.some((v) => re.test(String(v)))) return region === 'Kashmir' ? 'Jammu and Kashmir' : region
  }
  return ''
}

// Simple email check for addresses we found as plain text on a page.
export const isEmail = (text) => typeof text === 'string' && /^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(text)
