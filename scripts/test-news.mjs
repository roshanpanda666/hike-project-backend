// Checks news query building and response normalisation without a network or API key.
// Run: node scripts/test-news.mjs
import assert from 'node:assert/strict'
import { buildQuery, buildPlainQuery, placeName, searchParams, normalizeArticles, formatPublished, MAX_QUERY, MAX_ARTICLES } from '../lib/news-core.js'

const tests = []
const test = (name, fn) => tests.push({ name, fn })

test('placeName keeps the most specific part and strips quotes', () => {
  assert.equal(placeName('Shenandoah National Park, VA'), 'Shenandoah National Park')
  assert.equal(placeName('  Himachal   Pradesh '), 'Himachal Pradesh')
  assert.equal(placeName('Shimla "the queen" (HP)'), 'Shimla the queen')
  assert.equal(placeName(''), '')
  assert.equal(placeName(null), '')
})

test('buildQuery: quoted place AND hiker terms, within 200 chars', () => {
  for (const loc of ['Shimla', 'Himachal Pradesh', 'Shenandoah National Park, VA', 'A'.repeat(150)]) {
    const q = buildQuery(loc)
    assert.ok(q.length <= MAX_QUERY, `too long (${q.length}): ${q}`)
  }
  const q = buildQuery('Shimla')
  assert.ok(q.startsWith('"Shimla" AND ('), q)
  assert.ok(q.includes('landslide') && q.includes('"road closure"'), q)
  assert.ok(q.endsWith(')'), q)
})

test('buildQuery falls back to the place alone when no term fits', () => {
  assert.equal(buildQuery('Shimla', ['x'.repeat(MAX_QUERY)]), '"Shimla"')
  assert.equal(buildQuery('Shimla', []), '"Shimla"')
  assert.equal(buildQuery(''), null)
  assert.equal(buildPlainQuery('Shimla, HP'), '"Shimla"')
  assert.equal(buildPlainQuery('  '), null)
})

test('searchParams: English, newest first, no key in the URL', () => {
  const p = searchParams('"Shimla"')
  assert.equal(p.get('lang'), 'en')
  assert.equal(p.get('sortby'), 'publishedAt')
  assert.equal(p.get('q'), '"Shimla"')
  assert.equal(p.has('apikey'), false)
})

test('normalizeArticles: drops bad items, dedupes, sorts newest first, caps', () => {
  const body = {
    totalArticles: 9,
    articles: [
      { title: 'Old snowfall', url: 'https://a.example/1', publishedAt: '2026-12-01T08:00:00Z', source: { name: 'A' }, description: ' Snow\n on  pass ' },
      { title: 'New landslide', url: 'https://b.example/2', publishedAt: '2026-12-03T08:00:00Z', source: { name: 'B' } },
      { title: 'new landslide!', url: 'https://c.example/3', publishedAt: '2026-12-03T09:00:00Z', source: { name: 'C' } },
      { title: 'Same url', url: 'https://a.example/1', publishedAt: '2026-12-02T08:00:00Z' },
      { title: '', url: 'https://d.example/4' },
      { title: 'No url' },
      { title: 'Script url', url: 'javascript:alert(1)' },
      { title: 'Relative url', url: '/news/5' },
      { title: 'No date', url: 'http://www.e.example/6' },
      null,
    ],
  }
  const out = normalizeArticles(body)
  assert.deepEqual(out.map((a) => a.title), ['New landslide', 'Old snowfall', 'No date'])
  assert.equal(out[1].description, 'Snow on pass')
  assert.equal(out[2].source, 'e.example')
  assert.equal(out[2].publishedAt, null)
  assert.deepEqual(Object.keys(out[0]).sort(), ['description', 'publishedAt', 'source', 'title', 'url'])
})

test('normalizeArticles caps at MAX_ARTICLES and survives junk', () => {
  const many = { articles: Array.from({ length: 10 }, (_, i) => ({ title: `T${i}`, url: `https://x.example/${i}`, publishedAt: `2026-12-0${(i % 9) + 1}T00:00:00Z` })) }
  assert.equal(normalizeArticles(many).length, MAX_ARTICLES)
  assert.deepEqual(normalizeArticles(null), [])
  assert.deepEqual(normalizeArticles({ articles: 'nope' }), [])
})

test('formatPublished is fixed to UTC and handles bad input', () => {
  assert.equal(formatPublished('2026-12-03T08:05:00Z'), '3 Dec 2026, 08:05 UTC')
  assert.equal(formatPublished(null), null)
  assert.equal(formatPublished('nonsense'), null)
})

let failed = 0
for (const { name, fn } of tests) {
  try {
    fn()
    console.log(`PASS ${name}`)
  } catch (err) {
    failed++
    console.log(`FAIL ${name}\n  ${err.message}`)
  }
}
console.log(failed ? `\n${failed} of ${tests.length} failed` : `\nall ${tests.length} passed`)
process.exit(failed ? 1 : 0)
