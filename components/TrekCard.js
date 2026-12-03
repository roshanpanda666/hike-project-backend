import { capitalise } from '@/lib/format'
import HikeCover from '@/components/HikeCover'
import { LuMapPin, LuCalendar, LuClock, LuMountain, LuExternalLink, LuMail } from 'react-icons/lu'

// batch dates are stored as UTC midnight, so format them in UTC to keep the listed day
const shortDate = (value) => new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const host = (url) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

function price(trek) {
  if (!trek.price) return null
  if (!trek.currency) return trek.price.toLocaleString('en-IN')
  try {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: trek.currency, maximumFractionDigits: 0 }).format(trek.price)
  } catch {
    return `${trek.currency} ${trek.price.toLocaleString('en-IN')}` // unknown currency code
  }
}

// mailto only: the user's own email app sends it, Trailkin never sends email
function mailto(trek) {
  const subject = `Enquiry: ${trek.name}`
  const body = [
    `Hello ${trek.operator} team,`,
    '',
    `I would like to know more about the ${trek.name} (${trek.url}): upcoming batch dates, availability and what the fee includes.`,
    '',
    'Thank you,',
    '',
  ].join('\n')
  return `mailto:${trek.contactEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

export default function TrekCard({ trek }) {
  const upcoming = (trek.batches || []).slice(0, 3)
  const cost = price(trek)
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-3xl border border-stone-200/80 bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-stone-900/10">
      <div className="relative aspect-video overflow-hidden">
        {/* a generated cover: operators' photos are theirs, so we never copy or hotlink them */}
        <HikeCover hike={{ name: trek.name }} className="transition duration-500 group-hover:scale-105" />
        <div className="absolute inset-x-0 bottom-0 h-1/2 bg-linear-to-t from-black/50 to-transparent" />
        {trek.difficulty && (
          <span className="absolute left-4 top-4 rounded-full bg-surface/90 px-3 py-1 text-xs font-semibold text-ink backdrop-blur">
            {capitalise(trek.difficulty)}
          </span>
        )}
        <span className="absolute right-4 top-4 rounded-full bg-surface/90 px-3 py-1 text-xs font-semibold text-ink backdrop-blur">{trek.operator}</span>
        <p className="absolute bottom-3 left-4 right-4 flex items-center gap-1 truncate text-sm font-medium text-white/95">
          <LuMapPin className="size-4 shrink-0" /> {[trek.location, trek.region].filter(Boolean).join(', ') || 'India'}
        </p>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <h2 className="text-lg font-semibold leading-snug tracking-tight group-hover:text-brand-700">
          {/* the link covers the whole card (after:absolute), so tapping anywhere opens the operator's page */}
          <a href={trek.url} target="_blank" rel="noopener noreferrer" className="after:absolute after:inset-0 after:content-['']">
            {trek.name}
            <LuExternalLink className="ml-1.5 inline size-4 align-[-2px] text-stone-400" aria-label="(opens the operator's site in a new tab)" />
          </a>
        </h2>
        {trek.description && <p className="mt-1 line-clamp-2 text-sm text-stone-600">{trek.description}</p>}

        <div className="mt-3 flex flex-wrap gap-1.5">
          {trek.durationDays && <span className="chip"><LuClock className="size-3.5" /> {trek.durationDays} days</span>}
          {trek.maxAltitudeM && <span className="chip"><LuMountain className="size-3.5" /> {trek.maxAltitudeM.toLocaleString('en-IN')} m</span>}
          {cost && <span className="chip">{cost}</span>}
        </div>

        <p className="mt-3 flex items-start gap-1.5 text-sm text-stone-500">
          <LuCalendar className="mt-0.5 size-3.5 shrink-0" />
          {upcoming.length > 0
            ? upcoming.map((b) => (b.end ? `${shortDate(b.start)} - ${shortDate(b.end)}` : shortDate(b.start))).join(', ')
            : 'See dates on the organiser\'s site'}
        </p>

        <div className="mt-auto flex items-center justify-between gap-3 pt-4">
          <p className="text-xs text-stone-400">Listed from {host(trek.operatorSite)}</p>
          {trek.contactEmail && (
            // above the card-wide link so it opens the mail app instead of the trek page
            <a href={mailto(trek)} className="btn-secondary relative z-10 px-3.5 py-1.5 text-xs">
              <LuMail className="size-3.5" /> Mail organiser
            </a>
          )}
        </div>
      </div>
    </article>
  )
}
