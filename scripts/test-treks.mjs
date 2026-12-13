// Tests the trek scrapers' parsers against saved pages, and listTreks against a local test database.
//
//   node scripts/test-treks.mjs
//
// Fixtures are pages fetched once from the operators' sites; they live outside the repo:
//   TREK_FIXTURES (default /tmp/claude-1000/s/570170105670/scratchpad/trek-fixtures)
// The database tests use TEST_MONGOURI (default mongodb://127.0.0.1:27017/hike_treks_test),
// which must be a local server; the test database is dropped at the end.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import mongoose from 'mongoose'
import * as indiahikes from './trek-sources/indiahikes.mjs'
import * as bikat from './trek-sources/bikat.mjs'
import { truncate, altitudeMetres, days, findRegion } from './trek-sources/util.mjs'
import { parseRobots, isAllowed, saveTreks } from './scrape-treks.mjs'
import ExternalTrek from '../server/models/externalTrek.js'
import { listTreks } from '../server/handlers/treks.js'
import { HttpError } from '../server/http.js'

const FIXTURES = process.env.TREK_FIXTURES || '/tmp/claude-1000/s/570170105670/scratchpad/trek-fixtures'
const fixture = (name) => readFileSync(join(FIXTURES, name), 'utf8')
const hasFixtures = existsSync(join(FIXTURES, 'ih-kuari-pass.html'))
const skip = hasFixtures ? false : `fixtures not found in ${FIXTURES}`

// ---------- helpers ----------

test('util helpers', () => {
  assert.equal(altitudeMetres('12,516 ft'), 3815)
  assert.equal(altitudeMetres('3535 mts'), 3535)
  assert.equal(altitudeMetres('n/a'), undefined)
  assert.equal(days('6 days / 22 km'), 6)
  assert.equal(findRegion(['Winter', 'uttarakhand']), 'Uttarakhand')
  assert.equal(findRegion(['Kashmir Great Lakes']), 'Jammu and Kashmir')
  const long = 'word '.repeat(80)
  assert.ok(truncate(long, 200).length <= 200)
  assert.ok(truncate(long, 200).endsWith('…'))
  assert.equal(truncate('short', 200), 'short')
})

test('robots.txt rules', () => {
  const robots = parseRobots(`
User-agent: *
Allow: /
Disallow: /BookNow/
Disallow: /Itineraries

User-agent: GPTBot
Disallow: /

User-agent: *
Content-Signal: search=yes
Disallow:
`)
  assert.ok(isAllowed(robots, '/Home/Itinerary/ali-bedni-bugyal-trek'))
  assert.ok(!isAllowed(robots, '/BookNow/Booking/x'))
  assert.ok(!isAllowed(robots, '/Itineraries/5'))
  // a group naming us wins over "*"
  const ours = parseRobots('User-agent: *\nAllow: /\n\nUser-agent: TrailkinBot\nDisallow: /private\nCrawl-delay: 10')
  assert.ok(!isAllowed(ours, '/private/x'))
  assert.equal(ours.delayMs, 10000)
  // wildcards and end anchors
  const wild = parseRobots('User-agent: *\nDisallow: /*trip_search_result.php?\nDisallow: /*.pdf$')
  assert.ok(!isAllowed(wild, '/x/trip_search_result.php?q=1'))
  assert.ok(!isAllowed(wild, '/a/b.pdf'))
  assert.ok(isAllowed(wild, '/a/b.pdf.html'))
})

test('saved robots.txt files allow the paths we use', { skip }, () => {
  const ih = parseRobots(fixture('robots/indiahikes.com.txt'))
  for (const path of ['/', '/contact-us', '/kuari-pass']) assert.ok(isAllowed(ih, path), path)
  const bk = parseRobots(fixture('robots/www.bikatadventures.com.txt'))
  for (const path of ['/sitemap.xml', '/Home/Itinerary/ali-bedni-bugyal-trek']) assert.ok(isAllowed(bk, path), path)
  assert.ok(!isAllowed(bk, '/BookNow/Booking/ali-bedni-bugyal-trek'))
})

// ---------- Indiahikes ----------

test('indiahikes: index lists active treks', { skip }, () => {
  const index = indiahikes.parseIndex(fixture('ih-home.html'))
  assert.ok(index.length > 40, `only ${index.length} treks`)
  assert.ok(index.some((t) => t.url === 'https://indiahikes.com/kuari-pass'))
  assert.ok(index.every((t) => /^https:\/\/indiahikes\.com\/[a-z0-9-]+$/.test(t.url)))
})

