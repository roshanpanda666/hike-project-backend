import 'server-only'
import { cacheLife } from 'next/cache'

// Hike locations are free text ("Shimla", "himachal pradesh", "Shenandoah National Park, VA").
// Open-Meteo finds cities and parks; Nominatim (OpenStreetMap) also finds states and regions.
// Results are cached for weeks, so each place is looked up once, well within both services' usage rules.

// How far around the point the map shows, by kind of place (degrees)
const SPAN = { PCLI: 4, ADM1: 1.5, ADM2: 0.6, PRK: 0.3 }

export async function geocode(place) {
  'use cache'
  cacheLife('weeks')

  const query = String(place || '').trim()
  if (!query) return null

  try {
    const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?count=1&name=${encodeURIComponent(query)}`)
    const hit = res.ok ? (await res.json()).results?.[0] : null
    if (hit) {
      const span = SPAN[hit.feature_code] ?? 0.15
      return {
        lat: hit.latitude,
        lng: hit.longitude,
        label: [hit.name, hit.admin1, hit.country].filter(Boolean).join(', '),
        bbox: [hit.longitude - span, hit.latitude - span * 0.6, hit.longitude + span, hit.latitude + span * 0.6],
      }
    }
  } catch {}

  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(query)}`,
      { headers: { 'User-Agent': 'Trailkin/0.1 (hiking app; development)', 'Accept-Language': 'en' } },
    )
    const hit = res.ok ? (await res.json())[0] : null
    if (hit) {
      const [south, north, west, east] = hit.boundingbox.map(Number)
      return {
        lat: Number(hit.lat),
        lng: Number(hit.lon),
        label: hit.display_name,
        bbox: [west, south, east, north],
      }
    }
  } catch {}

  return null
}

// Daily forecast for the next 16 days (Open-Meteo, no API key).
export async function forecast(lat, lng) {
  'use cache'
  cacheLife('hours')

  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lng),
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max',
    timezone: 'auto',
    forecast_days: '16',
  })
  try {
    const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`)
    if (!res.ok) return null
    const { daily } = await res.json()
    return daily.time.map((date, i) => ({
      date,
      code: daily.weather_code[i],
      max: Math.round(daily.temperature_2m_max[i]),
      min: Math.round(daily.temperature_2m_min[i]),
      rain: daily.precipitation_probability_max[i],
      wind: Math.round(daily.wind_speed_10m_max[i]),
    }))
  } catch {
    return null
  }
}

// WMO weather codes -> icon key (see components/hike/Weather.js) + label
export function describeWeather(code) {
  if (code === 0) return { icon: 'sun', label: 'Clear' }
  if (code <= 2) return { icon: 'cloudSun', label: 'Partly cloudy' }
  if (code === 3) return { icon: 'cloud', label: 'Overcast' }
  if (code <= 48) return { icon: 'fog', label: 'Fog' }
  if (code <= 57) return { icon: 'drizzle', label: 'Drizzle' }
  if (code <= 67) return { icon: 'rain', label: 'Rain' }
  if (code <= 77) return { icon: 'snow', label: 'Snow' }
  if (code <= 82) return { icon: 'rain', label: 'Showers' }
  if (code <= 86) return { icon: 'snow', label: 'Snow showers' }
  return { icon: 'storm', label: 'Thunderstorm' }
}
