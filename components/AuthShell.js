import Link from 'next/link'
import { APP_NAME, TAGLINE } from '@/lib/brand'
import HikeCover from '@/components/HikeCover'

// Two-column layout for log in / sign up: form on the left, scenery on the right.
export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="mx-auto grid min-h-[calc(100svh-8rem)] max-w-6xl items-center gap-10 px-4 py-10 sm:px-6 lg:grid-cols-2">
      <div className="mx-auto w-full max-w-sm animate-rise">
        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
        <p className="mb-8 mt-1 text-stone-500">{subtitle}</p>
        {children}
        <p className="mt-6 text-center text-sm text-stone-600">{footer}</p>
      </div>
      <div className="relative hidden h-[560px] overflow-hidden rounded-[2rem] lg:block">
        <HikeCover hike={{ name: 'Trailkin welcome' }} />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
        <div className="absolute bottom-0 p-10 text-white">
          <p className="eyebrow text-teal-200">{APP_NAME}</p>
          <p className="mt-2 text-3xl font-bold leading-tight">{TAGLINE}</p>
        </div>
      </div>
    </div>
  )
}

export function AuthLink({ href, children }) {
  return <Link href={href} className="font-semibold text-brand-700 hover:underline">{children}</Link>
}