test('indiahikes: contact email', { skip }, () => {
  assert.equal(indiahikes.parseContact(fixture('ih-contact.html')), 'info@indiahikes.com')
  assert.equal(indiahikes.parseContact('<p>no email here</p>'), '')
})

test('indiahikes: trek page', { skip }, () => {
  const trek = indiahikes.parseTrekPage(fixture('ih-kuari-pass.html'), 'https://indiahikes.com/kuari-pass')
  assert.equal(trek.name, 'Kuari Pass Trek')
  assert.equal(trek.region, 'Uttarakhand')
  assert.equal(trek.location, 'Karchi')
  assert.equal(trek.durationDays, 6)
  assert.equal(trek.difficulty, 'Moderate')
  assert.equal(trek.maxAltitudeM, 3815) // 12,516 ft
  assert.equal(trek.price, 11950)
  assert.equal(trek.currency, 'INR')
  assert.deepEqual(trek.batches, [])
  assert.ok(trek.description.length > 10 && trek.description.length <= 200)
  assert.equal(indiahikes.parseTrekPage('<html></html>', 'https://indiahikes.com/x'), null)
})

// ---------- Bikat Adventures ----------

test('bikat: sitemap keeps trek itineraries only', { skip }, () => {
  const urls = bikat.parseSitemap(fixture('sm-www.bikatadventures.com.xml'))
  assert.ok(urls.length > 50, `only ${urls.length} urls`)
  assert.ok(urls.includes('https://www.bikatadventures.com/Home/Itinerary/ali-bedni-bugyal-trek'))
  assert.ok(!urls.some((u) => /scuba|skiing/.test(u)))
})

test('bikat: trek page', { skip }, () => {
  const url = 'https://www.bikatadventures.com/Home/Itinerary/ali-bedni-bugyal-trek'
  const trek = bikat.parseTrekPage(fixture('bikat-ali-bedni.html'), url)
  assert.equal(trek.name, 'Ali Bedni Bugyal Trek')
  assert.equal(trek.region, 'Uttarakhand')
  assert.equal(trek.location, 'Lohajung')
  assert.equal(trek.durationDays, 6)
  assert.equal(trek.difficulty, 'Easy')
  assert.equal(trek.maxAltitudeM, 3535)
  assert.equal(trek.price, 11250)
  assert.equal(trek.currency, 'INR')
  assert.deepEqual(trek.batches.map((b) => b.start.toISOString().slice(0, 10)), ['2026-12-24', '2026-12-26'])
  assert.equal(trek.batches[0].end.toISOString().slice(0, 10), '2026-12-29')
  assert.equal(trek.batches[0].status, 'open')
  assert.ok(trek.description.length <= 200)
  assert.equal(bikat.parseTrekPage('<html></html>', url), null)
  // self-guided "DIY" guides are not treks the operator runs
  assert.equal(bikat.parseTrekPage(fixture('bikat-andharban.html'), 'https://www.bikatadventures.com/Home/Itinerary/andharban-trek'), null)
})

test('bikat: batches crossing the new year', () => {
  const html = `<div class="available-batch-collapse">
    <h3 class="heading-available-buttton-mobile"><i></i>December 2026</h3>
    <a class="overlay-image-content date-book-click">29 Dec - 3 Jan ( FULL ) <span>0 Left</span></a>
    <h3 class="heading-available-buttton-mobile"><i></i>January 2027</h3>
    <a class="overlay-image-content date-book-click">5 Jan - 10 Jan ( OPEN ) <span>9 Left</span></a>
    Available batch container End`
  const batches = bikat.parseBatches(html)
  assert.equal(batches.length, 2)
  assert.equal(batches[0].end.toISOString().slice(0, 10), '2027-01-03')
  assert.equal(batches[0].status, 'full')
  assert.equal(batches[1].start.toISOString().slice(0, 10), '2027-01-05')
})

// ---------- listTreks against a local database ----------

const TEST_URI = process.env.TEST_MONGOURI || 'mongodb://127.0.0.1:27017/hike_treks_test'
const inDays = (n) => {
  const d = new Date()
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + n))
}

const source = { name: 'test', operator: 'Test Treks', site: 'https://example.test' }
const sample = (name, extra = {}) => ({
  name, url: `https://example.test/${name.toLowerCase().replace(/\W+/g, '-')}`,
  region: 'Uttarakhand', location: 'Lohajung', durationDays: 6, difficulty: 'Moderate', batches: [], contactEmail: '', description: '', currency: 'INR', price: 10000,
  ...extra,
})

