import { LuMapPin } from 'react-icons/lu'
import Avatar from '@/components/Avatar'

// Big profile card used on your own profile and on other people's profiles.
export default function ProfileHeader({ user, stats, actions }) {
  return (
    <section className="relative overflow-hidden rounded-3xl border border-stone-200/80 bg-surface shadow-sm">
      <div className="h-28 bg-gradient-to-r from-brand-800 via-brand-600 to-amber-300 dark:from-teal-950 dark:via-teal-800 dark:to-amber-700 sm:h-36" />
      <div className="px-6 pb-6">
        <div className="-mt-14 flex flex-wrap items-end justify-between gap-4">
          <Avatar user={user} size="xl" className="ring-4" />
          <div className="flex gap-2">{actions}</div>
        </div>
        <div className="mt-4">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{user.name}</h1>
            <span className="chip bg-brand-50 text-brand-800">{user.experience}</span>
          </div>
          {user.homeLocation && (
            <p className="mt-1 flex items-center gap-1 text-sm text-stone-500"><LuMapPin className="size-4" /> {user.homeLocation}</p>
          )}
          {user.bio && <p className="mt-3 max-w-2xl leading-relaxed text-stone-700">{user.bio}</p>}
        </div>
        {stats && (
          <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {stats.map(([label, value]) => (
              <div key={label} className="rounded-2xl bg-stone-50 px-4 py-3">
                <dt className="text-xs text-stone-500">{label}</dt>
                <dd className="text-xl font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </section>
  )
}
