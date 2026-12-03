import Link from 'next/link'
import { LuUserPlus } from 'react-icons/lu'
import { api } from '@/lib/api'
import { requireUser, redirectIfUnauthorized } from '@/lib/dal'
import { describeReasons } from '@/lib/format'
import { followUser } from '@/app/actions/hikes'
import ActionButton from '@/components/ActionButton'
import Avatar from '@/components/Avatar'
import Page from '@/components/Page'

export const metadata = { title: 'People' }

export default async function PeoplePage() {
  const user = await requireUser()
  const res = await api(`/users/${user._id}/similar?limit=12`)
  redirectIfUnauthorized(res)
  const people = res.data || []
  const popular = res.json?.basis === 'popular'

  return (
    <Page>
      <p className="eyebrow">Community</p>
      <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">{popular ? 'Popular hikers' : 'Hikers like you'}</h1>
      <p className="mb-8 mt-1 text-sm text-stone-500">
        {popular
          ? 'Book or complete a few hikes to get suggestions based on your trails.'
          : 'Based on the hikes you share, similar trails, and people you follow.'}
      </p>

      {!res.ok ? (
        <p className="card text-red-600">{res.message}</p>
      ) : people.length === 0 ? (
        <p className="card text-stone-600">No one to suggest yet.</p>
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {people.map((p) => (
            <li key={p._id} className="card flex flex-col gap-4 transition hover:-translate-y-0.5 hover:shadow-lg">
              <Link href={`/users/${p._id}`} className="flex items-center gap-3">
                <Avatar user={p} size="lg" />
                <div className="min-w-0">
                  <h2 className="truncate font-semibold hover:text-brand-700">{p.name}</h2>
                  <span className="chip mt-1">{p.experience}</span>
                </div>
              </Link>
              <ul className="flex-1 space-y-1 text-sm text-stone-600">
                {describeReasons(p.reasons).map((line) => <li key={line}>{line}</li>)}
              </ul>
              <ActionButton action={followUser.bind(null, p._id)} className="btn-secondary w-full" pendingText="Following…">
                <LuUserPlus className="size-4" /> Follow
              </ActionButton>
            </li>
          ))}
        </ul>
      )}
    </Page>
  )
}