test('listTreks', async (t) => {
  if (!/^mongodb:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(TEST_URI)) throw new Error('TEST_MONGOURI must point at a local MongoDB')
  try {
    await mongoose.connect(TEST_URI, { serverSelectionTimeoutMS: 3000 })
  } catch {
    t.skip(`no local MongoDB at ${TEST_URI}`)
    return
  }
  await mongoose.connection.dropDatabase()
  await ExternalTrek.init()

  const treks = [
    sample('Brahmatal', { batches: [{ start: inDays(-5), end: inDays(1) }, { start: inDays(20), end: inDays(26) }] }),
    sample('Ali Bedni Bugyal', { difficulty: 'Easy', batches: [{ start: inDays(10), end: inDays(15) }] }),
    sample('Hampta Pass', { region: 'Himachal Pradesh', location: 'Manali', price: undefined }),
    sample('Kedarkantha', { location: 'Sankri' }),
    sample('Old Trek', { batches: [{ start: inDays(-30) }] }),
    sample('Gone Trek'),
  ]
  const first = await saveTreks(source, { treks, listed: new Set(treks.map((x) => x.url)) })
  assert.equal(first.added, 6)
  // a second run where "Gone Trek" is no longer listed retires it; upserting again adds nothing
  const kept = treks.filter((x) => x.name !== 'Gone Trek')
  const second = await saveTreks(source, { treks: kept, listed: new Set(kept.map((x) => x.url)) })
  assert.equal(second.added, 0)
  assert.equal(second.retired, 1)
  // a run cut short never retires anything
  const partial = await saveTreks(source, { treks: kept.slice(0, 1), listed: new Set() }, { retire: false })
  assert.equal(partial.retired, 0)
  // an empty index (layout change, failed fetch) never retires anything either
  const empty = await saveTreks(source, { treks: [], listed: new Set() })
  assert.equal(empty.retired, 0)

  await t.test('only active, sorted by next upcoming date then name', async () => {
    const [status, json] = await listTreks({ query: {} })
    assert.equal(status, 200)
    assert.equal(json.count, 5)
    assert.deepEqual(json.data.map((x) => x.name), ['Ali Bedni Bugyal', 'Brahmatal', 'Hampta Pass', 'Kedarkantha', 'Old Trek'])
    // past batches are dropped; nextDate is the first upcoming start
    const brahmatal = json.data.find((x) => x.name === 'Brahmatal')
    assert.equal(brahmatal.batches.length, 1)
    assert.equal(+brahmatal.nextDate, +inDays(20))
    assert.equal(json.data.find((x) => x.name === 'Old Trek').nextDate, null)
  })

  await t.test('region and difficulty filters ignore case', async () => {
    const [, byRegion] = await listTreks({ query: { region: 'himachal pradesh' } })
    assert.deepEqual(byRegion.data.map((x) => x.name), ['Hampta Pass'])
    const [, byDifficulty] = await listTreks({ query: { difficulty: 'EASY' } })
    assert.deepEqual(byDifficulty.data.map((x) => x.name), ['Ali Bedni Bugyal'])
    const [, partialRegion] = await listTreks({ query: { region: 'Himachal' } })
    assert.equal(partialRegion.count, 0) // exact match, not a substring
  })

  await t.test('q searches name and location, regex characters are literal', async () => {
    const [, byName] = await listTreks({ query: { q: 'kedar' } })
    assert.deepEqual(byName.data.map((x) => x.name), ['Kedarkantha'])
    const [, byLocation] = await listTreks({ query: { q: 'manali' } })
    assert.deepEqual(byLocation.data.map((x) => x.name), ['Hampta Pass'])
    const [, regex] = await listTreks({ query: { q: '.*' } })
    assert.equal(regex.count, 0)
  })

  await t.test('limit', async () => {
    const [, two] = await listTreks({ query: { limit: '2' } })
    assert.equal(two.count, 2)
    for (const bad of ['0', '101', 'abc', '2.5']) {
      await assert.rejects(listTreks({ query: { limit: bad } }), (err) => err instanceof HttpError && err.status === 400, bad)
    }
  })

  await t.test('a field the site stops listing is removed', async () => {
    const hampta = await ExternalTrek.findOne({ name: 'Hampta Pass' }).lean()
    assert.equal(hampta.price, undefined)
  })
})

after(async () => {
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase()
    await mongoose.disconnect()
  }
})
