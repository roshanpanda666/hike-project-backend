// Works out what kind of trail a hike is and which gear to buy for it.
// Pure JS (no React, no server-only) so it runs in the browser, on the server and in plain node.

const lower = (v) => (typeof v === 'string' ? v.toLowerCase() : '')

const has = (text, re) => re.test(text)

// Place hints. Matched on location and name, since many hikes are named after the region.
const HIGH_ALTITUDE = /himalaya|himachal|uttarakhand|ladakh|leh\b|nepal|sikkim|kashmir|spiti|kinnaur|garhwal|kumaon|manali|kedar|everest|annapurna|zanskar|arunachal|tibet|bhutan/
const WET_REGION = /western ghats|sahyadri|kerala|goa|coorg|kodagu|munnar|wayanad|karnataka|konkan|maharashtra|meghalaya|chikmagalur|agumbe/
const HOT_REGION = /desert|rajasthan|thar|jaisalmer|jodhpur|bikaner|kutch/

// Terrain words, matched on the free-text terrain field (words split on "/").
const TERRAIN = [
  ['snow', /snow|glacier|ice|icy|frozen/],
  ['ice', /\bice\b|icy|glacier|frozen/],
  ['rocky', /rock|scree|boulder|stone|moraine|cliff|ridge/],
  ['forest', /forest|jungle|wood|trees/],
  ['water', /river|stream|water|lake|creek|waterfall|wetland/],
  ['desert', /desert|sand|dune|arid/],
  ['meadow', /meadow|grass|bugyal|alpine/],
  ['mud', /mud|marsh|swamp/],
]

const DAY = 24 * 60 * 60 * 1000

function toDate(v) {
  if (!v) return null
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? null : d
}

// India: Dec–Feb winter, Mar–May summer, Jun–Sep monsoon, Oct–Nov post-monsoon.
function seasonOf(date) {
  if (!date) return null
  const m = date.getUTCMonth() + 1
  if (m === 12 || m <= 2) return 'winter'
  if (m <= 5) return 'summer'
  if (m <= 9) return 'monsoon'
  return 'post-monsoon'
}

function difficultyOf(v) {
  const d = lower(v)
  if (has(d, /easy|beginner|gentle|light/)) return 'easy'
  if (has(d, /hard|difficult|challenging|strenuous|expert|tough|advanced|extreme/)) return 'hard'
  // moderate is the safest middle ground when the field is missing or unusual
  return 'moderate'
}

function typeOf(v) {
  const t = lower(v)
  if (has(t, /backpack/)) return 'backpacking'
  if (has(t, /day/)) return 'day-hike'
  if (has(t, /trek|expedition|multi|overnight|camp/)) return 'trek'
  return null
}

const KIND_ORDER = ['snow', 'ice', 'high-altitude', 'cold', 'rocky', 'forest', 'meadow', 'water', 'mud', 'rain', 'leeches', 'desert', 'heat']

