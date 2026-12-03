// "himachal pradesh" -> "Himachal pradesh"
export function capitalise(value) {
  const s = String(value ?? '')
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export function formatDate(value) {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function dateRange(start, end) {
  if (!start && !end) return 'Dates to be announced'
  if (!end || formatDate(start) === formatDate(end)) return formatDate(start)
  return `${formatDate(start)} – ${formatDate(end)}`
}

// Turns the similar-user "reasons" object into short readable lines.
export function describeReasons(r) {
  if (r.popular) {
    return [
      `${r.followers} follower${r.followers === 1 ? '' : 's'}`,
      `${r.hikes} hike${r.hikes === 1 ? '' : 's'}`,
      r.sameExperience && 'Same experience level',
    ].filter(Boolean)
  }
  // every word capitalised: 'himachal pradesh' -> 'Himachal Pradesh'
  const title = (v) => String(v).split(' ').map(capitalise).join(' ')
  const list = (label, values) => values?.length && `${label}: ${values.map(title).join(', ')}`
  return [
    r.hikedTogether > 0 && `Completed ${r.hikedTogether} hike${r.hikedTogether === 1 ? '' : 's'} together`,
    r.sharedHikes - (r.hikedTogether || 0) > 0 && `Going on ${r.sharedHikes - (r.hikedTogether || 0)} of the same hikes`,
    list('Also hikes in', r.sameLocations),
    list('Same difficulty', r.sameDifficulties),
    list('Same terrain', r.sameTerrains),
    list('Same hike type', r.sameHikeTypes),
    r.mutualFollows > 0 && `Followed by ${r.mutualFollows} person${r.mutualFollows === 1 ? '' : 's'} you follow`,
    r.sameExperience && 'Same experience level',
  ].filter(Boolean)
}
