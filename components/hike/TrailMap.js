import { geocode } from '@/lib/geo'
import { LuMapPin, LuExternalLink, LuNavigation } from 'react-icons/lu'

// OpenStreetMap embed for the hike's location. No API key, no extra JavaScript.
export default async function TrailMap({ location }) {
  const place = await geocode(location)

  if (!place) {
    return (
      <div className="flex h-72 items-center justify-center rounded-3xl border border-dashed border-stone-300 bg-stone-100/60 text-sm text-stone-500">
        {location ? `Couldn't find “${location}” on the map.` : 'No location set for this hike.'}
      </div>
    )
  }

  const [w, s, e, n] = place.bbox
  const embed = `https://www.openstreetmap.org/export/embed.html?bbox=${w},${s},${e},${n}&layer=mapnik&marker=${place.lat},${place.lng}`
  const full = `https://www.openstreetmap.org/?mlat=${place.lat}&mlon=${place.lng}#map=11/${place.lat}/${place.lng}`
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lng}`

  return (
    <div className="overflow-hidden rounded-3xl border border-stone-200/80 bg-surface shadow-sm">
      <iframe title={`Map of ${place.label}`} src={embed} className="h-80 w-full dark:[filter:invert(0.9)_hue-rotate(180deg)_saturate(0.7)]" loading="lazy" referrerPolicy="no-referrer" />
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
        <span className="flex min-w-0 items-center gap-1.5 text-stone-600"><LuMapPin className="size-4 shrink-0 text-brand-700" /><span className="truncate">{place.label}</span></span>
        <span className="flex gap-4">
          <a href={full} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-brand-700 hover:underline"><LuExternalLink className="size-3.5" /> Open map</a>
          <a href={directions} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-brand-700 hover:underline"><LuNavigation className="size-3.5" /> Directions</a>
        </span>
      </div>
    </div>
  )
}

export function TrailMapSkeleton() {
  return <div className="h-[22rem] animate-pulse rounded-3xl bg-stone-200/60" />
}
