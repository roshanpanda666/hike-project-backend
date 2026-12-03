import Link from 'next/link'
import { api } from '@/lib/api'
import { describeReasons } from '@/lib/format'
import { followUser } from '@/app/actions/hikes'
import Avatar from '@/components/Avatar'
import ActionButton from '@/components/ActionButton'

// People on this hike, ranked by how much they have in common with you, with a Follow button.
export default async function Connect({ hike, me }) {
  const others = (hike.peoplecoming || []).filter((p) => p._id !== me._id)
  const following = new Set((me.following || []).map(String))

  // reuse the similar-user ranking for the "why" lines and the order
  const res = await api(`/users/${me._id}/similar?limit=50`)
  const similar = res.ok && res.json?.basis === 'similar' ? res.data : []
  const byId = Object.fromEntries(similar.map((u) => [u._id, u]))

  const people = others
    .map((p) => ({ ...p, isFollowing: following.has(p._id), match: byId[p._id] }))
    .sort((a, b) => a.isFollowing - b.isFollowing || (b.match?.score || 0) - (a.match?.score || 0))

  return (
    <section>
      <div className="mb-4">
        <h2 className="text-xl font-semibold tracking-tight">People you should connect with</h2>
        <p className="text-sm text-stone-500">
          {others.length === 0 ? 'Nobody else is going yet.' : `${others.length} other ${others.length === 1 ? 'person is' : 'people are'} going on this hike.`}
        </p>
      </div>

      {people.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2">
          {people.map((p) => {
            const reasons = p.match ? describeReasons(p.match.reasons).slice(0, 2) : []
            return (
              <li key={p._id} className="card flex items-start gap-4 p-5">
                <Link href={`/users/${p._id}`}><Avatar user={p} size="md" /></Link>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/users/${p._id}`} className="font-semibold hover:text-brand-700">{p.name}</Link>
                    <span className="chip">{p.experience}</span>
                  </div>
                  <ul className="mt-1 space-y-0.5 text-sm text-stone-600">
                    {(reasons.length ? reasons : ['Going on this hike too']).map((r) => <li key={r}>{r}</li>)}
                  </ul>
                </div>
                {p.isFollowing ? (
                  <span className="chip bg-brand-50 text-brand-800">Following</span>
                ) : (
                  <ActionButton action={followUser.bind(null, p._id)} className="btn-secondary px-4 py-1.5" pendingText="…">
                    Follow
                  </ActionButton>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
