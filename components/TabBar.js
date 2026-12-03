'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LuCompass, LuMountain, LuUsers, LuUser } from 'react-icons/lu'

const TABS = [
  ['/hikes', 'Hikes', LuCompass],
  ['/treks', 'Treks', LuMountain],
  ['/people', 'People', LuUsers],
  ['/profile', 'Profile', LuUser],
]

// Phone navigation for logged-in users: a bottom tab bar, like an installed app.
// The top bar keeps only the logo and account buttons on small screens.
export default function TabBar() {
  const path = usePathname()
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t border-stone-900/5 bg-canvas/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl sm:hidden">
      <ul className="grid grid-cols-4">
        {TABS.map(([href, label, Icon]) => {
          const active = path === href || path.startsWith(href + '/')
          return (
            <li key={href}>
              <Link href={href} aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium transition ${active ? 'text-brand-700' : 'text-stone-500 hover:text-ink'}`}>
                <Icon className="size-5" />
                {label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
