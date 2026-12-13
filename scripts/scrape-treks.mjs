// Collects upcoming treks from trekking operators' own websites into the externaltreks collection.
//
//   node --env-file=.env scripts/scrape-treks.mjs [--apply] [--site indiahikes|bikat] [--max-pages 40]
//
// Without --apply it is a dry run: it prints what it found and writes nothing. --dry-run is still accepted.
//
// Polite by design: identifies itself, obeys robots.txt for our user agent, waits at least 3 s between
// requests to a site (longer if robots.txt asks), stops a site on 403/429/503, caps pages per run,
// never logs in, and stores only listing facts (no images, no copied pages).
// Sites that were checked and are NOT scraped, and why:
//   - trekthehimalayas.com: robots.txt is behind a Vercel bot checkpoint (HTTP 429 challenge); we do not bypass it
//   - trekupindia.com: website terms say "You will not access the Site using automated or non-human methods,
//     including but not limited to bots, scripts"
//   - himalayanhikers.in: terms prohibit "Copying or storing Content in a database ... for resale or redistribution"
//   - thrillophilia.com: a marketplace, not an operator; we list operators' own pages only
import mongoose from 'mongoose'
import ExternalTrek from '../server/models/externalTrek.js'
import indiahikes from './trek-sources/indiahikes.mjs'
import bikat from './trek-sources/bikat.mjs'

export const SOURCES = [indiahikes, bikat]
export const USER_AGENT = 'TrailkinBot/0.1 (+https://github.com/roshanpanda666/hike-project-backend)'
const BOT_TOKEN = 'trailkinbot'
const MIN_GAP_MS = 3000

// ---------- robots.txt ----------

// Rules for our user agent: the groups naming us, else every "*" group (merged, as major crawlers do).
export function parseRobots(text = '') {
  const groups = []
  let current = null
  let lastWasAgent = false
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, '').trim()
    const m = line.match(/^([a-z-]+)\s*:\s*(.*)$/i)
    if (!m) continue
    const key = m[1].toLowerCase()
    const value = m[2].trim()
    if (key === 'user-agent') {
      if (!lastWasAgent) groups.push((current = { agents: [], rules: [], delay: 0 }))
      current.agents.push(value.toLowerCase())
      lastWasAgent = true
      continue
    }
    lastWasAgent = false
    if (!current) continue
    if (key === 'allow' || key === 'disallow') current.rules.push({ allow: key === 'allow', path: value })
    if (key === 'crawl-delay') current.delay = Number(value) || 0
  }
  const ours = groups.filter((g) => g.agents.some((a) => a === BOT_TOKEN))
  const chosen = ours.length ? ours : groups.filter((g) => g.agents.includes('*'))
  return {
    rules: chosen.flatMap((g) => g.rules).filter((r) => r.path !== ''), // "Disallow:" (empty) allows everything
    delayMs: Math.max(0, ...chosen.map((g) => g.delay * 1000)),
  }
}

// Longest matching rule wins; Allow wins a tie; no match means allowed. Supports * and $.
export function isAllowed(robots, pathWithQuery) {
  let best = null
  for (const rule of robots.rules) {
    // escape everything except * (any characters) and $ (end of path), which robots.txt uses
    const re = new RegExp(`^${rule.path.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}`)
    if (!re.test(pathWithQuery)) continue
    if (!best || rule.path.length > best.path.length || (rule.path.length === best.path.length && rule.allow)) best = rule
  }
  return !best || best.allow
}

