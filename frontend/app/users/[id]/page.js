import { notFound, redirect } from 'next/navigation'
import { LuUserCheck, LuUserPlus } from 'react-icons/lu'
import { api } from '@/lib/api'
import { requireUser } from '@/lib/dal'
import { followUser } from '@/app/actions/hikes'
import ActionButton from '@/components/ActionButton'
import HikeCard from '@/components/HikeCard'
import Page from '@/components/Page'
import ProfileHeader from '@/components/ProfileHeader'

export default async function UserPage({ params }) {
  const { id } = await params
  const me = await requireUser()
  if (id === me._id) redirect('/profile')

  const res = await api(`/users/${id}`)
  if (res.status === 404 || res.status === 400) notFound()
  if (!res.ok) return <Page><p className="card text-red-600">{res.message}</p></Page>
  const user = res.data

  const entries = (user.hikes || []).filter((e) => e.hike)
  const completed = entries.filter((e) => e.completed).map((e) => e.hike)
  const upcoming = entries.filter((e) => !e.completed).map((e) => e.hike)
  const isFollowing = (me.following || []).map(String).includes(user._id)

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
        actions={isFollowing ? (
          <span className="btn bg-brand-50 text-brand-800"><LuUserCheck className="size-4" /> Following</span>
        ) : (
          <ActionButton action={followUser.bind(null, user._id)} pendingText="Following…">
            <LuUserPlus className="size-4" /> Follow
          </ActionButton>
        )}
      />
      <Hikes title="Upcoming hikes" hikes={upcoming} />
      <Hikes title="Completed hikes" hikes={completed} />
    </Page>
  )
}

function Hikes({ title, hikes }) {
  return (
    <section>
      <h2 className="mb-4 text-xl font-semibold tracking-tight">{title}</h2>
      {hikes.length === 0 ? (
        <p className="card text-sm text-stone-500">None yet.</p>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {hikes.map((h) => <HikeCard key={h._id} hike={h} />)}
        </div>
      )}
    </section>
  )
}
