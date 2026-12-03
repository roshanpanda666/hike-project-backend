// Plain node checks for lib/gear.js: node scripts/test-gear.mjs
import { detectTrail, recommendGear, shopLinks } from '../lib/gear.js'

let failed = 0
function check(label, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label}${!ok && detail ? ` -> ${detail}` : ''}`)
  if (!ok) failed++
}

const items = (rec) => rec.groups.flatMap((g) => g.items)
const find = (rec, name) => items(rec).find((i) => i.name === name)
const hasItem = (rec, name, priority) => {
  const it = find(rec, name)
  return Boolean(it) && (!priority || it.priority === priority)
}

// shape checks shared by every case
function checkShape(label, rec) {
  const all = items(rec)
  const ids = all.map((i) => i.id)
  check(`${label}: no duplicate items`, new Set(ids).size === ids.length, ids.join(','))
  const rank = { essential: 0, recommended: 1, optional: 2 }
  const sorted = rec.groups.every((g) => g.items.every((it, i, arr) => i === 0 || rank[arr[i - 1].priority] <= rank[it.priority]))
  check(`${label}: essentials first in every group`, sorted)
  check(`${label}: every item has id, name, why, query`, all.every((i) => i.id && i.name && i.why && i.query && rank[i.priority] != null))
  for (const core of ['First-aid kit', '2L water bottles / hydration', 'Headlamp', 'ORS / electrolytes', 'SPF 50 sunscreen']) {
    check(`${label}: core item ${core}`, hasItem(rec, core))
  }
  check(`${label}: summary is a string`, typeof rec.profile.summary === 'string' && rec.profile.summary.length > 0)
}

// 1. snow/forest winter trek in Uttarakhand, 5 days
{
  const hike = { _id: '1', name: 'Kedarkantha', location: 'Uttarakhand', difficulty: 'moderate', terrain: 'Snow / Forest', hiketype: 'Trekking', startdate: '2026-12-20T00:00:00.000Z', enddate: '2026-12-24T00:00:00.000Z' }
  const p = detectTrail(hike)
  const r = recommendGear(hike)
  const L = 'Uttarakhand winter trek'
  check(`${L}: snow + forest + high-altitude + cold`, ['snow', 'forest', 'high-altitude', 'cold'].every((k) => p.kinds.includes(k)), p.kinds.join(','))
  check(`${L}: 5 days, multi-day`, p.days === 5 && p.multiDay === true, `${p.days} ${p.multiDay}`)
  check(`${L}: winter`, p.season === 'winter', p.season)
  check(`${L}: moderate`, p.difficulty === 'moderate', p.difficulty)
  check(`${L}: summary mentions snow, high altitude, winter`, /snow/i.test(p.summary) && /high altitude/.test(p.summary) && /winter/.test(p.summary), p.summary)
  check(`${L}: microspikes essential`, hasItem(r, 'Microspikes', 'essential'))
  check(`${L}: -10°C sleeping bag essential`, hasItem(r, '-10°C sleeping bag', 'essential'))
  check(`${L}: 50–65L pack, no day pack`, hasItem(r, 'Trekking backpack 50–65L', 'essential') && !hasItem(r, 'Backpack 20–30L'))
  check(`${L}: down jacket + thermals essential`, hasItem(r, 'Down jacket', 'essential') && hasItem(r, 'Thermal base layers', 'essential'))
  check(`${L}: UV sunglasses essential`, hasItem(r, 'UV sunglasses (cat 3–4)', 'essential'))
  check(`${L}: boots why mentions snow`, /snow/i.test(find(r, 'Waterproof trekking boots (ankle support)')?.why || ''))
  check(`${L}: insect repellent for forest`, hasItem(r, 'Insect repellent'))
  check(`${L}: no leech socks`, !hasItem(r, 'Leech socks'))
  checkShape(L, r)
}

// 2. easy forest day hike in Himachal
{
  const hike = { _id: '2', name: 'Jogini Falls', location: 'Himachal Pradesh', difficulty: 'Easy', terrain: 'Forest', hiketype: 'Day hike', startdate: '2026-10-05T00:00:00.000Z', enddate: '2026-10-05T00:00:00.000Z' }
  const p = detectTrail(hike)
  const r = recommendGear(hike)
  const L = 'Himachal easy day hike'
  check(`${L}: forest, not high altitude (easy day walk)`, p.kinds.includes('forest') && !p.kinds.includes('high-altitude') && !p.kinds.includes('microspikes'), p.kinds.join(','))
  check(`${L}: no snow`, !p.kinds.includes('snow'), p.kinds.join(','))
  check(`${L}: 1 day, not multi-day`, p.days === 1 && p.multiDay === false, `${p.days} ${p.multiDay}`)
  check(`${L}: easy`, p.difficulty === 'easy', p.difficulty)
  check(`${L}: post-monsoon`, p.season === 'post-monsoon', p.season)
  check(`${L}: day pack 20–30L`, hasItem(r, 'Backpack 20–30L', 'essential') && !hasItem(r, 'Trekking backpack 50–65L'))
  check(`${L}: no sleeping bag or microspikes`, !items(r).some((i) => /sleeping bag/i.test(i.name)) && !hasItem(r, 'Microspikes'))
  check(`${L}: headlamp only recommended`, hasItem(r, 'Headlamp', 'recommended'))
  checkShape(L, r)
}

// 3. Rocky/Ice/Snow backpacking in Nepal, 10 days in April
{
  const hike = { _id: '3', name: 'Annapurna Circuit', location: 'Nepal', difficulty: 'Hard', terrain: 'Rocky/Ice / Snow', hiketype: 'Backpacking', startdate: '2026-04-01T00:00:00.000Z', enddate: '2026-04-10T00:00:00.000Z' }
  const p = detectTrail(hike)
  const r = recommendGear(hike)
  const L = 'Nepal backpacking'
  check(`${L}: rocky + ice + snow + high-altitude`, ['rocky', 'ice', 'snow', 'high-altitude'].every((k) => p.kinds.includes(k)), p.kinds.join(','))
  check(`${L}: 10 days, multi-day`, p.days === 10 && p.multiDay, `${p.days}`)
  check(`${L}: summer season, no heat at altitude`, p.season === 'summer' && !p.kinds.includes('heat'), `${p.season} ${p.kinds}`)
  check(`${L}: hard`, p.difficulty === 'hard', p.difficulty)
  check(`${L}: summary says backpacking`, /backpacking/.test(p.summary), p.summary)
  check(`${L}: trekking poles essential`, hasItem(r, 'Trekking poles', 'essential'))
  check(`${L}: crampons recommended for hard ice`, hasItem(r, 'Crampons (for steep ice)', 'recommended'))
  check(`${L}: microspikes + gaiters`, hasItem(r, 'Microspikes', 'essential') && hasItem(r, 'Snow gaiters'))
  check(`${L}: -10°C bag and big pack`, hasItem(r, '-10°C sleeping bag', 'essential') && hasItem(r, 'Trekking backpack 50–65L'))
  check(`${L}: ORS essential on hard trail`, hasItem(r, 'ORS / electrolytes', 'essential'))
  checkShape(L, r)
}

// 4. monsoon trek in the Western Ghats in July
{
  const hike = { _id: '4', name: 'Kalsubai', location: 'Western Ghats, Maharashtra', difficulty: 'moderate', terrain: 'Forest / Rocky', hiketype: 'Trekking', startdate: '2026-07-12T00:00:00.000Z', enddate: '2026-07-13T00:00:00.000Z' }
  const p = detectTrail(hike)
  const r = recommendGear(hike)
  const L = 'Western Ghats monsoon trek'
  check(`${L}: rain + leeches + forest`, ['rain', 'leeches', 'forest'].every((k) => p.kinds.includes(k)), p.kinds.join(','))
  check(`${L}: monsoon`, p.season === 'monsoon', p.season)
  check(`${L}: not high altitude, no snow`, !p.kinds.includes('high-altitude') && !p.kinds.includes('snow'), p.kinds.join(','))
  check(`${L}: leech socks essential`, hasItem(r, 'Leech socks', 'essential'))
  check(`${L}: rain poncho essential`, hasItem(r, 'Rain poncho / jacket', 'essential'))
  check(`${L}: rain cover + dry bags essential`, hasItem(r, 'Backpack rain cover', 'essential') && hasItem(r, 'Dry bags', 'essential'))
  check(`${L}: rain poncho why mentions monsoon`, /monsoon/i.test(find(r, 'Rain poncho / jacket')?.why || ''))
  check(`${L}: no microspikes or -10°C bag`, !hasItem(r, 'Microspikes') && !hasItem(r, '-10°C sleeping bag'))
  checkShape(L, r)
}

// 5. every field missing
{
  for (const [L, hike] of [['empty hike', {}], ['null hike', null], ['undefined hike', undefined]]) {
    let p, r
    try {
      p = detectTrail(hike)
      r = recommendGear(hike)
    } catch (e) {
      check(`${L}: does not throw`, false, e.message)
      continue
    }
    check(`${L}: does not throw`, true)
    check(`${L}: no kinds, no days, no season`, p.kinds.length === 0 && p.days === null && p.season === null, JSON.stringify(p))
    check(`${L}: defaults to moderate, single day`, p.difficulty === 'moderate' && p.multiDay === false)
    check(`${L}: day pack`, hasItem(r, 'Backpack 20–30L'))
    checkShape(L, r)
  }
}

// 6. odd input: bad dates, upper-case free text, desert region
{
  const p = detectTrail({ startdate: 'not a date', enddate: 'nope', difficulty: 'HARD', terrain: 'SAND', location: 'Jaisalmer, Rajasthan' })
  check('bad dates ignored', p.days === null && p.season === null, JSON.stringify(p))
  check('upper-case difficulty', p.difficulty === 'hard')
  check('desert + heat', p.kinds.includes('desert') && p.kinds.includes('heat'), p.kinds.join(','))
  const r = recommendGear({ terrain: 'Sand', location: 'Rajasthan' })
  check('desert: sun hat + 3L hydration essential', hasItem(r, 'Wide-brim sun hat', 'essential') && hasItem(r, '3L+ hydration bladder', 'essential'))
}

// 7. shop links
{
  const l = shopLinks('-10°C sleeping bag & liner')
  check('amazon link', l.amazon === 'https://www.amazon.in/s?k=-10%C2%B0C%20sleeping%20bag%20%26%20liner', l.amazon)
  check('flipkart link', l.flipkart === 'https://www.flipkart.com/search?q=-10%C2%B0C%20sleeping%20bag%20%26%20liner', l.flipkart)
  check('no affiliate tag', !/tag=|affid=/.test(l.amazon + l.flipkart))
  check('empty query safe', shopLinks().amazon === 'https://www.amazon.in/s?k=')
}

console.log(failed ? `\n${failed} check(s) failed` : '\nAll checks passed')
process.exit(failed ? 1 : 0)
