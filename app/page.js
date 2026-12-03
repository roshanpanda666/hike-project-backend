import { Suspense } from 'react'
import Link from 'next/link'
import { getCurrentUser } from '@/lib/dal'
import { APP_NAME } from '@/lib/brand'
import Scene from '@/components/Scene'
import { LuArrowDown, LuCompass, LuBackpack, LuMap, LuUsers } from 'react-icons/lu'

const FEATURES = [
  { icon: LuCompass, title: 'Discover trails', text: 'Browse upcoming hikes by place and difficulty, with dates, terrain and who is going.' },
  { icon: LuBackpack, title: 'Book and track', text: 'Book a spot, mark it paid, and keep a record of every trail you complete.' },
  { icon: LuMap, title: 'Map and weather', text: 'See where each trail is and the forecast for your hike days before you pack.' },
  { icon: LuUsers, title: 'Find your people', text: 'Meet hikers who walk the same trails and terrain as you, and follow them.' },
]

const STEPS = [
  ['01', 'Pick a hike', 'Filter by location and difficulty, check the map and the weather.'],
  ['02', 'Book your spot', 'One tap. Your upcoming and completed hikes live on your profile.'],
  ['03', 'Hike together', 'See who is going, connect before the trip, and share photos after.'],
]

export default function Home() {
  return (
    <Scene>
      {/* hero: fades out as the camera sinks into the valley */}
      <section className="relative flex min-h-[calc(100svh-4rem)] flex-col items-center px-6 pt-[16vh] text-center"
        style={{ opacity: 'var(--fade)', transform: 'translateY(calc((1 - var(--fade)) * -60px))' }}>
        <p className="eyebrow mb-4">{APP_NAME}</p>
        <h1 className="mx-auto max-w-3xl text-5xl font-bold leading-[1.05] tracking-tight text-ink drop-shadow-sm sm:text-7xl">
          Find your trail.
          <br />
          <span className="text-teal-800 dark:text-amber-200">Find your people.</span>
        </h1>
        <p className="mx-auto mt-6 max-w-xl text-base text-stone-700 sm:text-lg">
          Book hikes, check the weather and the map, and meet hikers who love the same mountains you do.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Suspense fallback={<GuestActions />}>
            <HeroActions />
          </Suspense>
        </div>
        <Link href="/treks" className="mt-4 text-sm font-medium text-stone-700 underline-offset-4 hover:underline">
          Or browse treks run by trekking companies
        </Link>
        <a href="#how" className="mt-auto mb-10 animate-bounce rounded-full p-2 text-ink/70" aria-label="Scroll down">
          <LuArrowDown className="size-5" />
        </a>
      </section>

      <section id="how" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-24 sm:px-6">
        <div className="glass p-6 sm:p-10">
          <p className="eyebrow">Why {APP_NAME}</p>
          <h2 className="mt-2 max-w-2xl text-3xl font-bold tracking-tight sm:text-4xl">Everything for the trip, in one place.</h2>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((f) => (
              <div key={f.title} className="rounded-2xl border border-stone-200/70 bg-surface/70 p-6 transition hover:-translate-y-1 hover:shadow-lg">
                <div className="mb-4 inline-flex size-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700"><f.icon className="size-6" /></div>
                <h3 className="font-semibold">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-stone-600">{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-24 sm:px-6">
        <div className="glass grid gap-10 p-6 sm:p-10 md:grid-cols-3">
          {STEPS.map(([n, title, text]) => (
            <div key={n}>
              <div className="font-mono text-sm text-brand-700">{n}</div>
              <h3 className="mt-2 text-xl font-semibold">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-stone-600">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-4 pb-40 pt-24 sm:px-6">
        <div className="glass p-10 text-center">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Your next summit is waiting.</h2>
          <div className="mt-8 flex justify-center gap-3">
            <Suspense fallback={<GuestActions />}>
              <HeroActions />
            </Suspense>
          </div>
        </div>
      </section>
    </Scene>
  )
}

async function HeroActions() {
  const user = await getCurrentUser()
  if (!user) return <GuestActions />
  return (
    <>
      <Link href="/hikes" className="btn-primary px-7 py-3.5 text-base">Browse hikes</Link>
      <Link href="/people" className="btn-secondary px-7 py-3.5 text-base">Find people</Link>
    </>
  )
}

function GuestActions() {
  return (
    <>
      <Link href="/signup" className="btn-primary px-7 py-3.5 text-base">Get started</Link>
      <Link href="/login" className="btn-secondary px-7 py-3.5 text-base">Log in</Link>
    </>
  )
}
