import Link from 'next/link'
import { capitalise, dateRange } from '@/lib/format'
import HikeCover from '@/components/HikeCover'
import { AvatarStack } from '@/components/Avatar'
import { LuMapPin, LuCalendar } from 'react-icons/lu'

export default function HikeCard({ hike, status }) {
  // peoplecoming may be full people (hike list) or missing (profile pages)
  const going = (hike.peoplecoming || []).filter((p) => p && typeof p === 'object')
  const showGoing = Array.isArray(hike.peoplecoming)
  return (
    <Link href={`/hikes/${hike._id}`}
      className="group block overflow-hidden rounded-3xl border border-stone-200/80 bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-stone-900/10">
      <div className="relative aspect-[16/9] overflow-hidden">
        <HikeCover hike={hike} className="transition duration-500 group-hover:scale-105" />
        <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/50 to-transparent" />
        {hike.difficulty && (
          <span className="absolute left-4 top-4 rounded-full bg-surface/90 px-3 py-1 text-xs font-semibold text-ink backdrop-blur">
            {capitalise(hike.difficulty)}
          </span>
        )}
        {status && (
          <span className="absolute right-4 top-4 rounded-full bg-brand-600 px-3 py-1 text-xs font-semibold text-white">{status}</span>
        )}
        <p className="absolute bottom-3 left-4 flex items-center gap-1 text-sm font-medium text-white/95"><LuMapPin className="size-4" /> {hike.location || 'Location TBA'}</p>
      </div>
      <div className="p-5">
        <h2 className="text-lg font-semibold leading-snug tracking-tight group-hover:text-brand-700">{hike.name || 'Untitled hike'}</h2>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-stone-500"><LuCalendar className="size-3.5" /> {dateRange(hike.startdate, hike.enddate)}</p>
        <div className="mt-4 flex items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {hike.hiketype && <span className="chip">{capitalise(hike.hiketype)}</span>}
            {hike.terrain && <span className="chip">{hike.terrain}</span>}
          </div>
          {!showGoing ? null : going.length > 0 ? (
            <div className="flex items-center gap-2">
              <AvatarStack users={going} max={3} size="xs" />
              <span className="text-xs text-stone-500">{going.length}</span>
            </div>
          ) : (
            <span className="text-xs text-stone-400">Be the first</span>
          )}
        </div>
      </div>
    </Link>
  )
}