export function detectTrail(hike) {
  const h = hike && typeof hike === 'object' ? hike : {}
  const terrain = lower(h.terrain)
  const place = `${lower(h.location)} ${lower(h.name)}`
  const kinds = new Set()

  for (const [kind, re] of TERRAIN) if (has(terrain, re)) kinds.add(kind)

  const start = toDate(h.startdate)
  const end = toDate(h.enddate)
  let days = null
  if (start && end && end >= start) days = Math.round((end - start) / DAY) + 1

  const type = typeOf(h.hiketype)
  let multiDay
  if (days != null) multiDay = days > 1
  else multiDay = type === 'backpacking' || type === 'trek'

  const season = seasonOf(start)
  const difficulty = difficultyOf(h.difficulty)

  // A Himalayan state is not the same as high altitude: an easy day walk around Shimla
  // needs warm layers in winter, not crampons. Count it as high altitude only for treks
  // that are multi-day, harder than easy, or already on snow or ice.
  const mountainRegion = has(place, HIGH_ALTITUDE)
  const highAltitude = mountainRegion && (multiDay || difficulty !== 'easy' || kinds.has('snow') || kinds.has('ice'))
  const wetRegion = has(place, WET_REGION)
  const hotRegion = has(place, HOT_REGION)

  if (highAltitude) kinds.add('high-altitude')
  if (highAltitude && (season === 'winter' || multiDay || kinds.has('snow'))) kinds.add('cold')
  if (kinds.has('snow') || (season === 'winter' && mountainRegion)) kinds.add('cold')
  // Himalayan winter treks are almost always on snow, even if the terrain field does not say so
  if (highAltitude && season === 'winter') kinds.add('snow')

  if (season === 'monsoon' || (wetRegion && !season)) kinds.add('rain')
  // leeches come out with the rains in wet forest regions
  if (wetRegion && (season === 'monsoon' || !season)) kinds.add('leeches')
  if (season === 'monsoon' && kinds.has('forest') && !highAltitude) kinds.add('leeches')

  if (hotRegion) kinds.add('desert')
  if (hotRegion || kinds.has('desert') || (season === 'summer' && !highAltitude)) kinds.add('heat')

  const sorted = KIND_ORDER.filter((k) => kinds.has(k))
  return {
    kinds: sorted,
    days,
    multiDay,
    season,
    difficulty,
    type,
    highAltitude,
    summary: summarise({ kinds: sorted, days, multiDay, season, type, highAltitude }),
  }
}

function summarise({ kinds, days, multiDay, season, type, highAltitude }) {
  const ground = ['snow', 'rocky', 'forest', 'desert', 'meadow'].find((k) => kinds.includes(k)) || ''
  let parts
  if (multiDay) parts = [days > 1 ? `${days}-day` : 'Multi-day', ground, type === 'backpacking' ? 'backpacking trip' : 'trek']
  else parts = [ground, type || days ? 'day hike' : 'hike']
  let s = parts.filter(Boolean).join(' ')
  if (highAltitude) s += ' at high altitude'
  if (season) s += ` in ${season === 'post-monsoon' ? 'the post-monsoon season' : season === 'monsoon' ? 'the monsoon' : season}`
  return s.charAt(0).toUpperCase() + s.slice(1)
}

// ---- gear catalogue ----

export const GROUPS = ['Footwear', 'Clothing', 'Packs & sleeping', 'Rain & sun', 'Safety & navigation', 'Food & water', 'Health']

