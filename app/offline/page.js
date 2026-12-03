import { LuRefreshCw, LuWifiOff } from 'react-icons/lu'

export const metadata = { title: 'Offline' }

// Fully static: no cookies or user data, so the service worker can precache it
// and show it to anyone when a navigation fails without a network.
export default function OfflinePage() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-4 py-24 text-center animate-rise">
      <div className="card flex w-full flex-col items-center gap-4 py-10">
        <span className="grid size-14 place-items-center rounded-2xl bg-brand-50 text-brand-700">
          <LuWifiOff className="size-7" aria-hidden="true" />
        </span>
        <p className="eyebrow">No connection</p>
        <h1 className="text-2xl font-bold tracking-tight text-ink">You&apos;re offline</h1>
        <p className="text-sm text-stone-600">
          Check your signal or Wi-Fi, then try again. The trails will still be here.
        </p>
        {/* plain link to the current URL, not a client button: it works even when the
            page's JS chunks were never cached. The service worker serves this page in place
            of the one that failed, so the URL is still the page the user wanted. */}
        <a href="" className="btn-primary mt-2">
          <LuRefreshCw className="size-4" aria-hidden="true" />
          Try again
        </a>
      </div>
    </div>
  )
}
