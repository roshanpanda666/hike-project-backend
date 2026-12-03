import { Suspense } from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { api } from '@/lib/api'
import { requireUser } from '@/lib/dal'
import { capitalise, dateRange } from '@/lib/format'
import { bookHike } from '@/app/actions/hikes'
import ActionButton from '@/components/ActionButton'
import HikeCover from '@/components/HikeCover'
import Page from '@/components/Page'
import TrailMap, { TrailMapSkeleton } from '@/components/hike/TrailMap'
import Weather, { WeatherSkeleton } from '@/components/hike/Weather'
import News, { NewsSkeleton } from '@/components/hike/News'
import Photos from '@/components/hike/Photos'
import Connect from '@/components/hike/Connect'
import GearMenu from '@/components/hike/GearMenu'
import { LuArrowLeft, LuMapPin, LuCheck } from 'react-icons/lu'

export default async function HikePage({ params }) {
  const { id } = await params
  const user = await requireUser()

  const res = await api(`/hikes/${id}`)
  if (res.status === 404 || res.status === 400) notFound()
  if (!res.ok) return <Page><p className="card text-red-600">{res.message}</p></Page>
  const hike = res.data

  const myEntry = (user.hikes || []).find((e) => e.hike?._id === hike._id)

  const details = [
    ['Dates', dateRange(hike.startdate, hike.enddate)],
    ['Difficulty', capitalise(hike.difficulty)],
    ['Terrain', hike.terrain],
    ['Type', capitalise(hike.hiketype)],
    ['Instructor', hike.instructor],
    ['Going', `${hike.peoplecoming?.length || 0} ${hike.peoplecoming?.length === 1 ? 'person' : 'people'}`],
  ]

  return (
    <>
      {/* cover */}
      <div className="relative h-72 overflow-hidden sm:h-96">
        <HikeCover hike={hike} />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 mx-auto max-w-6xl px-4 pb-20 sm:px-6 sm:pb-24">
          <Link href="/hikes" className="inline-flex items-center gap-1 text-sm font-medium text-white/80 hover:text-white"><LuArrowLeft className="size-4" /> All hikes</Link>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-white sm:text-5xl">{hike.name || 'Untitled hike'}</h1>
          <p className="mt-2 flex items-center gap-1.5 text-white/85"><LuMapPin className="size-4" /> {hike.location || 'Location TBA'}</p>
        </div>
      </div>

      <Page className="space-y-12">
        {/* the trail */}
        <section className="card relative -mt-16">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3">
            {details.map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs font-medium uppercase tracking-wider text-stone-400">{label}</dt>
                <dd className="mt-0.5 font-medium">{value || '—'}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-stone-100 pt-5">
            {myEntry ? (
              <>
                <span className="chip bg-brand-50 px-3 py-1.5 text-sm text-brand-800">
                  <LuCheck className="size-4" /> {myEntry.completed ? 'You completed this hike' : 'You are booked on this hike'}
                </span>
                <Link href="/profile" className="text-sm font-medium text-brand-700 hover:underline">Manage in your profile</Link>
              </>
            ) : (
              <ActionButton action={bookHike.bind(null, hike._id)} pendingText="Booking…">Book this hike</ActionButton>
            )}
            {/* only the trail fields the gear menu reads, not people or photos */}
            <GearMenu hike={{ _id: hike._id, name: hike.name, location: hike.location, difficulty: hike.difficulty, terrain: hike.terrain, hiketype: hike.hiketype, startdate: hike.startdate, enddate: hike.enddate }} />
          </div>
        </section>

        {/* map, just below the trail details */}
        <section>
          <h2 className="mb-4 text-xl font-semibold tracking-tight">Trail map</h2>
          <Suspense fallback={<TrailMapSkeleton />}>
            <TrailMap location={hike.location} />
          </Suspense>
        </section>

        <section>
          <h2 className="mb-4 text-xl font-semibold tracking-tight">Weather</h2>
          <Suspense fallback={<WeatherSkeleton />}>
            <Weather hike={hike} />
          </Suspense>
        </section>

        {hike.location && (
          <section>
            <h2 className="mb-4 text-xl font-semibold tracking-tight">Local news</h2>
            <Suspense fallback={<NewsSkeleton />}>
              <News location={hike.location} />
            </Suspense>
          </section>
        )}

        <Suspense fallback={<div className="h-40 animate-pulse rounded-3xl bg-stone-200/60" />}>
          <Connect hike={hike} me={user} />
        </Suspense>

        <Photos hike={hike} me={user} canUpload={Boolean(myEntry)} />
      </Page>
    </>
  )
}
