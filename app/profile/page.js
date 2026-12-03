import Link from 'next/link'
import { LuCheck, LuPencil } from 'react-icons/lu'
import { requireUser } from '@/lib/dal'
import { dateRange } from '@/lib/format'
import { updateBooking } from '@/app/actions/hikes'
import ActionButton from '@/components/ActionButton'
import HikeCover from '@/components/HikeCover'
import Page from '@/components/Page'
import ProfileHeader from '@/components/ProfileHeader'

export const metadata = { title: 'Your profile' }

export default async function ProfilePage() {
  const user = await requireUser()
  const entries = (user.hikes || []).filter((e) => e.hike) // skip hikes that were deleted
  const upcoming = entries.filter((e) => !e.completed)
  const completed = entries.filter((e) => e.completed)

  return (
    <Page className="space-y-10">
      <ProfileHeader
        user={user}
        stats={[
          ['Completed', completed.length],
          ['Upcoming', upcoming.length],
          ['Followers', user.follower?.length || 0],
          ['Following', user.following?.length || 0],
        ]}
        actions={<Link href="/profile/edit" className="btn-secondary"><LuPencil className="size-4" /> Edit profile</Link>}
      />

      <HikeList title="Upcoming hikes" entries={upcoming}
        empty={<>No upcoming hikes. <Link href="/hikes" className="font-medium text-brand-700 hover:underline">Browse hikes</Link></>} />
      <HikeList title="Completed hikes" entries={completed} empty="Nothing completed yet." />
    </Page>
  )
}

function HikeList({ title, entries, empty }) {
  return (
    <section>
      <h2 className="mb-4 text-xl font-semibold tracking-tight">{title}</h2>
      {entries.length === 0 ? (
        <p className="card text-sm text-stone-600">{empty}</p>
      ) : (
        <ul className="space-y-3">
          {entries.map((e) => <BookingRow key={e.hike._id} entry={e} />)}
        </ul>
      )}
    </section>
  )
}

const FLAGS = [
  ['booked', 'Booked'],
  ['paid', 'Paid'],
  ['completed', 'Completed'],
]

function BookingRow({ entry }) {
  const { hike } = entry
  return (
    <li className="flex flex-wrap items-center gap-4 rounded-3xl border border-stone-200/80 bg-surface p-3 pr-5 shadow-sm">
      <Link href={`/hikes/${hike._id}`} className="block h-16 w-24 shrink-0 overflow-hidden rounded-2xl">
        <HikeCover hike={hike} />
      </Link>
      <div className="min-w-0 flex-1">
        <Link href={`/hikes/${hike._id}`} className="font-semibold hover:text-brand-700">{hike.name}</Link>
        <p className="text-sm text-stone-500">{hike.location} · {dateRange(hike.startdate, hike.enddate)}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {FLAGS.map(([field, label]) => {
          const on = Boolean(entry[field])
          return (
            <ActionButton
              key={field}
              action={updateBooking.bind(null, hike._id, field, !on)}
              className={on ? 'btn bg-brand-50 px-4 py-1.5 text-brand-800 hover:bg-brand-100' : 'btn-secondary px-4 py-1.5'}
              pendingText="…"
            >
              {on ? <><LuCheck className="size-4" /> {label}</> : `Mark ${label.toLowerCase()}`}
            </ActionButton>
          )
        })}
      </div>
    </li>
  )
}