// id -> [name, group, search query]
const CATALOGUE = {
  boots: ['Waterproof trekking boots (ankle support)', 'Footwear', 'waterproof trekking boots ankle support'],
  shoes: ['Hiking shoes with grippy soles', 'Footwear', 'hiking shoes'],
  socks: ['Hiking socks (2–3 pairs)', 'Footwear', 'hiking socks'],
  woolSocks: ['Merino wool socks', 'Footwear', 'merino wool trekking socks'],
  microspikes: ['Microspikes', 'Footwear', 'microspikes crampons for trekking shoes'],
  crampons: ['Crampons (for steep ice)', 'Footwear', 'crampons for mountaineering boots'],
  gaiters: ['Snow gaiters', 'Footwear', 'snow gaiters trekking'],
  leechSocks: ['Leech socks', 'Footwear', 'leech socks'],
  sandals: ['Quick-dry sandals for river crossings', 'Footwear', 'trekking sandals'],

  baseLayers: ['Thermal base layers', 'Clothing', 'thermal base layer set'],
  fleece: ['Fleece mid-layer', 'Clothing', 'fleece jacket trekking'],
  down: ['Down jacket', 'Clothing', 'down jacket'],
  gloves: ['Insulated waterproof gloves', 'Clothing', 'waterproof insulated gloves'],
  beanie: ['Beanie / balaclava', 'Clothing', 'woollen beanie balaclava'],
  quickDry: ['Quick-dry trek pants and t-shirts', 'Clothing', 'quick dry trekking pants'],
  fullSleeve: ['Full-sleeve quick-dry shirt', 'Clothing', 'full sleeve quick dry shirt'],
  sunHat: ['Wide-brim sun hat', 'Clothing', 'wide brim sun hat'],
  neckGaiter: ['Neck gaiter / buff', 'Clothing', 'neck gaiter buff'],
  scrambleGloves: ['Fingerless gloves for scrambling', 'Clothing', 'fingerless gloves climbing'],

  dayPack: ['Backpack 20–30L', 'Packs & sleeping', 'hiking backpack 30L'],
  bigPack: ['Trekking backpack 50–65L', 'Packs & sleeping', 'trekking backpack 60L'],
  sleepingBagWinter: ['-10°C sleeping bag', 'Packs & sleeping', 'sleeping bag minus 10 degree'],
  sleepingBagCold: ['0°C sleeping bag', 'Packs & sleeping', 'sleeping bag 0 degree'],
  sleepingBag: ['Sleeping bag (+10°C)', 'Packs & sleeping', 'sleeping bag trekking'],
  sleepingPad: ['Sleeping pad', 'Packs & sleeping', 'camping sleeping pad'],
  tent: ['Lightweight tent (if not provided)', 'Packs & sleeping', 'trekking tent 2 person'],
  dryBags: ['Dry bags', 'Packs & sleeping', 'dry bag waterproof'],
  rainCover: ['Backpack rain cover', 'Packs & sleeping', 'backpack rain cover'],

  rainJacket: ['Rain poncho / jacket', 'Rain & sun', 'rain poncho jacket trekking'],
  sunglasses: ['UV sunglasses (cat 3–4)', 'Rain & sun', 'uv400 sunglasses category 4 glacier'],
  sunscreen: ['SPF 50 sunscreen', 'Rain & sun', 'spf 50 sunscreen'],
  lipBalm: ['SPF lip balm', 'Rain & sun', 'spf lip balm'],
  phonePouch: ['Waterproof phone pouch', 'Rain & sun', 'waterproof phone pouch'],

  headlamp: ['Headlamp', 'Safety & navigation', 'rechargeable headlamp'],
  poles: ['Trekking poles', 'Safety & navigation', 'trekking poles pair'],
  whistle: ['Emergency whistle', 'Safety & navigation', 'emergency whistle'],
  powerBank: ['Power bank (10,000 mAh+)', 'Safety & navigation', 'power bank 10000mAh'],
  blanket: ['Emergency space blanket', 'Safety & navigation', 'emergency thermal blanket'],

  water: ['2L water bottles / hydration', 'Food & water', 'hydration bladder 2L'],
  bigWater: ['3L+ hydration bladder', 'Food & water', 'hydration bladder 3L'],
  purifier: ['Water filter / purification tablets', 'Food & water', 'water filter bottle trekking'],
  bars: ['Energy bars and trail mix', 'Food & water', 'energy bars'],
  thermos: ['Insulated flask', 'Food & water', 'insulated flask 1 litre'],

  firstAid: ['First-aid kit', 'Health', 'first aid kit trekking'],
  ors: ['ORS / electrolytes', 'Health', 'ors electrolyte sachets'],
  repellent: ['Insect repellent', 'Health', 'insect repellent'],
  leechSpray: ['Anti-leech spray / salt pouch', 'Health', 'anti leech spray'],
  antiFungal: ['Anti-fungal powder', 'Health', 'anti fungal powder'],
  oximeter: ['Pulse oximeter', 'Health', 'pulse oximeter'],
  towel: ['Quick-dry towel', 'Health', 'quick dry towel microfiber'],
}

const RANK = { essential: 0, recommended: 1, optional: 2 }