// ---------- polite fetching, one client per site ----------

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function politeClient(site, { maxPages, log }) {
  let robots = null
  let gapMs = MIN_GAP_MS
  let last = 0
  let pages = 0
  let stopped = ''

  async function get(url) {
    const wait = last + gapMs - Date.now()
    if (wait > 0) await sleep(wait)
    last = Date.now()
    return fetch(url, { headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,application/xml;q=0.9,*/*;q=0.8' }, redirect: 'manual', signal: AbortSignal.timeout(30000) })
  }

  async function fetchText(url, hops = 0) {
    if (stopped) return null
    const target = new URL(url)
    if (target.origin !== new URL(site).origin) throw new Error(`refusing to fetch another site: ${url}`)

    if (!robots) {
      const res = await get(new URL('/robots.txt', site))
      // no robots.txt (404) means no restrictions; any other failure means we do not crawl
      if (res.status === 404) robots = { rules: [], delayMs: 0 }
      else if (res.ok) robots = parseRobots(await res.text())
      else {
        stopped = `robots.txt answered HTTP ${res.status}`
        return null
      }
      gapMs = Math.max(MIN_GAP_MS, robots.delayMs)
    }
    if (!isAllowed(robots, target.pathname + target.search)) {
      log(`  robots.txt disallows ${target.pathname}, skipped`)
      return null
    }
    if (pages >= maxPages) {
      stopped = `page cap of ${maxPages} reached`
      return null
    }
    pages++
    const res = await get(url)
    // follow redirects ourselves, so the target goes through the same-site and robots checks
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      if (hops >= 3) {
        log(`  too many redirects for ${url}, skipped`)
        return null
      }
      return fetchText(new URL(res.headers.get('location'), url).href, hops + 1)
    }
    if ([401, 403, 429, 503].includes(res.status)) {
      stopped = `HTTP ${res.status} on ${target.pathname}: the site asked us to stop`
      return null
    }
    if (!res.ok) {
      log(`  HTTP ${res.status} for ${url}, skipped`)
      return null
    }
    return res.text()
  }

  return { fetchText, stats: () => ({ pages, stopped }) }
}

// ---------- run ----------

function parseArgs(argv) {
  // writing to the database is opt-in: MONGOURI in .env may be production
  const args = { dryRun: true, site: '', maxPages: 40 }
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--dry-run') args.dryRun = true
    else if (argv[i] === '--apply') args.dryRun = false
    else if (argv[i] === '--site') args.site = argv[++i] || ''
    else if (argv[i] === '--max-pages') args.maxPages = Number(argv[++i])
    else throw new Error(`unknown argument: ${argv[i]}`)
  }
  if (!Number.isInteger(args.maxPages) || args.maxPages < 1 || args.maxPages > 100) throw new Error('--max-pages must be 1-100')
  return args
}

// Upserts one source's treks and marks the ones the site no longer lists as inactive.
// Pass retire: false when the run was cut short, so a partial run never hides treks.
export async function saveTreks(source, { treks, listed }, { scrapedAt = new Date(), retire = true } = {}) {
  const ops = treks.map((trek) => ({
    updateOne: {
      filter: { url: trek.url },
      update: {
        $set: {
          ...Object.fromEntries(Object.entries(trek).filter(([, v]) => v !== undefined)),
          operator: source.operator, operatorSite: source.site, source: source.name, scrapedAt, active: true,
        },
        // a field the site stopped listing (say, the price) should not linger from an older run
        $unset: Object.fromEntries(['durationDays', 'maxAltitudeM', 'price'].filter((k) => trek[k] === undefined).map((k) => [k, ''])),
      },
      upsert: true,
    },
  }))
  const written = ops.length ? await ExternalTrek.bulkWrite(ops, { ordered: false }) : { upsertedCount: 0, modifiedCount: 0 }
  // only treks missing from the site's own index are retired; treks we skipped for the page cap stay as they are
  // an empty index means the site's layout changed or the fetch failed, not that every trek is gone
  const retired = retire && listed.size > 0
    ? await ExternalTrek.updateMany({ source: source.name, active: true, url: { $nin: [...listed] } }, { $set: { active: false } })
    : { modifiedCount: 0 }
  return { added: written.upsertedCount, updated: written.modifiedCount, retired: retired.modifiedCount }
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const sources = args.site ? SOURCES.filter((s) => s.name === args.site) : SOURCES
  if (sources.length === 0) throw new Error(`unknown site "${args.site}"; known: ${SOURCES.map((s) => s.name).join(', ')}`)

  if (args.dryRun) console.log('Dry run: nothing is written. Pass --apply to save to the database.')
  if (!args.dryRun) {
    if (!process.env.MONGOURI) throw new Error('MONGOURI is not set')
    await mongoose.connect(process.env.MONGOURI)
    await ExternalTrek.init() // builds the unique url index
    console.log(`Database: ${mongoose.connection.host}/${mongoose.connection.name}`)
  }

  const summary = []
  for (const source of sources) {
    console.log(`\n${source.operator} (${source.site})`)
    const client = politeClient(source.site, { maxPages: args.maxPages, log: console.log })
    const known = args.dryRun ? [] : await ExternalTrek.find({ source: source.name }, 'url scrapedAt').lean()
    const seenAt = new Map(known.map((t) => [t.url, +t.scrapedAt || 0]))
    try {
      const result = await source.collect({ fetchText: client.fetchText, maxPages: args.maxPages, log: console.log, lastSeen: (url) => seenAt.get(url) || 0 })
      const { pages, stopped } = client.stats()
      const row = { site: source.name, pages, listed: result.listed.size, parsed: result.treks.length, withDates: result.treks.filter((t) => t.batches.length).length }
      if (stopped) row.note = stopped
      if (args.dryRun) {
        for (const t of result.treks) console.log(`  ${t.name} | ${t.region || '-'} | ${t.durationDays ?? '-'}d | ${t.difficulty || '-'} | ${t.maxAltitudeM ?? '-'} m | ${t.price ?? '-'} ${t.currency} | ${t.batches.length} batches`)
      } else if (result.treks.length > 0) {
        // the page cap is a normal end; being told to stop (HTTP 403/429/503) is not
        const cutShort = Boolean(stopped) && !stopped.startsWith('page cap')
        Object.assign(row, await saveTreks(source, result, { retire: !cutShort }))
      } else {
        row.note = `${row.note || 'nothing parsed'}; database left unchanged for this site`
      }
      summary.push(row)
    } catch (err) {
      const { pages, stopped } = client.stats()
      summary.push({ site: source.name, pages, error: stopped || err.message })
    }
  }

  console.log('\nSummary')
  console.table(summary)
  if (!args.dryRun) {
    const counts = await ExternalTrek.aggregate([{ $match: { active: true } }, { $group: { _id: '$operator', treks: { $sum: 1 } } }, { $sort: { _id: 1 } }])
    console.log('Active treks in database:', Object.fromEntries(counts.map((c) => [c._id, c.treks])))
    await mongoose.disconnect()
  }
}

// run only when called directly, so tests can import the helpers
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(async (err) => {
    console.error(err.message)
    await mongoose.disconnect().catch(() => {})
    process.exit(1)
  })
}
