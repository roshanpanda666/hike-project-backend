import { api } from '@/lib/api'
import { capitalise } from '@/lib/format'
import TrekCard from '@/components/TrekCard'
import Page from '@/components/Page'

export const metadata = { title: 'Treks by organisers' }

const norm = (v) => String(v ?? '').trim()
// one option per value, ignoring case
const options = (values) => {
  const seen = new Map()
  for (const v of values.map(norm).filter(Boolean)) if (!seen.has(v.toLowerCase())) seen.set(v.toLowerCase(), v)
  return [...seen.values()].sort((a, b) => a.localeCompare(b))
}

// Public page: real treks run by trekking companies, listed from their own websites.
export default async function TreksPage({ searchParams }) {
  const params = await searchParams
  const selected = { region: norm(params.region), difficulty: norm(params.difficulty), q: norm(params.q).slice(0, 100) }

  const query = new URLSearchParams({ limit: '100' })
  for (const [key, value] of Object.entries(selected)) if (value) query.set(key, value)
  // the unfiltered list supplies the filter options; the filtered one is what we show
  const [all, res] = await Promise.all([api('/treks?limit=100'), api(`/treks?${query}`)])
  const treks = res.data || []
  const allTreks = all.data || []
  const operators = options(allTreks.map((t) => t.operator))

  return (
    <Page>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="eyebrow">Go with a guide</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">Treks by organisers</h1>
          <p className="mt-1 max-w-xl text-sm text-stone-500">
            Upcoming treks run by trekking companies{operators.length > 0 && ` (${operators.join(', ')})`}. Tap a trek to book on the organiser&apos;s own site.
          </p>
        </div>

        {/* plain GET form: filters live in the URL, so they can be shared and bookmarked */}
        <form className="flex flex-wrap items-end gap-2 rounded-3xl border border-stone-200/80 bg-surface p-2 shadow-sm">
          <div>
            <label htmlFor="q" className="sr-only">Search treks</label>
            <input id="q" name="q" type="search" defaultValue={selected.q} placeholder="Trek or place" className="input w-44 border-0 shadow-none" />
          </div>
          <div>
            <label htmlFor="region" className="sr-only">Region</label>
            <select id="region" name="region" defaultValue={selected.region} className="input w-44 border-0 shadow-none">
              <option value="">Any region</option>
              {options(allTreks.map((t) => t.region)).map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="difficulty" className="sr-only">Difficulty</label>
            <select id="difficulty" name="difficulty" defaultValue={selected.difficulty} className="input w-40 border-0 shadow-none">
              <option value="">Any difficulty</option>
              {options(allTreks.map((t) => t.difficulty)).map((v) => <option key={v} value={v}>{capitalise(v)}</option>)}
            </select>
          </div>
          <button className="btn-primary">Filter</button>
        </form>
      </div>

      {!res.ok ? (
        <p className="card text-red-600">{res.message}</p>
      ) : treks.length === 0 ? (
        <p className="card text-stone-600">No treks match these filters.</p>
      ) : (
        <>
          <p className="mb-4 text-sm text-stone-500">{treks.length} trek{treks.length === 1 ? '' : 's'}</p>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {treks.map((trek) => <TrekCard key={String(trek._id)} trek={trek} />)}
          </div>
        </>
      )}

      <p className="mt-10 text-xs text-stone-400">
        Trek details are collected from each organiser&apos;s public website and may change. Check dates and prices on their site before you book.
      </p>
    </Page>
  )
}