export function recommendGear(hike) {
  const profile = detectTrail(hike)
  const k = new Set(profile.kinds)
  const picks = new Map()

  // keeps the strongest priority for each item; the first reason given at that priority wins
  const add = (id, priority, why) => {
    const prev = picks.get(id)
    if (!prev || RANK[priority] < RANK[prev.priority]) picks.set(id, { id, priority, why })
  }

  const hard = profile.difficulty === 'hard'
  const tripWhy = profile.days > 1 ? `Multi-day trip (${profile.days} days)` : 'Multi-day trip'
  const seasonWhy = { winter: 'Winter start', monsoon: 'Monsoon season', summer: 'Summer heat', 'post-monsoon': 'Post-monsoon season' }[profile.season]

  // core set for every hike
  add('firstAid', 'essential', 'Every hike needs one')
  add('water', 'essential', 'Stay hydrated on every hike')
  add('socks', 'recommended', 'Dry socks prevent blisters')
  add('sunscreen', 'recommended', 'Sun exposure on open trail')
  add('ors', 'recommended', 'Replaces salts lost to sweat')
  add('headlamp', profile.multiDay ? 'essential' : 'recommended', profile.multiDay ? 'Nights on the trail' : 'In case you finish after dark')
  add('whistle', 'optional', 'Signal for help if you get lost')

  // footwear and pack size
  const needsBoots = k.has('snow') || k.has('rain') || k.has('rocky') || k.has('high-altitude') || hard || profile.multiDay
  if (needsBoots) {
    const why = k.has('snow') ? 'Snow on this trail' : k.has('rocky') ? 'Rocky ground needs ankle support' : k.has('rain') ? 'Wet, slippery trail' : hard ? 'Hard trail' : k.has('high-altitude') ? 'Mountain terrain' : tripWhy
    add('boots', 'essential', why)
  } else {
    add('shoes', 'essential', profile.difficulty === 'easy' ? 'Easy trail, light shoes are enough' : 'Grip on dirt trails')
  }
  if (profile.multiDay) add('bigPack', 'essential', `${tripWhy}: room for sleeping gear`)
  else add('dayPack', 'essential', 'Day hike: water, snacks and a layer')

  // multi-day camping
  if (profile.multiDay) {
    const winterBag = k.has('snow') || (k.has('high-altitude') && profile.season === 'winter')
    if (winterBag) add('sleepingBagWinter', 'essential', k.has('snow') ? 'Snow camping nights drop well below zero' : 'High-altitude winter nights')
    else if (k.has('high-altitude') || k.has('cold')) add('sleepingBagCold', 'essential', 'Cold nights at high altitude')
    else add('sleepingBag', 'essential', tripWhy)
    add('sleepingPad', 'recommended', 'Insulates you from cold ground')
    add('powerBank', 'recommended', 'No charging points on the trail')
    add('purifier', 'recommended', 'Refill safely from streams')
    add('bars', 'recommended', 'Quick energy between meals')
    add('towel', 'optional', tripWhy)
    add('tent', 'optional', 'Only if your organiser does not provide one')
    add('dryBags', 'recommended', 'Keeps sleeping bag and clothes dry')
  }

  if (k.has('snow')) {
    add('microspikes', 'essential', 'Snow on this trail')
    add('gaiters', 'essential', 'Keeps snow out of your boots')
    add('gloves', 'essential', 'Snow on this trail')
    add('sunglasses', 'essential', 'Snow glare can cause snow blindness')
    add('baseLayers', 'essential', 'Snow on this trail')
    add('down', 'essential', 'Snow on this trail')
    add('woolSocks', 'recommended', 'Warm feet in snow')
    add('thermos', 'optional', 'Hot drinks in the cold')
  }
  if (k.has('ice') && hard) add('crampons', 'recommended', 'Steep ice on a hard trail')
  else if (k.has('ice')) add('crampons', 'optional', 'Ice on this trail')

  if (k.has('high-altitude')) {
    add('sunglasses', 'essential', 'Strong UV at high altitude')
    add('sunscreen', 'essential', 'Strong UV at high altitude')
    add('lipBalm', 'recommended', 'Dry, sunny mountain air')
    add('poles', 'recommended', 'Steep climbs and descents in the mountains')
    add('fleece', 'recommended', 'Temperatures swing at altitude')
    if (profile.multiDay) add('oximeter', 'optional', 'Track how you adapt to altitude')
  }

  if (k.has('cold')) {
    const why = seasonWhy === 'Winter start' ? 'Cold winter weather' : k.has('high-altitude') ? 'Cold at high altitude' : 'Cold on this trail'
    add('baseLayers', 'essential', why)
    add('down', profile.multiDay || profile.season === 'winter' ? 'essential' : 'recommended', why)
    add('beanie', 'recommended', why)
    add('gloves', 'recommended', why)
    add('fleece', 'recommended', why)
  } else if (profile.season === 'winter') {
    add('fleece', 'recommended', 'Cool winter mornings')
  }

  if (k.has('rocky')) {
    add('poles', hard ? 'essential' : 'recommended', 'Rocky ground: poles save your knees')
    add('scrambleGloves', 'optional', 'Hands on rock while scrambling')
  }
  if (hard) {
    add('poles', 'essential', 'Hard trail with steep sections')
    add('ors', 'essential', 'Hard trail: long hours of effort')
    add('bars', 'recommended', 'Hard trail: steady energy')
    add('blanket', 'optional', 'Backup if you are stuck out late')
  }

  if (k.has('forest')) {
    add('repellent', 'recommended', 'Forest trail: mosquitoes and ticks')
    add('fullSleeve', 'recommended', 'Forest trail: scratches and bites')
  }
  if (k.has('water')) add('sandals', 'optional', 'Stream or river crossings')
  if (k.has('mud')) add('boots', 'essential', 'Muddy ground')

  if (k.has('rain')) {
    const why = profile.season === 'monsoon' ? 'Monsoon rain' : 'Heavy rain in this region'
    add('rainJacket', 'essential', why)
    add('rainCover', 'essential', why)
    add('dryBags', 'essential', why)
    add('quickDry', 'recommended', 'Cotton stays wet in the rain')
    add('phonePouch', 'recommended', why)
    add('antiFungal', 'optional', 'Wet feet all day')
  }
  if (k.has('leeches')) {
    add('leechSocks', 'essential', 'Leeches on wet forest trails')
    add('leechSpray', 'recommended', 'Leeches on wet forest trails')
  }

  if (k.has('heat')) {
    const why = k.has('desert') ? 'Desert heat' : 'Summer heat'
    add('sunHat', 'essential', why)
    add('sunscreen', 'essential', why)
    add('ors', 'essential', `${why}: you sweat out salts fast`)
    add('bigWater', k.has('desert') ? 'essential' : 'recommended', why)
    add('neckGaiter', 'recommended', why)
    add('sunglasses', 'recommended', why)
  }

  // nights out in the hills still need a rain layer, even outside the monsoon
  if (profile.multiDay && !k.has('rain') && !k.has('heat')) add('rainJacket', 'recommended', 'Mountain weather changes fast')

  const groups = GROUPS.map((title) => ({
    title,
    items: [...picks.values()]
      .filter((p) => CATALOGUE[p.id][1] === title)
      .map((p) => ({ id: p.id, name: CATALOGUE[p.id][0], why: p.why, priority: p.priority, query: CATALOGUE[p.id][2] }))
      .sort((a, b) => RANK[a.priority] - RANK[b.priority]),
  })).filter((g) => g.items.length)

  return { profile, groups }
}

// Plain search links. On phones these open the Amazon / Flipkart app when it is installed.
export function shopLinks(query) {
  const q = encodeURIComponent(String(query || '').trim())
  return {
    amazon: `https://www.amazon.in/s?k=${q}`,
    flipkart: `https://www.flipkart.com/search?q=${q}`,
  }
}
