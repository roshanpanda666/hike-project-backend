import { api } from '@/lib/api'
import { requireUser, redirectIfUnauthorized } from '@/lib/dal'
import { capitalise } from '@/lib/format'
import HikeCard from '@/components/HikeCard'
import Page from '@/components/Page'

export const metadata = { title: 'Hikes' }

const norm = (v) => String(v ?? '').trim().toLowerCase()
// one option per value, ignoring case: { value: 'easy', label: 'Easy' }
const options = (values) =>
  [...new Set(values.map(norm).filter(Boolean))].sort().map((v) => ({ value: v, label: capitalise(v) }))

export default async function HikesPage({ searchParams }) {
  const user = await requireUser()
  const { location = '', difficulty = '' } = await searchParams
  const selected = { location: norm(location), difficulty: norm(difficulty) }

  const res = await api('/hikes')
  redirectIfUnauthorized(res)
  const all = res.data || []

  // filter here, ignoring case, so "Easy" and "easy" are the same option
  const hikes = all
    .filter((h) => !selected.location || norm(h.location) === selected.location)
    .filter((h) => !selected.difficulty || norm(h.difficulty) === selected.difficulty)
    .sort((a, b) => new Date(a.startdate || 0) - new Date(b.startdate || 0))

  const myStatus = Object.fromEntries(
    (user.hikes || []).filter((e) => e.hike).map((e) => [e.hike._id, e.completed ? 'Completed' : 'Booked']),
  )

  return (
    <Page>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="eyebrow">Explore</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">Hikes</h1>
          <p className="mt-1 text-sm text-stone-500">{hikes.length} of {all.length} hikes</p>
        </div>

        {/* plain GET form: filters live in the URL, so they can be shared and bookmarked */}
        <form className="flex flex-wrap items-end gap-2 rounded-3xl border border-stone-200/80 bg-surface p-2 shadow-sm">
          <div>
            <label htmlFor="location" className="sr-only">Location</label>
            <select id="location" name="location" defaultValue={selected.location} className="input w-44 border-0 shadow-none">
              <option value="">Any location</option>
              {options(all.map((h) => h.location)).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="difficulty" className="sr-only">Difficulty</label>
            <select id="difficulty" name="difficulty" defaultValue={selected.difficulty} className="input w-40 border-0 shadow-none">
              <option value="">Any difficulty</option>
              {options(all.map((h) => h.difficulty)).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          <button className="btn-primary">Filter</button>
        </form>
      </div>

      {!res.ok ? (
        <p className="card text-red-600">{res.message}</p>
      ) : hikes.length === 0 ? (
        <p className="card text-stone-600">No hikes match these filters.</p>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {hikes.map((hike) => <HikeCard key={hike._id} hike={hike} status={myStatus[hike._id]} />)}
        </div>
      )}
    </Page>
  )
}
