// Profile picture, or initials on a colour picked from the name when there is no picture.
const COLORS = ['bg-teal-600', 'bg-amber-600', 'bg-rose-600', 'bg-sky-600', 'bg-violet-600', 'bg-emerald-700', 'bg-orange-600']

const SIZES = {
  xs: 'size-6 text-[10px]',
  sm: 'size-8 text-xs',
  md: 'size-11 text-sm',
  lg: 'size-16 text-xl',
  xl: 'size-28 text-4xl',
}

export function initials(name = '') {
  return name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || '?'
}

function colorFor(name = '') {
  let h = 0
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return COLORS[h % COLORS.length]
}

export default function Avatar({ user, size = 'md', className = '' }) {
  const base = `${SIZES[size]} shrink-0 rounded-full object-cover ring-2 ring-surface ${className}`
  if (user?.avatar) {
    // eslint-disable-next-line @next/next/no-img-element -- uploads come from the backend through a rewrite
    return <img src={user.avatar} alt={user.name || ''} className={base} />
  }
  return (
    <span className={`${base} ${colorFor(user?.name)} inline-flex items-center justify-center font-semibold text-white`} aria-hidden>
      {initials(user?.name)}
    </span>
  )
}

// Overlapping row of avatars, e.g. people going on a hike.
export function AvatarStack({ users = [], max = 4, size = 'sm' }) {
  const shown = users.slice(0, max)
  const extra = users.length - shown.length
  return (
    <div className="flex -space-x-2">
      {shown.map((u) => <Avatar key={u._id} user={u} size={size} />)}
      {extra > 0 && (
        <span className="inline-flex size-8 items-center justify-center rounded-full bg-stone-200 text-xs font-semibold text-stone-700 ring-2 ring-surface">
          +{extra}
        </span>
      )}
    </div>
  )
}
