import { geocode, forecast, describeWeather } from '@/lib/geo'
import { LuSun, LuCloudSun, LuCloud, LuCloudFog, LuCloudDrizzle, LuCloudRain, LuCloudSnow, LuCloudLightning, LuDroplets, LuWind } from 'react-icons/lu'

const ICONS = { sun: LuSun, cloudSun: LuCloudSun, cloud: LuCloud, fog: LuCloudFog, drizzle: LuCloudDrizzle, rain: LuCloudRain, snow: LuCloudSnow, storm: LuCloudLightning }
const COLORS = { sun: 'text-amber-500', cloudSun: 'text-amber-500', storm: 'text-violet-600', snow: 'text-sky-500', rain: 'text-sky-600', drizzle: 'text-sky-500' }

const day = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
const isoDate = (d) => new Date(d).toISOString().slice(0, 10)

// Forecast for the hike's days when they are within the next 16 days, otherwise the coming week.
export default async function Weather({ hike }) {
  const place = await geocode(hike.location)
  const days = place ? await forecast(place.lat, place.lng) : null
  if (!days?.length) {
    return <p className="card text-sm text-stone-500">Weather isn&apos;t available for this location.</p>
  }

  const start = hike.startdate ? isoDate(hike.startdate) : null
  const end = hike.enddate ? isoDate(hike.enddate) : start
  const hikeDays = start ? days.filter((d) => d.date >= start && d.date <= end) : []
  const first = days[0].date
  const last = days.at(-1).date

  let title = 'Next 7 days'
  let note = null
  let shown = days.slice(0, 7)
  if (hikeDays.length) {
    title = 'Forecast for your hike'
    shown = hikeDays.slice(0, 7)
  } else if (start && start > last) {
    note = `The forecast for your hike days opens 16 days before ${day(start)}.`
  } else if (start && end < first) {
    note = 'This hike has already happened. Here is the coming week.'
  }

  return (
    <div className="card">
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="font-semibold">{title}</h3>
        <span className="text-xs text-stone-500">Open-Meteo</span>
      </div>
      {note && <p className="mt-1 text-xs text-stone-500">{note}</p>}
      <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        {shown.map((d) => {
          const w = describeWeather(d.code)
          const Icon = ICONS[w.icon]
          const onHike = hikeDays.includes(d)
          return (
            <li key={d.date} className={`rounded-2xl p-3 text-center ${onHike ? 'bg-brand-50 ring-1 ring-brand-200' : 'bg-stone-50'}`}>
              <div className="text-xs font-medium text-stone-500">{day(d.date)}</div>
              <Icon className={`mx-auto my-2 size-8 ${COLORS[w.icon] || 'text-stone-500'}`} title={w.label} aria-label={w.label} />
              <div className="text-sm font-semibold">{d.max}° <span className="font-normal text-stone-400">{d.min}°</span></div>
              <div className="mt-1 flex items-center justify-center gap-2 text-[11px] text-stone-500">
                <span className="inline-flex items-center gap-0.5"><LuDroplets className="size-3" />{d.rain ?? 0}%</span>
                <span className="inline-flex items-center gap-0.5"><LuWind className="size-3" />{d.wind} km/h</span>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export function WeatherSkeleton() {
  return <div className="h-48 animate-pulse rounded-3xl bg-stone-200/60" />
}
