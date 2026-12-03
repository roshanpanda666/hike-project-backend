import Link from 'next/link'
import { getCurrentUser } from '@/lib/dal'
import { logout } from '@/app/actions/auth'
import Avatar from '@/components/Avatar'
import Logo from '@/components/Logo'
import ThemeToggle from '@/components/ThemeToggle'
import InstallButton from '@/components/InstallButton'
import TabBar from '@/components/TabBar'
import { LuLogOut } from 'react-icons/lu'

const LINKS = [
  ['/hikes', 'Hikes'],
  ['/treks', 'Treks'],
  ['/people', 'People'],
]

export default async function Nav() {
  const user = await getCurrentUser()

  return (
    <>
    <Shell>
      <Link href="/" aria-label="Home"><Logo /></Link>

      {user ? (
        <div className="flex items-center gap-1 whitespace-nowrap text-sm font-medium sm:gap-2">
          {LINKS.map(([href, label]) => (
            <Link key={href} href={href} className="hidden rounded-full px-3 py-1.5 text-stone-600 sm:inline-block transition hover:bg-stone-900/5 hover:text-ink">
              {label}
            </Link>
          ))}
          <Link href="/profile" className="ml-1 flex items-center gap-2 rounded-full py-0.5 pl-0.5 pr-0.5 transition hover:bg-stone-900/5 sm:pr-3" title="Your profile">
            <Avatar user={user} size="sm" className="ring-0" />
            <span className="hidden max-w-32 truncate sm:inline">{user.name.split(' ')[0]}</span>
          </Link>
          <InstallButton />
          <ThemeToggle />
          <form action={logout}>
            <button className="rounded-full px-2 py-1.5 text-stone-500 transition hover:bg-stone-900/5 hover:text-ink" title="Log out">
              <span className="hidden sm:inline">Log out</span>
              <LuLogOut className="size-4 sm:hidden" aria-label="Log out" />
            </button>
          </form>
        </div>
      ) : (
        <div className="flex items-center gap-2 text-sm">
          <InstallButton />
          <ThemeToggle />
          <Link href="/treks" className="btn-ghost hidden px-4 py-2 sm:inline-flex">Treks</Link>
          <Link href="/login" className="btn-ghost px-4 py-2">Log in</Link>
          <Link href="/signup" className="btn-primary px-4 py-2">Join</Link>
        </div>
      )}
    </Shell>
    {/* outside the header: its backdrop blur would make it the box that "fixed" is measured from */}
    {user && <TabBar />}
    </>
  )
}

function Shell({ children }) {
  return (
    <header className="sticky top-0 z-40 border-b border-stone-900/5 bg-canvas/75 backdrop-blur-xl">
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">{children}</nav>
    </header>
  )
}

// Shown while Nav loads: same height and logo, no user-specific links.
export function NavFallback() {
  return (
    <Shell>
      <Logo />
      <div className="flex items-center gap-2">
        <InstallButton />
        <ThemeToggle />
        <span className="h-8 w-36 animate-pulse rounded-full bg-stone-200/70" />
      </div>
    </Shell>
  )
}
